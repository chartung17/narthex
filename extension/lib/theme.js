// Liturgical color palettes and Firefox theme builder.
//
// Maps a resolved liturgical day and user settings to a canonical theme color
// (violet, white, red, green, rose, optional gold on solemnities, optional
// black on All Souls' Day) and constructs a Firefox `browser.theme.update()`
// payload with WCAG AA (>= 4.5:1) text contrast on every surface.
//
// Pure functions only: no browser APIs, so this module can be unit-tested in
// Node.
//
// Liturgical references:
//   - GIRM §346a–f: liturgical colors (white, red, green, violet, black, rose)
//   - GIRM §346g: festive vestments (gold) on more solemn days

import { COLORS } from './liturgical.js';
import { DEFAULT_SETTINGS, normalizeSettings } from './settings.js';

/** @typedef {'violet'|'white'|'red'|'green'|'rose'|'gold'|'black'} ThemeColor */

/**
 * All supported liturgical theme colors.
 *
 * @type {readonly ThemeColor[]}
 */
export const THEME_COLORS = Object.freeze([
  COLORS.VIOLET,
  COLORS.WHITE,
  COLORS.RED,
  COLORS.GREEN,
  COLORS.ROSE,
  'gold',
  COLORS.BLACK,
]);

/**
 * Human-readable labels for each liturgical theme color.
 *
 * @type {Readonly<Record<ThemeColor, string>>}
 */
export const THEME_COLOR_NAMES = Object.freeze({
  violet: 'Violet',
  white: 'White',
  red: 'Red',
  green: 'Green',
  rose: 'Rose',
  gold: 'Gold',
  black: 'Black',
});

/**
 * Firefox browser.theme palettes and extension-page accents for each
 * liturgical color. Every text/background pair is verified by unit tests to
 * meet WCAG AA (>= 4.5:1 contrast).
 *
 * @type {Readonly<Record<ThemeColor, Readonly<{
 *   colors: Readonly<Record<string, string>>,
 *   pageAccent: Readonly<{ light: string, dark: string }>,
 * }>>>}
 */
