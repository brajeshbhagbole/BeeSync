const { model, Schema } = require('mongoose');
const { opts } = require('./common');
module.exports = model('ProcessedTx', new Schema({
  _id: String, state: { type: String, enum: ['PROCESSING', 'DONE'], default: 'PROCESSING' }, result: Schema.Types.Mixed,
}, opts));
