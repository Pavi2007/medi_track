
const mongoose = require('mongoose');

const doseLogSchema = new mongoose.Schema(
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

    scheduleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Schedule',
      required: true,
    },

    scheduledDate: {
      type: Date,
      required: true,
    },

    status: {
      type: String,
      enum: ['taken', 'skipped', 'missed'],
      required: true,
    },
    quantityTaken: {
    type: Number,
    required: true,
    default: 0,
    min: 0,
    },
    takenAt: {
      type: Date,
      default: null,
    },

    notes: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { timestamps: true }
);

// Prevent duplicate records for the same scheduled dose
doseLogSchema.index(
  { scheduleId: 1, scheduledDate: 1 },
  { unique: true }
);

module.exports = mongoose.model('DoseLog', doseLogSchema);
