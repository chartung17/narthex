// Lent mode date window and declarativeNetRequest rule builder.
//
// Pure functions only: no browser APIs, so all liturgical date boundaries and
// rule-generation logic can be unit-tested in Node across time zones.
//
// Liturgical references:
//   - UNLYC §28: Lent runs from Ash Wednesday until the Mass of the Lord's
//     Supper on Holy Thursday.
//   - UNLYC §19: The Easter Triduum (Holy Thursday evening through Holy
//     Saturday) culminates in Easter Sunday. Lenten penances traditionally run
//     from Ash Wednesday through Holy Saturday, with Sundays outside the
//     40 days of fasting.

import { daysBetween, localDateKey } from './dates.js';
import { computeSeasonBoundaries } from './liturgical.js';
import { normalizeLentSites, normalizeSiteEntry } from './settings.js';

export { normalizeLentSites, normalizeSiteEntry };

/**
 * Base rule ID for Lent mode declarativeNetRequest dynamic rules.
 */
export const LENT_RULE_ID_BASE = 1000;

/**
 * Returns `true` if `date` falls within the Lenten penitential window:
 * from Ash Wednesday (inclusive) until Easter Sunday (exclusive), i.e.
 * Ash Wednesday through Holy Saturday (UNLYC §19, §28).
 *
 * @param {Date} [date=new Date()]
 * @returns {boolean}
 */
export function isInLentPenitentialWindow(date = new Date()) {
  const { ashWednesday, easter } = computeSeasonBoundaries(date.getFullYear());
  return daysBetween(ashWednesday, date) >= 0 && daysBetween(date, easter) > 0;
}

/**
 * Returns `true` when Lent mode should actively block sites on local `date`.
 *
 * @param {{ lentModeEnabled: boolean, lentAllowSundays: boolean, lentSites: readonly string[] }} settings
 * @param {Date} [date=new Date()]
 * @returns {boolean}
 */
export function isLentBlockingActive(settings, date = new Date()) {
  if (!settings?.lentModeEnabled) {
    return false;
  }
  const sites = normalizeLentSites(settings.lentSites);
  if (sites.length === 0) {
    return false;
  }
  if (!isInLentPenitentialWindow(date)) {
    return false;
  }
  if (settings.lentAllowSundays && date.getDay() === 0) {
    return false;
  }
  return true;
}

/**
 * Computes a descriptive status snapshot for Lent mode on local `date`,
 * including the upcoming (or current) Ash Wednesday and Easter dates.
 *
 * @param {{ lentModeEnabled: boolean, lentAllowSundays: boolean, lentSites: readonly string[] }} settings
 * @param {Date} [date=new Date()]
 * @returns {{
 *   enabled: boolean,
 *   siteCount: number,
 *   inLentWindow: boolean,
 *   isSunday: boolean,
 *   active: boolean,
 *   pausedForSunday: boolean,
 *   ashWednesday: string,
 *   easter: string,
 * }}
 */
export function getLentModeStatus(settings, date = new Date()) {
  const year = date.getFullYear();
  const thisYear = computeSeasonBoundaries(year);
  const inLentWindow = isInLentPenitentialWindow(date);
  const isSunday = date.getDay() === 0;
  const sites = normalizeLentSites(settings?.lentSites);
  const enabled = Boolean(settings?.lentModeEnabled);
  const active = isLentBlockingActive(settings, date);
  const pausedForSunday =
    enabled && sites.length > 0 && inLentWindow && isSunday && Boolean(settings?.lentAllowSundays);

  // If Easter of this year has already arrived or passed, report next year's
  // Ash Wednesday and Easter as the upcoming Lenten window.
  const target =
    daysBetween(date, thisYear.easter) > 0
      ? thisYear
      : computeSeasonBoundaries(year + 1);

  return {
    enabled,
    siteCount: sites.length,
    inLentWindow,
    isSunday,
    active,
    pausedForSunday,
    ashWednesday: localDateKey(target.ashWednesday),
    easter: localDateKey(target.easter),
  };
}

/**
 * Returns the optional host-permission origin patterns needed to redirect a
 * specific domain to Narthex's Lent mode notice page.
 *
 * @param {string} site Normalized domain name (e.g. "reddit.com").
 * @returns {string[]}
 */
export function siteHostPermissions(site) {
  const normalized = normalizeSiteEntry(site);
  if (!normalized) {
    return [];
  }
  return [`*://${normalized}/*`, `*://*.${normalized}/*`];
}

/**
 * Builds Manifest V3 `declarativeNetRequest` dynamic rules for `sites`.
 *
 * Sites present in `redirectDomains` redirect main-frame navigations to
 * `/lent/blocked.html?site=<domain>` (which requires host permission for that
 * domain); other sites use a plain `block` action (which requires no host
 * permission).
 *
 * @param {readonly string[]} sites
 * @param {{ redirectDomains?: ReadonlySet<string> }} [options]
 * @returns {Array<{
 *   id: number,
 *   priority: number,
 *   action: { type: 'block' } | { type: 'redirect', redirect: { extensionPath: string } },
 *   condition: { urlFilter: string, resourceTypes: string[] },
 * }>}
 */
export function buildLentBlockingRules(sites, { redirectDomains = new Set() } = {}) {
  const normalized = normalizeLentSites(sites);
  return normalized.map((site, index) => {
    const canRedirect = redirectDomains.has(site);
    return {
      id: LENT_RULE_ID_BASE + index,
      priority: 1,
      action: canRedirect
        ? {
            type: 'redirect',
            redirect: {
              extensionPath: `/lent/blocked.html?site=${encodeURIComponent(site)}`,
            },
          }
        : { type: 'block' },
      condition: {
        urlFilter: `||${site}^`,
        resourceTypes: ['main_frame'],
      },
    };
  });
}
