import React from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { Navbar } from './components/layout/Navbar';
import { AdminRoute, ProtectedRoute } from './components/layout/ProtectedRoute';
import { Home } from './pages/Home';
import { Login } from './pages/Login';
import { Register } from './pages/Register';
import { Movies } from './pages/Movies';
import { MovieDetails } from './pages/MovieDetails';
import { ShowSelect } from './pages/ShowSelect';
import { SeatSelect } from './pages/SeatSelect';
import { Checkout } from './pages/Checkout';
import { Confirmation } from './pages/Confirmation';
import { SnacksOrder } from './pages/SnacksOrder';
import { BookingHistory } from './pages/BookingHistory';
import { AdminDashboard } from './pages/AdminDashboard';
import { PlaceholderPage } from './pages/PlaceholderPage';

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
          <Navbar />
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/movies" element={<Movies />} />
            <Route path="/movies/:id" element={<MovieDetails />} />
            <Route path="/movies/:id/shows" element={<ShowSelect />} />
            <Route path="/shows/:showId/seats" element={<SeatSelect />} />

            <Route
              path="/checkout/:bookingId"
              element={
                <ProtectedRoute>
                  <Checkout />
                </ProtectedRoute>
              }
            />
            <Route
              path="/bookings/:bookingId/confirmation"
              element={
                <ProtectedRoute>
                  <Confirmation />
                </ProtectedRoute>
              }
            />
            <Route
              path="/bookings/:bookingId/snacks"
              element={
                <ProtectedRoute>
                  <SnacksOrder />
                </ProtectedRoute>
              }
            />
            <Route
              path="/bookings"
              element={
                <ProtectedRoute>
                  <BookingHistory />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin"
              element={
                <AdminRoute>
                  <AdminDashboard />
                </AdminRoute>
              }
            />
            <Route
              path="*"
              element={
                <PlaceholderPage
                  title="Page Not Found"
                  stageNote="The scene you're looking for isn't on our reel."
                />
              }
            />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  );
}
