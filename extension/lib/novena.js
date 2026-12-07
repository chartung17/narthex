// Nine-day novena tracker and reminder scheduler.
//
// Pure functions only: no browser APIs, so every day-count, completion, and
// reminder-scheduling edge case can be unit-tested in Node across time zones.

import { addDays, daysBetween, localDateKey, parseDateKey } from './dates.js';
import { parseTimeOfDay } from './settings.js';

/**
 * Number of days in a traditional novena.
 */
export const NOVENA_DAYS = 9;

/**
 * Default local time ("HH:MM") for daily novena reminders.
 */
export const DEFAULT_NOVENA_TIME = '09:00';

/**
 * Storage key for novenas in browser.storage.sync.
 */
export const NOVENAS_STORAGE_KEY = 'novenas';

/**
 * Classic Catholic novena titles offered as suggestions when starting a novena.
 *
 * @type {readonly string[]}
 */
export const NOVENA_PRESETS = Object.freeze([
  'Novena to the Holy Spirit',
  'Divine Mercy Novena',
  'Novena to the Sacred Heart of Jesus',
  'Novena to St. Joseph',
  'Novena to St. Jude',
  'Novena to St. Therese of Lisieux',
  'Novena to Our Lady of Perpetual Help',
  'Novena to St. Anthony of Padua',
]);

/**
 * @typedef {{
 *   id: string,
 *   title: string,
 *   intention: string,
 *   startDate: string,
 *   reminderTime: string,
 *   prayedDays: number[],
 * }} Novena
 */

/**
 * Creates a new validated novena starting on `startDate` (defaults to today's
 * local calendar date).
 *
 * @param {{
 *   title: string,
 *   intention?: string,
 *   startDate?: string,
 *   reminderTime?: string,
 *   id?: string,
 * }} input
 * @param {Date} [now=new Date()]
 * @returns {Novena}
 */
export function createNovena(input, now = new Date()) {
  const title = typeof input?.title === 'string' ? input.title.trim() : '';
  if (!title) {
    throw new RangeError('Novena title is required');
  }
  const intention =
    typeof input?.intention === 'string' ? input.intention.trim() : '';

  const startDate =
    typeof input?.startDate === 'string' && input.startDate.trim()
      ? input.startDate.trim()
      : localDateKey(now);
  // Validate startDate format and calendar validity.
  parseDateKey(startDate);

  const parsedTime = parseTimeOfDay(input?.reminderTime);
  const reminderTime = parsedTime
    ? `${String(parsedTime.hours).padStart(2, '0')}:${String(parsedTime.minutes).padStart(2, '0')}`
    : DEFAULT_NOVENA_TIME;

  const id =
    typeof input?.id === 'string' && input.id.trim()
      ? input.id.trim()
      : `novena-${now.getTime()}-${Math.random().toString(36).slice(2, 8)}`;

  return {
    id,
    title,
    intention,
    startDate,
    reminderTime,
    prayedDays: [],
  };
}

/**
 * Sanitizes a raw list of stored novenas from browser.storage.
 *
 * @param {unknown} raw
 * @returns {Novena[]}
 */
export function normalizeNovenas(raw) {
  if (!Array.isArray(raw)) {
    return [];
  }
  const result = [];
  const seen = new Set();

  for (const item of raw) {
    if (!item || typeof item !== 'object') {
      continue;
    }
    try {
      const base = createNovena(item);
      if (seen.has(base.id)) {
        continue;
      }
      seen.add(base.id);
      const prayedSet = new Set();
      if (Array.isArray(item.prayedDays)) {
        for (const d of item.prayedDays) {
          if (Number.isInteger(d) && d >= 1 && d <= NOVENA_DAYS) {
            prayedSet.add(d);
          }
        }
      }
      result.push({
        ...base,
        prayedDays: [...prayedSet].sort((a, b) => a - b),
      });
    } catch {
      // Skip malformed stored entries.
    }
  }

  return result;
}

/**
 * Computes the current status of `novena` on local date `now`.
 *
 * @param {Novena} novena
 * @param {Date} [now=new Date()]
 * @returns {{
 *   state: 'upcoming'|'active'|'completed',
 *   dayNumber: number,
 *   endDate: string,
 *   prayedToday: boolean,
 *   completedCount: number,
 * }}
 */
export function getNovenaStatus(novena, now = new Date()) {
  const start = parseDateKey(novena.startDate);
  const endDate = localDateKey(addDays(start, NOVENA_DAYS - 1));
  const dayNumber = daysBetween(start, now) + 1;
  const completedCount = novena.prayedDays.length;

  /** @type {'upcoming'|'active'|'completed'} */
  let state;
  if (dayNumber < 1) {
    state = 'upcoming';
  } else if (dayNumber > NOVENA_DAYS || completedCount >= NOVENA_DAYS) {
    state = 'completed';
  } else {
    state = 'active';
  }

  const prayedToday =
    state === 'active' && novena.prayedDays.includes(dayNumber);

  return {
    state,
    dayNumber,
    endDate,
    prayedToday,
    completedCount,
  };
}

/**
 * Returns a new novena object with `dayNumber` (1..9) toggled in `prayedDays`.
 *
 * @param {Novena} novena
 * @param {number} dayNumber
 * @returns {Novena}
 */
export function toggleNovenaDayPrayed(novena, dayNumber) {
  if (!Number.isInteger(dayNumber) || dayNumber < 1 || dayNumber > NOVENA_DAYS) {
    throw new RangeError(`Novena day must be an integer between 1 and ${NOVENA_DAYS}, got ${dayNumber}`);
  }
  const set = new Set(novena.prayedDays);
  if (set.has(dayNumber)) {
    set.delete(dayNumber);
  } else {
    set.add(dayNumber);
  }
  return {
    ...novena,
    prayedDays: [...set].sort((a, b) => a - b),
  };
}

/**
 * Computes the next local reminder Date strictly after `now` for any unprayed
 * day (1..9) of `novena`, or `null` if all reminders have passed or all days
 * are prayed.
 *
 * @param {Novena} novena
 * @param {Date} [now=new Date()]
 * @returns {Date | null}
 */
export function nextNovenaReminder(novena, now = new Date()) {
  const parsedTime = parseTimeOfDay(novena.reminderTime);
  if (!parsedTime) {
    return null;
  }
  const start = parseDateKey(novena.startDate);
  const prayed = new Set(novena.prayedDays);

  for (let day = 1; day <= NOVENA_DAYS; day += 1) {
    if (prayed.has(day)) {
      continue;
    }
    const d = addDays(start, day - 1);
    const candidate = new Date(
      d.getFullYear(),
      d.getMonth(),
      d.getDate(),
      parsedTime.hours,
      parsedTime.minutes,
      0,
      0,
    );
    if (candidate.getTime() > now.getTime()) {
      return candidate;
    }
  }

  return null;
}

/**
 * Builds the notification payload for `novena` on local date `now`, or returns
 * `null` if the novena is not active today or today's day is already prayed.
 *
 * @param {Novena} novena
 * @param {Date} [now=new Date()]
 * @returns {{ id: string, title: string, message: string } | null}
 */
export function buildNovenaNotification(novena, now = new Date()) {
  const status = getNovenaStatus(novena, now);
  if (status.state !== 'active' || status.prayedToday) {
    return null;
  }
  return {
    id: `narthex-novena:${novena.id}:day-${status.dayNumber}`,
    title: `${novena.title} — Day ${status.dayNumber} of ${NOVENA_DAYS}`,
    message: novena.intention
      ? `Intention: ${novena.intention}`
      : `Take a moment to pray Day ${status.dayNumber} of your novena.`,
  };
}
