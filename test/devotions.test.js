import assert from 'node:assert/strict';
import fs from 'node:fs';
import { describe, it } from 'node:test';

import { lookupPassage } from '../extension/lib/bible.js';
import {
  DAILY_VERSE_REFS,
  SEASONAL_ARTWORK,
  getDailyVerseRef,
  getSeasonalArtwork,
  getSeasonalPrayer,
  getUpcomingFeasts,
} from '../extension/lib/devotions.js';
import { SEASONS } from '../extension/lib/liturgical.js';

const draData = JSON.parse(
  fs.readFileSync(new URL('../extension/data/dra.json', import.meta.url), 'utf8'),
);

describe('getSeasonalArtwork', () => {
  it('returns bundled WebP artwork for every liturgical season and falls back to ordinary', () => {
    for (const season of Object.values(SEASONS)) {
      const art = getSeasonalArtwork(season);
      assert.equal(art, SEASONAL_ARTWORK[season]);
      assert.match(art.src, /^\.\.\/art\/[a-z]+\.webp$/);
      assert.ok(art.alt.length > 10);
      assert.ok(art.caption.length > 10);
    }
    assert.equal(getSeasonalArtwork('unknown'), SEASONAL_ARTWORK[SEASONS.ORDINARY]);
  });
});

describe('DAILY_VERSE_REFS and getDailyVerseRef', () => {
  it('every curated daily verse resolves cleanly in the bundled Douay-Rheims Bible', () => {
    assert.ok(DAILY_VERSE_REFS.length >= 30);
    for (const ref of DAILY_VERSE_REFS) {
      const passage = lookupPassage(draData, ref);
      assert.ok(passage, `Expected ${ref.label} to resolve in dra.json`);
      assert.ok(
        passage.verses.length >= 1,
        `Expected at least 1 verse for ${ref.label}`,
      );
    }
  });

  it('returns a deterministic reference for any local date', () => {
    const a = getDailyVerseRef(new Date(2026, 11, 6, 8, 0));
    const b = getDailyVerseRef(new Date(2026, 11, 6, 23, 59));
    assert.deepEqual(a, b);
  });
});

describe('getSeasonalPrayer', () => {
  it('returns Regina Caeli during Easter Time and the Angelus otherwise', () => {
    const easterPrayer = getSeasonalPrayer({ season: SEASONS.EASTER });
    assert.equal(easterPrayer.id, 'regina-caeli');
    assert.equal(easterPrayer.title, 'Regina Caeli');
    assert.ok(easterPrayer.lines.length >= 5);

    const adventPrayer = getSeasonalPrayer({ season: SEASONS.ADVENT });
    assert.equal(adventPrayer.id, 'angelus');
    assert.equal(adventPrayer.title, 'The Angelus');
    assert.ok(adventPrayer.lines.length >= 7);
  });
});

describe('getUpcomingFeasts', () => {
  it('lists upcoming Sundays and Holy Days of Obligation within the next 7 days', () => {
    // Dec 20, 2026 -> Dec 25 (Christmas, Holy Day) and Dec 27 (Holy Family, Sunday)
    const upcoming = getUpcomingFeasts(new Date(2026, 11, 20, 12, 0), null, {
      nation: 'US',
      daysAhead: 7,
    });
    const christmas = upcoming.find((item) => item.dateKey === '2026-12-25');
    assert.ok(christmas, 'Expected Christmas Day in upcoming feasts');
    assert.equal(christmas.isHolyDay, true);

    const sunday = upcoming.find((item) => item.dateKey === '2026-12-27');
    assert.ok(sunday, 'Expected Sunday in upcoming feasts');
  });
});
