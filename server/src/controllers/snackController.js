const crypto = require('crypto');
const QRCode = require('qrcode');
const SnackItem = require('../models/SnackItem');
const SnackOrder = require('../models/SnackOrder');
const Booking = require('../models/Booking');
const env = require('../config/env');
const { AppError, asyncHandler } = require('../utils/errors');
const { slugify } = require('../utils/codeGenerator');
const {
  createPaymentOrder,
  verifyPaymentSignature,
  createDemoTestPayment,
  isDemoMode,
} = require('../services/paymentService');
const { round2 } = require('../services/pricingService');

const SNACK_GST_RATE = 0.05;

function generateSnackOrderCode() {
  return `SNK-${crypto.randomBytes(2).toString('hex').toUpperCase()}-${crypto
    .randomBytes(2)
    .toString('hex')
    .toUpperCase()}`;
}

function signSnackQR(orderCode, orderId) {
  const sig = crypto
    .createHmac('sha256', env.ticketSignSecret)
    .update(`SNACK.${orderCode}.${orderId}`)
    .digest('hex')
    .slice(0, 20);
  return `IMVS1:${orderCode}:${orderId}:${sig}`;
}

const getMenu = asyncHandler(async (req, res) => {
  const { category } = req.query;
  const filter = { isAvailable: true };
  if (category && category !== 'all') filter.category = category;
  const items = await SnackItem.find(filter).sort({ category: 1, sortOrder: 1, name: 1 }).lean();
  res.json({ success: true, count: items.length, items });
});

const createSnackOrder = asyncHandler(async (req, res) => {
  const { bookingId, items } = req.body;
  const booking = await Booking.findById(bookingId).lean();
  if (!booking) throw new AppError('Associated booking not found.', 404, 'BOOKING_NOT_FOUND');
  if (String(booking.userId) !== String(req.user._id)) {
    throw new AppError('Unauthorized booking access.', 403, 'FORBIDDEN');
  }
  if (booking.status !== 'confirmed') {
    throw new AppError('Snacks can be ordered only for confirmed bookings.', 400, 'BOOKING_NOT_CONFIRMED');
  }

  const snackIds = [...new Set(items.map((i) => i.snackId))];
  const docs = await SnackItem.find({ _id: { $in: snackIds }, isAvailable: true }).lean();
  const docMap = new Map(docs.map((d) => [String(d._id), d]));

  const lineItems = [];
  let subtotal = 0;

  for (const reqItem of items) {
    const snack = docMap.get(String(reqItem.snackId));
    if (!snack) {
      throw new AppError('One of the selected menu items is unavailable.', 400, 'ITEM_UNAVAILABLE');
    }
    const variant = snack.variants.find((v) => v.size === reqItem.size);
    if (!variant) {
      throw new AppError(`Size ${reqItem.size} not available for ${snack.name}.`, 400, 'INVALID_SIZE');
    }
    const qty = Math.floor(Number(reqItem.quantity));
    if (qty < 1 || qty > 15) {
      throw new AppError('Quantity must be between 1 and 15.', 400, 'INVALID_QUANTITY');
    }
    if (variant.stock < qty) {
      throw new AppError(
        `Only ${variant.stock} left for ${snack.name} (${variant.size}).`,
        409,
        'INSUFFICIENT_STOCK'
      );
    }

    const lineTotal = round2(variant.price * qty);
    subtotal += lineTotal;
    lineItems.push({
      snackId: snack._id,
      name: snack.name,
      size: variant.size,
      unitPrice: variant.price,
      quantity: qty,
      lineTotal,
    });
  }

  subtotal = round2(subtotal);
  const gstAmount = round2(subtotal * SNACK_GST_RATE);
  const totalAmount = round2(subtotal + gstAmount);
  const orderCode = generateSnackOrderCode();

  const paymentOrder = await createPaymentOrder({
    amountInPaise: Math.round(totalAmount * 100),
    currency: 'INR',
    receipt: orderCode,
    notes: { type: 'snacks', bookingCode: booking.bookingCode },
  });

  const snackOrder = await SnackOrder.create({
    orderCode,
    userId: req.user._id,
    bookingId: booking._id,
    items: lineItems,
    pricing: { subtotal, gstAmount, totalAmount, currency: 'INR' },
    status: 'pending',
    payment: {
      provider: 'razorpay',
      orderId: paymentOrder.orderId,
      status: 'order_created',
      isDemo: paymentOrder.isDemo,
    },
  });

  res.status(201).json({
    success: true,
    snackOrder,
    razorpay: {
      orderId: paymentOrder.orderId,
      amount: paymentOrder.amount,
      currency: paymentOrder.currency,
      keyId: paymentOrder.keyId,
      isDemo: paymentOrder.isDemo,
    },
  });
});

