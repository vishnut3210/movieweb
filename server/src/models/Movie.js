const mongoose = require('mongoose');

const castMemberSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    role: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const movieSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    titleTelugu: { type: String, trim: true, default: '', maxlength: 160 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    tagline: { type: String, trim: true, default: '' },
    description: { type: String, required: true, trim: true },
    genre: { type: [String], default: [] },
    language: { type: String, required: true, trim: true, default: 'English' },
    durationMinutes: { type: Number, required: true, min: 30, max: 360 },
    certificate: { type: String, trim: true, default: 'UA' },
    formats: { type: [String], default: ['2D'] },
    rating: { type: Number, min: 0, max: 10, default: 8.2 },
    releaseDate: { type: Date, required: true },
    status: {
      type: String,
      enum: ['now_showing', 'coming_soon'],
      default: 'now_showing',
    },
    posterUrl: { type: String, default: '' },
    posterPublicId: { type: String, default: '' },
    bannerUrl: { type: String, default: '' },
    trailerUrl: { type: String, default: '' },
    director: { type: String, trim: true, default: '' },
    cast: { type: [castMemberSchema], default: [] },
    // Matches client procedural poster motifs when no external poster is uploaded
    motif: { type: String, default: 'eclipse' },
    accentColor: { type: String, default: '#FF2A1A' },
    tmdbId: { type: Number, default: null },
    // Strict safeguard: never attach real TMDB people to fictional sample movies
    isFictional: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

movieSchema.index(
  { title: 'text', description: 'text', genre: 'text', director: 'text' },
  { default_language: 'none', language_override: 'textSearchLang' }
);
movieSchema.index({ status: 1, releaseDate: -1 });

module.exports = mongoose.model('Movie', movieSchema);
