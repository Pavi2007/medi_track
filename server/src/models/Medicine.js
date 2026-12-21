
const mongoose = require('mongoose');

const medicineSchema = new mongoose.Schema(
  {
    // The user who added this medicine
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },

    // Medicine details
    name: {
      type: String,
      required: [true, 'Medicine name is required'],
      trim: true,
    },

    imageUrl: {
      type: String,
      default: '',
    },

    dosage: {
      type: String,
      required: [true, 'Dosage is required'],
      trim: true,
    },

    // Stock details
    quantity: {
      type: Number,
      required: true,
      min: 0,
    },

    lowStockThreshold: {
      type: Number,
      default: 5,
      min: 0,
    },

    purchaseDate: {
      type: Date,
      required: true,
    },

    expiryDate: {
      type: Date,
      required: true,
    },

    // Treatment dates from the prescription
    treatmentStartDate: {
      type: Date,
      required: true,
    },

    treatmentEndDate: {
      type: Date,
      required: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Medicine', medicineSchema);
