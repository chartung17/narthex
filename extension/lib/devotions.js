// Daily devotions for the new tab page: seasonal public-domain sacred art,
// Mass Gospel / full Douay-Rheims Scripture selection, public-domain Angelus /
// Regina Caeli text, and upcoming liturgical feasts for the week.
//
// Pure functions only: no browser APIs, so this module can be unit-tested in
// Node across time zones.

import { findBibleReferences } from './bible.js';
import { addDays, localDateKey } from './dates.js';
import { resolveLiturgicalDay } from './litcal.js';
import { SEASONS } from './liturgical.js';
import { isHolyDayOfObligation } from './reminders.js';

/**
 * Seasonal sacred art metadata bundled under `extension/art/`.
 *
 * @type {Readonly<Record<string, Readonly<{ src: string, alt: string, caption: string }>>>}
 */
export const SEASONAL_ARTWORK = Object.freeze({
  [SEASONS.ADVENT]: Object.freeze({
    src: '../art/advent.webp',
    alt: 'The Annunciation by Fra Angelico (c. 1438–1445), fresco at the Convent of San Marco, Florence',
    caption: 'Fra Angelico, The Annunciation (c. 1438–1445) · Convent of San Marco, Florence',
  }),
  [SEASONS.CHRISTMAS]: Object.freeze({
    src: '../art/christmas.webp',
    alt: 'Adoration of the Shepherds by Gerard van Honthorst (1622)',
    caption: 'Gerard van Honthorst, Adoration of the Shepherds (1622) · Wallraf-Richartz Museum',
  }),
  [SEASONS.LENT]: Object.freeze({
    src: '../art/lent.webp',
    alt: 'The Agony in the Garden by Andrea Mantegna (c. 1458–1460)',
    caption: 'Andrea Mantegna, The Agony in the Garden (c. 1458–1460) · National Gallery, London',
  }),
  [SEASONS.TRIDUUM]: Object.freeze({
    src: '../art/triduum.webp',
    alt: 'The Crucifixion by Andrea Mantegna (1457–1459)',
    caption: 'Andrea Mantegna, The Crucifixion (1457–1459) · Musée du Louvre',
  }),
  [SEASONS.EASTER]: Object.freeze({
    src: '../art/easter.webp',
    alt: 'The Supper at Emmaus by Caravaggio (1601)',
    caption: 'Caravaggio, The Supper at Emmaus (1601) · National Gallery, London',
  }),
  [SEASONS.ORDINARY]: Object.freeze({
    src: '../art/ordinary.webp',
    alt: 'The Calling of Saint Matthew by Caravaggio (1599–1600)',
    caption: 'Caravaggio, The Calling of Saint Matthew (1599–1600) · San Luigi dei Francesi, Rome',
  }),
});

/**
 * Returns the bundled seasonal sacred artwork descriptor for `season`.
 *
 * @param {string} season
 * @returns {{ src: string, alt: string, caption: string }}
 */
export function getSeasonalArtwork(season) {
  return SEASONAL_ARTWORK[season] || SEASONAL_ARTWORK[SEASONS.ORDINARY];
}

/**
 * Extracts a parsed Bible reference for today's Mass Gospel from `day.readings`
 * (populated from the Liturgical Calendar API), or returns `null` when
 * unavailable.
 *
 * @param {{ readings?: { gospel?: string } | null }} day
 * @returns {{ book: string, chapter: number, startVerse: number, endVerse: number, formatted: string, rawCitation: string } | null}
 */
export function extractMassGospelRef(day) {
  const raw = day?.readings?.gospel;
  if (typeof raw !== 'string' || !raw.trim()) {
    return null;
  }
  const matches = findBibleReferences(raw);
  if (matches.length === 0) {
    return null;
  }
  const first = matches[0];
  return {
    book: first.book,
    chapter: first.chapter,
    startVerse: first.startVerse,
    endVerse: first.endVerse,
    formatted: first.formatted,
    rawCitation: raw.trim(),
  };
}

/**
 * Books drawn from when falling back to a full-Bible verse selection (when
 * today's Mass Gospel citation is not available from the calendar API).
 */
const SCRIPTURE_FALLBACK_BOOKS = Object.freeze([
  'Matthew',
  'Mark',
  'Luke',
  'John',
  'Psalms',
]);

/**
 * Deterministically selects a verse from across the full Gospels and Psalms
 * of the bundled Douay-Rheims Bible (`bibleData`) for local `date`.
 *
 * @param {Record<string, Record<string, Record<string, string>>>} bibleData
 * @param {Date} [date=new Date()]
 * @returns {{ reference: string, text: string, translation: string } | null}
 */