export const PALETTES = Object.freeze({
  violet: Object.freeze({
    colors: Object.freeze({
      frame: '#3b2254',
      tab_background_text: '#f7f3fa',
      toolbar: '#4c2e6b',
      toolbar_text: '#f7f3fa',
      tab_selected: '#4c2e6b',
      tab_text: '#f7f3fa',
      tab_line: '#d4b5f0',
      toolbar_field: '#2e1942',
      toolbar_field_text: '#f7f3fa',
      toolbar_field_border: '#68458c',
      toolbar_field_border_focus: '#d4b5f0',
      toolbar_top_separator: '#2a163d',
      toolbar_bottom_separator: '#2a163d',
      popup: '#2e1942',
      popup_text: '#f7f3fa',
      popup_border: '#68458c',
      popup_highlight: '#5e3b82',
      popup_highlight_text: '#ffffff',
      icons: '#f7f3fa',
      icons_attention: '#d4b5f0',
    }),
    pageAccent: Object.freeze({ light: '#5b3380', dark: '#d2b3f0' }),
  }),
  white: Object.freeze({
    colors: Object.freeze({
      frame: '#e8e0d0',
      tab_background_text: '#1f1b16',
      toolbar: '#f7f3ea',
      toolbar_text: '#1f1b16',
      tab_selected: '#f7f3ea',
      tab_text: '#1f1b16',
      tab_line: '#8a6829',
      toolbar_field: '#ffffff',
      toolbar_field_text: '#1f1b16',
      toolbar_field_border: '#c7bca8',
      toolbar_field_border_focus: '#7a5c2e',
      toolbar_top_separator: '#d4cab8',
      toolbar_bottom_separator: '#d4cab8',
      popup: '#faf7f0',
      popup_text: '#1f1b16',
      popup_border: '#c7bca8',
      popup_highlight: '#e6dcc8',
      popup_highlight_text: '#1f1b16',
      icons: '#1f1b16',
      icons_attention: '#7a5c2e',
    }),
    pageAccent: Object.freeze({ light: '#7a5c2e', dark: '#e0c07c' }),
  }),
  red: Object.freeze({
    colors: Object.freeze({
      frame: '#6e1820',
      tab_background_text: '#fdf6f6',
      toolbar: '#85212a',
      toolbar_text: '#fdf6f6',
      tab_selected: '#85212a',
      tab_text: '#fdf6f6',
      tab_line: '#f2b8bd',
      toolbar_field: '#541118',
      toolbar_field_text: '#fdf6f6',
      toolbar_field_border: '#a63842',
      toolbar_field_border_focus: '#f2b8bd',
      toolbar_top_separator: '#4a0e14',
      toolbar_bottom_separator: '#4a0e14',
      popup: '#541118',
      popup_text: '#fdf6f6',
      popup_border: '#a63842',
      popup_highlight: '#8c232d',
      popup_highlight_text: '#ffffff',
      icons: '#fdf6f6',
      icons_attention: '#f2b8bd',
    }),
    pageAccent: Object.freeze({ light: '#8c1d27', dark: '#f09ca3' }),
  }),
  green: Object.freeze({
    colors: Object.freeze({
      frame: '#1c4732',
      tab_background_text: '#f2f7f4',
      toolbar: '#25593f',
      toolbar_text: '#f2f7f4',
      tab_selected: '#25593f',
      tab_text: '#f2f7f4',
      tab_line: '#a6d9bc',
      toolbar_field: '#143625',
      toolbar_field_text: '#f2f7f4',
      toolbar_field_border: '#3b7357',
      toolbar_field_border_focus: '#a6d9bc',
      toolbar_top_separator: '#102b1e',
      toolbar_bottom_separator: '#102b1e',
      popup: '#143625',
      popup_text: '#f2f7f4',
      popup_border: '#3b7357',
      popup_highlight: '#2d6b4c',
      popup_highlight_text: '#ffffff',
      icons: '#f2f7f4',
      icons_attention: '#a6d9bc',
    }),
    pageAccent: Object.freeze({ light: '#1f593b', dark: '#8dd4ab' }),
  }),
  rose: Object.freeze({
    colors: Object.freeze({
      frame: '#752e48',
      tab_background_text: '#fdf5f8',
      toolbar: '#8a3957',
      toolbar_text: '#fdf5f8',
      tab_selected: '#8a3957',
      tab_text: '#fdf5f8',
      tab_line: '#f7c8d9',
      toolbar_field: '#5c2137',
      toolbar_field_text: '#fdf5f8',
      toolbar_field_border: '#ad5374',
      toolbar_field_border_focus: '#f7c8d9',
      toolbar_top_separator: '#4d1a2d',
      toolbar_bottom_separator: '#4d1a2d',
      popup: '#5c2137',
      popup_text: '#fdf5f8',
      popup_border: '#ad5374',
      popup_highlight: '#8f3d5b',
      popup_highlight_text: '#ffffff',
      icons: '#fdf5f8',
      icons_attention: '#f7c8d9',
    }),
    pageAccent: Object.freeze({ light: '#8a3554', dark: '#eba7c0' }),
  }),
  gold: Object.freeze({
    colors: Object.freeze({
      frame: '#594011',
      tab_background_text: '#fdfaf2',
      toolbar: '#6e5017',
      toolbar_text: '#fdfaf2',
      tab_selected: '#6e5017',
      tab_text: '#fdfaf2',
      tab_line: '#f2d58a',
      toolbar_field: '#45310b',
      toolbar_field_text: '#fdfaf2',
      toolbar_field_border: '#946e26',
      toolbar_field_border_focus: '#f2d58a',
      toolbar_top_separator: '#3b2908',
      toolbar_bottom_separator: '#3b2908',
      popup: '#45310b',
      popup_text: '#fdfaf2',
      popup_border: '#946e26',
      popup_highlight: '#785719',
      popup_highlight_text: '#ffffff',
      icons: '#fdfaf2',
      icons_attention: '#f2d58a',
    }),
    pageAccent: Object.freeze({ light: '#785612', dark: '#ebc871' }),
  }),
  black: Object.freeze({
    colors: Object.freeze({
      frame: '#18171a',
      tab_background_text: '#f0eef2',
      toolbar: '#242327',
      toolbar_text: '#f0eef2',
      tab_selected: '#242327',
      tab_text: '#f0eef2',
      tab_line: '#b5b0bd',
      toolbar_field: '#111013',
      toolbar_field_text: '#f0eef2',
      toolbar_field_border: '#494650',
      toolbar_field_border_focus: '#c8c4cf',
      toolbar_top_separator: '#0c0b0d',
      toolbar_bottom_separator: '#0c0b0d',
      popup: '#18171a',
      popup_text: '#f0eef2',
      popup_border: '#494650',
      popup_highlight: '#36343b',
      popup_highlight_text: '#ffffff',
      icons: '#f0eef2',
      icons_attention: '#c8c4cf',
    }),
    pageAccent: Object.freeze({ light: '#3d3a42', dark: '#c8c4cf' }),
  }),
});

