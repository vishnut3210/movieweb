const mongoose = require('mongoose');

const seatLockSchema = new mongoose.Schema(
  {
    showId: { type: mongoose.Schema.Types.ObjectId, ref: 'Show', required: true },
    seatId: { type: String, required: true, uppercase: true, trim: true },
    category: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ['held', 'booked'],
      required: true,
      default: 'held',
    },
    heldBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    holdToken: { type: String, required: true },
    bookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', default: null },
    expiresAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// Guarantees atomic uniqueness: two users can NEVER hold/book the same seat in the same show.
seatLockSchema.index({ showId: 1, seatId: 1 }, { unique: true });

// Automatically cleans up expired holds in background (application code always checks expiresAt > now too).
seatLockSchema.index(
  { expiresAt: 1 },
  {
    expireAfterSeconds: 0,
    partialFilterExpression: { status: 'held' },
  }
);

seatLockSchema.index({ showId: 1, status: 1 });
seatLockSchema.index({ heldBy: 1, holdToken: 1 });

module.exports = mongoose.model('SeatLock', seatLockSchema);
