// Offline Roman Rite liturgical calendar engine.
//
// Computes Easter, moveable feasts, season boundaries, Sundays, liturgical
// cycles, default liturgical colors, and daily Rosary mysteries entirely on
// the device. Pure functions only: no browser APIs, so this module can be
// unit-tested in Node across time zones.
//
// Primary liturgical references:
//   - UNLYC: Universal Norms on the Liturgical Year and the Calendar (1969)
//   - GIRM:  General Instruction of the Roman Missal, §346 (liturgical colors)
//   - RVM:   Pope St. John Paul II, Rosarium Virginis Mariae, §38 (2002)

import { addDays, daysBetween, localDateKey, sameLocalDate } from './dates.js';
import { GENERAL_NATION, normalizeNation } from './settings.js';

/** @typedef {'advent'|'christmas'|'lent'|'triduum'|'easter'|'ordinary'} LiturgicalSeason */
/** @typedef {'violet'|'white'|'red'|'green'|'rose'|'gold'|'black'} LiturgicalColor */

/**
 * Canonical liturgical season identifiers.
 */
export const SEASONS = Object.freeze({
  ADVENT: 'advent',
  CHRISTMAS: 'christmas',
  LENT: 'lent',
  TRIDUUM: 'triduum',
  EASTER: 'easter',
  ORDINARY: 'ordinary',
});

/**
 * Human-readable names for each liturgical season.
 */
export const SEASON_NAMES = Object.freeze({
  [SEASONS.ADVENT]: 'Advent',
  [SEASONS.CHRISTMAS]: 'Christmas Time',
  [SEASONS.LENT]: 'Lent',
  [SEASONS.TRIDUUM]: 'Easter Triduum',
  [SEASONS.EASTER]: 'Easter Time',
  [SEASONS.ORDINARY]: 'Ordinary Time',
});

/**
 * Canonical liturgical color identifiers.
 */
export const COLORS = Object.freeze({
  VIOLET: 'violet',
  WHITE: 'white',
  RED: 'red',
  GREEN: 'green',
  ROSE: 'rose',
  GOLD: 'gold',
  BLACK: 'black',
});

/**
 * Regional transfer rules for moveable solemnities (UNLYC §7).
 * Never assume one country's rules are universal: General Roman Calendar
 * defaults keep Epiphany on Jan 6, Ascension on Thursday, and Corpus Christi
 * on Thursday.
 *
 * @type {Readonly<Record<string, Readonly<{ epiphanyOnSunday: boolean, ascensionOnSunday: boolean, corpusChristiOnSunday: boolean }>>>}
 */
export const NATION_RULES = Object.freeze({
  [GENERAL_NATION]: Object.freeze({
    epiphanyOnSunday: false,
    ascensionOnSunday: false,
    corpusChristiOnSunday: false,
  }),
  CA: Object.freeze({
    epiphanyOnSunday: true,
    ascensionOnSunday: true,
    corpusChristiOnSunday: true,
  }),
  HR: Object.freeze({
    epiphanyOnSunday: false,
    ascensionOnSunday: false,
    corpusChristiOnSunday: false,
  }),
  IT: Object.freeze({
    epiphanyOnSunday: false,
    ascensionOnSunday: true,
    corpusChristiOnSunday: true,
  }),
  NL: Object.freeze({
    epiphanyOnSunday: true,
    ascensionOnSunday: false,
    corpusChristiOnSunday: true,
  }),
  US: Object.freeze({
    epiphanyOnSunday: true,
    ascensionOnSunday: true,
    corpusChristiOnSunday: true,
  }),
});

const WEEKDAY_NAMES = Object.freeze([
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
]);

/**
 * Returns the regional solemnity-transfer rules for `nation`, falling back to
 * the General Roman Calendar rules if the nation is unknown.
 *
 * @param {string} [nation=GENERAL_NATION]
 * @returns {{ epiphanyOnSunday: boolean, ascensionOnSunday: boolean, corpusChristiOnSunday: boolean }}
 */
export function getNationRules(nation = GENERAL_NATION) {
  const code = normalizeNation(nation);
  return { ...(NATION_RULES[code] || NATION_RULES[GENERAL_NATION]) };
}

