import { test } from 'node:test';
import assert from 'node:assert/strict';

import { localDateKey } from '../extension/lib/dates.js';
import { getLiturgicalDay } from '../extension/lib/liturgical.js';
import {
  DEFAULT_ANGELUS_TIMES,
  buildAngelusNotification,
  buildDailyNotices,
  buildDivineMercyNotification,
  getPenitentialObservance,
  isHolyDayOfObligation,
  isReginaCaeliSeason,
  nextLocalOccurrence,
  normalizeTimeList,
  parseTimeOfDay,
} from '../extension/lib/reminders.js';

test('parseTimeOfDay and normalizeTimeList validate, deduplicate, and sort HH:MM times', () => {
  assert.deepEqual(parseTimeOfDay('06:00'), { hours: 6, minutes: 0 });
  assert.deepEqual(parseTimeOfDay('23:59'), { hours: 23, minutes: 59 });
  assert.equal(parseTimeOfDay('24:00'), null);
  assert.equal(parseTimeOfDay('6:00'), null);
  assert.equal(parseTimeOfDay('not-a-time'), null);

  assert.deepEqual(normalizeTimeList(['18:00', '06:00', '18:00', 'bad', '12:00']), [
    '06:00',
    '12:00',
    '18:00',
  ]);
  assert.deepEqual(normalizeTimeList(undefined), [...DEFAULT_ANGELUS_TIMES]);
});

test('nextLocalOccurrence schedules today if still ahead, otherwise tomorrow in local time', () => {
  const morning = new Date(2026, 11, 6, 9, 30, 0);
  const noon = nextLocalOccurrence('12:00', morning);
  assert.equal(localDateKey(noon), '2026-12-06');
  assert.equal(noon.getHours(), 12);
  assert.equal(noon.getMinutes(), 0);

  const alreadyPassed = nextLocalOccurrence('06:00', morning);
  assert.equal(localDateKey(alreadyPassed), '2026-12-07');
  assert.equal(alreadyPassed.getHours(), 6);

  // Exactly at the target time moves to tomorrow.
  const exact = nextLocalOccurrence('12:00', new Date(2026, 11, 6, 12, 0, 0));
  assert.equal(localDateKey(exact), '2026-12-07');

  assert.throws(() => nextLocalOccurrence('99:99', morning), RangeError);
});

test('buildAngelusNotification switches to Regina Caeli during Easter Time', () => {
  const adventDay = getLiturgicalDay(new Date(2026, 11, 6));
  assert.equal(isReginaCaeliSeason(adventDay), false);
  assert.equal(buildAngelusNotification(adventDay).title, 'The Angelus');

  const easterSunday = getLiturgicalDay(new Date(2026, 3, 5));
  assert.equal(isReginaCaeliSeason(easterSunday), true);
  assert.equal(buildAngelusNotification(easterSunday).title, 'Regina Caeli');

  const pentecost = getLiturgicalDay(new Date(2026, 4, 24));
  assert.equal(isReginaCaeliSeason(pentecost), true);
  assert.equal(buildAngelusNotification(pentecost).title, 'Regina Caeli');

  // Monday after Pentecost returns to Ordinary Time -> Angelus.
  const afterPentecost = getLiturgicalDay(new Date(2026, 4, 25));
  assert.equal(isReginaCaeliSeason(afterPentecost), false);
  assert.equal(buildAngelusNotification(afterPentecost).title, 'The Angelus');
});

test('buildDivineMercyNotification returns 3 p.m. reminder content', () => {
  const notice = buildDivineMercyNotification();
  assert.match(notice.title, /3:00/);
  assert.match(notice.message, /Divine Mercy/);
});

