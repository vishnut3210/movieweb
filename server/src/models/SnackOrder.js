const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema(
  {
    snackId: { type: mongoose.Schema.Types.ObjectId, ref: 'SnackItem', required: true },
    name: { type: String, required: true },
    size: { type: String, required: true },
    unitPrice: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const snackOrderSchema = new mongoose.Schema(
  {
    orderCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    bookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true },
    items: { type: [orderItemSchema], required: true },
    pricing: {
      subtotal: { type: Number, required: true },
      gstAmount: { type: Number, required: true },
      totalAmount: { type: Number, required: true },
      currency: { type: String, default: 'INR' },
    },
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'picked_up', 'cancelled'],
      default: 'pending',
    },
    payment: {
      provider: { type: String, default: 'razorpay' },
      orderId: { type: String, default: '' },
      paymentId: { type: String, default: '' },
      signature: { type: String, default: '' },
      status: { type: String, default: 'pending' },
      verifiedAt: { type: Date, default: null },
      isDemo: { type: Boolean, default: false },
    },
    qrPayload: { type: String, default: '' },
    qrCodeDataUrl: { type: String, default: '' },
    pickedUpAt: { type: Date, default: null },
  },
  { timestamps: true }
);

snackOrderSchema.index({ userId: 1, createdAt: -1 });
snackOrderSchema.index({ bookingId: 1, status: 1 });

module.exports = mongoose.model('SnackOrder', snackOrderSchema);
