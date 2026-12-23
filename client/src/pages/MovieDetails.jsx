import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  Clock,
  Pencil,
  Play,
  Star,
  Ticket,
  Trash2,
} from 'lucide-react';
import { movieApi, reviewApi, extractErrorMessage } from '../services/api';
import { MoviePoster } from '../components/ui/MoviePoster';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatDuration, formatShortDate } from '../utils/format';

function getInitials(name = '') {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
}

function PersonAvatar({ name, photoUrl }) {
  const [failed, setFailed] = useState(false);
  if (!photoUrl || failed) {
    return (
      <div className="person-avatar person-avatar--placeholder" aria-hidden="true">
        {getInitials(name) || 'IM'}
      </div>
    );
  }
  return (
    <img
      src={photoUrl}
      alt={name}
      className="person-avatar"
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}

export function MovieDetails() {
  const { id } = useParams();
  const { user, isAuthenticated } = useAuth();
  const toast = useToast();

  const [movie, setMovie] = useState(null);
  const [credits, setCredits] = useState(null);
  const [reviewData, setReviewData] = useState(null);
  const [loading, setLoading] = useState(true);

  // Review composer
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [editingReviewId, setEditingReviewId] = useState(null);
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadReviews = useCallback(async () => {
    try {
      const { data } = await reviewApi.list(id);
      setReviewData(data);
    } catch {
      // Keep page resilient
    }
  }, [id]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      movieApi.get(id),
      movieApi.credits(id).catch(() => ({ data: null })),
      reviewApi.list(id).catch(() => ({ data: null })),
    ])
      .then(([mRes, cRes, rRes]) => {
        if (!active) return;
        setMovie(mRes.data.movie);
        setCredits(cRes.data);
        setReviewData(rRes.data);
      })
      .catch((err) => {
        if (active) toast.error(extractErrorMessage(err, 'Movie not found.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, toast]);

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (comment.trim().length < 4) {
      toast.error('Please write at least a short review.');
      return;
    }
    setSubmittingReview(true);
    try {
      if (editingReviewId) {
        await reviewApi.update(editingReviewId, { rating, comment });
        toast.success('Review updated!');
      } else {
        await reviewApi.create(id, { rating, comment });
        toast.success('Thanks for reviewing!');
      }
      setEditingReviewId(null);
      setComment('');
      setRating(5);
      await loadReviews();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not submit review.'));
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleStartEdit = (rev) => {
    setEditingReviewId(rev._id);
    setRating(rev.rating);
    setComment(rev.comment);
  };

  const handleDeleteReview = async (revId) => {
    if (!window.confirm('Delete your review?')) return;
    try {
      await reviewApi.remove(revId);
      toast.info('Review deleted.');
      if (editingReviewId === revId) {
        setEditingReviewId(null);
        setComment('');
        setRating(5);
      }
      await loadReviews();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  if (loading) {
    return (
      <main className="page-shell">
        <div className="loader-center"><div className="spinner" /></div>
      </main>
    );
  }

  if (!movie) {
    return (
      <main className="page-shell">
        <div className="page-shell-inner glass-panel" style={{ textAlign: 'center', padding: 56 }}>
          <h1 className="font-display" style={{ marginBottom: 14 }}>MOVIE NOT FOUND</h1>
          <Link to="/movies" className="btn-primary">Back to Movies</Link>
        </div>
      </main>
    );
  }

  const castList = credits?.cast?.length ? credits.cast : movie.cast || [];
  const crewList = credits?.crew || (movie.director ? [{ name: movie.director, job: 'Director', photoUrl: null }] : []);

  return (
    <main className="page-shell">
      <div className="page-shell-inner" style={{ display: 'flex', flexDirection: 'column', gap: 32 }}>
        <div>
          <Link to="/movies" className="btn-ghost btn-sm" style={{ marginBottom: 20 }}>
            <ArrowLeft size={14} /> Back to Movies
          </Link>

          <section className="details-hero">
            <div className="details-poster">
              <MoviePoster movie={movie} style={{ width: '100%', height: '100%' }} />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="pill-row">
                <span className="badge">
                  <Star size={12} fill="currentColor" /> {Number(movie.rating).toFixed(1)} / 10
                </span>
                <span className="badge badge--red">{movie.certificate}</span>
                <span className="badge badge--muted">{movie.language}</span>
                {(movie.formats || []).map((f) => (
                  <span key={f} className="badge badge--muted">{f}</span>
                ))}
              </div>

              <h1 className="page-title" style={{ margin: 0 }}>{movie.title}</h1>
              {movie.titleTelugu && (
                <p className="font-telugu" style={{ color: 'var(--gold-bright)', fontSize: '1.35rem', fontWeight: 700, marginTop: -6 }}>
                  {movie.titleTelugu}
                </p>
              )}
              {movie.tagline && (
                <p style={{ color: 'var(--text-secondary)', fontStyle: 'italic', fontSize: '1.02rem' }}>
                  &ldquo;{movie.tagline}&rdquo;
                </p>
              )}

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20, color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                  <Clock size={16} color="#FFB347" /> {formatDuration(movie.durationMinutes)}
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                  <Calendar size={16} color="#FFB347" /> {formatShortDate(movie.releaseDate)}
                </span>
                <span>{(movie.genre || []).join(' • ')}</span>
              </div>

              <p style={{ color: 'var(--text-secondary)', lineHeight: 1.72, maxWidth: 680 }}>
                {movie.description}
              </p>

              <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginTop: 6 }}>
                {movie.status === 'now_showing' ? (
                  <Link to={`/movies/${movie._id}/shows`} className="btn-primary">
                    <Ticket size={16} />
                    Book Now
                  </Link>
                ) : (
                  <span className="badge" style={{ padding: '12px 20px', fontSize: '0.8rem' }}>
                    Releasing {formatShortDate(movie.releaseDate)}
                  </span>
                )}
                {movie.trailerUrl && (
                  <a href={movie.trailerUrl} target="_blank" rel="noopener noreferrer" className="btn-ghost">
                    <Play size={15} />
                    Watch Trailer
                  </a>
                )}
              </div>
            </div>
          </section>
        </div>

        {/* Feature 4: Cast & Crew with TMDB Photos & Attribution */}
        {(castList.length > 0 || crewList.length > 0) && (
          <section className="glass-panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
              <h2 className="font-display" style={{ fontSize: '1.1rem', letterSpacing: '0.1em', color: 'var(--gold)' }}>
                CAST &amp; CREW
              </h2>
              {movie.isFictional && (
                <span className="badge badge--muted">Fictional Sample Movie</span>
              )}
            </div>

            {castList.length > 0 && (
              <div className="cast-photo-grid">
                {castList.map((member, idx) => (
                  <div key={`${member.name}-${idx}`} className="cast-photo-card">
                    <PersonAvatar name={member.name} photoUrl={member.photoUrl} />
                    <div style={{ fontWeight: 600, color: '#fff', fontSize: '0.88rem', marginTop: 8 }}>
                      {member.name}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      {member.role || 'Cast'}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {crewList.length > 0 && (
              <div style={{ marginTop: 20 }}>
                <div className="kpi-label" style={{ marginBottom: 10 }}>KEY CREW</div>
                <div className="cast-photo-grid">
                  {crewList.map((member, idx) => (
                    <div key={`${member.name}-${idx}`} className="cast-photo-card">
                      <PersonAvatar name={member.name} photoUrl={member.photoUrl} />
                      <div style={{ fontWeight: 600, color: '#fff', fontSize: '0.88rem', marginTop: 8 }}>
                        {member.name}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--gold-bright)' }}>
                        {member.job || 'Crew'}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {credits?.attribution && (
              <p className="tmdb-attribution">
                <span className="tmdb-pill">TMDB</span> {credits.attribution}
              </p>
            )}
          </section>
        )}

        {/* Feature 5: Customer Reviews */}
        {reviewData && (
          <section className="glass-panel">
            <h2 className="font-display" style={{ fontSize: '1.1rem', letterSpacing: '0.1em', color: 'var(--gold)', marginBottom: 18 }}>
              AUDIENCE REVIEWS
            </h2>

            <div className="reviews-overview-grid">
              <div className="reviews-score-box">
                <div className="font-display" style={{ fontSize: '2.8rem', fontWeight: 900, color: 'var(--gold-bright)', lineHeight: 1 }}>
                  {reviewData.totalReviews > 0 ? reviewData.averageRating.toFixed(1) : '—'}
                </div>
                <div style={{ display: 'flex', gap: 3, color: 'var(--gold)', margin: '8px 0 4px' }}>
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star
                      key={s}
                      size={16}
                      fill={s <= Math.round(reviewData.averageRating) ? 'currentColor' : 'none'}
                    />
                  ))}
                </div>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                  {reviewData.totalReviews} review{reviewData.totalReviews === 1 ? '' : 's'}
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
                {(reviewData.breakdown || []).map((row) => (
                  <div key={row.star} className="star-bar-row">
                    <span className="star-bar-label">{row.star}★</span>
                    <div className="star-bar-track">
                      <div className="star-bar-fill" style={{ width: `${row.percent}%` }} />
                    </div>
                    <span className="star-bar-count">{row.count}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Verified-booking review composer */}
            {(reviewData.canReview || editingReviewId) ? (
              <form className="review-composer" onSubmit={handleReviewSubmit}>
                <div className="font-display" style={{ fontSize: '0.8rem', color: 'var(--gold-bright)', letterSpacing: '0.1em' }}>
                  {editingReviewId ? 'EDIT YOUR REVIEW' : 'WRITE A VERIFIED REVIEW'}
                </div>
                <div style={{ display: 'flex', gap: 6, margin: '10px 0' }}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      className="star-picker-btn"
                      onClick={() => setRating(star)}
                      aria-label={`Rate ${star} star${star > 1 ? 's' : ''}`}
                    >
                      <Star
                        size={22}
                        color="#FFB347"
                        fill={star <= rating ? '#FFB347' : 'none'}
                      />
                    </button>
                  ))}
                </div>
                <textarea
                  className="textarea"
                  placeholder="Share what you loved about the film..."
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  required
                  minLength={4}
                />
                <div style={{ display: 'flex', gap: 10, marginTop: 10 }}>
                  <button type="submit" className="btn-primary btn-sm" disabled={submittingReview}>
                    {submittingReview ? 'Saving...' : editingReviewId ? 'Save Changes' : 'Post Review'}
                  </button>
                  {editingReviewId && (
                    <button
                      type="button"
                      className="btn-ghost btn-sm"
                      onClick={() => {
                        setEditingReviewId(null);
                        setComment('');
                        setRating(5);
                      }}
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </form>
            ) : !reviewData.myReview ? (
              <p className="review-gate-note">
                {isAuthenticated
                  ? 'Book a ticket for this movie to unlock verified reviews.'
                  : 'Sign in and complete a booking for this movie to post a review.'}
              </p>
            ) : null}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 20 }}>
              {reviewData.reviews.length === 0 ? (
                <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                  No reviews yet. Be the first verified viewer to share your thoughts!
                </p>
              ) : (
                reviewData.reviews.map((rev) => {
                  const isOwner = user && String(rev.userId) === String(user.id);
                  return (
                    <article key={rev._id} className="review-card">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <strong style={{ color: '#fff' }}>{rev.userName}</strong>
                          <span className="badge" style={{ padding: '2px 8px' }}>
                            <Star size={11} fill="currentColor" /> {rev.rating}/5
                          </span>
                          {rev.isSample ? (
                            <span className="badge badge--muted" style={{ fontSize: '0.62rem' }}>Sample</span>
                          ) : (
                            <span className="badge badge--green" style={{ fontSize: '0.62rem' }}>Verified Booking</span>
                          )}
                        </div>
                        {isOwner && (
                          <div style={{ display: 'flex', gap: 8 }}>
                            <button type="button" className="btn-ghost btn-sm" onClick={() => handleStartEdit(rev)}>
                              <Pencil size={12} /> Edit
                            </button>
                            <button type="button" className="btn-danger btn-sm" onClick={() => handleDeleteReview(rev._id)}>
                              <Trash2 size={12} /> Delete
                            </button>
                          </div>
                        )}
                      </div>
                      <p style={{ color: 'var(--text-secondary)', lineHeight: 1.55, marginTop: 8, fontSize: '0.92rem' }}>
                        {rev.comment}
                      </p>
                    </article>
                  );
                })
              )}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
