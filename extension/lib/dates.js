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
