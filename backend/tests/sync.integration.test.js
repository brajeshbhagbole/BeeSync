const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const request = require('supertest');
const app = require('../src/app');
const models = require('../src/models');

describe('BeeSync integration API', () => {
  let mongo;
  let previousApiKey;
  let previousModel;

  beforeAll(async () => {
    previousApiKey = process.env.OPENAI_API_KEY;
    previousModel = process.env.OPENAI_MODEL;
    delete process.env.OPENAI_API_KEY;
    delete process.env.OPENAI_MODEL;
    mongo = await MongoMemoryServer.create();
    await mongoose.connect(mongo.getUri());
    await Promise.all(Object.values(models).map(model => model.init()));
  });

  beforeEach(async () => {
    await Promise.all(Object.values(models).map(model => model.deleteMany({})));
    await models.Apiary.create({
      _id: 'apiary-a', name: 'Test Apiary',
      location: { type: 'Point', coordinates: [77.209, 28.614] },
    });
    await models.Hive.create({
      _id: 'hive-a', apiary_id: 'apiary-a', queen_status: 'ACTIVE',
      frame_count: 8, brood_score: 3, pest_flags: [], honey_kg: 5,
      version: 1,
      field_versions: { queen_status: 1, frame_count: 1, brood_score: 1, pest_flags: 1, honey_kg: 1 },
      applied_tx_ids: [],
    });
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await mongo?.stop();
    if (previousApiKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = previousApiKey;
    if (previousModel === undefined) delete process.env.OPENAI_MODEL;
    else process.env.OPENAI_MODEL = previousModel;
  });

  test('replaying a client_tx_id does not apply a hive create twice', async () => {
    const item = {
      client_tx_id: '00000000-0000-4000-8000-000000000001',
      record_type: 'hive', record_id: 'hive-new', operation: 'CREATE',
      payload: {
        id: 'hive-new', apiary_id: 'apiary-a', queen_status: 'ACTIVE',
        frame_count: 8, brood_score: 3, pest_flags: [], honey_kg: 4, client_timestamp: new Date().toISOString(),
      },
    };
    const first = await request(app).post('/api/sync/batch').send({ items: [item] }).expect(200);
    const retry = await request(app).post('/api/sync/batch').send({ items: [item] }).expect(200);
    expect(first.body.results[0].status).toBe('SYNCED');
    expect(retry.body.results[0]).toEqual(first.body.results[0]);
    expect(await models.Hive.countDocuments({ _id: 'hive-new' })).toBe(1);
  });

  test('auto-merges disjoint field edits and queues same-field edits as conflicts', async () => {
    const queen = {
      client_tx_id: '00000000-0000-4000-8000-000000000002',
      record_type: 'hive', record_id: 'hive-a', operation: 'UPDATE',
      payload: { id: 'hive-a', base_version: 1, queen_status: 'REQUEEN' },
    };
    const honey = {
      client_tx_id: '00000000-0000-4000-8000-000000000003',
      record_type: 'hive', record_id: 'hive-a', operation: 'UPDATE',
      payload: { id: 'hive-a', base_version: 1, honey_kg: 6 },
    };
    const sameField = {
      client_tx_id: '00000000-0000-4000-8000-000000000004',
      record_type: 'hive', record_id: 'hive-a', operation: 'UPDATE',
      payload: { id: 'hive-a', base_version: 1, honey_kg: 7 },
    };
    const merged = await request(app).post('/api/sync/batch').send({ items: [queen, honey] }).expect(200);
    const conflict = await request(app).post('/api/sync/batch').send({ items: [sameField] }).expect(200);
    const hive = await models.Hive.findById('hive-a').lean();

    expect(merged.body.results.map(result => result.status)).toEqual(['SYNCED', 'SYNCED']);
    expect(conflict.body.results[0].status).toBe('CONFLICT');
    expect(hive.queen_status).toBe('REQUEEN');
    expect(hive.honey_kg).toBe(6);
    expect(await models.Conflict.countDocuments({ status: 'OPEN' })).toBe(1);
  });

  test('keeps valid items when another item in the same batch is invalid', async () => {
    const items = [
      {
        client_tx_id: '00000000-0000-4000-8000-000000000005',
        record_type: 'hive', record_id: 'hive-new', operation: 'CREATE',
        payload: { id: 'hive-new', apiary_id: 'apiary-a', queen_status: 'ACTIVE', frame_count: 5, brood_score: 2, honey_kg: 1 },
      },
      {
        client_tx_id: '00000000-0000-4000-8000-000000000006',
        record_type: 'unknown', record_id: 'invalid', operation: 'NOPE', payload: {},
      },
    ];
    const response = await request(app).post('/api/sync/batch').send({ items }).expect(200);
    expect(response.body.results.map(result => result.status)).toEqual(['SYNCED', 'VALIDATION_ERROR']);
    expect(await models.Hive.exists({ _id: 'hive-new' })).toBeTruthy();
  });

  test('flags impossible travel by capture time, not delayed server receipt', async () => {
    const t0 = Date.now() - 10 * 60 * 1000;
    const createInspection = (tx, id, timestamp, longitude) => ({
      client_tx_id: tx, record_type: 'inspection', record_id: id, operation: 'CREATE',
      payload: {
        id, hive_id: 'hive-a', apiary_id: 'apiary-a', technician_id: 'tech-1',
        honey_kg: 0, notes: '', latitude: 28.614, longitude,
        client_timestamp: new Date(timestamp).toISOString(), media: [],
      },
    });
    const items = [
      createInspection('00000000-0000-4000-8000-000000000007', 'inspection-a', t0, 77.209),
      createInspection('00000000-0000-4000-8000-000000000008', 'inspection-b', Date.now(), 78.209),
    ];
    const response = await request(app).post('/api/sync/batch').send({ items }).expect(200);
    const inspection = await models.Inspection.findById('inspection-b').lean();
    expect(response.body.results[0].status).toBe('SYNCED');
    expect(inspection.flags).toContain('IMPOSSIBLE_TRAVEL_SPEED');
    expect(inspection.flags).toContain('SUSPICIOUS');
    expect(inspection.server_received_at).toBeTruthy();
  });

  test('returns a data_gaps warning when nearby Sentinel data is missing', async () => {
    const response = await request(app).post('/api/briefs/generate').send({ apiary_id: 'apiary-a' }).expect(200);
    expect(response.body.data_gaps).toEqual(expect.arrayContaining([
      expect.objectContaining({ code: 'SATELLITE_DATA_MISSING' }),
    ]));
    expect(response.body.llm_used).toBe(false);
  });
});
