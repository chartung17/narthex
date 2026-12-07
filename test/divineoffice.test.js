import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  buildDivineOfficeDateUrl,
  fetchDivineOfficeHours,
  isDivineOfficeCacheValid,
  parseDivineOfficeHtml,
  resolveDivineOfficeHourUrl,
} from '../extension/lib/divineoffice.js';
import { DIVINE_OFFICE_URL } from '../extension/lib/links.js';

const SAMPLE_HTML = `
  <div class="prayer-grid">
    <a href="https://divineoffice.org/adv-w02-sun-or/?date=20261206"><span>Office of Readings</span></a>
    <a href="https://divineoffice.org/adv-w02-sun-mp/?date=20261206"><span>Morning Prayer</span></a>
    <a href="https://divineoffice.org/adv-w02-sun-dp2/?date=20261206"><span>Midday Prayer</span></a>
    <a href="https://divineoffice.org/adv-w02-sun-ep2/?date=20261206"><span>Evening Prayer</span></a>
    <a href="https://divineoffice.org/ord-sun-np2-w2-w4/?date=20261206"><span>Night Prayer</span></a>
    <a href="https://evil.example.com/phish">Evening Prayer</a>
  </div>
`;

describe('buildDivineOfficeDateUrl', () => {
  it('formats local calendar date as YYYYMMDD', () => {
    assert.equal(
      buildDivineOfficeDateUrl(new Date(2026, 11, 6, 23, 30)),
      'https://divineoffice.org/?date=20261206',
    );
    assert.equal(
      buildDivineOfficeDateUrl(new Date(2026, 0, 5, 0, 10)),
      'https://divineoffice.org/?date=20260105',
    );
  });
});

describe('parseDivineOfficeHtml', () => {
  it('extracts direct URLs for all five canonical hours and ignores non-divineoffice links', () => {
    const hours = parseDivineOfficeHtml(SAMPLE_HTML);
    assert.deepEqual(hours, {
      readings: 'https://divineoffice.org/adv-w02-sun-or/?date=20261206',
      lauds: 'https://divineoffice.org/adv-w02-sun-mp/?date=20261206',
      daytime: 'https://divineoffice.org/adv-w02-sun-dp2/?date=20261206',
      vespers: 'https://divineoffice.org/adv-w02-sun-ep2/?date=20261206',
      compline: 'https://divineoffice.org/ord-sun-np2-w2-w4/?date=20261206',
    });
  });

  it('rejects off-origin URLs', () => {
    const bad = '<a href="https://example.com/ep">Evening Prayer</a>';
    assert.deepEqual(parseDivineOfficeHtml(bad), {});
  });
});

describe('fetchDivineOfficeHours, cache validation, and resolveDivineOfficeHourUrl', () => {
  it('fetches, parses, caches, and resolves direct hour URLs for the matching local date', async () => {
    const dec6 = new Date(2026, 11, 6, 19, 0);
    const mockFetch = async () => ({
      ok: true,
      status: 200,
      text: async () => SAMPLE_HTML,
    });

    const cached = await fetchDivineOfficeHours(dec6, mockFetch);
    assert.equal(cached.dateKey, '2026-12-06');
    assert.equal(isDivineOfficeCacheValid(cached, '2026-12-06'), true);
    assert.equal(isDivineOfficeCacheValid(cached, '2026-12-07'), false);

    const direct = resolveDivineOfficeHourUrl('vespers', cached, dec6);
    assert.deepEqual(direct, {
      url: 'https://divineoffice.org/adv-w02-sun-ep2/?date=20261206',
      isDirect: true,
    });

    // Stale date falls back cleanly to the homepage.
    const stale = resolveDivineOfficeHourUrl('vespers', cached, new Date(2026, 11, 7, 19, 0));
    assert.deepEqual(stale, {
      url: DIVINE_OFFICE_URL,
      isDirect: false,
    });
  });
});
