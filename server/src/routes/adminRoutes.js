const express = require('express');
const multer = require('multer');
const { z } = require('zod');
const { protect, requireAdmin } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const {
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
} = require('../controllers/adminController');
const {
  adminListSnacks,
  adminCreateSnack,
  adminUpdateSnack,
  adminDeleteSnack,
} = require('../controllers/snackController');
const { adminListReviews, adminDeleteReview } = require('../controllers/reviewController');

const router = express.Router();

// Strictly protect EVERY admin endpoint on the server
router.use(protect, requireAdmin);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!file.mimetype.startsWith('image/')) {
      return cb(new Error('Only image files are allowed.'));
    }
    cb(null, true);
  },
});

const movieSchema = z.object({
  title: z.string().trim().min(2).max(120),
  titleTelugu: z.string().trim().max(160).optional().default(''),
  slug: z.string().trim().optional(),
  tagline: z.string().trim().optional().default(''),
  description: z.string().trim().min(10),
  genre: z.array(z.string()).default(['Action']),
  language: z.string().trim().default('Telugu'),
  durationMinutes: z.coerce.number().min(30).max(360),
  certificate: z.string().trim().default('UA'),
  formats: z.array(z.string()).default(['2D']),
  rating: z.coerce.number().min(0).max(10).default(8.4),
  releaseDate: z.coerce.date(),
  status: z.enum(['now_showing', 'coming_soon']).default('now_showing'),
  posterUrl: z.string().optional().default(''),
  posterPublicId: z.string().optional().default(''),
  trailerUrl: z.string().optional().default(''),
  director: z.string().trim().optional().default(''),
  cast: z
    .array(z.object({ name: z.string().trim().min(1), role: z.string().trim().optional().default('') }))
    .optional()
    .default([]),
  motif: z.string().optional().default('eclipse'),
  accentColor: z.string().optional().default('#FF2A1A'),
});

const screenSchema = z.object({
  screenId: z.string().trim().min(1),
  name: z.string().trim().min(1),
  format: z.string().trim().default('2D'),
  seatsPerRow: z.coerce.number().min(4).max(24).default(12),
  aisleAfterCols: z.array(z.coerce.number()).default([3, 9]),
  categories: z
    .array(
      z.object({
        name: z.string().trim().min(1),
        rows: z.array(z.string().trim().min(1)).min(1),
        price: z.coerce.number().min(0),
      })
    )
    .min(1),
});

const theatreSchema = z.object({
  name: z.string().trim().min(2),
  city: z.string().trim().min(2),
  address: z.string().trim().min(5),
  amenities: z.array(z.string()).default(['Dolby Atmos', 'Laser 4K']),
  screens: z.array(screenSchema).min(1),
});

const showSchema = z.object({
  movieId: z.string().min(12),
  theatreId: z.string().min(12),
  screenId: z.string().min(1),
  startTime: z.string().min(10),
  format: z.string().optional(),
  language: z.string().optional(),
  seatPricing: z
    .array(z.object({ category: z.string(), price: z.coerce.number().min(0) }))
    .optional(),
});

const ticketCodeSchema = z.object({
  code: z.string().trim().min(4, 'Enter a booking code or QR payload.'),
});

router.get('/overview', getOverview);

router.get('/movies', adminListMovies);
router.post('/movies', validate(movieSchema), adminCreateMovie);
router.post('/movies/upload-poster', upload.single('poster'), adminUploadPoster);
router.put('/movies/:id', adminUpdateMovie);
router.delete('/movies/:id', adminDeleteMovie);

router.get('/theatres', adminListTheatres);
router.post('/theatres', validate(theatreSchema), adminCreateTheatre);
router.put('/theatres/:id', adminUpdateTheatre);
router.delete('/theatres/:id', adminDeleteTheatre);

router.get('/shows', adminListShows);
router.post('/shows', validate(showSchema), adminCreateShow);
router.put('/shows/:id', adminUpdateShow);
router.delete('/shows/:id', adminDeleteShow);

router.get('/bookings', adminListBookings);

router.post('/tickets/verify', validate(ticketCodeSchema), verifyTicket);
router.post('/tickets/check-in', validate(ticketCodeSchema), checkInTicket);

const snackSchema = z.object({
  name: z.string().trim().min(2).max(100),
  category: z.enum(['popcorn', 'snacks', 'drinks', 'combos']),
  description: z.string().trim().optional().default(''),
  artKey: z.string().optional().default('popcorn'),
  imageUrl: z.string().optional().default(''),
  isVeg: z.boolean().optional().default(true),
  isAvailable: z.boolean().optional().default(true),
  variants: z
    .array(
      z.object({
        size: z.string().trim().min(1),
        price: z.coerce.number().min(0),
        stock: z.coerce.number().int().min(0),
      })
    )
    .min(1),
});

router.get('/snacks', adminListSnacks);
router.post('/snacks', validate(snackSchema), adminCreateSnack);
router.put('/snacks/:id', adminUpdateSnack);
router.delete('/snacks/:id', adminDeleteSnack);

router.get('/reviews', adminListReviews);
router.delete('/reviews/:id', adminDeleteReview);

module.exports = router;
