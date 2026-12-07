// Address-bar ("nx") lookup parser and URL builder for Catholic references:
// Catechism of the Catholic Church, Catholic Bible (73 books), Code of Canon
// Law (1983 CIC), New Advent, and vatican.va.
//
// Pure functions only: no browser APIs, so every prefix, book abbreviation,
// and suggestion path can be unit-tested in Node.

/**
 * All 73 books of the Catholic Bible with their canonical name, USCCB URL
 * slug, and accepted lowercase abbreviations (without periods).
 *
 * @type {readonly Array<{ name: string, slug: string, aliases: readonly string[] }>}
 */
export const BIBLE_BOOKS = Object.freeze([
  // Old Testament (46 books, including Deuterocanonicals)
  { name: 'Genesis', slug: 'genesis', aliases: ['gen', 'gn', 'ge'] },
  { name: 'Exodus', slug: 'exodus', aliases: ['exod', 'ex', 'exo'] },
  { name: 'Leviticus', slug: 'leviticus', aliases: ['lev', 'lv', 'le'] },
  { name: 'Numbers', slug: 'numbers', aliases: ['num', 'nm', 'nu'] },
  { name: 'Deuteronomy', slug: 'deuteronomy', aliases: ['deut', 'dt', 'deu'] },
  { name: 'Joshua', slug: 'joshua', aliases: ['josh', 'jos'] },
  { name: 'Judges', slug: 'judges', aliases: ['judg', 'jgs', 'jdg'] },
  { name: 'Ruth', slug: 'ruth', aliases: ['ru', 'rth'] },
  { name: '1 Samuel', slug: '1samuel', aliases: ['1sam', '1sm', '1sa'] },
  { name: '2 Samuel', slug: '2samuel', aliases: ['2sam', '2sm', '2sa'] },
  { name: '1 Kings', slug: '1kings', aliases: ['1kgs', '1ki', '1k'] },
  { name: '2 Kings', slug: '2kings', aliases: ['2kgs', '2ki', '2k'] },
  { name: '1 Chronicles', slug: '1chronicles', aliases: ['1chr', '1ch'] },
  { name: '2 Chronicles', slug: '2chronicles', aliases: ['2chr', '2ch'] },
  { name: 'Ezra', slug: 'ezra', aliases: ['ezr'] },
  { name: 'Nehemiah', slug: 'nehemiah', aliases: ['neh', 'ne'] },
  { name: 'Tobit', slug: 'tobit', aliases: ['tob', 'tb'] },
  { name: 'Judith', slug: 'judith', aliases: ['jdt', 'jth', 'jud'] },
  { name: 'Esther', slug: 'esther', aliases: ['est', 'esth'] },
  { name: '1 Maccabees', slug: '1maccabees', aliases: ['1macc', '1mc', '1mac'] },
  { name: '2 Maccabees', slug: '2maccabees', aliases: ['2macc', '2mc', '2mac'] },
  { name: 'Job', slug: 'job', aliases: ['jb'] },
  { name: 'Psalms', slug: 'psalms', aliases: ['psalm', 'ps', 'pss', 'psa'] },
  { name: 'Proverbs', slug: 'proverbs', aliases: ['prov', 'prv', 'pr'] },
  { name: 'Ecclesiastes', slug: 'ecclesiastes', aliases: ['eccl', 'ecc', 'qoh'] },
  { name: 'Song of Songs', slug: 'songofsongs', aliases: ['song', 'sg', 'sos', 'cant', 'canticles'] },
  { name: 'Wisdom', slug: 'wisdom', aliases: ['wis', 'ws'] },
  { name: 'Sirach', slug: 'sirach', aliases: ['sir', 'ecclus', 'ecclesiasticus'] },
  { name: 'Isaiah', slug: 'isaiah', aliases: ['isa', 'is'] },
  { name: 'Jeremiah', slug: 'jeremiah', aliases: ['jer', 'je'] },
  { name: 'Lamentations', slug: 'lamentations', aliases: ['lam', 'la'] },
  { name: 'Baruch', slug: 'baruch', aliases: ['bar', 'ba'] },
  { name: 'Ezekiel', slug: 'ezekiel', aliases: ['ezek', 'ez', 'eze'] },
  { name: 'Daniel', slug: 'daniel', aliases: ['dan', 'dn', 'da'] },
  { name: 'Hosea', slug: 'hosea', aliases: ['hos', 'ho'] },
  { name: 'Joel', slug: 'joel', aliases: ['jl', 'joe'] },
  { name: 'Amos', slug: 'amos', aliases: ['am'] },
  { name: 'Obadiah', slug: 'obadiah', aliases: ['obad', 'ob'] },
  { name: 'Jonah', slug: 'jonah', aliases: ['jon'] },
  { name: 'Micah', slug: 'micah', aliases: ['mic', 'mi'] },
  { name: 'Nahum', slug: 'nahum', aliases: ['nah', 'na'] },
  { name: 'Habakkuk', slug: 'habakkuk', aliases: ['hab', 'hb'] },
  { name: 'Zephaniah', slug: 'zephaniah', aliases: ['zeph', 'zep'] },
  { name: 'Haggai', slug: 'haggai', aliases: ['hag', 'hg'] },
  { name: 'Zechariah', slug: 'zechariah', aliases: ['zech', 'zec'] },
  { name: 'Malachi', slug: 'malachi', aliases: ['mal'] },
  // New Testament (27 books)
  { name: 'Matthew', slug: 'matthew', aliases: ['matt', 'mt', 'mat'] },
  { name: 'Mark', slug: 'mark', aliases: ['mk', 'mrk'] },
  { name: 'Luke', slug: 'luke', aliases: ['lk', 'luk'] },
  { name: 'John', slug: 'john', aliases: ['jn', 'joh'] },
  { name: 'Acts', slug: 'acts', aliases: ['act', 'ac'] },
  { name: 'Romans', slug: 'romans', aliases: ['rom', 'rm', 'ro'] },
  { name: '1 Corinthians', slug: '1corinthians', aliases: ['1cor', '1co'] },
  { name: '2 Corinthians', slug: '2corinthians', aliases: ['2cor', '2co'] },
  { name: 'Galatians', slug: 'galatians', aliases: ['gal', 'ga'] },
  { name: 'Ephesians', slug: 'ephesians', aliases: ['eph'] },
  { name: 'Philippians', slug: 'philippians', aliases: ['phil', 'php'] },
  { name: 'Colossians', slug: 'colossians', aliases: ['col'] },
  { name: '1 Thessalonians', slug: '1thessalonians', aliases: ['1thess', '1thes', '1th'] },
  { name: '2 Thessalonians', slug: '2thessalonians', aliases: ['2thess', '2thes', '2th'] },
  { name: '1 Timothy', slug: '1timothy', aliases: ['1tim', '1tm', '1ti'] },
  { name: '2 Timothy', slug: '2timothy', aliases: ['2tim', '2tm', '2ti'] },
  { name: 'Titus', slug: 'titus', aliases: ['ti', 'tit'] },
  { name: 'Philemon', slug: 'philemon', aliases: ['phlm', 'phm'] },
  { name: 'Hebrews', slug: 'hebrews', aliases: ['heb'] },
  { name: 'James', slug: 'james', aliases: ['jas', 'jm'] },
  { name: '1 Peter', slug: '1peter', aliases: ['1pet', '1pt', '1pe'] },
  { name: '2 Peter', slug: '2peter', aliases: ['2pet', '2pt', '2pe'] },
  { name: '1 John', slug: '1john', aliases: ['1jn', '1jo'] },
  { name: '2 John', slug: '2john', aliases: ['2jn', '2jo'] },
  { name: '3 John', slug: '3john', aliases: ['3jn', '3jo'] },
  { name: 'Jude', slug: 'jude', aliases: ['jd'] },
  { name: 'Revelation', slug: 'revelation', aliases: ['rev', 'rv', 'apoc', 'apocalypse'] },
]);

