const { model, Schema } = require('mongoose');
const { opts } = require('./common');
module.exports = model('DroneFlight', new Schema({
  _id: String, technician_id: String, captured_at: Date, altitude_m: Number, gsd_cm: Number,
  bounding_box: { type: Schema.Types.Mixed, required: true }, intersecting_apiaries: [String],
  intersecting_crops: [String], metadata: { type: Schema.Types.Mixed },
}, opts).index({ bounding_box: '2dsphere' }));
