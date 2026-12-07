// Settings page: manages the user's liturgical calendar and theming preferences.

import { NATIONS_CACHE_KEY } from '../lib/litcal.js';
import {
  DEFAULT_SETTINGS,
  FALLBACK_NATIONS,
  buildNationOptions,
  formatNationLabel,
  normalizeNation,
  normalizeSettings,
} from '../lib/settings.js';
import { PALETTES, THEME_COLOR_NAMES, getPageAccent } from '../lib/theme.js';

const nationSelect = document.getElementById('nation');
const statusEl = document.getElementById('status');
const themeEnabledInput = document.getElementById('theme-enabled');
const goldOnSolemnitiesInput = document.getElementById('gold-on-solemnities');
const blackOnAllSoulsInput = document.getElementById('black-on-all-souls');
const themePreviewEl = document.getElementById('theme-preview');
const versionEl = document.getElementById('version');

const { version } = browser.runtime.getManifest();
versionEl.textContent = `Version ${version}`;

/**
 * Updates the page's `--narthex-accent` CSS custom property to match the
 * active liturgical color (or restores the default accent when theming is off).
 *
 * @param {string | null} themeColor
 */
function applyPageAccent(themeColor) {
  const root = document.documentElement;
  if (!themeColor || !Object.hasOwn(PALETTES, themeColor)) {
    root.style.removeProperty('--narthex-accent');
    return;
  }
  const accent = getPageAccent(/** @type {import('../lib/theme.js').ThemeColor} */ (themeColor));
  const darkMode = window.matchMedia('(prefers-color-scheme: dark)').matches;
  root.style.setProperty('--narthex-accent', darkMode ? accent.dark : accent.light);
}

/**
 * Updates the enabled/disabled state of the sub-options based on the main
 * theming switch.
 */
function syncThemeSubOptions() {
  const disabled = !themeEnabledInput.checked;
  goldOnSolemnitiesInput.disabled = disabled;
  blackOnAllSoulsInput.disabled = disabled;
}

/**
 * Renders today's active liturgical color and celebration beneath the theme
 * controls.
 *
 * @param {{ enabled: boolean, color: string | null, day?: { name?: string } } | null} result
 */
function renderThemePreview(result) {
  themePreviewEl.replaceChildren();
  if (!result) {
    return;
  }
  applyPageAccent(result.color);

  if (!result.enabled || !result.color) {
    themePreviewEl.textContent = 'Browser theming is off (using Firefox default theme).';
    return;
  }

  const colorKey = /** @type {import('../lib/theme.js').ThemeColor} */ (result.color);
  const swatch = document.createElement('span');
  swatch.className = 'options__swatch';
  swatch.setAttribute('aria-hidden', 'true');
  swatch.style.backgroundColor = PALETTES[colorKey]?.colors.toolbar || '';

  const colorName = THEME_COLOR_NAMES[colorKey] || result.color;
  const dayName = result.day?.name ? ` — ${result.day.name}` : '';
  themePreviewEl.append(swatch, `Today: ${colorName}${dayName}`);
}

/**
 * Requests the background script to apply the current theme and updates the
 * preview.
 */
async function refreshThemePreview() {
  try {
    const result = await browser.runtime.sendMessage({ type: 'apply-theme' });
    renderThemePreview(result);
  } catch (err) {
    console.warn('Narthex: could not apply theme preview:', err);
  }
}

/**
 * Populates the nation `<select>` and selects `selectedCode`.
 *
 * @param {readonly string[]} availableCodes
 * @param {string} selectedCode
 */
function renderNationOptions(availableCodes, selectedCode) {
  const options = buildNationOptions(availableCodes);
  nationSelect.replaceChildren();

  for (const { code, label } of options) {
    const option = document.createElement('option');
    option.value = code;
    option.textContent = label;
    nationSelect.append(option);
  }

  nationSelect.value = options.some((opt) => opt.code === selectedCode)
    ? selectedCode
    : DEFAULT_SETTINGS.nation;
}

async function init() {
  const [storedSettings, cachedNations] = await Promise.all([
    browser.storage.sync.get(DEFAULT_SETTINGS),
    browser.storage.local.get(NATIONS_CACHE_KEY),
  ]);

  const settings = normalizeSettings(storedSettings);
  const nationsList =
    Array.isArray(cachedNations[NATIONS_CACHE_KEY]?.nations) &&
    cachedNations[NATIONS_CACHE_KEY].nations.length > 0
      ? cachedNations[NATIONS_CACHE_KEY].nations
      : FALLBACK_NATIONS;

  renderNationOptions(nationsList, settings.nation);

  themeEnabledInput.checked = settings.themeEnabled;
  goldOnSolemnitiesInput.checked = settings.goldOnSolemnities;
  blackOnAllSoulsInput.checked = settings.blackOnAllSouls;
  syncThemeSubOptions();

  await refreshThemePreview();
}

nationSelect.addEventListener('change', async () => {
  const nation = normalizeNation(nationSelect.value);
  const label = formatNationLabel(nation);
  statusEl.textContent = `Saving ${label}…`;

  try {
    await browser.storage.sync.set({ nation });
    const result = await browser.runtime.sendMessage({ type: 'ensure-calendar' });
    if (result && result.ok) {
      statusEl.textContent = `Saved. Using ${label} for liturgical year ${result.year}.`;
    } else {
      statusEl.textContent = `Saved ${label}. Offline — using built-in calendar until the API is reachable.`;
    }
    await refreshThemePreview();
  } catch (err) {
    console.warn('Narthex: could not update calendar cache after saving nation:', err);
    statusEl.textContent = `Saved ${label}.`;
  }
});

async function handleThemeSettingChange() {
  syncThemeSubOptions();
  await browser.storage.sync.set({
    themeEnabled: themeEnabledInput.checked,
    goldOnSolemnities: goldOnSolemnitiesInput.checked,
    blackOnAllSouls: blackOnAllSoulsInput.checked,
  });
  await refreshThemePreview();
}

themeEnabledInput.addEventListener('change', handleThemeSettingChange);
goldOnSolemnitiesInput.addEventListener('change', handleThemeSettingChange);
blackOnAllSoulsInput.addEventListener('change', handleThemeSettingChange);

init();
