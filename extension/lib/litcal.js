// Liturgical Calendar API client, response indexer, and offline fallback merger.
//
// Fetches national or General Roman Calendar data from the Liturgical Calendar
// API (https://litcal.johnromanodorazio.com, Apache-2.0) once per year and
// merges it with the offline liturgical engine in ./liturgical.js.
//
// Pure functions only: accepts an injectable `fetchImpl` and plain data objects,
// with no direct browser.* dependencies, so every path can be unit-tested in Node.

import { localDateKey } from './dates.js';
import { COLORS, SEASONS, getLiturgicalDay, liturgicalCycles } from './liturgical.js';
import { GENERAL_NATION, normalizeNation } from './settings.js';

/**
 * Base URL for the Liturgical Calendar API (v5 stable).
 */
export const LITCAL_API_BASE = 'https://litcal.johnromanodorazio.com/api/v5';

/**
 * Storage key prefix for cached liturgical-year calendars in browser.storage.local.
 */
export const CACHE_KEY_PREFIX = 'litcal:';

/**
 * Storage key for the cached list of available national calendar codes.
 */
export const NATIONS_CACHE_KEY = 'litcal:nations';

const COLOR_MAP = Object.freeze({
  white: COLORS.WHITE,
  red: COLORS.RED,
  green: COLORS.GREEN,
  purple: COLORS.VIOLET,
  violet: COLORS.VIOLET,
  rose: COLORS.ROSE,
  morello: COLORS.VIOLET,
  black: COLORS.BLACK,
});

const SEASON_MAP = Object.freeze({
  ADVENT: SEASONS.ADVENT,
  CHRISTMAS: SEASONS.CHRISTMAS,
  LENT: SEASONS.LENT,
  EASTER_TRIDUUM: SEASONS.TRIDUUM,
  EASTER: SEASONS.EASTER,
  ORDINARY_TIME: SEASONS.ORDINARY,
});

/**
 * Normalizes a liturgical color string from the API into Narthex's canonical
 * color vocabulary (notably mapping "purple" to "violet").
 *
 * @param {unknown} value
 * @returns {import('./liturgical.js').LiturgicalColor | null}
 */
export function normalizeApiColor(value) {
  if (typeof value !== 'string') {
    return null;
  }
  return COLOR_MAP[value.trim().toLowerCase()] || null;
}

/**
 * Normalizes a liturgical season string from the API into Narthex's canonical
 * season identifier.
 *
 * @param {unknown} value
 * @returns {import('./liturgical.js').LiturgicalSeason | null}
 */
export function normalizeApiSeason(value) {
  if (typeof value !== 'string') {
    return null;
  }
  return SEASON_MAP[value.trim().toUpperCase()] || null;
}

/**
 * Returns the browser.storage.local key for a given nation and liturgical year.
 *
 * @param {number} liturgicalYear
 * @param {string} [nation=GENERAL_NATION]
 * @returns {string}
 */
export function calendarCacheKey(liturgicalYear, nation = GENERAL_NATION) {
  return `${CACHE_KEY_PREFIX}${normalizeNation(nation)}:${liturgicalYear}`;
}

/**
 * Builds the Liturgical Calendar API URL for a liturgical year and nation.
 * The API returns the liturgical year spanning from the First Sunday of Advent
 * of `liturgicalYear - 1` through the Saturday after Christ the King of
 * `liturgicalYear`.
 *
 * @param {number} liturgicalYear
 * @param {string} [nation=GENERAL_NATION]
 * @returns {string}
 */
export function buildCalendarUrl(liturgicalYear, nation = GENERAL_NATION) {
  if (!Number.isInteger(liturgicalYear) || liturgicalYear < 1970 || liturgicalYear > 9999) {
    throw new RangeError(
      `Liturgical year must be an integer between 1970 and 9999, got ${liturgicalYear}`,
    );
  }
  const code = normalizeNation(nation);
  return code === GENERAL_NATION
    ? `${LITCAL_API_BASE}/calendar/${liturgicalYear}`
    : `${LITCAL_API_BASE}/calendar/nation/${code}/${liturgicalYear}`;
}

/**
 * Builds the Liturgical Calendar API metadata URL listing available calendars.
 *
 * @returns {string}
 */
export function buildMetadataUrl() {
  return `${LITCAL_API_BASE}/calendars`;
}

/**
 * Extracts and normalizes a compact per-day cache object from a raw LitCal API
 * `/calendar` response for a liturgical year.
 *
 * @param {any} payload
 * @param {{ year?: number, nation?: string, fetchedAt?: number }} [meta]
 * @returns {{
 *   year: number,
 *   nation: string,
 *   fetchedAt: number,
 *   rules: { epiphanyOnSunday: boolean, ascensionOnSunday: boolean, corpusChristiOnSunday: boolean } | null,
 *   days: Record<string, Array<{
 *     key: string,
 *     name: string,
 *     grade: number,
 *     gradeName: string,
 *     colors: Array<import('./liturgical.js').LiturgicalColor>,
 *     season: import('./liturgical.js').LiturgicalSeason | null,
 *     holyDayOfObligation: boolean,
 *   }>>,
 * }}
 */
