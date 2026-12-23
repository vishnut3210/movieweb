import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Clock, CreditCard, ShieldCheck, Ticket, XCircle } from 'lucide-react';
import { bookingApi, paymentApi, showApi, extractErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatFullDateTime, loadRazorpayScript } from '../utils/format';

function formatCountdown(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = String(Math.floor(totalSec / 60)).padStart(2, '0');
  const s = String(totalSec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export function Checkout() {
  const { bookingId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);
  const [remainingMs, setRemainingMs] = useState(0);

  useEffect(() => {
    let active = true;
    bookingApi
      .get(bookingId)
      .then(({ data }) => {
        if (!active) return;
        const b = data.booking;
        if (b.status === 'confirmed') {
          navigate(`/bookings/${b._id}/confirmation`, { replace: true });
          return;
        }
        setBooking(b);
        setRemainingMs(Math.max(0, new Date(b.holdExpiresAt).getTime() - Date.now()));
      })
      .catch((err) => {
        toast.error(extractErrorMessage(err, 'Could not load booking summary.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [bookingId, navigate, toast]);

  useEffect(() => {
    if (!booking?.holdExpiresAt) return undefined;
    const timer = setInterval(() => {
      const left = Math.max(0, new Date(booking.holdExpiresAt).getTime() - Date.now());
      setRemainingMs(left);
    }, 1000);
    return () => clearInterval(timer);
  }, [booking?.holdExpiresAt]);

  const handleReleaseAndBack = async () => {
    if (!booking) return;
    try {
      await showApi.release(booking.showId._id, {
        seatIds: booking.seats.map((s) => s.seatId),
        holdToken: booking.holdToken,
      });
      toast.info('Seat hold released.');
    } catch {
      // Navigate back anyway
    }
    navigate(`/shows/${booking.showId._id}/seats`);
  };

  const handlePay = async () => {
    if (!booking || remainingMs <= 0) {
      toast.error('Your seat hold expired. Please select seats again.');
      return;
    }

    setPaying(true);
    try {
      const { data: order } = await paymentApi.createOrder(booking._id);

      if (order.isDemo) {
        // Explicit dev-only test payment mode — STILL verified on server via HMAC-SHA256!
        const { data: demoPayload } = await paymentApi.demoPay(booking._id);
        await paymentApi.verify({
          bookingId: booking._id,
          ...demoPayload,
        });
        toast.success('Payment verified! Ticket issued.');
        navigate(`/bookings/${booking._id}/confirmation`, { replace: true });
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded) {
        toast.error('Could not load Razorpay checkout SDK. Check your connection.');
        setPaying(false);
        return;
      }

      const rzp = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: 'IMovies',
        description: `${booking.movieId?.title} — ${booking.seats.map((s) => s.seatId).join(', ')}`,
        order_id: order.orderId,
        prefill: order.prefill,
        theme: { color: '#FF2A1A' },
        handler: async (response) => {
          try {
            await paymentApi.verify({
              bookingId: booking._id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            toast.success('Payment verified! Ticket confirmed.');
            navigate(`/bookings/${booking._id}/confirmation`, { replace: true });
          } catch (err) {
            toast.error(extractErrorMessage(err, 'Payment verification failed.'));
            setPaying(false);
          }
        },
        modal: {
          ondismiss: () => setPaying(false),
        },
      });
      rzp.open();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not start payment.'));
      setPaying(false);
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
          <h1 className="font-display" style={{ marginBottom: 14 }}>BOOKING NOT FOUND</h1>
          <Link to="/movies" className="btn-primary">Browse Movies</Link>
        </div>
      </main>
    );
  }

  const expired = remainingMs <= 0;

  return (
    <main className="page-shell">
      <div className="page-shell-inner" style={{ maxWidth: 820 }}>
        <div className="page-header" style={{ marginBottom: 20 }}>
          <div>
            <span className="story-eyebrow" style={{ marginBottom: 10 }}>
              <ShieldCheck size={13} />
              Secure Server-Verified Checkout
            </span>
            <h1 className="page-title" style={{ fontSize: 'clamp(1.6rem, 3.2vw, 2.3rem)' }}>
              COMPLETE BOOKING
            </h1>
          </div>

          <div className="hold-timer-banner" style={{ borderColor: expired ? '#FF2A1A' : 'var(--gold)' }}>
            <Clock size={15} />
            {expired ? 'HOLD EXPIRED' : `Seats held: ${formatCountdown(remainingMs)}`}
          </div>
        </div>

        <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 16 }}>
            <div>
              <h2 className="font-display" style={{ fontSize: '1.35rem', letterSpacing: '0.05em' }}>
                {booking.movieId?.title}
              </h2>
              <p style={{ color: 'var(--text-secondary)', marginTop: 6 }}>
                {booking.theatreId?.name}, {booking.theatreId?.city}
              </p>
              <p style={{ color: 'var(--gold-bright)', fontSize: '0.9rem', marginTop: 4 }}>
                {booking.showId?.screenName} • {formatFullDateTime(booking.showId?.startTime)}
              </p>
            </div>
            <div style={{ textAlign: 'right' }}>
              <span className="badge">
                <Ticket size={12} /> {booking.bookingCode}
              </span>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.86rem', marginTop: 8 }}>
                {booking.seats.map((s) => `${s.seatId} (${s.category})`).join(', ')}
              </p>
            </div>
          </div>

          <div style={{ borderTop: '1px solid rgba(255,179,71,0.16)', paddingTop: 18, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="fare-line">
              <span>Seats Subtotal ({booking.seats.length} tickets)</span>
              <span>{formatCurrency(booking.pricing?.seatSubtotal)}</span>
            </div>
            <div className="fare-line">
              <span>Convenience Fee</span>
              <span>{formatCurrency(booking.pricing?.convenienceFee)}</span>
            </div>
            <div className="fare-line">
              <span>GST</span>
              <span>{formatCurrency(booking.pricing?.gstAmount)}</span>
            </div>
            <div className="fare-total">
              <span>PAYABLE AMOUNT</span>
              <span>{formatCurrency(booking.pricing?.totalAmount)}</span>
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, justifyContent: 'space-between', alignItems: 'center' }}>
            <button type="button" className="btn-ghost" onClick={handleReleaseAndBack} disabled={paying}>
              <XCircle size={15} /> Change Seats
            </button>

            <button
              type="button"
              className="btn-primary"
              disabled={expired || paying}
              onClick={handlePay}
              style={{ minWidth: 230 }}
            >
              <CreditCard size={16} />
              {paying ? 'Verifying Payment...' : `Pay ${formatCurrency(booking.pricing?.totalAmount)}`}
            </button>
          </div>

          <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textAlign: 'center' }}>
            Razorpay test checkout runs server-side HMAC-SHA256 signature verification before releasing your QR &amp; PDF ticket.
          </p>
        </div>
      </div>
    </main>
  );
}
