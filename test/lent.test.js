import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  LENT_RULE_ID_BASE,
  buildLentBlockingRules,
  getLentModeStatus,
  isInLentPenitentialWindow,
  isLentBlockingActive,
  normalizeLentSites,
  normalizeSiteEntry,
  siteHostPermissions,
} from '../extension/lib/lent.js';
import { normalizeSettings } from '../extension/lib/settings.js';

describe('normalizeSiteEntry and normalizeLentSites', () => {
  it('normalizes bare domains, www prefixes, and full URLs', () => {
    assert.equal(normalizeSiteEntry('reddit.com'), 'reddit.com');
    assert.equal(normalizeSiteEntry('  WWW.YouTube.com/watch?v=123  '), 'youtube.com');
    assert.equal(normalizeSiteEntry('https://old.reddit.com/r/all'), 'old.reddit.com');
    assert.equal(normalizeSiteEntry('http://x.com:443/home'), 'x.com');
  });

  it('rejects empty, single-label, IP, and malformed entries', () => {
    assert.equal(normalizeSiteEntry(''), null);
    assert.equal(normalizeSiteEntry('   '), null);
    assert.equal(normalizeSiteEntry('localhost'), null);
    assert.equal(normalizeSiteEntry('127.0.0.1'), null);
    assert.equal(normalizeSiteEntry('not a url'), null);
    assert.equal(normalizeSiteEntry(null), null);
  });

  it('deduplicates, filters, and sorts site lists', () => {
    assert.deepEqual(
      normalizeLentSites([
        'https://www.reddit.com',
        'REDDIT.COM/r/news',
        'youtube.com',
        'bad',
        'x.com',
      ]),
      ['reddit.com', 'x.com', 'youtube.com'],
    );
    assert.deepEqual(normalizeLentSites(null), []);
  });

  it('integrates Lent defaults into normalizeSettings', () => {
    const defaults = normalizeSettings();
    assert.equal(defaults.lentModeEnabled, false);
    assert.equal(defaults.lentAllowSundays, true);
    assert.deepEqual(defaults.lentSites, []);

    const custom = normalizeSettings({
      lentModeEnabled: true,
      lentAllowSundays: false,
      lentSites: ['www.reddit.com', 'x.com'],
    });
    assert.equal(custom.lentModeEnabled, true);
    assert.equal(custom.lentAllowSundays, false);
    assert.deepEqual(custom.lentSites, ['reddit.com', 'x.com']);
  });
});

describe('isInLentPenitentialWindow', () => {
  // In 2026: Ash Wednesday is Feb 18, Easter Sunday is Apr 5.
  it('returns false on Shrove Tuesday and true on Ash Wednesday', () => {
    assert.equal(isInLentPenitentialWindow(new Date(2026, 1, 17, 23, 59)), false);
    assert.equal(isInLentPenitentialWindow(new Date(2026, 1, 18, 0, 1)), true);
  });

  it('returns true through Holy Thursday, Good Friday, and Holy Saturday', () => {
    assert.equal(isInLentPenitentialWindow(new Date(2026, 3, 2, 12, 0)), true);
    assert.equal(isInLentPenitentialWindow(new Date(2026, 3, 3, 12, 0)), true);
    assert.equal(isInLentPenitentialWindow(new Date(2026, 3, 4, 23, 59)), true);
  });

  it('returns false on Easter Sunday and later', () => {
    assert.equal(isInLentPenitentialWindow(new Date(2026, 3, 5, 0, 1)), false);
    assert.equal(isInLentPenitentialWindow(new Date(2026, 6, 15, 12, 0)), false);
  });
});

describe('isLentBlockingActive and getLentModeStatus', () => {
  const baseSettings = {
    lentModeEnabled: true,
    lentAllowSundays: true,
    lentSites: ['reddit.com'],
  };

  it('blocks on weekdays in Lent when enabled with sites', () => {
    // 2026-02-18 is Ash Wednesday
    assert.equal(isLentBlockingActive(baseSettings, new Date(2026, 1, 18, 10, 0)), true);
  });

  it('pauses on Sundays in Lent when lentAllowSundays is true', () => {
    // 2026-02-22 is First Sunday of Lent
    const sunday = new Date(2026, 1, 22, 10, 0);
    assert.equal(isLentBlockingActive(baseSettings, sunday), false);

    const status = getLentModeStatus(baseSettings, sunday);
    assert.equal(status.active, false);
    assert.equal(status.pausedForSunday, true);

    const strict = { ...baseSettings, lentAllowSundays: false };
    assert.equal(isLentBlockingActive(strict, sunday), true);
  });

  it('returns false when disabled, empty site list, or outside Lent', () => {
    const ashWed = new Date(2026, 1, 18, 10, 0);
    assert.equal(
      isLentBlockingActive({ ...baseSettings, lentModeEnabled: false }, ashWed),
      false,
    );
    assert.equal(
      isLentBlockingActive({ ...baseSettings, lentSites: [] }, ashWed),
      false,
    );
    assert.equal(
      isLentBlockingActive(baseSettings, new Date(2026, 3, 5, 10, 0)),
      false,
    );
  });

  it('reports next year Ash Wednesday and Easter once Easter has arrived', () => {
    // On Easter 2026 (Apr 5), upcoming Lent is 2027 (Ash Wed Feb 10, Easter Mar 28)
    const status = getLentModeStatus(baseSettings, new Date(2026, 3, 5, 12, 0));
    assert.equal(status.inLentWindow, false);
    assert.equal(status.ashWednesday, '2027-02-10');
    assert.equal(status.easter, '2027-03-28');
  });
});

describe('siteHostPermissions and buildLentBlockingRules', () => {
  it('builds root and wildcard subdomain origin patterns', () => {
    assert.deepEqual(siteHostPermissions('reddit.com'), [
      '*://reddit.com/*',
      '*://*.reddit.com/*',
    ]);
    assert.deepEqual(siteHostPermissions('invalid'), []);
  });

  it('creates redirect rules for permitted domains and block rules otherwise', () => {
    const rules = buildLentBlockingRules(['youtube.com', 'reddit.com'], {
      redirectDomains: new Set(['reddit.com']),
    });
    assert.equal(rules.length, 2);

    assert.equal(rules[0].id, LENT_RULE_ID_BASE);
    assert.deepEqual(rules[0].action, {
      type: 'redirect',
      redirect: { extensionPath: '/lent/blocked.html?site=reddit.com' },
    });
    assert.deepEqual(rules[0].condition, {
      urlFilter: '||reddit.com^',
      resourceTypes: ['main_frame'],
    });

    assert.equal(rules[1].id, LENT_RULE_ID_BASE + 1);
    assert.deepEqual(rules[1].action, { type: 'block' });
    assert.deepEqual(rules[1].condition, {
      urlFilter: '||youtube.com^',
      resourceTypes: ['main_frame'],
    });
  });
});
