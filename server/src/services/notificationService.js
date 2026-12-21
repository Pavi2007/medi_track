const Medicine = require('../models/Medicine');
const Schedule = require('../models/Schedule');
const DoseLog = require('../models/DoseLog');
const StockTransaction = require('../models/StockTransaction');
const Notification = require('../models/Notification');
const NotificationPreference = require('../models/NotificationPreference');
const { daysBetweenUtcDates, getStockOverview } = require('./stockService');

const formatDateKey = (date) => new Date(date).toISOString().slice(0, 10);
const displayMedicineName = (name) =>
  String(name || 'medicine').replace(/\s+/g, ' ').trim().slice(0, 100);
const lastReminderDecisionBySchedule = new Map();

const getLocalDateTime = (date, timeZone) => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'long',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const values = Object.fromEntries(
    parts
      .filter((part) => part.type !== 'literal')
      .map(({ type, value }) => [type, value])
  );

  return {
    date: `${values.year}-${values.month}-${values.day}`,
    weekday: values.weekday.toLowerCase(),
    time: `${values.hour}:${values.minute}`,
  };
};

const getReminderEligibility = (schedule, medicine, timeZone, now) => {
  const local = getLocalDateTime(now, timeZone);
  if (!medicine) return { eligible: false, local, reason: 'medicine_missing' };
  if (!schedule.daysOfWeek.includes(local.weekday)) {
    return { eligible: false, local, reason: 'weekday_not_scheduled' };
  }

  const startDate = formatDateKey(medicine.treatmentStartDate);
  const endDate = formatDateKey(medicine.treatmentEndDate);

  if (local.date < startDate || local.date > endDate) {
    return { eligible: false, local, reason: 'outside_treatment_dates' };
  }
  if (schedule.time > local.time) {
    return { eligible: false, local, reason: 'before_scheduled_time' };
  }

  return { eligible: true, local, reason: 'due' };
};

const shouldSendReminder = (schedule, medicine, timeZone, now) =>
  getReminderEligibility(schedule, medicine, timeZone, now).eligible;

const getExpiryState = (expiryDate, now) => {
  const daysUntilExpiry = daysBetweenUtcDates(expiryDate, now);
  if (daysUntilExpiry < 0) return 'expired';
  if (daysUntilExpiry <= 30) return 'upcoming';
  return null;
};

const hasDuplicateKey = (error) => error && error.code === 11000;

