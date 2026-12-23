const Show = require('../models/Show');
const Theatre = require('../models/Theatre');
const SeatLock = require('../models/SeatLock');
const Booking = require('../models/Booking');
const env = require('../config/env');
const { AppError, asyncHandler } = require('../utils/errors');
const { generateBookingCode } = require('../utils/codeGenerator');
const { calculatePricing } = require('../services/pricingService');
const {
  buildShowSeatMap,
  holdSeatsAtomically,
  releaseSeats,
} = require('../services/seatHoldService');

const listShows = asyncHandler(async (req, res) => {
  const { movieId, city, date, format } = req.query;
  const now = new Date();
  const filter = {
    status: 'scheduled',
    startTime: { $gte: new Date(now.getTime() - 10 * 60 * 1000) },
  };

  if (movieId) filter.movieId = movieId;
  if (city && city !== 'All') {
    filter.city = new RegExp(`^${city.trim()}$`, 'i');
  }
  if (format && format !== 'All') {
    filter.format = new RegExp(`^${format.trim()}$`, 'i');
  }

  if (date) {
    const startOfDay = new Date(`${date}T00:00:00`);
    const endOfDay = new Date(`${date}T23:59:59.999`);
    if (!Number.isNaN(startOfDay.getTime())) {
      const lowerBound = startOfDay > now ? startOfDay : new Date(now.getTime() - 10 * 60 * 1000);
      filter.startTime = { $gte: lowerBound, $lte: endOfDay };
    }
  }

  const shows = await Show.find(filter)
    .populate('theatreId', 'name city address amenities screens')
    .populate('movieId', 'title durationMinutes certificate language formats motif posterUrl')
    .sort({ startTime: 1 })
    .lean();

  // Compute live occupancy counts in one aggregation
  const showIds = shows.map((s) => s._id);
  const activeLocks = showIds.length
    ? await SeatLock.aggregate([
        {
          $match: {
            showId: { $in: showIds },
            $or: [{ status: 'booked' }, { status: 'held', expiresAt: { $gt: now } }],
          },
        },
        { $group: { _id: '$showId', count: { $sum: 1 } } },
      ])
    : [];
  const lockCounts = new Map(activeLocks.map((a) => [String(a._id), a.count]));

  const hydrated = shows.map((show) => {
    const screen = show.theatreId?.screens?.find((s) => s.screenId === show.screenId);
    const totalSeats = screen
      ? screen.categories.reduce((acc, cat) => acc + cat.rows.length * screen.seatsPerRow, 0)
      : 60;
    const occupied = lockCounts.get(String(show._id)) || 0;
    const availableSeats = Math.max(0, totalSeats - occupied);

    const theatreSafe = show.theatreId
      ? {
          _id: show.theatreId._id,
          name: show.theatreId.name,
          city: show.theatreId.city,
          address: show.theatreId.address,
          amenities: show.theatreId.amenities,
        }
      : null;

    return {
      ...show,
      theatreId: theatreSafe,
      availability: {
        total: totalSeats,
        available: availableSeats,
        occupancyRatio: totalSeats > 0 ? occupied / totalSeats : 0,
      },
    };
  });

  res.json({ success: true, count: hydrated.length, shows: hydrated });
});

const getShowById = asyncHandler(async (req, res) => {
  const show = await Show.findById(req.params.id)
    .populate('movieId')
    .populate('theatreId', 'name city address amenities screens')
    .lean();
  if (!show) {
    throw new AppError('Show not found.', 404, 'SHOW_NOT_FOUND');
  }
  const theatreSafe = show.theatreId
    ? {
        _id: show.theatreId._id,
        name: show.theatreId.name,
        city: show.theatreId.city,
        address: show.theatreId.address,
        amenities: show.theatreId.amenities,
      }
    : null;
  res.json({ success: true, show: { ...show, theatreId: theatreSafe } });
});

const getShowSeats = asyncHandler(async (req, res) => {
  const show = await Show.findById(req.params.id).populate('movieId').lean();
  if (!show) {
    throw new AppError('Show not found.', 404, 'SHOW_NOT_FOUND');
  }
  const theatre = await Theatre.findById(show.theatreId).lean();
  if (!theatre) {
    throw new AppError('Theatre not found for this show.', 404, 'THEATRE_NOT_FOUND');
  }

  const seatMap = await buildShowSeatMap(show, theatre, req.user?._id || null);

  res.json({
    success: true,
    show: {
      _id: show._id,
      movie: show.movieId,
      theatre: {
        _id: theatre._id,
        name: theatre.name,
        city: theatre.city,
        address: theatre.address,
      },
      screenName: show.screenName,
      format: show.format,
      language: show.language,
      startTime: show.startTime,
      endTime: show.endTime,
      status: show.status,
    },
    pricingRules: {
      convenienceFeePerSeat: env.convenienceFeePerSeat,
      gstRate: env.gstRate,
      maxSeatsPerBooking: env.maxSeatsPerBooking,
      holdMinutes: env.seatHoldMinutes,
    },
    ...seatMap,
  });
});

const holdSeats = asyncHandler(async (req, res) => {
  const { seatIds } = req.body;
  const show = await Show.findById(req.params.id);
  if (!show || show.status !== 'scheduled') {
    throw new AppError('This show is not open for booking.', 404, 'SHOW_UNAVAILABLE');
  }
  if (new Date(show.startTime).getTime() <= Date.now()) {
    throw new AppError('This show has already started.', 400, 'SHOW_STARTED');
  }

  const theatre = await Theatre.findById(show.theatreId).lean();
  if (!theatre) {
    throw new AppError('Theatre not found.', 404, 'THEATRE_NOT_FOUND');
  }

  // Expire any stale pending bookings for this user on the same show
  await Booking.updateMany(
    {
      userId: req.user._id,
      showId: show._id,
      status: 'pending',
    },
    { $set: { status: 'expired' } }
  );

  const hold = await holdSeatsAtomically({
    show,
    theatre,
    seatIds,
    userId: req.user._id,
  });

  const pricing = calculatePricing(hold.seats);
  const booking = await Booking.create({
    bookingCode: generateBookingCode(),
    userId: req.user._id,
    showId: show._id,
    movieId: show.movieId,
    theatreId: show.theatreId,
    holdToken: hold.holdToken,
    seats: hold.seats,
    pricing: {
      seatSubtotal: pricing.seatSubtotal,
      convenienceFee: pricing.convenienceFee,
      gstAmount: pricing.gstAmount,
      totalAmount: pricing.totalAmount,
      currency: pricing.currency,
    },
    status: 'pending',
    holdExpiresAt: hold.expiresAt,
  });

  res.status(201).json({
    success: true,
    bookingId: booking._id,
    bookingCode: booking.bookingCode,
    holdToken: hold.holdToken,
    holdExpiresAt: hold.expiresAt,
    seats: hold.seats,
    pricing: booking.pricing,
  });
});

const releaseShowSeats = asyncHandler(async (req, res) => {
  const { seatIds, holdToken } = req.body || {};
  const released = await releaseSeats({
    showId: req.params.id,
    seatIds,
    userId: req.user._id,
    holdToken: holdToken || null,
  });

  if (holdToken) {
    await Booking.updateMany(
      {
        showId: req.params.id,
        userId: req.user._id,
        holdToken,
        status: 'pending',
      },
      { $set: { status: 'expired' } }
    );
  }

  res.json({ success: true, released });
});

module.exports = {
  listShows,
  getShowById,
  getShowSeats,
  holdSeats,
  releaseShowSeats,
};
