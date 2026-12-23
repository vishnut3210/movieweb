import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Film, LogOut, Menu, Shield, Ticket, User, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isAuthenticated, isAdmin, logout } = useAuth();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <>
      <header className={`navbar ${scrolled ? 'navbar--scrolled' : ''}`}>
        <Link to="/" className="brand" aria-label="IMovies Home">
          <span className="brand-mark">
            <Film size={18} />
          </span>
          <span>
            I<span className="brand-accent">MOVIES</span>
          </span>
        </Link>

        <nav className="nav-links" aria-label="Primary">
          <NavLink to="/" end className="nav-link">
            Experience
          </NavLink>
          <NavLink to="/movies?language=Telugu" className="nav-link nav-link--highlight">
            Telugu Movies
          </NavLink>
          <NavLink to="/movies" className="nav-link">
            All Movies
          </NavLink>
          {isAuthenticated && (
            <NavLink to="/bookings" className="nav-link">
              My Bookings
            </NavLink>
          )}
          {isAdmin && (
            <NavLink to="/admin" className="nav-link">
              Admin
            </NavLink>
          )}
        </nav>

        <div className="nav-actions">
          {isAuthenticated ? (
            <>
              <span className="nav-user-pill">
                {isAdmin ? <Shield size={13} /> : <User size={13} />}
                {user?.name?.split(' ')[0]}
              </span>
              <button type="button" className="btn-ghost btn-sm" onClick={handleLogout}>
                <LogOut size={13} /> Sign Out
              </button>
            </>
          ) : (
            <Link to="/login" className="btn-ghost btn-sm">
              <User size={13} /> Sign In
            </Link>
          )}
          <Link to="/movies" className="btn-primary btn-sm">
            <Ticket size={13} /> Book Now
          </Link>
        </div>

        <button
          type="button"
          className="nav-mobile-toggle"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
        >
          {menuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </header>

      {menuOpen && (
        <div className="nav-drawer">
          <NavLink to="/" end className="nav-link">
            Experience
          </NavLink>
          <NavLink to="/movies?language=Telugu" className="nav-link nav-link--highlight">
            Telugu Movies
          </NavLink>
          <NavLink to="/movies" className="nav-link">
            All Movies
          </NavLink>
          {isAuthenticated && (
            <NavLink to="/bookings" className="nav-link">
              My Bookings
            </NavLink>
          )}
          {isAdmin && (
            <NavLink to="/admin" className="nav-link">
              Admin
            </NavLink>
          )}
          <div style={{ display: 'flex', gap: 10, paddingTop: 6 }}>
            {isAuthenticated ? (
              <button type="button" className="btn-ghost" style={{ flex: 1 }} onClick={handleLogout}>
                <LogOut size={14} /> Sign Out
              </button>
            ) : (
              <Link to="/login" className="btn-ghost" style={{ flex: 1 }}>
                Sign In
              </Link>
            )}
            <Link to="/movies" className="btn-primary" style={{ flex: 1, padding: '10px 16px', fontSize: '0.74rem' }}>
              Book Now
            </Link>
          </div>
        </div>
      )}
    </>
  );
}