const getPreferences = async (userId) => {
  try {
    return await NotificationPreference.findOneAndUpdate(
      { userId },
      { $setOnInsert: { userId } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  } catch (error) {
    if (!hasDuplicateKey(error)) throw error;
    return NotificationPreference.findOne({ userId });
  }
};

const createIfMissing = async (notification) => {
  try {
    await Notification.create(notification);
    return true;
  } catch (error) {
    if (!hasDuplicateKey(error)) throw error;
    return false;
  }
};

const logReminderDecision = (
  userId,
  schedule,
  local,
  timeZone,
  decision,
  currentTime = local.time
) => {
  const scheduleKey = `${userId}:${schedule._id}`;
  const signature = `${local.date}:${timeZone}:${decision}`;
  if (lastReminderDecisionBySchedule.get(scheduleKey) === signature) return;

  lastReminderDecisionBySchedule.set(scheduleKey, signature);
  console.info(
    `Medicine reminder: patient=${userId} schedule=${schedule._id} date=${local.date} timezone=${timeZone} scheduled=${schedule.time} current=${currentTime} decision=${decision}`
  );
};

const setConditionNotification = async (
  userId,
  dedupeKey,
  fields,
  shouldBeActive,
  now
) => {
  const filter = { userId, dedupeKey };
  const existing = await Notification.findOne(filter);

  if (!shouldBeActive) {
    if (existing?.status === 'active') {
      await Notification.updateOne(filter, {
        $set: { status: 'resolved', resolvedAt: now },
      });
    }
    return;
  }

  if (!existing) {
    await createIfMissing({
      ...fields,
      userId,
      dedupeKey,
      status: 'active',
    });
    return;
  }

  if (existing.status === 'resolved') {
    await Notification.updateOne(
      { ...filter, status: 'resolved' },
      {
        $set: {
          ...fields,
          status: 'active',
          isRead: false,
          readAt: null,
          resolvedAt: null,
          createdAt: now,
          updatedAt: now,
        },
      },
      { timestamps: false }
    );
  }
};

const resolveOtherConditionNotifications = async (
  userId,
  resourceFilter,
  activeDedupeKey,
  now
) => {
  const filter = {
    userId,
    status: 'active',
    ...resourceFilter,
  };
  if (activeDedupeKey) filter.dedupeKey = { $ne: activeDedupeKey };

  await Notification.updateMany(filter, {
    $set: { status: 'resolved', resolvedAt: now },
  });
};

const runScheduleReminderSweep = async (now = new Date()) => {
  const schedules = await Schedule.find({})
    .populate('medicineId', 'name treatmentStartDate treatmentEndDate');
  const preferenceCache = new Map();
  const activeScheduleKeys = new Set(
    schedules.map((schedule) => `${schedule.userId}:${schedule._id}`)
  );

  for (const scheduleKey of lastReminderDecisionBySchedule.keys()) {
    if (!activeScheduleKeys.has(scheduleKey)) {
      lastReminderDecisionBySchedule.delete(scheduleKey);
    }
  }

  for (const schedule of schedules) {
    const userId = schedule.userId;
    const userKey = String(userId);
    if (!preferenceCache.has(userKey)) {
      preferenceCache.set(userKey, await getPreferences(userId));
    }

    const preferences = preferenceCache.get(userKey);
    const medicine = schedule.medicineId;
    const timeZone = preferences.timeZone;
    const eligibility = getReminderEligibility(
      schedule,
      medicine,
      timeZone,
      now
    );

    if (!preferences.medicineRemindersEnabled) {
      logReminderDecision(
        userId,
        schedule,
        eligibility.local,
        timeZone,
        'medicine_reminders_disabled'
      );
      continue;
    }
    if (!eligibility.eligible) {
      logReminderDecision(
        userId,
        schedule,
        eligibility.local,
        timeZone,
        eligibility.reason
      );
      continue;
    }

    const { local } = eligibility;
    const scheduledDate = new Date(`${local.date}T00:00:00.000Z`);
    const doseLog = await DoseLog.findOne({
      userId,
      scheduleId: schedule._id,
      scheduledDate,
    }).select('_id');
    if (doseLog) {
      logReminderDecision(
        userId,
        schedule,
        local,
        timeZone,
        'dose_already_recorded'
      );
      continue;
    }

    const wasCreated = await createIfMissing({
      userId,
      type: 'medicine_reminder',
      title: `Time for ${displayMedicineName(medicine.name)}`,
      message: `Your scheduled dose is due at ${schedule.time}. Follow your prescription and record the dose when appropriate.`,
      medicineId: medicine._id,
      scheduleId: schedule._id,
      dedupeKey: `reminder:${schedule._id}:${local.date}`,
    });
    logReminderDecision(
      userId,
      schedule,
      local,
      timeZone,
      wasCreated ? 'created' : 'already_notified'
    );
  }
};

const makeExpiryFields = ({
  medicineId,
  medicineName,
  expiryDate,
  state,
  stockTransactionId = null,
}) => {
  const date = formatDateKey(expiryDate);
  const isExpired = state === 'expired';
  const batchLabel = stockTransactionId ? 'Refill batch' : 'Medicine';

  return {
    type: 'expiry',
    title: isExpired
      ? `${batchLabel} expired: ${displayMedicineName(medicineName)}`
      : `${batchLabel} expiring soon: ${displayMedicineName(medicineName)}`,
    message: isExpired
      ? `The recorded expiry date was ${date}. Do not use expired medicine; contact a pharmacist for guidance.`
      : `The recorded expiry date is ${date}, within 30 days. Check the package and ask a pharmacist about next steps.`,
    medicineId,
    stockTransactionId,
  };
};

const runConditionAlertSweep = async (now = new Date()) => {
  const userIds = await Medicine.distinct('userId');

  for (const userId of userIds) {
    const preferences = await getPreferences(userId);
    const stock = await getStockOverview(userId, now);
    const medicineIds = stock.map((item) => item.medicineId);

    if (preferences.lowStockAlertsEnabled) {
      for (const item of stock) {
        await setConditionNotification(
          userId,
          `low_stock:${item.medicineId}`,
          {
            type: 'low_stock',
            title: `Low stock: ${displayMedicineName(item.name)}`,
            message: `Remaining stock is ${item.remainingStock}; your configured low-stock threshold is ${item.lowStockThreshold}.`,
            medicineId: item.medicineId,
          },
          item.isLowStock,
          now
        );
      }
    }

    if (preferences.expiryAlertsEnabled) {
      for (const item of stock) {
        const state = getExpiryState(item.expiryDate, now);
        const dedupeKey = state
          ? `medicine_expiry:${item.medicineId}:${formatDateKey(item.expiryDate)}:${state}`
          : null;

        await resolveOtherConditionNotifications(
          userId,
          {
            type: 'expiry',
            medicineId: item.medicineId,
            stockTransactionId: null,
          },
          dedupeKey,
          now
        );

        if (state) {
          await setConditionNotification(
            userId,
            dedupeKey,
            makeExpiryFields({
              medicineId: item.medicineId,
              medicineName: item.name,
              expiryDate: item.expiryDate,
              state,
            }),
            true,
            now
          );
        }
      }

      const refills = await StockTransaction.find({
        userId,
        type: 'refill',
      }).populate('medicineId', 'name');
      const refillIds = refills.map((refill) => refill._id);

      for (const refill of refills) {
        const medicineName = refill.medicineId?.name || 'medicine';
        const state = getExpiryState(refill.expiryDate, now);
        const dedupeKey = state
          ? `refill_expiry:${refill._id}:${formatDateKey(refill.expiryDate)}:${state}`
          : null;
        const medicineId = refill.medicineId?._id || refill.medicineId;

        await resolveOtherConditionNotifications(
          userId,
          {
            type: 'expiry',
            stockTransactionId: refill._id,
          },
          dedupeKey,
          now
        );

        if (state) {
          await setConditionNotification(
            userId,
            dedupeKey,
            makeExpiryFields({
              medicineId,
              medicineName,
              expiryDate: refill.expiryDate,
              state,
              stockTransactionId: refill._id,
            }),
            true,
            now
          );
        }
      }

      await Notification.updateMany(
        {
          userId,
          type: 'expiry',
          status: 'active',
          stockTransactionId: { $ne: null, $nin: refillIds },
        },
        { $set: { status: 'resolved', resolvedAt: now } }
      );
    }

    if (preferences.treatmentEndAlertsEnabled) {
      for (const item of stock) {
        const dedupeKey = item.isTreatmentEndingSoon
          ? `treatment_end:${item.medicineId}:${formatDateKey(item.treatmentEndDate)}`
          : null;

        await resolveOtherConditionNotifications(
          userId,
          { type: 'treatment_end', medicineId: item.medicineId },
          dedupeKey,
          now
        );

        if (dedupeKey) {
          await setConditionNotification(
            userId,
            dedupeKey,
            {
              type: 'treatment_end',
              title: `Treatment end date approaching: ${displayMedicineName(
                item.name
              )}`,
              message: `Your recorded treatment end date is ${formatDateKey(item.treatmentEndDate)}. Ask your prescriber about any next steps; do not change your treatment plan without them.`,
              medicineId: item.medicineId,
            },
            true,
            now
          );
        }
      }
    }

    if (preferences.lowStockAlertsEnabled) {
      await Notification.updateMany(
        {
          userId,
          type: 'low_stock',
          status: 'active',
          medicineId: { $nin: medicineIds },
        },
        { $set: { status: 'resolved', resolvedAt: now } }
      );
    }

    if (preferences.expiryAlertsEnabled) {
      await Notification.updateMany(
        {
          userId,
          type: 'expiry',
          status: 'active',
          stockTransactionId: null,
          medicineId: { $nin: medicineIds },
        },
        { $set: { status: 'resolved', resolvedAt: now } }
      );
    }

    if (preferences.treatmentEndAlertsEnabled) {
      await Notification.updateMany(
        {
          userId,
          type: 'treatment_end',
          status: 'active',
          medicineId: { $nin: medicineIds },
        },
        { $set: { status: 'resolved', resolvedAt: now } }
      );
    }
  }
};

module.exports = {
  createIfMissing,
  formatDateKey,
  getExpiryState,
  getLocalDateTime,
  getReminderEligibility,
  runConditionAlertSweep,
  runScheduleReminderSweep,
  setConditionNotification,
  shouldSendReminder,
};
