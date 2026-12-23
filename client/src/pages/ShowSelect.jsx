import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, LocateFixed, MapPin, Sparkles } from 'lucide-react';
import { movieApi, showApi, theatreApi, extractErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { formatDuration, formatShowTime, getNextDays } from '../utils/format';

export function ShowSelect() {
  const { id: movieId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const days = useMemo(() => getNextDays(7), []);

  const [movie, setMovie] = useState(null);
  const [cities, setCities] = useState([]);
  const [city, setCity] = useState('');
  const [nearbyDistances, setNearbyDistances] = useState({});
  const [locating, setLocating] = useState(false);
  const [selectedDate, setSelectedDate] = useState(days[0].key);
  const [format, setFormat] = useState('All');
  const [shows, setShows] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([movieApi.get(movieId), theatreApi.cities()])
      .then(([mRes, cRes]) => {
        setMovie(mRes.data.movie);
        const cityList = cRes.data.cities || [];
        setCities(cityList);
        if (cityList.length > 0) setCity(cityList[0]);
      })
      .catch((err) => toast.error(extractErrorMessage(err, 'Could not load movie details.')));
  }, [movieId, toast]);

  useEffect(() => {
    if (!city) return;
    let active = true;
    setLoading(true);
    showApi
      .list({ movieId, city, date: selectedDate, format })
      .then(({ data }) => {
        if (active) setShows(data.shows || []);
      })
      .catch((err) => {
        if (active) toast.error(extractErrorMessage(err, 'Could not load showtimes.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [movieId, city, selectedDate, format, toast]);

  const handleUseLocation = () => {
    if (!navigator.geolocation) {
      toast.info('Geolocation not supported by your browser. Please pick a city.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { latitude, longitude } = pos.coords;
          const { data } = await theatreApi.nearby(latitude, longitude, 500);
          if (!data.nearestCity) {
            toast.info('No IMovies cinema found nearby. Please select a city manually.');
            return;
          }
          const distMap = {};
          (data.theatres || []).forEach((t) => {
            distMap[t._id] = t.distanceKm;
          });
          setNearbyDistances(distMap);
          setCity(data.nearestCity);
          toast.success(`Showing cinemas near ${data.nearestCity} (${data.distanceKm} km away).`);
        } catch (err) {
          toast.error(extractErrorMessage(err, 'Could not find nearby cinemas.'));
        } finally {
          setLocating(false);
        }
      },
      () => {
        setLocating(false);
        toast.info('Location permission denied. Pick a city from the dropdown instead.');
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  };

  const groupedByTheatre = useMemo(() => {
    const map = new Map();
    for (const s of shows) {
      const tid = s.theatreId?._id;
      if (!tid) continue;
      if (!map.has(tid)) {
        map.set(tid, {
          theatre: s.theatreId,
          shows: [],
          distanceKm: nearbyDistances[tid] ?? null,
        });
      }
      map.get(tid).shows.push(s);
    }
    return Array.from(map.values()).sort((a, b) => {
      if (a.distanceKm != null && b.distanceKm != null) return a.distanceKm - b.distanceKm;
      return 0;
    });
  }, [shows, nearbyDistances]);

  return (
    <main className="page-shell">
      <div className="page-shell-inner">
        <Link to={`/movies/${movieId}`} className="btn-ghost btn-sm" style={{ marginBottom: 18 }}>
          <ArrowLeft size={14} /> Movie Details
        </Link>

        <div className="page-header">
          <div>
            <span className="story-eyebrow" style={{ marginBottom: 10 }}>
              <MapPin size={13} />
              Select City & Showtime
            </span>
            <h1 className="page-title">{movie?.title || 'Select Showtime'}</h1>
            {movie && (
              <p className="page-subtitle">
                {movie.certificate} • {movie.language} • {formatDuration(movie.durationMinutes)}
              </p>
            )}
          </div>

          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
            <button
              type="button"
              className="btn-ghost btn-sm"
              onClick={handleUseLocation}
              disabled={locating}
            >
              <LocateFixed size={14} />
              {locating ? 'Locating...' : 'Use my location'}
            </button>

            <select
              className="select"
              style={{ minWidth: 165 }}
              value={city}
              onChange={(e) => setCity(e.target.value)}
              aria-label="City"
            >
              {cities.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>

            <select
              className="select"
              style={{ minWidth: 140 }}
              value={format}
              onChange={(e) => setFormat(e.target.value)}
              aria-label="Format"
            >
              <option value="All">All Formats</option>
              <option value="IMAX 3D">IMAX 3D</option>
              <option value="3D">3D</option>
              <option value="2D">2D</option>
            </select>
          </div>
        </div>

        {/* 7-Day Date Strip */}
        <div className="date-strip" style={{ marginBottom: 26 }}>
          {days.map((d) => (
            <button
              key={d.key}
              type="button"
              className={`date-chip ${selectedDate === d.key ? 'is-active' : ''}`}
              onClick={() => setSelectedDate(d.key)}
            >
              <span className="date-chip-day">{d.dayLabel}</span>
              <span className="date-chip-num">{d.dateNum}</span>
              <span className="date-chip-month">{d.monthLabel}</span>
            </button>
          ))}
        </div>

        {loading ? (
          <div className="loader-center">
            <div className="spinner" />
          </div>
        ) : groupedByTheatre.length === 0 ? (
          <div className="glass-panel" style={{ textAlign: 'center', padding: 52 }}>
            <h2 className="font-display" style={{ marginBottom: 10 }}>NO SHOWS FOUND</h2>
            <p style={{ color: 'var(--text-secondary)' }}>
              No screenings in {city} for this date/format. Try another day or city.
            </p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            {groupedByTheatre.map(({ theatre, shows: tShows, distanceKm }) => (
              <div key={theatre._id} className="theatre-card">
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12 }}>
                  <div>
                    <h2 className="font-display" style={{ fontSize: '1.15rem', letterSpacing: '0.05em' }}>
                      {theatre.name}
                      {distanceKm != null && (
                        <span className="badge" style={{ marginLeft: 10, fontSize: '0.68rem', verticalAlign: 'middle' }}>
                          {distanceKm} km away
                        </span>
                      )}
                    </h2>
                    <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', marginTop: 4 }}>
                      {theatre.address}
                    </p>
                  </div>
                  <div className="pill-row">
                    {(theatre.amenities || []).slice(0, 3).map((a) => (
                      <span key={a} className="badge badge--muted">
                        <Sparkles size={11} /> {a}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="showtime-grid">
                  {tShows.map((show) => {
                    const ratio = show.availability?.occupancyRatio || 0;
                    const cls =
                      ratio > 0.78
                        ? 'showtime-btn showtime-btn--low'
                        : ratio > 0.48
                        ? 'showtime-btn showtime-btn--filling'
                        : 'showtime-btn';
                    return (
                      <button
                        key={show._id}
                        type="button"
                        className={cls}
                        onClick={() => navigate(`/shows/${show._id}/seats`)}
                      >
                        <span className="showtime-time">{formatShowTime(show.startTime)}</span>
                        <span className="showtime-meta">
                          {show.format} • {show.availability?.available ?? '--'} left
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
