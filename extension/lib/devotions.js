// Daily devotions for the new tab page: seasonal sacred art, daily Douay-Rheims
// Scripture verse selection, public-domain Angelus / Regina Caeli text, and
// upcoming liturgical feasts for the week.
//
// Pure functions only: no browser APIs, so this module can be unit-tested in
// Node across time zones.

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
 * Curated Catholic Scripture references (all present in the bundled
 * public-domain Douay-Rheims Bible, using Douay-Rheims numbering where Psalms
 * differ).
 *
 * @type {readonly Array<{ book: string, chapter: number, startVerse: number, endVerse: number, label: string }>}
 */
export const DAILY_VERSE_REFS = Object.freeze([
  { book: 'John', chapter: 1, startVerse: 1, endVerse: 5, label: 'John 1:1–5' },
  { book: 'John', chapter: 3, startVerse: 16, endVerse: 17, label: 'John 3:16–17' },
  { book: 'John', chapter: 6, startVerse: 35, endVerse: 35, label: 'John 6:35' },
  { book: 'John', chapter: 8, startVerse: 12, endVerse: 12, label: 'John 8:12' },
  { book: 'John', chapter: 10, startVerse: 11, endVerse: 11, label: 'John 10:11' },
  { book: 'John', chapter: 14, startVerse: 6, endVerse: 6, label: 'John 14:6' },
  { book: 'John', chapter: 14, startVerse: 27, endVerse: 27, label: 'John 14:27' },
  { book: 'John', chapter: 15, startVerse: 5, endVerse: 5, label: 'John 15:5' },
  { book: 'John', chapter: 15, startVerse: 12, endVerse: 13, label: 'John 15:12–13' },
  { book: 'Matthew', chapter: 5, startVerse: 3, endVerse: 8, label: 'Matthew 5:3–8' },
  { book: 'Matthew', chapter: 6, startVerse: 33, endVerse: 34, label: 'Matthew 6:33–34' },
  { book: 'Matthew', chapter: 7, startVerse: 7, endVerse: 8, label: 'Matthew 7:7–8' },
  { book: 'Matthew', chapter: 11, startVerse: 28, endVerse: 30, label: 'Matthew 11:28–30' },
  { book: 'Matthew', chapter: 16, startVerse: 18, endVerse: 19, label: 'Matthew 16:18–19' },
  { book: 'Matthew', chapter: 28, startVerse: 19, endVerse: 20, label: 'Matthew 28:19–20' },
  { book: 'Luke', chapter: 1, startVerse: 38, endVerse: 38, label: 'Luke 1:38' },
  { book: 'Luke', chapter: 1, startVerse: 46, endVerse: 49, label: 'Luke 1:46–49' },
  { book: 'Luke', chapter: 6, startVerse: 36, endVerse: 38, label: 'Luke 6:36–38' },
  { book: 'Luke', chapter: 9, startVerse: 23, endVerse: 24, label: 'Luke 9:23–24' },
  { book: 'Romans', chapter: 8, startVerse: 28, endVerse: 28, label: 'Romans 8:28' },
  { book: 'Romans', chapter: 8, startVerse: 38, endVerse: 39, label: 'Romans 8:38–39' },
  { book: 'Romans', chapter: 12, startVerse: 1, endVerse: 2, label: 'Romans 12:1–2' },
  { book: 'Romans', chapter: 12, startVerse: 12, endVerse: 12, label: 'Romans 12:12' },
  { book: '1 Corinthians', chapter: 13, startVerse: 4, endVerse: 7, label: '1 Corinthians 13:4–7' },
  { book: '1 Corinthians', chapter: 13, startVerse: 13, endVerse: 13, label: '1 Corinthians 13:13' },
  { book: '2 Corinthians', chapter: 12, startVerse: 9, endVerse: 9, label: '2 Corinthians 12:9' },
  { book: 'Galatians', chapter: 2, startVerse: 20, endVerse: 20, label: 'Galatians 2:20' },
  { book: 'Ephesians', chapter: 2, startVerse: 8, endVerse: 10, label: 'Ephesians 2:8–10' },
  { book: 'Philippians', chapter: 4, startVerse: 6, endVerse: 7, label: 'Philippians 4:6–7' },
  { book: 'Philippians', chapter: 4, startVerse: 13, endVerse: 13, label: 'Philippians 4:13' },
  { book: 'Colossians', chapter: 3, startVerse: 12, endVerse: 14, label: 'Colossians 3:12–14' },
  { book: '1 Thessalonians', chapter: 5, startVerse: 16, endVerse: 18, label: '1 Thessalonians 5:16–18' },
  { book: 'Hebrews', chapter: 11, startVerse: 1, endVerse: 1, label: 'Hebrews 11:1' },
  { book: 'Hebrews', chapter: 13, startVerse: 8, endVerse: 8, label: 'Hebrews 13:8' },
  { book: 'James', chapter: 1, startVerse: 5, endVerse: 5, label: 'James 1:5' },
  { book: '1 Peter', chapter: 5, startVerse: 6, endVerse: 7, label: '1 Peter 5:6–7' },
  { book: '1 John', chapter: 4, startVerse: 7, endVerse: 8, label: '1 John 4:7–8' },
  { book: 'Psalms', chapter: 22, startVerse: 1, endVerse: 3, label: 'Psalm 22 (23):1–3' },
  { book: 'Psalms', chapter: 26, startVerse: 1, endVerse: 1, label: 'Psalm 26 (27):1' },
  { book: 'Psalms', chapter: 33, startVerse: 9, endVerse: 9, label: 'Psalm 33 (34):9' },
  { book: 'Psalms', chapter: 45, startVerse: 11, endVerse: 11, label: 'Psalm 45 (46):11' },
  { book: 'Psalms', chapter: 50, startVerse: 12, endVerse: 12, label: 'Psalm 50 (51):12' },
  { book: 'Psalms', chapter: 90, startVerse: 1, endVerse: 2, label: 'Psalm 90 (91):1–2' },
  { book: 'Psalms', chapter: 118, startVerse: 105, endVerse: 105, label: 'Psalm 118 (119):105' },
  { book: 'Psalms', chapter: 120, startVerse: 1, endVerse: 2, label: 'Psalm 120 (121):1–2' },
  { book: 'Proverbs', chapter: 3, startVerse: 5, endVerse: 6, label: 'Proverbs 3:5–6' },
  { book: 'Wisdom', chapter: 3, startVerse: 1, endVerse: 3, label: 'Wisdom 3:1–3' },
  { book: 'Sirach', chapter: 2, startVerse: 1, endVerse: 2, label: 'Sirach 2:1–2' },
  { book: 'Isaiah', chapter: 40, startVerse: 31, endVerse: 31, label: 'Isaiah 40:31' },
  { book: 'Isaiah', chapter: 41, startVerse: 10, endVerse: 10, label: 'Isaiah 41:10' },
  { book: 'Jeremiah', chapter: 29, startVerse: 11, endVerse: 12, label: 'Jeremiah 29:11–12' },
  { book: 'Micah', chapter: 6, startVerse: 8, endVerse: 8, label: 'Micah 6:8' },
]);

/**
 * Picks a deterministic daily Scripture reference for local `date`.
 *
 * @param {Date} [date=new Date()]
 * @returns {{ book: string, chapter: number, startVerse: number, endVerse: number, label: string }}
 */
export function getDailyVerseRef(date = new Date()) {
  const startOfYear = new Date(date.getFullYear(), 0, 1);
  const dayOfYear = Math.floor(
    (new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime() -
      startOfYear.getTime()) /
      86_400_000,
  );
  const index =
    ((dayOfYear + date.getFullYear()) % DAILY_VERSE_REFS.length +
      DAILY_VERSE_REFS.length) %
    DAILY_VERSE_REFS.length;
  return DAILY_VERSE_REFS[index];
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
      results.push({
        dateKey: localDateKey(d),
        date: d,
        name: topCelebration?.name || day.name,
        gradeName: topCelebration?.gradeName || (d.getDay() === 0 ? 'Sunday' : ''),
        color: day.color,
        isHolyDay,
      });
    }
  }
  return results;
}
