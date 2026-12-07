// Settings page: manages the user's liturgical calendar and theming preferences.

import { NATIONS_CACHE_KEY } from '../lib/litcal.js';
import {
  DEFAULT_NOVENA_TIME,
  NOVENAS_STORAGE_KEY,
  NOVENA_DAYS,
  NOVENA_PRESETS,
  createNovena,
  getNovenaStatus,
  normalizeNovenas,
  toggleNovenaDayPrayed,
} from '../lib/novena.js';
import {
  DEFAULT_SETTINGS,
  FALLBACK_NATIONS,
  buildNationOptions,
  formatNationLabel,
  normalizeNation,
  normalizeSettings,
  normalizeTimeList,
} from '../lib/settings.js';
import { PALETTES, THEME_COLOR_NAMES, getPageAccent } from '../lib/theme.js';

const nationSelect = document.getElementById('nation');
const statusEl = document.getElementById('status');
const themeEnabledInput = document.getElementById('theme-enabled');
const goldOnSolemnitiesInput = document.getElementById('gold-on-solemnities');
const blackOnAllSoulsInput = document.getElementById('black-on-all-souls');
const themePreviewEl = document.getElementById('theme-preview');
const massFinderLocationInput = document.getElementById('mass-finder-location');
const massFinderStatusEl = document.getElementById('massfinder-status');
const angelusEnabledInput = document.getElementById('angelus-enabled');
const angelusTimesGroup = document.getElementById('angelus-times-group');
const angelusTimeInputs = [
  document.getElementById('angelus-time-1'),
  document.getElementById('angelus-time-2'),
  document.getElementById('angelus-time-3'),
];
const divineMercyEnabledInput = document.getElementById('divine-mercy-enabled');
const fastingNoticesEnabledInput = document.getElementById('fasting-notices-enabled');
const holyDayNoticesEnabledInput = document.getElementById('holy-day-notices-enabled');
const remindersStatusEl = document.getElementById('reminders-status');
const bibleHoverEnabledInput = document.getElementById('bible-hover-enabled');
const bibleHoverStatusEl = document.getElementById('bible-hover-status');
const novenaForm = document.getElementById('novena-form');
const novenaTitleInput = document.getElementById('novena-title');
const novenaIntentionInput = document.getElementById('novena-intention');
const novenaTimeInput = document.getElementById('novena-time');
const novenaPresetsList = document.getElementById('novena-presets');
const novenaStatusEl = document.getElementById('novena-status');
const novenaListEl = document.getElementById('novena-list');
const versionEl = document.getElementById('version');

const LOCATION_PERMISSION = {
  permissions: ['geolocation'],
  data_collection: ['locationInfo'],
};

