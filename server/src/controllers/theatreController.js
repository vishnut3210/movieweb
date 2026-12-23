const Theatre = require('../models/Theatre');
const Show = require('../models/Show');
const { AppError, asyncHandler } = require('../utils/errors');

const listCities = asyncHandler(async (_req, res) => {
  const cities = await Theatre.distinct('city', { isActive: true });
  res.json({ success: true, cities: cities.sort() });
});

const listTheatres = asyncHandler(async (req, res) => {
  const { city } = req.query;
  const filter = { isActive: true };
  if (city && city !== 'All') {
    filter.city = new RegExp(`^${city.trim()}$`, 'i');
  }
  const theatres = await Theatre.find(filter).sort({ city: 1, name: 1 }).lean();
  res.json({ success: true, count: theatres.length, theatres });
});

/**
 * MongoDB geospatial $geoNear query to find nearest supported cinemas & city.
 * Never requests location automatically; triggered strictly by user button click.
 */
const listNearbyTheatres = asyncHandler(async (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  const maxDistanceKm = Math.max(5, Math.min(2000, Number(req.query.maxDistanceKm || 250)));

  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    throw new AppError('Valid latitude and longitude are required.', 400, 'INVALID_COORDINATES');
  }

  const theatres = await Theatre.aggregate([
    {
      $geoNear: {
        near: { type: 'Point', coordinates: [lng, lat] },
        distanceField: 'distanceMeters',
        maxDistance: maxDistanceKm * 1000,
        spherical: true,
        query: { isActive: true },
      },
    },
    {
      $addFields: {
        distanceKm: { $round: [{ $divide: ['$distanceMeters', 1000] }, 1] },
      },
    },
    { $project: { screens: 0 } },
    { $limit: 12 },
  ]);

  if (theatres.length === 0) {
    return res.json({
      success: true,
      nearestCity: null,
      theatres: [],
      movies: [],
      message: 'No cinemas found nearby. Please choose a city manually.',
    });
  }

  const nearestCity = theatres[0].city;
  const theatreIds = theatres.filter((t) => t.city === nearestCity).map((t) => t._id);
  const now = new Date();
  const upcomingShows = await Show.find({
    theatreId: { $in: theatreIds },
    status: 'scheduled',
    startTime: { $gte: now },
  })
    .populate('movieId')
    .lean();

  const movieMap = new Map();
  for (const s of upcomingShows) {
    if (s.movieId && s.movieId.isActive) {
      movieMap.set(String(s.movieId._id), s.movieId);
    }
  }

  res.json({
    success: true,
    nearestCity,
    distanceKm: theatres[0].distanceKm,
    theatres,
    movies: Array.from(movieMap.values()),
  });
});

module.exports = { listCities, listTheatres, listNearbyTheatres };
