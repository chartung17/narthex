import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  MAX_TOOLTIP_VERSES,
  findBibleReferences,
  lookupPassage,
} from '../extension/lib/bible.js';
import { BIBLE_BOOKS } from '../extension/lib/omnibox.js';

const draData = JSON.parse(
  readFileSync(new URL('../extension/data/dra.json', import.meta.url), 'utf8'),
);

test('bundled Douay-Rheims JSON contains all 73 Catholic Bible books', () => {
  assert.equal(Object.keys(draData).length, 73);
  for (const book of BIBLE_BOOKS) {
    assert.ok(draData[book.name], `missing book ${book.name} in dra.json`);
  }
});

test('findBibleReferences detects verse citations and avoids bare-number false positives', () => {
  const prose =
    'See Jn 3:16, 1 Cor. 13:4-7, and Sir 2:1–2; also Mark 1 version and Job 3 failed.';
  const matches = findBibleReferences(prose);

  assert.equal(matches.length, 3);
  assert.deepEqual(
    matches.map((m) => m.formatted),
    ['John 3:16', '1 Corinthians 13:4-7', 'Sirach 2:1-2'],
  );
  assert.equal(prose.slice(matches[0].start, matches[0].end), 'Jn 3:16');
  assert.equal(prose.slice(matches[1].start, matches[1].end), '1 Cor. 13:4-7');
  assert.equal(prose.slice(matches[2].start, matches[2].end), 'Sir 2:1–2');
});

test('findBibleReferences handles Deuterocanonical and multi-word books', () => {
  const matches = findBibleReferences('Read 2 Macc 12:46 and Song of Songs 2:1.');
  assert.deepEqual(
    matches.map((m) => m.formatted),
    ['2 Maccabees 12:46', 'Song of Songs 2:1'],
  );
});

test('lookupPassage returns Douay-Rheims verses and caps long ranges', () => {
  const jn316 = lookupPassage(draData, {
    book: 'John',
    chapter: 3,
    startVerse: 16,
    endVerse: 16,
  });
  assert.ok(jn316);
  assert.equal(jn316.reference, 'John 3:16');
  assert.equal(jn316.translation, 'Douay-Rheims');
  assert.equal(jn316.verses.length, 1);
  assert.match(jn316.verses[0].text, /For God so loved the world/);
  assert.equal(jn316.truncated, false);

  const range = lookupPassage(draData, {
    book: '1 Corinthians',
    chapter: 13,
    startVerse: 4,
    endVerse: 7,
  });
  assert.ok(range);
  assert.equal(range.verses.length, 4);
  assert.equal(range.verses[0].number, 4);
  assert.equal(range.verses[3].number, 7);

  // Truncation for long ranges.
  const longRange = lookupPassage(draData, {
    book: 'Genesis',
    chapter: 1,
    startVerse: 1,
    endVerse: 31,
  });
  assert.ok(longRange);
  assert.equal(longRange.verses.length, MAX_TOOLTIP_VERSES);
  assert.equal(longRange.truncated, true);

  // Missing chapter/verse returns null.
  assert.equal(
    lookupPassage(draData, { book: 'John', chapter: 99, startVerse: 1 }),
    null,
  );
  assert.equal(
    lookupPassage(draData, { book: 'NotABook', chapter: 1, startVerse: 1 }),
    null,
  );
});
