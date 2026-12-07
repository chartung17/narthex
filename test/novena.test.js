import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  DEFAULT_NOVENA_TIME,
  NOVENA_DAYS,
  NOVENA_PRESETS,
  NOVENAS_STORAGE_KEY,
  buildNovenaNotification,
  createNovena,
  getNovenaStatus,
  nextNovenaReminder,
  normalizeNovenas,
  toggleNovenaDayPrayed,
} from '../extension/lib/novena.js';

describe('novena constants', () => {
  it('defines a 9-day novena and classic presets', () => {
    assert.equal(NOVENA_DAYS, 9);
    assert.equal(DEFAULT_NOVENA_TIME, '09:00');
    assert.equal(NOVENAS_STORAGE_KEY, 'novenas');
    assert.ok(Array.isArray(NOVENA_PRESETS) && NOVENA_PRESETS.length >= 5);
  });
});

describe('createNovena', () => {
  it('fills defaults from local date and trims title/intention', () => {
    const now = new Date(2026, 4, 15, 10, 30);
    const novena = createNovena(
      {
        title: '  Novena to the Holy Spirit  ',
        intention: '  For peace in the family  ',
      },
      now,
    );
    assert.equal(novena.title, 'Novena to the Holy Spirit');
    assert.equal(novena.intention, 'For peace in the family');
    assert.equal(novena.startDate, '2026-05-15');
    assert.equal(novena.reminderTime, '09:00');
    assert.deepEqual(novena.prayedDays, []);
    assert.ok(novena.id.startsWith('novena-'));
  });

  it('preserves explicit id, startDate, and valid HH:MM reminderTime', () => {
    const novena = createNovena({
      id: 'st-joseph-2026',
      title: 'Novena to St. Joseph',
      startDate: '2026-03-10',
      reminderTime: '07:05',
    });
    assert.equal(novena.id, 'st-joseph-2026');
    assert.equal(novena.startDate, '2026-03-10');
    assert.equal(novena.reminderTime, '07:05');
  });

  it('falls back to DEFAULT_NOVENA_TIME for invalid reminder times', () => {
    const novena = createNovena({
      title: 'Divine Mercy Novena',
      startDate: '2026-04-03',
      reminderTime: '99:99',
    });
    assert.equal(novena.reminderTime, DEFAULT_NOVENA_TIME);
  });

  it('throws on missing or blank title', () => {
    assert.throws(() => createNovena({ title: '' }), RangeError);
    assert.throws(() => createNovena({ title: '   ' }), RangeError);
    assert.throws(() => createNovena(null), RangeError);
  });

  it('throws on invalid startDate', () => {
    assert.throws(
      () => createNovena({ title: 'Test', startDate: '2026-02-30' }),
      RangeError,
    );
    assert.throws(
      () => createNovena({ title: 'Test', startDate: 'not-a-date' }),
      RangeError,
    );
  });
});

describe('normalizeNovenas', () => {
  it('returns an empty array for non-array input', () => {
    assert.deepEqual(normalizeNovenas(null), []);
    assert.deepEqual(normalizeNovenas(undefined), []);
    assert.deepEqual(normalizeNovenas({}), []);
  });

  it('filters invalid entries, deduplicates by id, and sanitizes prayedDays', () => {
    const list = normalizeNovenas([
      null,
      { title: '' },
      { title: 'Bad date', startDate: '2026-99-99' },
      {
        id: 'n1',
        title: 'Novena to St. Jude',
        startDate: '2026-10-19',
        reminderTime: '08:30',
        prayedDays: [3, 1, 3, 0, 10, 2.5, '4', 2],
      },
      {
        id: 'n1',
        title: 'Duplicate ID should be ignored',
        startDate: '2026-10-20',
      },
      {
        id: 'n2',
        title: 'Novena to St. Anthony of Padua',
        startDate: '2026-06-04',
      },
    ]);

    assert.equal(list.length, 2);
    assert.equal(list[0].id, 'n1');
    assert.deepEqual(list[0].prayedDays, [1, 2, 3]);
    assert.equal(list[1].id, 'n2');
    assert.deepEqual(list[1].prayedDays, []);
  });
});

describe('getNovenaStatus', () => {
  const novena = createNovena({
    id: 'n1',
    title: 'Novena to the Holy Spirit',
    startDate: '2026-05-15',
    reminderTime: '09:00',
  });

  it('reports upcoming before startDate', () => {
    const status = getNovenaStatus(novena, new Date(2026, 4, 14, 23, 59));
    assert.equal(status.state, 'upcoming');
    assert.equal(status.dayNumber, 0);
    assert.equal(status.endDate, '2026-05-23');
    assert.equal(status.prayedToday, false);
  });

  it('reports active on days 1 through 9 and tracks prayedToday', () => {
    const day1 = getNovenaStatus(novena, new Date(2026, 4, 15, 0, 1));
    assert.equal(day1.state, 'active');
    assert.equal(day1.dayNumber, 1);
    assert.equal(day1.prayedToday, false);

    const prayedDay1 = toggleNovenaDayPrayed(novena, 1);
    const day1Prayed = getNovenaStatus(prayedDay1, new Date(2026, 4, 15, 18, 0));
    assert.equal(day1Prayed.state, 'active');
    assert.equal(day1Prayed.prayedToday, true);
    assert.equal(day1Prayed.completedCount, 1);

    const day9 = getNovenaStatus(novena, new Date(2026, 4, 23, 23, 59));
    assert.equal(day9.state, 'active');
    assert.equal(day9.dayNumber, 9);
  });

  it('reports completed after day 9 or when all 9 days are prayed', () => {
    const day10 = getNovenaStatus(novena, new Date(2026, 4, 24, 0, 1));
    assert.equal(day10.state, 'completed');
    assert.equal(day10.dayNumber, 10);
    assert.equal(day10.prayedToday, false);

    const allPrayed = { ...novena, prayedDays: [1, 2, 3, 4, 5, 6, 7, 8, 9] };
    const doneEarly = getNovenaStatus(allPrayed, new Date(2026, 4, 23, 8, 0));
    assert.equal(doneEarly.state, 'completed');
    assert.equal(doneEarly.completedCount, 9);
  });

  it('computes endDate accurately across year rollover', () => {
    const dec = createNovena({
      id: 'dec',
      title: 'Year-end Novena',
      startDate: '2026-12-28',
    });
    const status = getNovenaStatus(dec, new Date(2027, 0, 2, 12, 0));
    assert.equal(status.state, 'active');
    assert.equal(status.dayNumber, 6);
    assert.equal(status.endDate, '2027-01-05');
  });
});

