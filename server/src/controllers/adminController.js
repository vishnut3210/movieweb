const Movie = require('../models/Movie');
const Theatre = require('../models/Theatre');
const Show = require('../models/Show');
const Booking = require('../models/Booking');
const SeatLock = require('../models/SeatLock');
const User = require('../models/User');
const { AppError, asyncHandler } = require('../utils/errors');
const { slugify } = require('../utils/codeGenerator');
const { verifyBookingPayload } = require('../services/qrService');
const { uploadPosterBuffer } = require('../services/uploadService');

const getOverview = asyncHandler(async (_req, res) => {
  const now = new Date();
  const [
    movieCount,
    theatreCount,
    activeShows,
    userCount,
    bookingStats,
    recentBookings,
    bookedSeatsCount,
  ] = await Promise.all([
    Movie.countDocuments({ isActive: true }),
    Theatre.countDocuments({ isActive: true }),
    Show.countDocuments({ status: 'scheduled', startTime: { $gte: now } }),
    User.countDocuments({ role: 'user' }),
    Booking.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          revenue: { $sum: '$pricing.totalAmount' },
        },
      },
    ]),
    Booking.find({ status: { $in: ['confirmed', 'cancelled', 'refunded'] } })
      .populate('userId', 'name email')
      .populate('movieId', 'title')
      .populate('theatreId', 'name city')
      .populate('showId', 'startTime screenName')
      .sort({ createdAt: -1 })
      .limit(8)
      .lean(),
    SeatLock.countDocuments({ status: 'booked' }),
  ]);

  const byStatus = new Map(bookingStats.map((s) => [s._id, s]));
  const confirmed = byStatus.get('confirmed') || { count: 0, revenue: 0 };
  const cancelled = byStatus.get('cancelled') || { count: 0, revenue: 0 };

  res.json({
    success: true,
    stats: {
      movies: movieCount,
      theatres: theatreCount,
      activeShows,
      users: userCount,
      confirmedBookings: confirmed.count,
      cancelledBookings: cancelled.count,
      totalRevenue: Math.round(confirmed.revenue * 100) / 100,
      seatsSold: bookedSeatsCount,
    },
    recentBookings,
  });
});

// --- Movies CRUD ---
const adminListMovies = asyncHandler(async (_req, res) => {
  const movies = await Movie.find().sort({ createdAt: -1 }).lean();
  res.json({ success: true, movies });
});

const adminCreateMovie = asyncHandler(async (req, res) => {
  const payload = req.body;
  const slugBase = slugify(payload.slug || payload.title);
  const existing = await Movie.findOne({ slug: slugBase });
  const slug = existing ? `${slugBase}-${Date.now().toString(36)}` : slugBase;

  const movie = await Movie.create({ ...payload, slug });
  res.status(201).json({ success: true, movie });
});

const adminUpdateMovie = asyncHandler(async (req, res) => {
  const movie = await Movie.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });
  if (!movie) throw new AppError('Movie not found.', 404, 'MOVIE_NOT_FOUND');
  res.json({ success: true, movie });
});

const adminDeleteMovie = asyncHandler(async (req, res) => {
  const { hard } = req.query;
  if (String(hard) === 'true') {
    const movie = await Movie.findByIdAndDelete(req.params.id);
    if (!movie) throw new AppError('Movie not found.', 404, 'MOVIE_NOT_FOUND');
    await Show.deleteMany({ movieId: movie._id });
    return res.json({ success: true, message: 'Movie and its shows permanently removed.', movie });
  }
  const movie = await Movie.findByIdAndUpdate(
    req.params.id,
    { isActive: false },
    { new: true }
  );
  if (!movie) throw new AppError('Movie not found.', 404, 'MOVIE_NOT_FOUND');
  res.json({ success: true, message: 'Movie removed from listings.', movie });
});

const adminUploadPoster = asyncHandler(async (req, res) => {
  if (!req.file || !req.file.buffer) {
    throw new AppError('Please attach an image file under field "poster".', 400, 'NO_FILE');
  }
  const uploaded = await uploadPosterBuffer(req.file.buffer);
  res.json({ success: true, ...uploaded });
});

