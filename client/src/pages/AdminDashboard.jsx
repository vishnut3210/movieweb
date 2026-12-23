import React, { useCallback, useEffect, useState } from 'react';
import {
  Building2,
  CalendarClock,
  CheckCircle2,
  Film,
  LayoutDashboard,
  MessageSquareWarning,
  Pencil,
  Plus,
  QrCode,
  ShieldCheck,
  Ticket,
  Trash2,
  Upload,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { adminApi, extractErrorMessage } from '../services/api';
import { MoviePoster } from '../components/ui/MoviePoster';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatFullDateTime } from '../utils/format';

const TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'movies', label: 'Movies', icon: Film },
  { id: 'theatres', label: 'Theatres', icon: Building2 },
  { id: 'shows', label: 'Shows', icon: CalendarClock },
  { id: 'bookings', label: 'Bookings', icon: Ticket },
  { id: 'snacks', label: 'Snacks', icon: UtensilsCrossed },
  { id: 'reviews', label: 'Reviews', icon: MessageSquareWarning },
  { id: 'verify', label: 'Verify Ticket', icon: QrCode },
];

const EMPTY_MOVIE_FORM = {
  title: '',
  titleTelugu: '',
  tagline: '',
  description: '',
  genre: 'Action, Drama',
  language: 'Telugu',
  durationMinutes: 150,
  certificate: 'UA',
  formats: 'IMAX 3D, 2D',
  rating: 8.6,
  releaseDate: new Date().toISOString().slice(0, 10),
  status: 'now_showing',
  director: '',
  castText: '',
  trailerUrl: '',
  posterUrl: '',
  posterPublicId: '',
  motif: 'waves',
};

function parseCastText(text) {
  return String(text || '')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      const [name, role] = entry.split(':').map((p) => p.trim());
      return { name, role: role || '' };
    })
    .filter((c) => c.name);
}

function serializeCast(cast) {
  if (!Array.isArray(cast)) return '';
  return cast.map((c) => (c.role ? `${c.name}: ${c.role}` : c.name)).join(', ');
}