describe('toggleNovenaDayPrayed', () => {
  it('toggles days on and off while keeping prayedDays sorted', () => {
    let n = createNovena({ id: 't1', title: 'Test', startDate: '2026-05-01' });
    n = toggleNovenaDayPrayed(n, 3);
    n = toggleNovenaDayPrayed(n, 1);
    assert.deepEqual(n.prayedDays, [1, 3]);

    n = toggleNovenaDayPrayed(n, 3);
    assert.deepEqual(n.prayedDays, [1]);
  });

  it('throws on out-of-range or non-integer day numbers', () => {
    const n = createNovena({ id: 't1', title: 'Test', startDate: '2026-05-01' });
    assert.throws(() => toggleNovenaDayPrayed(n, 0), RangeError);
    assert.throws(() => toggleNovenaDayPrayed(n, 10), RangeError);
    assert.throws(() => toggleNovenaDayPrayed(n, 1.5), RangeError);
  });
});

describe('nextNovenaReminder', () => {
  const novena = createNovena({
    id: 'r1',
    title: 'Divine Mercy Novena',
    startDate: '2026-04-03',
    reminderTime: '15:00',
  });

  it('returns today reminder when now is before reminderTime', () => {
    const next = nextNovenaReminder(novena, new Date(2026, 3, 3, 14, 59));
    assert.ok(next instanceof Date);
    assert.equal(next.getFullYear(), 2026);
    assert.equal(next.getMonth(), 3);
    assert.equal(next.getDate(), 3);
    assert.equal(next.getHours(), 15);
    assert.equal(next.getMinutes(), 0);
  });

  it('returns next day reminder when now is at or after today reminderTime', () => {
    const next = nextNovenaReminder(novena, new Date(2026, 3, 3, 15, 0));
    assert.ok(next instanceof Date);
    assert.equal(next.getDate(), 4);
    assert.equal(next.getHours(), 15);
  });

  it('skips days that are already marked prayed', () => {
    const prayedDay1And2 = { ...novena, prayedDays: [1, 2] };
    const next = nextNovenaReminder(prayedDay1And2, new Date(2026, 3, 3, 10, 0));
    assert.ok(next instanceof Date);
    assert.equal(next.getDate(), 5);
  });

  it('returns null after day 9 reminder has passed or all days are prayed', () => {
    assert.equal(
      nextNovenaReminder(novena, new Date(2026, 3, 11, 15, 0)),
      null,
    );
    const allPrayed = { ...novena, prayedDays: [1, 2, 3, 4, 5, 6, 7, 8, 9] };
    assert.equal(
      nextNovenaReminder(allPrayed, new Date(2026, 3, 3, 8, 0)),
      null,
    );
  });
});

describe('buildNovenaNotification', () => {
  const withIntention = createNovena({
    id: 'n-int',
    title: 'Novena to St. Joseph',
    intention: 'For meaningful work',
    startDate: '2026-03-10',
  });

  const withoutIntention = createNovena({
    id: 'n-plain',
    title: 'Novena to St. Jude',
    startDate: '2026-03-10',
  });

  it('builds notification payload with intention on active unprayed day', () => {
    const note = buildNovenaNotification(withIntention, new Date(2026, 2, 12, 9, 0));
    assert.ok(note);
    assert.equal(note.id, 'narthex-novena:n-int:day-3');
    assert.equal(note.title, 'Novena to St. Joseph — Day 3 of 9');
    assert.equal(note.message, 'Intention: For meaningful work');
  });

  it('builds default message when no intention is set', () => {
    const note = buildNovenaNotification(withoutIntention, new Date(2026, 2, 10, 9, 0));
    assert.ok(note);
    assert.equal(note.title, 'Novena to St. Jude — Day 1 of 9');
    assert.match(note.message, /Day 1/);
  });

  it('returns null when today is already prayed, upcoming, or completed', () => {
    const prayedDay1 = toggleNovenaDayPrayed(withoutIntention, 1);
    assert.equal(
      buildNovenaNotification(prayedDay1, new Date(2026, 2, 10, 9, 0)),
      null,
    );
    assert.equal(
      buildNovenaNotification(withoutIntention, new Date(2026, 2, 9, 9, 0)),
      null,
    );
    assert.equal(
      buildNovenaNotification(withoutIntention, new Date(2026, 2, 19, 9, 0)),
      null,
    );
  });
});
