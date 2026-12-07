// External reading and Liturgy of the Hours URL builders, plus celebration
// presentation helpers for the new tab page.
//
// Pure functions only: no browser APIs, so this module can be unit-tested in
// Node across time zones.

import { GENERAL_NATION, normalizeNation } from './settings.js';

/**
 * Formats a local Date as "YYYYMMDD" for Universalis URLs.
 *
 * @param {Date} date
 * @returns {string}
 */
function universalisDateSegment(date) {
  const y = String(date.getFullYear()).padStart(4, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

/**
 * Formats a local Date as "MMDDYY" for USCCB daily readings URLs.
 *
 * @param {Date} date
 * @returns {string}
 */
function usccbDateSegment(date) {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const y = String(date.getFullYear() % 100).padStart(2, '0');
  return `${m}${d}${y}`;
}

/**
 * Builds the link to today's Mass readings: USCCB in the United States, and
 * Universalis elsewhere.
 *
 * @param {Date} [date=new Date()]
 * @param {string} [nation=GENERAL_NATION]
 * @returns {{ label: string, source: 'USCCB'|'Universalis', url: string }}
 */
export function dailyReadingsLink(date = new Date(), nation = GENERAL_NATION) {
  if (normalizeNation(nation) === 'US') {
    return {
      label: 'Daily Readings',
      source: 'USCCB',
      url: `https://bible.usccb.org/bible/readings/${usccbDateSegment(date)}.cfm`,
    };
  }
  return {
    label: 'Readings at Mass',
    source: 'Universalis',
    url: `https://universalis.com/${universalisDateSegment(date)}/mass.htm`,
  };
}

/**
 * URL for DivineOffice.org, which provides today's Liturgy of the Hours with
 * text and audio.
 */
export const DIVINE_OFFICE_URL = 'https://divineoffice.org/';

/**
 * Returns the canonical hour of the Liturgy of the Hours closest to the user's
 * local time of day.
 *
 * @param {Date} [date=new Date()]
 * @returns {{ id: string, name: string, latinName: string, url: string }}
 */
export function currentCanonicalHour(date = new Date()) {
  const hour = date.getHours();
  if (hour < 5) {
    return {
      id: 'readings',
      name: 'Office of Readings',
      latinName: 'Officium Lectionis',
      url: DIVINE_OFFICE_URL,
    };
  }
  if (hour < 10) {
    return {
      id: 'lauds',
      name: 'Morning Prayer',
      latinName: 'Lauds',
      url: DIVINE_OFFICE_URL,
    };
  }
  if (hour < 17) {
    return {
      id: 'daytime',
      name: 'Daytime Prayer',
      latinName: 'Sext',
      url: DIVINE_OFFICE_URL,
    };
  }
  if (hour < 21) {
    return {
      id: 'vespers',
      name: 'Evening Prayer',
      latinName: 'Vespers',
      url: DIVINE_OFFICE_URL,
    };
  }
  return {
    id: 'compline',
    name: 'Night Prayer',
    latinName: 'Compline',
    url: DIVINE_OFFICE_URL,
  };
}

/**
 * Builds the Liturgy of the Hours links pointing to DivineOffice.org.
 *
 * @returns {Array<{ id: string, name: string, latinName: string, url: string }>}
 */
export function liturgyOfTheHoursLinks() {
  return [
    {
      id: 'readings',
      name: 'Office of Readings',
      latinName: 'Officium Lectionis',
      url: DIVINE_OFFICE_URL,
    },
    {
      id: 'lauds',
      name: 'Morning Prayer',
      latinName: 'Lauds',
      url: DIVINE_OFFICE_URL,
    },
    {
      id: 'daytime',
      name: 'Daytime Prayer',
      latinName: 'Sext',
      url: DIVINE_OFFICE_URL,
    },
    {
      id: 'vespers',
      name: 'Evening Prayer',
      latinName: 'Vespers',
      url: DIVINE_OFFICE_URL,
    },
    {
      id: 'compline',
      name: 'Night Prayer',
      latinName: 'Compline',
      url: DIVINE_OFFICE_URL,
    },
  ];
}

/**
 * Builds reference links to read more about a saint or celebration on
 * New Advent (Catholic Encyclopedia) and Wikipedia.
 *
 * @param {string} name
 * @returns {Array<{ label: string, url: string }>}
 */
export function saintInfoLinks(name) {
  const cleaned = typeof name === 'string' ? name.trim() : '';
  if (!cleaned) {
    return [];
  }
  const encoded = encodeURIComponent(cleaned);
  return [
    {
      label: 'Catholic Encyclopedia',
      url: `https://www.newadvent.org/search/results.htm?q=${encoded}`,
    },
    {
      label: 'Wikipedia',
      url: `https://en.wikipedia.org/w/index.php?search=${encoded}`,
    },
  ];
}

/**
 * Separates a resolved liturgical day's celebrations into the primary title,
 * its liturgical rank label (if any), and any additional commemorations or
 * optional memorials (such as a saint commemorated on a weekday or Sunday).
 *
 * @param {{
 *   name: string,
 *   celebrations?: Array<{ name: string, grade: number, gradeName: string }>,
 * }} day
 * @returns {{
 *   primaryName: string,
 *   primaryGrade: string,
 *   commemorations: Array<{ name: string, gradeName: string }>,
 * }}
 */
/**
 * Filters out internal rubrical grade labels (such as LitCal's grade-7
 * "celebration with precedence over solemnities") that should not be shown to
 * users.
 *
 * @param {string | undefined} gradeName
 * @returns {string}
 */
function cleanGradeLabel(gradeName) {
  if (typeof gradeName !== 'string') {
    return '';
  }
  const trimmed = gradeName.trim();
  if (/precedence over solemnities/i.test(trimmed)) {
    return '';
  }
  return trimmed;
}

export function summarizeCelebrations(day) {
  const list = Array.isArray(day.celebrations) ? day.celebrations : [];
  if (list.length === 0) {
    return {
      primaryName: day.name,
      primaryGrade: '',
      commemorations: [],
    };
  }

  const [primary, ...rest] = list;
  // Filter out plain weekday entries (grade 0) from secondary commemorations
  // when a higher celebration is already primary.
  const commemorations = rest
    .filter((entry) => entry && entry.name && entry.grade > 0)
    .map((entry) => ({
      name: entry.name,
      gradeName: cleanGradeLabel(entry.gradeName),
    }));

  return {
    primaryName: primary.name || day.name,
    primaryGrade: cleanGradeLabel(primary.gradeName),
    commemorations,
  };
}
