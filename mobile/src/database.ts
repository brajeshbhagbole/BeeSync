import { open } from 'react-native-nitro-sqlite';

export type SyncState = 'PENDING' | 'SYNCED' | 'CONFLICT' | 'FAILED';

export type Apiary = {
  id: string;
  name: string;
  latitude: number | null;
  longitude: number | null;
  version: number;
  archived_at?: string | null;
};

export type Hive = {
  id: string;
  apiary_id: string;
  apiary_name: string;
  queen_status: string;
  frame_count: number;
  brood_score: number;
  pest_flags: string[];
  honey_kg: number;
  version: number;
  sync_state: SyncState;
};

export type Inspection = {
  id: string;
  hive_id: string;
  apiary_id: string;
  technician_id: string;
  honey_kg: number;
  notes: string;
  latitude: number | null;
  longitude: number | null;
  client_timestamp: string;
  media: string[];
  sync_state: SyncState;
};

const database = open({ name: 'beesync-field.sqlite' });
let ready: Promise<void> | undefined;

function rows<T extends Record<string, any>>(sql: string, params: (string | number | null)[] = []): T[] {
  return database.execute<T>(sql, params).rows._array;
}

function ensureColumn(table: string, column: string, definition: string) {
  const columns = rows<{ name: string }>(`PRAGMA table_info(${table})`);
  if (!columns.some(item => item.name === column)) database.execute(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
}

function id(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
}

function transactionId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, token => {
    const value = Math.floor(Math.random() * 16);
    return (token === 'x' ? value : (value % 4) + 8).toString(16);
  });
}
function enqueue(recordType: string, recordId: string, operation: string, payload: object) {
  const clientTxId = transactionId();
  database.execute(
    'INSERT INTO sync_outbox (client_tx_id, record_type, record_id, operation, payload, created_at, status, attempts) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [clientTxId, recordType, recordId, operation, JSON.stringify(payload), new Date().toISOString(), 'PENDING', 0],
  );
}

