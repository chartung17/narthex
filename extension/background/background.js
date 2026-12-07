// Background script (Manifest V3 event page).
//
// Firefox suspends this script when it is idle and wakes it for events, so
// do not keep state in module-level variables: persist it with
// browser.storage and re-read it when an event arrives. Register every event
// listener synchronously at the top level so Firefox can wake the script for it.

import { nextLocalMidnight } from '../lib/dates.js';
import {
  CACHE_KEY_PREFIX,
  NATIONS_CACHE_KEY,
  calendarCacheKey,
  fetchAvailableNations,
  fetchCalendar,
  isCacheValidFor,
} from '../lib/litcal.js';
import { liturgicalCycles } from '../lib/liturgical.js';
import { DEFAULT_SETTINGS, normalizeSettings } from '../lib/settings.js';

const REFRESH_ALARM = 'narthex-calendar-refresh';

/**
 * Reads and normalizes user settings from browser.storage.sync.
 *
 * @returns {Promise<{ nation: string }>}
 */
async function readSettings() {
  const stored = await browser.storage.sync.get(DEFAULT_SETTINGS);
  return normalizeSettings(stored);
}

/**
 * Schedules the next local-midnight alarm so liturgical-year rollovers on the
 * First Sunday of Advent (and offline retries) happen automatically without
 * polling.
 *
 * @returns {Promise<void>}
 */
async function scheduleMidnightAlarm() {
  const when = nextLocalMidnight().getTime();
  await browser.alarms.create(REFRESH_ALARM, { when });
}

/**
 * Removes cached calendar entries from previous liturgical years so
 * storage.local stays bounded.
 *
 * @param {number} currentLiturgicalYear
 * @returns {Promise<void>}
 */
async function pruneOldYearCaches(currentLiturgicalYear) {
  const all = await browser.storage.local.get(null);
  const suffix = `:${currentLiturgicalYear}`;
  const staleKeys = Object.keys(all).filter(
    (key) =>
      key.startsWith(CACHE_KEY_PREFIX) &&
      key !== NATIONS_CACHE_KEY &&
      !key.endsWith(suffix),
  );
  if (staleKeys.length > 0) {
    await browser.storage.local.remove(staleKeys);
  }
}

/**
 * Ensures the current liturgical year's calendar for the user's configured
 * nation is cached in browser.storage.local. Makes no network request if a
 * valid cache entry already exists for (liturgicalYear, nation).
 *
 * @param {{ force?: boolean }} [options]
 * @returns {Promise<{ ok: boolean, cached: boolean, year: number, nation: string }>}
 */
async function ensureCalendarCached({ force = false } = {}) {
  const { nation } = await readSettings();
  const { liturgicalYear: year } = liturgicalCycles(new Date());
  const key = calendarCacheKey(year, nation);

  if (!force) {
    const existing = await browser.storage.local.get(key);
    if (isCacheValidFor(existing[key], year, nation)) {
      return { ok: true, cached: true, year, nation };
    }
  }

  try {
    const calendar = await fetchCalendar(year, nation);
    await browser.storage.local.set({ [key]: calendar });
    await pruneOldYearCaches(year);

    // Refresh the list of available nations opportunistically alongside the
    // yearly calendar fetch.
    try {
      const nations = await fetchAvailableNations();
      if (nations.length > 0) {
        await browser.storage.local.set({
          [NATIONS_CACHE_KEY]: { nations, fetchedAt: Date.now() },
        });
      }
    } catch (err) {
      console.warn('Narthex: could not refresh available nations list:', err);
    }

    return { ok: true, cached: false, year, nation };
  } catch (err) {
    console.warn(
      `Narthex: could not fetch ${nation} calendar for liturgical year ${year}; using offline engine.`,
      err,
    );
    return { ok: false, cached: false, year, nation };
  }
}

browser.runtime.onInstalled.addListener(({ reason }) => {
  console.info(`Narthex installed (${reason}).`);
  scheduleMidnightAlarm();
  ensureCalendarCached();
});

browser.runtime.onStartup.addListener(() => {
  scheduleMidnightAlarm();
  ensureCalendarCached();
});

browser.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === REFRESH_ALARM) {
    scheduleMidnightAlarm();
    ensureCalendarCached();
  }
});

browser.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === 'sync' && changes.nation) {
    ensureCalendarCached();
  }
});

browser.runtime.onMessage.addListener((message) => {
  if (message && message.type === 'ensure-calendar') {
    return ensureCalendarCached({ force: Boolean(message.force) });
  }
  return undefined;
});
