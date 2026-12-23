const jwt = require('jsonwebtoken');
const User = require('../models/User');
const env = require('../config/env');
const { AppError } = require('../utils/errors');

function extractToken(req) {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  if (req.cookies && req.cookies.imovies_token) {
    return req.cookies.imovies_token;
  }
  return null;
}

function signToken(user) {
  return jwt.sign({ sub: String(user._id), role: user.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

function setAuthCookie(res, token) {
  res.cookie('imovies_token', token, {
    httpOnly: true,
    sameSite: env.isProd ? 'none' : 'lax',
    secure: env.cookieSecure,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

function clearAuthCookie(res) {
  res.clearCookie('imovies_token', {
    httpOnly: true,
    sameSite: env.isProd ? 'none' : 'lax',
    secure: env.cookieSecure,
    path: '/',
  });
}

async function protect(req, _res, next) {
  try {
    const token = extractToken(req);
    if (!token) {
      throw new AppError('Authentication required. Please sign in.', 401, 'UNAUTHORIZED');
    }
    const decoded = jwt.verify(token, env.jwtSecret);
    const user = await User.findById(decoded.sub);
    if (!user) {
      throw new AppError('Account no longer exists.', 401, 'UNAUTHORIZED');
    }
    req.user = user;
    next();
  } catch (err) {
    if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
      return next(new AppError('Invalid or expired session. Please sign in again.', 401, 'UNAUTHORIZED'));
    }
    next(err);
  }
}

async function optionalAuth(req, _res, next) {
  try {
    const token = extractToken(req);
    if (!token) return next();
    const decoded = jwt.verify(token, env.jwtSecret);
    const user = await User.findById(decoded.sub);
    if (user) req.user = user;
  } catch {
    // Ignore invalid optional token and continue anonymously
  }
  next();
}

function requireAdmin(req, _res, next) {
  if (!req.user) {
    return next(new AppError('Authentication required.', 401, 'UNAUTHORIZED'));
  }
  if (req.user.role !== 'admin') {
    return next(new AppError('Admin access required for this resource.', 403, 'FORBIDDEN'));
  }
  next();
}

module.exports = {
  signToken,
  setAuthCookie,
  clearAuthCookie,
  protect,
  optionalAuth,
  requireAdmin,
};