// --- Theatres CRUD ---
const adminListTheatres = asyncHandler(async (_req, res) => {
  const theatres = await Theatre.find().sort({ city: 1, name: 1 }).lean();
  res.json({ success: true, theatres });
});

const adminCreateTheatre = asyncHandler(async (req, res) => {
  const theatre = await Theatre.create(req.body);
  res.status(201).json({ success: true, theatre });
});

const adminUpdateTheatre = asyncHandler(async (req, res) => {
  const theatre = await Theatre.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });
  if (!theatre) throw new AppError('Theatre not found.', 404, 'THEATRE_NOT_FOUND');
  res.json({ success: true, theatre });
});

const adminDeleteTheatre = asyncHandler(async (req, res) => {
  const theatre = await Theatre.findByIdAndUpdate(
    req.params.id,
    { isActive: false },
    { new: true }
  );
  if (!theatre) throw new AppError('Theatre not found.', 404, 'THEATRE_NOT_FOUND');
  res.json({ success: true, message: 'Theatre archived.', theatre });
});

// --- Shows CRUD (with overlap conflict detection) ---
const adminListShows = asyncHandler(async (req, res) => {
  const { city, movieId } = req.query;
  const filter = {};
  if (city && city !== 'All') filter.city = new RegExp(`^${city}$`, 'i');
  if (movieId) filter.movieId = movieId;
  const shows = await Show.find(filter)
    .populate('movieId', 'title durationMinutes')
    .populate('theatreId', 'name city')
    .sort({ startTime: 1 })
    .limit(200)
    .lean();
  res.json({ success: true, shows });
});

const adminCreateShow = asyncHandler(async (req, res) => {
  const { movieId, theatreId, screenId, startTime, format, language, seatPricing } = req.body;
  const [movie, theatre] = await Promise.all([
    Movie.findById(movieId).lean(),
    Theatre.findById(theatreId).lean(),
  ]);
  if (!movie) throw new AppError('Movie not found.', 404, 'MOVIE_NOT_FOUND');
  if (!theatre) throw new AppError('Theatre not found.', 404, 'THEATRE_NOT_FOUND');

  const screen = theatre.screens.find((s) => s.screenId === screenId);
  if (!screen) throw new AppError('Screen not found in this theatre.', 404, 'SCREEN_NOT_FOUND');

  const start = new Date(startTime);
  if (Number.isNaN(start.getTime())) {
    throw new AppError('Invalid start time.', 400, 'INVALID_TIME');
  }
  // Include 20 min turnaround buffer for cleaning
  const end = new Date(start.getTime() + (movie.durationMinutes + 20) * 60 * 1000);

  const conflict = await Show.findOne({
    theatreId,
    screenId,
    status: 'scheduled',
    startTime: { $lt: end },
    endTime: { $gt: start },
  });
  if (conflict) {
    throw new AppError(
      `Showtime conflicts with an existing show in ${screen.name}.`,
      409,
      'SHOW_CONFLICT'
    );
  }

  const show = await Show.create({
    movieId,
    theatreId,
    screenId,
    screenName: screen.name,
    city: theatre.city,
    format: format || screen.format || '2D',
    language: language || movie.language || 'English',
    startTime: start,
    endTime: end,
    seatPricing:
      seatPricing && seatPricing.length > 0
        ? seatPricing
        : screen.categories.map((c) => ({ category: c.name, price: c.price })),
  });

  res.status(201).json({ success: true, show });
});

const adminUpdateShow = asyncHandler(async (req, res) => {
  const show = await Show.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });
  if (!show) throw new AppError('Show not found.', 404, 'SHOW_NOT_FOUND');
  res.json({ success: true, show });
});

