// Settings page: manages the user's liturgical calendar / nation preference.

import { NATIONS_CACHE_KEY } from '../lib/litcal.js';
import {
  DEFAULT_SETTINGS,
  FALLBACK_NATIONS,
  buildNationOptions,
  formatNationLabel,
  normalizeNation,
  normalizeSettings,
} from '../lib/settings.js';

const nationSelect = document.getElementById('nation');
const statusEl = document.getElementById('status');
const versionEl = document.getElementById('version');

const { version } = browser.runtime.getManifest();
versionEl.textContent = `Version ${version}`;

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
  } catch (err) {
    console.warn('Narthex: could not update calendar cache after saving nation:', err);
    statusEl.textContent = `Saved ${label}.`;
  }
});

init();
