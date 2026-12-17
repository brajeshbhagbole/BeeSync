const express = require('express');
const { Apiary, Hive, HiveActivity, Inspection, HiveMovement, Conflict, CropObservation, DroneFlight } = require('../models');
const router = express.Router();
const HIVE_FIELDS = ['queen_status', 'frame_count', 'brood_score', 'pest_flags', 'honey_kg'];
const INDIA_BOUNDS = { minLat: 6, maxLat: 38.6, minLng: 68, maxLng: 98 };

function validIndiaPoint(location) {
  if (!location || location.type !== 'Point' || !Array.isArray(location.coordinates) || location.coordinates.length !== 2) return false;
  const [lng, lat] = location.coordinates.map(Number);
  return Number.isFinite(lat) && Number.isFinite(lng)
    && lat >= INDIA_BOUNDS.minLat && lat <= INDIA_BOUNDS.maxLat
    && lng >= INDIA_BOUNDS.minLng && lng <= INDIA_BOUNDS.maxLng;
}

function cleanApiaryFields(body = {}) {
  return {
    name: typeof body.name === 'string' ? body.name.trim() : '',
    state: typeof body.state === 'string' ? body.state.trim() : '',
    district: typeof body.district === 'string' ? body.district.trim() : '',
    village: typeof body.village === 'string' ? body.village.trim() : '',
    pincode: typeof body.pincode === 'string' ? body.pincode.trim() : '',
    location: body.location,
    boundary: body.boundary,
  };
}

router.get('/dashboard', async (_req, res) => {
  const [apiaries, hives, crops, droneFlights, openConflicts] = await Promise.all([
    Apiary.find({ archived_at: null }).lean(),
    Hive.find().lean(),
    CropObservation.find().sort({ acquired_at: -1 }).limit(300).lean(),
    DroneFlight.find().sort({ captured_at: -1 }).limit(100).lean(),
    Conflict.countDocuments({ status: 'OPEN' }),
  ]);
  res.json({ apiaries, hives, crop_observations: crops, drone_flights: droneFlights, open_conflict_count: openConflicts });
});

router.get('/apiaries', async (_req, res) => res.json(await Apiary.find({ archived_at: null }).sort({ state: 1, district: 1, name: 1 }).lean()));
router.get('/apiaries/:id', async (req, res) => {
  const apiary = await Apiary.findById(req.params.id).lean();
  if (!apiary) return res.status(404).json({ error: 'Apiary not found' });
  const [hives, inspections, movements] = await Promise.all([
    Hive.find({ apiary_id: apiary._id }).lean(),
    Inspection.find({ apiary_id: apiary._id }).sort({ client_timestamp: -1 }).limit(100).lean(),
    HiveMovement.find({ $or: [{ source_apiary_id: apiary._id }, { target_apiary_id: apiary._id }] }).sort({ client_timestamp: -1 }).limit(100).lean(),
  ]);
  res.json({ apiary, hives, inspections, movements });
});

router.post('/apiaries', async (req, res) => {
  const { id } = req.body || {};
  const fields = cleanApiaryFields(req.body);
  if (!fields.name || !fields.state || !fields.district || !fields.village) {
    return res.status(400).json({ error: 'Apiary name, Indian state, district and village are required' });
  }
  if (!validIndiaPoint(fields.location)) return res.status(400).json({ error: 'Enter valid GPS coordinates within India' });
  if (fields.pincode && !/^\d{6}$/.test(fields.pincode)) return res.status(400).json({ error: 'PIN code must be 6 digits' });
  if (fields.boundary && (!['Polygon', 'MultiPolygon'].includes(fields.boundary.type) || !Array.isArray(fields.boundary.coordinates))) {
    return res.status(400).json({ error: 'Boundary must be a GeoJSON Polygon or MultiPolygon' });
  }
  const apiaryId = id || `apiary_${Date.now().toString(36)}`;
  const apiary = await Apiary.create({ _id: apiaryId, ...fields, version: 1, archived_at: null });
  res.status(201).json(apiary);
});

router.patch('/apiaries/:id', async (req, res) => {
  const apiary = await Apiary.findOne({ _id: req.params.id, archived_at: null });
  if (!apiary) return res.status(404).json({ error: 'Active apiary not found' });
  const fields = cleanApiaryFields({ ...apiary.toObject(), ...req.body });
  if (!fields.name || !fields.state || !fields.district || !fields.village) {
    return res.status(400).json({ error: 'Apiary name, Indian state, district and village are required' });
  }
  if (!validIndiaPoint(fields.location)) return res.status(400).json({ error: 'Enter valid GPS coordinates within India' });
  if (fields.pincode && !/^\d{6}$/.test(fields.pincode)) return res.status(400).json({ error: 'PIN code must be 6 digits' });
  if (fields.boundary && (!['Polygon', 'MultiPolygon'].includes(fields.boundary.type) || !Array.isArray(fields.boundary.coordinates))) {
    return res.status(400).json({ error: 'Boundary must be a GeoJSON Polygon or MultiPolygon' });
  }
  Object.assign(apiary, fields, { version: (apiary.version || 0) + 1 });
  await apiary.save();
  res.json(apiary);
});

