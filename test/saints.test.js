import assert from 'node:assert/strict';
import fs from 'node:fs';
import { describe, it } from 'node:test';

import {
  SAINTS_BY_DATE,
  extractSaintName,
  getSaintOfTheDay,
} from '../extension/lib/saints.js';

const saintsCalendar = JSON.parse(
  fs.readFileSync(new URL('../extension/data/saints.json', import.meta.url), 'utf8'),
);

describe('extractSaintName', () => {
  it('extracts saint names from liturgical titles and ignores non-saint titles', () => {
    assert.equal(extractSaintName('St. Ambrose, Bishop and Doctor'), 'St. Ambrose');
    assert.equal(extractSaintName('Saint Nicholas, Bishop'), 'Saint Nicholas');
    assert.equal(
      extractSaintName('Saints Perpetua and Felicity, Martyrs'),
      'Saints Perpetua and Felicity',
    );
    assert.equal(extractSaintName('2nd Sunday of Advent'), null);
    assert.equal(extractSaintName('Thursday of the 2nd Week of Lent'), null);
  });
});

describe('366-day saints.json calendar and getSaintOfTheDay', () => {
  it('covers all 366 calendar days (including Feb 29) with name, summary, and Wikipedia URL', () => {
    const daysInMonth = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    assert.equal(Object.keys(saintsCalendar).length, 366);

    for (let m = 0; m < 12; m += 1) {
      for (let d = 1; d <= daysInMonth[m]; d += 1) {
        const key = `${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        const entry = saintsCalendar[key];
        assert.ok(entry, `Missing saint entry for ${key}`);
        assert.ok(entry.name && entry.name.length > 2, `Invalid name for ${key}`);
        assert.ok(entry.summary && entry.summary.length > 5, `Invalid summary for ${key}`);
        assert.match(entry.wikipedia, /^https:\/\/en\.wikipedia\.org\/wiki\//);

        // Leap year 2024 covers Feb 29 cleanly.
        const resolved = getSaintOfTheDay(new Date(2024, m, d, 12, 0), null, saintsCalendar);
        assert.ok(resolved.profile.name.length > 2);
        assert.equal(resolved.profile.feastDay, key);
        assert.equal(resolved.links.length, 2);
      }
    }
  });

  it('enriches curated feast days with public-domain quotes and direct Wikipedia link', () => {
    const dec7 = getSaintOfTheDay(new Date(2026, 11, 7, 10, 0), null, saintsCalendar);
    assert.equal(dec7.profile.name, 'St. Ambrose of Milan');
    assert.ok(dec7.profile.quote.length > 10);
    assert.ok(dec7.profile.work.length > 5);
    assert.match(dec7.links[1].url, /^https:\/\/en\.wikipedia\.org\/wiki\//);
  });

  it('returns the actual calendar-day saint on ferial days without fabricating a quote', () => {
    const apr17 = getSaintOfTheDay(
      new Date(2026, 3, 17, 10, 0),
      { name: 'Friday of the 2nd Week of Easter', celebrations: [] },
      saintsCalendar,
    );
    assert.match(apr17.profile.name, /Kateri Tekakwitha/);
    assert.equal(apr17.profile.feastDay, '04-17');
    assert.match(apr17.links[1].url, /Kateri_Tekakwitha/);
  });

  it('every curated saint entry has non-empty title, summary, quote, and work', () => {
    for (const [key, profile] of Object.entries(SAINTS_BY_DATE)) {
      assert.match(key, /^\d{2}-\d{2}$/);
      assert.ok(profile.name.length > 0);
      assert.ok(profile.title.length > 0);
      assert.ok(profile.summary.length > 20);
      assert.ok(profile.quote.length > 15);
      assert.ok(profile.work.length > 5);
    }
  });
});
