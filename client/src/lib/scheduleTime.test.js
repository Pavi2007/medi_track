import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatTimeFor12Hour,
  to12HourTime,
  to24HourTime,
} from './scheduleTime.js';

test('converts 12 AM to 00:00 and displays midnight as 12 AM', () => {
  assert.equal(to24HourTime({ hour: '12', minute: '00', period: 'AM' }), '00:00');
  assert.deepEqual(to12HourTime('00:00'), {
    hour: '12',
    minute: '00',
    period: 'AM',
  });
});

test('converts 12 PM to 12:00 and displays noon as 12 PM', () => {
  assert.equal(to24HourTime({ hour: '12', minute: '00', period: 'PM' }), '12:00');
  assert.equal(formatTimeFor12Hour('12:00'), '12:00 PM');
});

test('converts 1 PM to 13:00 and displays existing afternoon schedules correctly', () => {
  assert.equal(to24HourTime({ hour: '01', minute: '00', period: 'PM' }), '13:00');
  assert.equal(formatTimeFor12Hour('13:00'), '01:00 PM');
});

test('converts 11 PM to 23:00 and displays it as 11 PM', () => {
  assert.equal(to24HourTime({ hour: '11', minute: '00', period: 'PM' }), '23:00');
  assert.equal(formatTimeFor12Hour('23:00'), '11:00 PM');
});
