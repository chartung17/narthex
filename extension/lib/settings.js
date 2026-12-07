// User settings defaults and normalization helpers.
//
// Pure functions only: no browser APIs, so this module can be unit-tested in
// Node. Pages and the background script read/write these objects through
// browser.storage.sync.

/**
 * Sentinel value for the General Roman Calendar (no national adaptations).
 */
export const GENERAL_NATION = 'GENERAL';

/**
 * Default local times (24-hour "HH:MM") for Angelus / Regina Caeli reminders.
 *
 * @type {readonly string[]}
 */
export const DEFAULT_ANGELUS_TIMES = Object.freeze(['06:00', '12:00', '18:00']);

/**
 * Built-in list of national calendars supported by the Liturgical Calendar API,
 * used when offline or before the live list has been fetched.
 *
 * @type {readonly string[]}
 */
export const FALLBACK_NATIONS = Object.freeze(['CA', 'HR', 'IT', 'NL', 'US']);

/**
 * Parses a 24-hour "HH:MM" string into `{ hours, minutes }`, or returns `null`
 * if invalid.
 *
 * @param {unknown} value
 * @returns {{ hours: number, minutes: number } | null}
 */
export function parseTimeOfDay(value) {
  if (typeof value !== 'string') {
    return null;
  }
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value.trim());
  if (!match) {
    return null;
  }
  return {
    hours: Number(match[1]),
    minutes: Number(match[2]),
  };
}

/**
 * Validates, deduplicates, and sorts a list of "HH:MM" time strings.
 *
 * @param {unknown} values
 * @returns {string[]}
 */
export function normalizeTimeList(values) {
  if (!Array.isArray(values)) {
    return [...DEFAULT_ANGELUS_TIMES];
  }
  const seen = new Set();
  for (const item of values) {
    const parsed = parseTimeOfDay(item);
    if (parsed) {
      const formatted = `${String(parsed.hours).padStart(2, '0')}:${String(parsed.minutes).padStart(2, '0')}`;
      seen.add(formatted);
    }
  }
  return [...seen].sort();
}

/**
 * Default user settings.
 *
 * @type {Readonly<{
 *   nation: string,
 *   themeEnabled: boolean,
 *   goldOnSolemnities: boolean,
 *   blackOnAllSouls: boolean,
 *   massFinderLocation: boolean,
 *   angelusEnabled: boolean,
 *   angelusTimes: readonly string[],
 *   divineMercyEnabled: boolean,
 *   fastingNoticesEnabled: boolean,
 *   holyDayNoticesEnabled: boolean,
 *   bibleHoverEnabled: boolean,
 * }>}
 */
export const DEFAULT_SETTINGS = Object.freeze({
  nation: GENERAL_NATION,
  themeEnabled: true,
  goldOnSolemnities: false,
  blackOnAllSouls: false,
  massFinderLocation: false,
  angelusEnabled: false,
  angelusTimes: DEFAULT_ANGELUS_TIMES,
  divineMercyEnabled: false,
  fastingNoticesEnabled: false,
  holyDayNoticesEnabled: false,
  bibleHoverEnabled: false,
});

/**
 * Normalizes a nation setting to either `GENERAL_NATION` or an uppercase
 * two-letter ISO 3166-1 alpha-2 country code.
 *
 * @param {unknown} value
 * @returns {string}
 */
export function normalizeNation(value) {
  if (typeof value !== 'string') {
    return GENERAL_NATION;
  }
  const trimmed = value.trim().toUpperCase();
  if (!trimmed || trimmed === GENERAL_NATION) {
    return GENERAL_NATION;
  }
  if (/^[A-Z]{2}$/.test(trimmed)) {
    return trimmed;
  }
  return GENERAL_NATION;
}