export function initializeDatabase(): Promise<void> {
  if (ready) return ready;
  ready = Promise.resolve().then(() => {
    database.execute('PRAGMA foreign_keys = ON');
    database.execute(`CREATE TABLE IF NOT EXISTS apiaries (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, latitude REAL, longitude REAL, version INTEGER NOT NULL DEFAULT 1, archived_at TEXT
    )`);
    ensureColumn('apiaries', 'archived_at', 'TEXT');
    database.execute(`CREATE TABLE IF NOT EXISTS hives (
      id TEXT PRIMARY KEY, apiary_id TEXT NOT NULL REFERENCES apiaries(id), queen_status TEXT NOT NULL DEFAULT 'UNKNOWN',
      frame_count INTEGER NOT NULL DEFAULT 0, brood_score INTEGER NOT NULL DEFAULT 0, pest_flags TEXT NOT NULL DEFAULT '[]',
      honey_kg REAL NOT NULL DEFAULT 0, version INTEGER NOT NULL DEFAULT 1, sync_state TEXT NOT NULL DEFAULT 'SYNCED',
      updated_at TEXT NOT NULL
    )`);
    database.execute(`CREATE TABLE IF NOT EXISTS inspections (
      id TEXT PRIMARY KEY, hive_id TEXT NOT NULL REFERENCES hives(id), apiary_id TEXT NOT NULL,
      technician_id TEXT NOT NULL, honey_kg REAL NOT NULL DEFAULT 0, notes TEXT NOT NULL DEFAULT '',
      latitude REAL, longitude REAL, client_timestamp TEXT NOT NULL, media TEXT NOT NULL DEFAULT '[]',
      sync_state TEXT NOT NULL DEFAULT 'PENDING', base_version INTEGER NOT NULL DEFAULT 1
    )`);
    database.execute(`CREATE TABLE IF NOT EXISTS hive_movements (
      id TEXT PRIMARY KEY, source_apiary_id TEXT NOT NULL, target_apiary_id TEXT NOT NULL,
      hive_ids TEXT NOT NULL, departure_lat REAL, departure_lng REAL, arrival_lat REAL, arrival_lng REAL,
      notes TEXT NOT NULL DEFAULT '', technician_id TEXT NOT NULL, client_timestamp TEXT NOT NULL,
      sync_state TEXT NOT NULL DEFAULT 'PENDING', base_version INTEGER NOT NULL DEFAULT 1
    )`);
    database.execute(`CREATE TABLE IF NOT EXISTS sync_outbox (
      client_tx_id TEXT PRIMARY KEY, record_type TEXT NOT NULL, record_id TEXT NOT NULL, operation TEXT NOT NULL,
      payload TEXT NOT NULL, created_at TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'PENDING',
      attempts INTEGER NOT NULL DEFAULT 0, last_error TEXT
    )`);
    database.execute(`CREATE TABLE IF NOT EXISTS inspection_media (
      media_id TEXT PRIMARY KEY, inspection_id TEXT NOT NULL REFERENCES inspections(id), local_path TEXT NOT NULL,
      remote_path TEXT, upload_state TEXT NOT NULL DEFAULT 'PENDING', attempts INTEGER NOT NULL DEFAULT 0
    )`);
    database.execute('CREATE INDEX IF NOT EXISTS idx_hives_apiary ON hives(apiary_id)');
    database.execute('CREATE INDEX IF NOT EXISTS idx_inspections_hive ON inspections(hive_id, client_timestamp)');
    database.execute('CREATE INDEX IF NOT EXISTS idx_outbox_status ON sync_outbox(status, created_at)');

    if (rows<{ count: number }>('SELECT COUNT(*) AS count FROM apiaries')[0]?.count === 0) {
      database.execute('INSERT INTO apiaries (id, name, latitude, longitude) VALUES (?, ?, ?, ?)', ['apiary_north', 'Najafgarh Apiary', 28.61, 76.98]);
      database.execute('INSERT INTO apiaries (id, name, latitude, longitude) VALUES (?, ?, ?, ?)', ['apiary_river', 'Yamuna Apiary', 28.61, 77.29]);
      const seedHives = [
        ['hive_101', 'apiary_north', 'ACTIVE', 8, 4, '["mites"]', 12.4],
        ['hive_102', 'apiary_north', 'ACTIVE', 10, 3, '[]', 8.7],
        ['hive_204', 'apiary_river', 'NEEDS_REPLACEMENT', 6, 2, '["small_hive_beetle"]', 5.2],
      ] as const;
      for (const hive of seedHives) {
        database.execute(
          'INSERT INTO hives (id, apiary_id, queen_status, frame_count, brood_score, pest_flags, honey_kg, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          [...hive, new Date().toISOString()],
        );
      }
    }
  });
  return ready;
}

export function listApiaries(): Apiary[] {
  return rows<Apiary>('SELECT id, name, latitude, longitude, version, archived_at FROM apiaries WHERE archived_at IS NULL ORDER BY name');
}

export function listHives(): Hive[] {
  return rows<Omit<Hive, 'pest_flags'> & { pest_flags: string }>(
    `SELECT h.id, h.apiary_id, a.name AS apiary_name, h.queen_status, h.frame_count, h.brood_score,
      h.pest_flags, h.honey_kg, h.version, h.sync_state
     FROM hives h JOIN apiaries a ON a.id = h.apiary_id ORDER BY a.name, h.id`,
  ).map(hive => ({ ...hive, pest_flags: JSON.parse(hive.pest_flags) as string[] }));
}

export function listInspections(): Inspection[] {
  return rows<Omit<Inspection, 'media'> & { media: string }>(
    `SELECT id, hive_id, apiary_id, technician_id, honey_kg, notes, latitude, longitude,
      client_timestamp, media, sync_state FROM inspections ORDER BY client_timestamp DESC LIMIT 8`,
  ).map(item => ({ ...item, media: JSON.parse(item.media) as string[] }));
}
export type HiveMovementRecord = {
  id: string;
  source_apiary_name: string;
  target_apiary_name: string;
  hive_ids: string[];
  notes: string;
  technician_id: string;
  client_timestamp: string;
  sync_state: SyncState;
};

