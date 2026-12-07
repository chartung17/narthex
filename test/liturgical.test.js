import { test } from 'node:test';
import assert from 'node:assert/strict';

import { addDays, localDateKey } from '../extension/lib/dates.js';
import {
  COLORS,
  SEASONS,
  computeEaster,
  computeSeasonBoundaries,
  firstSundayOfAdvent,
  getLiturgicalDay,
  getNationRules,
  liturgicalCycles,
  rosaryMysteries,
} from '../extension/lib/liturgical.js';

test('computeEaster matches known Gregorian Easter dates including extremes', () => {
  const known = [
    [1818, '1818-03-22'], // earliest possible Easter
    [1943, '1943-04-25'], // latest possible Easter
    [2022, '2022-04-17'],
    [2023, '2023-04-09'],
    [2024, '2024-03-31'],
    [2025, '2025-04-20'],
    [2026, '2026-04-05'],
    [2027, '2027-03-28'],
    [2028, '2028-04-16'],
    [2038, '2038-04-25'], // next latest possible Easter
    [2285, '2285-03-22'], // next earliest possible Easter
  ];
  for (const [year, expected] of known) {
    const easter = computeEaster(year);
    assert.equal(localDateKey(easter), expected, `Easter ${year}`);
    assert.equal(easter.getDay(), 0, `Easter ${year} must be a Sunday`);
  }
});

test('computeEaster rejects pre-Gregorian or non-integer years', () => {
  assert.throws(() => computeEaster(1582), RangeError);
  assert.throws(() => computeEaster(2026.5), RangeError);
});

test('firstSundayOfAdvent handles all Christmas weekday positions (UNLYC §39–40)', () => {
  assert.equal(localDateKey(firstSundayOfAdvent(2022)), '2022-11-27'); // Dec 25 = Sun
  assert.equal(localDateKey(firstSundayOfAdvent(2023)), '2023-12-03'); // Dec 25 = Mon
  assert.equal(localDateKey(firstSundayOfAdvent(2024)), '2024-12-01'); // Dec 25 = Wed
  assert.equal(localDateKey(firstSundayOfAdvent(2025)), '2025-11-30'); // Dec 25 = Thu
  assert.equal(localDateKey(firstSundayOfAdvent(2026)), '2026-11-29'); // Dec 25 = Fri
});

test('computeSeasonBoundaries handles Epiphany and Baptism of the Lord (UNLYC §37–38)', () => {
  // 2024: Jan 7 is Sunday.
  // General Roman Calendar: Epiphany Jan 6 (Sat), Baptism of the Lord Jan 7 (Sun).
  const gen2024 = computeSeasonBoundaries(2024, { nation: 'GENERAL' });
  assert.equal(localDateKey(gen2024.epiphany), '2024-01-06');
  assert.equal(localDateKey(gen2024.baptismOfTheLord), '2024-01-07');
  assert.equal(localDateKey(gen2024.ordinaryTime1Start), '2024-01-08');

  // US (Epiphany transferred to Sunday): Epiphany Jan 7 (Sun), Baptism Jan 8 (Mon).
  const us2024 = computeSeasonBoundaries(2024, { nation: 'US' });
  assert.equal(localDateKey(us2024.epiphany), '2024-01-07');
  assert.equal(localDateKey(us2024.baptismOfTheLord), '2024-01-08');
  assert.equal(localDateKey(us2024.ordinaryTime1Start), '2024-01-09');

  // 2023: Jan 8 is Sunday. US Epiphany Jan 8 (Sun), Baptism Jan 9 (Mon).
  const us2023 = computeSeasonBoundaries(2023, { nation: 'US' });
  assert.equal(localDateKey(us2023.epiphany), '2023-01-08');
  assert.equal(localDateKey(us2023.baptismOfTheLord), '2023-01-09');

  // 2026: Jan 4 is Sunday. US Epiphany Jan 4 (Sun), Baptism Jan 11 (Sun).
  const us2026 = computeSeasonBoundaries(2026, { nation: 'US' });
  assert.equal(localDateKey(us2026.epiphany), '2026-01-04');
  assert.equal(localDateKey(us2026.baptismOfTheLord), '2026-01-11');
});

