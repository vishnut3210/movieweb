import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <main className="page-shell">
        <div className="loader-center">
          <div className="spinner" />
          <span className="font-display" style={{ fontSize: '0.78rem', letterSpacing: '0.16em' }}>
            LOADING SESSION...
          </span>
        </div>
      </main>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname + location.search }} replace />;
  }

  return children;
}

export function AdminRoute({ children }) {
  const { isAuthenticated, isAdmin, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <main className="page-shell">
        <div className="loader-center">
          <div className="spinner" />
          <span className="font-display" style={{ fontSize: '0.78rem', letterSpacing: '0.16em' }}>
            VERIFYING ACCESS...
          </span>
        </div>
      </main>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (!isAdmin) {
    return (
      <main className="page-shell">
        <div className="glass-panel" style={{ maxWidth: 520, margin: '80px auto', textAlign: 'center' }}>
          <h1 className="font-display" style={{ color: 'var(--red-bright)', marginBottom: 12 }}>
            ACCESS DENIED
          </h1>
          <p style={{ color: 'var(--text-secondary)', lineHeight: 1.6 }}>
            This console requires an administrator account. Server APIs strictly enforce admin permissions.
          </p>
        </div>
      </main>
    );
  }

  return children;
}