export function listMovements(): HiveMovementRecord[] {
  return rows<Omit<HiveMovementRecord, 'hive_ids'> & { hive_ids: string }>(
    `SELECT m.id, source.name AS source_apiary_name, target.name AS target_apiary_name,
      m.hive_ids, m.notes, m.technician_id, m.client_timestamp, m.sync_state
     FROM hive_movements m
     JOIN apiaries source ON source.id = m.source_apiary_id
     JOIN apiaries target ON target.id = m.target_apiary_id
     ORDER BY m.client_timestamp DESC LIMIT 8`,
  ).map(item => ({ ...item, hive_ids: JSON.parse(item.hive_ids) as string[] }));
}

export type RemoteChanges = {
  apiaries?: any[]; hives?: any[]; inspections?: any[]; movements?: any[];
};

export function applyRemoteChanges(changes: RemoteChanges): number {
  let applied = 0;
  for (const apiary of changes.apiaries || []) {
    const [longitude, latitude] = apiary.location?.coordinates || [];
    database.execute(
      `INSERT INTO apiaries (id, name, latitude, longitude, version, archived_at) VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET name=excluded.name, latitude=excluded.latitude, longitude=excluded.longitude,
         version=excluded.version, archived_at=excluded.archived_at`,
      [apiary._id, apiary.name, latitude ?? null, longitude ?? null, Number(apiary.version || 1), apiary.archived_at ?? null],
    );
    applied += 1;
  }

  for (const hive of changes.hives || []) {
    const local = rows<{ sync_state: SyncState }>('SELECT sync_state FROM hives WHERE id = ?', [hive._id])[0];
    if (local && local.sync_state !== 'SYNCED') continue;
    database.execute(
      `INSERT INTO hives (id, apiary_id, queen_status, frame_count, brood_score, pest_flags, honey_kg, version, sync_state, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'SYNCED', ?)
       ON CONFLICT(id) DO UPDATE SET apiary_id=excluded.apiary_id, queen_status=excluded.queen_status,
         frame_count=excluded.frame_count, brood_score=excluded.brood_score, pest_flags=excluded.pest_flags,
         honey_kg=excluded.honey_kg, version=excluded.version, sync_state='SYNCED', updated_at=excluded.updated_at`,
      [hive._id, hive.apiary_id, hive.queen_status || 'UNKNOWN', Number(hive.frame_count || 0), Number(hive.brood_score || 0),
        JSON.stringify(Array.isArray(hive.pest_flags) ? hive.pest_flags : []), Number(hive.honey_kg || 0), Number(hive.version || 1),
        hive.updatedAt || hive.createdAt || new Date().toISOString()],
    );
    applied += 1;
  }

  for (const inspection of changes.inspections || []) {
    const local = rows<{ sync_state: SyncState }>('SELECT sync_state FROM inspections WHERE id = ?', [inspection._id])[0];
    if (local && local.sync_state !== 'SYNCED') continue;
    const [longitude, latitude] = inspection.location?.coordinates || [];
    const media = (inspection.media || []).map((entry: any) => typeof entry === 'string' ? entry : entry.path).filter(Boolean);
    database.execute(
      `INSERT INTO inspections (id, hive_id, apiary_id, technician_id, honey_kg, notes, latitude, longitude, client_timestamp, media, sync_state, base_version)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'SYNCED', 1)
       ON CONFLICT(id) DO UPDATE SET hive_id=excluded.hive_id, apiary_id=excluded.apiary_id, technician_id=excluded.technician_id,
         honey_kg=excluded.honey_kg, notes=excluded.notes, latitude=excluded.latitude, longitude=excluded.longitude,
         client_timestamp=excluded.client_timestamp, media=excluded.media, sync_state='SYNCED'`,
      [inspection._id, inspection.hive_id, inspection.apiary_id || '', inspection.technician_id || 'field-tech-01',
        Number(inspection.honey_harvest_kg || 0), inspection.notes || '', latitude ?? null, longitude ?? null,
        inspection.client_timestamp || inspection.server_received_at || new Date().toISOString(), JSON.stringify(media)],
    );
    applied += 1;
  }

  for (const movement of changes.movements || []) {
    const local = rows<{ sync_state: SyncState }>('SELECT sync_state FROM hive_movements WHERE id = ?', [movement._id])[0];
    if (local && local.sync_state !== 'SYNCED') continue;
    const [departureLng, departureLat] = movement.departure?.coordinates || [];
    const [arrivalLng, arrivalLat] = movement.arrival?.coordinates || [];
    database.execute(
      `INSERT INTO hive_movements (id, source_apiary_id, target_apiary_id, hive_ids, departure_lat, departure_lng, arrival_lat, arrival_lng, notes, technician_id, client_timestamp, sync_state, base_version)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'SYNCED', 1)
       ON CONFLICT(id) DO UPDATE SET source_apiary_id=excluded.source_apiary_id, target_apiary_id=excluded.target_apiary_id,
         hive_ids=excluded.hive_ids, departure_lat=excluded.departure_lat, departure_lng=excluded.departure_lng,
         arrival_lat=excluded.arrival_lat, arrival_lng=excluded.arrival_lng, notes=excluded.notes,
         technician_id=excluded.technician_id, client_timestamp=excluded.client_timestamp, sync_state='SYNCED'`,
      [movement._id, movement.source_apiary_id, movement.target_apiary_id, JSON.stringify(movement.hive_ids || []),
        departureLat ?? null, departureLng ?? null, arrivalLat ?? null, arrivalLng ?? null, movement.notes || '',
        movement.technician_id || 'field-tech-01', movement.client_timestamp || new Date().toISOString()],
    );
    applied += 1;
  }
  return applied;
}
export function pendingCount(): number {
  return rows<{ count: number }>(
    "SELECT COUNT(*) AS count FROM sync_outbox WHERE status IN ('PENDING', 'FAILED')",
  )[0]?.count ?? 0;
}

