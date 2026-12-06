const mongoose = require('mongoose');

const statusHistorySchema = new mongoose.Schema({
  status: {
    type: String,
    enum: ['Requested', 'Accepted', 'On the way', 'In Progress', 'Completed', 'Cancelled'],
    required: true
  },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  note: { type: String, default: '' },
  timestamp: { type: Date, default: Date.now, immutable: true }
}, { _id: false });

const bookingSchema = new mongoose.Schema({
  trackingNumber: { type: String, unique: true, required: true }, // SH-2026-0001
  customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  provider: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  service: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', required: true },
  scheduledDate: { type: Date, required: true },
  address: { type: String, required: true },
  area: { type: String, required: true },
  amount: { type: Number, required: true },
  currentStatus: {
    type: String,
    enum: ['Requested', 'Accepted', 'On the way', 'In Progress', 'Completed', 'Cancelled'],
    default: 'Requested'
  },
  statusHistory: { type: [statusHistorySchema], default: [] },
  paymentStatus: { type: String, enum: ['unpaid', 'paid'], default: 'unpaid' }
}, { timestamps: true });

module.exports = mongoose.model('Booking', bookingSchema);
