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

/** @typedef {import('./liturgical.js').LiturgicalColor} ThemeColor */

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
  COLORS.GOLD,
  COLORS.BLACK,
]);

/**
 * Human-readable labels for each liturgical theme color.
 *
 * @type {Readonly<Record<ThemeColor, string>>}
 */
export const THEME_COLOR_NAMES = Object.freeze({
  [COLORS.VIOLET]: 'Violet',
  [COLORS.WHITE]: 'White',
  [COLORS.RED]: 'Red',
  [COLORS.GREEN]: 'Green',
  [COLORS.ROSE]: 'Rose',
  [COLORS.GOLD]: 'Gold',
  [COLORS.BLACK]: 'Black',
});

// Shared neutral hex codes.
const PURE_WHITE = '#ffffff';
const INK_DARK = '#1c1c1f';

// Violet palette hex codes.
const VIOLET_FRAME = '#3b2254';
const VIOLET_TOOLBAR = '#4c2e6b';
const VIOLET_FIELD = '#2e1942';
const VIOLET_SEPARATOR = '#2a163d';
const VIOLET_BORDER = '#68458c';
const VIOLET_HIGHLIGHT = '#5e3b82';
const VIOLET_ACCENT = '#d4b5f0';
const VIOLET_TEXT = '#f7f3fa';
const VIOLET_PAGE_LIGHT = '#5b3380';
const VIOLET_PAGE_DARK = '#d2b3f0';

// Bright gold for lines and borders on white. Too light for text on white:
// any gold dark enough to pass WCAG AA there reads as brown, so text on white
// and gold days is ink instead.
const GOLD_LINE = '#d4af37';
const GOLD_BRIGHT = '#f2cf63';

// White palette hex codes.
const WHITE_FIELD = '#f3f3f5';
const WHITE_SEPARATOR = '#dedee2';
const WHITE_BORDER = '#c9c9cf';
const WHITE_HIGHLIGHT = '#ececef';

// Red palette hex codes.
const RED_FRAME = '#6e1820';
const RED_TOOLBAR = '#85212a';
const RED_FIELD = '#541118';
const RED_SEPARATOR = '#4a0e14';
const RED_BORDER = '#a63842';
const RED_HIGHLIGHT = '#8c232d';
const RED_ACCENT = '#f2b8bd';
const RED_TEXT = '#fdf6f6';
const RED_PAGE_LIGHT = '#8c1d27';
const RED_PAGE_DARK = '#f09ca3';

// Green palette hex codes.
const GREEN_FRAME = '#1c4732';
const GREEN_TOOLBAR = '#25593f';
const GREEN_FIELD = '#143625';
const GREEN_SEPARATOR = '#102b1e';
const GREEN_BORDER = '#3b7357';
const GREEN_HIGHLIGHT = '#2d6b4c';
const GREEN_ACCENT = '#a6d9bc';
const GREEN_TEXT = '#f2f7f4';
const GREEN_PAGE_LIGHT = '#1f593b';
const GREEN_PAGE_DARK = '#8dd4ab';

// Rose palette hex codes. Light surfaces with dark text, like gold: a rose
// dark enough for light text reads as burgundy, too close to red.
const ROSE_FRAME = '#e79ab4';
const ROSE_TOOLBAR = '#f3bfcf';
const ROSE_FIELD = '#fff0f5';
const ROSE_SEPARATOR = '#d27f9c';
const ROSE_HIGHLIGHT = '#f7d0dc';
const ROSE_PAGE_LIGHT = '#b5305f';
const ROSE_PAGE_DARK = '#f5a9c4';
const ROSE_LINE = '#e07a9b';

// Gold palette hex codes.
const GOLD_FRAME = '#d4af37';
const GOLD_TOOLBAR = '#ebcb5b';
const GOLD_FIELD = '#fff6d6';
const GOLD_SEPARATOR = '#bf9a26';
const GOLD_HIGHLIGHT = '#f2d879';

// Black palette hex codes.
const BLACK_FRAME = '#18171a';
const BLACK_TOOLBAR = '#242327';
const BLACK_FIELD = '#111013';
const BLACK_SEPARATOR = '#0c0b0d';
const BLACK_BORDER = '#494650';
const BLACK_HIGHLIGHT = '#36343b';
const BLACK_TAB_LINE = '#b5b0bd';
const BLACK_ACCENT = '#c8c4cf';
const BLACK_TEXT = '#f0eef2';
const BLACK_PAGE_LIGHT = '#3d3a42';

/**
 * Firefox browser.theme palettes and extension-page accents for each
 * liturgical color. Every text/background pair is verified by unit tests to
 * meet WCAG AA (>= 4.5:1 contrast).
 *
 * @type {Readonly<Record<ThemeColor, Readonly<{
 *   colors: Readonly<Record<string, string>>,
 *   pageAccent: Readonly<{ light: string, dark: string, lineLight: string, lineDark: string }>,
 * }>>>}
 */