export function createHive(input: {
  apiary_id: string; queen_status: string; frame_count: number; brood_score: number; honey_kg: number; pest_flags: string[];
}) {
  const hiveId = id('hive');
  const payload = { id: hiveId, ...input, version: 1, client_timestamp: new Date().toISOString() };
  database.execute(
    'INSERT INTO hives (id, apiary_id, queen_status, frame_count, brood_score, pest_flags, honey_kg, version, sync_state, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)',
    [hiveId, input.apiary_id, input.queen_status, input.frame_count, input.brood_score, JSON.stringify(input.pest_flags), input.honey_kg, 'PENDING', payload.client_timestamp],
  );
  enqueue('hive', hiveId, 'CREATE', payload);
}

export function updateHive(hive: Hive) {
  const current = rows<{
    queen_status: string; frame_count: number; brood_score: number; pest_flags: string; honey_kg: number;
  }>(
    'SELECT queen_status, frame_count, brood_score, pest_flags, honey_kg FROM hives WHERE id = ?',
    [hive.id],
  )[0];
  if (!current) return;

  const changes: Record<string, unknown> = {};
  if (current.queen_status !== hive.queen_status) changes.queen_status = hive.queen_status;
  if (current.frame_count !== hive.frame_count) changes.frame_count = hive.frame_count;
  if (current.brood_score !== hive.brood_score) changes.brood_score = hive.brood_score;
  if (JSON.stringify(JSON.parse(current.pest_flags).sort()) !== JSON.stringify([...hive.pest_flags].sort())) {
    changes.pest_flags = hive.pest_flags;
  }
  if (current.honey_kg !== hive.honey_kg) changes.honey_kg = hive.honey_kg;
  if (Object.keys(changes).length === 0) return;

  const timestamp = new Date().toISOString();
  const payload = {
    id: hive.id, apiary_id: hive.apiary_id, base_version: hive.version,
    client_timestamp: timestamp, ...changes,
  };
  database.execute(
    'UPDATE hives SET queen_status = ?, frame_count = ?, brood_score = ?, pest_flags = ?, honey_kg = ?, sync_state = ?, updated_at = ? WHERE id = ?',
    [hive.queen_status, hive.frame_count, hive.brood_score, JSON.stringify(hive.pest_flags), hive.honey_kg, 'PENDING', timestamp, hive.id],
  );
  enqueue('hive', hive.id, 'UPDATE', payload);
}

