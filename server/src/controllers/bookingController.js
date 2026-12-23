const Booking = require('../models/Booking');
const env = require('../config/env');
const { AppError, asyncHandler } = require('../utils/errors');
const { generateTicketPDFBuffer } = require('../services/pdfService');
const { releaseBookedSeats } = require('../services/seatHoldService');

async function loadAuthorizedBooking(bookingId, user) {
  const booking = await Booking.findById(bookingId)
    .populate('movieId', 'title slug tagline durationMinutes certificate language formats posterUrl motif rating')
    .populate('theatreId', 'name city address amenities')
    .populate('showId', 'screenName format language startTime endTime status')
    .populate('userId', 'name email phone');

  if (!booking) {
    throw new AppError('Booking not found.', 404, 'BOOKING_NOT_FOUND');
  }

  const ownerId = booking.userId?._id || booking.userId;
  if (String(ownerId) !== String(user._id) && user.role !== 'admin') {
    throw new AppError('You do not have permission to access this booking.', 403, 'FORBIDDEN');
  }

  return booking;
}

const listMyBookings = asyncHandler(async (req, res) => {
  const bookings = await Booking.find({
    userId: req.user._id,
    status: { $in: ['confirmed', 'cancelled', 'refunded', 'pending'] },
  })
    .populate('movieId', 'title slug durationMinutes certificate language posterUrl motif rating')
    .populate('theatreId', 'name city address')
    .populate('showId', 'screenName format language startTime endTime status')
    .sort({ createdAt: -1 })
    .lean();

  const now = Date.now();
  const cutoffMs = env.cancellationCutoffMinutes * 60 * 1000;

  const enriched = bookings
    .filter((b) => !(b.status === 'pending' && new Date(b.holdExpiresAt).getTime() <= now))
    .map((b) => {
      const showMs = b.showId?.startTime ? new Date(b.showId.startTime).getTime() : 0;
      const canCancel =
        b.status === 'confirmed' && !b.checkedIn?.isCheckedIn && showMs - now >= cutoffMs;
      return {
        ...b,
        canCancel,
        cancellationCutoffMinutes: env.cancellationCutoffMinutes,
      };
    });

  res.json({ success: true, count: enriched.length, bookings: enriched });
});

const getBookingById = asyncHandler(async (req, res) => {
  const booking = await loadAuthorizedBooking(req.params.id, req.user);
  const now = Date.now();
  const showMs = booking.showId?.startTime ? new Date(booking.showId.startTime).getTime() : 0;
  const cutoffMs = env.cancellationCutoffMinutes * 60 * 1000;
  const canCancel =
    booking.status === 'confirmed' && !booking.checkedIn?.isCheckedIn && showMs - now >= cutoffMs;

  res.json({
    success: true,
    booking: {
      ...booking.toObject(),
      canCancel,
      cancellationCutoffMinutes: env.cancellationCutoffMinutes,
    },
  });
});

const downloadTicketPDF = asyncHandler(async (req, res) => {
  const booking = await loadAuthorizedBooking(req.params.id, req.user);
  if (booking.status !== 'confirmed') {
    throw new AppError(
      'PDF tickets are available only for confirmed bookings.',
      400,
      'TICKET_NOT_CONFIRMED'
    );
  }

  const pdfBuffer = await generateTicketPDFBuffer(booking);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="IMovies-${booking.bookingCode}.pdf"`
  );
  res.setHeader('Content-Length', pdfBuffer.length);
  res.send(pdfBuffer);
});

const cancelBooking = asyncHandler(async (req, res) => {
  const booking = await loadAuthorizedBooking(req.params.id, req.user);

  if (booking.status !== 'confirmed') {
    throw new AppError('Only confirmed bookings can be cancelled.', 400, 'NOT_CANCELLABLE');
  }
  if (booking.checkedIn?.isCheckedIn) {
    throw new AppError('Checked-in tickets cannot be cancelled.', 400, 'ALREADY_CHECKED_IN');
  }

  const showStartMs = new Date(booking.showId.startTime).getTime();
  const minutesUntilShow = (showStartMs - Date.now()) / 60000;
  if (minutesUntilShow < env.cancellationCutoffMinutes) {
    throw new AppError(
      `Cancellation is allowed up to ${env.cancellationCutoffMinutes} minutes before showtime.`,
      400,
      'PAST_CANCELLATION_CUTOFF'
    );
  }

  // Refund seat subtotal (convenience fee non-refundable policy)
  const refundAmount = Math.max(0, Number(booking.pricing.seatSubtotal || 0));

  booking.status = 'cancelled';
  booking.cancellation = {
    cancelledAt: new Date(),
    reason: req.body?.reason || 'Cancelled by customer',
    refundStatus: booking.payment?.isDemo ? 'demo_refunded' : 'initiated',
    refundAmount,
  };
  await booking.save();

  // Immediately release booked seats so others can book them
  await releaseBookedSeats({
    showId: booking.showId._id,
    seatIds: booking.seats.map((s) => s.seatId),
    bookingId: booking._id,
  });

  res.json({
    success: true,
    message: 'Booking cancelled and seats released.',
    booking: {
      ...booking.toObject(),
      canCancel: false,
    },
  });
});

module.exports = {
  listMyBookings,
  getBookingById,
  downloadTicketPDF,
  cancelBooking,
};