router.delete('/apiaries/:id', async (req, res) => {
  const apiary = await Apiary.findOne({ _id: req.params.id, archived_at: null });
  if (!apiary) return res.status(404).json({ error: 'Active apiary not found' });
  const hiveCount = await Hive.countDocuments({ apiary_id: apiary._id });
  if (hiveCount) return res.status(409).json({ error: `Move ${hiveCount} hive${hiveCount === 1 ? '' : 's'} to another apiary before removing this site` });
  apiary.archived_at = new Date();
  apiary.version = (apiary.version || 0) + 1;
  await apiary.save();
  res.json({ archived: true, apiary_id: apiary._id, archived_at: apiary.archived_at });
});

router.get('/hives', async (req, res) => {
  const filter = req.query.apiary_id ? { apiary_id: req.query.apiary_id } : {};
  res.json(await Hive.find(filter).sort({ apiary_id: 1, _id: 1 }).lean());
});

router.get('/hive-activity', async (req, res) => {
  const filter = {};
  if (req.query.apiary_id) filter.apiary_id = req.query.apiary_id;
  if (req.query.technician_id) filter.technician_id = req.query.technician_id;
  if (req.query.from || req.query.to) {
    filter.client_timestamp = {};
    if (req.query.from) filter.client_timestamp.$gte = new Date(req.query.from);
    if (req.query.to) filter.client_timestamp.$lte = new Date(req.query.to);
  }
  res.json(await HiveActivity.find(filter).sort({ client_timestamp: -1 }).limit(1000).lean());
});

router.get('/inspections', async (req, res) => {
  const filter = {};
  if (req.query.apiary_id) filter.apiary_id = req.query.apiary_id;
  if (req.query.technician_id) filter.technician_id = req.query.technician_id;
  if (req.query.from || req.query.to) {
    filter.client_timestamp = {};
    if (req.query.from) filter.client_timestamp.$gte = new Date(req.query.from);
    if (req.query.to) filter.client_timestamp.$lte = new Date(req.query.to);
  }
  res.json(await Inspection.find(filter).sort({ client_timestamp: -1 }).limit(500).lean());
});

router.get('/conflicts', async (req, res) => {
  const status = req.query.status || 'OPEN';
  const filter = status === 'ALL' ? {} : { status };
  res.json(await Conflict.find(filter).sort({ createdAt: -1 }).lean());
});

router.post('/conflicts/:id/resolve', async (req, res) => {
  const conflict = await Conflict.findById(req.params.id);
  if (!conflict) return res.status(404).json({ error: 'Conflict not found' });
  if (conflict.status === 'RESOLVED') return res.json(conflict);
  const action = req.body?.action;
  if (!['KEEP_SERVER', 'ACCEPT_INCOMING', 'CUSTOM_MERGE'].includes(action)) {
    return res.status(400).json({ error: 'action must be KEEP_SERVER, ACCEPT_INCOMING, or CUSTOM_MERGE' });
  }

  let merged = {};
  if (action === 'ACCEPT_INCOMING') merged = conflict.client_value || {};
  if (action === 'CUSTOM_MERGE') merged = req.body?.merged_value || {};
  if (action !== 'KEEP_SERVER') {
    if (conflict.record_type !== 'hive') return res.status(400).json({ error: 'This conflict type does not support field merge yet' });
    const allowed = new Set((conflict.fields || []).filter(field => HIVE_FIELDS.includes(field)));
    const keys = Object.keys(merged);
    if (!keys.length || keys.some(key => !allowed.has(key))) {
      return res.status(400).json({ error: 'Merged fields must be a non-empty subset of the conflicting hive fields' });
    }
    const hive = await Hive.findById(conflict.record_id);
    if (!hive) return res.status(404).json({ error: 'Conflicted hive no longer exists' });
    hive.version += 1;
    for (const key of keys) {
      hive[key] = merged[key];
      hive.field_versions.set(key, hive.version);
    }
    await hive.save();
  }
  conflict.status = 'RESOLVED';
  conflict.resolution = action;
  conflict.resolved_value = merged;
  await conflict.save();
  res.json(conflict);
});

router.get('/audit', async (req, res) => {
  const query = { flags: { $in: ['SUSPICIOUS', 'CLOCK_SKEW', 'IMPOSSIBLE_TRAVEL_SPEED', 'MOVED_DURING_SYNC'] } };
  if (req.query.technician_id) query.technician_id = req.query.technician_id;
  const records = await Inspection.find(query).sort({ client_timestamp: -1 }).limit(500).lean();
  const movements = await HiveMovement.find({ flags: 'MOVED_DURING_SYNC' }).sort({ client_timestamp: -1 }).limit(200).lean();
  res.json({ suspicious_inspections: records, flagged_movements: movements });
});

router.get('/harvest', async (req, res) => {
  const match = {};
  if (req.query.from || req.query.to) {
    match.client_timestamp = {};
    if (req.query.from) match.client_timestamp.$gte = new Date(req.query.from);
    if (req.query.to) match.client_timestamp.$lte = new Date(req.query.to);
  }
  if (req.query.apiary_id) match.apiary_id = req.query.apiary_id;
  const totals = await Inspection.aggregate([
    { $match: match },
    { $group: {
      _id: { apiary_id: '$apiary_id', technician_id: '$technician_id' },
      honey_kg: { $sum: '$honey_harvest_kg' }, inspection_count: { $sum: 1 },
    } },
    { $sort: { '_id.apiary_id': 1, '_id.technician_id': 1 } },
  ]);
  res.json({ totals });
});

module.exports = router;
