const crypto = require('crypto');
const QRCode = require('qrcode');
const env = require('../config/env');

function signBookingPayload(bookingCode, bookingId) {
  const data = `${bookingCode}.${bookingId}`;
  const sig = crypto
    .createHmac('sha256', env.ticketSignSecret)
    .update(data)
    .digest('hex')
    .slice(0, 24);
  return `IMV1:${bookingCode}:${bookingId}:${sig}`;
}

function verifyBookingPayload(payload) {
  const raw = String(payload || '').trim();
  if (!raw.startsWith('IMV1:')) {
    return { valid: false, isPlainCode: true, bookingCode: raw.toUpperCase() };
  }
  const parts = raw.split(':');
  if (parts.length !== 4) {
    return { valid: false, isPlainCode: false };
  }
  const [, bookingCode, bookingId, sig] = parts;
  const expected = crypto
    .createHmac('sha256', env.ticketSignSecret)
    .update(`${bookingCode}.${bookingId}`)
    .digest('hex')
    .slice(0, 24);

  const a = Buffer.from(expected);
  const b = Buffer.from(sig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { valid: false, isPlainCode: false, bookingCode };
  }
  return { valid: true, bookingCode, bookingId };
}

async function generateTicketQR(bookingCode, bookingId) {
  const payload = signBookingPayload(bookingCode, bookingId);
  const dataUrl = await QRCode.toDataURL(payload, {
    width: 360,
    margin: 2,
    color: {
      dark: '#14050A',
      light: '#FFF9F0',
    },
  });
  return { payload, dataUrl };
}

async function generateQRBuffer(payload) {
  return QRCode.toBuffer(payload, {
    width: 300,
    margin: 1,
    color: {
      dark: '#14050A',
      light: '#FFF9F0',
    },
  });
}

module.exports = {
  signBookingPayload,
  verifyBookingPayload,
  generateTicketQR,
  generateQRBuffer,
};
