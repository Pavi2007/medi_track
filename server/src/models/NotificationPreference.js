const mongoose = require('mongoose');

const isValidTimeZone = (timeZone) => {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
    return true;
  } catch {
    return false;
  }
};

const notificationPreferenceSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    timeZone: {
      type: String,
      required: true,
      default: 'UTC',
      validate: {
        validator: isValidTimeZone,
        message: 'A valid IANA time zone is required',
      },
    },
    medicineRemindersEnabled: {
      type: Boolean,
      default: true,
    },
    lowStockAlertsEnabled: {
      type: Boolean,
      default: true,
    },
    expiryAlertsEnabled: {
      type: Boolean,
      default: true,
    },
    treatmentEndAlertsEnabled: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model(
  'NotificationPreference',
  notificationPreferenceSchema
);
