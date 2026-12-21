const test = require('node:test');
const assert = require('node:assert/strict');
const Schedule = require('../models/Schedule');
const DoseLog = require('../models/DoseLog');
const Notification = require('../models/Notification');
const NotificationPreference = require('../models/NotificationPreference');
const {
  createIfMissing,
  getExpiryState,
  getLocalDateTime,
  runScheduleReminderSweep,
  setConditionNotification,
  shouldSendReminder,
} = require('./notificationService');
const {
  daysBetweenUtcDates,
  isLowStock,
  isWithinUtcDayWindow,
} = require('./stockService');
const { markNotificationRead } = require('../controllers/notificationController');
const {
  startNotificationWorker,
  stopNotificationWorker,
} = require('../workers/notificationWorker');

const createResponse = () => ({
  statusCode: null,
  body: null,
  status(statusCode) {
    this.statusCode = statusCode;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  },
});

const withReminderSweepMocks = async (
  { schedules, doseScheduleIds = new Set(), preferencesByUser = {} },
  callback
) => {
  const originals = {
    scheduleFind: Schedule.find,
    doseFindOne: DoseLog.findOne,
    notificationCreate: Notification.create,
    preferenceFindOneAndUpdate: NotificationPreference.findOneAndUpdate,
  };
  const createdNotifications = [];
  const doseFilters = [];
  const dedupeKeys = new Set();

  Schedule.find = () => ({
    populate: async () => schedules,
  });
  DoseLog.findOne = (filter) => {
    doseFilters.push(filter);
    return {
      select: async () =>
        doseScheduleIds.has(String(filter.scheduleId)) ? { _id: 'dose-1' } : null,
    };
  };
  NotificationPreference.findOneAndUpdate = async ({ userId }) =>
    preferencesByUser[String(userId)] ?? {
      userId,
      timeZone: 'Asia/Kolkata',
      medicineRemindersEnabled: true,
    };
  Notification.create = async (notification) => {
    const key = `${notification.userId}:${notification.dedupeKey}`;
    if (dedupeKeys.has(key)) {
      const error = new Error('Duplicate key');
      error.code = 11000;
      throw error;
    }
    dedupeKeys.add(key);
    createdNotifications.push(notification);
  };

  try {
    await callback({ createdNotifications, doseFilters });
  } finally {
    Schedule.find = originals.scheduleFind;
    DoseLog.findOne = originals.doseFindOne;
    Notification.create = originals.notificationCreate;
    NotificationPreference.findOneAndUpdate =
      originals.preferenceFindOneAndUpdate;
  }
};

const makeReminderSchedule = ({
  id,
  userId = 'patient-1',
  medicineName,
  time,
}) => ({
  _id: id,
  userId,
  daysOfWeek: ['monday'],
  time,
  medicineId: {
    _id: `medicine-${id}`,
    name: medicineName,
    treatmentStartDate: new Date('2025-01-06T00:00:00.000Z'),
    treatmentEndDate: new Date('2025-01-10T00:00:00.000Z'),
  },
});

test('notification deduplication uses a unique patient/key index and ignores duplicate inserts', async () => {
  const uniqueIndex = Notification.schema.indexes().some(
    ([fields, options]) =>
      fields.userId === 1 &&
      fields.dedupeKey === 1 &&
      options.unique === true
  );
  assert.equal(uniqueIndex, true);

  const originalCreate = Notification.create;
  const insertedKeys = new Set();
  let insertedCount = 0;
  Notification.create = async (notification) => {
    const key = `${notification.userId}:${notification.dedupeKey}`;
    if (insertedKeys.has(key)) {
      const error = new Error('Duplicate key');
      error.code = 11000;
      throw error;
    }
    insertedKeys.add(key);
    insertedCount += 1;
  };

  try {
    const notification = {
      userId: 'patient-1',
      type: 'medicine_reminder',
      title: 'Dose due',
      message: 'A scheduled dose is due.',
      dedupeKey: 'reminder:schedule-1:2025-01-05',
    };
    await createIfMissing(notification);
    await createIfMissing(notification);
    assert.equal(insertedCount, 1);
  } finally {
    Notification.create = originalCreate;
  }
});

