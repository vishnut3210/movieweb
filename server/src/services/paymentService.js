const crypto = require('crypto');
const env = require('../config/env');
const { razorpayClient, isConfigured, demoMode, keyId } = require('../config/razorpay');
const { AppError } = require('../utils/errors');

function getActiveSecret() {
  if (isConfigured) return env.razorpayKeySecret;
  if (demoMode) return env.jwtSecret;
  throw new AppError(
    'Razorpay is not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in server/.env.',
    503,
    'PAYMENT_NOT_CONFIGURED'
  );
}

function computeSignature(orderId, paymentId, secret = getActiveSecret()) {
  return crypto
    .createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
}

function verifyPaymentSignature({ orderId, paymentId, signature, isDemo = false }) {
  if (!orderId || !paymentId || !signature) return false;
  if (isDemo && !demoMode) return false;

  const secret = isConfigured && !isDemo ? env.razorpayKeySecret : getActiveSecret();
  const expectedHex = computeSignature(orderId, paymentId, secret);

  const expectedBuf = Buffer.from(expectedHex, 'hex');
  const receivedBuf = Buffer.from(String(signature), 'hex');
  if (expectedBuf.length === 0 || expectedBuf.length !== receivedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}

async function createPaymentOrder({ amountInPaise, currency = 'INR', receipt, notes = {} }) {
  if (isConfigured && razorpayClient) {
    const order = await razorpayClient.orders.create({
      amount: amountInPaise,
      currency,
      receipt,
      notes,
    });
    return {
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId,
      isDemo: false,
    };
  }

  if (demoMode) {
    const orderId = `order_demo_${crypto.randomBytes(8).toString('hex')}`;
    return {
      orderId,
      amount: amountInPaise,
      currency,
      keyId,
      isDemo: true,
    };
  }

  throw new AppError(
    'Payment gateway is unavailable. Configure Razorpay test keys or enable DEMO_PAYMENT_MODE=true for development.',
    503,
    'PAYMENT_NOT_CONFIGURED'
  );
}

/**
 * Generates a signed test payment response ONLY in explicit DEMO_PAYMENT_MODE.
 * The client must still submit this payload to POST /api/payments/verify where
 * HMAC-SHA256 verification runs identically to real Razorpay payments.
 */
function createDemoTestPayment(orderId) {
  if (!demoMode) {
    throw new AppError('Demo payment simulator is disabled.', 403, 'DEMO_DISABLED');
  }
  const paymentId = `pay_demo_${crypto.randomBytes(8).toString('hex')}`;
  const signature = computeSignature(orderId, paymentId, getActiveSecret());
  return {
    razorpay_order_id: orderId,
    razorpay_payment_id: paymentId,
    razorpay_signature: signature,
  };
}

module.exports = {
  createPaymentOrder,
  verifyPaymentSignature,
  computeSignature,
  createDemoTestPayment,
  isRazorpayLive: isConfigured,
  isDemoMode: demoMode,
};