/**
 * Resolves explicit transfer overrides on top of a nation's default rules.
 *
 * @param {{ nation?: string, epiphanyOnSunday?: boolean, ascensionOnSunday?: boolean, corpusChristiOnSunday?: boolean }} [options]
 * @returns {{ epiphanyOnSunday: boolean, ascensionOnSunday: boolean, corpusChristiOnSunday: boolean }}
 */
function resolveRules(options = {}) {
  const base = getNationRules(options.nation);
  return {
    epiphanyOnSunday:
      typeof options.epiphanyOnSunday === 'boolean'
        ? options.epiphanyOnSunday
        : base.epiphanyOnSunday,
    ascensionOnSunday:
      typeof options.ascensionOnSunday === 'boolean'
        ? options.ascensionOnSunday
        : base.ascensionOnSunday,
    corpusChristiOnSunday:
      typeof options.corpusChristiOnSunday === 'boolean'
        ? options.corpusChristiOnSunday
        : base.corpusChristiOnSunday,
  };
}

/**
 * Formats a positive integer as an English ordinal (e.g., 1 -> "1st", 2 -> "2nd").
 *
 * @param {number} n
 * @returns {string}
 */
function ordinal(n) {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) {
    return `${n}th`;
  }
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

/**
 * Computes Gregorian Easter Sunday for `year` using the Anonymous Gregorian
 * (Meeus/Jones/Butcher) algorithm. Valid for Gregorian calendar years (>= 1583).
 *
 * @param {number} year
 * @returns {Date} Local-midnight Date for Easter Sunday.
 */
