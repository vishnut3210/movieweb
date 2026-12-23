const mongoose = require('mongoose');

const snackVariantSchema = new mongoose.Schema(
  {
    size: { type: String, required: true, trim: true }, // Regular, Large, Jumbo, Standard
    price: { type: Number, required: true, min: 0 },
    stock: { type: Number, required: true, min: 0, default: 50 },
  },
  { _id: false }
);

const snackItemSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    category: {
      type: String,
      enum: ['popcorn', 'snacks', 'drinks', 'combos'],
      required: true,
      default: 'popcorn',
    },
    description: { type: String, trim: true, default: '' },
    artKey: { type: String, default: 'popcorn' },
    imageUrl: { type: String, default: '' },
    isVeg: { type: Boolean, default: true },
    isAvailable: { type: Boolean, default: true },
    variants: { type: [snackVariantSchema], required: true },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true }
);

snackItemSchema.index({ category: 1, isAvailable: 1, sortOrder: 1 });

module.exports = mongoose.model('SnackItem', snackItemSchema);
