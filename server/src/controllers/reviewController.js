const mongoose = require('mongoose');
const Review = require('../models/Review');
const Booking = require('../models/Booking');
const Movie = require('../models/Movie');
const { AppError, asyncHandler } = require('../utils/errors');

async function resolveMovieId(idOrSlug) {
  const query = mongoose.isValidObjectId(idOrSlug)
    ? { _id: idOrSlug }
    : { slug: String(idOrSlug).toLowerCase() };
  const movie = await Movie.findOne(query).select('_id').lean();
  if (!movie) throw new AppError('Movie not found.', 404, 'MOVIE_NOT_FOUND');
  return movie._id;
}

const listMovieReviews = asyncHandler(async (req, res) => {
  const movieId = await resolveMovieId(req.params.id);
  const reviews = await Review.find({ movieId }).sort({ isSample: 1, createdAt: -1 }).lean();

  const total = reviews.length;
  const sum = reviews.reduce((acc, r) => acc + Number(r.rating || 0), 0);
  const averageRating = total > 0 ? Math.round((sum / total) * 10) / 10 : 0;

  const breakdown = [5, 4, 3, 2, 1].map((star) => {
    const count = reviews.filter((r) => r.rating === star).length;
    return {
      star,
      count,
      percent: total > 0 ? Math.round((count / total) * 100) : 0,
    };
  });

  let myReview = null;
  let hasCompletedBooking = false;
  if (req.user) {
    myReview = reviews.find((r) => String(r.userId) === String(req.user._id)) || null;
    hasCompletedBooking = Boolean(
      await Booking.exists({
        userId: req.user._id,
        movieId,
        status: 'confirmed',
      })
    );
  }

  res.json({
    success: true,
    averageRating,
    totalReviews: total,
    breakdown,
    reviews,
    myReview,
    hasCompletedBooking,
    canReview: Boolean(req.user && hasCompletedBooking && !myReview),
  });
});

const createReview = asyncHandler(async (req, res) => {
  const movieId = await resolveMovieId(req.params.id);
  const { rating, comment } = req.body;

  const hasBooking = await Booking.exists({
    userId: req.user._id,
    movieId,
    status: 'confirmed',
  });
  if (!hasBooking) {
    throw new AppError(
      'Only customers with a confirmed booking for this movie can post a review.',
      403,
      'BOOKING_REQUIRED'
    );
  }

  const existing = await Review.findOne({ movieId, userId: req.user._id });
  if (existing) {
    throw new AppError(
      'You have already reviewed this movie. Edit your existing review instead.',
      409,
      'DUPLICATE_REVIEW'
    );
  }

  const review = await Review.create({
    movieId,
    userId: req.user._id,
    userName: req.user.name,
    rating: Number(rating),
    comment: comment.trim(),
    isSample: false,
  });

  res.status(201).json({ success: true, review });
});

const updateReview = asyncHandler(async (req, res) => {
  const review = await Review.findById(req.params.id);
  if (!review) throw new AppError('Review not found.', 404, 'REVIEW_NOT_FOUND');
  if (String(review.userId) !== String(req.user._id)) {
    throw new AppError('You can only edit your own review.', 403, 'FORBIDDEN');
  }

  if (req.body.rating !== undefined) review.rating = Number(req.body.rating);
  if (req.body.comment !== undefined) review.comment = String(req.body.comment).trim();
  await review.save();

  res.json({ success: true, review });
});

const deleteReview = asyncHandler(async (req, res) => {
  const review = await Review.findById(req.params.id);
  if (!review) throw new AppError('Review not found.', 404, 'REVIEW_NOT_FOUND');
  if (String(review.userId) !== String(req.user._id) && req.user.role !== 'admin') {
    throw new AppError('You do not have permission to delete this review.', 403, 'FORBIDDEN');
  }
  await review.deleteOne();
  res.json({ success: true, message: 'Review deleted.' });
});

// Admin moderation
const adminListReviews = asyncHandler(async (_req, res) => {
  const reviews = await Review.find()
    .populate('movieId', 'title titleTelugu')
    .sort({ createdAt: -1 })
    .limit(150)
    .lean();
  res.json({ success: true, reviews });
});

const adminDeleteReview = asyncHandler(async (req, res) => {
  const review = await Review.findByIdAndDelete(req.params.id);
  if (!review) throw new AppError('Review not found.', 404, 'REVIEW_NOT_FOUND');
  res.json({ success: true, message: 'Review removed by admin.' });
});

module.exports = {
  listMovieReviews,
  createReview,
  updateReview,
  deleteReview,
  adminListReviews,
  adminDeleteReview,
};