test('local reminders respect timezone, selected weekday, due time, and treatment dates', () => {
  const now = new Date('2025-01-06T01:00:00.000Z');
  const local = getLocalDateTime(now, 'America/Los_Angeles');
  assert.deepEqual(local, {
    date: '2025-01-05',
    weekday: 'sunday',
    time: '17:00',
  });

  const medicine = {
    treatmentStartDate: new Date('2025-01-01T00:00:00.000Z'),
    treatmentEndDate: new Date('2025-01-10T00:00:00.000Z'),
  };
  assert.equal(
    shouldSendReminder(
      { daysOfWeek: ['sunday'], time: '17:00' },
      medicine,
      'America/Los_Angeles',
      now
    ),
    true
  );
  assert.equal(
    shouldSendReminder(
      { daysOfWeek: ['sunday'], time: '17:00' },
      medicine,
      'America/Los_Angeles',
      new Date('2025-01-06T00:59:00.000Z')
    ),
    false
  );
  assert.equal(
    shouldSendReminder(
      { daysOfWeek: ['sunday'], time: '17:00' },
      medicine,
      'America/Los_Angeles',
      new Date('2025-01-06T01:01:00.000Z')
    ),
    true
  );
  assert.equal(
    shouldSendReminder(
      { daysOfWeek: ['monday'], time: '17:00' },
      medicine,
      'America/Los_Angeles',
      now
    ),
    false
  );
});

test('reminder sweeps honor each patient timezone, skip recorded doses, and deduplicate', async () => {
  const schedules = [
    makeReminderSchedule({
      id: 'schedule-dolo',
      medicineName: 'Dolo',
      time: '12:30',
    }),
    makeReminderSchedule({
      id: 'schedule-aspirin',
      medicineName: 'Aspirin',
      time: '12:10',
    }),
    makeReminderSchedule({
      id: 'schedule-patient-two',
      userId: 'patient-2',
      medicineName: 'Other medicine',
      time: '07:00',
    }),
  ];

  await withReminderSweepMocks(
    {
      schedules,
      doseScheduleIds: new Set(['schedule-aspirin']),
      preferencesByUser: {
        'patient-1': {
          timeZone: 'Asia/Kolkata',
          medicineRemindersEnabled: true,
        },
        'patient-2': {
          timeZone: 'UTC',
          medicineRemindersEnabled: true,
        },
      },
    },
    async ({ createdNotifications, doseFilters }) => {
      await runScheduleReminderSweep(new Date('2025-01-06T06:59:00.000Z'));
      assert.equal(createdNotifications.length, 0);

      await runScheduleReminderSweep(new Date('2025-01-06T07:00:00.000Z'));
      assert.deepEqual(
        createdNotifications.map(({ userId, scheduleId }) => ({
          userId,
          scheduleId,
        })),
        [
          { userId: 'patient-1', scheduleId: 'schedule-dolo' },
          { userId: 'patient-2', scheduleId: 'schedule-patient-two' },
        ]
      );
      assert.equal(
        doseFilters.some(
          ({ userId, scheduleId }) =>
            userId === 'patient-1' && scheduleId === 'schedule-aspirin'
        ),
        true
      );

      await runScheduleReminderSweep(new Date('2025-01-06T07:01:00.000Z'));
      assert.equal(createdNotifications.length, 2);
      assert.equal(
        createdNotifications.every((notification) =>
          notification.dedupeKey.endsWith(':2025-01-06')
        ),
        true
      );
    }
  );
});