export function indexCalendarResponse(payload, meta = {}) {
  if (!payload || typeof payload !== 'object' || !Array.isArray(payload.litcal)) {
    throw new TypeError('Invalid Liturgical Calendar API response: missing litcal array');
  }

  const apiSettings = payload.settings && typeof payload.settings === 'object'
    ? payload.settings
    : null;

  const year =
    meta.year ??
    (apiSettings && Number.isInteger(apiSettings.year)
      ? apiSettings.year
      : liturgicalCycles().liturgicalYear);
  const nation = normalizeNation(
    meta.nation ?? apiSettings?.national_calendar ?? GENERAL_NATION,
  );
  const fetchedAt = meta.fetchedAt ?? Date.now();

  const rules = apiSettings
    ? {
        epiphanyOnSunday: apiSettings.epiphany === 'SUNDAY_JAN2_JAN8',
        ascensionOnSunday: apiSettings.ascension === 'SUNDAY',
        corpusChristiOnSunday: apiSettings.corpus_christi === 'SUNDAY',
      }
    : null;

  /** @type {Record<string, Array<any>>} */
  const days = {};

  for (const event of payload.litcal) {
    if (!event || typeof event !== 'object') {
      continue;
    }
    // Skip vigil mass entries so they do not duplicate on the preceding day.
    if (
      event.is_vigil_mass === true ||
      (typeof event.event_key === 'string' && event.event_key.endsWith('_vigil'))
    ) {
      continue;
    }
    if (typeof event.date !== 'string' || !/^\d{4}-\d{2}-\d{2}/.test(event.date)) {
      continue;
    }

    // API dates are RFC 3339 at midnight UTC (YYYY-MM-DDT00:00:00+00:00);
    // slicing the date prefix preserves the exact calendar day in all time zones.
    const dateKey = event.date.slice(0, 10);

    const rawColors = Array.isArray(event.color) ? event.color : [];
    const colors = [];
    for (const c of rawColors) {
      const normalized = normalizeApiColor(c);
      if (normalized && !colors.includes(normalized)) {
        colors.push(normalized);
      }
    }

    const grade = Number.isInteger(event.grade) ? event.grade : 0;
    const gradeName =
      typeof event.grade_display === 'string' && event.grade_display.length > 0
        ? event.grade_display
        : typeof event.grade_lcl === 'string'
          ? event.grade_lcl
          : '';

    const rawReadings =
      event.readings && typeof event.readings === 'object' ? event.readings : null;
    const readings = rawReadings
      ? {
          firstReading:
            typeof rawReadings.first_reading === 'string'
              ? rawReadings.first_reading.trim()
              : '',
          responsorialPsalm:
            typeof rawReadings.responsorial_psalm === 'string'
              ? rawReadings.responsorial_psalm.trim()
              : '',
          secondReading:
            typeof rawReadings.second_reading === 'string'
              ? rawReadings.second_reading.trim()
              : '',
          gospelAcclamation:
            typeof rawReadings.gospel_acclamation === 'string'
              ? rawReadings.gospel_acclamation.trim()
              : '',
          gospel:
            typeof rawReadings.gospel === 'string' ? rawReadings.gospel.trim() : '',
        }
      : null;
    const hasReadings =
      readings !== null &&
      Boolean(
        readings.firstReading ||
          readings.responsorialPsalm ||
          readings.secondReading ||
          readings.gospel,
      );

    const entry = {
      key: typeof event.event_key === 'string' ? event.event_key : '',
      name: typeof event.name === 'string' ? event.name : '',
      grade,
      gradeName,
      colors,
      season: normalizeApiSeason(event.liturgical_season),
      holyDayOfObligation: event.holy_day_of_obligation === true,
      ...(hasReadings ? { readings } : {}),
    };

    if (!days[dateKey]) {
      days[dateKey] = [];
    }
    days[dateKey].push(entry);
  }

  for (const list of Object.values(days)) {
    list.sort((a, b) => b.grade - a.grade);
  }

  return { year, nation, fetchedAt, rules, days };
}

/**
 * Extracts available two-letter nation codes from a `/calendars` metadata
 * response.
 *
 * @param {any} payload
 * @returns {string[]}
 */
export function parseAvailableNations(payload) {
  const metadata = payload?.litcal_metadata;
  if (!metadata || typeof metadata !== 'object') {
    return [];
  }

  const rawCodes = Array.isArray(metadata.national_calendars_keys)
    ? metadata.national_calendars_keys
    : Array.isArray(metadata.national_calendars)
      ? metadata.national_calendars.map((item) => item?.calendar_id)
      : [];

  const seen = new Set();
  const result = [];
  for (const raw of rawCodes) {
    const code = normalizeNation(raw);
    if (code !== GENERAL_NATION && !seen.has(code)) {
      seen.add(code);
      result.push(code);
    }
  }
  return result.sort();
}

