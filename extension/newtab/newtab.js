// New tab page: displays today's liturgical celebration, season, saint of the
// day, Mass readings link, Rosary mysteries, and Liturgy of the Hours links.

import {
  calendarCacheKey,
  isCacheValidFor,
  resolveLiturgicalDay,
} from '../lib/litcal.js';
import {
  dailyReadingsLink,
  liturgyOfTheHoursLinks,
  summarizeCelebrations,
} from '../lib/links.js';
import { liturgicalCycles } from '../lib/liturgical.js';
import {
  MASSTIMES_HOME_URL,
  buildMassTimesUrl,
} from '../lib/massfinder.js';
import {
  getPenitentialObservance,
  isHolyDayOfObligation,
} from '../lib/reminders.js';
import {
  DEFAULT_SETTINGS,
  formatNationLabel,
  normalizeSettings,
} from '../lib/settings.js';
import {
  PALETTES,
  THEME_COLOR_NAMES,
  getPageAccent,
  resolveThemeColor,
} from '../lib/theme.js';

const LOCATION_PERMISSION = {
  permissions: ['geolocation'],
  data_collection: ['locationInfo'],
};

const todayEl = document.getElementById('today');
const seasonEl = document.getElementById('season');
const celebrationEl = document.getElementById('celebration');
const rankEl = document.getElementById('rank');
const commemorationsEl = document.getElementById('commemorations');
const readingsLinkEl = document.getElementById('readings-link');
const readingsMetaEl = document.getElementById('readings-meta');
const rosaryNameEl = document.getElementById('rosary-name');
const rosaryDecadesEl = document.getElementById('rosary-decades');
const hoursListEl = document.getElementById('hours-list');
const findMassBtn = document.getElementById('find-mass-btn');
const massFinderNoteEl = document.getElementById('massfinder-note');
const calendarInfoEl = document.getElementById('calendar-info');
const openSettingsBtn = document.getElementById('open-settings');

/**
 * Updates `--narthex-accent` on the page root to match the active liturgical
 * color in light or dark mode (or restores the default when theming is off).
 *
 * @param {import('../lib/theme.js').ThemeColor | null} themeColor
 */
function applyPageAccent(themeColor) {
  const root = document.documentElement;
  if (!themeColor || !Object.hasOwn(PALETTES, themeColor)) {
    root.style.removeProperty('--narthex-accent');
    return;
  }
  const accent = getPageAccent(themeColor);
  const darkMode = window.matchMedia('(prefers-color-scheme: dark)').matches;
  root.style.setProperty('--narthex-accent', darkMode ? accent.dark : accent.light);
}

/**
 * Renders the new tab page for `now` using the user's settings and cached
 * liturgical calendar (falling back to the offline engine when uncached).
 *
 * @param {Date} now
 */
