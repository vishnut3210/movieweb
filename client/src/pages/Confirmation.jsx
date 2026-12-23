import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, Download, Film, Ticket, UtensilsCrossed } from 'lucide-react';
import { bookingApi, extractErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatFullDateTime } from '../utils/format';

export function Confirmation() {
  const { bookingId } = useParams();
  const toast = useToast();
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    bookingApi
      .get(bookingId)
      .then(({ data }) => setBooking(data.booking))
      .catch((err) => toast.error(extractErrorMessage(err, 'Could not load ticket.')))
      .finally(() => setLoading(false));
  }, [bookingId, toast]);

  const handleDownload = async () => {
    if (!booking) return;
    setDownloading(true);
    try {
      await bookingApi.downloadPdf(booking._id, booking.bookingCode);
      toast.success('PDF ticket downloaded!');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to download PDF ticket.'));
    } finally {
      setDownloading(false);
    }
  };

  if (loading) {
    return (
      <main className="page-shell">
        <div className="loader-center"><div className="spinner" /></div>
      </main>
    );
  }

  if (!booking) {
    return (
      <main className="page-shell">
        <div className="page-shell-inner glass-panel" style={{ textAlign: 'center', padding: 52 }}>
          <h1 className="font-display">TICKET NOT FOUND</h1>
          <Link to="/bookings" className="btn-primary" style={{ marginTop: 18 }}>My Bookings</Link>
        </div>
      </main>
    );
  }

  return (
    <main className="page-shell">
      <div className="page-shell-inner">
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <div style={{ display: 'inline-flex', color: '#4ADE80', marginBottom: 10 }}>
            <CheckCircle2 size={46} />
          </div>
          <h1 className="page-title" style={{ fontSize: 'clamp(1.7rem, 3.6vw, 2.5rem)' }}>
            YOUR SEAT IS CONFIRMED
          </h1>
          <p style={{ color: 'var(--text-secondary)', marginTop: 8 }}>
            Present this QR pass at the auditorium entrance or download your PDF ticket below.
          </p>
        </div>

        <article className="ticket-pass">
          <div className="ticket-pass-main">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <span className="font-display" style={{ color: 'var(--gold)', letterSpacing: '0.18em', fontWeight: 800 }}>
                IMOVIES
              </span>
              <span className="badge badge--red">{booking.showId?.format || 'IMAX'}</span>
            </div>

            <h2 className="font-display" style={{ fontSize: 'clamp(1.4rem, 2.8vw, 2rem)', letterSpacing: '0.06em' }}>
              {booking.movieId?.title}
            </h2>
            <p style={{ color: 'var(--text-secondary)', marginTop: 6 }}>
              {booking.theatreId?.name} • {booking.theatreId?.city}
            </p>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                gap: 16,
                marginTop: 22,
                paddingTop: 18,
                borderTop: '1px solid rgba(255,179,71,0.18)',
              }}
            >
              <div>
                <div className="kpi-label">Date &amp; Time</div>
                <div style={{ marginTop: 4, fontWeight: 600 }}>{formatFullDateTime(booking.showId?.startTime)}</div>
              </div>
              <div>
                <div className="kpi-label">Auditorium</div>
                <div style={{ marginTop: 4, fontWeight: 600 }}>{booking.showId?.screenName}</div>
              </div>
              <div>
                <div className="kpi-label">Seats</div>
                <div style={{ marginTop: 4, fontWeight: 700, color: 'var(--gold-bright)' }}>
                  {booking.seats.map((s) => s.seatId).join(', ')}
                </div>
              </div>
              <div>
                <div className="kpi-label">Total Paid</div>
                <div style={{ marginTop: 4, fontWeight: 700 }}>{formatCurrency(booking.pricing?.totalAmount)}</div>
              </div>
            </div>

            {booking.payment?.isDemo && (
              <p style={{ marginTop: 16, fontSize: '0.76rem', color: 'var(--gold)' }}>
                Completed via DEV DEMO_PAYMENT_MODE (server HMAC-SHA256 verified).
              </p>
            )}
          </div>

          <div className="ticket-pass-qr">
            {booking.qrCodeDataUrl ? (
              <div className="ticket-qr-frame">
                <img
                  src={booking.qrCodeDataUrl}
                  alt={`QR code for ${booking.bookingCode}`}
                  style={{ width: 170, height: 170, display: 'block' }}
                />
              </div>
            ) : (
              <Ticket size={64} color="#FFB347" />
            )}
            <div className="font-display" style={{ fontSize: '0.92rem', letterSpacing: '0.12em', color: 'var(--gold-bright)' }}>
              {booking.bookingCode}
            </div>
            <span className="badge badge--green">{booking.status}</span>
          </div>
        </article>

        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 14, marginTop: 28 }}>
          <Link to={`/bookings/${booking._id}/snacks`} className="btn-primary">
            <UtensilsCrossed size={16} />
            Add Snacks &amp; Drinks
          </Link>
          <button type="button" className="btn-ghost" onClick={handleDownload} disabled={downloading}>
            <Download size={16} />
            {downloading ? 'Generating PDF...' : 'Download PDF Ticket'}
          </button>
          <Link to="/bookings" className="btn-ghost">
            <Ticket size={15} /> Skip &amp; View My Bookings
          </Link>
          <Link to="/movies" className="btn-ghost">
            <Film size={15} /> Browse More Movies
          </Link>
        </div>
      </div>
    </main>
  );
}