export function AdminDashboard() {
  const toast = useToast();
  const [tab, setTab] = useState('overview');
  const [loading, setLoading] = useState(true);

  const [overview, setOverview] = useState(null);
  const [movies, setMovies] = useState([]);
  const [theatres, setTheatres] = useState([]);
  const [shows, setShows] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [snacks, setSnacks] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [bookingQuery, setBookingQuery] = useState('');
  const [snackForm, setSnackForm] = useState({
    name: '',
    category: 'popcorn',
    description: '',
    artKey: 'popcorn',
    size: 'Regular',
    price: 160,
    stock: 40,
  });

  // Movie add / edit state
  const [movieForm, setMovieForm] = useState(EMPTY_MOVIE_FORM);
  const [editingMovieId, setEditingMovieId] = useState(null);
  const [uploadingPoster, setUploadingPoster] = useState(false);

  // Theatre form
  const [theatreForm, setTheatreForm] = useState({
    name: '',
    city: 'Hyderabad',
    address: '',
    screenName: 'Audi 1 • IMAX',
    format: 'IMAX 3D',
    seatsPerRow: 10,
  });

  // Show form
  const [showForm, setShowForm] = useState({
    movieId: '',
    theatreId: '',
    screenId: '',
    startTime: new Date(Date.now() + 24 * 3600000).toISOString().slice(0, 16),
    format: 'IMAX 3D',
    language: 'Telugu',
  });

  // Ticket verify
  const [ticketCode, setTicketCode] = useState('');
  const [verifyResult, setVerifyResult] = useState(null);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    try {
      const [ov, mv, th, sh, bk, sn, rv] = await Promise.all([
        adminApi.overview(),
        adminApi.movies(),
        adminApi.theatres(),
        adminApi.shows(),
        adminApi.bookings(),
        adminApi.snacks().catch(() => ({ data: { items: [] } })),
        adminApi.reviews().catch(() => ({ data: { reviews: [] } })),
      ]);
      setOverview(ov.data);
      setMovies(mv.data.movies || []);
      setTheatres(th.data.theatres || []);
      setShows(sh.data.shows || []);
      setBookings(bk.data.bookings || []);
      setSnacks(sn.data.items || []);
      setReviews(rv.data.reviews || []);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load admin console.'));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  const handlePosterFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPoster(true);
    try {
      const { data } = await adminApi.uploadPoster(file);
      setMovieForm((p) => ({
        ...p,
        posterUrl: data.url,
        posterPublicId: data.publicId || '',
      }));
      toast.success('Poster uploaded to Cloudinary!');
    } catch (err) {
      toast.error(
        extractErrorMessage(
          err,
          'Cloudinary upload failed. Add CLOUDINARY_* keys in server/.env or keep procedural poster.'
        )
      );
    } finally {
      setUploadingPoster(false);
      e.target.value = '';
    }
  };

  const handleSaveMovie = async (e) => {
    e.preventDefault();
    const payload = {
      title: movieForm.title,
      titleTelugu: movieForm.titleTelugu,
      tagline: movieForm.tagline,
      description: movieForm.description,
      genre: movieForm.genre.split(',').map((s) => s.trim()).filter(Boolean),
      language: movieForm.language,
      durationMinutes: Number(movieForm.durationMinutes),
      certificate: movieForm.certificate,
      formats: movieForm.formats.split(',').map((s) => s.trim()).filter(Boolean),
      rating: Number(movieForm.rating),
      releaseDate: movieForm.releaseDate,
      status: movieForm.status,
      director: movieForm.director,
      cast: parseCastText(movieForm.castText),
      trailerUrl: movieForm.trailerUrl,
      posterUrl: movieForm.posterUrl,
      posterPublicId: movieForm.posterPublicId,
      motif: movieForm.motif,
    };

    try {
      if (editingMovieId) {
        await adminApi.updateMovie(editingMovieId, payload);
        toast.success('Movie updated!');
      } else {
        await adminApi.createMovie(payload);
        toast.success('Movie added to catalog!');
      }
      setEditingMovieId(null);
      setMovieForm(EMPTY_MOVIE_FORM);
      await refreshAll();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not save movie.'));
    }
  };

  const startEditMovie = (m) => {
    setEditingMovieId(m._id);
    setMovieForm({
      title: m.title || '',
      titleTelugu: m.titleTelugu || '',
      tagline: m.tagline || '',
      description: m.description || '',
      genre: (m.genre || []).join(', '),
      language: m.language || 'Telugu',
      durationMinutes: m.durationMinutes || 140,
      certificate: m.certificate || 'UA',
      formats: (m.formats || ['2D']).join(', '),
      rating: m.rating ?? 8.5,
      releaseDate: m.releaseDate ? new Date(m.releaseDate).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10),
      status: m.status || 'now_showing',
      director: m.director || '',
      castText: serializeCast(m.cast),
      trailerUrl: m.trailerUrl || '',
      posterUrl: m.posterUrl || '',
      posterPublicId: m.posterPublicId || '',
      motif: m.motif || 'waves',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const cancelEditMovie = () => {
    setEditingMovieId(null);
    setMovieForm(EMPTY_MOVIE_FORM);
  };

  const handleRemoveMovie = async (id, title) => {
    if (!window.confirm(`Remove "${title}" from IMovies listings?`)) return;
    try {
      await adminApi.deleteMovie(id);
      toast.info(`"${title}" removed from active listings.`);
      if (editingMovieId === id) cancelEditMovie();
      await refreshAll();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleCreateTheatre = async (e) => {
    e.preventDefault();
    try {
      const slug = theatreForm.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 12);
      await adminApi.createTheatre({
        name: theatreForm.name,
        city: theatreForm.city,
        address: theatreForm.address,
        amenities: ['Dolby Atmos', 'Laser 4K'],
        screens: [
          {
            screenId: `${slug}-s1`,
            name: theatreForm.screenName,
            format: theatreForm.format,
            seatsPerRow: Number(theatreForm.seatsPerRow),
            aisleAfterCols: [2, Number(theatreForm.seatsPerRow) - 2],
            categories: [
              { name: 'Recliner', rows: ['A'], price: 480 },
              { name: 'Gold', rows: ['B', 'C', 'D'], price: 295 },
              { name: 'Silver', rows: ['E', 'F'], price: 185 },
            ],
          },
        ],
      });
      toast.success('Theatre created!');
      setTheatreForm((p) => ({ ...p, name: '', address: '' }));
      await refreshAll();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleCreateShow = async (e) => {
    e.preventDefault();
    try {
      await adminApi.createShow({
        ...showForm,
        startTime: new Date(showForm.startTime).toISOString(),
      });
      toast.success('Showtime scheduled!');
      await refreshAll();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not schedule show.'));
    }
  };

  const handleCancelShow = async (id) => {
    try {
      await adminApi.deleteShow(id);
      toast.info('Show cancelled.');
      await refreshAll();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleSearchBookings = async (e) => {
    e.preventDefault();
    try {
      const { data } = await adminApi.bookings({ q: bookingQuery });
      setBookings(data.bookings || []);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    setVerifyResult(null);
    try {
      const { data } = await adminApi.verifyTicket(ticketCode);
      setVerifyResult(data);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Ticket verification failed.'));
    }
  };

  const handleCreateSnack = async (e) => {
    e.preventDefault();
    try {
      await adminApi.createSnack({
        name: snackForm.name,
        category: snackForm.category,
        description: snackForm.description,
        artKey: snackForm.artKey,
        isVeg: true,
        isAvailable: true,
        variants: [
          {
            size: snackForm.size,
            price: Number(snackForm.price),
            stock: Number(snackForm.stock),
          },
        ],
      });
      toast.success('Snack item added!');
      setSnackForm({ name: '', category: 'popcorn', description: '', artKey: 'popcorn', size: 'Regular', price: 160, stock: 40 });
      await refreshAll();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not add snack item.'));
    }
  };

  const handleToggleSnack = async (item) => {
    try {
      await adminApi.updateSnack(item._id, { isAvailable: !item.isAvailable });
      toast.info(`${item.name} marked ${!item.isAvailable ? 'available' : 'unavailable'}.`);
      await refreshAll();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleDeleteSnack = async (id, name) => {
    if (!window.confirm(`Remove "${name}" from snacks menu?`)) return;
    try {
      await adminApi.deleteSnack(id);
      toast.info('Snack removed.');
      await refreshAll();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleDeleteReviewAdmin = async (id) => {
    if (!window.confirm('Remove this review?')) return;
    try {
      await adminApi.deleteReview(id);
      toast.info('Review removed.');
      await refreshAll();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleCheckIn = async () => {
    try {
      const { data } = await adminApi.checkInTicket(ticketCode);
      toast.success(data.message);
      setVerifyResult((prev) =>
        prev ? { ...prev, validForEntry: false, reason: 'Checked in successfully!', booking: data.booking } : null
      );
      await refreshAll();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const selectedTheatreObj = theatres.find((t) => t._id === showForm.theatreId);

  return (
    <main className="page-shell">
      <div className="page-shell-inner">
        <div className="page-header">
          <div>
            <span className="story-eyebrow" style={{ marginBottom: 10 }}>
              <ShieldCheck size={13} />
              Role-Protected Console
            </span>
            <h1 className="page-title">ADMIN STUDIO</h1>
            <p className="page-subtitle">
              Add, edit &amp; remove Telugu and multi-language movies, upload Cloudinary posters, manage theatres, shows &amp; verify QR tickets.
            </p>
          </div>
        </div>

        <div className="pill-row" style={{ marginBottom: 24 }}>
          {TABS.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                className={`pill-btn ${tab === t.id ? 'is-active' : ''}`}
                onClick={() => setTab(t.id)}
              >
                <Icon size={13} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                {t.label}
              </button>
            );
          })}
        </div>

        {loading && !overview ? (
          <div className="loader-center"><div className="spinner" /></div>
        ) : (
          <>
            {tab === 'overview' && overview && (
              <div>
                <div className="kpi-grid">
                  <div className="kpi-card">
                    <div className="kpi-label">Total Revenue</div>
                    <div className="kpi-value">{formatCurrency(overview.stats.totalRevenue)}</div>
                  </div>
                  <div className="kpi-card">
                    <div className="kpi-label">Confirmed Bookings</div>
                    <div className="kpi-value">{overview.stats.confirmedBookings}</div>
                  </div>
                  <div className="kpi-card">
                    <div className="kpi-label">Seats Sold</div>
                    <div className="kpi-value">{overview.stats.seatsSold}</div>
                  </div>
                  <div className="kpi-card">
                    <div className="kpi-label">Active Shows</div>
                    <div className="kpi-value">{overview.stats.activeShows}</div>
                  </div>
                  <div className="kpi-card">
                    <div className="kpi-label">Movies</div>
                    <div className="kpi-value">{overview.stats.movies}</div>
                  </div>
                  <div className="kpi-card">
                    <div className="kpi-label">Theatres</div>
                    <div className="kpi-value">{overview.stats.theatres}</div>
                  </div>
                </div>

                <h2 className="font-display" style={{ fontSize: '1rem', marginBottom: 12, color: 'var(--gold)' }}>
                  RECENT BOOKINGS
                </h2>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Code</th>
                        <th>Customer</th>
                        <th>Movie</th>
                        <th>Seats</th>
                        <th>Total</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(overview.recentBookings || []).length === 0 ? (
                        <tr>
                          <td colSpan={6} style={{ textAlign: 'center', padding: 28 }}>
                            No bookings yet. Complete a booking to see live analytics.
                          </td>
                        </tr>
                      ) : (
                        overview.recentBookings.map((b) => (
                          <tr key={b._id}>
                            <td style={{ color: 'var(--gold-bright)', fontWeight: 600 }}>{b.bookingCode}</td>
                            <td>{b.userId?.name || b.userId?.email}</td>
                            <td>{b.movieId?.title}</td>
                            <td>{(b.seats || []).map((s) => s.seatId).join(', ')}</td>
                            <td>{formatCurrency(b.pricing?.totalAmount)}</td>
                            <td><span className="badge badge--green">{b.status}</span></td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === 'movies' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
                <form className="glass-panel" onSubmit={handleSaveMovie} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                    <h2 className="font-display" style={{ fontSize: '1rem', color: 'var(--gold)' }}>
                      {editingMovieId ? (
                        <><Pencil size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />EDIT MOVIE</>
                      ) : (
                        <><Plus size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />ADD MOVIE</>
                      )}
                    </h2>
                    {editingMovieId && (
                      <button type="button" className="btn-ghost btn-sm" onClick={cancelEditMovie}>
                        <X size={13} /> Cancel Edit
                      </button>
                    )}
                  </div>

                  <div className="form-grid-2">
                    <div className="field">
                      <label>English Title</label>
                      <input className="input" placeholder="Godavari Storm" value={movieForm.title} onChange={(e) => setMovieForm({ ...movieForm, title: e.target.value })} required />
                    </div>
                    <div className="field">
                      <label>Telugu Title (తెలుగు)</label>
                      <input className="input font-telugu" placeholder="గోదావరి తుఫాను" value={movieForm.titleTelugu} onChange={(e) => setMovieForm({ ...movieForm, titleTelugu: e.target.value })} />
                    </div>
                    <div className="field">
                      <label>Language</label>
                      <select className="select" value={movieForm.language} onChange={(e) => setMovieForm({ ...movieForm, language: e.target.value })}>
                        <option value="Telugu">Telugu</option>
                        <option value="Hindi">Hindi</option>
                        <option value="Tamil">Tamil</option>
                        <option value="English">English</option>
                      </select>
                    </div>
                    <div className="field">
                      <label>Genres (comma separated)</label>
                      <input className="input" value={movieForm.genre} onChange={(e) => setMovieForm({ ...movieForm, genre: e.target.value })} />
                    </div>
                    <div className="field">
                      <label>Duration (min)</label>
                      <input type="number" className="input" value={movieForm.durationMinutes} onChange={(e) => setMovieForm({ ...movieForm, durationMinutes: e.target.value })} required />
                    </div>
                    <div className="field">
                      <label>Rating (0–10)</label>
                      <input type="number" step="0.1" min="0" max="10" className="input" value={movieForm.rating} onChange={(e) => setMovieForm({ ...movieForm, rating: e.target.value })} />
                    </div>
                    <div className="field">
                      <label>Formats (comma separated)</label>
                      <input className="input" value={movieForm.formats} onChange={(e) => setMovieForm({ ...movieForm, formats: e.target.value })} />
                    </div>
                    <div className="field">
                      <label>Release Date</label>
                      <input type="date" className="input" value={movieForm.releaseDate} onChange={(e) => setMovieForm({ ...movieForm, releaseDate: e.target.value })} required />
                    </div>
                    <div className="field">
                      <label>Director</label>
                      <input className="input" value={movieForm.director} onChange={(e) => setMovieForm({ ...movieForm, director: e.target.value })} />
                    </div>
                    <div className="field">
                      <label>Status</label>
                      <select className="select" value={movieForm.status} onChange={(e) => setMovieForm({ ...movieForm, status: e.target.value })}>
                        <option value="now_showing">Now Showing</option>
                        <option value="coming_soon">Coming Soon</option>
                      </select>
                    </div>
                    <div className="field">
                      <label>Trailer URL</label>
                      <input className="input" placeholder="https://youtube.com/watch?v=..." value={movieForm.trailerUrl} onChange={(e) => setMovieForm({ ...movieForm, trailerUrl: e.target.value })} />
                    </div>
                    <div className="field">
                      <label>Procedural Poster Motif</label>
                      <select className="select" value={movieForm.motif} onChange={(e) => setMovieForm({ ...movieForm, motif: e.target.value })}>
                        {['waves', 'diamond', 'beam', 'horizon', 'rings', 'lines', 'eclipse', 'pillars'].map((m) => (
                          <option key={m} value={m}>{m}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="field">
                    <label>Tagline</label>
                    <input className="input" value={movieForm.tagline} onChange={(e) => setMovieForm({ ...movieForm, tagline: e.target.value })} />
                  </div>

                  <div className="field">
                    <label>Cast (Name: Role, comma separated)</label>
                    <input className="input" placeholder="Raghav Tej: Rudra, Meghana Rao: Sathyavathi" value={movieForm.castText} onChange={(e) => setMovieForm({ ...movieForm, castText: e.target.value })} />
                  </div>

                  <div className="field">
                    <label>Description / Synopsis</label>
                    <textarea className="textarea" value={movieForm.description} onChange={(e) => setMovieForm({ ...movieForm, description: e.target.value })} required />
                  </div>

                  {/* Cloudinary Poster Upload */}
                  <div className="poster-upload-row">
                    <div className="poster-thumb-mini">
                      <MoviePoster
                        movie={{
                          title: movieForm.title || 'IMOVIES',
                          titleTelugu: movieForm.titleTelugu,
                          language: movieForm.language,
                          posterUrl: movieForm.posterUrl,
                          motif: movieForm.motif,
                          rating: movieForm.rating,
                        }}
                        style={{ width: '100%', height: '100%' }}
                      />
                    </div>
                    <div style={{ flex: 1, minWidth: 200 }}>
                      <div style={{ fontSize: '0.84rem', color: '#fff', fontWeight: 600 }}>Poster Artwork (Cloudinary)</div>
                      <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: 2 }}>
                        {movieForm.posterUrl
                          ? 'Custom Cloudinary/URL poster active.'
                          : 'Using generated cinema poster with Telugu + English title.'}
                      </div>
                    </div>
                    <label className="btn-ghost btn-sm" style={{ cursor: uploadingPoster ? 'wait' : 'pointer' }}>
                      <Upload size={13} />
                      {uploadingPoster ? 'Uploading...' : 'Upload Poster'}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handlePosterFile}
                        disabled={uploadingPoster}
                        style={{ display: 'none' }}
                      />
                    </label>
                  </div>

                  <div style={{ display: 'flex', gap: 10 }}>
                    <button type="submit" className="btn-primary btn-sm">
                      {editingMovieId ? <><CheckCircle2 size={14} /> Save Changes</> : <><Plus size={14} /> Add Movie</>}
                    </button>
                    {editingMovieId && (
                      <button type="button" className="btn-ghost btn-sm" onClick={cancelEditMovie}>
                        Cancel
                      </button>
                    )}
                  </div>
                </form>

                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Movie (EN / తెలుగు)</th>
                        <th>Language</th>
                        <th>Duration</th>
                        <th>Status</th>
                        <th>Rating</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {movies.map((m) => (
                        <tr key={m._id}>
                          <td>
                            <div style={{ color: '#fff', fontWeight: 600 }}>{m.title}</div>
                            {m.titleTelugu && (
                              <div className="font-telugu" style={{ color: 'var(--gold-bright)', fontSize: '0.84rem' }}>
                                {m.titleTelugu}
                              </div>
                            )}
                          </td>
                          <td><span className={m.language === 'Telugu' ? 'badge' : 'badge badge--muted'}>{m.language}</span></td>
                          <td>{m.durationMinutes}m</td>
                          <td><span className={`badge ${m.isActive ? 'badge--green' : 'badge--muted'}`}>{m.isActive ? m.status : 'removed'}</span></td>
                          <td>★ {Number(m.rating).toFixed(1)}</td>
                          <td>
                            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                              <button type="button" className="btn-ghost btn-sm" onClick={() => startEditMovie(m)}>
                                <Pencil size={12} /> Edit
                              </button>
                              {m.isActive && (
                                <button type="button" className="btn-danger btn-sm" onClick={() => handleRemoveMovie(m._id, m.title)}>
                                  <Trash2 size={12} /> Remove
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === 'theatres' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
                <form className="glass-panel" onSubmit={handleCreateTheatre} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <h2 className="font-display" style={{ fontSize: '1rem', color: 'var(--gold)' }}>ADD THEATRE</h2>
                  <div className="form-grid-2">
                    <div className="field">
                      <label>Theatre Name</label>
                      <input className="input" value={theatreForm.name} onChange={(e) => setTheatreForm({ ...theatreForm, name: e.target.value })} required />
                    </div>
                    <div className="field">
                      <label>City</label>
                      <select className="select" value={theatreForm.city} onChange={(e) => setTheatreForm({ ...theatreForm, city: e.target.value })}>
                        {['Hyderabad', 'Vijayawada', 'Visakhapatnam', 'Nellore', 'Tirupati', 'Guntur', 'Warangal'].map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </div>
                    <div className="field">
                      <label>Address</label>
                      <input className="input" value={theatreForm.address} onChange={(e) => setTheatreForm({ ...theatreForm, address: e.target.value })} required />
                    </div>
                    <div className="field">
                      <label>Primary Screen Name</label>
                      <input className="input" value={theatreForm.screenName} onChange={(e) => setTheatreForm({ ...theatreForm, screenName: e.target.value })} required />
                    </div>
                  </div>
                  <div>
                    <button type="submit" className="btn-primary btn-sm"><Plus size={14} /> Add Theatre</button>
                  </div>
                </form>

                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr><th>Name</th><th>City</th><th>Screens</th><th>Address</th></tr>
                    </thead>
                    <tbody>
                      {theatres.map((t) => (
                        <tr key={t._id}>
                          <td style={{ color: '#fff', fontWeight: 600 }}>{t.name}</td>
                          <td>{t.city}</td>
                          <td>{(t.screens || []).length}</td>
                          <td>{t.address}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === 'shows' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
                <form className="glass-panel" onSubmit={handleCreateShow} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <h2 className="font-display" style={{ fontSize: '1rem', color: 'var(--gold)' }}>SCHEDULE SHOWTIME</h2>
                  <div className="form-grid-2">
                    <div className="field">
                      <label>Movie</label>
                      <select className="select" value={showForm.movieId} onChange={(e) => setShowForm({ ...showForm, movieId: e.target.value })} required>
                        <option value="">Select movie</option>
                        {movies.filter((m) => m.isActive).map((m) => (
                          <option key={m._id} value={m._id}>{m.title} ({m.language})</option>
                        ))}
                      </select>
                    </div>
                    <div className="field">
                      <label>Theatre</label>
                      <select
                        className="select"
                        value={showForm.theatreId}
                        onChange={(e) => {
                          const th = theatres.find((x) => x._id === e.target.value);
                          setShowForm({
                            ...showForm,
                            theatreId: e.target.value,
                            screenId: th?.screens?.[0]?.screenId || '',
                          });
                        }}
                        required
                      >
                        <option value="">Select theatre</option>
                        {theatres.filter((t) => t.isActive).map((t) => (
                          <option key={t._id} value={t._id}>{t.name} ({t.city})</option>
                        ))}
                      </select>
                    </div>
                    <div className="field">
                      <label>Screen</label>
                      <select className="select" value={showForm.screenId} onChange={(e) => setShowForm({ ...showForm, screenId: e.target.value })} required>
                        <option value="">Select screen</option>
                        {(selectedTheatreObj?.screens || []).map((s) => (
                          <option key={s.screenId} value={s.screenId}>{s.name}</option>
                        ))}
                      </select>
                    </div>
                    <div className="field">
                      <label>Start Time</label>
                      <input type="datetime-local" className="input" value={showForm.startTime} onChange={(e) => setShowForm({ ...showForm, startTime: e.target.value })} required />
                    </div>
                  </div>
                  <div>
                    <button type="submit" className="btn-primary btn-sm"><Plus size={14} /> Schedule Show</button>
                  </div>
                </form>

                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr><th>Movie</th><th>Theatre</th><th>Screen</th><th>Start</th><th>Status</th><th>Action</th></tr>
                    </thead>
                    <tbody>
                      {shows.slice(0, 40).map((s) => (
                        <tr key={s._id}>
                          <td style={{ color: '#fff', fontWeight: 600 }}>{s.movieId?.title}</td>
                          <td>{s.theatreId?.name} ({s.city})</td>
                          <td>{s.screenName}</td>
                          <td>{formatFullDateTime(s.startTime)}</td>
                          <td><span className={`badge ${s.status === 'scheduled' ? 'badge--green' : 'badge--red'}`}>{s.status}</span></td>
                          <td>
                            {s.status === 'scheduled' && (
                              <button type="button" className="btn-danger btn-sm" onClick={() => handleCancelShow(s._id)}>
                                Cancel
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === 'bookings' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <form onSubmit={handleSearchBookings} style={{ display: 'flex', gap: 10, maxWidth: 420 }}>
                  <input
                    className="input"
                    placeholder="Search booking code (IMV-...)"
                    value={bookingQuery}
                    onChange={(e) => setBookingQuery(e.target.value)}
                  />
                  <button type="submit" className="btn-ghost">Search</button>
                </form>

                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr><th>Code</th><th>Customer</th><th>Movie</th><th>Theatre</th><th>Seats</th><th>Total</th><th>Status</th></tr>
                    </thead>
                    <tbody>
                      {bookings.length === 0 ? (
                        <tr><td colSpan={7} style={{ textAlign: 'center', padding: 28 }}>No matching bookings found.</td></tr>
                      ) : (
                        bookings.map((b) => (
                          <tr key={b._id}>
                            <td style={{ color: 'var(--gold-bright)', fontWeight: 600 }}>{b.bookingCode}</td>
                            <td>{b.userId?.email}</td>
                            <td>{b.movieId?.title}</td>
                            <td>{b.theatreId?.name}</td>
                            <td>{(b.seats || []).map((s) => s.seatId).join(', ')}</td>
                            <td>{formatCurrency(b.pricing?.totalAmount)}</td>
                            <td>
                              <span className={`badge ${b.status === 'confirmed' ? 'badge--green' : b.status === 'cancelled' ? 'badge--red' : ''}`}>
                                {b.checkedIn?.isCheckedIn ? 'checked in' : b.status}
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === 'snacks' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
                <form className="glass-panel" onSubmit={handleCreateSnack} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <h2 className="font-display" style={{ fontSize: '1rem', color: 'var(--gold)' }}>ADD SNACK / DRINK</h2>
                  <div className="form-grid-2">
                    <div className="field">
                      <label>Name</label>
                      <input className="input" value={snackForm.name} onChange={(e) => setSnackForm({ ...snackForm, name: e.target.value })} required />
                    </div>
                    <div className="field">
                      <label>Category</label>
                      <select className="select" value={snackForm.category} onChange={(e) => setSnackForm({ ...snackForm, category: e.target.value })}>
                        <option value="popcorn">Popcorn</option>
                        <option value="snacks">Snacks</option>
                        <option value="drinks">Soft Drinks</option>
                        <option value="combos">Combos</option>
                      </select>
                    </div>
                    <div className="field">
                      <label>Size</label>
                      <input className="input" value={snackForm.size} onChange={(e) => setSnackForm({ ...snackForm, size: e.target.value })} required />
                    </div>
                    <div className="field">
                      <label>Price (₹)</label>
                      <input type="number" className="input" value={snackForm.price} onChange={(e) => setSnackForm({ ...snackForm, price: e.target.value })} required />
                    </div>
                    <div className="field">
                      <label>Stock Qty</label>
                      <input type="number" className="input" value={snackForm.stock} onChange={(e) => setSnackForm({ ...snackForm, stock: e.target.value })} required />
                    </div>
                    <div className="field">
                      <label>Art Style</label>
                      <select className="select" value={snackForm.artKey} onChange={(e) => setSnackForm({ ...snackForm, artKey: e.target.value })}>
                        {['popcorn', 'caramel', 'nachos', 'fries', 'samosa', 'cola', 'coffee', 'combo'].map((k) => (
                          <option key={k} value={k}>{k}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="field">
                    <label>Description</label>
                    <input className="input" value={snackForm.description} onChange={(e) => setSnackForm({ ...snackForm, description: e.target.value })} />
                  </div>
                  <div>
                    <button type="submit" className="btn-primary btn-sm"><Plus size={14} /> Add Menu Item</button>
                  </div>
                </form>

                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr><th>Item</th><th>Category</th><th>Variants &amp; Stock</th><th>Status</th><th>Actions</th></tr>
                    </thead>
                    <tbody>
                      {snacks.map((s) => (
                        <tr key={s._id}>
                          <td style={{ color: '#fff', fontWeight: 600 }}>{s.name}</td>
                          <td>{s.category}</td>
                          <td>{(s.variants || []).map((v) => `${v.size}: ₹${v.price} (${v.stock})`).join(' • ')}</td>
                          <td><span className={`badge ${s.isAvailable ? 'badge--green' : 'badge--muted'}`}>{s.isAvailable ? 'in stock' : 'hidden'}</span></td>
                          <td>
                            <div style={{ display: 'flex', gap: 8 }}>
                              <button type="button" className="btn-ghost btn-sm" onClick={() => handleToggleSnack(s)}>
                                {s.isAvailable ? 'Hide' : 'Show'}
                              </button>
                              <button type="button" className="btn-danger btn-sm" onClick={() => handleDeleteSnack(s._id, s.name)}>
                                <Trash2 size={12} /> Remove
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === 'reviews' && (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr><th>Movie</th><th>Author</th><th>Rating</th><th>Comment</th><th>Type</th><th>Action</th></tr>
                  </thead>
                  <tbody>
                    {reviews.length === 0 ? (
                      <tr><td colSpan={6} style={{ textAlign: 'center', padding: 28 }}>No reviews found.</td></tr>
                    ) : (
                      reviews.map((r) => (
                        <tr key={r._id}>
                          <td style={{ color: '#fff', fontWeight: 600 }}>{r.movieId?.title || 'Movie'}</td>
                          <td>{r.userName}</td>
                          <td>★ {r.rating}/5</td>
                          <td style={{ maxWidth: 320 }}>{r.comment}</td>
                          <td><span className={`badge ${r.isSample ? 'badge--muted' : 'badge--green'}`}>{r.isSample ? 'Sample' : 'Verified'}</span></td>
                          <td>
                            <button type="button" className="btn-danger btn-sm" onClick={() => handleDeleteReviewAdmin(r._id)}>
                              <Trash2 size={12} /> Remove
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {tab === 'verify' && (
              <div className="glass-panel" style={{ maxWidth: 640 }}>
                <h2 className="font-display" style={{ fontSize: '1.15rem', marginBottom: 8 }}>
                  TICKET VERIFICATION &amp; CHECK-IN
                </h2>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: 18 }}>
                  Paste a scanned QR payload (`IMV1:...`) or enter a booking code (`IMV-XXXX-XXXX`) to validate authenticity.
                </p>

                <form onSubmit={handleVerify} style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <input
                    className="input"
                    style={{ flex: 1, minWidth: 240 }}
                    placeholder="IMV-XXXX-XXXX or IMV1:..."
                    value={ticketCode}
                    onChange={(e) => setTicketCode(e.target.value)}
                    required
                  />
                  <button type="submit" className="btn-primary btn-sm">
                    <QrCode size={14} /> Verify
                  </button>
                </form>

                {verifyResult && (
                  <div
                    style={{
                      marginTop: 22,
                      padding: 18,
                      borderRadius: 'var(--radius-md)',
                      border: `1px solid ${verifyResult.validForEntry ? 'rgba(74,222,128,0.5)' : 'rgba(255,42,26,0.5)'}`,
                      background: 'rgba(11,5,8,0.68)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 10,
                    }}
                  >
                    <div className="pill-row">
                      <span className={`badge ${verifyResult.validForEntry ? 'badge--green' : 'badge--red'}`}>
                        {verifyResult.validForEntry ? 'VALID FOR ENTRY' : 'ENTRY BLOCKED'}
                      </span>
                      {verifyResult.verifiedBySignature && (
                        <span className="badge">HMAC Signature Verified</span>
                      )}
                    </div>
                    <p style={{ color: '#fff', fontWeight: 600 }}>{verifyResult.reason}</p>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                      {verifyResult.booking.movieId?.title} • {verifyResult.booking.theatreId?.name} •{' '}
                      Seats: {(verifyResult.booking.seats || []).map((s) => s.seatId).join(', ')}
                    </p>
                    <p style={{ color: 'var(--gold-bright)', fontSize: '0.86rem' }}>
                      Guest: {verifyResult.booking.userId?.name} ({verifyResult.booking.userId?.email})
                    </p>

                    {verifyResult.validForEntry && (
                      <div style={{ marginTop: 6 }}>
                        <button type="button" className="btn-primary btn-sm" onClick={handleCheckIn}>
                          <CheckCircle2 size={14} /> Mark Checked In
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}
