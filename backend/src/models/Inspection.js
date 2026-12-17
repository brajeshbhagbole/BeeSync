const { model } = require('mongoose');
const { Schema, opts, point } = require('./common');
module.exports = model('Inspection', new Schema({
  _id: String, hive_id: { type: String, index: true }, apiary_id: String, technician_id: String,
  honey_harvest_kg: { type: Number, min: 0, default: 0 }, notes: String, location: point,
  client_timestamp: { type: Date, index: true }, server_received_at: { type: Date, default: Date.now },
  flags: { type: [String], default: [] }, media: [{ media_id: String, path: String }],
  applied_tx_ids: { type: [String], default: [] },
}, opts).index({ technician_id: 1, client_timestamp: 1 }));
