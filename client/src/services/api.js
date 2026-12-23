import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || '/api';
const TOKEN_KEY = 'imovies_token';

export const api = axios.create({
  baseURL: API_BASE,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export function setStoredToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function extractErrorMessage(err, fallback = 'Something went wrong. Please try again.') {
  return (
    err?.response?.data?.message ||
    err?.message ||
    fallback
  );
}

export const authApi = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  logout: () => api.post('/auth/logout'),
  me: () => api.get('/auth/me'),
};

export const movieApi = {
  list: (params) => api.get('/movies', { params }),
  get: (id) => api.get(`/movies/${id}`),
  credits: (id) => api.get(`/movies/${id}/credits`),
  filters: () => api.get('/movies/filters/meta'),
};

export const theatreApi = {
  cities: () => api.get('/theatres/cities'),
  list: (city) => api.get('/theatres', { params: { city } }),
  nearby: (lat, lng, maxDistanceKm = 150) =>
    api.get('/theatres/nearby', { params: { lat, lng, maxDistanceKm } }),
};

export const snackApi = {
  menu: (category) => api.get('/snacks/menu', { params: category ? { category } : {} }),
  createOrder: (payload) => api.post('/snacks/orders', payload),
  demoPay: (snackOrderId) => api.post('/snacks/orders/demo-pay', { snackOrderId }),
  verifyOrder: (payload) => api.post('/snacks/orders/verify', payload),
  myOrders: () => api.get('/snacks/orders/my'),
};

export const reviewApi = {
  list: (movieId) => api.get(`/movies/${movieId}/reviews`),
  create: (movieId, data) => api.post(`/movies/${movieId}/reviews`, data),
  update: (reviewId, data) => api.put(`/reviews/${reviewId}`, data),
  remove: (reviewId) => api.delete(`/reviews/${reviewId}`),
};

export const showApi = {
  list: (params) => api.get('/shows', { params }),
  get: (id) => api.get(`/shows/${id}`),
  seats: (id) => api.get(`/shows/${id}/seats`),
  hold: (id, seatIds) => api.post(`/shows/${id}/hold`, { seatIds }),
  release: (id, payload) => api.post(`/shows/${id}/release`, payload),
};

export const bookingApi = {
  my: () => api.get('/bookings/my'),
  get: (id) => api.get(`/bookings/${id}`),
  cancel: (id, reason) => api.post(`/bookings/${id}/cancel`, { reason }),
  downloadPdf: async (id, bookingCode) => {
    const res = await api.get(`/bookings/${id}/ticket.pdf`, { responseType: 'blob' });
    const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `IMovies-${bookingCode || id}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  },
};

export const paymentApi = {
  createOrder: (bookingId) => api.post('/payments/create-order', { bookingId }),
  demoPay: (bookingId) => api.post('/payments/demo-pay', { bookingId }),
  verify: (payload) => api.post('/payments/verify', payload),
};

export const adminApi = {
  overview: () => api.get('/admin/overview'),
  movies: () => api.get('/admin/movies'),
  createMovie: (data) => api.post('/admin/movies', data),
  updateMovie: (id, data) => api.put(`/admin/movies/${id}`, data),
  deleteMovie: (id) => api.delete(`/admin/movies/${id}`),
  uploadPoster: (file) => {
    const fd = new FormData();
    fd.append('poster', file);
    return api.post('/admin/movies/upload-poster', fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  theatres: () => api.get('/admin/theatres'),
  createTheatre: (data) => api.post('/admin/theatres', data),
  updateTheatre: (id, data) => api.put(`/admin/theatres/${id}`, data),
  deleteTheatre: (id) => api.delete(`/admin/theatres/${id}`),
  shows: (params) => api.get('/admin/shows', { params }),
  createShow: (data) => api.post('/admin/shows', data),
  updateShow: (id, data) => api.put(`/admin/shows/${id}`, data),
  deleteShow: (id) => api.delete(`/admin/shows/${id}`),
  bookings: (params) => api.get('/admin/bookings', { params }),
  verifyTicket: (code) => api.post('/admin/tickets/verify', { code }),
  checkInTicket: (code) => api.post('/admin/tickets/check-in', { code }),
  snacks: () => api.get('/admin/snacks'),
  createSnack: (data) => api.post('/admin/snacks', data),
  updateSnack: (id, data) => api.put(`/admin/snacks/${id}`, data),
  deleteSnack: (id) => api.delete(`/admin/snacks/${id}`),
  reviews: () => api.get('/admin/reviews'),
  deleteReview: (id) => api.delete(`/admin/reviews/${id}`),
};
