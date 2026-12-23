const express = require('express');
const { z } = require('zod');
const {
  listMovies,
  getMovieById,
  getMovieFilters,
  getMovieCreditsHandler,
} = require('../controllers/movieController');
const { listMovieReviews, createReview } = require('../controllers/reviewController');
const { optionalAuth, protect } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

const router = express.Router();

const reviewSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().min(4, 'Write at least a short comment.').max(800),
});

router.get('/filters/meta', getMovieFilters);
router.get('/', listMovies);
router.get('/:id/credits', getMovieCreditsHandler);
router.get('/:id/reviews', optionalAuth, listMovieReviews);
router.post('/:id/reviews', protect, validate(reviewSchema), createReview);
router.get('/:id', getMovieById);

module.exports = router;
