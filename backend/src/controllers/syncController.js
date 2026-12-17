const { processBatch } = require('../services/sync');
const { Apiary, Hive, Inspection, HiveMovement, Conflict } = require('../models');

async function createBatch(req, res) {
  const { items, technician_id: technicianId } = req.body || {};
  if (!Array.isArray(items) || items.length === 0) return res.status(400).json({ error: 'items must be a non-empty array' });
  if (items.length > 25) return res.status(413).json({ error: 'A sync batch is limited to 25 items' });
  if (items.some(item => !item || typeof item !== 'object' || Array.isArray(item))) {
    return res.status(400).json({ error: 'Each batch item must be an object' });
  }
  const normalized = items.map(item => ({ ...item, technician_id: item.technician_id || technicianId }));
  res.json({ results: await processBatch(normalized) });
}

async function pullChanges(req, res) {
  const since = req.query.since ? new Date(req.query.since) : null;
  if (since && Number.isNaN(since.getTime())) return res.status(400).json({ error: 'since must be an ISO timestamp' });
  const changed = since ? { updatedAt: { $gt: since } } : {};
  const [apiaries, hives, inspections, movements, conflicts] = await Promise.all([
    Apiary.find(changed).lean(), Hive.find(changed).lean(),
    Inspection.find(since ? { server_received_at: { $gt: since } } : {}).lean(),
    HiveMovement.find(changed).lean(), Conflict.find({ status: 'OPEN' }).lean(),
  ]);
  res.json({ server_time: new Date().toISOString(), apiaries, hives, inspections, movements, conflicts });
}

module.exports = { createBatch, pullChanges };