const BIBLE_HOVER_ORIGINS = {
  origins: ['<all_urls>'],
};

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
  const [storedSettings, cachedNations, hasLocationPerm, hasBibleHoverPerm] =
    await Promise.all([
      browser.storage.sync.get(DEFAULT_SETTINGS),
      browser.storage.local.get(NATIONS_CACHE_KEY),
      browser.permissions.contains(LOCATION_PERMISSION).catch(() => false),
      browser.permissions.contains(BIBLE_HOVER_ORIGINS).catch(() => false),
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

  massFinderLocationInput.checked = settings.massFinderLocation && hasLocationPerm;

  angelusEnabledInput.checked = settings.angelusEnabled;
  angelusTimeInputs.forEach((input, index) => {
    input.value = settings.angelusTimes[index] || '';
  });
  angelusTimesGroup.disabled = !settings.angelusEnabled;
  divineMercyEnabledInput.checked = settings.divineMercyEnabled;
  fastingNoticesEnabledInput.checked = settings.fastingNoticesEnabled;
  holyDayNoticesEnabledInput.checked = settings.holyDayNoticesEnabled;

  bibleHoverEnabledInput.checked = settings.bibleHoverEnabled && hasBibleHoverPerm;

  renderNovenaPresets();
  await loadAndRenderNovenas();

  await refreshThemePreview();
}

function renderNovenaPresets() {
  novenaPresetsList.replaceChildren();
  for (const preset of NOVENA_PRESETS) {
    const option = document.createElement('option');
    option.value = preset;
    novenaPresetsList.append(option);
  }
}

async function loadAndRenderNovenas() {
  const stored = await browser.storage.sync.get({ [NOVENAS_STORAGE_KEY]: [] });
  const novenas = normalizeNovenas(stored[NOVENAS_STORAGE_KEY]);
  renderNovenas(novenas);
}

/**
 * Renders the user's novenas with day progress, mark-prayed, and remove buttons.
 *
 * @param {import('../lib/novena.js').Novena[]} novenas
 */
function renderNovenas(novenas) {
  novenaListEl.replaceChildren();
  const now = new Date();

  for (const novena of novenas) {
    const status = getNovenaStatus(novena, now);
    const li = document.createElement('li');
    li.className = 'options__novena-item';

    const meta = document.createElement('div');
    meta.className = 'options__novena-meta';

    const title = document.createElement('strong');
    title.textContent = novena.title;
    meta.append(title);

    if (novena.intention) {
      const intention = document.createElement('span');
      intention.className = 'options__hint';
      intention.textContent = `Intention: ${novena.intention}`;
      meta.append(intention);
    }

    const detail = document.createElement('span');
    detail.className = 'options__hint';
    if (status.state === 'completed') {
      detail.textContent = `Completed (${status.completedCount} of ${NOVENA_DAYS} days prayed)`;
    } else if (status.state === 'upcoming') {
      detail.textContent = `Starts ${novena.startDate} · Reminder at ${novena.reminderTime}`;
    } else {
      detail.textContent = `Day ${status.dayNumber} of ${NOVENA_DAYS} · Reminder at ${novena.reminderTime}`;
    }
    meta.append(detail);

    const actions = document.createElement('div');
    actions.className = 'options__novena-actions';

    if (status.state === 'active') {
      const toggleBtn = document.createElement('button');
      toggleBtn.type = 'button';
      toggleBtn.className = 'options__btn';
      toggleBtn.textContent = status.prayedToday
        ? `Day ${status.dayNumber} prayed`
        : `Mark Day ${status.dayNumber} prayed`;
      toggleBtn.addEventListener('click', async () => {
        const stored = await browser.storage.sync.get({ [NOVENAS_STORAGE_KEY]: [] });
        const list = normalizeNovenas(stored[NOVENAS_STORAGE_KEY]).map((item) =>
          item.id === novena.id
            ? toggleNovenaDayPrayed(item, status.dayNumber)
            : item,
        );
        await browser.storage.sync.set({ [NOVENAS_STORAGE_KEY]: list });
        renderNovenas(list);
      });
      actions.append(toggleBtn);
    }

    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'options__btn options__btn--muted';
    removeBtn.textContent = 'Remove';
    removeBtn.addEventListener('click', async () => {
      const stored = await browser.storage.sync.get({ [NOVENAS_STORAGE_KEY]: [] });
      const list = normalizeNovenas(stored[NOVENAS_STORAGE_KEY]).filter(
        (item) => item.id !== novena.id,
      );
      await browser.storage.sync.set({ [NOVENAS_STORAGE_KEY]: list });
      novenaStatusEl.textContent = `Removed "${novena.title}".`;
      renderNovenas(list);
    });
    actions.append(removeBtn);

    li.append(meta, actions);
    novenaListEl.append(li);
  }
}

novenaForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const title = novenaTitleInput.value.trim();
  if (!title) {
    return;
  }
  const novena = createNovena({
    title,
    intention: novenaIntentionInput.value.trim(),
    reminderTime: novenaTimeInput.value || DEFAULT_NOVENA_TIME,
  });

  const stored = await browser.storage.sync.get({ [NOVENAS_STORAGE_KEY]: [] });
  const list = [novena, ...normalizeNovenas(stored[NOVENAS_STORAGE_KEY])];
  await browser.storage.sync.set({ [NOVENAS_STORAGE_KEY]: list });

  novenaTitleInput.value = '';
  novenaIntentionInput.value = '';
  novenaStatusEl.textContent = `Started "${novena.title}" (Day 1 of ${NOVENA_DAYS}, daily reminder at ${novena.reminderTime}).`;
  renderNovenas(list);
});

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