/** @type {Map<string, { name: string, slug: string }>} */
const BOOK_LOOKUP = new Map();
for (const book of BIBLE_BOOKS) {
  const canonicalKey = book.name.toLowerCase().replace(/\s+/g, '');
  BOOK_LOOKUP.set(canonicalKey, { name: book.name, slug: book.slug });
  for (const alias of book.aliases) {
    BOOK_LOOKUP.set(alias, { name: book.name, slug: book.slug });
  }
}

/**
 * Parses a Bible reference such as "jn 3:16", "1 Cor. 13:4-7", or "ps 23".
 * Returns `null` if the book is not a recognized Catholic Bible book.
 *
 * @param {string} input
 * @returns {{
 *   book: string,
 *   usccbSlug: string,
 *   chapter: number,
 *   verses: string | null,
 *   formatted: string,
 * } | null}
 */
export function parseBibleReference(input) {
  if (typeof input !== 'string') {
    return null;
  }
  const cleaned = input.trim().replace(/\./g, '').replace(/\s+/g, ' ');
  const match = /^([1-3]?\s*[a-zA-Z]+(?:\s+[a-zA-Z]+)*)\s+(\d+)(?::(\d+(?:[-–]\d+)?))?$/.exec(
    cleaned,
  );
  if (!match) {
    return null;
  }

  const rawBook = match[1].toLowerCase().replace(/\s+/g, '');
  const found = BOOK_LOOKUP.get(rawBook);
  if (!found) {
    return null;
  }

  const chapter = Number(match[2]);
  if (!Number.isInteger(chapter) || chapter < 1) {
    return null;
  }

  const verses = match[3] ? match[3].replace('–', '-') : null;
  const formatted = verses
    ? `${found.name} ${chapter}:${verses}`
    : `${found.name} ${chapter}`;

  return {
    book: found.name,
    usccbSlug: found.slug,
    chapter,
    verses,
    formatted,
  };
}

