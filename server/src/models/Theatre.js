const mongoose = require('mongoose');

const seatCategorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true }, // e.g., Recliner, Gold, Silver
    rows: { type: [String], required: true }, // e.g., ['A', 'B']
    price: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const screenSchema = new mongoose.Schema(
  {
    screenId: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true }, // e.g., Audi 1 - IMAX
    format: { type: String, trim: true, default: '2D' },
    seatsPerRow: { type: Number, required: true, min: 4, max: 24, default: 12 },
    aisleAfterCols: { type: [Number], default: [3, 9] },
    categories: { type: [seatCategorySchema], required: true },
  },
  { _id: false }
);

const theatreSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    address: { type: String, required: true, trim: true },
    amenities: { type: [String], default: ['Dolby Atmos', 'Recliners', 'F&B Lounge'] },
    screens: { type: [screenSchema], default: [] },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      // GeoJSON order: [longitude, latitude]
      coordinates: {
        type: [Number],
        default: [78.4867, 17.385],
      },
    },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

theatreSchema.index({ city: 1, name: 1 });
theatreSchema.index({ location: '2dsphere' });

module.exports = mongoose.model('Theatre', theatreSchema);