export function computeEaster(year) {
  if (!Number.isInteger(year) || year < 1583) {
    throw new RangeError(`Gregorian Easter requires an integer year >= 1583, got ${year}`);
  }
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

/**
 * Computes the First Sunday of Advent for civil `year` (UNLYC §39–40):
 * the fourth Sunday before Christmas Day (always between Nov 27 and Dec 3).
 *
 * @param {number} year
 * @returns {Date}
 */
export function firstSundayOfAdvent(year) {
  const christmas = new Date(year, 11, 25);
  const daysBackToFourthSunday = christmas.getDay() === 0 ? 7 : christmas.getDay();
  const fourthSunday = addDays(christmas, -daysBackToFourthSunday);
  return addDays(fourthSunday, -21);
}

/**
 * Computes the key liturgical dates and season boundaries for civil `year`.
 *
 * @param {number} year
 * @param {{ nation?: string, epiphanyOnSunday?: boolean, ascensionOnSunday?: boolean, corpusChristiOnSunday?: boolean }} [options]
 * @returns {{
 *   year: number,
 *   epiphany: Date,
 *   baptismOfTheLord: Date,
 *   ordinaryTime1Start: Date,
 *   ashWednesday: Date,
 *   laetareSunday: Date,
 *   palmSunday: Date,
 *   holyThursday: Date,
 *   goodFriday: Date,
 *   holySaturday: Date,
 *   easter: Date,
 *   divineMercySunday: Date,
 *   ascension: Date,
 *   pentecost: Date,
 *   ordinaryTime2Start: Date,
 *   trinitySunday: Date,
 *   corpusChristi: Date,
 *   sacredHeart: Date,
 *   christTheKing: Date,
 *   adventStart: Date,
 *   gaudeteSunday: Date,
 *   christmas: Date,
 *   holyFamily: Date,
 * }}
 */
export function computeSeasonBoundaries(year, options = {}) {
  const rules = resolveRules(options);

  // Epiphany: Jan 6 by default, or the Sunday between Jan 2 and Jan 8 where
  // transferred (UNLYC §7, §37).
  let epiphany;
  if (rules.epiphanyOnSunday) {
    const jan2 = new Date(year, 0, 2);
    epiphany = addDays(jan2, (7 - jan2.getDay()) % 7);
  } else {
    epiphany = new Date(year, 0, 6);
  }

  // Baptism of the Lord (UNLYC §38): the Sunday after Jan 6, except where
  // Epiphany is transferred to Sunday and falls on Jan 7 or Jan 8, in which
  // case Baptism of the Lord is celebrated on the following Monday.
  let baptismOfTheLord;
  if (rules.epiphanyOnSunday && epiphany.getDate() >= 7) {
    baptismOfTheLord = addDays(epiphany, 1);
  } else {
    const jan7 = new Date(year, 0, 7);
    baptismOfTheLord = addDays(jan7, (7 - jan7.getDay()) % 7);
  }

  const ordinaryTime1Start = addDays(baptismOfTheLord, 1);

  // Lent, Triduum, and Easter Time anchored on Easter Sunday (UNLYC §18–31).
  const easter = computeEaster(year);
  const ashWednesday = addDays(easter, -46);
  const laetareSunday = addDays(easter, -21);
  const palmSunday = addDays(easter, -7);
  const holyThursday = addDays(easter, -3);
  const goodFriday = addDays(easter, -2);
  const holySaturday = addDays(easter, -1);
  const divineMercySunday = addDays(easter, 7);
  const ascension = addDays(easter, rules.ascensionOnSunday ? 42 : 39);
  const pentecost = addDays(easter, 49);
  const ordinaryTime2Start = addDays(easter, 50);

  // Moveable solemnities in Ordinary Time Part II.
  const trinitySunday = addDays(easter, 56);
  const corpusChristi = addDays(easter, rules.corpusChristiOnSunday ? 63 : 60);
  const sacredHeart = addDays(easter, 68);

  // Advent and Christmas of civil `year` (UNLYC §32–42).
  const adventStart = firstSundayOfAdvent(year);
  const christTheKing = addDays(adventStart, -7);
  const gaudeteSunday = addDays(adventStart, 14);
  const christmas = new Date(year, 11, 25);

  // Holy Family (UNLYC §35a): Sunday within the Octave of Christmas (Dec 26–31),
  // or Dec 30 if Christmas itself falls on a Sunday.
  const holyFamily =
    christmas.getDay() === 0
      ? new Date(year, 11, 30)
      : addDays(christmas, 7 - christmas.getDay());

  return {
    year,
    epiphany,
    baptismOfTheLord,
    ordinaryTime1Start,
    ashWednesday,
    laetareSunday,
    palmSunday,
    holyThursday,
    goodFriday,
    holySaturday,
    easter,
    divineMercySunday,
    ascension,
    pentecost,
    ordinaryTime2Start,
    trinitySunday,
    corpusChristi,
    sacredHeart,
    christTheKing,
    adventStart,
    gaudeteSunday,
    christmas,
    holyFamily,
  };
}

/**
 * Returns the liturgical year number and Lectionary cycles (Sunday A/B/C and
 * Weekday I/II) for `date`. A new liturgical year begins on the First Sunday
 * of Advent (UNLYC §39).
 *
 * @param {Date} [date=new Date()]
 * @returns {{ liturgicalYear: number, sundayCycle: 'A'|'B'|'C', weekdayCycle: 'I'|'II' }}
 */
export function liturgicalCycles(date = new Date()) {
  const civilYear = date.getFullYear();
  const adventStart = firstSundayOfAdvent(civilYear);
  const liturgicalYear =
    daysBetween(adventStart, date) >= 0 ? civilYear + 1 : civilYear;

  const sundayCycles = /** @type {const} */ (['C', 'A', 'B']);
  const sundayCycle = sundayCycles[liturgicalYear % 3];
  const weekdayCycle = liturgicalYear % 2 === 1 ? 'I' : 'II';

  return { liturgicalYear, sundayCycle, weekdayCycle };
}

const ROSARY_SETS = Object.freeze({
  joyful: Object.freeze({
    key: 'joyful',
    name: 'Joyful Mysteries',
    decades: Object.freeze([
      'The Annunciation',
      'The Visitation',
      'The Nativity',
      'The Presentation in the Temple',
      'The Finding in the Temple',
    ]),
  }),
  sorrowful: Object.freeze({
    key: 'sorrowful',
    name: 'Sorrowful Mysteries',
    decades: Object.freeze([
      'The Agony in the Garden',
      'The Scourging at the Pillar',
      'The Crowning with Thorns',
      'The Carrying of the Cross',
      'The Crucifixion',
    ]),
  }),
  glorious: Object.freeze({
    key: 'glorious',
    name: 'Glorious Mysteries',
    decades: Object.freeze([
      'The Resurrection',
      'The Ascension',
      'The Descent of the Holy Spirit',
      'The Assumption',
      'The Coronation of Mary',
    ]),
  }),
  luminous: Object.freeze({
    key: 'luminous',
    name: 'Luminous Mysteries',
    decades: Object.freeze([
      'The Baptism in the Jordan',
      'The Wedding at Cana',
      'The Proclamation of the Kingdom',
      'The Transfiguration',
      'The Institution of the Eucharist',
    ]),
  }),
});

/**
 * Returns the traditional Mysteries of the Rosary for the day of the week,
 * following Pope St. John Paul II, *Rosarium Virginis Mariae* §38 (2002).
 *
 * @param {Date} [date=new Date()]
 * @returns {{
 *   key: 'joyful'|'sorrowful'|'glorious'|'luminous',
 *   name: string,
 *   decades: readonly string[],
 * }}
 */
export function rosaryMysteries(date = new Date()) {
  switch (date.getDay()) {
    case 1:
    case 6:
      return ROSARY_SETS.joyful;
    case 2:
    case 5:
      return ROSARY_SETS.sorrowful;
    case 4:
      return ROSARY_SETS.luminous;
    case 0:
    case 3:
    default:
      return ROSARY_SETS.glorious;
  }
}

/**
 * Computes the offline liturgical day metadata for local calendar date `date`.
 *
 * @param {Date} [date=new Date()]
 * @param {{ nation?: string, epiphanyOnSunday?: boolean, ascensionOnSunday?: boolean, corpusChristiOnSunday?: boolean }} [options]
 * @returns {{
 *   dateKey: string,
 *   season: LiturgicalSeason,
 *   seasonName: string,
 *   week: number | null,
 *   dayOfWeek: number,
 *   isSunday: boolean,
 *   color: LiturgicalColor,
 *   name: string,
 *   liturgicalYear: number,
 *   sundayCycle: 'A'|'B'|'C',
 *   weekdayCycle: 'I'|'II',
 *   rosary: { key: 'joyful'|'sorrowful'|'glorious'|'luminous', name: string },
 * }}
 */
export function getLiturgicalDay(date = new Date(), options = {}) {
  const localDay = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const year = localDay.getFullYear();
  const dow = localDay.getDay();
  const isSunday = dow === 0;
  const weekdayName = WEEKDAY_NAMES[dow];
  const b = computeSeasonBoundaries(year, options);
  const cycles = liturgicalCycles(localDay);
  const rosary = rosaryMysteries(localDay);

  /** @type {LiturgicalSeason} */
  let season;
  /** @type {number | null} */
  let week = null;
  /** @type {LiturgicalColor} */
  let color;
  let name;

  if (daysBetween(b.christmas, localDay) >= 0) {
    // Christmas Time (Dec 25 – Dec 31), UNLYC §32–36.
    season = SEASONS.CHRISTMAS;
    color = COLORS.WHITE;
    if (sameLocalDate(localDay, b.christmas)) {
      name = 'The Nativity of the Lord (Christmas)';
    } else if (sameLocalDate(localDay, b.holyFamily)) {
      name = 'The Holy Family of Jesus, Mary and Joseph';
    } else {
      const octaveDay = daysBetween(b.christmas, localDay) + 1;
      name = `${ordinal(octaveDay)} Day within the Octave of the Nativity`;
    }
  } else if (daysBetween(b.adventStart, localDay) >= 0) {
    // Advent (1st Sunday of Advent – Dec 24), UNLYC §39–42.
    season = SEASONS.ADVENT;
    week = Math.floor(daysBetween(b.adventStart, localDay) / 7) + 1;
    // GIRM §346f: rose may be used on the 3rd Sunday of Advent (Gaudete Sunday).
    if (sameLocalDate(localDay, b.gaudeteSunday)) {
      color = COLORS.ROSE;
      name = '3rd Sunday of Advent (Gaudete Sunday)';
    } else {
      color = COLORS.VIOLET;
      name = isSunday
        ? `${ordinal(week)} Sunday of Advent`
        : `${weekdayName} of the ${ordinal(week)} Week of Advent`;
    }
  } else if (daysBetween(localDay, b.baptismOfTheLord) >= 0) {
    // Christmas Time (Jan 1 – Baptism of the Lord), UNLYC §32–38.
    season = SEASONS.CHRISTMAS;
    color = COLORS.WHITE;
    if (localDay.getMonth() === 0 && localDay.getDate() === 1) {
      name = 'Solemnity of Mary, the Holy Mother of God';
    } else if (sameLocalDate(localDay, b.epiphany)) {
      name = 'The Epiphany of the Lord';
    } else if (sameLocalDate(localDay, b.baptismOfTheLord)) {
      name = 'The Baptism of the Lord';
    } else if (isSunday) {
      name = '2nd Sunday after the Nativity';
    } else {
      name = `${weekdayName} of Christmas Time`;
    }
  } else if (daysBetween(localDay, b.ashWednesday) > 0) {
    // Ordinary Time, Part I (day after Baptism of the Lord – Tuesday before Ash Wednesday).
    season = SEASONS.ORDINARY;
    color = COLORS.GREEN;
    const week1Sunday =
      b.baptismOfTheLord.getDay() === 0
        ? b.baptismOfTheLord
        : addDays(b.baptismOfTheLord, -1);
    week = Math.floor(daysBetween(week1Sunday, localDay) / 7) + 1;
    name = isSunday
      ? `${ordinal(week)} Sunday in Ordinary Time`
      : `${weekdayName} of the ${ordinal(week)} Week in Ordinary Time`;
  } else if (daysBetween(localDay, b.holyThursday) > 0) {
    // Lent (Ash Wednesday – Wednesday of Holy Week), UNLYC §27–31.
    season = SEASONS.LENT;
    const firstSundayOfLent = addDays(b.ashWednesday, 4);
    if (sameLocalDate(localDay, b.ashWednesday)) {
      week = 0;
      color = COLORS.VIOLET;
      name = 'Ash Wednesday';
    } else if (daysBetween(localDay, firstSundayOfLent) > 0) {
      week = 0;
      color = COLORS.VIOLET;
      name = `${weekdayName} after Ash Wednesday`;
    } else if (sameLocalDate(localDay, b.laetareSunday)) {
      // GIRM §346f: rose may be used on the 4th Sunday of Lent (Laetare Sunday).
      week = 4;
      color = COLORS.ROSE;
      name = '4th Sunday of Lent (Laetare Sunday)';
    } else if (sameLocalDate(localDay, b.palmSunday)) {
      // GIRM §346b: red on Palm Sunday of the Passion of the Lord.
      week = 6;
      color = COLORS.RED;
      name = 'Palm Sunday of the Passion of the Lord';
    } else if (daysBetween(b.palmSunday, localDay) > 0) {
      week = 6;
      color = COLORS.VIOLET;
      name = `${weekdayName} of Holy Week`;
    } else {
      week = Math.floor(daysBetween(firstSundayOfLent, localDay) / 7) + 1;
      color = COLORS.VIOLET;
      name = isSunday
        ? `${ordinal(week)} Sunday of Lent`
        : `${weekdayName} of the ${ordinal(week)} Week of Lent`;
    }
  } else if (daysBetween(localDay, b.easter) > 0) {
    // Easter Triduum (Holy Thursday – Holy Saturday), UNLYC §19.
    season = SEASONS.TRIDUUM;
    week = null;
    if (sameLocalDate(localDay, b.holyThursday)) {
      color = COLORS.WHITE;
      name = "Thursday of the Lord's Supper (Holy Thursday)";
    } else if (sameLocalDate(localDay, b.goodFriday)) {
      // GIRM §346b: red on Good Friday.
      color = COLORS.RED;
      name = 'Friday of the Passion of the Lord (Good Friday)';
    } else {
      color = COLORS.VIOLET;
      name = 'Holy Saturday';
    }
  } else if (daysBetween(localDay, b.pentecost) >= 0) {
    // Easter Time (Easter Sunday – Pentecost Sunday, 50 days), UNLYC §22–26.
    season = SEASONS.EASTER;
    const daysSinceEaster = daysBetween(b.easter, localDay);
    week = Math.floor(daysSinceEaster / 7) + 1;
    if (sameLocalDate(localDay, b.easter)) {
      color = COLORS.WHITE;
      name = 'Easter Sunday of the Resurrection of the Lord';
    } else if (sameLocalDate(localDay, b.pentecost)) {
      // GIRM §346b: red on Pentecost Sunday.
      color = COLORS.RED;
      name = 'Pentecost Sunday';
    } else if (sameLocalDate(localDay, b.ascension)) {
      color = COLORS.WHITE;
      name = 'The Ascension of the Lord';
    } else if (sameLocalDate(localDay, b.divineMercySunday)) {
      color = COLORS.WHITE;
      name = '2nd Sunday of Easter (Divine Mercy Sunday)';
    } else if (daysSinceEaster < 7) {
      color = COLORS.WHITE;
      name = `${weekdayName} within the Octave of Easter`;
    } else {
      color = COLORS.WHITE;
      name = isSunday
        ? `${ordinal(week)} Sunday of Easter`
        : `${weekdayName} of the ${ordinal(week)} Week of Easter`;
    }
  } else {
    // Ordinary Time, Part II (Monday after Pentecost – Saturday after Christ the King).
    // Weeks are numbered backward from Week 34 (Christ the King), UNLYC §44.
    season = SEASONS.ORDINARY;
    const weekSunday = addDays(localDay, -dow);
    const weeksBeforeChristTheKing = Math.round(
      daysBetween(weekSunday, b.christTheKing) / 7,
    );
    week = 34 - weeksBeforeChristTheKing;

    if (sameLocalDate(localDay, b.trinitySunday)) {
      color = COLORS.WHITE;
      name = 'The Most Holy Trinity';
    } else if (sameLocalDate(localDay, b.corpusChristi)) {
      color = COLORS.WHITE;
      name = 'The Most Holy Body and Blood of Christ';
    } else if (sameLocalDate(localDay, b.sacredHeart)) {
      color = COLORS.WHITE;
      name = 'The Most Sacred Heart of Jesus';
    } else if (sameLocalDate(localDay, b.christTheKing)) {
      color = COLORS.WHITE;
      name = 'Our Lord Jesus Christ, King of the Universe';
    } else {
      color = COLORS.GREEN;
      name = isSunday
        ? `${ordinal(week)} Sunday in Ordinary Time`
        : `${weekdayName} of the ${ordinal(week)} Week in Ordinary Time`;
    }
  }

  const dateKey = localDateKey(localDay);
  const monthDay = dateKey.slice(5);
  // Fixed solemnities of the General Roman Calendar (UNLYC Table of Liturgical
  // Days, §3): Jan 1, Mar 19, Mar 25, Jun 24, Jun 29, Aug 15, Nov 1, Dec 8, Dec 25.
  // Excludes Holy Week and Easter Octave where solemnities are transferred.
  const FIXED_SOLEMNITY_DATES = new Set([
    '01-01',
    '03-19',
    '03-25',
    '06-24',
    '06-29',
    '08-15',
    '11-01',
    '12-08',
    '12-25',
  ]);
  const inHolyWeekOrEasterOctave =
    daysBetween(b.palmSunday, localDay) >= 0 &&
    daysBetween(localDay, addDays(b.easter, 7)) > 0;

  const isMoveableSolemnity =
    sameLocalDate(localDay, b.epiphany) ||
    sameLocalDate(localDay, b.easter) ||
    sameLocalDate(localDay, b.ascension) ||
    sameLocalDate(localDay, b.pentecost) ||
    sameLocalDate(localDay, b.trinitySunday) ||
    sameLocalDate(localDay, b.corpusChristi) ||
    sameLocalDate(localDay, b.sacredHeart) ||
    sameLocalDate(localDay, b.christTheKing);

  const isSolemnity =
    isMoveableSolemnity ||
    (!inHolyWeekOrEasterOctave &&
      !isSunday &&
      FIXED_SOLEMNITY_DATES.has(monthDay)) ||
    monthDay === '01-01' ||
    monthDay === '12-25';

  return {
    dateKey,
    season,
    seasonName: SEASON_NAMES[season],
    week,
    dayOfWeek: dow,
    isSunday,
    isSolemnity,
    color,
    name,
    liturgicalYear: cycles.liturgicalYear,
    sundayCycle: cycles.sundayCycle,
    weekdayCycle: cycles.weekdayCycle,
    rosary,
  };
}
