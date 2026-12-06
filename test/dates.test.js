import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  addDays,
  daysBetween,
  localDateKey,
  nextLocalMidnight,
  parseDateKey,
  sameLocalDate,
} from '../extension/lib/dates.js';

test('localDateKey formats the local calendar date with zero padding', () => {
  assert.equal(localDateKey(new Date(2026, 0, 5, 9, 30)), '2026-01-05');
  assert.equal(localDateKey(new Date(2026, 11, 25)), '2026-12-25');
});

test('localDateKey uses local time, not UTC', () => {
  // 11:59 PM local on Dec 31 is still Dec 31, whatever the UTC date is.
  assert.equal(localDateKey(new Date(2026, 11, 31, 23, 59)), '2026-12-31');
});

test('nextLocalMidnight returns the start of the following local day', () => {
  const midnight = nextLocalMidnight(new Date(2026, 11, 6, 14, 8));
  assert.equal(localDateKey(midnight), '2026-12-07');
  assert.equal(midnight.getHours(), 0);
  assert.equal(midnight.getMinutes(), 0);
});

test('nextLocalMidnight at exactly midnight moves to the next day', () => {
  const midnight = nextLocalMidnight(new Date(2026, 11, 6));
  assert.equal(localDateKey(midnight), '2026-12-07');
});

test('nextLocalMidnight rolls over months and years', () => {
  assert.equal(localDateKey(nextLocalMidnight(new Date(2026, 1, 28, 12))), '2026-03-01');
  assert.equal(localDateKey(nextLocalMidnight(new Date(2026, 11, 31, 12))), '2027-01-01');
});

test('addDays shifts local dates cleanly across months, leap days, and negative offsets', () => {
  assert.equal(localDateKey(addDays(new Date(2024, 1, 28), 1)), '2024-02-29');
  assert.equal(localDateKey(addDays(new Date(2024, 1, 28), 2)), '2024-03-01');
  assert.equal(localDateKey(addDays(new Date(2026, 3, 5), -46)), '2026-02-18');
});

test('daysBetween returns signed calendar day difference', () => {
  assert.equal(daysBetween(new Date(2026, 2, 1), new Date(2026, 2, 15)), 14);
  assert.equal(daysBetween(new Date(2026, 2, 15), new Date(2026, 2, 1)), -14);
  assert.equal(daysBetween(new Date(2026, 2, 1, 23, 59), new Date(2026, 2, 2, 0, 1)), 1);
});

test('sameLocalDate compares local calendar dates regardless of time of day', () => {
  assert.equal(sameLocalDate(new Date(2026, 11, 6, 0, 0), new Date(2026, 11, 6, 23, 59)), true);
  assert.equal(sameLocalDate(new Date(2026, 11, 6, 23, 59), new Date(2026, 11, 7, 0, 0)), false);
});

test('parseDateKey parses YYYY-MM-DD as local midnight and rejects invalid keys', () => {
  const parsed = parseDateKey('2026-12-06');
  assert.equal(localDateKey(parsed), '2026-12-06');
  assert.equal(parsed.getHours(), 0);

  assert.throws(() => parseDateKey('2026-2-6'), RangeError);
  assert.throws(() => parseDateKey('2026-02-30'), RangeError);
  assert.throws(() => parseDateKey('not-a-date'), RangeError);
});
