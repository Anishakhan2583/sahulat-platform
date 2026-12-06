const User = require('../models/User');
const Booking = require('../models/Booking');
const Transaction = require('../models/Transaction');

exports.payWithWallet = async (req, res) => {
  try {
    const { bookingId, idempotencyKey } = req.body;
    if (!idempotencyKey) {
      return res.status(400).json({ message: 'idempotencyKey is required' });
    }

    // 1. Idempotency Check: Return existing transaction on retry
    const existingTx = await Transaction.findOne({ idempotencyKey })
      .populate({ path: 'booking', populate: { path: 'service', select: 'title category' } })
      .populate('customer', 'name email area')
      .populate('provider', 'name email');

    if (existingTx) {
      return res.status(200).json({
        message: 'Idempotent replay: Payment already completed earlier',
        idempotentReplay: true,
        receipt: existingTx
      });
    }

    // 2. Verify Booking
    const booking = await Booking.findById(bookingId);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });

    if (booking.customer.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Forbidden: Not your booking' });
    }

    if (booking.paymentStatus === 'paid') {
      return res.status(400).json({ message: 'Booking is already paid' });
    }

    // 3. Check & Deduct Wallet Balance
    const customer = await User.findById(req.user._id);
    if (customer.walletBalance < booking.amount) {
      return res.status(400).json({ message: 'Insufficient Sahulat Wallet balance' });
    }

    customer.walletBalance -= booking.amount;
    await customer.save();

    await User.findByIdAndUpdate(booking.provider, {
      $inc: { walletBalance: booking.amount }
    });

    booking.paymentStatus = 'paid';
    await booking.save();

    // 4. Save Receipt Transaction
    const receiptNumber = `RCPT-${Date.now()}`;
    const tx = await Transaction.create({
      idempotencyKey,
      booking: booking._id,
      customer: customer._id,
      provider: booking.provider,
      amount: booking.amount,
      status: 'success',
      receiptNumber
    });

    const populatedReceipt = await Transaction.findById(tx._id)
      .populate({ path: 'booking', populate: { path: 'service', select: 'title category' } })
      .populate('customer', 'name email area')
      .populate('provider', 'name email');

    res.status(201).json({
      message: 'Payment successful',
      walletBalance: customer.walletBalance,
      receipt: populatedReceipt
    });
  } catch (error) {
    res.status(500).json({ message: 'Payment failed', error: error.message });
  }
};

exports.getReceiptByBooking = async (req, res) => {
  try {
    const receipt = await Transaction.findOne({ booking: req.params.bookingId })
      .populate({ path: 'booking', populate: { path: 'service', select: 'title category' } })
      .populate('customer', 'name email area')
      .populate('provider', 'name email');

    if (!receipt) return res.status(404).json({ message: 'Receipt not found' });
    res.json(receipt);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching receipt', error: error.message });
  }
};