massFinderLocationInput.addEventListener('change', async () => {
  if (massFinderLocationInput.checked) {
    try {
      const granted = await browser.permissions.request(LOCATION_PERMISSION);
      if (granted) {
        await browser.storage.sync.set({ massFinderLocation: true });
        massFinderStatusEl.textContent =
          'Enabled. Your approximate location will be used only when you open the Mass finder.';
      } else {
        massFinderLocationInput.checked = false;
        await browser.storage.sync.set({ massFinderLocation: false });
        massFinderStatusEl.textContent =
          'Permission not granted. The Mass finder will open masstimes.org without your location.';
      }
    } catch (err) {
      console.warn('Narthex: could not request location permission:', err);
      massFinderLocationInput.checked = false;
      await browser.storage.sync.set({ massFinderLocation: false });
      massFinderStatusEl.textContent = 'Could not request location permission.';
    }
  } else {
    await browser.storage.sync.set({ massFinderLocation: false });
    try {
      await browser.permissions.remove(LOCATION_PERMISSION);
    } catch (err) {
      console.warn('Narthex: could not remove location permission:', err);
    }
    massFinderStatusEl.textContent =
      'Disabled. Location permission removed; the Mass finder will open masstimes.org without your location.';
  }
});

async function handleReminderSettingChange() {
  angelusTimesGroup.disabled = !angelusEnabledInput.checked;
  const angelusTimes = normalizeTimeList(
    angelusTimeInputs.map((input) => input.value).filter(Boolean),
  );
  await browser.storage.sync.set({
    angelusEnabled: angelusEnabledInput.checked,
    angelusTimes,
    divineMercyEnabled: divineMercyEnabledInput.checked,
    fastingNoticesEnabled: fastingNoticesEnabledInput.checked,
    holyDayNoticesEnabled: holyDayNoticesEnabledInput.checked,
  });
  remindersStatusEl.textContent = 'Saved reminder settings.';
}

angelusEnabledInput.addEventListener('change', handleReminderSettingChange);
for (const input of angelusTimeInputs) {
  input.addEventListener('change', handleReminderSettingChange);
}
divineMercyEnabledInput.addEventListener('change', handleReminderSettingChange);
fastingNoticesEnabledInput.addEventListener('change', handleReminderSettingChange);
holyDayNoticesEnabledInput.addEventListener('change', handleReminderSettingChange);

bibleHoverEnabledInput.addEventListener('change', async () => {
  if (bibleHoverEnabledInput.checked) {
    try {
      const granted = await browser.permissions.request(BIBLE_HOVER_ORIGINS);
      if (granted) {
        await browser.storage.sync.set({ bibleHoverEnabled: true });
        bibleHoverStatusEl.textContent =
          'Enabled. Hover over Bible references on newly loaded pages to read them in the Douay-Rheims translation.';
      } else {
        bibleHoverEnabledInput.checked = false;
        await browser.storage.sync.set({ bibleHoverEnabled: false });
        bibleHoverStatusEl.textContent =
          'Website access was not granted; Bible-reference hover remains off.';
      }
    } catch (err) {
      console.warn('Narthex: could not request website access permission:', err);
      bibleHoverEnabledInput.checked = false;
      await browser.storage.sync.set({ bibleHoverEnabled: false });
      bibleHoverStatusEl.textContent = 'Could not request website access permission.';
    }
  } else {
    await browser.storage.sync.set({ bibleHoverEnabled: false });
    try {
      await browser.permissions.remove(BIBLE_HOVER_ORIGINS);
    } catch (err) {
      console.warn('Narthex: could not remove website access permission:', err);
    }
    bibleHoverStatusEl.textContent =
      'Disabled. Website access permission removed.';
  }
});

init();