async function render(now = new Date()) {
  const storedSettings = await browser.storage.sync.get(DEFAULT_SETTINGS);
  const settings = normalizeSettings(storedSettings);

  const { liturgicalYear } = liturgicalCycles(now);
  const cacheKey = calendarCacheKey(liturgicalYear, settings.nation);
  const storedCache = await browser.storage.local.get(cacheKey);
  const cached = isCacheValidFor(storedCache[cacheKey], liturgicalYear, settings.nation)
    ? storedCache[cacheKey]
    : null;

  const day = resolveLiturgicalDay(now, cached, { nation: settings.nation });
  const themeColor = resolveThemeColor(day, settings);
  const displayColor = themeColor || day.color;
  applyPageAccent(themeColor);

  // Date heading.
  todayEl.textContent = now.toLocaleDateString(undefined, {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  // Season, color swatch, and optional Holy Day of Obligation badge.
  seasonEl.replaceChildren();
  const swatch = document.createElement('span');
  swatch.className = 'newtab__swatch';
  swatch.setAttribute('aria-hidden', 'true');
  swatch.style.backgroundColor = PALETTES[displayColor]?.colors.toolbar || '';

  const colorLabel = THEME_COLOR_NAMES[displayColor] || displayColor;
  seasonEl.append(swatch, `${day.seasonName} · ${colorLabel}`);

  if (isHolyDayOfObligation(day, settings.nation)) {
    const badge = document.createElement('span');
    badge.className = 'newtab__obligation';
    badge.textContent = 'Holy Day of Obligation';
    seasonEl.append(badge);
  }

  const observance = getPenitentialObservance(day, settings.nation);
  if (observance) {
    const badge = document.createElement('span');
    badge.className = 'newtab__obligation';
    badge.textContent = observance.label;
    badge.title = observance.description;
    seasonEl.append(badge);
  }

  // Primary celebration and secondary commemorations / saint of the day.
  const summary = summarizeCelebrations(day);
  celebrationEl.textContent = summary.primaryName;

  if (summary.primaryGrade) {
    rankEl.textContent = summary.primaryGrade;
    rankEl.hidden = false;
  } else {
    rankEl.hidden = true;
  }

  commemorationsEl.replaceChildren();
  if (summary.commemorations.length > 0) {
    for (const item of summary.commemorations) {
      const li = document.createElement('li');
      li.textContent = item.gradeName
        ? `Also commemorated: ${item.name} (${item.gradeName})`
        : `Also commemorated: ${item.name}`;
      commemorationsEl.append(li);
    }
    commemorationsEl.hidden = false;
  } else {
    commemorationsEl.hidden = true;
  }

  // Daily Mass readings link.
  const readings = dailyReadingsLink(now, settings.nation);
  readingsLinkEl.href = readings.url;
  readingsLinkEl.textContent = `${readings.label} (${readings.source})`;
  readingsMetaEl.textContent = `Sunday Cycle ${day.sundayCycle} · Weekday Cycle ${day.weekdayCycle}`;

  // Rosary mysteries of the day.
  rosaryNameEl.textContent = day.rosary.name;
  rosaryDecadesEl.replaceChildren();
  for (const decade of day.rosary.decades) {
    const li = document.createElement('li');
    li.textContent = decade;
    rosaryDecadesEl.append(li);
  }

  // Liturgy of the Hours links.
  hoursListEl.replaceChildren();
  for (const hour of liturgyOfTheHoursLinks(now)) {
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.className = 'newtab__hours-link';
    a.href = hour.url;
    a.rel = 'noopener noreferrer';
    a.textContent = hour.name;
    li.append(a);
    hoursListEl.append(li);
  }

  // Mass & confession finder note.
  const hasLocationPerm = await browser.permissions
    .contains(LOCATION_PERMISSION)
    .catch(() => false);
  massFinderNoteEl.textContent =
    settings.massFinderLocation && hasLocationPerm
      ? 'Uses your approximate location on masstimes.org.'
      : 'Opens masstimes.org (enable approximate location in Settings for nearby results).';

  // Footer calendar label.
  const calendarLabel = formatNationLabel(settings.nation);
  calendarInfoEl.textContent =
    day.source === 'offline'
      ? `${calendarLabel} (offline)`
      : calendarLabel;
}

/**
 * Reads a one-time approximate position from the browser Geolocation API.
 *
 * @returns {Promise<{ latitude: number, longitude: number }>}
 */
function readApproximatePosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Geolocation unavailable'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        }),
      (err) => reject(err),
      {
        enableHighAccuracy: false,
        timeout: 10_000,
        maximumAge: 300_000,
      },
    );
  });
}

findMassBtn.addEventListener('click', async () => {
  const stored = await browser.storage.sync.get(DEFAULT_SETTINGS);
  const settings = normalizeSettings(stored);
  const hasLocationPerm = await browser.permissions
    .contains(LOCATION_PERMISSION)
    .catch(() => false);

  if (!settings.massFinderLocation || !hasLocationPerm) {
    window.location.assign(MASSTIMES_HOME_URL);
    return;
  }

  findMassBtn.disabled = true;
  massFinderNoteEl.textContent = 'Finding approximate location…';

  try {
    const coords = await readApproximatePosition();
    const url = buildMassTimesUrl(coords);
    window.location.assign(url);
  } catch (err) {
    console.warn('Narthex: could not read location; opening masstimes.org directly.', err);
    massFinderNoteEl.textContent = 'Location unavailable — opening masstimes.org.';
    window.location.assign(MASSTIMES_HOME_URL);
  } finally {
    findMassBtn.disabled = false;
  }
});

openSettingsBtn.addEventListener('click', () => {
  browser.runtime.openOptionsPage();
});

render();
