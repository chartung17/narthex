import { test } from 'node:test';
import assert from 'node:assert/strict';

import { COLORS, getLiturgicalDay } from '../extension/lib/liturgical.js';
import {
  PALETTES,
  THEME_COLORS,
  THEME_COLOR_NAMES,
  buildFirefoxTheme,
  contrastRatio,
  getPageAccent,
  isAllSoulsDay,
  resolveThemeColor,
} from '../extension/lib/theme.js';

const LIGHT_PAGE_BG = '#ffffff';
const DARK_PAGE_BG = '#1c1a17';

test('resolveThemeColor returns null when theming is disabled', () => {
  const day = getLiturgicalDay(new Date(2026, 11, 25));
  assert.equal(resolveThemeColor(day, { themeEnabled: false }), null);
});

test('resolveThemeColor follows default liturgical colors including rose on Gaudete and Laetare', () => {
  // 2nd Sunday of Advent -> violet
  assert.equal(resolveThemeColor(getLiturgicalDay(new Date(2026, 11, 6))), COLORS.VIOLET);
  // Gaudete Sunday -> rose
  assert.equal(resolveThemeColor(getLiturgicalDay(new Date(2026, 11, 13))), COLORS.ROSE);
  // Laetare Sunday -> rose
  assert.equal(resolveThemeColor(getLiturgicalDay(new Date(2026, 2, 15))), COLORS.ROSE);
  // Christmas -> white
  assert.equal(resolveThemeColor(getLiturgicalDay(new Date(2026, 11, 25))), COLORS.WHITE);
  // Pentecost -> red
  assert.equal(resolveThemeColor(getLiturgicalDay(new Date(2026, 4, 24))), COLORS.RED);
  // Ordinary Time weekday -> green
  assert.equal(resolveThemeColor(getLiturgicalDay(new Date(2026, 6, 15))), COLORS.GREEN);
});

test('resolveThemeColor applies optional gold on solemnities only when enabled', () => {
  const christmas = getLiturgicalDay(new Date(2026, 11, 25));
  assert.equal(resolveThemeColor(christmas, { goldOnSolemnities: false }), COLORS.WHITE);
  assert.equal(resolveThemeColor(christmas, { goldOnSolemnities: true }), COLORS.GOLD);

  const easter = getLiturgicalDay(new Date(2026, 3, 5));
  assert.equal(resolveThemeColor(easter, { goldOnSolemnities: true }), COLORS.GOLD);

  // Ordinary weekday is not a solemnity.
  const weekday = getLiturgicalDay(new Date(2026, 6, 15));
  assert.equal(resolveThemeColor(weekday, { goldOnSolemnities: true }), COLORS.GREEN);

  // Penitential days (Ash Wednesday, Good Friday, Sundays of Advent/Lent) never turn gold.
  const advent2 = getLiturgicalDay(new Date(2026, 11, 6));
  assert.equal(resolveThemeColor(advent2, { goldOnSolemnities: true }), COLORS.VIOLET);
  const goodFriday = getLiturgicalDay(new Date(2026, 3, 3));
  assert.equal(resolveThemeColor(goodFriday, { goldOnSolemnities: true }), COLORS.RED);
  const gaudete = getLiturgicalDay(new Date(2026, 11, 13));
  assert.equal(resolveThemeColor(gaudete, { goldOnSolemnities: true }), COLORS.ROSE);
});

test('resolveThemeColor applies optional black on All Souls Day (November 2)', () => {
  const allSouls = { dateKey: '2026-11-02', color: COLORS.VIOLET, isSolemnity: false };
  assert.equal(isAllSoulsDay(allSouls), true);
  assert.equal(resolveThemeColor(allSouls, { blackOnAllSouls: false }), COLORS.VIOLET);
  assert.equal(resolveThemeColor(allSouls, { blackOnAllSouls: true }), COLORS.BLACK);

  // Also detects All Souls via API celebration key.
  assert.equal(
    isAllSoulsDay({ dateKey: '2026-11-03', celebrations: [{ key: 'AllSouls' }] }),
    true,
  );
  assert.equal(isAllSoulsDay({ dateKey: '2026-11-01', celebrations: [] }), false);
});

test('buildFirefoxTheme and getPageAccent return cloned objects and fall back safely', () => {
  const theme = buildFirefoxTheme('violet');
  assert.equal(theme.colors.frame, PALETTES.violet.colors.frame);
  theme.colors.frame = '#000000';
  assert.notEqual(PALETTES.violet.colors.frame, '#000000');

  assert.deepEqual(
    buildFirefoxTheme(/** @type {any} */ ('unknown')).colors,
    PALETTES.green.colors,
  );
  assert.deepEqual(getPageAccent('rose'), PALETTES.rose.pageAccent);
  assert.deepEqual(
    getPageAccent(/** @type {any} */ ('unknown')),
    PALETTES.green.pageAccent,
  );
});

test('every liturgical theme palette meets WCAG AA (>= 4.5:1) contrast on all surfaces', () => {
  for (const color of THEME_COLORS) {
    assert.ok(THEME_COLOR_NAMES[color], `label exists for ${color}`);
    const { colors, pageAccent } = PALETTES[color];

    const pairs = [
      ['tab_background_text on frame', colors.tab_background_text, colors.frame],
      ['toolbar_text on toolbar', colors.toolbar_text, colors.toolbar],
      ['tab_text on tab_selected', colors.tab_text, colors.tab_selected],
      ['toolbar_field_text on toolbar_field', colors.toolbar_field_text, colors.toolbar_field],
      ['popup_text on popup', colors.popup_text, colors.popup],
      ['popup_highlight_text on popup_highlight', colors.popup_highlight_text, colors.popup_highlight],
      ['pageAccent.light on light bg', pageAccent.light, LIGHT_PAGE_BG],
      ['pageAccent.dark on dark bg', pageAccent.dark, DARK_PAGE_BG],
    ];

    for (const [label, fg, bg] of pairs) {
      const ratio = contrastRatio(fg, bg);
      assert.ok(
        ratio >= 4.5,
        `${color} (${label}: ${fg} on ${bg}) contrast ${ratio.toFixed(2)}:1 must be >= 4.5:1`,
      );
    }
  }
});

test('white theme surfaces are pure white and gold surfaces are bright', () => {
  const white = PALETTES.white.colors;
  for (const key of ['frame', 'toolbar', 'tab_selected', 'popup']) {
    assert.equal(white[key], '#ffffff', key);
  }
  // A gold dark enough to need light text reads as brown.
  const gold = PALETTES.gold.colors;
  for (const key of ['frame', 'toolbar', 'tab_selected', 'popup']) {
    assert.ok(contrastRatio(gold[key], '#000000') > 9, `gold ${key} is bright`);
  }
});

test('rose surfaces are light pink, clearly distinct from red', () => {
  const rose = PALETTES.rose.colors;
  for (const key of ['frame', 'toolbar', 'tab_selected', 'popup']) {
    assert.ok(contrastRatio(rose[key], '#000000') > 9, `rose ${key} is light`);
  }
});

test('contrastRatio computes known WCAG values and rejects invalid hex', () => {
  assert.equal(Math.round(contrastRatio('#000000', '#ffffff')), 21);
  assert.equal(contrastRatio('#123456', '#123456'), 1);
  assert.throws(() => contrastRatio('#fff', '#000000'), RangeError);
});
