const { model } = require('mongoose');
const { Schema, opts, point } = require('./common');
module.exports = model('Apiary', new Schema({
  _id: String, name: { type: String, required: true }, location: point,
  state: { type: String, trim: true, default: 'Delhi' }, district: { type: String, trim: true, default: '' },
  village: { type: String, trim: true, default: '' }, pincode: { type: String, trim: true, default: '' },
  archived_at: { type: Date, default: null },
  boundary: { type: Schema.Types.Mixed }, version: { type: Number, default: 1 },
}, opts).index({ location: '2dsphere' }).index({ boundary: '2dsphere' }));
