import assert from 'node:assert/strict';
import test from 'node:test';
import { isDoseAvailableAtTime } from './doseAvailability.js';

const timeZone = 'Asia/Kolkata';
const scheduledDate = '2026-12-21';

test('dose is unavailable before its scheduled time', () => {
  const now = new Date('2026-12-21T06:50:00.000Z');
  assert.equal(
    isDoseAvailableAtTime(scheduledDate, '12:30', now, timeZone),
    false
  );
  assert.equal(
    isDoseAvailableAtTime(scheduledDate, '12:10', now, timeZone),
    true
  );
});

test('dose becomes available at its exact scheduled minute', () => {
  const now = new Date('2026-12-21T07:00:00.000Z');
  assert.equal(
    isDoseAvailableAtTime(scheduledDate, '12:30', now, timeZone),
    true
  );
});

test('dose remains available after its scheduled time', () => {
  const now = new Date('2026-12-21T07:05:00.000Z');
  assert.equal(
    isDoseAvailableAtTime(scheduledDate, '12:30', now, timeZone),
    true
  );
});

test('future dates remain unavailable', () => {
  const now = new Date('2026-12-21T07:05:00.000Z');
  assert.equal(
    isDoseAvailableAtTime('2026-12-22', '08:00', now, timeZone),
    false
  );
});
