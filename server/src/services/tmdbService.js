const env = require('../config/env');

const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const creditsCache = new Map();
const TMDB_BASE = 'https://api.themoviedb.org/3';
const IMG_BASE = 'https://image.tmdb.org/t/p/w185';

function buildHeaders() {
  if (env.tmdbReadToken) {
    return { Authorization: `Bearer ${env.tmdbReadToken}` };
  }
  return {};
}

function appendKey(url) {
  if (env.tmdbReadToken) return url;
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}api_key=${encodeURIComponent(env.tmdbApiKey)}`;
}

async function fetchJson(path) {
  const res = await fetch(appendKey(`${TMDB_BASE}${path}`), {
    headers: buildHeaders(),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`TMDB HTTP ${res.status}`);
  return res.json();
}

async function getMovieCredits(movie) {
  // Never attach real TMDB people to fictional sample movies
  if (movie.isFictional) {
    return {
      source: 'local_fictional',
      tmdbConfigured: env.hasTmdb,
      attribution: null,
      cast: (movie.cast || []).map((c) => ({
        name: c.name,
        role: c.role || 'Cast',
        photoUrl: null,
      })),
      crew: movie.director ? [{ name: movie.director, job: 'Director', photoUrl: null }] : [],
    };
  }

  const localFallback = {
    source: 'local',
    tmdbConfigured: env.hasTmdb,
    attribution: env.hasTmdb
      ? 'This product uses the TMDB API but is not endorsed or certified by TMDB.'
      : null,
    cast: (movie.cast || []).map((c) => ({
      name: c.name,
      role: c.role || 'Cast',
      photoUrl: null,
    })),
    crew: movie.director ? [{ name: movie.director, job: 'Director', photoUrl: null }] : [],
  };

  if (!env.hasTmdb) return localFallback;

  const cacheKey = `${movie._id}:${movie.tmdbId || movie.title}`;
  const cached = creditsCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.payload;
  }

  try {
    let tmdbId = movie.tmdbId;
    if (!tmdbId) {
      const year = movie.releaseDate ? new Date(movie.releaseDate).getUTCFullYear() : '';
      const q = encodeURIComponent(movie.title);
      const search = await fetchJson(`/search/movie?query=${q}${year ? `&year=${year}` : ''}`);
      const match = (search.results || [])[0];
      if (!match) return localFallback;
      tmdbId = match.id;
    }

    const credits = await fetchJson(`/movie/${tmdbId}/credits`);
    const cast = (credits.cast || []).slice(0, 12).map((c) => ({
      name: c.name,
      role: c.character || 'Cast',
      photoUrl: c.profile_path ? `${IMG_BASE}${c.profile_path}` : null,
    }));

    const importantJobs = new Set(['Director', 'Writer', 'Screenplay', 'Original Music Composer', 'Producer']);
    const crew = (credits.crew || [])
      .filter((c) => importantJobs.has(c.job))
      .slice(0, 8)
      .map((c) => ({
        name: c.name,
        job: c.job,
        photoUrl: c.profile_path ? `${IMG_BASE}${c.profile_path}` : null,
      }));

    const payload = {
      source: 'tmdb',
      tmdbId,
      tmdbConfigured: true,
      attribution: 'This product uses the TMDB API but is not endorsed or certified by TMDB.',
      cast: cast.length > 0 ? cast : localFallback.cast,
      crew: crew.length > 0 ? crew : localFallback.crew,
    };

    creditsCache.set(cacheKey, { payload, expiresAt: Date.now() + CACHE_TTL_MS });
    return payload;
  } catch (err) {
    console.warn(`[tmdb] Fallback for "${movie.title}": ${err.message}`);
    return localFallback;
  }
}

module.exports = { getMovieCredits };