/**
 * Builds a BibleGateway (RSV-CE) passage URL for a parsed Bible reference.
 *
 * @param {{ formatted: string }} ref
 * @returns {string}
 */
export function buildBibleGatewayUrl(ref) {
  return `https://www.biblegateway.com/passage/?search=${encodeURIComponent(ref.formatted)}&version=RSVCE`;
}

/**
 * Builds a USCCB NABRE chapter URL for a parsed Bible reference.
 *
 * @param {{ usccbSlug: string, chapter: number }} ref
 * @returns {string}
 */
export function buildUsccbBibleUrl(ref) {
  return `https://bible.usccb.org/bible/${ref.usccbSlug}/${ref.chapter}`;
}

/**
 * Resolves raw address-bar text (after the `nx` keyword) into a destination
 * URL and human-readable description.
 *
 * @param {string} rawInput
 * @returns {{ url: string, description: string, kind: string }}
 */
export function resolveOmniboxInput(rawInput) {
  const trimmed = typeof rawInput === 'string' ? rawInput.trim() : '';
  if (!trimmed) {
    return {
      url: 'https://www.vatican.va/',
      description: 'Open vatican.va',
      kind: 'home',
    };
  }

  // If the user selected a suggestion whose content is already a full URL.
  if (/^https?:\/\//i.test(trimmed)) {
    return {
      url: trimmed,
      description: trimmed,
      kind: 'url',
    };
  }

  const spaceIdx = trimmed.indexOf(' ');
  const prefix = (spaceIdx === -1 ? trimmed : trimmed.slice(0, spaceIdx)).toLowerCase();
  const rest = spaceIdx === -1 ? '' : trimmed.slice(spaceIdx + 1).trim();

  // Catechism of the Catholic Church: `nx ccc 1234` or `nx ccc baptism`
  if (prefix === 'ccc' || prefix === 'catechism') {
    if (!rest) {
      return {
        url: 'https://www.catholiccrossreference.online/catechism/',
        description: 'Open the Catechism of the Catholic Church',
        kind: 'ccc',
      };
    }
    const isParagraph = /^\d+(?:\s*[-–]\s*\d+)?$/.test(rest);
    const normalized = isParagraph ? rest.replace(/\s+/g, '').replace('–', '-') : rest;
    return {
      url: `https://www.catholiccrossreference.online/catechism/#!/search/${encodeURIComponent(normalized)}`,
      description: isParagraph
        ? `Catechism of the Catholic Church §${normalized}`
        : `Search the Catechism for "${rest}"`,
      kind: 'ccc',
    };
  }

  // Code of Canon Law (1983 CIC): `nx cic 1251` or `nx canon 983`
  if (prefix === 'cic' || prefix === 'canon') {
    if (!rest) {
      return {
        url: 'https://www.iuscangreg.it/cic1983.php?lang=EN',
        description: 'Open the 1983 Code of Canon Law',
        kind: 'cic',
      };
    }
    const canonMatch = /^(\d+)$/.exec(rest);
    if (canonMatch) {
      const canon = canonMatch[1];
      return {
        url: `https://www.iuscangreg.it/cic1983.php/${canon}?lang=EN`,
        description: `Code of Canon Law, Canon ${canon}`,
        kind: 'cic',
      };
    }
    return {
      url: `https://www.vatican.va/content/vatican/en/search.html?q=${encodeURIComponent(`canon law ${rest}`)}`,
      description: `Search Canon Law on vatican.va for "${rest}"`,
      kind: 'cic',
    };
  }

  // New Advent: `nx na eucharist`, `nx summa trinity`, `nx fathers augustine`
  if (prefix === 'na' || prefix === 'newadvent') {
    if (!rest) {
      return {
        url: 'https://www.newadvent.org/',
        description: 'Open New Advent',
        kind: 'newadvent',
      };
    }
    return {
      url: `https://www.newadvent.org/utility/search.htm?q=${encodeURIComponent(rest)}`,
      description: `Search New Advent for "${rest}"`,
      kind: 'newadvent',
    };
  }

  if (prefix === 'summa') {
    if (!rest) {
      return {
        url: 'https://www.newadvent.org/summa/',
        description: 'Open the Summa Theologiae on New Advent',
        kind: 'newadvent',
      };
    }
    return {
      url: `https://www.newadvent.org/utility/search.htm?q=${encodeURIComponent(`${rest} inurl:summa`)}`,
      description: `Search Summa Theologiae (New Advent) for "${rest}"`,
      kind: 'newadvent',
    };
  }

  if (prefix === 'fathers') {
    if (!rest) {
      return {
        url: 'https://www.newadvent.org/fathers/',
        description: 'Open the Church Fathers on New Advent',
        kind: 'newadvent',
      };
    }
    return {
      url: `https://www.newadvent.org/utility/search.htm?q=${encodeURIComponent(`${rest} inurl:fathers`)}`,
      description: `Search Church Fathers (New Advent) for "${rest}"`,
      kind: 'newadvent',
    };
  }

  // vatican.va: `nx vat lumen gentium`
  if (prefix === 'vat' || prefix === 'vatican') {
    if (!rest) {
      return {
        url: 'https://www.vatican.va/',
        description: 'Open vatican.va',
        kind: 'vatican',
      };
    }
    return {
      url: `https://www.vatican.va/content/vatican/en/search.html?q=${encodeURIComponent(rest)}`,
      description: `Search vatican.va for "${rest}"`,
      kind: 'vatican',
    };
  }

  // Explicit `nx bible jn 3:16`
  if (prefix === 'bible' && rest) {
    const ref = parseBibleReference(rest);
    if (ref) {
      return {
        url: buildBibleGatewayUrl(ref),
        description: `Read ${ref.formatted} (RSV-CE)`,
        kind: 'bible',
      };
    }
  }

  // Bare Bible reference: `nx jn 3:16`, `nx 1 cor 13:4-7`, `nx ps 23`
  const bareRef = parseBibleReference(trimmed);
  if (bareRef) {
    return {
      url: buildBibleGatewayUrl(bareRef),
      description: `Read ${bareRef.formatted} (RSV-CE)`,
      kind: 'bible',
    };
  }

  // Fallback: search vatican.va.
  return {
    url: `https://www.vatican.va/content/vatican/en/search.html?q=${encodeURIComponent(trimmed)}`,
    description: `Search vatican.va for "${trimmed}"`,
    kind: 'vatican',
  };
}