const adminDeleteShow = asyncHandler(async (req, res) => {
  const show = await Show.findByIdAndUpdate(
    req.params.id,
    { status: 'cancelled' },
    { new: true }
  );
  if (!show) throw new AppError('Show not found.', 404, 'SHOW_NOT_FOUND');
  res.json({ success: true, message: 'Show cancelled.', show });
});

// --- Bookings Management ---
const adminListBookings = asyncHandler(async (req, res) => {
  const { q, status } = req.query;
  const filter = {};
  if (status && status !== 'all') {
    filter.status = status;
  } else {
    filter.status = { $in: ['confirmed', 'cancelled', 'refunded', 'pending'] };
  }
  if (q && q.trim()) {
    filter.bookingCode = new RegExp(q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  }

  const bookings = await Booking.find(filter)
    .populate('userId', 'name email phone')
    .populate('movieId', 'title')
    .populate('theatreId', 'name city')
    .populate('showId', 'screenName format startTime')
    .sort({ createdAt: -1 })
    .limit(150)
    .lean();

  res.json({ success: true, count: bookings.length, bookings });
});

// --- Ticket Verification & Check-In ---
async function findBookingFromCodeOrPayload(codeOrPayload) {
  const parsed = verifyBookingPayload(codeOrPayload);
  let booking = null;

  if (parsed.valid && parsed.bookingId) {
    booking = await Booking.findById(parsed.bookingId)
      .populate('userId', 'name email phone')
      .populate('movieId', 'title certificate language')
      .populate('theatreId', 'name city')
      .populate('showId', 'screenName format startTime endTime');
  } else if (parsed.isPlainCode && parsed.bookingCode) {
    booking = await Booking.findOne({ bookingCode: parsed.bookingCode })
      .populate('userId', 'name email phone')
      .populate('movieId', 'title certificate language')
      .populate('theatreId', 'name city')
      .populate('showId', 'screenName format startTime endTime');
  } else {
    throw new AppError('Tampered or invalid ticket QR signature.', 400, 'INVALID_QR_SIGNATURE');
  }

  if (!booking) {
    throw new AppError('Ticket not found.', 404, 'TICKET_NOT_FOUND');
  }

  return { booking, verifiedBySignature: parsed.valid };
}

const verifyTicket = asyncHandler(async (req, res) => {
  const { code } = req.body;
  const { booking, verifiedBySignature } = await findBookingFromCodeOrPayload(code);

  const validForEntry = booking.status === 'confirmed' && !booking.checkedIn?.isCheckedIn;
  res.json({
    success: true,
    verifiedBySignature,
    validForEntry,
    reason:
      booking.status !== 'confirmed'
        ? `Ticket status is ${booking.status}.`
        : booking.checkedIn?.isCheckedIn
        ? 'Ticket has already been checked in.'
        : 'Ticket is authentic and ready for entry.',
    booking,
  });
});

const checkInTicket = asyncHandler(async (req, res) => {
  const { code } = req.body;
  const { booking } = await findBookingFromCodeOrPayload(code);

  if (booking.status !== 'confirmed') {
    throw new AppError(`Cannot check in a ${booking.status} ticket.`, 400, 'TICKET_INVALID');
  }
  if (booking.checkedIn?.isCheckedIn) {
    throw new AppError('This ticket has already been checked in.', 409, 'ALREADY_CHECKED_IN');
  }

  booking.checkedIn = {
    isCheckedIn: true,
    checkedInAt: new Date(),
    checkedInBy: req.user._id,
  };
  await booking.save();

  res.json({
    success: true,
    message: `Checked in ${booking.bookingCode} (${booking.seats.map((s) => s.seatId).join(', ')}).`,
    booking,
  });
});

module.exports = {
  getOverview,
  adminListMovies,
  adminCreateMovie,
  adminUpdateMovie,
  adminDeleteMovie,
  adminUploadPoster,
  adminListTheatres,
  adminCreateTheatre,
  adminUpdateTheatre,
  adminDeleteTheatre,
  adminListShows,
  adminCreateShow,
  adminUpdateShow,
  adminDeleteShow,
  adminListBookings,
  verifyTicket,
  checkInTicket,
};
