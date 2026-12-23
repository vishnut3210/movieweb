import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Box, Clock, Eye, Lock, RefreshCw } from 'lucide-react';
import { SeatView3DModal } from '../components/booking/SeatView3DModal';
import { showApi, extractErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useIsMobile } from '../hooks/useDevicePrefs';
import { formatCurrency, formatFullDateTime } from '../utils/format';

export function SeatSelect() {
  const { showId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const { isAuthenticated } = useAuth();
  const isMobile = useIsMobile();

  const [data, setData] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);
  const [perspective25d, setPerspective25d] = useState(!isMobile);
  const [seatViewOpen, setSeatViewOpen] = useState(false);
  const [previewSeatId, setPreviewSeatId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [holding, setHolding] = useState(false);

  const loadSeatMap = useCallback(async () => {
    try {
      const res = await showApi.seats(showId);
      setData(res.data);
      // Drop any locally selected seats that became unavailable
      const unavailable = new Set();
      for (const row of res.data.rows || []) {
        for (const s of row.seats) {
          if (s.state === 'booked' || s.state === 'held') {
            unavailable.add(s.seatId);
          }
        }
      }
      setSelectedIds((prev) => prev.filter((id) => !unavailable.has(id)));
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not load seat layout.'));
    } finally {
      setLoading(false);
    }
  }, [showId, toast]);

  useEffect(() => {
    loadSeatMap();
    const poll = setInterval(loadSeatMap, 15000);
    return () => clearInterval(poll);
  }, [loadSeatMap]);

  const seatLookup = useMemo(() => {
    const map = new Map();
    for (const row of data?.rows || []) {
      for (const s of row.seats) map.set(s.seatId, s);
    }
    return map;
  }, [data]);

  const groupedSections = useMemo(() => {
    const sections = [];
    let current = null;
    for (const row of data?.rows || []) {
      if (!current || current.category !== row.category) {
        current = { category: row.category, price: row.price, rows: [] };
        sections.push(current);
      }
      current.rows.push(row);
    }
    return sections;
  }, [data]);

  const maxSeats = data?.pricingRules?.maxSeatsPerBooking || 8;
  const feePerSeat = data?.pricingRules?.convenienceFeePerSeat ?? 30;
  const gstRate = data?.pricingRules?.gstRate ?? 0.18;

  const selectedSeats = useMemo(
    () => selectedIds.map((id) => seatLookup.get(id)).filter(Boolean),
    [selectedIds, seatLookup]
  );

  const pricing = useMemo(() => {
    const seatSubtotal = selectedSeats.reduce((sum, s) => sum + Number(s.price || 0), 0);
    const convenienceFee = selectedSeats.length * feePerSeat;
    const gstAmount = Math.round(convenienceFee * gstRate * 100) / 100;
    const totalAmount = Math.round((seatSubtotal + convenienceFee + gstAmount) * 100) / 100;
    return { seatSubtotal, convenienceFee, gstAmount, totalAmount };
  }, [selectedSeats, feePerSeat, gstRate]);

  const toggleSeat = (seat) => {
    if (seat.state === 'booked' || seat.state === 'held') {
      // Allow previewing booked/held seats in 3D without selecting them
      setPreviewSeatId(seat.seatId);
      setSeatViewOpen(true);
      return;
    }
    setSelectedIds((prev) => {
      if (prev.includes(seat.seatId)) {
        return prev.filter((id) => id !== seat.seatId);
      }
      if (prev.length >= maxSeats) {
        toast.info(`Maximum ${maxSeats} seats per booking.`);
        return prev;
      }
      return [...prev, seat.seatId];
    });
  };

  const handleProceed = async () => {
    if (selectedIds.length === 0) {
      toast.info('Tap at least one available seat to continue.');
      return;
    }
    if (!isAuthenticated) {
      toast.info('Please sign in to lock your seats.');
      navigate('/login', { state: { from: location.pathname } });
      return;
    }

    setHolding(true);
    try {
      const res = await showApi.hold(showId, selectedIds);
      toast.success(`Seats locked for ${data?.pricingRules?.holdMinutes || 8} minutes.`);
      navigate(`/checkout/${res.data.bookingId}`);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'One or more seats were just taken. Refreshing...'));
      await loadSeatMap();
    } finally {
      setHolding(false);
    }
  };

  if (loading) {
    return (
      <main className="page-shell">
        <div className="loader-center">
          <div className="spinner" />
          <span className="font-display" style={{ fontSize: '0.78rem', letterSpacing: '0.16em' }}>
            LOADING SEAT MAP...
          </span>
        </div>
      </main>
    );
  }

  if (!data?.show) {
    return (
      <main className="page-shell">
        <div className="page-shell-inner glass-panel" style={{ textAlign: 'center', padding: 52 }}>
          <h1 className="font-display" style={{ marginBottom: 12 }}>SHOW UNAVAILABLE</h1>
          <Link to="/movies" className="btn-primary">Browse Movies</Link>
        </div>
      </main>
    );
  }

  const aisleSet = new Set(data.screen?.aisleAfterCols || []);

  return (
    <main className="page-shell">
      <div className="page-shell-inner">
        <div className="page-header" style={{ marginBottom: 20 }}>
          <div>
            <Link
              to={`/movies/${data.show.movie?._id}/shows`}
              className="btn-ghost btn-sm"
              style={{ marginBottom: 12 }}
            >
              <ArrowLeft size={14} /> Showtimes
            </Link>
            <h1 className="page-title" style={{ fontSize: 'clamp(1.4rem, 3vw, 2.2rem)' }}>
              {data.show.movie?.title}
            </h1>
            <p className="page-subtitle">
              {data.show.theatre?.name}, {data.show.theatre?.city} • {data.show.screenName} •{' '}
              {formatFullDateTime(data.show.startTime)}
            </p>
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            {!isMobile && (
              <button
                type="button"
                className={`pill-btn ${perspective25d ? 'is-active' : ''}`}
                onClick={() => setPerspective25d((p) => !p)}
              >
                <Box size={13} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                {perspective25d ? '2.5D View' : '2D Flat'}
              </button>
            )}
            <button type="button" className="btn-ghost btn-sm" onClick={loadSeatMap}>
              <RefreshCw size={13} /> Refresh
            </button>
          </div>
        </div>

        <div className="seat-layout-grid">
          <section className="seat-arena" aria-label="Seat map">
            <div className={`seat-perspective-stage ${perspective25d && !isMobile ? 'is-25d' : ''}`}>
              <div className="cinema-screen-arc" />
              <div className="cinema-screen-label">ALL EYES THIS WAY • SCREEN</div>

              {groupedSections.map((section) => (
                <div key={section.category}>
                  <div className="seat-category-divider">
                    <span>{section.category}</span>
                    <span>{formatCurrency(section.price)}</span>
                  </div>
                  {section.rows.map((row) => (
                    <div key={row.row} className="seat-row">
                      <span className="seat-row-label">{row.row}</span>
                      {row.seats.map((seat) => {
                        const isSelected = selectedIds.includes(seat.seatId);
                        const isRecliner = seat.category.toLowerCase().includes('recliner');
                        const classes = ['seat-btn'];
                        if (isRecliner) classes.push('seat-btn--recliner');
                        if (isSelected) classes.push('seat-btn--selected');
                        else if (seat.state === 'held_by_me') classes.push('seat-btn--held-me');
                        else if (seat.state === 'held') classes.push('seat-btn--held');
                        else if (seat.state === 'booked') classes.push('seat-btn--booked');

                        const isTaken = seat.state === 'booked' || seat.state === 'held';
                        return (
                          <React.Fragment key={seat.seatId}>
                            <button
                              type="button"
                              className={classes.join(' ')}
                              onClick={() => toggleSeat(seat)}
                              title={
                                isTaken
                                  ? `${seat.seatId} (${seat.category}) - ${seat.state} (click to preview in 3D)`
                                  : `${seat.seatId} (${seat.category}) - ${formatCurrency(seat.price)}`
                              }
                              aria-label={`Seat ${seat.seatId} ${seat.category} ${formatCurrency(seat.price)} ${seat.state}`}
                              aria-pressed={isSelected}
                            >
                              {seat.col}
                            </button>
                            {aisleSet.has(seat.col) && <span className="seat-aisle" aria-hidden="true" />}
                          </React.Fragment>
                        );
                      })}
                      <span className="seat-row-label">{row.row}</span>
                    </div>
                  ))}
                </div>
              ))}
            </div>

            <div className="seat-legend">
              <span className="seat-legend-item">
                <span className="seat-swatch" /> Available
              </span>
              <span className="seat-legend-item">
                <span
                  className="seat-swatch"
                  style={{ background: 'linear-gradient(145deg,#FFB347,#E07B15)', borderColor: '#FFF2D6' }}
                />
                Selected
              </span>
              <span className="seat-legend-item">
                <span
                  className="seat-swatch"
                  style={{ background: 'rgba(255,179,71,0.16)', borderColor: 'rgba(255,179,71,0.3)' }}
                />
                Held
              </span>
              <span className="seat-legend-item">
                <span
                  className="seat-swatch"
                  style={{ background: 'rgba(110,0,24,0.28)', borderColor: 'rgba(255,42,26,0.2)' }}
                />
                Booked
              </span>
            </div>
          </section>

          <aside className="seat-summary-card">
            <h2 className="font-display" style={{ fontSize: '1.05rem', letterSpacing: '0.08em' }}>
              BOOKING SUMMARY
            </h2>

            <div className="hold-timer-banner">
              <Clock size={14} />
              Atomic Hold: {data.pricingRules?.holdMinutes || 8} min lock
            </div>

            <div style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
              <strong style={{ color: '#fff' }}>Seats ({selectedSeats.length}):</strong>{' '}
              {selectedSeats.length > 0
                ? selectedSeats.map((s) => `${s.seatId}`).join(', ')
                : 'None selected yet'}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 6 }}>
              <div className="fare-line">
                <span>Ticket Subtotal</span>
                <span>{formatCurrency(pricing.seatSubtotal)}</span>
              </div>
              <div className="fare-line">
                <span>Convenience Fee ({selectedSeats.length} × ₹{feePerSeat})</span>
                <span>{formatCurrency(pricing.convenienceFee)}</span>
              </div>
              <div className="fare-line">
                <span>GST ({Math.round(gstRate * 100)}%)</span>
                <span>{formatCurrency(pricing.gstAmount)}</span>
              </div>
              <div className="fare-total">
                <span>TOTAL</span>
                <span>{formatCurrency(pricing.totalAmount)}</span>
              </div>
            </div>

            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                setPreviewSeatId(selectedSeats[selectedSeats.length - 1]?.seatId || null);
                setSeatViewOpen(true);
              }}
              style={{ width: '100%' }}
            >
              <Eye size={15} />
              {selectedSeats.length > 0
                ? `View from this seat (${selectedSeats[selectedSeats.length - 1].seatId})`
                : 'Preview 3D Theatre View'}
            </button>

            <button
              type="button"
              className="btn-primary"
              disabled={selectedSeats.length === 0 || holding}
              onClick={handleProceed}
              style={{ width: '100%', marginTop: 6 }}
            >
              <Lock size={15} />
              {holding ? 'Locking Seats...' : 'Lock Seats & Continue'}
            </button>

            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textAlign: 'center', lineHeight: 1.5 }}>
              Final fare is verified securely on the server before payment.
            </p>
          </aside>
        </div>

        <SeatView3DModal
          isOpen={seatViewOpen}
          onClose={() => setSeatViewOpen(false)}
          initialSeatId={previewSeatId}
          selectedIds={selectedIds}
          onToggleSeat={toggleSeat}
          rows={data.rows || []}
          seatsPerRow={data.screen?.seatsPerRow || 12}
          aisleAfterCols={data.screen?.aisleAfterCols || []}
          movie={data.show.movie}
          screenName={data.show.screenName}
        />
      </div>
    </main>
  );
}
