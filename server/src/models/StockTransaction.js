
const mongoose = require('mongoose');

const stockTransactionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },

    medicineId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Medicine',
      required: true,
    },

    type: {
      type: String,
      enum: ['refill'],
      required: true,
      default: 'refill',
    },

    quantity: {
      type: Number,
      required: true,
      min: 1,
    },

    purchaseDate: {
      type: Date,
      required: true,
    },

    expiryDate: {
      type: Date,
      required: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model(
  'StockTransaction',
  stockTransactionSchema
);
