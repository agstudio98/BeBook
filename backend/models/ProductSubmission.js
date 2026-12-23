const mongoose = require('mongoose');

const productSubmissionSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 3, maxlength: 60 },
  author: { type: String, required: true, trim: true, maxlength: 80 },
  image: { type: String, required: true, maxlength: 5_500_000 },
  pdfUrl: { type: String, maxlength: 9_500_000, default: '' },
  description: { type: String, required: true, trim: true, minlength: 5, maxlength: 50 },
  category: { type: String, required: true, trim: true, maxlength: 40 },
  tags: [{ type: String, required: true, trim: true, maxlength: 20 }],
  price: { type: Number, required: true, min: 1, max: 100_000_000 },
  seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  sellerPseudonym: { type: String, required: true, trim: true, maxlength: 40 },
  status: { type: String, enum: ['pending', 'approving', 'approved', 'rejected'], default: 'pending', index: true },
  reviewNote: { type: String, trim: true, maxlength: 300, default: '' },
  moderationChecks: {
    isBook: { type: Boolean, default: false },
    relevantTitle: { type: Boolean, default: false },
    goodCondition: { type: Boolean, default: false },
    lawfulSale: { type: Boolean, default: false },
  },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  reviewedAt: { type: Date, default: null },
  publishedProduct: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', default: null },
}, { timestamps: true });

module.exports = mongoose.model('ProductSubmission', productSubmissionSchema);
