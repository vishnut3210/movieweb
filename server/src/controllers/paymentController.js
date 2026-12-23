const Booking = require('../models/Booking');
const { AppError, asyncHandler } = require('../utils/errors');
const { calculatePricing } = require('../services/pricingService');
const {
  createPaymentOrder,
  verifyPaymentSignature,
  createDemoTestPayment,
  isDemoMode,
  isRazorpayLive,
} = require('../services/paymentService');
const { confirmHeldSeats } = require('../services/seatHoldService');
const { generateTicketQR } = require('../services/qrService');
const { generateTicketPDFBuffer } = require('../services/pdfService');
const { sendBookingConfirmationEmail } = require('../services/emailService');

const createOrder = asyncHandler(async (req, res) => {
  const { bookingId } = req.body;
  const booking = await Booking.findById(bookingId)
    .populate('movieId', 'title')
    .populate('theatreId', 'name city')
    .populate('showId', 'startTime screenName');

  if (!booking) {
    throw new AppError('Booking not found.', 404, 'BOOKING_NOT_FOUND');
  }
  if (String(booking.userId) !== String(req.user._id)) {
    throw new AppError('Unauthorized booking access.', 403, 'FORBIDDEN');
  }
  if (booking.status !== 'pending') {
    throw new AppError(`Booking is already ${booking.status}.`, 400, 'BOOKING_NOT_PENDING');
  }
  if (new Date(booking.holdExpiresAt).getTime() <= Date.now()) {
    booking.status = 'expired';
    await booking.save();
    throw new AppError('Your seat hold has expired. Please select seats again.', 409, 'HOLD_EXPIRED');
  }

  // Always recompute authoritative total from DB seats (never trust client input)
  const pricing = calculatePricing(booking.seats);
  booking.pricing = {
    seatSubtotal: pricing.seatSubtotal,
    convenienceFee: pricing.convenienceFee,
    gstAmount: pricing.gstAmount,
    totalAmount: pricing.totalAmount,
    currency: pricing.currency,
  };

  const order = await createPaymentOrder({
    amountInPaise: pricing.amountInPaise,
    currency: pricing.currency,
    receipt: booking.bookingCode,
    notes: {
      bookingId: String(booking._id),
      bookingCode: booking.bookingCode,
    },
  });

  booking.payment = {
    provider: 'razorpay',
    orderId: order.orderId,
    status: 'order_created',
    isDemo: order.isDemo,
  };
  await booking.save();

  res.json({
    success: true,
    orderId: order.orderId,
    amount: order.amount,
    currency: order.currency,
    keyId: order.keyId,
    isDemo: order.isDemo,
    bookingCode: booking.bookingCode,
    pricing: booking.pricing,
    prefill: {
      name: req.user.name,
      email: req.user.email,
      contact: req.user.phone || '',
    },
  });
});

/**
 * Only active when DEMO_PAYMENT_MODE=true and no live Razorpay keys are set.
 * Returns a signed test payment payload that the client must still verify via /verify.
 */
const simulateDemoPayment = asyncHandler(async (req, res) => {
  if (!isDemoMode) {
    throw new AppError('Demo payment simulator is disabled.', 403, 'DEMO_DISABLED');
  }
  const { bookingId } = req.body;
  const booking = await Booking.findById(bookingId);
  if (!booking) throw new AppError('Booking not found.', 404, 'BOOKING_NOT_FOUND');
  if (String(booking.userId) !== String(req.user._id)) {
    throw new AppError('Forbidden.', 403, 'FORBIDDEN');
  }
  if (!booking.payment?.orderId || !booking.payment.isDemo) {
    throw new AppError('No demo order exists for this booking.', 400, 'NO_DEMO_ORDER');
  }

  const payload = createDemoTestPayment(booking.payment.orderId);
  res.json({ success: true, ...payload });
});

const verifyPayment = asyncHandler(async (req, res) => {
  const { bookingId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

  const booking = await Booking.findById(bookingId);
  if (!booking) {
    throw new AppError('Booking not found.', 404, 'BOOKING_NOT_FOUND');
  }
  if (String(booking.userId) !== String(req.user._id)) {
    throw new AppError('Unauthorized booking access.', 403, 'FORBIDDEN');
  }
  if (booking.status === 'confirmed') {
    const populated = await Booking.findById(booking._id)
      .populate('movieId', 'title slug durationMinutes certificate language posterUrl motif')
      .populate('theatreId', 'name city address')
      .populate('showId', 'screenName format language startTime endTime');
    return res.json({ success: true, booking: populated, alreadyConfirmed: true });
  }
  if (booking.status !== 'pending') {
    throw new AppError(`Booking cannot be confirmed from status: ${booking.status}.`, 400, 'INVALID_STATUS');
  }

  if (booking.payment?.orderId !== razorpay_order_id) {
    throw new AppError('Payment order mismatch.', 400, 'ORDER_MISMATCH');
  }

  const validSignature = verifyPaymentSignature({
    orderId: razorpay_order_id,
    paymentId: razorpay_payment_id,
    signature: razorpay_signature,
    isDemo: Boolean(booking.payment?.isDemo),
  });

  if (!validSignature) {
    booking.payment.status = 'verification_failed';
    await booking.save();
    throw new AppError('Payment signature verification failed.', 400, 'INVALID_SIGNATURE');
  }

  // Atomically finalize held seats into permanently booked seats
  await confirmHeldSeats({
    showId: booking.showId,
    seatIds: booking.seats.map((s) => s.seatId),
    userId: req.user._id,
    bookingId: booking._id,
    holdToken: booking.holdToken,
  });

  const qr = await generateTicketQR(booking.bookingCode, String(booking._id));

  booking.status = 'confirmed';
  booking.payment = {
    ...booking.payment.toObject(),
    paymentId: razorpay_payment_id,
    signature: razorpay_signature,
    status: 'verified',
    verifiedAt: new Date(),
  };
  booking.qrPayload = qr.payload;
  booking.qrCodeDataUrl = qr.dataUrl;
  await booking.save();

  const populated = await Booking.findById(booking._id)
    .populate('movieId', 'title slug durationMinutes certificate language posterUrl motif rating')
    .populate('theatreId', 'name city address')
    .populate('showId', 'screenName format language startTime endTime')
    .populate('userId', 'name email phone');

  // Fire-and-forget PDF + email notification (never fails booking confirmation)
  setImmediate(async () => {
    try {
      const pdfBuffer = await generateTicketPDFBuffer(populated);
      await sendBookingConfirmationEmail({
        to: populated.userId.email,
        userName: populated.userId.name,
        booking: populated,
        pdfBuffer,
      });
    } catch (emailErr) {
      console.error('[email] Failed to send confirmation email:', emailErr.message);
    }
  });

  res.json({
    success: true,
    message: 'Payment verified and ticket confirmed.',
    booking: populated,
    paymentMode: isRazorpayLive ? 'razorpay_test' : 'demo',
  });
});

module.exports = { createOrder, simulateDemoPayment, verifyPayment };
