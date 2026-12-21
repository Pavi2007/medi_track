const mongoose = require('mongoose');
const Notification = require('../models/Notification');
const NotificationPreference = require('../models/NotificationPreference');

const isDuplicateKeyError = (error) => error && error.code === 11000;

const isValidTimeZone = (timeZone) => {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
    return true;
  } catch {
    return false;
  }
};

const getNotifications = async (req, res) => {
  try {
    if (
      req.query.limit !== undefined &&
      typeof req.query.limit !== 'string'
    ) {
      return res.status(400).json({
        success: false,
        message: 'Limit must be a whole number between 1 and 100',
      });
    }

    const limit = req.query.limit === undefined ? 50 : Number(req.query.limit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      return res.status(400).json({
        success: false,
        message: 'Limit must be a whole number between 1 and 100',
      });
    }

    const filter = { userId: req.user.userId };
    const [notifications, totalCount, unreadCount] = await Promise.all([
      Notification.find(filter).sort({ createdAt: -1 }).limit(limit),
      Notification.countDocuments(filter),
      Notification.countDocuments({ ...filter, isRead: false }),
    ]);

    return res.status(200).json({
      success: true,
      count: notifications.length,
      totalCount,
      unreadCount,
      notifications,
    });
  } catch (error) {
    console.error('Get notifications error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to retrieve notifications',
    });
  }
};

const markNotificationRead = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid notification ID',
    });
  }

  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, userId: req.user.userId },
      { $set: { isRead: true, readAt: new Date() } },
      { new: true }
    );

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found',
      });
    }

    return res.status(200).json({ success: true, notification });
  } catch (error) {
    console.error('Mark notification read error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to update notification',
    });
  }
};

const markAllNotificationsRead = async (req, res) => {
  try {
    const result = await Notification.updateMany(
      { userId: req.user.userId, isRead: false },
      { $set: { isRead: true, readAt: new Date() } }
    );

    return res.status(200).json({
      success: true,
      modifiedCount: result.modifiedCount,
    });
  } catch (error) {
    console.error('Mark all notifications read error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to update notifications',
    });
  }
};

const getNotificationPreferences = async (req, res) => {
  try {
    let preferences;
    try {
      preferences = await NotificationPreference.findOneAndUpdate(
        { userId: req.user.userId },
        { $setOnInsert: { userId: req.user.userId } },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
    } catch (error) {
      if (!isDuplicateKeyError(error)) throw error;
      preferences = await NotificationPreference.findOne({
        userId: req.user.userId,
      });
    }

    return res.status(200).json({ success: true, preferences });
  } catch (error) {
    console.error('Get notification preferences error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to retrieve notification preferences',
    });
  }
};

const updateNotificationPreferences = async (req, res) => {
  const allowedFields = [
    'timeZone',
    'medicineRemindersEnabled',
    'lowStockAlertsEnabled',
    'expiryAlertsEnabled',
    'treatmentEndAlertsEnabled',
  ];
  const providedFields = Object.keys(req.body || {});
  const invalidFields = providedFields.filter(
    (field) => !allowedFields.includes(field)
  );

  if (invalidFields.length > 0) {
    return res.status(400).json({
      success: false,
      message: 'One or more preference fields are not supported',
    });
  }
  if (providedFields.length === 0) {
    return res.status(400).json({
      success: false,
      message: 'Provide at least one preference to update',
    });
  }

  const updates = {};
  for (const field of providedFields) {
    const value = req.body[field];
    if (field === 'timeZone') {
      if (typeof value !== 'string' || value.length > 100 || !isValidTimeZone(value)) {
        return res.status(400).json({
          success: false,
          message: 'Provide a valid IANA time zone',
        });
      }
    } else if (typeof value !== 'boolean') {
      return res.status(400).json({
        success: false,
        message: `${field} must be a boolean`,
      });
    }
    updates[field] = value;
  }

  try {
    let preferences;
    try {
      preferences = await NotificationPreference.findOneAndUpdate(
        { userId: req.user.userId },
        {
          $set: updates,
          $setOnInsert: { userId: req.user.userId },
        },
        {
          upsert: true,
          new: true,
          runValidators: true,
          setDefaultsOnInsert: true,
        }
      );
    } catch (error) {
      if (!isDuplicateKeyError(error)) throw error;
      preferences = await NotificationPreference.findOneAndUpdate(
        { userId: req.user.userId },
        { $set: updates },
        { new: true, runValidators: true }
      );
    }

    return res.status(200).json({ success: true, preferences });
  } catch (error) {
    console.error('Update notification preferences error:', error.message);
    if (error.name === 'ValidationError' || error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: 'Invalid notification preferences',
      });
    }
    return res.status(500).json({
      success: false,
      message: 'Unable to update notification preferences',
    });
  }
};

module.exports = {
  getNotificationPreferences,
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  updateNotificationPreferences,
};
