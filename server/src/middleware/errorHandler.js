const { ZodError } = require('zod');
const env = require('../config/env');

function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    code: 'NOT_FOUND',
    message: `API route not found: ${req.method} ${req.originalUrl}`,
  });
}

function errorHandler(err, _req, res, _next) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      code: 'VALIDATION_ERROR',
      message: err.issues[0]?.message || 'Validation failed.',
      issues: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
  }

  if (err && err.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'resource';
    return res.status(409).json({
      success: false,
      code: 'DUPLICATE_KEY',
      message: `A record with that ${field} already exists.`,
    });
  }

  if (err && err.name === 'CastError') {
    return res.status(400).json({
      success: false,
      code: 'INVALID_ID',
      message: 'Invalid identifier provided.',
    });
  }

  const statusCode = err.statusCode || 500;
  const payload = {
    success: false,
    code: err.code || 'SERVER_ERROR',
    message: err.isOperational ? err.message : 'An unexpected server error occurred.',
  };

  if (err.details) {
    payload.details = err.details;
  }

  if (!env.isProd && !err.isOperational) {
    console.error('[error]', err);
    payload.debug = err.message;
  }

  res.status(statusCode).json(payload);
}

module.exports = { notFoundHandler, errorHandler };
