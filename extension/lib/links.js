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
 * Builds the Liturgy of the Hours links for `date` on Universalis.
 *
 * @param {Date} [date=new Date()]
 * @returns {Array<{ id: string, name: string, latinName: string, url: string }>}
 */
export function liturgyOfTheHoursLinks(date = new Date()) {
  const seg = universalisDateSegment(date);
  return [
    {
      id: 'readings',
      name: 'Office of Readings',
      latinName: 'Officium Lectionis',
      url: `https://universalis.com/${seg}/readings.htm`,
    },
    {
      id: 'lauds',
      name: 'Morning Prayer',
      latinName: 'Lauds',
      url: `https://universalis.com/${seg}/lauds.htm`,
    },
    {
      id: 'sext',
      name: 'Midday Prayer',
      latinName: 'Sext',
      url: `https://universalis.com/${seg}/sext.htm`,
    },
    {
      id: 'vespers',
      name: 'Evening Prayer',
      latinName: 'Vespers',
      url: `https://universalis.com/${seg}/vespers.htm`,
    },
    {
      id: 'compline',
      name: 'Night Prayer',
      latinName: 'Compline',
      url: `https://universalis.com/${seg}/compline.htm`,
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
      gradeName: entry.gradeName || '',
    }));

  return {
    primaryName: primary.name || day.name,
    primaryGrade: primary.gradeName || '',
    commemorations,
  };
}
