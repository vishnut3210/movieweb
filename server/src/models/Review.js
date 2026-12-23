const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema(
  {
    movieId: { type: mongoose.Schema.Types.ObjectId, ref: 'Movie', required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    userName: { type: String, required: true, trim: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, required: true, trim: true, minlength: 4, maxlength: 800 },
    isSample: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// Strictly enforce one review per user per movie
reviewSchema.index({ movieId: 1, userId: 1 }, { unique: true });
reviewSchema.index({ movieId: 1, createdAt: -1 });

module.exports = mongoose.model('Review', reviewSchema);