export function createInspection(input: {
  hive_id: string; honey_kg: number; notes: string; latitude: number | null; longitude: number | null; media?: string[];
}) {
  const hive = listHives().find(item => item.id === input.hive_id);
  if (!hive) throw new Error('Hive was not found');
  const inspectionId = id('inspection');
  const timestamp = new Date().toISOString();
  const media = input.media ?? [];
  const payload = {
    id: inspectionId, ...input, apiary_id: hive.apiary_id, technician_id: 'field-tech-01',
    client_timestamp: timestamp, base_version: hive.version, media,
  };
  database.execute(
    'INSERT INTO inspections (id, hive_id, apiary_id, technician_id, honey_kg, notes, latitude, longitude, client_timestamp, media, sync_state, base_version) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [inspectionId, hive.id, hive.apiary_id, 'field-tech-01', input.honey_kg, input.notes, input.latitude, input.longitude, timestamp, JSON.stringify(media), 'PENDING', hive.version],
  );
  for (const path of media) {
    database.execute(
      'INSERT INTO inspection_media (media_id, inspection_id, local_path, upload_state) VALUES (?, ?, ?, ?)',
      [id('media'), inspectionId, path, 'PENDING'],
    );
  }
  enqueue('inspection', inspectionId, 'CREATE', payload);
}

export function createMovement(input: {
  source_apiary_id: string; target_apiary_id: string; hive_ids: string[]; notes: string;
  departure_lat: number | null; departure_lng: number | null; arrival_lat: number | null; arrival_lng: number | null;
}) {
  if (input.source_apiary_id === input.target_apiary_id) throw new Error('Choose two different apiaries');
  const movementId = id('movement');
  const timestamp = new Date().toISOString();
  const payload = { id: movementId, ...input, technician_id: 'field-tech-01', client_timestamp: timestamp, base_version: 1 };
  database.execute(
    'INSERT INTO hive_movements (id, source_apiary_id, target_apiary_id, hive_ids, departure_lat, departure_lng, arrival_lat, arrival_lng, notes, technician_id, client_timestamp, sync_state) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [movementId, input.source_apiary_id, input.target_apiary_id, JSON.stringify(input.hive_ids), input.departure_lat, input.departure_lng, input.arrival_lat, input.arrival_lng, input.notes, 'field-tech-01', timestamp, 'PENDING'],
  );
  for (const hiveId of input.hive_ids) {
    database.execute('UPDATE hives SET apiary_id = ?, sync_state = ?, updated_at = ? WHERE id = ?', [input.target_apiary_id, 'PENDING', timestamp, hiveId]);
  }
  enqueue('movement', movementId, 'MOVE_HIVES', payload);
}

export function mediaForInspection(inspectionId: string) {
  return rows<{ media_id: string; local_path: string; remote_path: string | null; upload_state: string }>(
    'SELECT media_id, local_path, remote_path, upload_state FROM inspection_media WHERE inspection_id = ? ORDER BY rowid',
    [inspectionId],
  );
}

export function setMediaUploaded(mediaId: string, remotePath: string) {
  database.execute(
    'UPDATE inspection_media SET remote_path = ?, upload_state = ?, attempts = attempts + 1 WHERE media_id = ?',
    [remotePath, 'UPLOADED', mediaId],
  );
}

export function setMediaFailed(mediaId: string) {
  database.execute(
    'UPDATE inspection_media SET upload_state = ?, attempts = attempts + 1 WHERE media_id = ?',
    ['FAILED', mediaId],
  );
}

export function queueItems() {
  return rows<{ client_tx_id: string; record_type: string; operation: string; payload: string; record_id: string; attempts: number }>(
    "SELECT client_tx_id, record_type, operation, payload, record_id, attempts FROM sync_outbox WHERE status IN ('PENDING', 'FAILED') ORDER BY created_at LIMIT 25",
  );
}

export function setQueueResult(clientTxId: string, status: 'SYNCED' | 'CONFLICT' | 'FAILED', error?: string) {
  database.execute(
    'UPDATE sync_outbox SET status = ?, attempts = attempts + 1, last_error = ? WHERE client_tx_id = ?',
    [status, error ?? null, clientTxId],
  );
  const item = rows<{ record_type: string; record_id: string }>(
    'SELECT record_type, record_id FROM sync_outbox WHERE client_tx_id = ?', [clientTxId],
  )[0];
  if (!item) return;
  const table = item.record_type === 'hive' ? 'hives' : item.record_type === 'inspection' ? 'inspections' : 'hive_movements';
  database.execute(`UPDATE ${table} SET sync_state = ? WHERE id = ?`, [status, item.record_id]);
}
