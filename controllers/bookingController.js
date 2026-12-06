const Booking = require('../models/Booking');
const Service = require('../models/Service');
const Notification = require('../models/Notification');

const generateTrackingNumber = async () => {
  const count = await Booking.countDocuments();
  return `SH-2026-${String(count + 1).padStart(4, '0')}`;
};

const emitNotification = async (io, recipientId, title, message, bookingId, eventName, payload) => {
  const notification = await Notification.create({
    recipient: recipientId,
    title,
    message,
    bookingId
  });

  if (io) {
    io.to(recipientId.toString()).emit(eventName, { notification, ...payload });
  }
};

exports.createBooking = async (req, res) => {
  try {
    const { serviceId, scheduledDate, address, area } = req.body;
    const service = await Service.findById(serviceId);
    if (!service) return res.status(404).json({ message: 'Service not found' });

    const trackingNumber = await generateTrackingNumber();

    const booking = await Booking.create({
      trackingNumber,
      customer: req.user._id,
      provider: service.provider,
      service: service._id,
      scheduledDate,
      address,
      area: area || service.area,
      amount: service.price,
      currentStatus: 'Requested',
      statusHistory: [
        {
          status: 'Requested',
          updatedBy: req.user._id,
          note: 'Booking requested by customer'
        }
      ]
    });

    const populated = await Booking.findById(booking._id)
      .populate('customer', 'name email area')
      .populate('provider', 'name email providerProfile.verificationStatus')
      .populate('service', 'title category price');

    const io = req.app.get('io');
    await emitNotification(
      io,
      service.provider,
      'New Job Request!',
      `New booking ${trackingNumber} (${service.title}) received.`,
      booking._id,
      'new_booking_alert',
      { booking: populated }
    );

    res.status(201).json(populated);
  } catch (error) {
    res.status(500).json({ message: 'Error creating booking', error: error.message });
  }
};

exports.updateBookingStatus = async (req, res) => {
  try {
    const { status, note } = req.body;
    const validStatuses = ['Requested', 'Accepted', 'On the way', 'In Progress', 'Completed', 'Cancelled'];

    if (!validStatuses.includes(status)) {
      return res.status(400).json({ message: 'Invalid status value' });
    }

    const booking = req.resource;

    if (['Completed', 'Cancelled'].includes(booking.currentStatus)) {
      return res.status(400).json({ message: `Cannot update a ${booking.currentStatus} booking` });
    }

    if (req.user.role === 'customer' && status !== 'Cancelled') {
      return res.status(403).json({ message: 'Customers can only cancel bookings' });
    }

    // Immutable history append: never edit past entries
    booking.currentStatus = status;
    booking.statusHistory.push({
      status,
      updatedBy: req.user._id,
      note: note || `Status updated to ${status}`
    });

    await booking.save();

    const updated = await Booking.findById(booking._id)
      .populate('customer', 'name email area')
      .populate('provider', 'name email providerProfile.verificationStatus')
      .populate('service', 'title category price');

    const io = req.app.get('io');
    const targetUser =
      req.user._id.toString() === booking.customer.toString() ? booking.provider : booking.customer;

    await emitNotification(
      io,
      targetUser,
      `Booking ${booking.trackingNumber} Updated`,
      `Status changed to "${status}"`,
      booking._id,
      'booking_status_updated',
      { booking: updated }
    );

    res.json(updated);
  } catch (error) {
    res.status(500).json({ message: 'Error updating status', error: error.message });
  }
};

exports.getMyBookings = async (req, res) => {
  try {
    const filter = {};
    if (req.user.role === 'customer') filter.customer = req.user._id;
    else if (req.user.role === 'provider') filter.provider = req.user._id;

    if (req.query.status) filter.currentStatus = req.query.status;
    if (req.query.area) filter.area = req.query.area;
    if (req.query.trackingNumber) {
      filter.trackingNumber = { $regex: req.query.trackingNumber, $options: 'i' };
    }

    const bookings = await Booking.find(filter)
      .populate('customer', 'name email area')
      .populate('provider', 'name email providerProfile.verificationStatus')
      .populate('service', 'title category price')
      .sort({ createdAt: -1 });

    res.json(bookings);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching bookings', error: error.message });
  }
};
