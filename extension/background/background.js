// Background script (Manifest V3 event page).
//
// Firefox suspends this script when it is idle and wakes it for events, so
// do not keep state in module-level variables: persist it with
// browser.storage and re-read it when an event arrives. Register every event
// listener synchronously at the top level so Firefox can wake the script for it.

import { findBibleReferences, lookupPassage } from '../lib/bible.js';
import { localDateKey, nextLocalMidnight } from '../lib/dates.js';
import { pickScriptureVerseFromBible } from '../lib/devotions.js';
import {
  DIVINE_OFFICE_CACHE_KEY,
  fetchDivineOfficeHours,
  isDivineOfficeCacheValid,
} from '../lib/divineoffice.js';
import {
  LENT_RULE_ID_BASE,
  buildLentBlockingRules,
  isLentBlockingActive,
  siteHostPermissions,
} from '../lib/lent.js';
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
import {
  NOVENAS_STORAGE_KEY,
  buildNovenaNotification,
  nextNovenaReminder,
  normalizeNovenas,
} from '../lib/novena.js';
import {
  buildOmniboxSuggestions,
  resolveOmniboxInput,
} from '../lib/omnibox.js';
import {
  DIVINE_MERCY_TIME,
  buildAngelusNotification,
  buildDailyNotices,
  buildDivineMercyNotification,
  nextLocalOccurrence,
} from '../lib/reminders.js';
import { DEFAULT_SETTINGS, normalizeSettings } from '../lib/settings.js';
import { buildFirefoxTheme, resolveThemeColor } from '../lib/theme.js';

const MIDNIGHT_ALARM = 'narthex-midnight';
const ANGELUS_ALARM_PREFIX = 'narthex-angelus:';
const DIVINE_MERCY_ALARM = 'narthex-divine-mercy';
const NOVENA_ALARM_PREFIX = 'narthex-novena:';
const LAST_NOTICE_DATE_KEY = 'narthex:lastNoticeDate';
const BIBLE_HOVER_SCRIPT_ID = 'narthex-bible-hover';
const BIBLE_HOVER_ORIGINS = { origins: ['<all_urls>'] };

/**
 * Reads and normalizes the user's novenas from browser.storage.sync.
 *
 * @returns {Promise<import('../lib/novena.js').Novena[]>}
 */
async function readNovenas() {
  const stored = await browser.storage.sync.get({ [NOVENAS_STORAGE_KEY]: [] });
  return normalizeNovenas(stored[NOVENAS_STORAGE_KEY]);
}

/**
 * Synchronizes daily novena reminder alarms with active novenas in storage.
 *
 * @returns {Promise<void>}
 */
async function syncNovenaAlarms() {
  const novenas = await readNovenas();
  const existing = await browser.alarms.getAll();
  const toClear = existing.filter((alarm) =>
    alarm.name.startsWith(NOVENA_ALARM_PREFIX),
  );
  await Promise.all(toClear.map((alarm) => browser.alarms.clear(alarm.name)));

  const now = new Date();
  for (const novena of novenas) {
    const next = nextNovenaReminder(novena, now);
    if (next) {
      await browser.alarms.create(`${NOVENA_ALARM_PREFIX}${novena.id}`, {
        when: next.getTime(),
      });
    }
  }
}

/**
 * Loads the bundled public-domain Douay-Rheims Bible JSON on demand.
 * Re-loaded cleanly if the event page is suspended and woken later.
 *
 * @type {Promise<Record<string, Record<string, Record<string, string>>>> | null}
 */
let bibleDataPromise = null;

function loadBibleData() {
  if (!bibleDataPromise) {
    bibleDataPromise = fetch(browser.runtime.getURL('data/dra.json'))
      .then((res) => res.json())
      .catch((err) => {
        bibleDataPromise = null;
        throw err;
      });
  }
  return bibleDataPromise;
}

/**
 * Registers or unregisters the Bible-reference hover content script so it runs
 * only when the user has both turned the feature on and granted website access.
 *
 * @returns {Promise<void>}
 */