export const PALETTES = Object.freeze({
  [COLORS.VIOLET]: Object.freeze({
    colors: Object.freeze({
      frame: VIOLET_FRAME,
      tab_background_text: VIOLET_TEXT,
      toolbar: VIOLET_TOOLBAR,
      toolbar_text: VIOLET_TEXT,
      tab_selected: VIOLET_TOOLBAR,
      tab_text: VIOLET_TEXT,
      tab_line: VIOLET_ACCENT,
      toolbar_field: VIOLET_FIELD,
      toolbar_field_text: VIOLET_TEXT,
      toolbar_field_border: VIOLET_BORDER,
      toolbar_field_border_focus: VIOLET_ACCENT,
      toolbar_top_separator: VIOLET_SEPARATOR,
      toolbar_bottom_separator: VIOLET_SEPARATOR,
      popup: VIOLET_FIELD,
      popup_text: VIOLET_TEXT,
      popup_border: VIOLET_BORDER,
      popup_highlight: VIOLET_HIGHLIGHT,
      popup_highlight_text: PURE_WHITE,
      icons: VIOLET_TEXT,
      icons_attention: VIOLET_ACCENT,
    }),
    pageAccent: Object.freeze({
      light: VIOLET_PAGE_LIGHT,
      dark: VIOLET_PAGE_DARK,
      lineLight: VIOLET_PAGE_LIGHT,
      lineDark: VIOLET_PAGE_DARK,
    }),
  }),
  [COLORS.WHITE]: Object.freeze({
    colors: Object.freeze({
      frame: PURE_WHITE,
      tab_background_text: INK_DARK,
      toolbar: PURE_WHITE,
      toolbar_text: INK_DARK,
      tab_selected: PURE_WHITE,
      tab_text: INK_DARK,
      tab_line: GOLD_LINE,
      toolbar_field: WHITE_FIELD,
      toolbar_field_text: INK_DARK,
      toolbar_field_border: WHITE_BORDER,
      toolbar_field_border_focus: GOLD_LINE,
      toolbar_top_separator: WHITE_SEPARATOR,
      toolbar_bottom_separator: WHITE_SEPARATOR,
      popup: PURE_WHITE,
      popup_text: INK_DARK,
      popup_border: WHITE_BORDER,
      popup_highlight: WHITE_HIGHLIGHT,
      popup_highlight_text: INK_DARK,
      icons: INK_DARK,
      icons_attention: GOLD_LINE,
    }),
    pageAccent: Object.freeze({
      light: INK_DARK,
      dark: GOLD_BRIGHT,
      lineLight: GOLD_LINE,
      lineDark: GOLD_BRIGHT,
    }),
  }),
  [COLORS.RED]: Object.freeze({
    colors: Object.freeze({
      frame: RED_FRAME,
      tab_background_text: RED_TEXT,
      toolbar: RED_TOOLBAR,
      toolbar_text: RED_TEXT,
      tab_selected: RED_TOOLBAR,
      tab_text: RED_TEXT,
      tab_line: RED_ACCENT,
      toolbar_field: RED_FIELD,
      toolbar_field_text: RED_TEXT,
      toolbar_field_border: RED_BORDER,
      toolbar_field_border_focus: RED_ACCENT,
      toolbar_top_separator: RED_SEPARATOR,
      toolbar_bottom_separator: RED_SEPARATOR,
      popup: RED_FIELD,
      popup_text: RED_TEXT,
      popup_border: RED_BORDER,
      popup_highlight: RED_HIGHLIGHT,
      popup_highlight_text: PURE_WHITE,
      icons: RED_TEXT,
      icons_attention: RED_ACCENT,
    }),
    pageAccent: Object.freeze({
      light: RED_PAGE_LIGHT,
      dark: RED_PAGE_DARK,
      lineLight: RED_PAGE_LIGHT,
      lineDark: RED_PAGE_DARK,
    }),
  }),
  [COLORS.GREEN]: Object.freeze({
    colors: Object.freeze({
      frame: GREEN_FRAME,
      tab_background_text: GREEN_TEXT,
      toolbar: GREEN_TOOLBAR,
      toolbar_text: GREEN_TEXT,
      tab_selected: GREEN_TOOLBAR,
      tab_text: GREEN_TEXT,
      tab_line: GREEN_ACCENT,
      toolbar_field: GREEN_FIELD,
      toolbar_field_text: GREEN_TEXT,
      toolbar_field_border: GREEN_BORDER,
      toolbar_field_border_focus: GREEN_ACCENT,
      toolbar_top_separator: GREEN_SEPARATOR,
      toolbar_bottom_separator: GREEN_SEPARATOR,
      popup: GREEN_FIELD,
      popup_text: GREEN_TEXT,
      popup_border: GREEN_BORDER,
      popup_highlight: GREEN_HIGHLIGHT,
      popup_highlight_text: PURE_WHITE,
      icons: GREEN_TEXT,
      icons_attention: GREEN_ACCENT,
    }),
    pageAccent: Object.freeze({
      light: GREEN_PAGE_LIGHT,
      dark: GREEN_PAGE_DARK,
      lineLight: GREEN_PAGE_LIGHT,
      lineDark: GREEN_PAGE_DARK,
    }),
  }),
  [COLORS.ROSE]: Object.freeze({
    colors: Object.freeze({
      frame: ROSE_FRAME,
      tab_background_text: INK_DARK,
      toolbar: ROSE_TOOLBAR,
      toolbar_text: INK_DARK,
      tab_selected: ROSE_TOOLBAR,
      tab_text: INK_DARK,
      tab_line: PURE_WHITE,
      toolbar_field: ROSE_FIELD,
      toolbar_field_text: INK_DARK,
      toolbar_field_border: ROSE_SEPARATOR,
      toolbar_field_border_focus: INK_DARK,
      toolbar_top_separator: ROSE_SEPARATOR,
      toolbar_bottom_separator: ROSE_SEPARATOR,
      popup: ROSE_FIELD,
      popup_text: INK_DARK,
      popup_border: ROSE_SEPARATOR,
      popup_highlight: ROSE_HIGHLIGHT,
      popup_highlight_text: INK_DARK,
      icons: INK_DARK,
      icons_attention: INK_DARK,
    }),
    pageAccent: Object.freeze({
      light: ROSE_PAGE_LIGHT,
      dark: ROSE_PAGE_DARK,
      lineLight: ROSE_LINE,
      lineDark: ROSE_PAGE_DARK,
    }),
  }),
  [COLORS.GOLD]: Object.freeze({
    colors: Object.freeze({
      frame: GOLD_FRAME,
      tab_background_text: INK_DARK,
      toolbar: GOLD_TOOLBAR,
      toolbar_text: INK_DARK,
      tab_selected: GOLD_TOOLBAR,
      tab_text: INK_DARK,
      tab_line: PURE_WHITE,
      toolbar_field: GOLD_FIELD,
      toolbar_field_text: INK_DARK,
      toolbar_field_border: GOLD_SEPARATOR,
      toolbar_field_border_focus: INK_DARK,
      toolbar_top_separator: GOLD_SEPARATOR,
      toolbar_bottom_separator: GOLD_SEPARATOR,
      popup: GOLD_FIELD,
      popup_text: INK_DARK,
      popup_border: GOLD_SEPARATOR,
      popup_highlight: GOLD_HIGHLIGHT,
      popup_highlight_text: INK_DARK,
      icons: INK_DARK,
      icons_attention: INK_DARK,
    }),
    pageAccent: Object.freeze({
      light: INK_DARK,
      dark: GOLD_BRIGHT,
      lineLight: GOLD_LINE,
      lineDark: GOLD_BRIGHT,
    }),
  }),
  [COLORS.BLACK]: Object.freeze({
    colors: Object.freeze({
      frame: BLACK_FRAME,
      tab_background_text: BLACK_TEXT,
      toolbar: BLACK_TOOLBAR,
      toolbar_text: BLACK_TEXT,
      tab_selected: BLACK_TOOLBAR,
      tab_text: BLACK_TEXT,
      tab_line: BLACK_TAB_LINE,
      toolbar_field: BLACK_FIELD,
      toolbar_field_text: BLACK_TEXT,
      toolbar_field_border: BLACK_BORDER,
      toolbar_field_border_focus: BLACK_ACCENT,
      toolbar_top_separator: BLACK_SEPARATOR,
      toolbar_bottom_separator: BLACK_SEPARATOR,
      popup: BLACK_FRAME,
      popup_text: BLACK_TEXT,
      popup_border: BLACK_BORDER,
      popup_highlight: BLACK_HIGHLIGHT,
      popup_highlight_text: PURE_WHITE,
      icons: BLACK_TEXT,
      icons_attention: BLACK_ACCENT,
    }),
    pageAccent: Object.freeze({
      light: BLACK_PAGE_LIGHT,
      dark: BLACK_ACCENT,
      lineLight: BLACK_PAGE_LIGHT,
      lineDark: BLACK_ACCENT,
    }),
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
    return COLORS.GOLD;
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
  const palette = Object.hasOwn(PALETTES, color) ? PALETTES[color] : PALETTES[COLORS.GREEN];
  return {
    colors: { ...palette.colors },
  };
}

/**
 * Returns the light and dark extension-page accent colors for `color`: `light`
 * and `dark` are for text; `lineLight` and `lineDark` are for decorative lines
 * and borders only, and may be too light for text.
 *
 * @param {ThemeColor} color
 * @returns {{ light: string, dark: string, lineLight: string, lineDark: string }}
 */
export function getPageAccent(color) {
  const palette = Object.hasOwn(PALETTES, color) ? PALETTES[color] : PALETTES[COLORS.GREEN];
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
