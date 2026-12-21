const test = require('node:test');
const assert = require('node:assert/strict');
const DoseLog = require('../models/DoseLog');
const Medicine = require('../models/Medicine');
const NotificationPreference = require('../models/NotificationPreference');
const Schedule = require('../models/Schedule');
const {
  deleteDoseHistory,
  getDoseTimeRestriction,
  getHistoricalDoseClearFilter,
  recordDose,
} = require('./doseController');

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

test('clearing dose history deletes only records for the authenticated patient', async () => {
  const originalDeleteMany = DoseLog.deleteMany;
  const originalFindOne = NotificationPreference.findOne;
  let capturedFilter;
  NotificationPreference.findOne = async () => ({
    timeZone: 'Asia/Kolkata',
  });
  DoseLog.deleteMany = async (filter) => {
    capturedFilter = filter;
    return { deletedCount: 3 };
  };

  try {
    const res = createResponse();
    await deleteDoseHistory(
      { user: { userId: 'patient-1' } },
      res
    );

    assert.equal(capturedFilter.userId, 'patient-1');
    assert.ok(capturedFilter.scheduledDate.$lt instanceof Date);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.deletedCount, 3);
  } finally {
    DoseLog.deleteMany = originalDeleteMany;
    NotificationPreference.findOne = originalFindOne;
  }
});

test('dose time restriction rejects early access but allows exact and later times', () => {
  const before = new Date('2026-12-21T06:50:00.000Z');
  const exact = new Date('2026-12-21T07:00:00.000Z');
  const after = new Date('2026-12-21T07:05:00.000Z');

  assert.equal(
    getDoseTimeRestriction(
      '2026-12-21',
      '12:30',
      before,
      'Asia/Kolkata'
    ),
    'before_scheduled_time'
  );
  assert.equal(
    getDoseTimeRestriction(
      '2026-12-21',
      '12:30',
      exact,
      'Asia/Kolkata'
    ),
    null
  );
  assert.equal(
    getDoseTimeRestriction(
      '2026-12-21',
      '12:30',
      after,
      'Asia/Kolkata'
    ),
    null
  );
});

test('dose time restriction rejects future dates and clear-history excludes today', () => {
  const now = new Date('2026-12-21T06:50:00.000Z');
  assert.equal(
    getDoseTimeRestriction('2026-12-22', '08:00', now, 'Asia/Kolkata'),
    'future_date'
  );
  assert.deepEqual(
    getHistoricalDoseClearFilter('patient-1', 'Asia/Kolkata', now),
    {
      userId: 'patient-1',
      scheduledDate: {
        $lt: new Date('2026-12-21T00:00:00.000Z'),
      },
    }
  );
});

test('dose creation rejects early requests and accepts exact and later scheduled times', async () => {
  const originalDate = global.Date;
  const originalMedicineFindOne = Medicine.findOne;
  const originalScheduleFindOne = Schedule.findOne;
  const originalPreferenceFindOne = NotificationPreference.findOne;
  const originalDoseCreate = DoseLog.create;
  let createdCount = 0;

  Medicine.findOne = async () => ({ _id: 'medicine-1' });
  Schedule.findOne = async () => ({ _id: 'schedule-1', time: '12:30' });
  NotificationPreference.findOne = async () => ({
    timeZone: 'Asia/Kolkata',
  });
  DoseLog.create = async (dose) => {
    createdCount += 1;
    return dose;
  };

  const requestAt = async (instant, scheduledDate = '2026-12-21') => {
    const fixedTimestamp = new originalDate(instant).getTime();
    global.Date = class FixedDate extends originalDate {
      constructor(...args) {
        super(...(args.length === 0 ? [fixedTimestamp] : args));
      }

      static now() {
        return fixedTimestamp;
      }
    };

    const res = createResponse();
    await recordDose(
      {
        user: { userId: 'patient-1' },
        body: {
          medicineId: 'medicine-1',
          scheduleId: 'schedule-1',
          scheduledDate,
          status: 'skipped',
          quantityTaken: 0,
        },
      },
      res
    );
    return res;
  };

  try {
    const before = await requestAt('2026-12-21T06:50:00.000Z');
    assert.equal(before.statusCode, 400);
    assert.match(before.body.message, /not available until its scheduled time/);
    assert.equal(createdCount, 0);

    const exact = await requestAt('2026-12-21T07:00:00.000Z');
    assert.equal(exact.statusCode, 201);

    const after = await requestAt('2026-12-21T07:05:00.000Z');
    assert.equal(after.statusCode, 201);
    assert.equal(createdCount, 2);

    const futureDate = await requestAt(
      '2026-12-21T07:05:00.000Z',
      '2026-12-22'
    );
    assert.equal(futureDate.statusCode, 400);
    assert.match(futureDate.body.message, /Future dose dates/);
    assert.equal(createdCount, 2);
  } finally {
    global.Date = originalDate;
    Medicine.findOne = originalMedicineFindOne;
    Schedule.findOne = originalScheduleFindOne;
    NotificationPreference.findOne = originalPreferenceFindOne;
    DoseLog.create = originalDoseCreate;
  }
});

test('dose creation only accepts a schedule owned by the authenticated patient', async () => {
  const originalMedicineFindOne = Medicine.findOne;
  const originalScheduleFindOne = Schedule.findOne;
  let capturedMedicineFilter;
  let capturedScheduleFilter;
  Medicine.findOne = async (filter) => {
    capturedMedicineFilter = filter;
    return { _id: 'medicine-1' };
  };
  Schedule.findOne = async (filter) => {
    capturedScheduleFilter = filter;
    return null;
  };

  try {
    const res = createResponse();
    await recordDose(
      {
        user: { userId: 'patient-1' },
        body: {
          medicineId: 'medicine-1',
          scheduleId: 'schedule-1',
          scheduledDate: '2026-12-20',
          status: 'skipped',
          quantityTaken: 0,
        },
      },
      res
    );

    assert.deepEqual(capturedMedicineFilter, {
      _id: 'medicine-1',
      userId: 'patient-1',
    });
    assert.deepEqual(capturedScheduleFilter, {
      _id: 'schedule-1',
      medicineId: 'medicine-1',
      userId: 'patient-1',
    });
    assert.equal(res.statusCode, 404);
  } finally {
    Medicine.findOne = originalMedicineFindOne;
    Schedule.findOne = originalScheduleFindOne;
  }
});