export function pickScriptureVerseFromBible(bibleData, date = new Date()) {
  if (!bibleData || typeof bibleData !== 'object') {
    return null;
  }

  /** @type {Array<{ book: string, chapter: string, verse: string, text: string }>} */
  const pool = [];
  for (const book of SCRIPTURE_FALLBACK_BOOKS) {
    const chapters = bibleData[book];
    if (!chapters || typeof chapters !== 'object') {
      continue;
    }
    for (const [chapter, verses] of Object.entries(chapters)) {
      if (!verses || typeof verses !== 'object') {
        continue;
      }
      for (const [verse, text] of Object.entries(verses)) {
        if (typeof text === 'string' && text.trim().length >= 35) {
          pool.push({ book, chapter, verse, text: text.trim() });
        }
      }
    }
  }

  if (pool.length === 0) {
    return null;
  }

  // FNV-1a 32-bit hash of the local date key for uniform deterministic spread.
  const key = localDateKey(date);
  let hash = 2166136261;
  for (let i = 0; i < key.length; i += 1) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const index = (hash >>> 0) % pool.length;
  const pick = pool[index];

  return {
    reference: `${pick.book} ${pick.chapter}:${pick.verse}`,
    text: pick.text,
    translation: 'Douay-Rheims',
  };
}

/**
 * Traditional public-domain Angelus and Regina Caeli prayers.
 */
const ANGELUS_PRAYER = Object.freeze({
  id: 'angelus',
  title: 'The Angelus',
  subtitle: 'Traditional prayer of the Incarnation',
  lines: Object.freeze([
    'V. The Angel of the Lord declared unto Mary.',
    'R. And she conceived of the Holy Ghost. (Hail Mary…)',
    'V. Behold the handmaid of the Lord.',
    'R. Be it done unto me according to thy word. (Hail Mary…)',
    'V. And the Word was made flesh.',
    'R. And dwelt among us. (Hail Mary…)',
    'V. Pray for us, O holy Mother of God.',
    'R. That we may be made worthy of the promises of Christ.',
    'Let us pray. Pour forth, we beseech Thee, O Lord, Thy grace into our hearts, that we to whom the Incarnation of Christ, Thy Son, was made known by the message of an angel, may by His Passion and Cross be brought to the glory of His Resurrection. Through the same Christ our Lord. Amen.',
  ]),
});

const REGINA_CAELI_PRAYER = Object.freeze({
  id: 'regina-caeli',
  title: 'Regina Caeli',
  subtitle: 'Easter Time prayer (in place of the Angelus)',
  lines: Object.freeze([
    'V. Queen of Heaven, rejoice, alleluia.',
    'R. For He whom you did merit to bear, alleluia,',
    'V. Has risen, as He said, alleluia.',
    'R. Pray for us to God, alleluia.',
    'V. Rejoice and be glad, O Virgin Mary, alleluia.',
    'R. For the Lord has truly risen, alleluia.',
    'Let us pray. O God, who gave joy to the world through the resurrection of Thy Son, our Lord Jesus Christ, grant we beseech Thee, that through the intercession of the Virgin Mary, His Mother, we may obtain the joys of everlasting life. Through the same Christ our Lord. Amen.',
  ]),
});

/**
 * Returns the public-domain seasonal prayer for `day` (Regina Caeli during
 * Easter Time, Angelus otherwise).
 *
 * @param {{ season?: string }} day
 * @returns {{ id: string, title: string, subtitle: string, lines: readonly string[] }}
 */
export function getSeasonalPrayer(day) {
  return day?.season === SEASONS.EASTER ? REGINA_CAELI_PRAYER : ANGELUS_PRAYER;
}

/**
 * Lists notable upcoming celebrations over the next `daysAhead` local days
 * (starting tomorrow) from the cached calendar or offline liturgical engine.
 *
 * @param {Date} [now=new Date()]
 * @param {import('./litcal.js').CachedCalendar | null} [cached=null]
 * @param {{ nation?: string, daysAhead?: number }} [options]
 * @returns {Array<{
 *   dateKey: string,
 *   date: Date,
 *   name: string,
 *   gradeName: string,
 *   color: string,
 *   isHolyDay: boolean,
 * }>}
 */
export function getUpcomingFeasts(
  now = new Date(),
  cached = null,
  { nation = 'GENERAL', daysAhead = 7 } = {},
) {
  const results = [];
  for (let offset = 1; offset <= daysAhead; offset += 1) {
    const d = addDays(now, offset);
    const day = resolveLiturgicalDay(d, cached, { nation });
    const isHolyDay = isHolyDayOfObligation(day, nation);
    const topCelebration = Array.isArray(day.celebrations)
      ? day.celebrations.find((c) => c && c.grade > 0)
      : null;

    // Include Sundays, Holy Days of Obligation, and any liturgical celebration
    // above a plain ferial weekday (Optional Memorial or higher).
    if (d.getDay() === 0 || isHolyDay || topCelebration) {
      const rawGrade = topCelebration?.gradeName || '';
      const cleanGrade = /precedence over solemnities/i.test(rawGrade)
        ? ''
        : rawGrade;
      results.push({
        dateKey: localDateKey(d),
        date: d,
        name: topCelebration?.name || day.name,
        gradeName: cleanGrade || (d.getDay() === 0 ? 'Sunday' : ''),
        color: day.color,
        isHolyDay,
      });
    }
  }
  return results;
}
