const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema({
  idempotencyKey: { type: String, unique: true, required: true },
  booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true },
  customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  provider: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  amount: { type: Number, required: true },
  status: { type: String, enum: ['success', 'failed'], default: 'success' },
  receiptNumber: { type: String, unique: true, required: true }
}, { timestamps: true });

module.exports = mongoose.model('Transaction', transactionSchema);
