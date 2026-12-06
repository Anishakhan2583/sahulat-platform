const mongoose = require('mongoose');

const serviceSchema = new mongoose.Schema({
  externalId: { type: String },
  provider: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  title: { type: String, required: true },
  category: { type: String, required: true }, // Home Services / Health
  description: { type: String, default: '' },
  price: { type: Number, required: true, min: 0 },
  area: { type: String, required: true },
  isActive: { type: Boolean, default: true }
}, { timestamps: true });

module.exports = mongoose.model('Service', serviceSchema);
