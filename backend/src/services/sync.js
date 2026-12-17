const {
  Apiary, Hive, HiveActivity, Inspection, HiveMovement, ProcessedTx, Conflict,
} = require('../models');

const HIVE_FIELDS = ['queen_status', 'frame_count', 'brood_score', 'pest_flags', 'honey_kg'];
const own = (value, key) => Object.prototype.hasOwnProperty.call(value || {}, key);
async function recordHiveActivity(item, payload, hive, action, changedFields) {
  const technicianId = item.technician_id || 'field-tech-01';
  const timestamp = payload.client_timestamp ? validateTimestamp(payload.client_timestamp) : new Date();
  const values = Object.fromEntries(changedFields.filter(key => own(payload, key)).map(key => [key, payload[key]]));
  await HiveActivity.updateOne({ _id: item.client_tx_id }, { $setOnInsert: {
    hive_id: hive._id, apiary_id: hive.apiary_id, technician_id: technicianId,
    action, changed_fields: changedFields, values, client_timestamp: timestamp,
  } }, { upsert: true });
}
const point = (latitude, longitude) => Number.isFinite(Number(latitude)) && Number.isFinite(Number(longitude))
  ? { type: 'Point', coordinates: [Number(longitude), Number(latitude)] }
  : undefined;

function validateTimestamp(value) {
  const parsed = new Date(value);
  if (!value || Number.isNaN(parsed.getTime())) throw new Error('client_timestamp is required and must be valid');
  return parsed;
}

