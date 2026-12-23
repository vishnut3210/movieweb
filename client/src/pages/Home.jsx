import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { ArrowRight, Calendar, Film, Sparkles, Star, Ticket } from 'lucide-react';
import { SceneCanvas } from '../components/cinema3d/SceneCanvas';
import { MoviePoster } from '../components/ui/MoviePoster';
import { movieApi } from '../services/api';
import { formatDuration, formatShortDate } from '../utils/format';
import { useIsMobile, useReducedMotion } from '../hooks/useDevicePrefs';

gsap.registerPlugin(ScrollTrigger);

const CHAPTERS = [
  { id: 0, label: 'Reel', target: 0 },
  { id: 1, label: 'Posters', target: 0.34 },
  { id: 2, label: 'Theatre', target: 0.65 },
  { id: 3, label: 'Ticket', target: 0.96 },
];

function getBeatFromProgress(p) {
  if (p < 0.23) return 0;
  if (p < 0.5) return 1;
  if (p < 0.76) return 2;
  return 3;
}

function ShowcaseMovieCard({ movie, comingSoon = false }) {
  return (
    <article className="movie-card">
      <Link to={`/movies/${movie._id}`} className="movie-card-poster">
        <MoviePoster movie={movie} />
        <span className="movie-card-lang-badge">{movie.language}</span>
        <span className="movie-card-rating">
          <Star size={12} fill="currentColor" />
          {Number(movie.rating || 8.5).toFixed(1)}
        </span>
      </Link>
      <div className="movie-card-body">
        <Link to={`/movies/${movie._id}`}>
          <h3 className="movie-card-title">{movie.title}</h3>
          {movie.titleTelugu && <p className="movie-card-telugu">{movie.titleTelugu}</p>}
        </Link>
        <p className="movie-card-meta">
          {movie.certificate} • {formatDuration(movie.durationMinutes)} • {(movie.genre || []).slice(0, 2).join(', ')}
        </p>
        <div className="poster-card-footer">
          {comingSoon ? (
            <Link to={`/movies/${movie._id}`} className="btn-ghost poster-card-cta">
              <Calendar size={14} /> Releasing {formatShortDate(movie.releaseDate)}
            </Link>
          ) : (
            <Link to={`/movies/${movie._id}/shows`} className="btn-primary poster-card-cta">
              <Ticket size={14} /> Book Now
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}

export function Home() {
  const navigate = useNavigate();
  const trackRef = useRef(null);
  const progressFillRef = useRef(null);
  const progressRef = useRef(0);
  const lenisRef = useRef(null);
  const [activeBeat, setActiveBeat] = useState(0);
  const [inShowcase, setInShowcase] = useState(false);
  const [hoveredPoster, setHoveredPoster] = useState(null);

  const [teluguNow, setTeluguNow] = useState([]);
  const [comingSoon, setComingSoon] = useState([]);

  const isMobile = useIsMobile();
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    Promise.all([
      movieApi.list({ status: 'now_showing', language: 'Telugu', sort: 'rating' }),
      movieApi.list({ status: 'coming_soon', sort: 'newest' }),
    ])
      .then(([telRes, soonRes]) => {
        setTeluguNow(telRes.data.movies || []);
        // Prioritize Telugu coming soon titles first
        const sortedSoon = [...(soonRes.data.movies || [])].sort((a, b) => {
          const aTel = a.language === 'Telugu' ? 0 : 1;
          const bTel = b.language === 'Telugu' ? 0 : 1;
          return aTel - bTel;
        });
        setComingSoon(sortedSoon);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (reducedMotion || !trackRef.current) return undefined;

    const lenis = new Lenis({
      duration: 1.25,
      smoothWheel: true,
      touchMultiplier: 1.2,
    });
    lenisRef.current = lenis;

    const onLenisScroll = () => ScrollTrigger.update();
    lenis.on('scroll', onLenisScroll);

    const tickerCb = (time) => lenis.raf(time * 1000);
    gsap.ticker.add(tickerCb);
    gsap.ticker.lagSmoothing(0);

    const trigger = ScrollTrigger.create({
      trigger: trackRef.current,
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.5,
      onUpdate: (self) => {
        const p = self.progress;
        progressRef.current = p;
        if (progressFillRef.current) {
          progressFillRef.current.style.transform = `scaleX(${p})`;
        }
        const beat = getBeatFromProgress(p);
        setActiveBeat((prev) => (prev === beat ? prev : beat));
      },
      onLeave: () => setInShowcase(true),
      onEnterBack: () => setInShowcase(false),
    });

    return () => {
      trigger.kill();
      gsap.ticker.remove(tickerCb);
      lenis.off('scroll', onLenisScroll);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [reducedMotion]);

  const jumpToChapter = (chapter) => {
    if (!trackRef.current) return;
    const maxScroll = Math.max(0, trackRef.current.offsetHeight - window.innerHeight);
    const destY = chapter.target * maxScroll;
    if (lenisRef.current) {
      lenisRef.current.scrollTo(destY, { duration: 1.15 });
    } else {
      window.scrollTo({ top: destY, behavior: 'smooth' });
    }
  };

  const scrollToShowcase = () => {
    const el = document.getElementById('telugu-now-showing');
    if (!el) return;
    if (lenisRef.current) lenisRef.current.scrollTo(el, { duration: 1.1 });
    else el.scrollIntoView({ behavior: 'smooth' });
  };

  const showcaseRows = (
    <section id="telugu-now-showing" className="home-showcase-section">
      <div className="home-showcase-inner">
        <div>
          <div className="showcase-row-header">
            <div>
              <span className="story-eyebrow" style={{ marginBottom: 10 }}>
                <Film size={13} />
                <span className="font-telugu">తెలుగు సినిమాలు</span> • Featured Spotlight
              </span>
              <h2 className="page-title" style={{ fontSize: 'clamp(1.6rem, 3.6vw, 2.55rem)' }}>
                TELUGU <span className="story-title--gold">NOW SHOWING</span>
              </h2>
              <p className="page-subtitle">
                Now playing across Hyderabad, Vijayawada, Visakhapatnam, Nellore &amp; Tirupati.
              </p>
            </div>
            <Link to="/movies?language=Telugu" className="btn-ghost">
              View All Telugu <ArrowRight size={14} />
            </Link>
          </div>

          {teluguNow.length === 0 ? (
            <div className="glass-panel" style={{ textAlign: 'center', padding: 40 }}>
              <p style={{ color: 'var(--text-secondary)' }}>Loading Telugu screenings...</p>
            </div>
          ) : (
            <div className="showcase-row-grid">
              {teluguNow.map((movie) => (
                <ShowcaseMovieCard key={movie._id} movie={movie} />
              ))}
            </div>
          )}
        </div>

        <div id="coming-soon-row">
          <div className="showcase-row-header">
            <div>
              <span className="story-eyebrow" style={{ marginBottom: 10 }}>
                <Sparkles size={13} />
                Upcoming Premieres
              </span>
              <h2 className="page-title" style={{ fontSize: 'clamp(1.5rem, 3.2vw, 2.25rem)' }}>
                COMING <span className="story-title--gold">SOON</span>
              </h2>
              <p className="page-subtitle">
                Anticipated Telugu epics and pan-India releases hitting IMovies Laser IMAX next.
              </p>
            </div>
            <Link to="/movies" className="btn-ghost">
              Explore All Languages <ArrowRight size={14} />
            </Link>
          </div>

          {comingSoon.length > 0 && (
            <div className="showcase-row-grid">
              {comingSoon.map((movie) => (
                <ShowcaseMovieCard key={movie._id} movie={movie} comingSoon />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );

  if (reducedMotion) {
    progressRef.current = activeBeat === 0 ? 0 : activeBeat === 1 ? 0.35 : activeBeat === 2 ? 0.65 : 1;
    return (
      <main className="home-story">
        <SceneCanvas progressRef={progressRef} isMobile={isMobile} reducedMotion />
        <div className="home-vignette" />
        <div className="reduced-story-sections">
          <div className="reduced-card">
            <span className="story-eyebrow">
              <span className="story-eyebrow-dot" />
              Telugu Cinema &amp; Laser IMAX
            </span>
            <h1 className="story-title">YOUR SEAT AWAITS</h1>
            <p className="story-subtitle">
              Reduced-motion mode is active. Jump directly to Telugu screenings or browse scenes below.
            </p>
            <div className="story-cta-row">
              <Link to="/movies?language=Telugu" className="btn-primary">
                <Ticket size={16} />
                Telugu Movies
              </Link>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {CHAPTERS.map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    className="btn-ghost"
                    onClick={() => setActiveBeat(ch.id)}
                  >
                    {ch.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
        {showcaseRows}
      </main>
    );
  }

  return (
    <main className="home-story">
      <SceneCanvas
        progressRef={progressRef}
        isMobile={isMobile}
        reducedMotion={false}
        onHoverPoster={setHoveredPoster}
        onSelectPoster={(movie) => {
          if (movie?.id) navigate(`/movies/${movie.id}`);
        }}
      />
      {hoveredPoster && !inShowcase && (
        <div className="tunnel-hover-pill">
          <span className="font-display">
            {hoveredPoster.title}
            {hoveredPoster.subtitle ? ` ${hoveredPoster.subtitle}` : ''}
          </span>
          {hoveredPoster.titleTelugu && (
            <span className="font-telugu" style={{ color: 'var(--gold-bright)' }}>
              {hoveredPoster.titleTelugu}
            </span>
          )}
          <span style={{ fontSize: '0.72rem', opacity: 0.78 }}>Click for details →</span>
        </div>
      )}
      <div className={`home-vignette home-3d-chrome ${inShowcase ? 'is-hidden' : ''}`} />

      {/* Fixed cinematic story overlays */}
      <div className={`home-overlays home-3d-chrome ${inShowcase ? 'is-hidden' : ''}`}>
        {/* Beat 1: Film Reel */}
        <section
          className={`story-beat story-beat--hero ${activeBeat === 0 && !inShowcase ? 'is-active' : ''}`}
          aria-label="Opening scene"
        >
          <span className="story-eyebrow">
            <span className="story-eyebrow-dot" />
            <span className="font-telugu">తెలుగు సినిమా వైభవం</span> • Laser IMAX
          </span>
          <h1 className="story-title">
            YOUR SEAT <span className="story-title--gold">AWAITS</span>
          </h1>
          <p className="story-subtitle">
            Experience Telugu blockbusters and global cinema in 3D &amp; Dolby Atmos—lock your seat
            atomically and get instant QR tickets.
          </p>
          <div className="scroll-cue" aria-hidden="true">
            <div className="scroll-cue-mouse">
              <span className="scroll-cue-wheel" />
            </div>
            <span>Scroll to enter</span>
          </div>
        </section>

        {/* Beat 2: Poster Tunnel */}
        <section
          className={`story-beat story-beat--tunnel ${activeBeat === 1 && !inShowcase ? 'is-active' : ''}`}
          aria-label="Featured Telugu releases tunnel"
        >
          <span className="story-eyebrow">
            <Film size={13} />
            Telugu Blockbusters First
          </span>
          <h2 className="story-title" style={{ fontSize: 'clamp(1.85rem, 4.6vw, 3.8rem)' }}>
            STORIES IN <span className="story-title--gold">MOTION</span>
          </h2>
          <p className="story-subtitle">
            Fly through our featured Telugu lineup first—followed by Hindi, Tamil, and English
            premieres across every format.
          </p>
          <div className="story-cta-row">
            <Link to="/movies?language=Telugu" className="btn-ghost">
              Explore Telugu Movies
              <ArrowRight size={14} />
            </Link>
          </div>
        </section>

        {/* Beat 3: 3D Theatre Hall */}
        <section
          className={`story-beat story-beat--theatre ${activeBeat === 2 && !inShowcase ? 'is-active' : ''}`}
          aria-label="Cinema auditorium"
        >
          <span className="story-eyebrow">
            <Sparkles size={13} />
            Hyderabad • Vijayawada • Vizag • Nellore • Tirupati
          </span>
          <h2 className="story-title" style={{ fontSize: 'clamp(1.85rem, 4.6vw, 3.8rem)' }}>
            FEEL EVERY <span className="story-title--gold">FRAME</span>
          </h2>
          <p className="story-subtitle">
            Pick your row, lock your seats atomically so no one steals them, and settle in
            beneath the beam of laser projection.
          </p>
        </section>

        {/* Beat 4: 3D Ticket with QR */}
        <section
          className={`story-beat story-beat--ticket ${activeBeat === 3 && !inShowcase ? 'is-active' : ''}`}
          aria-label="Book your ticket"
        >
          <div className="ticket-panel-glass">
            <span className="story-eyebrow">
              <Ticket size={13} />
              Instant Digital Pass
            </span>
            <h2 className="story-title" style={{ fontSize: 'clamp(1.8rem, 4vw, 3.3rem)' }}>
              TAP. SCAN. <span className="story-title--gold">ENJOY.</span>
            </h2>
            <p className="story-subtitle">
              Every reservation includes a verified QR code pass, downloadable PDF ticket,
              and instant email confirmation.
            </p>
            <div className="ticket-feature-list">
              <span className="ticket-chip">Atomic Seat Locks</span>
              <span className="ticket-chip">Razorpay Verified</span>
              <span className="ticket-chip">PDF + QR Ticket</span>
            </div>
            <div className="story-cta-row">
              <Link to="/movies?language=Telugu" className="btn-primary">
                <Ticket size={16} />
                Book Now
              </Link>
              <button type="button" className="btn-ghost" onClick={scrollToShowcase}>
                Telugu Lineup ↓
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Chapter navigation rail */}
      <aside className={`chapter-rail home-3d-chrome ${inShowcase ? 'is-hidden' : ''}`} aria-label="Scroll chapters">
        {CHAPTERS.map((chapter) => (
          <button
            key={chapter.id}
            type="button"
            className={`chapter-dot-btn ${activeBeat === chapter.id ? 'is-active' : ''}`}
            onClick={() => jumpToChapter(chapter)}
            aria-label={`Jump to ${chapter.label}`}
          >
            <span className="chapter-label">{chapter.label}</span>
            <span className="chapter-dot" />
          </button>
        ))}
      </aside>

      <button
        type="button"
        onClick={scrollToShowcase}
        className={`skip-link home-3d-chrome ${inShowcase ? 'is-hidden' : ''}`}
      >
        Skip to Telugu Movies <ArrowRight size={13} />
      </button>

      {/* Bottom scroll progress bar */}
      <div className={`story-progress-bar home-3d-chrome ${inShowcase ? 'is-hidden' : ''}`} aria-hidden="true">
        <div ref={progressFillRef} className="story-progress-fill" />
      </div>

      {/* Scroll runway driving the continuous 3D camera flight */}
      <div ref={trackRef} className="home-scroll-track" />

      {/* Telugu Now Showing & Coming Soon poster rows right after the 3D intro */}
      {showcaseRows}
    </main>
  );
}
