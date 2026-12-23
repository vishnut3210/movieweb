const mongoose = require('mongoose');
const Movie = require('../models/Movie');
const { AppError, asyncHandler } = require('../utils/errors');
const { getMovieCredits } = require('../services/tmdbService');

const listMovies = asyncHandler(async (req, res) => {
  const { q, genre, language, format, status, sort = 'rating' } = req.query;

  const filter = { isActive: true };
  if (status && ['now_showing', 'coming_soon'].includes(status)) {
    filter.status = status;
  }
  if (genre && genre !== 'All') {
    filter.genre = { $in: [new RegExp(`^${genre.trim()}$`, 'i')] };
  }
  if (language && language !== 'All') {
    filter.language = new RegExp(`^${language.trim()}$`, 'i');
  }
  if (format && format !== 'All') {
    filter.formats = { $in: [new RegExp(`^${format.trim()}$`, 'i')] };
  }
  if (q && q.trim()) {
    const regex = new RegExp(q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [
      { title: regex },
      { titleTelugu: regex },
      { tagline: regex },
      { description: regex },
      { genre: regex },
      { director: regex },
      { 'cast.name': regex },
    ];
  }

  let sortObj = { rating: -1, releaseDate: -1 };
  if (sort === 'newest') sortObj = { releaseDate: -1 };
  if (sort === 'title') sortObj = { title: 1 };

  const movies = await Movie.find(filter).sort(sortObj).lean();
  res.json({ success: true, count: movies.length, movies });
});

const getMovieById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const query = mongoose.isValidObjectId(id) ? { _id: id, isActive: true } : { slug: id.toLowerCase(), isActive: true };
  const movie = await Movie.findOne(query).lean();
  if (!movie) {
    throw new AppError('Movie not found.', 404, 'MOVIE_NOT_FOUND');
  }
  res.json({ success: true, movie });
});

const getMovieFilters = asyncHandler(async (_req, res) => {
  const [genres, languages, formats] = await Promise.all([
    Movie.distinct('genre', { isActive: true }),
    Movie.distinct('language', { isActive: true }),
    Movie.distinct('formats', { isActive: true }),
  ]);
  const preferredLangOrder = ['Telugu', 'Hindi', 'Tamil', 'English'];
  const sortedLanguages = [
    ...preferredLangOrder.filter((l) => languages.includes(l)),
    ...languages.filter((l) => !preferredLangOrder.includes(l)).sort(),
  ];
  res.json({
    success: true,
    genres: genres.sort(),
    languages: sortedLanguages,
    formats: formats.sort(),
  });
});

const getMovieCreditsHandler = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const query = mongoose.isValidObjectId(id)
    ? { _id: id, isActive: true }
    : { slug: id.toLowerCase(), isActive: true };
  const movie = await Movie.findOne(query).lean();
  if (!movie) {
    throw new AppError('Movie not found.', 404, 'MOVIE_NOT_FOUND');
  }
  const credits = await getMovieCredits(movie);
  res.json({ success: true, ...credits });
});

module.exports = { listMovies, getMovieById, getMovieFilters, getMovieCreditsHandler };
