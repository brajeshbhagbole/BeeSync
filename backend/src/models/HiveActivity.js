const { model } = require('mongoose');
const { Schema, opts } = require('./common');

module.exports = model('HiveActivity', new Schema({
  _id: String,
  hive_id: { type: String, required: true, index: true },
  apiary_id: { type: String, index: true },
  technician_id: { type: String, required: true, index: true },
  action: { type: String, enum: ['CREATE', 'UPDATE'], required: true },
  changed_fields: { type: [String], default: [] },
  values: { type: Schema.Types.Mixed, default: {} },
  client_timestamp: { type: Date, index: true },
  server_received_at: { type: Date, default: Date.now },
}, opts).index({ technician_id: 1, client_timestamp: -1 }));
