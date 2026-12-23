const mongoose = require('mongoose');

const bookedSeatSchema = new mongoose.Schema(
  {
    seatId: { type: String, required: true, uppercase: true, trim: true },
    category: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const bookingSchema = new mongoose.Schema(
  {
    bookingCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    showId: { type: mongoose.Schema.Types.ObjectId, ref: 'Show', required: true },
    movieId: { type: mongoose.Schema.Types.ObjectId, ref: 'Movie', required: true },
    theatreId: { type: mongoose.Schema.Types.ObjectId, ref: 'Theatre', required: true },
    holdToken: { type: String, required: true },
    seats: { type: [bookedSeatSchema], required: true },
    pricing: {
      seatSubtotal: { type: Number, required: true },
      convenienceFee: { type: Number, required: true },
      gstAmount: { type: Number, required: true },
      totalAmount: { type: Number, required: true },
      currency: { type: String, default: 'INR' },
    },
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'cancelled', 'expired', 'refunded'],
      default: 'pending',
    },
    holdExpiresAt: { type: Date, required: true },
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
    checkedIn: {
      isCheckedIn: { type: Boolean, default: false },
      checkedInAt: { type: Date, default: null },
      checkedInBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    },
    cancellation: {
      cancelledAt: { type: Date, default: null },
      reason: { type: String, default: '' },
      refundStatus: { type: String, default: 'none' },
      refundAmount: { type: Number, default: 0 },
    },
  },
  { timestamps: true }
);

bookingSchema.index({ userId: 1, createdAt: -1 });
bookingSchema.index({ status: 1, createdAt: -1 });
bookingSchema.index({ 'payment.orderId': 1 });

module.exports = mongoose.model('Booking', bookingSchema);