const demoPaySnackOrder = asyncHandler(async (req, res) => {
  if (!isDemoMode) {
    throw new AppError('Demo payment simulator is disabled.', 403, 'DEMO_DISABLED');
  }
  const { snackOrderId } = req.body;
  const order = await SnackOrder.findById(snackOrderId);
  if (!order) throw new AppError('Snack order not found.', 404, 'ORDER_NOT_FOUND');
  if (String(order.userId) !== String(req.user._id)) {
    throw new AppError('Forbidden.', 403, 'FORBIDDEN');
  }
  if (!order.payment?.isDemo) {
    throw new AppError('Not a demo order.', 400, 'NO_DEMO_ORDER');
  }
  const payload = createDemoTestPayment(order.payment.orderId);
  res.json({ success: true, ...payload });
});

const verifySnackOrder = asyncHandler(async (req, res) => {
  const { snackOrderId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
  const order = await SnackOrder.findById(snackOrderId);
  if (!order) throw new AppError('Snack order not found.', 404, 'ORDER_NOT_FOUND');
  if (String(order.userId) !== String(req.user._id)) {
    throw new AppError('Forbidden.', 403, 'FORBIDDEN');
  }
  if (order.status === 'confirmed') {
    return res.json({ success: true, snackOrder: order, alreadyConfirmed: true });
  }
  if (order.payment?.orderId !== razorpay_order_id) {
    throw new AppError('Payment order mismatch.', 400, 'ORDER_MISMATCH');
  }

  const valid = verifyPaymentSignature({
    orderId: razorpay_order_id,
    paymentId: razorpay_payment_id,
    signature: razorpay_signature,
    isDemo: Boolean(order.payment?.isDemo),
  });
  if (!valid) {
    order.payment.status = 'verification_failed';
    await order.save();
    throw new AppError('Payment signature verification failed.', 400, 'INVALID_SIGNATURE');
  }

  // Atomically decrement variant stock with rollback on failure
  const decremented = [];
  try {
    for (const line of order.items) {
      const updated = await SnackItem.findOneAndUpdate(
        {
          _id: line.snackId,
          variants: { $elemMatch: { size: line.size, stock: { $gte: line.quantity } } },
        },
        { $inc: { 'variants.$.stock': -line.quantity } },
        { new: true }
      );
      if (!updated) {
        throw new AppError(
          `Sorry, ${line.name} (${line.size}) just sold out.`,
          409,
          'OUT_OF_STOCK'
        );
      }
      decremented.push(line);
    }
  } catch (err) {
    for (const line of decremented) {
      await SnackItem.updateOne(
        { _id: line.snackId, 'variants.size': line.size },
        { $inc: { 'variants.$.stock': line.quantity } }
      );
    }
    throw err;
  }

  const qrPayload = signSnackQR(order.orderCode, String(order._id));
  const qrCodeDataUrl = await QRCode.toDataURL(qrPayload, {
    width: 300,
    margin: 2,
    color: { dark: '#14050A', light: '#FFF9F0' },
  });

  order.status = 'confirmed';
  order.payment = {
    ...order.payment.toObject(),
    paymentId: razorpay_payment_id,
    signature: razorpay_signature,
    status: 'verified',
    verifiedAt: new Date(),
  };
  order.qrPayload = qrPayload;
  order.qrCodeDataUrl = qrCodeDataUrl;
  await order.save();

  res.json({ success: true, snackOrder: order });
});

const listMySnackOrders = asyncHandler(async (req, res) => {
  const orders = await SnackOrder.find({
    userId: req.user._id,
    status: { $in: ['confirmed', 'picked_up'] },
  })
    .populate('bookingId', 'bookingCode')
    .sort({ createdAt: -1 })
    .lean();
  res.json({ success: true, orders });
});

// Admin Snack CRUD
const adminListSnacks = asyncHandler(async (_req, res) => {
  const items = await SnackItem.find().sort({ category: 1, sortOrder: 1, name: 1 }).lean();
  res.json({ success: true, items });
});

const adminCreateSnack = asyncHandler(async (req, res) => {
  const baseSlug = slugify(req.body.slug || req.body.name);
  const exists = await SnackItem.findOne({ slug: baseSlug });
  const slug = exists ? `${baseSlug}-${Date.now().toString(36)}` : baseSlug;
  const item = await SnackItem.create({ ...req.body, slug });
  res.status(201).json({ success: true, item });
});

const adminUpdateSnack = asyncHandler(async (req, res) => {
  const item = await SnackItem.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });
  if (!item) throw new AppError('Snack item not found.', 404, 'ITEM_NOT_FOUND');
  res.json({ success: true, item });
});

const adminDeleteSnack = asyncHandler(async (req, res) => {
  const item = await SnackItem.findByIdAndDelete(req.params.id);
  if (!item) throw new AppError('Snack item not found.', 404, 'ITEM_NOT_FOUND');
  res.json({ success: true, message: 'Snack item removed.' });
});

module.exports = {
  getMenu,
  createSnackOrder,
  demoPaySnackOrder,
  verifySnackOrder,
  listMySnackOrders,
  adminListSnacks,
  adminCreateSnack,
  adminUpdateSnack,
  adminDeleteSnack,
};
