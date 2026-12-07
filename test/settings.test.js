import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  DEFAULT_SETTINGS,
  FALLBACK_NATIONS,
  GENERAL_NATION,
  buildNationOptions,
  formatNationLabel,
  normalizeNation,
  normalizeSettings,
} from '../extension/lib/settings.js';

test('normalizeNation accepts valid ISO codes and falls back to GENERAL', () => {
  assert.equal(normalizeNation('us'), 'US');
  assert.equal(normalizeNation(' it '), 'IT');
  assert.equal(normalizeNation('GENERAL'), GENERAL_NATION);
  assert.equal(normalizeNation(''), GENERAL_NATION);
  assert.equal(normalizeNation('USA'), GENERAL_NATION);
  assert.equal(normalizeNation(null), GENERAL_NATION);
  assert.equal(normalizeNation(42), GENERAL_NATION);
});

test('normalizeSettings merges defaults and sanitizes values', () => {
  assert.deepEqual(normalizeSettings(undefined), DEFAULT_SETTINGS);
  assert.deepEqual(normalizeSettings({ nation: 'ca', themeEnabled: false }), {
    nation: 'CA',
    themeEnabled: false,
    goldOnSolemnities: false,
    blackOnAllSouls: false,
    massFinderLocation: false,
    angelusEnabled: false,
    angelusTimes: ['06:00', '12:00', '18:00'],
    divineMercyEnabled: false,
    fastingNoticesEnabled: false,
    holyDayNoticesEnabled: false,
    bibleHoverEnabled: false,
    lentModeEnabled: false,
    lentAllowSundays: true,
    lentSites: [],
  });
  assert.deepEqual(
    normalizeSettings({
      nation: 'invalid',
      themeEnabled: 'yes',
      goldOnSolemnities: true,
      blackOnAllSouls: true,
      massFinderLocation: true,
      angelusEnabled: true,
      angelusTimes: ['18:00', '12:00'],
      divineMercyEnabled: true,
      fastingNoticesEnabled: true,
      holyDayNoticesEnabled: true,
      bibleHoverEnabled: true,
      lentModeEnabled: true,
      lentAllowSundays: false,
      lentSites: ['www.reddit.com', 'x.com'],
    }),
    {
      nation: GENERAL_NATION,
      themeEnabled: true,
      goldOnSolemnities: true,
      blackOnAllSouls: true,
      massFinderLocation: true,
      angelusEnabled: true,
      angelusTimes: ['12:00', '18:00'],
      divineMercyEnabled: true,
      fastingNoticesEnabled: true,
      holyDayNoticesEnabled: true,
      bibleHoverEnabled: true,
      lentModeEnabled: true,
      lentAllowSundays: false,
      lentSites: ['reddit.com', 'x.com'],
    },
  );
});

test('formatNationLabel returns readable labels', () => {
  assert.equal(formatNationLabel(GENERAL_NATION), 'General Roman Calendar');
  assert.equal(formatNationLabel('US', 'en'), 'United States');
  assert.equal(formatNationLabel('IT', 'en'), 'Italy');
});

test('buildNationOptions puts General Roman Calendar first and deduplicates nations', () => {
  const options = buildNationOptions(['us', 'CA', 'US', GENERAL_NATION, 'IT'], 'en');
  assert.equal(options[0].code, GENERAL_NATION);
  assert.deepEqual(
    options.slice(1).map((o) => o.code),
    ['CA', 'IT', 'US'],
  );
});

test('buildNationOptions defaults to FALLBACK_NATIONS', () => {
  const options = buildNationOptions();
  assert.equal(options.length, FALLBACK_NATIONS.length + 1);
  assert.equal(options[0].code, GENERAL_NATION);
});
