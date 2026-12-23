import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, QrCode, Ticket, UtensilsCrossed, X, XCircle } from 'lucide-react';
import { bookingApi, snackApi, extractErrorMessage } from '../services/api';
import { MoviePoster } from '../components/ui/MoviePoster';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatFullDateTime } from '../utils/format';

export function BookingHistory() {
  const toast = useToast();
  const [bookings, setBookings] = useState([]);
  const [snackOrders, setSnackOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [qrModal, setQrModal] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const loadBookings = useCallback(async () => {
    try {
      const [{ data }, snkRes] = await Promise.all([
        bookingApi.my(),
        snackApi.myOrders().catch(() => ({ data: { orders: [] } })),
      ]);
      setBookings(data.bookings || []);
      setSnackOrders(snkRes.data?.orders || []);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not fetch bookings.'));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const confirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await bookingApi.cancel(cancelTarget._id, 'Cancelled from booking history');
      toast.success('Booking cancelled and seats released.');
      setCancelTarget(null);
      await loadBookings();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not cancel booking.'));
    } finally {
      setCancelling(false);
    }
  };

  return (
    <main className="page-shell">
      <div className="page-shell-inner">
        <div className="page-header">
          <div>
            <span className="story-eyebrow" style={{ marginBottom: 10 }}>
              <Ticket size={13} />
              Account History
            </span>
            <h1 className="page-title">MY BOOKINGS</h1>
            <p className="page-subtitle">
              Download PDF passes, display QR codes at the gate, or cancel eligible bookings before the cutoff.
            </p>
          </div>
          <Link to="/movies" className="btn-primary">Book New Ticket</Link>
        </div>

        {loading ? (
          <div className="loader-center"><div className="spinner" /></div>
        ) : bookings.length === 0 ? (
          <div className="glass-panel" style={{ textAlign: 'center', padding: 56 }}>
            <h2 className="font-display" style={{ marginBottom: 12 }}>NO BOOKINGS YET</h2>
            <p style={{ color: 'var(--text-secondary)', marginBottom: 22 }}>
              Your confirmed tickets and QR passes will appear right here.
            </p>
            <Link to="/movies" className="btn-primary">Browse Now Showing</Link>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {bookings.map((b) => (
              <article key={b._id} className="booking-card">
                <div className="booking-card-poster">
                  <MoviePoster movie={b.movieId} style={{ width: '100%', height: '100%' }} />
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div className="pill-row">
                    <span
                      className={`badge ${
                        b.status === 'confirmed'
                          ? 'badge--green'
                          : b.status === 'cancelled'
                          ? 'badge--red'
                          : ''
                      }`}
                    >
                      {b.status}
                    </span>
                    <span className="badge badge--muted">{b.bookingCode}</span>
                    {b.checkedIn?.isCheckedIn && <span className="badge">Checked In</span>}
                  </div>

                  <h2 className="font-display" style={{ fontSize: '1.15rem', letterSpacing: '0.04em' }}>
                    {b.movieId?.title || 'Movie'}
                  </h2>
                  <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                    {b.theatreId?.name}, {b.theatreId?.city} • {b.showId?.screenName}
                  </p>
                  <p style={{ fontSize: '0.86rem', color: 'var(--gold-bright)' }}>
                    {b.showId?.startTime ? formatFullDateTime(b.showId.startTime) : ''} • Seats:{' '}
                    {b.seats.map((s) => s.seatId).join(', ')}
                  </p>
                  <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                    Total: {formatCurrency(b.pricing?.totalAmount)}
                    {b.status === 'cancelled' && b.cancellation?.refundAmount > 0
                      ? ` • Refund: ${formatCurrency(b.cancellation.refundAmount)} (${b.cancellation.refundStatus})`
                      : ''}
                  </p>
                </div>

                <div className="booking-card-actions" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {b.status === 'pending' && (
                    <Link to={`/checkout/${b._id}`} className="btn-primary btn-sm">
                      Resume Payment
                    </Link>
                  )}
                  {b.status === 'confirmed' && (
                    <>
                      <button type="button" className="btn-ghost btn-sm" onClick={() => setQrModal(b)}>
                        <QrCode size={14} /> View QR
                      </button>
                      <button
                        type="button"
                        className="btn-ghost btn-sm"
                        onClick={() => bookingApi.downloadPdf(b._id, b.bookingCode).catch((e) => toast.error(extractErrorMessage(e)))}
                      >
                        <Download size={14} /> PDF Ticket
                      </button>
                      <Link to={`/bookings/${b._id}/snacks`} className="btn-ghost btn-sm">
                        <UtensilsCrossed size={14} /> Add Snacks
                      </Link>
                      {b.canCancel && (
                        <button type="button" className="btn-danger btn-sm" onClick={() => setCancelTarget(b)}>
                          <XCircle size={14} /> Cancel
                        </button>
                      )}
                    </>
                  )}
                </div>

                {snackOrders
                  .filter((o) => String(o.bookingId?._id || o.bookingId) === String(b._id))
                  .map((order) => (
                    <div
                      key={order._id}
                      style={{
                        gridColumn: '1 / -1',
                        marginTop: 10,
                        padding: '12px 14px',
                        borderRadius: 'var(--radius-sm)',
                        border: '1px solid rgba(255,179,71,0.22)',
                        background: 'rgba(110,0,24,0.16)',
                        display: 'flex',
                        flexWrap: 'wrap',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 10,
                      }}
                    >
                      <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                        <strong style={{ color: 'var(--gold-bright)' }}>
                          <UtensilsCrossed size={13} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                          Snacks ({order.orderCode}):
                        </strong>{' '}
                        {order.items.map((i) => `${i.quantity}× ${i.name} (${i.size})`).join(', ')} •{' '}
                        {formatCurrency(order.pricing?.totalAmount)}
                      </div>
                      <button
                        type="button"
                        className="btn-ghost btn-sm"
                        onClick={() =>
                          setQrModal({
                            title: 'SNACK PICKUP QR',
                            bookingCode: order.orderCode,
                            qrCodeDataUrl: order.qrCodeDataUrl,
                            movieId: { title: order.items.map((i) => `${i.quantity}× ${i.name}`).join(', ') },
                            seats: [{ seatId: 'Concessions Counter' }],
                          })
                        }
                      >
                        <QrCode size={13} /> Pickup QR
                      </button>
                    </div>
                  ))}
              </article>
            ))}
          </div>
        )}

        {/* QR Pass Modal */}
        {qrModal && (
          <div className="modal-backdrop" onClick={() => setQrModal(null)}>
            <div className="modal-panel" style={{ maxWidth: 380, textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <span className="font-display" style={{ color: 'var(--gold)', letterSpacing: '0.1em' }}>ENTRY PASS</span>
                <button type="button" className="toast-close" onClick={() => setQrModal(null)} aria-label="Close">
                  <X size={18} />
                </button>
              </div>
              <div className="ticket-qr-frame" style={{ display: 'inline-block', marginBottom: 14 }}>
                <img src={qrModal.qrCodeDataUrl} alt={qrModal.bookingCode} style={{ width: 210, height: 210, display: 'block' }} />
              </div>
              <h3 className="font-display" style={{ fontSize: '1.1rem' }}>{qrModal.movieId?.title}</h3>
              <p style={{ color: 'var(--gold-bright)', marginTop: 6 }}>{qrModal.bookingCode}</p>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.86rem', marginTop: 6 }}>
                Seats: {qrModal.seats.map((s) => s.seatId).join(', ')}
              </p>
            </div>
          </div>
        )}

        {/* Cancel Confirmation Modal */}
        {cancelTarget && (
          <div className="modal-backdrop" onClick={() => !cancelling && setCancelTarget(null)}>
            <div className="modal-panel" style={{ maxWidth: 440 }} onClick={(e) => e.stopPropagation()}>
              <h2 className="font-display" style={{ marginBottom: 10 }}>CANCEL BOOKING?</h2>
              <p style={{ color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: 18 }}>
                Cancel <strong>{cancelTarget.bookingCode}</strong> for{' '}
                <strong>{cancelTarget.movieId?.title}</strong>? Seats{' '}
                {cancelTarget.seats.map((s) => s.seatId).join(', ')} will be released immediately.
                Refundable seat amount: <strong>{formatCurrency(cancelTarget.pricing?.seatSubtotal)}</strong>.
              </p>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
                <button type="button" className="btn-ghost btn-sm" onClick={() => setCancelTarget(null)} disabled={cancelling}>
                  Keep Ticket
                </button>
                <button type="button" className="btn-danger" onClick={confirmCancel} disabled={cancelling}>
                  {cancelling ? 'Cancelling...' : 'Confirm Cancel'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
