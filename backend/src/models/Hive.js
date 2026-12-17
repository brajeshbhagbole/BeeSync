const { model } = require('mongoose');
const { Schema, opts } = require('./common');
module.exports = model('Hive', new Schema({
  _id: String, apiary_id: { type: String, index: true }, queen_status: { type: String, default: 'UNKNOWN' },
  frame_count: { type: Number, min: 0, default: 0 }, brood_score: { type: Number, min: 0, max: 5, default: 0 },
  pest_flags: { type: [String], default: [] }, honey_kg: { type: Number, min: 0, default: 0 },
  updated_by: { type: String, index: true }, updated_fields: { type: [String], default: [] },
  version: { type: Number, default: 1 }, field_versions: { type: Map, of: Number, default: {} },
  applied_tx_ids: { type: [String], default: [] },
}, opts));
