const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  externalId: { type: String }, // Maps to customer_id / provider_id from Starter Pack
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['customer', 'provider', 'admin'], default: 'customer' },
  area: { type: String, default: 'Gulshan-e-Iqbal' },
  walletBalance: { type: Number, default: 10000 },

  providerProfile: {
    category: { type: String, default: '' },
    bio: { type: String, default: '' },
    documentUrl: { type: String, default: '' },
    verificationStatus: {
      type: String,
      enum: ['unsubmitted', 'pending', 'verified', 'rejected'],
      default: 'unsubmitted'
    },
    rejectionReason: { type: String, default: '' }
  }
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);