async function syncBibleHoverScript() {
  const settings = await readSettings();
  const hasOriginPerm = await browser.permissions
    .contains(BIBLE_HOVER_ORIGINS)
    .catch(() => false);
  const shouldBeRegistered = settings.bibleHoverEnabled && hasOriginPerm;

  const registered = await browser.scripting.getRegisteredContentScripts({
    ids: [BIBLE_HOVER_SCRIPT_ID],
  });
  const isRegistered = registered.length > 0;

  if (shouldBeRegistered && !isRegistered) {
    await browser.scripting.registerContentScripts([
      {
        id: BIBLE_HOVER_SCRIPT_ID,
        matches: ['<all_urls>'],
        js: ['content/bible-hover.js'],
        runAt: 'document_idle',
      },
    ]);
  } else if (!shouldBeRegistered && isRegistered) {
    await browser.scripting.unregisterContentScripts({
      ids: [BIBLE_HOVER_SCRIPT_ID],
    });
  }
}

/**
 * Synchronizes Manifest V3 declarativeNetRequest dynamic rules for Lent mode.
 * Clears all Lent rules when Lent mode is off, outside Ash Wednesday through
 * Holy Saturday, or on Sundays when `lentAllowSundays` is enabled.
 *
 * @returns {Promise<void>}
 */
async function syncLentBlockingRules() {
  const settings = await readSettings();
  const existing = await browser.declarativeNetRequest.getDynamicRules();
  const removeRuleIds = existing
    .filter((rule) => rule.id >= LENT_RULE_ID_BASE)
    .map((rule) => rule.id);

  let addRules = [];
  if (isLentBlockingActive(settings)) {
    const redirectDomains = new Set();
    for (const site of settings.lentSites) {
      const origins = siteHostPermissions(site);
      const granted = await browser.permissions
        .contains({ origins })
        .catch(() => false);
      if (granted) {
        redirectDomains.add(site);
      }
    }
    addRules = buildLentBlockingRules(settings.lentSites, { redirectDomains });
  }

  await browser.declarativeNetRequest.updateDynamicRules({
    removeRuleIds,
    addRules,
  });
}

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
 * Resolves today's liturgical day using cached API data when available, or the
 * offline engine otherwise.
 *
 * @param {ReturnType<typeof normalizeSettings>} settings
 * @param {Date} [now=new Date()]
 * @returns {Promise<ReturnType<typeof resolveLiturgicalDay>>}
 */
async function getTodayLiturgicalDay(settings, now = new Date()) {
  const { liturgicalYear } = liturgicalCycles(now);
  const key = calendarCacheKey(liturgicalYear, settings.nation);
  const stored = await browser.storage.local.get(key);
  const cached = isCacheValidFor(stored[key], liturgicalYear, settings.nation)
    ? stored[key]
    : null;
  return resolveLiturgicalDay(now, cached, { nation: settings.nation });
}

/**
 * Schedules the next local-midnight alarm so the browser theme updates at
 * local midnight and liturgical-year rollovers (plus offline retries and daily
 * notices) happen automatically without polling.
 *
 * @returns {Promise<void>}
 */
async function scheduleMidnightAlarm() {
  const when = nextLocalMidnight().getTime();
  await browser.alarms.create(MIDNIGHT_ALARM, { when });
}

/**
 * Synchronizes Angelus / Regina Caeli and Divine Mercy alarms with the user's
 * current reminder settings.
 *
 * @returns {Promise<void>}
 */
async function syncReminderAlarms() {
  const settings = await readSettings();
  const existing = await browser.alarms.getAll();
  const toClear = existing.filter(
    (alarm) =>
      alarm.name.startsWith(ANGELUS_ALARM_PREFIX) ||
      alarm.name === DIVINE_MERCY_ALARM,
  );
  await Promise.all(toClear.map((alarm) => browser.alarms.clear(alarm.name)));

  const now = new Date();
  if (settings.angelusEnabled) {
    for (const time of settings.angelusTimes) {
      const when = nextLocalOccurrence(time, now).getTime();
      await browser.alarms.create(`${ANGELUS_ALARM_PREFIX}${time}`, { when });
    }
  }

  if (settings.divineMercyEnabled) {
    const when = nextLocalOccurrence(DIVINE_MERCY_TIME, now).getTime();
    await browser.alarms.create(DIVINE_MERCY_ALARM, { when });
  }
}

