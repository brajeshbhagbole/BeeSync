const { model, Schema } = require('mongoose');
const { opts } = require('./common');
module.exports = model('CropObservation', new Schema({
  _id: String, source: { type: String, enum: ['SENTINEL-1', 'SENTINEL-2', 'DRONE'], required: true },
  acquired_at: { type: Date, required: true, index: true }, geometry: { type: Schema.Types.Mixed, required: true },
  indices: { type: Schema.Types.Mixed, default: {} }, crop_type: String, risk: String, source_ref: String,
  created_at: { type: Date, default: Date.now },
}, opts).index({ geometry: '2dsphere' }));
