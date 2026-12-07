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
  resolveLiturgicalDay,
} from '../lib/litcal.js';
import { liturgicalCycles } from '../lib/liturgical.js';
import { DEFAULT_SETTINGS, normalizeSettings } from '../lib/settings.js';
import { buildFirefoxTheme, resolveThemeColor } from '../lib/theme.js';

const MIDNIGHT_ALARM = 'narthex-midnight';

/**
 * Reads and normalizes user settings from browser.storage.sync.
 *
 * @returns {Promise<ReturnType<typeof normalizeSettings>>}
 */
async function readSettings() {
  const stored = await browser.storage.sync.get(DEFAULT_SETTINGS);
  return normalizeSettings(stored);
}

/**
 * Schedules the next local-midnight alarm so the browser theme updates at
 * local midnight and liturgical-year rollovers (plus offline retries) happen
 * automatically without polling.
 *
 * @returns {Promise<void>}
 */
async function scheduleMidnightAlarm() {
  const when = nextLocalMidnight().getTime();
  await browser.alarms.create(MIDNIGHT_ALARM, { when });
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
 * Applies the current day's liturgical theme to Firefox, or resets the theme
 * when the user has turned theming off. Works offline using the built-in
 * liturgical engine if no API cache is present.
 *
 * @returns {Promise<{ enabled: boolean, color: string | null, day: ReturnType<typeof resolveLiturgicalDay> }>}
 */
async function applyCurrentTheme() {
  const settings = await readSettings();
  const now = new Date();
  const { liturgicalYear } = liturgicalCycles(now);
  const key = calendarCacheKey(liturgicalYear, settings.nation);
  const stored = await browser.storage.local.get(key);
  const cached = isCacheValidFor(stored[key], liturgicalYear, settings.nation)
    ? stored[key]
    : null;

  const day = resolveLiturgicalDay(now, cached, { nation: settings.nation });
  const themeColor = resolveThemeColor(day, settings);

  if (themeColor === null) {
    await browser.theme.reset();
    return { enabled: false, color: null, day };
  }

  await browser.theme.update(buildFirefoxTheme(themeColor));
  return { enabled: true, color: themeColor, day };
}

/**
 * Ensures the current liturgical year's calendar for the user's configured
 * nation is cached in browser.storage.local, then reapplies the browser theme.
 * Makes no network request if a valid cache entry already exists for
 * (liturgicalYear, nation).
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
      await applyCurrentTheme();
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

    await applyCurrentTheme();
    return { ok: true, cached: false, year, nation };
  } catch (err) {
    console.warn(
      `Narthex: could not fetch ${nation} calendar for liturgical year ${year}; using offline engine.`,
      err,
    );
    await applyCurrentTheme();
    return { ok: false, cached: false, year, nation };
  }
}

browser.runtime.onInstalled.addListener(({ reason }) => {
  console.info(`Narthex installed (${reason}).`);
  scheduleMidnightAlarm();
  applyCurrentTheme();
  ensureCalendarCached();
});

browser.runtime.onStartup.addListener(() => {
  scheduleMidnightAlarm();
  applyCurrentTheme();
  ensureCalendarCached();
});

browser.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === MIDNIGHT_ALARM) {
    scheduleMidnightAlarm();
    ensureCalendarCached();
  }
});

browser.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== 'sync') {
    return;
  }
  if (changes.nation) {
    ensureCalendarCached();
  } else if (
    changes.themeEnabled ||
    changes.goldOnSolemnities ||
    changes.blackOnAllSouls
  ) {
    applyCurrentTheme();
  }
});

browser.runtime.onMessage.addListener((message) => {
  if (!message || typeof message !== 'object') {
    return undefined;
  }
  if (message.type === 'ensure-calendar') {
    return ensureCalendarCached({ force: Boolean(message.force) });
  }
  if (message.type === 'apply-theme') {
    return applyCurrentTheme();
  }
  return undefined;
});