test('a delayed same-day reminder sweep still creates a due notification', async () => {
  const schedule = makeReminderSchedule({
    id: 'schedule-delayed',
    medicineName: 'Dolo',
    time: '12:30',
  });

  await withReminderSweepMocks(
    { schedules: [schedule] },
    async ({ createdNotifications }) => {
      await runScheduleReminderSweep(new Date('2025-01-06T07:05:00.000Z'));
      assert.equal(createdNotifications.length, 1);
      assert.equal(createdNotifications[0].scheduleId, 'schedule-delayed');
      assert.equal(createdNotifications[0].userId, 'patient-1');
    }
  );
});

test('notification preferences accept IANA time zones and reject invalid values', async () => {
  const valid = new NotificationPreference({
    userId: '507f1f77bcf86cd799439011',
    timeZone: 'America/Los_Angeles',
  });
  const invalid = new NotificationPreference({
    userId: '507f1f77bcf86cd799439012',
    timeZone: 'Not/A_Timezone',
  });

  await valid.validate();
  await assert.rejects(
    invalid.validate(),
    (error) => Boolean(error.errors.timeZone)
  );
});

test('expiry and treatment windows use the stock service UTC day calculation', () => {
  const now = new Date('2025-01-01T20:00:00.000Z');
  assert.equal(getExpiryState(new Date('2025-01-31T00:00:00.000Z'), now), 'upcoming');
  assert.equal(getExpiryState(new Date('2024-12-31T00:00:00.000Z'), now), 'expired');
  assert.equal(getExpiryState(new Date('2025-02-01T00:00:00.000Z'), now), null);
  assert.equal(daysBetweenUtcDates(new Date('2025-01-04T00:00:00.000Z'), now), 3);
  assert.equal(daysBetweenUtcDates(new Date('2025-01-05T00:00:00.000Z'), now), 4);
  assert.equal(isWithinUtcDayWindow(0, 3), true);
  assert.equal(isWithinUtcDayWindow(3, 3), true);
  assert.equal(isWithinUtcDayWindow(4, 3), false);
  assert.equal(isWithinUtcDayWindow(-1, 3), false);
  assert.equal(isLowStock(5, 5), true);
  assert.equal(isLowStock(6, 5), false);
});

test('low-stock notification state resolves on recovery and reopens on a later low-stock transition', async () => {
  const originals = {
    findOne: Notification.findOne,
    updateOne: Notification.updateOne,
  };
  let status = 'active';
  const updates = [];
  Notification.findOne = async () => ({ status });
  Notification.updateOne = async (_filter, update) => {
    updates.push(update.$set);
    status = update.$set.status;
  };

  try {
    const fields = {
      type: 'low_stock',
      title: 'Low stock',
      message: 'Remaining stock is below the threshold.',
    };
    await setConditionNotification('patient-1', 'low_stock:medicine-1', fields, false, new Date());
    assert.equal(status, 'resolved');

    status = 'resolved';
    await setConditionNotification('patient-1', 'low_stock:medicine-1', fields, true, new Date());
    assert.equal(status, 'active');
    assert.equal(updates[1].isRead, false);
    assert.equal(updates[1].resolvedAt, null);
  } finally {
    Notification.findOne = originals.findOne;
    Notification.updateOne = originals.updateOne;
  }
});

test('marking a notification read always scopes the query to the authenticated patient', async () => {
  const originalFindOneAndUpdate = Notification.findOneAndUpdate;
  let capturedFilter;
  Notification.findOneAndUpdate = async (filter) => {
    capturedFilter = filter;
    return null;
  };

  try {
    const res = createResponse();
    await markNotificationRead(
      {
        params: { id: '507f1f77bcf86cd799439011' },
        user: { userId: 'patient-1' },
      },
      res
    );
    assert.deepEqual(capturedFilter, {
      _id: '507f1f77bcf86cd799439011',
      userId: 'patient-1',
    });
    assert.equal(res.statusCode, 404);
  } finally {
    Notification.findOneAndUpdate = originalFindOneAndUpdate;
  }
});

test('notification worker startup is guarded against duplicate starts', () => {
  assert.equal(startNotificationWorker(), true);
  assert.equal(startNotificationWorker(), false);
  stopNotificationWorker();
});
