const mongoose = require('mongoose');

const seatPricingSchema = new mongoose.Schema(
  {
    category: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const showSchema = new mongoose.Schema(
  {
    movieId: { type: mongoose.Schema.Types.ObjectId, ref: 'Movie', required: true },
    theatreId: { type: mongoose.Schema.Types.ObjectId, ref: 'Theatre', required: true },
    screenId: { type: String, required: true, trim: true },
    screenName: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    format: { type: String, required: true, trim: true, default: '2D' },
    language: { type: String, required: true, trim: true, default: 'English' },
    startTime: { type: Date, required: true },
    endTime: { type: Date, required: true },
    seatPricing: { type: [seatPricingSchema], default: [] },
    status: {
      type: String,
      enum: ['scheduled', 'cancelled', 'completed'],
      default: 'scheduled',
    },
  },
  { timestamps: true }
);

showSchema.index({ movieId: 1, city: 1, startTime: 1 });
showSchema.index({ theatreId: 1, screenId: 1, startTime: 1, endTime: 1 });

module.exports = mongoose.model('Show', showSchema);
