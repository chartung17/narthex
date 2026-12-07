import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  DIVINE_OFFICE_URL,
  currentCanonicalHour,
  dailyReadingsLink,
  liturgyOfTheHoursLinks,
  saintInfoLinks,
  summarizeCelebrations,
} from '../extension/lib/links.js';

test('dailyReadingsLink uses USCCB for US and Universalis elsewhere', () => {
  const date = new Date(2026, 11, 6, 23, 59); // Dec 6, 2026 11:59 PM local

  const us = dailyReadingsLink(date, 'US');
  assert.equal(us.source, 'USCCB');
  assert.equal(us.url, 'https://bible.usccb.org/bible/readings/120626.cfm');

  const general = dailyReadingsLink(date, 'GENERAL');
  assert.equal(general.source, 'Universalis');
  assert.equal(general.url, 'https://universalis.com/20261206/mass.htm');

  const italy = dailyReadingsLink(date, 'IT');
  assert.equal(italy.source, 'Universalis');
  assert.equal(italy.url, 'https://universalis.com/20261206/mass.htm');
});

test('dailyReadingsLink zero-pads single-digit months and days in local time', () => {
  const jan5 = new Date(2026, 0, 5, 0, 5);
  assert.equal(
    dailyReadingsLink(jan5, 'US').url,
    'https://bible.usccb.org/bible/readings/010526.cfm',
  );
  assert.equal(
    dailyReadingsLink(jan5, 'CA').url,
    'https://universalis.com/20260105/mass.htm',
  );
});

test('liturgyOfTheHoursLinks points to DivineOffice.org', () => {
  const hours = liturgyOfTheHoursLinks();
  assert.equal(hours.length, 5);
  assert.deepEqual(
    hours.map((h) => h.id),
    ['readings', 'lauds', 'daytime', 'vespers', 'compline'],
  );
  for (const hour of hours) {
    assert.equal(hour.url, DIVINE_OFFICE_URL);
  }
});

test('currentCanonicalHour matches the local time of day', () => {
  assert.equal(currentCanonicalHour(new Date(2026, 5, 1, 3, 0)).id, 'readings');
  assert.equal(currentCanonicalHour(new Date(2026, 5, 1, 7, 30)).id, 'lauds');
  assert.equal(currentCanonicalHour(new Date(2026, 5, 1, 13, 0)).id, 'daytime');
  assert.equal(currentCanonicalHour(new Date(2026, 5, 1, 18, 30)).id, 'vespers');
  assert.equal(currentCanonicalHour(new Date(2026, 5, 1, 22, 0)).id, 'compline');
});

test('saintInfoLinks returns Catholic Encyclopedia and Wikipedia search links', () => {
  const links = saintInfoLinks('St. Ambrose of Milan');
  assert.equal(links.length, 2);
  assert.equal(links[0].label, 'Catholic Encyclopedia');
  assert.match(links[0].url, /^https:\/\/www\.newadvent\.org\/search\/results\.htm\?q=/);
  assert.equal(links[1].label, 'Wikipedia');
  assert.match(links[1].url, /^https:\/\/en\.wikipedia\.org\/w\/index\.php\?search=/);
  assert.deepEqual(saintInfoLinks('   '), []);
});

test('summarizeCelebrations handles offline days and API commemorations', () => {
  const offline = summarizeCelebrations({ name: '2nd Sunday of Advent', celebrations: [] });
  assert.deepEqual(offline, {
    primaryName: '2nd Sunday of Advent',
    primaryGrade: '',
    commemorations: [],
  });

  const withMemorial = summarizeCelebrations({
    name: '2nd Sunday of Advent',
    celebrations: [
      { name: '2nd Sunday of Advent', grade: 6, gradeName: '' },
      { name: 'Saint Nicholas, Bishop', grade: 2, gradeName: 'Optional Memorial' },
      { name: 'Sunday of the 2nd Week of Advent', grade: 0, gradeName: 'Weekday' },
    ],
  });
  assert.deepEqual(withMemorial, {
    primaryName: '2nd Sunday of Advent',
    primaryGrade: '',
    commemorations: [
      { name: 'Saint Nicholas, Bishop', gradeName: 'Optional Memorial' },
    ],
  });
});
