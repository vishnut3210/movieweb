import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Calendar, Film, LocateFixed, Search, Star, Ticket } from 'lucide-react';
import { movieApi, theatreApi, extractErrorMessage } from '../services/api';
import { MoviePoster } from '../components/ui/MoviePoster';
import { useToast } from '../context/ToastContext';
import { formatDuration, formatShortDate } from '../utils/format';

const QUICK_LANGUAGES = ['All', 'Telugu', 'Hindi', 'Tamil', 'English'];

export function Movies() {
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [movies, setMovies] = useState([]);
  const [meta, setMeta] = useState({ genres: [], languages: ['Telugu', 'Hindi', 'Tamil', 'English'], formats: [] });
  const [loading, setLoading] = useState(true);

  const [status, setStatus] = useState(searchParams.get('status') || 'now_showing');
  const [q, setQ] = useState(searchParams.get('q') || '');
  const [genre, setGenre] = useState(searchParams.get('genre') || 'All');
  const [language, setLanguage] = useState(searchParams.get('language') || 'All');
  const [format, setFormat] = useState(searchParams.get('format') || 'All');
  const [sort, setSort] = useState('rating');
  const [locating, setLocating] = useState(false);
  const [nearbyBanner, setNearbyBanner] = useState(null);

  const handleUseLocation = () => {
    if (!navigator.geolocation) {
      toast.info('Geolocation is not supported in this browser.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { latitude, longitude } = pos.coords;
          const { data } = await theatreApi.nearby(latitude, longitude, 500);
          if (!data.nearestCity) {
            setNearbyBanner({ empty: true });
            toast.info('No cinemas found nearby. Showing all listings.');
            return;
          }
          setNearbyBanner({
            city: data.nearestCity,
            distanceKm: data.distanceKm,
            cinemaCount: (data.theatres || []).filter((t) => t.city === data.nearestCity).length,
          });
          toast.success(`Nearest city: ${data.nearestCity} (${data.distanceKm} km away).`);
        } catch (err) {
          toast.error(extractErrorMessage(err, 'Could not detect nearby cinemas.'));
        } finally {
          setLocating(false);
        }
      },
      () => {
        setLocating(false);
        toast.info('Location permission denied. Browse all movies or pick a city on showtimes.');
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  };

  // Sync URL query param changes (e.g., clicking "Telugu Movies" in navbar)
  useEffect(() => {
    const urlLang = searchParams.get('language');
    if (urlLang && urlLang !== language) {
      setLanguage(urlLang);
    } else if (!urlLang && language !== 'All' && searchParams.toString() === '') {
      setLanguage('All');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  useEffect(() => {
    movieApi
      .filters()
      .then(({ data }) => {
        const mergedLangs = Array.from(
          new Set(['Telugu', 'Hindi', 'Tamil', 'English', ...(data.languages || [])])
        );
        setMeta({
          genres: data.genres || [],
          languages: mergedLangs,
          formats: data.formats || [],
        });
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const { data } = await movieApi.list({ status, q, genre, language, format, sort });
        if (!cancelled) setMovies(data.movies || []);
      } catch (err) {
        if (!cancelled) toast.error(extractErrorMessage(err, 'Could not load movies.'));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [status, q, genre, language, format, sort, toast]);

  const selectLanguage = (lang) => {
    setLanguage(lang);
    const next = new URLSearchParams(searchParams);
    if (lang === 'All') next.delete('language');
    else next.set('language', lang);
    setSearchParams(next, { replace: true });
  };

  return (
    <main className="page-shell">
      <div className="page-shell-inner">
        <div className="page-header">
          <div>
            <span className="story-eyebrow" style={{ marginBottom: 10 }}>
              <Film size={13} />
              {language === 'Telugu' ? (
                <span><span className="font-telugu">తెలుగు సినిమాలు</span> • Tollywood Spotlight</span>
              ) : (
                'IMovies Catalog'
              )}
            </span>
            <h1 className="page-title">
              {language === 'Telugu'
                ? 'TELUGU MOVIES'
                : status === 'now_showing'
                ? 'NOW SHOWING'
                : 'COMING SOON'}
            </h1>
            <p className="page-subtitle">
              Search in English or <span className="font-telugu">తెలుగు</span> across Hyderabad, Vijayawada, Visakhapatnam, Nellore &amp; Tirupati.
            </p>
          </div>

          <div className="pill-row">
            <button
              type="button"
              className={`pill-btn ${status === 'now_showing' ? 'is-active' : ''}`}
              onClick={() => setStatus('now_showing')}
            >
              Now Showing
            </button>
            <button
              type="button"
              className={`pill-btn ${status === 'coming_soon' ? 'is-active' : ''}`}
              onClick={() => setStatus('coming_soon')}
            >
              Coming Soon
            </button>
          </div>
        </div>

        {/* Prominent Language Filter Pills + Use My Location */}
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 16 }}>
          <div className="pill-row">
            {QUICK_LANGUAGES.map((lang) => (
              <button
                key={lang}
                type="button"
                className={`pill-btn ${language === lang ? 'is-active' : ''}`}
                onClick={() => selectLanguage(lang)}
              >
                {lang === 'Telugu' ? 'Telugu • తెలుగు' : lang}
              </button>
            ))}
          </div>
          <button type="button" className="btn-ghost btn-sm" onClick={handleUseLocation} disabled={locating}>
            <LocateFixed size={14} />
            {locating ? 'Locating...' : 'Use my location'}
          </button>
        </div>

        {nearbyBanner && !nearbyBanner.empty && (
          <div className="location-banner">
            <LocateFixed size={16} color="#FFB347" />
            <span>
              Nearest IMovies city: <strong>{nearbyBanner.city}</strong> ({nearbyBanner.distanceKm} km away) •{' '}
              {nearbyBanner.cinemaCount} cinema{nearbyBanner.cinemaCount === 1 ? '' : 's'} playing now.
            </span>
          </div>
        )}

        <div className="filter-bar">
          <div className="search-wrap">
            <Search size={16} />
            <input
              type="search"
              className="input font-telugu"
              placeholder="Search English or తెలుగు title, cast, director..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>

          <select className="select" value={genre} onChange={(e) => setGenre(e.target.value)} aria-label="Genre filter">
            <option value="All">All Genres</option>
            {meta.genres.map((g) => (
              <option key={g} value={g}>{g}</option>
            ))}
          </select>

          <select className="select" value={language} onChange={(e) => selectLanguage(e.target.value)} aria-label="Language filter">
            <option value="All">All Languages</option>
            {meta.languages.map((l) => (
              <option key={l} value={l}>{l}</option>
            ))}
          </select>

          <select className="select" value={format} onChange={(e) => setFormat(e.target.value)} aria-label="Format filter">
            <option value="All">All Formats</option>
            {meta.formats.map((f) => (
              <option key={f} value={f}>{f}</option>
            ))}
          </select>

          <select className="select" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort movies">
            <option value="rating">Top Rated</option>
            <option value="newest">Newest</option>
            <option value="title">A – Z</option>
          </select>
        </div>

        {loading ? (
          <div className="loader-center">
            <div className="spinner" />
            <span className="font-display" style={{ fontSize: '0.78rem', letterSpacing: '0.16em' }}>
              LOADING REELS...
            </span>
          </div>
        ) : movies.length === 0 ? (
          <div className="glass-panel" style={{ textAlign: 'center', padding: 56 }}>
            <h2 className="font-display" style={{ marginBottom: 10 }}>NO MOVIES MATCH</h2>
            <p style={{ color: 'var(--text-secondary)', marginBottom: 20 }}>
              Try adjusting your English/Telugu search or resetting filters.
            </p>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                setQ('');
                setGenre('All');
                selectLanguage('All');
                setFormat('All');
              }}
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="movies-grid">
            {movies.map((movie) => (
              <article key={movie._id} className="movie-card">
                <Link to={`/movies/${movie._id}`} className="movie-card-poster">
                  <MoviePoster movie={movie} />
                  <span className="movie-card-lang-badge">{movie.language}</span>
                  <span className="movie-card-rating">
                    <Star size={12} fill="currentColor" />
                    {Number(movie.rating || 8).toFixed(1)}
                  </span>
                </Link>
                <div className="movie-card-body">
                  <Link to={`/movies/${movie._id}`}>
                    <h2 className="movie-card-title">{movie.title}</h2>
                    {movie.titleTelugu && (
                      <p className="movie-card-telugu">{movie.titleTelugu}</p>
                    )}
                  </Link>
                  <p className="movie-card-meta">
                    {movie.certificate} • {movie.language} • {formatDuration(movie.durationMinutes)}
                  </p>
                  <p className="movie-card-meta" style={{ color: 'var(--text-muted)' }}>
                    {(movie.genre || []).join(', ')}
                  </p>
                  <div className="movie-card-formats">
                    {(movie.formats || ['2D']).map((fmt) => (
                      <span key={fmt} className="badge badge--muted">
                        {fmt}
                      </span>
                    ))}
                  </div>
                  <div className="poster-card-footer">
                    {movie.status === 'now_showing' ? (
                      <Link to={`/movies/${movie._id}/shows`} className="btn-primary poster-card-cta">
                        <Ticket size={14} /> Book Now
                      </Link>
                    ) : (
                      <Link to={`/movies/${movie._id}`} className="btn-ghost poster-card-cta">
                        <Calendar size={14} /> Releases {formatShortDate(movie.releaseDate)}
                      </Link>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
