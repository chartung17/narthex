import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  dailyReadingsLink,
  liturgyOfTheHoursLinks,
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

test('liturgyOfTheHoursLinks returns five Universalis hours for the local date', () => {
  const hours = liturgyOfTheHoursLinks(new Date(2026, 11, 6, 23, 30));
  assert.equal(hours.length, 5);
  assert.deepEqual(
    hours.map((h) => h.id),
    ['readings', 'lauds', 'sext', 'vespers', 'compline'],
  );
  assert.equal(hours[0].url, 'https://universalis.com/20261206/readings.htm');
  assert.equal(hours[1].url, 'https://universalis.com/20261206/lauds.htm');
  assert.equal(hours[2].url, 'https://universalis.com/20261206/sext.htm');
  assert.equal(hours[3].url, 'https://universalis.com/20261206/vespers.htm');
  assert.equal(hours[4].url, 'https://universalis.com/20261206/compline.htm');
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
