const Booking = require('../models/Booking');
const Transaction = require('../models/Transaction');
const Notification = require('../models/Notification');

exports.getAdminStats = async (req, res) => {
  try {
    const byStatus = await Booking.aggregate([
      { $group: { _id: '$currentStatus', count: { $sum: 1 } } }
    ]);

    const byArea = await Booking.aggregate([
      { $group: { _id: '$area', count: { $sum: 1 }, revenue: { $sum: '$amount' } } }
    ]);

    const byCategory = await Booking.aggregate([
      {
        $lookup: {
          from: 'services',
          localField: 'service',
          foreignField: '_id',
          as: 'serviceDoc'
        }
      },
      { $unwind: '$serviceDoc' },
      {
        $group: {
          _id: '$serviceDoc.category',
          count: { $sum: 1 },
          revenue: { $sum: '$amount' }
        }
      }
    ]);

    const revenueAgg = await Transaction.aggregate([
      { $match: { status: 'success' } },
      { $group: { _id: null, totalRevenue: { $sum: '$amount' }, count: { $sum: 1 } } }
    ]);

    res.json({
      byStatus,
      byArea,
      byCategory,
      totalRevenue: revenueAgg[0]?.totalRevenue || 0,
      paidBookingsCount: revenueAgg[0]?.count || 0
    });
  } catch (error) {
    res.status(500).json({ message: 'Admin stats error', error: error.message });
  }
};

exports.getNotifications = async (req, res) => {
  try {
    const notifications = await Notification.find({ recipient: req.user._id }).sort({ createdAt: -1 });
    const unreadCount = await Notification.countDocuments({ recipient: req.user._id, isRead: false });
    res.json({ notifications, unreadCount });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching notifications', error: error.message });
  }
};

exports.markNotificationsRead = async (req, res) => {
  try {
    const { notificationId } = req.body;
    if (notificationId) {
      await Notification.findOneAndUpdate(
        { _id: notificationId, recipient: req.user._id },
        { isRead: true }
      );
    } else {
      await Notification.updateMany({ recipient: req.user._id, isRead: false }, { isRead: true });
    }
    res.json({ message: 'Notifications updated' });
  } catch (error) {
    res.status(500).json({ message: 'Error updating notifications', error: error.message });
  }
};
