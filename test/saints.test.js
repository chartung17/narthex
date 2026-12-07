import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  SAINTS_BY_DATE,
  extractSaintName,
  getSaintOfTheDay,
} from '../extension/lib/saints.js';

describe('extractSaintName', () => {
  it('extracts saint names from liturgical titles and ignores non-saint titles', () => {
    assert.equal(extractSaintName('St. Ambrose, Bishop and Doctor'), 'St. Ambrose');
    assert.equal(extractSaintName('Saint Nicholas, Bishop'), 'Saint Nicholas');
    assert.equal(extractSaintName('Saints Perpetua and Felicity, Martyrs'), 'Saints Perpetua and Felicity');
    assert.equal(extractSaintName('2nd Sunday of Advent'), null);
    assert.equal(extractSaintName('Thursday of the 2nd Week of Lent'), null);
  });
});

describe('getSaintOfTheDay', () => {
  it('returns exact calendar saint profile on curated feast dates', () => {
    const dec7 = getSaintOfTheDay(new Date(2026, 11, 7, 10, 0));
    assert.equal(dec7.isTodayFeast, true);
    assert.equal(dec7.profile.name, 'St. Ambrose of Milan');
    assert.ok(dec7.profile.quote.length > 10);
    assert.ok(dec7.profile.work.length > 5);
    assert.equal(dec7.links.length, 2);
  });

  it('always returns a saint profile and public-domain excerpt even on ferial days', () => {
    const ferial = getSaintOfTheDay(new Date(2026, 2, 11, 10, 0), {
      name: 'Wednesday of the 3rd Week of Lent',
      celebrations: [],
    });
    assert.ok(ferial.profile.name.length > 0);
    assert.ok(ferial.profile.summary.length > 10);
    assert.ok(ferial.profile.quote.length > 10);
    assert.equal(ferial.links.length, 2);
  });

  it('matches a transferred liturgical saint by name when not on its calendar date', () => {
    const transferred = getSaintOfTheDay(new Date(2026, 2, 20, 10, 0), {
      name: 'St. Joseph, Spouse of the Blessed Virgin Mary',
      celebrations: [{ name: 'St. Joseph, Spouse of the Blessed Virgin Mary', grade: 6 }],
    });
    assert.equal(transferred.isTodayFeast, true);
    assert.match(transferred.profile.name, /St\. Joseph/);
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
