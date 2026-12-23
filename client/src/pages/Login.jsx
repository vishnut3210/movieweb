import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LogIn, Shield, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { extractErrorMessage } from '../services/api';

export function Login() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from || '/movies';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const user = await login(email, password);
      toast.success(`Welcome back, ${user.name}!`);
      if (user.role === 'admin' && !location.state?.from) {
        navigate('/admin', { replace: true });
      } else {
        navigate(from, { replace: true });
      }
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Unable to sign in.'));
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (role) => {
    if (role === 'admin') {
      setEmail('admin@imovies.dev');
      setPassword('Admin@1234');
    } else {
      setEmail('user@imovies.dev');
      setPassword('User@1234');
    }
  };

  return (
    <main className="page-shell">
      <div className="auth-wrap">
        <div className="auth-card">
          <span className="story-eyebrow" style={{ marginBottom: 14 }}>
            <span className="story-eyebrow-dot" />
            IMovies Account
          </span>
          <h1 className="font-display" style={{ fontSize: '1.85rem', letterSpacing: '0.08em' }}>
            SIGN IN
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginTop: 6, marginBottom: 22 }}>
            Lock seats, access QR tickets, and manage your bookings.
          </p>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="field">
              <label htmlFor="login-email">Email</label>
              <input
                id="login-email"
                type="email"
                className="input"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
              />
            </div>

            <div className="field">
              <label htmlFor="login-password">Password</label>
              <input
                id="login-password"
                type="password"
                className="input"
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
              />
            </div>

            <button type="submit" className="btn-primary" disabled={submitting} style={{ width: '100%', marginTop: 6 }}>
              <LogIn size={16} />
              {submitting ? 'Signing In...' : 'Sign In'}
            </button>
          </form>

          <p style={{ marginTop: 18, fontSize: '0.88rem', color: 'var(--text-secondary)', textAlign: 'center' }}>
            New to IMovies?{' '}
            <Link to="/register" state={{ from }} style={{ color: 'var(--gold-bright)', fontWeight: 600 }}>
              Create an account
            </Link>
          </p>

          {import.meta.env.DEV && (
            <div className="demo-creds-box">
              <strong style={{ color: 'var(--gold-bright)' }}>Dev Seed Accounts:</strong>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" className="btn-ghost btn-sm" onClick={() => fillDemo('user')}>
                  <User size={12} /> Fill User
                </button>
                <button type="button" className="btn-ghost btn-sm" onClick={() => fillDemo('admin')}>
                  <Shield size={12} /> Fill Admin
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
