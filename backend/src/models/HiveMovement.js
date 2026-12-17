const { model } = require('mongoose');
const { opts, point } = require('./common');
module.exports = model('HiveMovement', new (require('mongoose').Schema)({
  _id: String, source_apiary_id: String, target_apiary_id: String, hive_ids: [String],
  departure: point, arrival: point, notes: String, technician_id: String, client_timestamp: Date,
  flags: { type: [String], default: [] }, applied_tx_ids: { type: [String], default: [] },
}, opts));