function distanceKm(a, b) {
  const rad = value => value * Math.PI / 180;
  const [lon1, lat1] = a.coordinates;
  const [lon2, lat2] = b.coordinates;
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

async function inspectionFlags(technicianId, timestamp, location) {
  const flags = [];
  if (timestamp.getTime() - Date.now() > 10 * 60 * 1000) flags.push('CLOCK_SKEW');
  if (location && technicianId) {
    const neighbors = await Inspection.find({
      technician_id: technicianId, location: { $exists: true },
      client_timestamp: { $gte: new Date(timestamp.getTime() - 15 * 60 * 1000), $lte: new Date(timestamp.getTime() + 15 * 60 * 1000) },
    }).lean();
    const impossible = neighbors.some(row => {
      const minutes = Math.abs(timestamp.getTime() - new Date(row.client_timestamp).getTime()) / 60000;
      return minutes > 0 && minutes < 15 && distanceKm(location, row.location) / (minutes / 60) > 80;
    });
    if (impossible) flags.push('IMPOSSIBLE_TRAVEL_SPEED');
  }
  if (flags.length) flags.push('SUSPICIOUS');
  return flags;
}

async function recoverApplied(item) {
  const id = item.payload?.id || item.record_id;
  const Model = item.record_type === 'hive' ? Hive
    : item.record_type === 'inspection' ? Inspection
      : item.record_type === 'movement' ? HiveMovement : null;
  if (!Model || !id) return null;
  const record = await Model.findById(id).lean();
  if (!record?.applied_tx_ids?.includes(item.client_tx_id)) return null;
  const result = { status: 'SYNCED' };
  if (item.record_type === 'hive') result.server_version = record.version;
  if (record.flags?.length) result.flags = record.flags;
  return result;
}

async function applyHiveCreate(item, payload) {
  if (typeof payload.id !== 'string' || !payload.id) throw new Error('Hive id is required');
  if (!await Apiary.exists({ _id: payload.apiary_id })) throw new Error(`Unknown apiary ${payload.apiary_id}`);
  const existing = await Hive.findById(payload.id).lean();
  if (existing?.applied_tx_ids?.includes(item.client_tx_id)) {
    await recordHiveActivity(item, payload, existing, 'CREATE', ['created', ...HIVE_FIELDS.filter(key => own(payload, key))]);
    return { status: 'SYNCED', server_version: existing.version };
  }
  if (existing) return { status: 'CONFLICT', error: 'Hive ID already exists', server_version: existing.version };
  const fields = {};
  for (const key of HIVE_FIELDS) if (own(payload, key)) fields[key] = payload[key];
  const created = await Hive.create({
    _id: payload.id, apiary_id: payload.apiary_id, ...fields, version: 1,
    updated_by: item.technician_id || 'field-tech-01', updated_fields: ['created'],
    field_versions: Object.fromEntries(Object.keys(fields).map(key => [key, 1])),
    applied_tx_ids: [item.client_tx_id],
  });
  await recordHiveActivity(item, payload, created, 'CREATE', ['created', ...Object.keys(fields)]);
  return { status: 'SYNCED', server_version: 1 };
}

async function applyHiveUpdate(item, payload, retry = 0) {
  const hive = await Hive.findById(payload.id || item.record_id);
  if (!hive) throw new Error(`Hive ${payload.id || item.record_id} was not found`);
  if (hive.applied_tx_ids.includes(item.client_tx_id)) {
    await recordHiveActivity(item, payload, hive, 'UPDATE', HIVE_FIELDS.filter(key => own(payload, key)));
    return { status: 'SYNCED', server_version: hive.version };
  }
  const baseVersion = Number(payload.base_version);
  if (!Number.isInteger(baseVersion) || baseVersion < 1) throw new Error('base_version must be a positive integer');
  const changedFields = HIVE_FIELDS.filter(key => own(payload, key));
  if (changedFields.length === 0) throw new Error('Hive update contains no editable fields');

  const conflictedFields = changedFields.filter(key => Number(hive.field_versions.get(key) || 0) > baseVersion);
  const mergeFields = changedFields.filter(key => !conflictedFields.includes(key));
  const nextVersion = hive.version + (mergeFields.length ? 1 : 0);
  const update = { $addToSet: { applied_tx_ids: item.client_tx_id } };
  if (mergeFields.length) {
    update.$inc = { version: 1 };
    update.$set = { updated_by: item.technician_id || 'field-tech-01', updated_fields: mergeFields };
    for (const key of mergeFields) {
      update.$set[key] = payload[key];
      update.$set[`field_versions.${key}`] = nextVersion;
    }
  }
  const saved = await Hive.findOneAndUpdate({ _id: hive._id, version: hive.version }, update, { new: true });
  if (!saved) {
    if (retry < 2) return applyHiveUpdate(item, payload, retry + 1);
    throw new Error('Hive changed repeatedly while applying this edit; retry the transaction');
  }
  if (mergeFields.length) await recordHiveActivity(item, payload, saved, 'UPDATE', mergeFields);
  if (!conflictedFields.length) return { status: 'SYNCED', server_version: saved.version };

  const serverValue = Object.fromEntries(conflictedFields.map(key => [key, saved[key]]));
  const clientValue = Object.fromEntries(conflictedFields.map(key => [key, payload[key]]));
  await Conflict.updateOne(
    { client_tx_id: item.client_tx_id },
    { $setOnInsert: {
      record_id: saved._id, record_type: 'hive', fields: conflictedFields,
      server_value: serverValue, client_value: clientValue,
      technician_id: item.technician_id || 'field-tech-01', status: 'OPEN',
    } },
    { upsert: true },
  );
  return {
    status: 'CONFLICT', error: `Field conflict: ${conflictedFields.join(', ')}`,
    server_version: saved.version, fields: conflictedFields,
  };
}

async function applyInspection(item, payload) {
  const inspectionId = payload.id || item.record_id;
  const existing = await Inspection.findById(inspectionId).lean();
  if (existing) {
    if (existing.applied_tx_ids?.includes(item.client_tx_id)) return { status: 'SYNCED', flags: existing.flags || [] };
    return { status: 'CONFLICT', error: 'Inspection ID already exists' };
  }
  const timestamp = validateTimestamp(payload.client_timestamp);
  if (!await Hive.exists({ _id: payload.hive_id })) throw new Error(`Unknown hive ${payload.hive_id}`);
  const location = point(payload.latitude, payload.longitude);
  const flags = await inspectionFlags(payload.technician_id, timestamp, location);
  const media = (Array.isArray(payload.media) ? payload.media : []).map((entry, index) => {
    if (entry && typeof entry === 'object') return { media_id: String(entry.media_id || `media_${index + 1}`), path: String(entry.path || '') };
    const path = String(entry);
    const filename = path.split('/').pop() || '';
    return { media_id: filename.replace(/\.[^.]+$/, '') || `media_${index + 1}`, path };
  });
  await Inspection.create({
    _id: inspectionId, hive_id: payload.hive_id, apiary_id: payload.apiary_id,
    technician_id: payload.technician_id, honey_harvest_kg: Number(payload.honey_kg || 0),
    notes: payload.notes || '', location, client_timestamp: timestamp, flags, media,
    applied_tx_ids: [item.client_tx_id],
  });
  return { status: 'SYNCED', flags };
}

async function applyMovement(item, payload) {
  const movementId = payload.id || item.record_id;
  const timestamp = validateTimestamp(payload.client_timestamp);
  const hiveIds = Array.isArray(payload.hive_ids) ? [...new Set(payload.hive_ids)] : [];
  if (!hiveIds.length) throw new Error('MOVE_HIVES requires at least one hive');
  const source = await Apiary.findById(payload.source_apiary_id).lean();
  const target = await Apiary.findById(payload.target_apiary_id).lean();
  if (!source || !target) throw new Error('Source and destination apiaries must exist');
  if (source._id === target._id) throw new Error('Source and destination apiaries must differ');
  const hives = await Hive.find({ _id: { $in: hiveIds } });
  if (hives.length !== hiveIds.length) throw new Error('One or more hives do not exist');

  const previous = await HiveMovement.findById(movementId).lean();
  if (previous && !previous.applied_tx_ids?.includes(item.client_tx_id)) {
    return { status: 'CONFLICT', error: 'Movement ID already exists', flags: previous.flags || [] };
  }
  const flags = hives.some(hive => hive.apiary_id !== payload.source_apiary_id && hive.apiary_id !== payload.target_apiary_id)
    ? ['MOVED_DURING_SYNC'] : (previous?.flags || []);
  if (!previous) {
    await HiveMovement.create({
      _id: movementId, source_apiary_id: payload.source_apiary_id, target_apiary_id: payload.target_apiary_id,
      hive_ids: hiveIds, departure: point(payload.departure_lat, payload.departure_lng),
      arrival: point(payload.arrival_lat, payload.arrival_lng), notes: payload.notes || '',
      technician_id: payload.technician_id, client_timestamp: timestamp, flags,
      applied_tx_ids: [item.client_tx_id],
    });
  }
  await Hive.updateMany(
    { _id: { $in: hiveIds }, apiary_id: payload.source_apiary_id },
    { $set: { apiary_id: payload.target_apiary_id }, $inc: { version: 1 }, $addToSet: { applied_tx_ids: item.client_tx_id } },
  );
  return { status: 'SYNCED', flags };
}

async function applyItem(item) {
  if (!item || typeof item.client_tx_id !== 'string' || !item.client_tx_id || !item.payload || typeof item.payload !== 'object') {
    throw new Error('Each item requires client_tx_id and payload');
  }
  const saved = await ProcessedTx.findById(item.client_tx_id).lean();
  if (saved?.state === 'DONE') return saved.result;
  if (saved?.state === 'PROCESSING') {
    let recovered;
    if (item.record_type === 'movement' && item.operation === 'MOVE_HIVES') {
      recovered = await applyMovement(item, item.payload);
    } else {
      recovered = await recoverApplied(item);
    }
    if (recovered) {
      await ProcessedTx.updateOne({ _id: item.client_tx_id }, { $set: { state: 'DONE', result: recovered } });
      return recovered;
    }
    return { status: 'VALIDATION_ERROR', error: 'Transaction is already processing; retry shortly' };
  }
  if (!saved) {
    try {
      await ProcessedTx.create({ _id: item.client_tx_id, state: 'PROCESSING' });
    } catch (error) {
      if (error.code === 11000) {
        const duplicate = await ProcessedTx.findById(item.client_tx_id).lean();
        if (duplicate?.state === 'DONE') return duplicate.result;
        const recovered = await recoverApplied(item);
        if (recovered) return recovered;
        return { status: 'VALIDATION_ERROR', error: 'Transaction is already processing; retry shortly' };
      }
      throw error;
    }
  }

  let result;
  try {
    const payload = item.payload;
    if (item.record_type === 'hive' && item.operation === 'CREATE') result = await applyHiveCreate(item, payload);
    else if (item.record_type === 'hive' && item.operation === 'UPDATE') result = await applyHiveUpdate(item, payload);
    else if (item.record_type === 'inspection' && item.operation === 'CREATE') result = await applyInspection(item, payload);
    else if (item.record_type === 'movement' && item.operation === 'MOVE_HIVES') result = await applyMovement(item, payload);
    else throw new Error(`Unsupported operation ${item.record_type}/${item.operation}`);
  } catch (error) {
    result = { status: 'VALIDATION_ERROR', error: error.message || 'Invalid payload' };
  }
  if (result.status === 'VALIDATION_ERROR') {
    await ProcessedTx.deleteOne({ _id: item.client_tx_id });
  } else {
    await ProcessedTx.updateOne({ _id: item.client_tx_id }, { $set: { state: 'DONE', result } });
  }
  return result;
}

async function processBatch(items) {
  const results = [];
  for (const item of items) {
    try {
      results.push({ client_tx_id: item?.client_tx_id, ...(await applyItem(item)) });
    } catch (error) {
      results.push({ client_tx_id: item?.client_tx_id, status: 'VALIDATION_ERROR', error: error.message });
    }
  }
  return results;
}

module.exports = { processBatch, distanceKm };
