import { test } from 'node:test';
import assert from 'node:assert/strict';

import { localDateKey, nextLocalMidnight } from '../extension/lib/dates.js';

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