/**
 * Displays a browser notification with the Narthex icon.
 *
 * @param {string} id
 * @param {string} title
 * @param {string} message
 * @returns {Promise<void>}
 */
async function showNotification(id, title, message) {
  await browser.notifications.create(id, {
    type: 'basic',
    iconUrl: browser.runtime.getURL('icons/narthex.svg'),
    title,
    message,
  });
}

/**
 * Shows today's fasting/abstinence and holy-day-of-obligation notices if
 * enabled and not already shown for the current local date.
 *
 * @returns {Promise<void>}
 */
async function maybeSendDailyNotices() {
  const settings = await readSettings();
  if (!settings.fastingNoticesEnabled && !settings.holyDayNoticesEnabled) {
    return;
  }

  const now = new Date();
  const todayKey = localDateKey(now);
  const stored = await browser.storage.local.get(LAST_NOTICE_DATE_KEY);
  if (stored[LAST_NOTICE_DATE_KEY] === todayKey) {
    return;
  }

  const day = await getTodayLiturgicalDay(settings, now);
  const notices = buildDailyNotices(day, settings.nation, settings);

  await browser.storage.local.set({ [LAST_NOTICE_DATE_KEY]: todayKey });
  for (const notice of notices) {
    await showNotification(notice.id, notice.title, notice.message);
  }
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
  const day = await getTodayLiturgicalDay(settings);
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

/**
 * Ensures today's direct hour URLs from DivineOffice.org are cached in
 * browser.storage.local (fetched at most once per local calendar day).
 *
 * @param {{ force?: boolean }} [options]
 * @returns {Promise<{ ok: boolean, cached: boolean, data: any }>}
 */
async function ensureDivineOfficeCached({ force = false } = {}) {
  const now = new Date();
  const todayKey = localDateKey(now);

  if (!force) {
    const existing = await browser.storage.local.get(DIVINE_OFFICE_CACHE_KEY);
    if (isDivineOfficeCacheValid(existing[DIVINE_OFFICE_CACHE_KEY], todayKey)) {
      return { ok: true, cached: true, data: existing[DIVINE_OFFICE_CACHE_KEY] };
    }
  }

  try {
    const data = await fetchDivineOfficeHours(now);
    await browser.storage.local.set({ [DIVINE_OFFICE_CACHE_KEY]: data });
    return { ok: true, cached: false, data };
  } catch (err) {
    console.warn('Narthex: could not fetch DivineOffice.org hour links:', err);
    return { ok: false, cached: false, data: null };
  }
}

browser.runtime.onInstalled.addListener(({ reason }) => {
  console.info(`Narthex installed (${reason}).`);
  scheduleMidnightAlarm();
  syncReminderAlarms();
  syncNovenaAlarms();
  syncBibleHoverScript();
  syncLentBlockingRules();
  applyCurrentTheme();
  ensureDivineOfficeCached();
  ensureCalendarCached().then(() => maybeSendDailyNotices());
});

browser.runtime.onStartup.addListener(() => {
  scheduleMidnightAlarm();
  syncReminderAlarms();
  syncNovenaAlarms();
  syncBibleHoverScript();
  syncLentBlockingRules();
  applyCurrentTheme();
  ensureDivineOfficeCached();
  ensureCalendarCached().then(() => maybeSendDailyNotices());
});

browser.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === MIDNIGHT_ALARM) {
    await scheduleMidnightAlarm();
    await ensureCalendarCached();
    await ensureDivineOfficeCached();
    await syncReminderAlarms();
    await syncNovenaAlarms();
    await syncLentBlockingRules();
    await maybeSendDailyNotices();
    return;
  }

  if (alarm.name.startsWith(ANGELUS_ALARM_PREFIX)) {
    const time = alarm.name.slice(ANGELUS_ALARM_PREFIX.length);
    const settings = await readSettings();
    if (settings.angelusEnabled && settings.angelusTimes.includes(time)) {
      const day = await getTodayLiturgicalDay(settings);
      const notice = buildAngelusNotification(day);
      await showNotification(
        `${ANGELUS_ALARM_PREFIX}${localDateKey()}:${time}`,
        notice.title,
        notice.message,
      );
      const when = nextLocalOccurrence(time).getTime();
      await browser.alarms.create(alarm.name, { when });
    }
    return;
  }

  if (alarm.name === DIVINE_MERCY_ALARM) {
    const settings = await readSettings();
    if (settings.divineMercyEnabled) {
      const notice = buildDivineMercyNotification();
      await showNotification(
        `${DIVINE_MERCY_ALARM}:${localDateKey()}`,
        notice.title,
        notice.message,
      );
      const when = nextLocalOccurrence(DIVINE_MERCY_TIME).getTime();
      await browser.alarms.create(DIVINE_MERCY_ALARM, { when });
    }
    return;
  }

  if (alarm.name.startsWith(NOVENA_ALARM_PREFIX)) {
    const novenaId = alarm.name.slice(NOVENA_ALARM_PREFIX.length);
    const novenas = await readNovenas();
    const novena = novenas.find((item) => item.id === novenaId);
    if (!novena) {
      return;
    }
    const now = new Date();
    const notice = buildNovenaNotification(novena, now);
    if (notice) {
      await showNotification(notice.id, notice.title, notice.message);
    }
    const next = nextNovenaReminder(novena, now);
    if (next) {
      await browser.alarms.create(alarm.name, { when: next.getTime() });
    }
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

  if (changes.angelusEnabled || changes.angelusTimes || changes.divineMercyEnabled) {
    syncReminderAlarms();
  }
  if (changes.fastingNoticesEnabled || changes.holyDayNoticesEnabled) {
    maybeSendDailyNotices();
  }
  if (changes.bibleHoverEnabled) {
    syncBibleHoverScript();
  }
  if (changes[NOVENAS_STORAGE_KEY]) {
    syncNovenaAlarms();
  }
  if (changes.lentModeEnabled || changes.lentAllowSundays || changes.lentSites) {
    syncLentBlockingRules();
  }
});