/**
 * Merges raw stored settings with defaults and validates each field.
 *
 * @param {Record<string, unknown> | null | undefined} [raw]
 * @returns {{
 *   nation: string,
 *   themeEnabled: boolean,
 *   goldOnSolemnities: boolean,
 *   blackOnAllSouls: boolean,
 *   massFinderLocation: boolean,
 *   angelusEnabled: boolean,
 *   angelusTimes: string[],
 *   divineMercyEnabled: boolean,
 *   fastingNoticesEnabled: boolean,
 *   holyDayNoticesEnabled: boolean,
 *   bibleHoverEnabled: boolean,
 * }}
 */
export function normalizeSettings(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  return {
    nation: normalizeNation(source.nation),
    themeEnabled:
      typeof source.themeEnabled === 'boolean'
        ? source.themeEnabled
        : DEFAULT_SETTINGS.themeEnabled,
    goldOnSolemnities:
      typeof source.goldOnSolemnities === 'boolean'
        ? source.goldOnSolemnities
        : DEFAULT_SETTINGS.goldOnSolemnities,
    blackOnAllSouls:
      typeof source.blackOnAllSouls === 'boolean'
        ? source.blackOnAllSouls
        : DEFAULT_SETTINGS.blackOnAllSouls,
    massFinderLocation:
      typeof source.massFinderLocation === 'boolean'
        ? source.massFinderLocation
        : DEFAULT_SETTINGS.massFinderLocation,
    angelusEnabled:
      typeof source.angelusEnabled === 'boolean'
        ? source.angelusEnabled
        : DEFAULT_SETTINGS.angelusEnabled,
    angelusTimes: normalizeTimeList(source.angelusTimes),
    divineMercyEnabled:
      typeof source.divineMercyEnabled === 'boolean'
        ? source.divineMercyEnabled
        : DEFAULT_SETTINGS.divineMercyEnabled,
    fastingNoticesEnabled:
      typeof source.fastingNoticesEnabled === 'boolean'
        ? source.fastingNoticesEnabled
        : DEFAULT_SETTINGS.fastingNoticesEnabled,
    holyDayNoticesEnabled:
      typeof source.holyDayNoticesEnabled === 'boolean'
        ? source.holyDayNoticesEnabled
        : DEFAULT_SETTINGS.holyDayNoticesEnabled,
    bibleHoverEnabled:
      typeof source.bibleHoverEnabled === 'boolean'
        ? source.bibleHoverEnabled
        : DEFAULT_SETTINGS.bibleHoverEnabled,
  };
}

/**
 * Returns a human-readable display label for a calendar/nation code.
 *
 * @param {string} code
 * @param {string} [locale='en']
 * @returns {string}
 */
export function formatNationLabel(code, locale = 'en') {
  const normalized = normalizeNation(code);
  if (normalized === GENERAL_NATION) {
    return 'General Roman Calendar';
  }
  try {
    const displayNames = new Intl.DisplayNames([locale], { type: 'region' });
    return displayNames.of(normalized) || normalized;
  } catch {
    return normalized;
  }
}

/**
 * Builds the sorted list of selectable calendar options, with the General
 * Roman Calendar first followed by available nations sorted by label.
 *
 * @param {readonly string[]} [availableCodes=FALLBACK_NATIONS]
 * @param {string} [locale='en']
 * @returns {Array<{ code: string, label: string }>}
 */
export function buildNationOptions(availableCodes = FALLBACK_NATIONS, locale = 'en') {
  const seen = new Set();
  const nations = [];

  for (const rawCode of availableCodes) {
    const code = normalizeNation(rawCode);
    if (code === GENERAL_NATION || seen.has(code)) {
      continue;
    }
    seen.add(code);
    nations.push({
      code,
      label: formatNationLabel(code, locale),
    });
  }

  nations.sort((a, b) => a.label.localeCompare(b.label, locale));

  return [
    { code: GENERAL_NATION, label: formatNationLabel(GENERAL_NATION, locale) },
    ...nations,
  ];
}
