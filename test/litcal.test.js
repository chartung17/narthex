import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  LITCAL_API_BASE,
  buildCalendarUrl,
  buildMetadataUrl,
  calendarCacheKey,
  fetchAvailableNations,
  fetchCalendar,
  indexCalendarResponse,
  isCacheValidFor,
  normalizeApiColor,
  normalizeApiSeason,
  parseAvailableNations,
  resolveLiturgicalDay,
} from '../extension/lib/litcal.js';
import { COLORS, SEASONS } from '../extension/lib/liturgical.js';

test('normalizeApiColor maps API colors to canonical Narthex colors', () => {
  assert.equal(normalizeApiColor('purple'), COLORS.VIOLET);
  assert.equal(normalizeApiColor('morello'), COLORS.VIOLET);
  assert.equal(normalizeApiColor('white'), COLORS.WHITE);
  assert.equal(normalizeApiColor('red'), COLORS.RED);
  assert.equal(normalizeApiColor('green'), COLORS.GREEN);
  assert.equal(normalizeApiColor('rose'), COLORS.ROSE);
  assert.equal(normalizeApiColor('black'), COLORS.BLACK);
  assert.equal(normalizeApiColor('unknown'), null);
  assert.equal(normalizeApiColor(null), null);
});

test('normalizeApiSeason maps API seasons to canonical Narthex seasons', () => {
  assert.equal(normalizeApiSeason('ADVENT'), SEASONS.ADVENT);
  assert.equal(normalizeApiSeason('CHRISTMAS'), SEASONS.CHRISTMAS);
  assert.equal(normalizeApiSeason('LENT'), SEASONS.LENT);
  assert.equal(normalizeApiSeason('EASTER_TRIDUUM'), SEASONS.TRIDUUM);
  assert.equal(normalizeApiSeason('EASTER'), SEASONS.EASTER);
  assert.equal(normalizeApiSeason('ORDINARY_TIME'), SEASONS.ORDINARY);
  assert.equal(normalizeApiSeason('OTHER'), null);
});

test('buildCalendarUrl builds General Roman and National liturgical-year endpoints', () => {
  assert.equal(
    buildCalendarUrl(2027, 'GENERAL'),
    `${LITCAL_API_BASE}/calendar/2027`,
  );
  assert.equal(
    buildCalendarUrl(2027, 'us'),
    `${LITCAL_API_BASE}/calendar/nation/US/2027`,
  );
  assert.equal(buildMetadataUrl(), `${LITCAL_API_BASE}/calendars`);
  assert.throws(() => buildCalendarUrl(1969, 'US'), RangeError);
});

test('calendarCacheKey produces deterministic nation+liturgicalYear keys', () => {
  assert.equal(calendarCacheKey(2027, 'us'), 'litcal:US:2027');
  assert.equal(calendarCacheKey(2027), 'litcal:GENERAL:2027');
});

test('indexCalendarResponse indexes liturgical-year events across civil years, sorts by grade, and skips vigils', () => {
  // Liturgical year 2027 begins on 2026-11-29 (1st Sunday of Advent) and runs
  // into November 2027.
  const samplePayload = {
    settings: {
      year: 2027,
      year_type: 'LITURGICAL',
      national_calendar: 'US',
      epiphany: 'SUNDAY_JAN2_JAN8',
      ascension: 'SUNDAY',
      corpus_christi: 'SUNDAY',
    },
    litcal: [
      {
        event_key: 'StNicholas',
        name: 'Saint Nicholas, Bishop',
        date: '2026-12-06T00:00:00+00:00',
        color: ['white'],
        grade: 2,
        grade_lcl: 'Optional Memorial',
        grade_display: null,
        liturgical_season: 'ADVENT',
      },
      {
        event_key: 'Advent2',
        name: '2nd Sunday of Advent',
        date: '2026-12-06T00:00:00+00:00',
        color: ['purple'],
        grade: 6,
        grade_lcl: 'Solemnity',
        grade_display: '',
        liturgical_season: 'ADVENT',
      },
      {
        event_key: 'ImmaculateConception_vigil',
        name: 'Immaculate Conception (Vigil)',
        date: '2026-12-07T00:00:00+00:00',
        color: ['white'],
        grade: 6,
        grade_lcl: 'Solemnity',
        grade_display: null,
        liturgical_season: 'ADVENT',
        is_vigil_mass: true,
      },
      {
        event_key: 'ImmaculateConception',
        name: 'Immaculate Conception of the Blessed Virgin Mary',
        date: '2026-12-08T00:00:00+00:00',
        color: ['white'],
        grade: 6,
        grade_lcl: 'Solemnity',
        grade_display: null,
        liturgical_season: 'ADVENT',
        holy_day_of_obligation: true,
      },
    ],
  };

  const indexed = indexCalendarResponse(samplePayload, { fetchedAt: 1000 });
  assert.equal(indexed.year, 2027);
  assert.equal(indexed.nation, 'US');
  assert.deepEqual(indexed.rules, {
    epiphanyOnSunday: true,
    ascensionOnSunday: true,
    corpusChristiOnSunday: true,
  });

  // Vigil entry skipped.
  assert.equal(indexed.days['2026-12-07'], undefined);

  // Dec 6 sorted by grade descending (Sunday before optional memorial) and purple -> violet.
  assert.equal(indexed.days['2026-12-06'].length, 2);
  assert.equal(indexed.days['2026-12-06'][0].key, 'Advent2');
  assert.deepEqual(indexed.days['2026-12-06'][0].colors, [COLORS.VIOLET]);
  assert.equal(indexed.days['2026-12-06'][1].key, 'StNicholas');

  // Dec 8 preserves holyDayOfObligation.
  assert.equal(indexed.days['2026-12-08'][0].holyDayOfObligation, true);
});

