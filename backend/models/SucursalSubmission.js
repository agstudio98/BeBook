const mongoose = require('mongoose');

const sucursalSubmissionSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
  kind: { type: String, enum: ['Librería', 'Biblioteca'], required: true },
  address: { type: String, required: true, trim: true, maxlength: 180 },
  city: { type: String, required: true, trim: true, maxlength: 80 },
  province: { type: String, required: true, trim: true, maxlength: 80 },
  postalCode: { type: String, trim: true, maxlength: 20, default: '' },
  country: { type: String, trim: true, maxlength: 80, default: 'Argentina' },
  phone: { type: String, required: true, trim: true, maxlength: 40 },
  email: { type: String, required: true, trim: true, lowercase: true, maxlength: 160 },
  contactName: { type: String, required: true, trim: true, maxlength: 100 },
  notes: { type: String, trim: true, maxlength: 1000, default: '' },
  requester: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending', index: true },
  reviewNote: { type: String, trim: true, maxlength: 300, default: '' },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  reviewedAt: { type: Date, default: null },
  publishedSucursal: { type: mongoose.Schema.Types.ObjectId, ref: 'Sucursal', default: null },
}, { timestamps: true });

module.exports = mongoose.model('SucursalSubmission', sucursalSubmissionSchema);
