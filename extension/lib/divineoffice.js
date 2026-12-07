// DivineOffice.org daily hour URL fetcher and HTML parser.
//
// Pure functions only: no browser APIs, so HTML parsing, URL validation, and
// cache-key logic can be unit-tested in Node across time zones.

import { localDateKey } from './dates.js';
import { DIVINE_OFFICE_URL } from './links.js';

/**
 * Storage key for today's cached DivineOffice.org hour URLs in
 * browser.storage.local.
 */
export const DIVINE_OFFICE_CACHE_KEY = 'narthex:divineOfficeHours';

/**
 * Maps DivineOffice.org prayer-grid link labels to Narthex's canonical hour IDs.
 */
const LABEL_TO_HOUR_ID = Object.freeze({
  'office of readings': 'readings',
  'morning prayer': 'lauds',
  'midday prayer': 'daytime',
  'evening prayer': 'vespers',
  'night prayer': 'compline',
});

/**
 * Formats a local Date as "YYYYMMDD" for DivineOffice.org's `?date=` parameter.
 *
 * @param {Date} date
 * @returns {string}
 */
function compactDate(date) {
  const y = String(date.getFullYear()).padStart(4, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

/**
 * Builds the DivineOffice.org date URL for local `date`.
 *
 * @param {Date} [date=new Date()]
 * @returns {string}
 */
export function buildDivineOfficeDateUrl(date = new Date()) {
  return `${DIVINE_OFFICE_URL}?date=${compactDate(date)}`;
}

/**
 * Validates that `rawUrl` is a safe `https://divineoffice.org/` URL and
 * returns the normalized href, or `null` otherwise.
 *
 * @param {string} rawUrl
 * @returns {string | null}
 */
function sanitizeDivineOfficeUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl, DIVINE_OFFICE_URL);
    if (parsed.protocol !== 'https:' || parsed.hostname !== 'divineoffice.org') {
      return null;
    }
    return parsed.href;
  } catch {
    return null;
  }
}

/**
 * Extracts direct per-hour prayer URLs from the HTML of
 * `https://divineoffice.org/?date=YYYYMMDD`.
 *
 * @param {string} html
 * @returns {Partial<Record<'readings'|'lauds'|'daytime'|'vespers'|'compline', string>>}
 */
export function parseDivineOfficeHtml(html) {
  if (typeof html !== 'string' || !html) {
    return {};
  }

  /** @type {Partial<Record<'readings'|'lauds'|'daytime'|'vespers'|'compline', string>>} */
  const hours = {};
  const anchorRegex = /<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;

  let match;
  while ((match = anchorRegex.exec(html)) !== null) {
    const rawHref = match[1].replace(/&amp;/g, '&').trim();
    const text = match[2]
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();

    const hourId = LABEL_TO_HOUR_ID[text];
    if (!hourId || hours[hourId]) {
      continue;
    }

    const safeUrl = sanitizeDivineOfficeUrl(rawHref);
    if (safeUrl && safeUrl !== DIVINE_OFFICE_URL) {
      hours[hourId] = safeUrl;
    }
  }

  return hours;
}

/**
 * Checks whether a cached DivineOffice.org entry is valid for local `dateKey`.
 *
 * @param {unknown} cached
 * @param {string} dateKey
 * @returns {boolean}
 */
export function isDivineOfficeCacheValid(cached, dateKey) {
  return Boolean(
    cached &&
      typeof cached === 'object' &&
      cached.dateKey === dateKey &&
      cached.hours &&
      typeof cached.hours === 'object' &&
      Object.keys(cached.hours).length > 0,
  );
}

/**
 * Fetches and parses today's direct hour URLs from DivineOffice.org.
 *
 * @param {Date} [date=new Date()]
 * @param {typeof fetch} [fetchImpl=fetch]
 * @returns {Promise<{ dateKey: string, fetchedAt: number, hours: Partial<Record<'readings'|'lauds'|'daytime'|'vespers'|'compline', string>> }>}
 */
export async function fetchDivineOfficeHours(date = new Date(), fetchImpl = fetch) {
  const url = buildDivineOfficeDateUrl(date);
  const res = await fetchImpl(url, { headers: { Accept: 'text/html' } });
  if (!res.ok) {
    throw new Error(`DivineOffice.org returned HTTP ${res.status}`);
  }
  const html = await res.text();
  const hours = parseDivineOfficeHtml(html);
  if (Object.keys(hours).length === 0) {
    throw new Error('Could not find hour links in DivineOffice.org response');
  }
  return {
    dateKey: localDateKey(date),
    fetchedAt: Date.now(),
    hours,
  };
}

/**
 * Resolves the direct URL for `hourId` from `cached`, falling back to the
 * DivineOffice.org homepage when uncached or stale.
 *
 * @param {'readings'|'lauds'|'daytime'|'vespers'|'compline'} hourId
 * @param {unknown} cached
 * @param {Date} [date=new Date()]
 * @returns {{ url: string, isDirect: boolean }}
 */
export function resolveDivineOfficeHourUrl(hourId, cached, date = new Date()) {
  const dateKey = localDateKey(date);
  if (
    isDivineOfficeCacheValid(cached, dateKey) &&
    typeof cached.hours[hourId] === 'string'
  ) {
    return { url: cached.hours[hourId], isDirect: true };
  }
  return { url: DIVINE_OFFICE_URL, isDirect: false };
}