/**
 * Returns true if `day` is the Commemoration of All the Faithful Departed
 * (All Souls' Day, November 2; GIRM §346e).
 *
 * @param {{ dateKey?: string, celebrations?: Array<{ key?: string }> }} day
 * @returns {boolean}
 */
export function isAllSoulsDay(day) {
  if (!day || typeof day !== 'object') {
    return false;
  }
  if (typeof day.dateKey === 'string' && day.dateKey.endsWith('-11-02')) {
    return true;
  }
  if (Array.isArray(day.celebrations)) {
    return day.celebrations.some(
      (c) => typeof c?.key === 'string' && /AllSouls/i.test(c.key),
    );
  }
  return false;
}

/**
 * Resolves which theme color should be applied for `day` under `settings`.
 * Returns `null` when browser theming is turned off.
 *
 * @param {{
 *   dateKey?: string,
 *   color?: string,
 *   isSolemnity?: boolean,
 *   celebrations?: Array<{ key?: string }>,
 * }} day
 * @param {Partial<typeof DEFAULT_SETTINGS>} [settings]
 * @returns {ThemeColor | null}
 */
export function resolveThemeColor(day, settings = DEFAULT_SETTINGS) {
  const normalized = normalizeSettings(settings);
  if (!normalized.themeEnabled) {
    return null;
  }

  // GIRM §346e: optional black on All Souls' Day (Nov 2).
  if (normalized.blackOnAllSouls && isAllSoulsDay(day)) {
    return COLORS.BLACK;
  }

  const baseColor =
    day && typeof day.color === 'string' && Object.hasOwn(PALETTES, day.color)
      ? /** @type {ThemeColor} */ (day.color)
      : COLORS.GREEN;

  // GIRM §346g: optional gold on solemnities (never overriding penitential colors).
  if (
    normalized.goldOnSolemnities &&
    day?.isSolemnity === true &&
    baseColor !== COLORS.VIOLET &&
    baseColor !== COLORS.ROSE &&
    baseColor !== COLORS.BLACK
  ) {
    return 'gold';
  }

  return baseColor;
}

/**
 * Builds a Firefox `browser.theme.update()` object for `color`.
 *
 * @param {ThemeColor} color
 * @returns {{ colors: Record<string, string> }}
 */
export function buildFirefoxTheme(color) {
  const palette = Object.hasOwn(PALETTES, color) ? PALETTES[color] : PALETTES.green;
  return {
    colors: { ...palette.colors },
  };
}

/**
 * Returns the light and dark extension-page accent colors for `color`.
 *
 * @param {ThemeColor} color
 * @returns {{ light: string, dark: string }}
 */
export function getPageAccent(color) {
  const palette = Object.hasOwn(PALETTES, color) ? PALETTES[color] : PALETTES.green;
  return { ...palette.pageAccent };
}

/**
 * Computes WCAG 2.1 relative luminance for a 6-digit hex color (e.g. "#3b2254").
 *
 * @param {string} hex
 * @returns {number}
 */
function relativeLuminance(hex) {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!match) {
    throw new RangeError(`Expected 6-digit hex color, got "${hex}"`);
  }
  const channels = [match[1], match[2], match[3]].map((part) => {
    const srgb = parseInt(part, 16) / 255;
    return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

/**
 * Computes the WCAG 2.1 contrast ratio (1 to 21) between two 6-digit hex colors.
 *
 * @param {string} hexA
 * @param {string} hexB
 * @returns {number}
 */
export function contrastRatio(hexA, hexB) {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}
