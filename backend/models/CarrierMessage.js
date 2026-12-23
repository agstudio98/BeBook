const mongoose = require('mongoose');

const carrierMessageSchema = mongoose.Schema({
  provider: { type: String, enum: ['oca', 'andreani'], required: true, index: true },
  order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
  sender: { type: String, enum: ['admin', 'distributor'], required: true },
  text: { type: String, required: true, trim: true, maxlength: 2000 },
  createdAt: { type: Date, default: Date.now },
}, { versionKey: false });

module.exports = mongoose.model('CarrierMessage', carrierMessageSchema);
