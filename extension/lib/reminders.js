// Prayer reminders (Angelus / Regina Caeli, Divine Mercy) and daily notices
// (fasting & abstinence, holy days of obligation) following national norms.
//
// Pure functions only: no browser APIs, so every rule and scheduling edge case
// can be unit-tested in Node across time zones.
//
// Liturgical and canonical references:
//   - Directory on Popular Piety and the Liturgy §195–198 (Angelus & Regina Caeli)
//   - 1983 CIC c. 1246 §1–2 (Holy Days of Obligation and episcopal conference adaptations)
//   - 1983 CIC c. 1251–1253 (Days of Fasting and Abstinence; solemnities on Fridays)
//   - USCCB Pastoral Statement on Penance and Abstinence (1966) & 1991 HDO Decree

import { localDateKey, parseDateKey, sameLocalDate } from './dates.js';
import { SEASONS, computeSeasonBoundaries } from './liturgical.js';
import {
  DEFAULT_ANGELUS_TIMES,
  GENERAL_NATION,
  normalizeNation,
  normalizeTimeList,
  parseTimeOfDay,
} from './settings.js';

export { DEFAULT_ANGELUS_TIMES, normalizeTimeList, parseTimeOfDay };

/**
 * Local time for the optional Divine Mercy reminder (Hour of Great Mercy).
 */
export const DIVINE_MERCY_TIME = '15:00';

/**
 * National Holy Days of Obligation used as an offline fallback when cached
 * Liturgical Calendar API data is unavailable (CIC c. 1246).
 *
 * @type {Readonly<Record<string, ReadonlySet<string>>>}
 */
const NATION_HDO = Object.freeze({
  [GENERAL_NATION]: new Set([
    'Christmas',
    'MaryMotherOfGod',
    'Epiphany',
    'Ascension',
    'CorpusChristi',
    'StJoseph',
    'StsPeterPaul',
    'Assumption',
    'AllSaints',
    'ImmaculateConception',
  ]),
  US: new Set([
    'Christmas',
    'MaryMotherOfGod',
    'Ascension',
    'Assumption',
    'AllSaints',
    'ImmaculateConception',
  ]),
  CA: new Set(['Christmas', 'MaryMotherOfGod']),
  IT: new Set([
    'Christmas',
    'MaryMotherOfGod',
    'Epiphany',
    'Assumption',
    'AllSaints',
    'ImmaculateConception',
  ]),
  HR: new Set([
    'Christmas',
    'MaryMotherOfGod',
    'Ascension',
    'CorpusChristi',
    'StJoseph',
    'Assumption',
    'AllSaints',
    'ImmaculateConception',
  ]),
  NL: new Set([
    'Christmas',
    'MaryMotherOfGod',
    'Ascension',
    'Assumption',
    'AllSaints',
  ]),
});

/**
 * Returns the next local Date strictly after `now` at `hhmm` ("HH:MM").
 * Constructing from local Y/M/D/H/M components keeps it accurate across DST.
 *
 * @param {string} hhmm
 * @param {Date} [now=new Date()]
 * @returns {Date}
 */
export function nextLocalOccurrence(hhmm, now = new Date()) {
  const parsed = parseTimeOfDay(hhmm);
  if (!parsed) {
    throw new RangeError(`Invalid time of day: "${hhmm}"`);
  }
  const candidate = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    parsed.hours,
    parsed.minutes,
    0,
    0,
  );
  if (candidate.getTime() > now.getTime()) {
    return candidate;
  }
  return new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    parsed.hours,
    parsed.minutes,
    0,
    0,
  );
}

/**
 * Returns true during Easter Time (Easter Sunday through Pentecost Sunday),
 * when the Regina Caeli replaces the Angelus.
 *
 * @param {{ season?: string }} day
 * @returns {boolean}
 */
export function isReginaCaeliSeason(day) {
  return day?.season === SEASONS.EASTER;
}

/**
 * Builds the notification title and message for the Angelus (or Regina Caeli
 * during Easter Time).
 *
 * @param {{ season?: string }} day
 * @returns {{ title: string, message: string }}
 */
export function buildAngelusNotification(day) {
  if (isReginaCaeliSeason(day)) {
    return {
      title: 'Regina Caeli',
      message: 'Queen of Heaven, rejoice, alleluia. Take a moment to pray the Regina Caeli.',
    };
  }
  return {
    title: 'The Angelus',
    message: 'The Angel of the Lord declared unto Mary. Take a moment to pray the Angelus.',
  };
}

/**
 * Builds the notification title and message for the 3:00 p.m. Divine Mercy
 * reminder.
 *
 * @returns {{ title: string, message: string }}
 */
export function buildDivineMercyNotification() {
  return {
    title: 'Hour of Great Mercy (3:00 p.m.)',
    message: 'Take a moment to remember the Passion of the Lord or pray the Chaplet of Divine Mercy.',
  };
}

/**
 * Determines whether `day` is a day of fasting and/or abstinence following
 * CIC c. 1251–1253 and the norms of `nation`.
 *
 * @param {{
 *   dateKey: string,
 *   season: string,
 *   dayOfWeek: number,
 *   isSolemnity?: boolean,
 * }} day
 * @param {string} [nation=GENERAL_NATION]
 * @returns {{
 *   type: 'fast-and-abstinence'|'abstinence'|'friday-penance',
 *   label: string,
 *   description: string,
 * } | null}
 */
