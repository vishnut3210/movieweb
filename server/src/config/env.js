const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const nodeEnv = process.env.NODE_ENV || 'development';
const isProd = nodeEnv === 'production';

const jwtSecret = process.env.JWT_SECRET || (isProd ? '' : 'imovies_dev_jwt_secret_change_in_production_2026');
if (!jwtSecret) {
  throw new Error('JWT_SECRET must be set in production.');
}

const env = {
  nodeEnv,
  isProd,
  port: Number(process.env.PORT || 5000),
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/imovies',
  useMemoryDb: !isProd && String(process.env.USE_MEMORY_DB || 'false').toLowerCase() === 'true',
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  cookieSecure: String(process.env.COOKIE_SECURE || (isProd ? 'true' : 'false')).toLowerCase() === 'true',
  seatHoldMinutes: Math.max(2, Number(process.env.SEAT_HOLD_MINUTES || 8)),
  cancellationCutoffMinutes: Math.max(0, Number(process.env.CANCELLATION_CUTOFF_MINUTES || 120)),
  convenienceFeePerSeat: Math.max(0, Number(process.env.CONVENIENCE_FEE_PER_SEAT || 30)),
  gstRate: Math.max(0, Number(process.env.GST_RATE || 0.18)),
  maxSeatsPerBooking: Math.max(1, Math.min(12, Number(process.env.MAX_SEATS_PER_BOOKING || 8))),
  ticketSignSecret: process.env.TICKET_SIGN_SECRET || jwtSecret,
  razorpayKeyId: process.env.RAZORPAY_KEY_ID || '',
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || '',
  demoPaymentMode:
    !isProd && String(process.env.DEMO_PAYMENT_MODE || 'false').toLowerCase() === 'true',
  cloudinaryCloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
  cloudinaryApiKey: process.env.CLOUDINARY_API_KEY || '',
  cloudinaryApiSecret: process.env.CLOUDINARY_API_SECRET || '',
  smtpHost: process.env.SMTP_HOST || '',
  smtpPort: Number(process.env.SMTP_PORT || 587),
  smtpSecure: String(process.env.SMTP_SECURE || 'false').toLowerCase() === 'true',
  smtpUser: process.env.SMTP_USER || '',
  smtpPass: process.env.SMTP_PASS || '',
  smtpFrom: process.env.SMTP_FROM || 'IMovies <no-reply@imovies.local>',
  tmdbApiKey: process.env.TMDB_API_KEY || '',
  tmdbReadToken: process.env.TMDB_READ_TOKEN || '',
};

env.hasRazorpay = Boolean(env.razorpayKeyId && env.razorpayKeySecret);
env.hasCloudinary = Boolean(
  env.cloudinaryCloudName && env.cloudinaryApiKey && env.cloudinaryApiSecret
);
env.hasSmtp = Boolean(env.smtpHost && env.smtpUser && env.smtpPass);
env.hasTmdb = Boolean(env.tmdbApiKey || env.tmdbReadToken);

module.exports = env;