test('parseAvailableNations extracts sorted unique two-letter codes', () => {
  assert.deepEqual(
    parseAvailableNations({
      litcal_metadata: { national_calendars_keys: ['US', 'CA', 'IT', 'US'] },
    }),
    ['CA', 'IT', 'US'],
  );
  assert.deepEqual(
    parseAvailableNations({
      litcal_metadata: {
        national_calendars: [{ calendar_id: 'NL' }, { calendar_id: 'HR' }],
      },
    }),
    ['HR', 'NL'],
  );
  assert.deepEqual(parseAvailableNations({}), []);
});

test('isCacheValidFor checks liturgical year, nation, and non-empty days', () => {
  const valid = { year: 2027, nation: 'US', days: { '2026-12-06': [] } };
  assert.equal(isCacheValidFor(valid, 2027, 'US'), true);
  assert.equal(isCacheValidFor(valid, 2027, 'IT'), false);
  assert.equal(isCacheValidFor(valid, 2026, 'US'), false);
  assert.equal(isCacheValidFor({ year: 2027, nation: 'US', days: {} }, 2027, 'US'), false);
  assert.equal(isCacheValidFor(null, 2027, 'US'), false);
});

test('fetchCalendar and fetchAvailableNations work with injected fetchImpl', async () => {
  const mockCalendarFetch = async (url, init) => {
    assert.equal(url, `${LITCAL_API_BASE}/calendar/nation/US/2027`);
    assert.equal(init.headers.Accept, 'application/json');
    return {
      ok: true,
      status: 200,
      async json() {
        return {
          settings: { year: 2027, year_type: 'LITURGICAL', national_calendar: 'US' },
          litcal: [
            {
              event_key: 'Christmas',
              name: 'The Nativity of the Lord',
              date: '2026-12-25T00:00:00+00:00',
              color: ['white'],
              grade: 7,
              grade_lcl: 'Solemnity',
              grade_display: '',
              liturgical_season: 'CHRISTMAS',
            },
          ],
        };
      },
    };
  };

  const cal = await fetchCalendar(2027, 'US', { fetchImpl: mockCalendarFetch });
  assert.equal(cal.days['2026-12-25'][0].name, 'The Nativity of the Lord');

  const failingFetch = async () => ({ ok: false, status: 503 });
  await assert.rejects(() => fetchCalendar(2027, 'US', { fetchImpl: failingFetch }), /HTTP 503/);

  const mockMetaFetch = async () => ({
    ok: true,
    status: 200,
    async json() {
      return { litcal_metadata: { national_calendars_keys: ['US', 'CA'] } };
    },
  });
  const nations = await fetchAvailableNations({ fetchImpl: mockMetaFetch });
  assert.deepEqual(nations, ['CA', 'US']);
});

test('resolveLiturgicalDay merges cached API celebrations and falls back offline', () => {
  const cached = {
    year: 2026,
    nation: 'US',
    fetchedAt: 1000,
    rules: { epiphanyOnSunday: true, ascensionOnSunday: true, corpusChristiOnSunday: true },
    days: {
      '2026-12-13': [
        {
          key: 'Advent3',
          name: '3rd Sunday of Advent',
          grade: 6,
          gradeName: '',
          colors: [COLORS.VIOLET, COLORS.ROSE],
          season: SEASONS.ADVENT,
          holyDayOfObligation: false,
        },
      ],
      '2026-12-08': [
        {
          key: 'ImmaculateConception',
          name: 'Immaculate Conception of the Blessed Virgin Mary',
          grade: 6,
          gradeName: 'Solemnity',
          colors: [COLORS.WHITE],
          season: SEASONS.ADVENT,
          holyDayOfObligation: true,
        },
      ],
    },
  };

  // Prefers rose when rose is among the day's colors (Gaudete Sunday).
  const gaudete = resolveLiturgicalDay(new Date(2026, 11, 13), cached);
  assert.equal(gaudete.source, 'api');
  assert.equal(gaudete.color, COLORS.ROSE);
  assert.equal(gaudete.celebrations.length, 1);

  // Solemnity in Advent overrides seasonal violet with white.
  const immac = resolveLiturgicalDay(new Date(2026, 11, 8), cached);
  assert.equal(immac.source, 'api');
  assert.equal(immac.color, COLORS.WHITE);
  assert.equal(immac.holyDayOfObligation, true);

  // Offline fallback when cache is null or date is missing.
  const offline = resolveLiturgicalDay(new Date(2026, 11, 6), null, { nation: 'US' });
  assert.equal(offline.source, 'offline');
  assert.equal(offline.season, SEASONS.ADVENT);
  assert.equal(offline.color, COLORS.VIOLET);
  assert.deepEqual(offline.celebrations, []);
});
