const express = require('express');
const router = express.Router();
const { protect, authorizeRoles, checkOwnership } = require('../middleware/authMiddleware');
const { upload } = require('../config/cloudinary');
const Booking = require('../models/Booking');
const ContactMessage = require('../models/ContactMessage');

const {
  applyVerification,
  verifyProvider,
  getProviders,
  createService,
  getServices
} = require('../controllers/providerController');

const {
  createBooking,
  updateBookingStatus,
  getMyBookings
} = require('../controllers/bookingController');

const {
  payWithWallet,
  getReceiptByBooking
} = require('../controllers/paymentController');

const {
  getAdminStats,
  getNotifications,
  markNotificationsRead
} = require('../controllers/adminController');

// Providers & Services
router.get('/providers', protect, getProviders);
router.post('/providers/apply', protect, authorizeRoles('provider'), upload.single('document'), applyVerification);
router.patch('/providers/:id/verify', protect, authorizeRoles('admin'), verifyProvider);

router.get('/services', getServices);
router.post('/services', protect, authorizeRoles('provider'), createService);

// Bookings
router.post('/bookings', protect, authorizeRoles('customer'), createBooking);
router.get('/bookings', protect, getMyBookings);
router.patch('/bookings/:id/status', protect, checkOwnership(Booking, ['customer', 'provider']), updateBookingStatus);

// Payments & Receipts
router.post('/payments/pay', protect, authorizeRoles('customer'), payWithWallet);
router.get('/payments/receipt/:bookingId', protect, getReceiptByBooking);

// Admin & Notifications
router.get('/admin/stats', protect, authorizeRoles('admin'), getAdminStats);
router.get('/notifications', protect, getNotifications);
router.patch('/notifications/mark-read', protect, markNotificationsRead);

// Contact Support Inquiries
router.post('/contact', async (req, res) => {
  try {
    const msg = await ContactMessage.create(req.body);
    res.status(201).json({ message: 'Inquiry saved successfully', data: msg });
  } catch (err) {
    res.status(500).json({ message: 'Failed to submit inquiry', error: err.message });
  }
});

router.get('/contact', protect, authorizeRoles('admin'), async (req, res) => {
  try {
    const messages = await ContactMessage.find().sort({ createdAt: -1 });
    res.json(messages);
  } catch (err) {
    res.status(500).json({ message: 'Error fetching inquiries', error: err.message });
  }
});

module.exports = router;
