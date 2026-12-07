// Date helpers shared by every part of the extension.
//
// Liturgical days follow the user's local calendar date, not UTC, so all keys
// and rollovers here are computed in local time. Pure functions only: no
// browser APIs, so this module can be unit-tested in Node.

/**
 * Returns the local calendar date of `date` as an ISO-style key, "YYYY-MM-DD".
 * Use this (never `toISOString()`, which is UTC) to key per-day data.
 *
 * @param {Date} [date=new Date()]
 * @returns {string}
 */
export function localDateKey(date = new Date()) {
  const y = String(date.getFullYear()).padStart(4, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Returns the next local midnight strictly after `date`.
 * Constructing the date from its parts (rather than adding 24 hours) keeps
 * the result correct across daylight-saving changes.
 *
 * @param {Date} [date=new Date()]
 * @returns {Date}
 */
export function nextLocalMidnight(date = new Date()) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
}

/**
 * Returns a new local-midnight Date offset by `days` calendar days from `date`.
 * Constructing from date parts avoids off-by-one errors across DST transitions.
 *
 * @param {Date} date
 * @param {number} days
 * @returns {Date}
 */
export function addDays(date, days) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/**
 * Returns the signed integer number of local calendar days from `a` to `b`
 * (`b - a`). Uses UTC midnights of the local Y/M/D components so DST changes
 * never skew the count.
 *
 * @param {Date} a
 * @param {Date} b
 * @returns {number}
 */
export function daysBetween(a, b) {
  const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((utcB - utcA) / 86_400_000);
}

/**
 * Returns true if `a` and `b` fall on the same local calendar date.
 *
 * @param {Date} a
 * @param {Date} b
 * @returns {boolean}
 */
export function sameLocalDate(a, b) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/**
 * Parses a "YYYY-MM-DD" key into a local-midnight Date.
 * Avoids `new Date("YYYY-MM-DD")`, which ECMAScript parses as UTC.
 *
 * @param {string} key
 * @returns {Date}
 */
export function parseDateKey(key) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!match) {
    throw new RangeError(`Invalid date key: "${key}"`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    throw new RangeError(`Invalid calendar date: "${key}"`);
  }
  return date;
}