test('getPenitentialObservance handles Ash Wednesday, Good Friday, Lenten Fridays, and solemnities on Friday (CIC c. 1251)', () => {
  // Ash Wednesday 2026 (Feb 18) -> fasting and abstinence
  const ash = getLiturgicalDay(new Date(2026, 1, 18));
  assert.equal(getPenitentialObservance(ash, 'US')?.type, 'fast-and-abstinence');

  // Good Friday 2026 (Apr 3) -> fasting and abstinence
  const goodFriday = getLiturgicalDay(new Date(2026, 3, 3));
  assert.equal(getPenitentialObservance(goodFriday, 'US')?.type, 'fast-and-abstinence');

  // Friday in Lent (Feb 20, 2026) -> abstinence
  const lentFriday = getLiturgicalDay(new Date(2026, 1, 20));
  assert.equal(getPenitentialObservance(lentFriday, 'US')?.type, 'abstinence');

  // Friday outside Lent (Jul 10, 2026) -> friday-penance in US, abstinence in GENERAL
  const ordinaryFriday = getLiturgicalDay(new Date(2026, 6, 10));
  assert.equal(getPenitentialObservance(ordinaryFriday, 'US')?.type, 'friday-penance');
  assert.equal(getPenitentialObservance(ordinaryFriday, 'GENERAL')?.type, 'abstinence');

  // Solemnity on a Friday (Most Sacred Heart of Jesus, Jun 12, 2026; Christmas, Dec 25, 2026) -> exempt (null)
  const sacredHeart = getLiturgicalDay(new Date(2026, 5, 12));
  assert.equal(sacredHeart.dayOfWeek, 5);
  assert.equal(sacredHeart.isSolemnity, true);
  assert.equal(getPenitentialObservance(sacredHeart, 'US'), null);

  const christmas2026 = getLiturgicalDay(new Date(2026, 11, 25));
  assert.equal(christmas2026.dayOfWeek, 5);
  assert.equal(getPenitentialObservance(christmas2026, 'GENERAL'), null);

  // Ordinary Wednesday -> null
  assert.equal(getPenitentialObservance(getLiturgicalDay(new Date(2026, 6, 8)), 'US'), null);
});

test('isHolyDayOfObligation respects national rules and USCCB Saturday/Monday abrogation', () => {
  // Immaculate Conception (Dec 8, 2026 = Tuesday): HDO in US and IT, not in CA.
  const dec8 = getLiturgicalDay(new Date(2026, 11, 8));
  assert.equal(isHolyDayOfObligation(dec8, 'US'), true);
  assert.equal(isHolyDayOfObligation(dec8, 'IT'), true);
  assert.equal(isHolyDayOfObligation(dec8, 'CA'), false);

  // Assumption (Aug 15, 2026 = Saturday): abrogated in US, still HDO in IT and GENERAL.
  const aug15 = getLiturgicalDay(new Date(2026, 7, 15));
  assert.equal(aug15.dayOfWeek, 6);
  assert.equal(isHolyDayOfObligation(aug15, 'US'), false);
  assert.equal(isHolyDayOfObligation(aug15, 'IT'), true);
  assert.equal(isHolyDayOfObligation(aug15, 'GENERAL'), true);

  // Christmas (Dec 25) is HDO everywhere (including CA).
  const xmas = getLiturgicalDay(new Date(2026, 11, 25));
  assert.equal(isHolyDayOfObligation(xmas, 'CA'), true);
  assert.equal(isHolyDayOfObligation(xmas, 'US'), true);

  // API source takes precedence over offline table.
  assert.equal(
    isHolyDayOfObligation(
      { dateKey: '2026-07-15', dayOfWeek: 3, holyDayOfObligation: true, source: 'api' },
      'US',
    ),
    true,
  );
  assert.equal(
    isHolyDayOfObligation(
      { dateKey: '2026-12-25', dayOfWeek: 5, holyDayOfObligation: false, source: 'api' },
      'US',
    ),
    false,
  );
});

test('buildDailyNotices respects fastingNoticesEnabled and holyDayNoticesEnabled flags', () => {
  const ash = getLiturgicalDay(new Date(2026, 1, 18));
  assert.equal(
    buildDailyNotices(ash, 'US', { fastingNoticesEnabled: false, holyDayNoticesEnabled: true }).length,
    0,
  );
  assert.equal(
    buildDailyNotices(ash, 'US', { fastingNoticesEnabled: true, holyDayNoticesEnabled: false }).length,
    1,
  );

  const dec8 = getLiturgicalDay(new Date(2026, 11, 8));
  const hdoNotices = buildDailyNotices(dec8, 'US', {
    fastingNoticesEnabled: true,
    holyDayNoticesEnabled: true,
  });
  assert.equal(hdoNotices.length, 1);
  assert.equal(hdoNotices[0].title, 'Holy Day of Obligation');
});