test('computeSeasonBoundaries handles Holy Family when Christmas is Sunday (UNLYC §35a)', () => {
  // 2022: Dec 25 is Sunday -> Holy Family is Friday Dec 30.
  assert.equal(localDateKey(computeSeasonBoundaries(2022).holyFamily), '2022-12-30');
  // 2026: Dec 25 is Friday -> Holy Family is Sunday Dec 27.
  assert.equal(localDateKey(computeSeasonBoundaries(2026).holyFamily), '2026-12-27');
});

test('computeSeasonBoundaries applies nation-specific Ascension and Corpus Christi transfers', () => {
  // 2026 Easter = April 5.
  const gen = computeSeasonBoundaries(2026, { nation: 'GENERAL' });
  assert.equal(localDateKey(gen.ascension), '2026-05-14'); // Thursday
  assert.equal(localDateKey(gen.corpusChristi), '2026-06-04'); // Thursday

  const us = computeSeasonBoundaries(2026, { nation: 'US' });
  assert.equal(localDateKey(us.ascension), '2026-05-17'); // Sunday
  assert.equal(localDateKey(us.corpusChristi), '2026-06-07'); // Sunday

  // Netherlands: Epiphany Sun, Ascension Thu, Corpus Christi Sun.
  const nl = computeSeasonBoundaries(2026, { nation: 'NL' });
  assert.equal(localDateKey(nl.epiphany), '2026-01-04');
  assert.equal(localDateKey(nl.ascension), '2026-05-14');
  assert.equal(localDateKey(nl.corpusChristi), '2026-06-07');
});

test('getNationRules falls back to General Roman Calendar for unknown codes', () => {
  assert.deepEqual(getNationRules('ZZ'), getNationRules('GENERAL'));
});

test('liturgicalCycles transitions on the First Sunday of Advent', () => {
  // 2026 First Sunday of Advent is Nov 29, 2026.
  assert.deepEqual(liturgicalCycles(new Date(2026, 10, 28)), {
    liturgicalYear: 2026,
    sundayCycle: 'A',
    weekdayCycle: 'II',
  });
  assert.deepEqual(liturgicalCycles(new Date(2026, 10, 29)), {
    liturgicalYear: 2027,
    sundayCycle: 'B',
    weekdayCycle: 'I',
  });
});

test('rosaryMysteries returns the daily mysteries (Rosarium Virginis Mariae §38)', () => {
  // 2026-12-06 is Sunday.
  const expected = [
    'glorious',  // Sun
    'joyful',    // Mon
    'sorrowful', // Tue
    'glorious',  // Wed
    'luminous',  // Thu
    'sorrowful', // Fri
    'joyful',    // Sat
  ];
  for (let i = 0; i < 7; i += 1) {
    const day = new Date(2026, 11, 6 + i);
    const mysteries = rosaryMysteries(day);
    assert.equal(mysteries.key, expected[i]);
    assert.equal(mysteries.decades.length, 5);
  }
});

