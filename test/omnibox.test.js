import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  buildBibleGatewayUrl,
  buildOmniboxSuggestions,
  buildUsccbBibleUrl,
  parseBibleReference,
  resolveOmniboxInput,
} from '../extension/lib/omnibox.js';

test('parseBibleReference recognizes Catholic Bible books including Deuterocanonicals', () => {
  assert.deepEqual(parseBibleReference('jn 3:16'), {
    book: 'John',
    usccbSlug: 'john',
    chapter: 3,
    verses: '16',
    formatted: 'John 3:16',
  });

  assert.deepEqual(parseBibleReference('1 Cor. 13:4-7'), {
    book: '1 Corinthians',
    usccbSlug: '1corinthians',
    chapter: 13,
    verses: '4-7',
    formatted: '1 Corinthians 13:4-7',
  });

  assert.deepEqual(parseBibleReference('2 Macc 12:46'), {
    book: '2 Maccabees',
    usccbSlug: '2maccabees',
    chapter: 12,
    verses: '46',
    formatted: '2 Maccabees 12:46',
  });

  assert.deepEqual(parseBibleReference('sir 2:1-6'), {
    book: 'Sirach',
    usccbSlug: 'sirach',
    chapter: 2,
    verses: '1-6',
    formatted: 'Sirach 2:1-6',
  });

  assert.deepEqual(parseBibleReference('ps 23'), {
    book: 'Psalms',
    usccbSlug: 'psalms',
    chapter: 23,
    verses: null,
    formatted: 'Psalms 23',
  });

  assert.equal(parseBibleReference('notabook 3:16'), null);
  assert.equal(parseBibleReference('ccc 1234'), null);
});

test('resolveOmniboxInput routes Catechism, Canon Law, Bible, New Advent, and vatican.va', () => {
  // Catechism paragraph and range
  assert.equal(
    resolveOmniboxInput('ccc 1234').url,
    'https://www.catholiccrossreference.online/catechism/#!/search/1234',
  );
  assert.equal(
    resolveOmniboxInput('ccc 1213-1284').url,
    'https://www.catholiccrossreference.online/catechism/#!/search/1213-1284',
  );
  assert.equal(
    resolveOmniboxInput('ccc baptism').url,
    'https://www.catholiccrossreference.online/catechism/#!/search/baptism',
  );

  // Canon Law
  assert.equal(
    resolveOmniboxInput('cic 1251').url,
    'https://www.iuscangreg.it/cic1983.php/1251?lang=EN',
  );
  assert.equal(
    resolveOmniboxInput('canon 983').url,
    'https://www.iuscangreg.it/cic1983.php/983?lang=EN',
  );
  assert.equal(
    resolveOmniboxInput('cic fasting').url,
    'https://www.vatican.va/content/vatican/en/search.html?q=canon%20law%20fasting',
  );

  // Bible verse (bare and prefixed)
  assert.equal(
    resolveOmniboxInput('jn 3:16').url,
    buildBibleGatewayUrl({ formatted: 'John 3:16' }),
  );
  assert.equal(
    resolveOmniboxInput('bible jn 3:16').url,
    buildBibleGatewayUrl({ formatted: 'John 3:16' }),
  );

  // New Advent, Summa, Church Fathers
  assert.equal(
    resolveOmniboxInput('na eucharist').url,
    'https://www.newadvent.org/utility/search.htm?q=eucharist',
  );
  assert.equal(
    resolveOmniboxInput('summa trinity').url,
    'https://www.newadvent.org/utility/search.htm?q=trinity%20inurl%3Asumma',
  );
  assert.equal(
    resolveOmniboxInput('fathers augustine').url,
    'https://www.newadvent.org/utility/search.htm?q=augustine%20inurl%3Afathers',
  );

  // vatican.va
  assert.equal(
    resolveOmniboxInput('vat lumen gentium').url,
    'https://www.vatican.va/content/vatican/en/search.html?q=lumen%20gentium',
  );

  // Fallback and direct URL passthrough
  assert.equal(
    resolveOmniboxInput('rerum novarum').url,
    'https://www.vatican.va/content/vatican/en/search.html?q=rerum%20novarum',
  );
  assert.equal(
    resolveOmniboxInput('https://bible.usccb.org/bible/john/3').url,
    'https://bible.usccb.org/bible/john/3',
  );
  assert.equal(resolveOmniboxInput('').url, 'https://www.vatican.va/');
});

test('buildOmniboxSuggestions provides helpful defaults, dual Bible links, and multi-site search', () => {
  const defaults = buildOmniboxSuggestions('');
  assert.equal(defaults.length, 5);

  const bibleSuggestions = buildOmniboxSuggestions('jn 3:16');
  assert.equal(bibleSuggestions.length, 2);
  assert.equal(bibleSuggestions[0].content, buildBibleGatewayUrl({ formatted: 'John 3:16' }));
  assert.equal(bibleSuggestions[1].content, buildUsccbBibleUrl({ usccbSlug: 'john', chapter: 3 }));

  const cccSuggestions = buildOmniboxSuggestions('ccc 1234');
  assert.equal(cccSuggestions.length, 1);
  assert.match(cccSuggestions[0].description, /§1234/);

  const generalSuggestions = buildOmniboxSuggestions('transubstantiation');
  assert.equal(generalSuggestions.length, 3);
  assert.match(generalSuggestions[0].content, /vatican\.va/);
  assert.match(generalSuggestions[1].content, /newadvent\.org/);
  assert.match(generalSuggestions[2].content, /catholiccrossreference\.online/);
});
