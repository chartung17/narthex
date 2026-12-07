// Bible-reference detection and Douay-Rheims passage lookup.
//
// Pure functions only: no browser APIs or DOM access, so every regex edge case
// and passage lookup can be unit-tested in Node.

import { BIBLE_BOOKS } from './omnibox.js';

/**
 * Maximum number of verses returned for a single hover tooltip.
 */
export const MAX_TOOLTIP_VERSES = 12;

/** @type {Map<string, string>} */
const ALIAS_TO_BOOK = new Map();
/** @type {string[]} */
const BOOK_TOKENS = [];

for (const book of BIBLE_BOOKS) {
  const canonical = book.name;
  const canonicalKey = canonical.toLowerCase().replace(/\s+/g, '');
  ALIAS_TO_BOOK.set(canonicalKey, canonical);
  BOOK_TOKENS.push(canonical);

  for (const alias of book.aliases) {
    ALIAS_TO_BOOK.set(alias, canonical);
    // Allow optional space after leading book number (e.g. "1 Cor" and "1Cor").
    if (/^[1-3]/.test(alias)) {
      BOOK_TOKENS.push(`${alias[0]}\\s*${alias.slice(1)}`);
    } else {
      BOOK_TOKENS.push(alias);
    }
  }
}

// Sort longest first so multi-word or longer names match before shorter prefixes
// (e.g., "Song of Songs" before "Song", "1 Corinthians" before "1 Cor").
BOOK_TOKENS.sort((a, b) => b.length - a.length);

const BOOK_PATTERN = BOOK_TOKENS.map((t) =>
  t.includes('\\s*') ? t : t.replace(/\s+/g, '\\s+'),
).join('|');

/**
 * Regular expression matching Bible citations with chapter and verse(s),
 * e.g. "John 3:16", "1 Cor. 13:4-7", "Sir 2:1–6". Requiring ":verse" avoids
 * false positives on ordinary prose such as "Mark 1" or "Job 3".
 */
const BIBLE_REF_REGEX = new RegExp(
  `\\b(${BOOK_PATTERN})\\.?\\s+(\\d{1,3}):(\\d{1,3})(?:\\s*[-–]\\s*(\\d{1,3}))?\\b`,
  'gi',
);

/**
 * Finds all Bible verse references in `text`.
 *
 * @param {string} text
 * @returns {Array<{
 *   raw: string,
 *   start: number,
 *   end: number,
 *   book: string,
 *   chapter: number,
 *   startVerse: number,
 *   endVerse: number,
 *   formatted: string,
 * }>}
 */
export function findBibleReferences(text) {
  if (typeof text !== 'string' || !text.includes(':')) {
    return [];
  }

  const results = [];
  BIBLE_REF_REGEX.lastIndex = 0;

  let match;
  while ((match = BIBLE_REF_REGEX.exec(text)) !== null) {
    const rawBook = match[1].toLowerCase().replace(/\s+/g, '');
    const book = ALIAS_TO_BOOK.get(rawBook);
    if (!book) {
      continue;
    }

    const chapter = Number(match[2]);
    const startVerse = Number(match[3]);
    const endVerse = match[4] ? Number(match[4]) : startVerse;
    if (chapter < 1 || startVerse < 1 || endVerse < startVerse) {
      continue;
    }

    const formatted =
      endVerse > startVerse
        ? `${book} ${chapter}:${startVerse}-${endVerse}`
        : `${book} ${chapter}:${startVerse}`;

    results.push({
      raw: match[0],
      start: match.index,
      end: match.index + match[0].length,
      book,
      chapter,
      startVerse,
      endVerse,
      formatted,
    });
  }

  return results;
}

/**
 * Looks up a Bible reference in a Douay-Rheims dataset (`{ [book]: { [chapter]: { [verse]: text } } }`).
 *
 * @param {Record<string, Record<string, Record<string, string>>>} bibleData
 * @param {{ book: string, chapter: number, startVerse: number, endVerse?: number, formatted?: string }} ref
 * @param {{ maxVerses?: number }} [options]
 * @returns {{
 *   reference: string,
 *   translation: string,
 *   verses: Array<{ number: number, text: string }>,
 *   truncated: boolean,
 * } | null}
 */
export function lookupPassage(bibleData, ref, options = {}) {
  if (!bibleData || !ref || typeof ref.book !== 'string') {
    return null;
  }
  const chapterData = bibleData[ref.book]?.[String(ref.chapter)];
  if (!chapterData || typeof chapterData !== 'object') {
    return null;
  }

  const maxVerses = options.maxVerses ?? MAX_TOOLTIP_VERSES;
  const start = ref.startVerse;
  const requestedEnd = ref.endVerse ?? start;
  const cappedEnd = Math.min(requestedEnd, start + maxVerses - 1);

  const verses = [];
  for (let v = start; v <= cappedEnd; v += 1) {
    const text = chapterData[String(v)];
    if (typeof text === 'string' && text.length > 0) {
      verses.push({ number: v, text });
    }
  }

  if (verses.length === 0) {
    return null;
  }

  const reference =
    ref.formatted ||
    (requestedEnd > start
      ? `${ref.book} ${ref.chapter}:${start}-${requestedEnd}`
      : `${ref.book} ${ref.chapter}:${start}`);

  return {
    reference,
    translation: 'Douay-Rheims',
    verses,
    truncated: requestedEnd > cappedEnd,
  };
}