/**
 * Fetches and indexes a liturgical year's calendar from the API.
 *
 * @param {number} liturgicalYear
 * @param {string} [nation=GENERAL_NATION]
 * @param {{ fetchImpl?: typeof fetch, locale?: string }} [options]
 * @returns {Promise<ReturnType<typeof indexCalendarResponse>>}
 */
export async function fetchCalendar(liturgicalYear, nation = GENERAL_NATION, options = {}) {
  const fetchImpl = options.fetchImpl ?? fetch;
  const locale = options.locale ?? 'en';
  const url = buildCalendarUrl(liturgicalYear, nation);

  const response = await fetchImpl(url, {
    headers: {
      Accept: 'application/json',
      'Accept-Language': locale,
    },
  });

  if (!response.ok) {
    throw new Error(`Liturgical Calendar API returned HTTP ${response.status} for ${url}`);
  }

  const payload = await response.json();
  return indexCalendarResponse(payload, { year: liturgicalYear, nation });
}

/**
 * Fetches the list of available national calendar codes from the API.
 *
 * @param {{ fetchImpl?: typeof fetch }} [options]
 * @returns {Promise<string[]>}
 */
export async function fetchAvailableNations(options = {}) {
  const fetchImpl = options.fetchImpl ?? fetch;
  const url = buildMetadataUrl();

  const response = await fetchImpl(url, {
    headers: {
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(`Liturgical Calendar API returned HTTP ${response.status} for ${url}`);
  }

  const payload = await response.json();
  return parseAvailableNations(payload);
}

/**
 * Returns true if `cached` is a valid cached calendar matching
 * `liturgicalYear` and `nation`.
 *
 * @param {any} cached
 * @param {number} liturgicalYear
 * @param {string} [nation=GENERAL_NATION]
 * @returns {boolean}
 */
export function isCacheValidFor(cached, liturgicalYear, nation = GENERAL_NATION) {
  return Boolean(
    cached &&
      typeof cached === 'object' &&
      cached.year === liturgicalYear &&
      cached.nation === normalizeNation(nation) &&
      cached.days &&
      typeof cached.days === 'object' &&
      Object.keys(cached.days).length > 0,
  );
}

/**
 * Resolves the full liturgical day for `date` by combining the offline engine
 * with cached API celebrations when available. Always succeeds offline.
 *
 * @param {Date} [date=new Date()]
 * @param {ReturnType<typeof indexCalendarResponse> | null} [cachedCalendar=null]
 * @param {{ nation?: string }} [options]
 * @returns {ReturnType<typeof getLiturgicalDay> & {
 *   celebrations: Array<{
 *     key: string,
 *     name: string,
 *     grade: number,
 *     gradeName: string,
 *     colors: Array<import('./liturgical.js').LiturgicalColor>,
 *     season: import('./liturgical.js').LiturgicalSeason | null,
 *     holyDayOfObligation: boolean,
 *   }>,
 *   holyDayOfObligation: boolean,
 *   source: 'api' | 'offline',
 * }}
 */
export function resolveLiturgicalDay(date = new Date(), cachedCalendar = null, options = {}) {
  const ruleOptions = {
    nation: options.nation ?? cachedCalendar?.nation,
    ...(cachedCalendar?.rules || {}),
  };
  const offline = getLiturgicalDay(date, ruleOptions);
  const dateKey = localDateKey(date);
  const celebrations =
    cachedCalendar &&
    cachedCalendar.days &&
    Array.isArray(cachedCalendar.days[dateKey])
      ? cachedCalendar.days[dateKey]
      : [];

  if (celebrations.length === 0) {
    return {
      ...offline,
      celebrations: [],
      readings: null,
      holyDayOfObligation: false,
      source: 'offline',
    };
  }

  const primary = celebrations[0];
  let color = offline.color;
  if (primary.colors.includes(COLORS.ROSE)) {
    color = COLORS.ROSE;
  } else if (primary.colors.length > 0) {
    color = primary.colors[0];
  }

  // LitCal API assigns grade >= 6 to solemnities and also to privileged
  // Sundays/Passion days; exclude penitential/Passion/ordinary Sundays so
  // festive solemnity styling (e.g., optional gold, GIRM §346g) applies only
  // to true festive solemnities.
  const NON_FESTIVE_HIGH_GRADE =
    /^(Advent\d|Lent\d|OrdSunday\d+|Easter[2-7]|PalmSunday|GoodFriday|AshWednesday|HolySaturday|AllSouls)$/;
  const isSolemnity =
    primary.grade >= 6 &&
    color !== COLORS.VIOLET &&
    color !== COLORS.ROSE &&
    color !== COLORS.BLACK &&
    !NON_FESTIVE_HIGH_GRADE.test(primary.key);

  const readings =
    primary.readings ||
    celebrations.find((c) => c.readings && c.readings.gospel)?.readings ||
    null;

  return {
    ...offline,
    isSolemnity,
    color,
    name: primary.name || offline.name,
    celebrations,
    readings,
    holyDayOfObligation: celebrations.some((c) => c.holyDayOfObligation),
    source: 'api',
  };
}