export function getPenitentialObservance(day, nation = GENERAL_NATION) {
  if (!day || typeof day.dateKey !== 'string') {
    return null;
  }
  const localDay = parseDateKey(day.dateKey);
  const code = normalizeNation(nation);
  const b = computeSeasonBoundaries(localDay.getFullYear(), { nation: code });

  // CIC c. 1251: Ash Wednesday and Good Friday are universal days of fasting
  // and abstinence from meat.
  if (sameLocalDate(localDay, b.ashWednesday)) {
    return {
      type: 'fast-and-abstinence',
      label: 'Day of Fasting and Abstinence',
      description: 'Ash Wednesday is a day of fasting and abstinence from meat.',
    };
  }
  if (sameLocalDate(localDay, b.goodFriday)) {
    return {
      type: 'fast-and-abstinence',
      label: 'Day of Fasting and Abstinence',
      description: 'Good Friday is a day of fasting and abstinence from meat.',
    };
  }

  // CIC c. 1251: Fridays are days of abstinence unless a solemnity falls on
  // that Friday.
  if (day.dayOfWeek !== 5 || day.isSolemnity === true) {
    return null;
  }

  if (day.season === SEASONS.LENT) {
    return {
      type: 'abstinence',
      label: 'Day of Abstinence',
      description: 'Fridays in Lent are days of abstinence from meat.',
    };
  }

  if (code === GENERAL_NATION) {
    return {
      type: 'abstinence',
      label: 'Friday Abstinence',
      description:
        'Fridays are days of abstinence from meat, or another form of penance according to local norms.',
    };
  }

  // CIC c. 1253: National conferences (e.g., USCCB, CCCB, CEI) allow another
  // act of penance or charity in place of abstinence on Fridays outside Lent.
  return {
    type: 'friday-penance',
    label: 'Friday Penance',
    description:
      'Fridays are days of penance: abstain from meat or observe another act of penance or charity.',
  };
}

/**
 * Determines whether `day` is a Holy Day of Obligation for `nation`.
 * Trusts `day.holyDayOfObligation` when the day came from the Liturgical
 * Calendar API; otherwise computes it offline from `nation`'s rules (CIC c. 1246).
 *
 * @param {{
 *   dateKey: string,
 *   dayOfWeek: number,
 *   holyDayOfObligation?: boolean,
 *   source?: 'api'|'offline',
 * }} day
 * @param {string} [nation=GENERAL_NATION]
 * @returns {boolean}
 */
export function isHolyDayOfObligation(day, nation = GENERAL_NATION) {
  if (!day || typeof day.dateKey !== 'string') {
    return false;
  }
  if (day.source === 'api') {
    return Boolean(day.holyDayOfObligation);
  }

  const code = normalizeNation(nation);
  const hdos = NATION_HDO[code] || NATION_HDO[GENERAL_NATION];
  const localDay = parseDateKey(day.dateKey);
  const b = computeSeasonBoundaries(localDay.getFullYear(), { nation: code });
  const monthDay = day.dateKey.slice(5);

  /** @type {string | null} */
  let feastKey = null;
  if (monthDay === '12-25') {
    feastKey = 'Christmas';
  } else if (monthDay === '01-01') {
    feastKey = 'MaryMotherOfGod';
  } else if (sameLocalDate(localDay, b.epiphany)) {
    feastKey = 'Epiphany';
  } else if (sameLocalDate(localDay, b.ascension)) {
    feastKey = 'Ascension';
  } else if (sameLocalDate(localDay, b.corpusChristi)) {
    feastKey = 'CorpusChristi';
  } else if (monthDay === '03-19') {
    feastKey = 'StJoseph';
  } else if (monthDay === '06-29') {
    feastKey = 'StsPeterPaul';
  } else if (monthDay === '08-15') {
    feastKey = 'Assumption';
  } else if (monthDay === '11-01') {
    feastKey = 'AllSaints';
  } else if (monthDay === '12-08') {
    feastKey = 'ImmaculateConception';
  }

  if (!feastKey || !hdos.has(feastKey)) {
    return false;
  }

  // USCCB 1991 Decree: In the United States, when Mary Mother of God (Jan 1),
  // Assumption (Aug 15), or All Saints (Nov 1) falls on a Saturday or Monday,
  // the precept to attend Mass is abrogated.
  if (
    code === 'US' &&
    (feastKey === 'MaryMotherOfGod' ||
      feastKey === 'Assumption' ||
      feastKey === 'AllSaints') &&
    (day.dayOfWeek === 1 || day.dayOfWeek === 6)
  ) {
    return false;
  }

  return true;
}

/**
 * Builds the list of daily notifications (fasting/abstinence and/or holy day
 * of obligation) to show for `day` given `nation` and user settings.
 *
 * @param {{
 *   dateKey: string,
 *   name: string,
 *   season: string,
 *   dayOfWeek: number,
 *   isSolemnity?: boolean,
 *   holyDayOfObligation?: boolean,
 *   source?: 'api'|'offline',
 * }} day
 * @param {string} nation
 * @param {{ fastingNoticesEnabled?: boolean, holyDayNoticesEnabled?: boolean }} settings
 * @returns {Array<{ id: string, title: string, message: string }>}
 */
export function buildDailyNotices(day, nation, settings) {
  const notices = [];
  const dateKey = day?.dateKey || localDateKey();

  if (settings?.holyDayNoticesEnabled && isHolyDayOfObligation(day, nation)) {
    notices.push({
      id: `narthex-hdo:${dateKey}`,
      title: 'Holy Day of Obligation',
      message: `Today is ${day.name}, a holy day of obligation.`,
    });
  }

  if (settings?.fastingNoticesEnabled) {
    const observance = getPenitentialObservance(day, nation);
    if (observance) {
      notices.push({
        id: `narthex-fasting:${dateKey}`,
        title: observance.label,
        message: observance.description,
      });
    }
  }

  return notices;
}