test('getLiturgicalDay returns accurate seasons, weeks, and colors across 2026', () => {
  // Christmas Time (Jan 1)
  const jan1 = getLiturgicalDay(new Date(2026, 0, 1));
  assert.equal(jan1.season, SEASONS.CHRISTMAS);
  assert.equal(jan1.color, COLORS.WHITE);

  // Ordinary Time Part I (2nd Sunday in Ordinary Time: Jan 18, 2026)
  const ot2 = getLiturgicalDay(new Date(2026, 0, 18));
  assert.equal(ot2.season, SEASONS.ORDINARY);
  assert.equal(ot2.week, 2);
  assert.equal(ot2.color, COLORS.GREEN);
  assert.equal(ot2.name, '2nd Sunday in Ordinary Time');

  // Ash Wednesday (Feb 18, 2026)
  const ash = getLiturgicalDay(new Date(2026, 1, 18));
  assert.equal(ash.season, SEASONS.LENT);
  assert.equal(ash.color, COLORS.VIOLET);
  assert.equal(ash.name, 'Ash Wednesday');

  // Laetare Sunday (4th Sunday of Lent: Mar 15, 2026) -> rose
  const laetare = getLiturgicalDay(new Date(2026, 2, 15));
  assert.equal(laetare.season, SEASONS.LENT);
  assert.equal(laetare.week, 4);
  assert.equal(laetare.color, COLORS.ROSE);

  // Palm Sunday (Mar 29, 2026) -> red
  const palm = getLiturgicalDay(new Date(2026, 2, 29));
  assert.equal(palm.season, SEASONS.LENT);
  assert.equal(palm.color, COLORS.RED);

  // Easter Triduum (Apr 2–4, 2026)
  assert.equal(getLiturgicalDay(new Date(2026, 3, 2)).season, SEASONS.TRIDUUM);
  assert.equal(getLiturgicalDay(new Date(2026, 3, 2)).color, COLORS.WHITE);
  assert.equal(getLiturgicalDay(new Date(2026, 3, 3)).season, SEASONS.TRIDUUM);
  assert.equal(getLiturgicalDay(new Date(2026, 3, 3)).color, COLORS.RED);
  assert.equal(getLiturgicalDay(new Date(2026, 3, 4)).season, SEASONS.TRIDUUM);
  assert.equal(getLiturgicalDay(new Date(2026, 3, 4)).color, COLORS.VIOLET);

  // Easter Sunday (Apr 5, 2026) -> white
  const easter = getLiturgicalDay(new Date(2026, 3, 5));
  assert.equal(easter.season, SEASONS.EASTER);
  assert.equal(easter.week, 1);
  assert.equal(easter.color, COLORS.WHITE);

  // Pentecost Sunday (May 24, 2026) -> red
  const pentecost = getLiturgicalDay(new Date(2026, 4, 24));
  assert.equal(pentecost.season, SEASONS.EASTER);
  assert.equal(pentecost.color, COLORS.RED);

  // Ordinary Time Part II resumes Monday after Pentecost (May 25, 2026) -> Week 8
  const afterPentecost = getLiturgicalDay(new Date(2026, 4, 25));
  assert.equal(afterPentecost.season, SEASONS.ORDINARY);
  assert.equal(afterPentecost.week, 8);
  assert.equal(afterPentecost.color, COLORS.GREEN);

  // Christ the King (Nov 22, 2026) -> Week 34, white
  const ctk = getLiturgicalDay(new Date(2026, 10, 22));
  assert.equal(ctk.season, SEASONS.ORDINARY);
  assert.equal(ctk.week, 34);
  assert.equal(ctk.color, COLORS.WHITE);

  // Gaudete Sunday (3rd Sunday of Advent: Dec 13, 2026) -> rose
  const gaudete = getLiturgicalDay(new Date(2026, 11, 13));
  assert.equal(gaudete.season, SEASONS.ADVENT);
  assert.equal(gaudete.week, 3);
  assert.equal(gaudete.color, COLORS.ROSE);

  // Christmas Day (Dec 25, 2026) -> white, solemnity
  const xmas = getLiturgicalDay(new Date(2026, 11, 25));
  assert.equal(xmas.season, SEASONS.CHRISTMAS);
  assert.equal(xmas.color, COLORS.WHITE);
  assert.equal(xmas.isSolemnity, true);

  // Non-solemnity days
  assert.equal(ash.isSolemnity, false);
  assert.equal(gaudete.isSolemnity, false);
  assert.equal(afterPentecost.isSolemnity, false);
  assert.equal(easter.isSolemnity, true);
  assert.equal(pentecost.isSolemnity, true);
  assert.equal(ctk.isSolemnity, true);
});

test('getLiturgicalDay numbers Ordinary Time Week 1 accurately when Baptism is on Monday', () => {
  // 2024 US: Epiphany Sun Jan 7, Baptism Mon Jan 8, OT Week 1 starts Tue Jan 9.
  const tue = getLiturgicalDay(new Date(2024, 0, 9), { nation: 'US' });
  assert.equal(tue.season, SEASONS.ORDINARY);
  assert.equal(tue.week, 1);

  const sun2 = getLiturgicalDay(new Date(2024, 0, 14), { nation: 'US' });
  assert.equal(sun2.season, SEASONS.ORDINARY);
  assert.equal(sun2.week, 2);
});

test('getLiturgicalDay produces valid output for every day of a leap year and common year', () => {
  const validSeasons = new Set(Object.values(SEASONS));
  const validColors = new Set(Object.values(COLORS));

  for (const year of [2024, 2026]) {
    let cur = new Date(year, 0, 1);
    while (cur.getFullYear() === year) {
      const info = getLiturgicalDay(cur, { nation: 'US' });
      assert.ok(validSeasons.has(info.season), `valid season on ${info.dateKey}`);
      assert.ok(validColors.has(info.color), `valid color on ${info.dateKey}`);
      assert.ok(info.name.length > 0, `non-empty name on ${info.dateKey}`);
      assert.equal(info.dateKey, localDateKey(cur));
      cur = addDays(cur, 1);
    }
  }
});
