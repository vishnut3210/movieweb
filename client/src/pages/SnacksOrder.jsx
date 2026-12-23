import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, CreditCard, Minus, Plus, ShoppingBag, Ticket, UtensilsCrossed } from 'lucide-react';
import { bookingApi, snackApi, extractErrorMessage } from '../services/api';
import { getSnackArtUrl } from '../utils/snackArt';
import { useToast } from '../context/ToastContext';
import { formatCurrency, loadRazorpayScript } from '../utils/format';

const CATEGORIES = [
  { id: 'all', label: 'All Menu' },
  { id: 'popcorn', label: 'Popcorn' },
  { id: 'snacks', label: 'Snacks' },
  { id: 'drinks', label: 'Soft Drinks' },
  { id: 'combos', label: 'Combos' },
];

export function SnacksOrder() {
  const { bookingId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [booking, setBooking] = useState(null);
  const [menu, setMenu] = useState([]);
  const [category, setCategory] = useState('all');
  const [selectedSizes, setSelectedSizes] = useState({});
  const [cart, setCart] = useState({}); // key: `${snackId}::${size}` -> { snackId, name, size, price, qty, stock }
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState(null);

  useEffect(() => {
    Promise.all([bookingApi.get(bookingId), snackApi.menu()])
      .then(([bRes, mRes]) => {
        setBooking(bRes.data.booking);
        const items = mRes.data.items || [];
        setMenu(items);
        const initSizes = {};
        items.forEach((it) => {
          initSizes[it._id] = it.variants?.[0]?.size || 'Regular';
        });
        setSelectedSizes(initSizes);
      })
      .catch((err) => toast.error(extractErrorMessage(err, 'Could not load snack menu.')))
      .finally(() => setLoading(false));
  }, [bookingId, toast]);

  const filteredMenu = useMemo(() => {
    if (category === 'all') return menu;
    return menu.filter((m) => m.category === category);
  }, [menu, category]);

  const cartItems = useMemo(() => Object.values(cart).filter((c) => c.qty > 0), [cart]);
  const subtotal = useMemo(() => cartItems.reduce((s, c) => s + c.price * c.qty, 0), [cartItems]);
  const gstAmount = useMemo(() => Math.round(subtotal * 0.05 * 100) / 100, [subtotal]);
  const totalAmount = useMemo(() => Math.round((subtotal + gstAmount) * 100) / 100, [subtotal, gstAmount]);

  const adjustQty = (snack, variant, delta) => {
    const key = `${snack._id}::${variant.size}`;
    setCart((prev) => {
      const existing = prev[key] || {
        snackId: snack._id,
        name: snack.name,
        size: variant.size,
        price: variant.price,
        stock: variant.stock,
        qty: 0,
      };
      const nextQty = Math.max(0, Math.min(variant.stock, Math.min(15, existing.qty + delta)));
      if (nextQty === 0) {
        const clone = { ...prev };
        delete clone[key];
        return clone;
      }
      return { ...prev, [key]: { ...existing, qty: nextQty } };
    });
  };

  const handleCheckoutSnacks = async () => {
    if (cartItems.length === 0) {
      toast.info('Add at least one snack or drink first.');
      return;
    }
    setPaying(true);
    try {
      const { data } = await snackApi.createOrder({
        bookingId,
        items: cartItems.map((c) => ({ snackId: c.snackId, size: c.size, quantity: c.qty })),
      });
      const orderId = data.snackOrder._id;

      if (data.razorpay.isDemo) {
        const { data: demoPay } = await snackApi.demoPay(orderId);
        const { data: verified } = await snackApi.verifyOrder({
          snackOrderId: orderId,
          ...demoPay,
        });
        setConfirmedOrder(verified.snackOrder);
        setCart({});
        toast.success('Snacks confirmed! Pickup QR ready.');
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded) {
        toast.error('Could not load Razorpay checkout SDK.');
        setPaying(false);
        return;
      }

      const rzp = new window.Razorpay({
        key: data.razorpay.keyId,
        amount: data.razorpay.amount,
        currency: data.razorpay.currency,
        name: 'IMovies Snacks',
        description: `Snacks for ticket ${booking?.bookingCode || ''}`,
        order_id: data.razorpay.orderId,
        theme: { color: '#FFB347' },
        handler: async (resp) => {
          try {
            const { data: verified } = await snackApi.verifyOrder({
              snackOrderId: orderId,
              razorpay_order_id: resp.razorpay_order_id,
              razorpay_payment_id: resp.razorpay_payment_id,
              razorpay_signature: resp.razorpay_signature,
            });
            setConfirmedOrder(verified.snackOrder);
            setCart({});
            toast.success('Snacks confirmed! Pickup QR ready.');
          } catch (err) {
            toast.error(extractErrorMessage(err, 'Snack payment verification failed.'));
          } finally {
            setPaying(false);
          }
        },
        modal: { ondismiss: () => setPaying(false) },
      });
      rzp.open();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not place snack order.'));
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

  if (confirmedOrder) {
    return (
      <main className="page-shell">
        <div className="page-shell-inner" style={{ maxWidth: 640, textAlign: 'center' }}>
          <div style={{ display: 'inline-flex', color: '#4ADE80', marginBottom: 10 }}>
            <CheckCircle2 size={46} />
          </div>
          <h1 className="page-title" style={{ fontSize: 'clamp(1.5rem, 3.2vw, 2.2rem)' }}>
            SNACKS READY FOR PICKUP
          </h1>
          <p style={{ color: 'var(--text-secondary)', marginTop: 8, marginBottom: 22 }}>
            Show this pickup QR code at the IMovies Concessions counter.
          </p>

          <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
            <div className="ticket-qr-frame">
              <img src={confirmedOrder.qrCodeDataUrl} alt={confirmedOrder.orderCode} style={{ width: 190, height: 190, display: 'block' }} />
            </div>
            <div className="font-display" style={{ color: 'var(--gold-bright)', letterSpacing: '0.14em' }}>
              {confirmedOrder.orderCode}
            </div>
            <div style={{ width: '100%', textAlign: 'left', borderTop: '1px solid rgba(255,179,71,0.16)', paddingTop: 12 }}>
              {confirmedOrder.items.map((it, i) => (
                <div key={i} className="fare-line" style={{ marginBottom: 4 }}>
                  <span>{it.quantity}× {it.name} ({it.size})</span>
                  <span>{formatCurrency(it.lineTotal)}</span>
                </div>
              ))}
              <div className="fare-total" style={{ marginTop: 8 }}>
                <span>TOTAL PAID</span>
                <span>{formatCurrency(confirmedOrder.pricing.totalAmount)}</span>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 8 }}>
              <Link to={`/bookings/${bookingId}/confirmation`} className="btn-ghost btn-sm">
                <Ticket size={14} /> View Movie Ticket
              </Link>
              <Link to="/bookings" className="btn-primary btn-sm">
                My Bookings
              </Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="page-shell">
      <div className="page-shell-inner">
        <div className="page-header">
          <div>
            <span className="story-eyebrow" style={{ marginBottom: 10 }}>
              <UtensilsCrossed size={13} />
              Food &amp; Drinks • Ticket {booking?.bookingCode}
            </span>
            <h1 className="page-title">ADD SNACKS</h1>
            <p className="page-subtitle">
              Skip the queue—pre-order fresh popcorn, combos &amp; chilled drinks with a separate pickup QR code.
            </p>
          </div>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => navigate(`/bookings/${bookingId}/confirmation`)}
          >
            Skip for Now
          </button>
        </div>

        <div className="pill-row" style={{ marginBottom: 22 }}>
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`pill-btn ${category === c.id ? 'is-active' : ''}`}
              onClick={() => setCategory(c.id)}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="seat-layout-grid">
          <div className="movies-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(245px, 1fr))' }}>
            {filteredMenu.map((item) => {
              const activeSize = selectedSizes[item._id] || item.variants?.[0]?.size;
              const variant = item.variants?.find((v) => v.size === activeSize) || item.variants?.[0];
              const cartKey = `${item._id}::${variant?.size}`;
              const qty = cart[cartKey]?.qty || 0;
              const outOfStock = !variant || variant.stock <= 0;

              return (
                <article key={item._id} className="movie-card">
                  <div style={{ aspectRatio: '420/260', overflow: 'hidden', background: '#14050a' }}>
                    <img
                      src={item.imageUrl || getSnackArtUrl(item.artKey, item.name)}
                      alt={item.name}
                      style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                    />
                  </div>
                  <div className="movie-card-body">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <h2 className="movie-card-title" style={{ fontSize: '0.94rem' }}>{item.name}</h2>
                      <span className={`badge ${item.isVeg ? 'badge--green' : 'badge--red'}`} style={{ fontSize: '0.6rem' }}>
                        {item.isVeg ? 'VEG' : 'NON-VEG'}
                      </span>
                    </div>
                    <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                      {item.description}
                    </p>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                      {(item.variants || []).map((v) => (
                        <button
                          key={v.size}
                          type="button"
                          className={`pill-btn ${v.size === activeSize ? 'is-active' : ''}`}
                          style={{ padding: '4px 10px', fontSize: '0.64rem' }}
                          onClick={() => setSelectedSizes((p) => ({ ...p, [item._id]: v.size }))}
                        >
                          {v.size} • ₹{v.price}
                        </button>
                      ))}
                    </div>

                    <div style={{ marginTop: 'auto', paddingTop: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <strong style={{ color: 'var(--gold-bright)', fontSize: '1.02rem' }}>
                          {formatCurrency(variant?.price || 0)}
                        </strong>
                        <div style={{ fontSize: '0.7rem', color: outOfStock ? 'var(--red-bright)' : 'var(--text-muted)' }}>
                          {outOfStock ? 'Sold Out' : `${variant.stock} in stock`}
                        </div>
                      </div>

                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                        <button
                          type="button"
                          className="btn-ghost btn-sm"
                          style={{ padding: '6px 9px' }}
                          disabled={qty <= 0}
                          onClick={() => adjustQty(item, variant, -1)}
                          aria-label={`Remove one ${item.name}`}
                        >
                          <Minus size={14} />
                        </button>
                        <span className="font-display" style={{ minWidth: 18, textAlign: 'center', fontSize: '0.9rem' }}>
                          {qty}
                        </span>
                        <button
                          type="button"
                          className="btn-primary btn-sm"
                          style={{ padding: '6px 9px' }}
                          disabled={outOfStock || qty >= variant.stock}
                          onClick={() => adjustQty(item, variant, 1)}
                          aria-label={`Add one ${item.name}`}
                        >
                          <Plus size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          <aside className="seat-summary-card">
            <h2 className="font-display" style={{ fontSize: '1.02rem', letterSpacing: '0.08em' }}>
              <ShoppingBag size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              SNACK CART
            </h2>

            {cartItems.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: '0.86rem' }}>
                Add popcorn, snacks, drinks, or combos to build your order.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {cartItems.map((c) => (
                  <div key={`${c.snackId}-${c.size}`} className="fare-line" style={{ fontSize: '0.84rem' }}>
                    <span>{c.qty}× {c.name} ({c.size})</span>
                    <span>{formatCurrency(c.price * c.qty)}</span>
                  </div>
                ))}
              </div>
            )}

            <div style={{ borderTop: '1px solid rgba(255,179,71,0.16)', paddingTop: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div className="fare-line">
                <span>Subtotal</span>
                <span>{formatCurrency(subtotal)}</span>
              </div>
              <div className="fare-line">
                <span>GST (5%)</span>
                <span>{formatCurrency(gstAmount)}</span>
              </div>
              <div className="fare-total">
                <span>TOTAL</span>
                <span>{formatCurrency(totalAmount)}</span>
              </div>
            </div>

            <button
              type="button"
              className="btn-primary"
              disabled={cartItems.length === 0 || paying}
              onClick={handleCheckoutSnacks}
              style={{ width: '100%' }}
            >
              <CreditCard size={15} />
              {paying ? 'Verifying Payment...' : `Pay ${formatCurrency(totalAmount)}`}
            </button>

            <button
              type="button"
              className="btn-ghost btn-sm"
              onClick={() => navigate(`/bookings/${bookingId}/confirmation`)}
              style={{ width: '100%' }}
            >
              Skip Snacks
            </button>
          </aside>
        </div>
      </div>
    </main>
  );
}