/**
 * Builds omnibox dropdown suggestions for `rawInput`.
 *
 * @param {string} rawInput
 * @returns {Array<{ content: string, description: string }>}
 */
export function buildOmniboxSuggestions(rawInput) {
  const trimmed = typeof rawInput === 'string' ? rawInput.trim() : '';
  if (!trimmed) {
    return [
      { content: 'ccc 1234', description: 'Catechism paragraph — e.g. nx ccc 1234' },
      { content: 'jn 3:16', description: 'Bible passage — e.g. nx jn 3:16' },
      { content: 'cic 1251', description: 'Code of Canon Law — e.g. nx cic 1251' },
      { content: 'na eucharist', description: 'New Advent — e.g. nx na eucharist' },
      { content: 'vat lumen gentium', description: 'vatican.va — e.g. nx vat lumen gentium' },
    ];
  }

  const resolved = resolveOmniboxInput(trimmed);

  // For Bible references, offer both RSV-CE (BibleGateway) and USCCB (NABRE chapter).
  if (resolved.kind === 'bible') {
    const queryText = trimmed.toLowerCase().startsWith('bible ')
      ? trimmed.slice(6).trim()
      : trimmed;
    const ref = parseBibleReference(queryText);
    if (ref) {
      return [
        { content: buildBibleGatewayUrl(ref), description: `Read ${ref.formatted} (RSV-CE on BibleGateway)` },
        { content: buildUsccbBibleUrl(ref), description: `Read ${ref.book} ${ref.chapter} (NABRE on USCCB)` },
      ];
    }
  }

  // If the user typed a prefixed command, return its direct suggestion.
  const firstWord = trimmed.split(/\s+/)[0].toLowerCase();
  if (
    ['ccc', 'catechism', 'cic', 'canon', 'na', 'newadvent', 'summa', 'fathers', 'vat', 'vatican'].includes(
      firstWord,
    )
  ) {
    return [{ content: resolved.url, description: resolved.description }];
  }

  // Otherwise offer searches across vatican.va, New Advent, and the Catechism.
  return [
    {
      content: `https://www.vatican.va/content/vatican/en/search.html?q=${encodeURIComponent(trimmed)}`,
      description: `Search vatican.va for "${trimmed}"`,
    },
    {
      content: `https://www.newadvent.org/utility/search.htm?q=${encodeURIComponent(trimmed)}`,
      description: `Search New Advent for "${trimmed}"`,
    },
    {
      content: `https://www.catholiccrossreference.online/catechism/#!/search/${encodeURIComponent(trimmed)}`,
      description: `Search the Catechism for "${trimmed}"`,
    },
  ];
}