browser.permissions.onAdded.addListener(() => {
  syncLentBlockingRules();
});

browser.permissions.onRemoved.addListener(() => {
  syncBibleHoverScript();
  syncLentBlockingRules();
});

browser.runtime.onMessage.addListener((message) => {
  if (!message || typeof message !== 'object') {
    return undefined;
  }
  if (message.type === 'ensure-calendar') {
    return ensureCalendarCached({ force: Boolean(message.force) });
  }
  if (message.type === 'ensure-divine-office') {
    return ensureDivineOfficeCached({ force: Boolean(message.force) });
  }
  if (message.type === 'apply-theme') {
    return applyCurrentTheme();
  }
  if (message.type === 'sync-lent-rules') {
    return syncLentBlockingRules();
  }
  if (message.type === 'find-bible-refs' && Array.isArray(message.texts)) {
    return Promise.resolve(message.texts.map((t) => findBibleReferences(t)));
  }
  if (message.type === 'lookup-bible' && message.ref) {
    return loadBibleData().then((data) => lookupPassage(data, message.ref));
  }
  if (message.type === 'pick-daily-scripture') {
    return loadBibleData().then((data) => pickScriptureVerseFromBible(data, new Date()));
  }
  return undefined;
});

browser.omnibox.setDefaultSuggestion({
  description: 'Narthex lookup: ccc 1234, jn 3:16, cic 1251, na <topic>, vat <topic>',
});

browser.omnibox.onInputChanged.addListener((text, suggest) => {
  suggest(buildOmniboxSuggestions(text));
});

browser.omnibox.onInputEntered.addListener(async (text, disposition) => {
  const { url } = resolveOmniboxInput(text);
  if (disposition === 'newForegroundTab') {
    await browser.tabs.create({ url });
  } else if (disposition === 'newBackgroundTab') {
    await browser.tabs.create({ url, active: false });
  } else {
    await browser.tabs.update({ url });
  }
});
