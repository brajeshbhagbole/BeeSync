const { Schema } = require('mongoose');
const opts = { timestamps: true, versionKey: false };
const point = new Schema({
  type: { type: String, enum: ['Point'], default: 'Point' },
  coordinates: { type: [Number], required: true },
}, { _id: false });
module.exports = { Schema, opts, point };
