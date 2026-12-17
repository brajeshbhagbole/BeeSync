const { model, Schema } = require('mongoose');
const { opts } = require('./common');
module.exports = model('Conflict', new Schema({
  client_tx_id: { type: String, required: true, unique: true }, record_id: String, record_type: String,
  fields: [String], server_value: Schema.Types.Mixed, client_value: Schema.Types.Mixed,
  technician_id: String, status: { type: String, enum: ['OPEN', 'RESOLVED'], default: 'OPEN' },
  resolution: String, resolved_value: Schema.Types.Mixed,
}, opts));
