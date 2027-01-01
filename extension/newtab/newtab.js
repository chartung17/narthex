// New tab page: calm editorial companion displaying today's liturgy, seasonal
// public-domain sacred art, Catholic quick lookup, saint of the day with
// public-domain writings, daily Douay-Rheims verse, DivineOffice.org, Mass
// finder, collapsible Angelus / Regina Caeli, upcoming feasts, and novenas.

import { findBibleReferences } from '../lib/bible.js';
import { localDateKey } from '../lib/dates.js';
import {
  extractMassGospelRef,
  getSeasonalArtwork,
  getSeasonalPrayer,
  getUpcomingFeasts,
} from '../lib/devotions.js';
import {
  DIVINE_OFFICE_CACHE_KEY,
  isDivineOfficeCacheValid,
  resolveDivineOfficeHourUrl,
} from '../lib/divineoffice.js';
import {
  DIVINE_OFFICE_URL,
  currentCanonicalHour,
  dailyReadingsLink,
  liturgyOfTheHoursLinks,
  saintInfoLinks,
  summarizeCelebrations,
} from '../lib/links.js';
import {
  calendarCacheKey,
  isCacheValidFor,
  resolveLiturgicalDay,
} from '../lib/litcal.js';
import { liturgicalCycles } from '../lib/liturgical.js';
import {
  MASSTIMES_HOME_URL,
  buildMassTimesUrl,
} from '../lib/massfinder.js';
import {
  NOVENAS_STORAGE_KEY,
  NOVENA_DAYS,
  getNovenaStatus,
  normalizeNovenas,
  toggleNovenaDayPrayed,
} from '../lib/novena.js';
import { resolveOmniboxInput } from '../lib/omnibox.js';
import {
  getPenitentialObservance,
  isHolyDayOfObligation,
} from '../lib/reminders.js';
import { getSaintOfTheDay } from '../lib/saints.js';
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
const celebrationLinksEl = document.getElementById('celebration-links');
const seasonArtCaptionEl = document.getElementById('season-art-caption');

const lookupForm = document.getElementById('lookup-form');
const lookupInput = document.getElementById('lookup-input');
const lookupResultEl = document.getElementById('lookup-result');
const lookupResultRefEl = document.getElementById('lookup-result-ref');
const lookupResultTextEl = document.getElementById('lookup-result-text');
const lookupResultExternalEl = document.getElementById('lookup-result-external');
const lookupResultCloseBtn = document.getElementById('lookup-result-close');

const saintEyebrowEl = document.getElementById('saint-eyebrow');
const saintHeadingEl = document.getElementById('saint-heading');
const saintTitleEl = document.getElementById('saint-title');
const saintSummaryEl = document.getElementById('saint-summary');
const saintQuoteBoxEl = document.getElementById('saint-quote-box');
const saintQuoteEl = document.getElementById('saint-quote');
const saintWorkEl = document.getElementById('saint-work');
const saintLinksEl = document.getElementById('saint-links');

const verseHeadingEl = document.getElementById('verse-heading');
const dailyVerseTextEl = document.getElementById('daily-verse-text');
const dailyVerseRefEl = document.getElementById('daily-verse-ref');

const readingsLinkEl = document.getElementById('readings-link');
const readingsMetaEl = document.getElementById('readings-meta');
const readingsCitationsEl = document.getElementById('readings-citations');
const hoursCurrentLinkEl = document.getElementById('hours-current-link');
const hoursCurrentNoteEl = document.getElementById('hours-current-note');
const hoursAllLinksEl = document.getElementById('hours-all-links');
const findMassBtn = document.getElementById('find-mass-btn');
const massFinderNoteEl = document.getElementById('massfinder-note');

const prayerTitleEl = document.getElementById('prayer-title');
const prayerSubtitleEl = document.getElementById('prayer-subtitle');
const prayerLinesEl = document.getElementById('prayer-lines');

const upcomingSection = document.getElementById('upcoming-section');
const upcomingListEl = document.getElementById('upcoming-list');

const novenasSection = document.getElementById('novenas-section');
const novenasListEl = document.getElementById('novenas-list');

const calendarInfoEl = document.getElementById('calendar-info');
const openSettingsBtn = document.getElementById('open-settings');

/**
 * Updates the accent variables on the page root to match the active liturgical
 * color in light or dark mode (or restores the default when theming is off).
 *
 * @param {import('../lib/theme.js').ThemeColor | null} themeColor
 */
function applyPageAccent(themeColor) {
  const root = document.documentElement;
  if (!themeColor || !Object.hasOwn(PALETTES, themeColor)) {
    root.style.removeProperty('--narthex-accent');
    root.style.removeProperty('--narthex-accent-line');
    return;
  }
  const accent = getPageAccent(themeColor);
  const darkMode = window.matchMedia('(prefers-color-scheme: dark)').matches;
  root.style.setProperty('--narthex-accent', darkMode ? accent.dark : accent.light);
  root.style.setProperty(
    '--narthex-accent-line',
    darkMode ? accent.lineDark : accent.lineLight,
  );
}

/**
 * Appends external reference links into `container`.
 *
 * @param {HTMLElement} container
 * @param {Array<{ label: string, url: string }>} links
 * @param {string} [prefix]
 */
function appendReferenceLinks(container, links, prefix = '') {
  if (prefix) {
    const label = document.createElement('span');
    label.className = 'newtab__meta';
    label.textContent = prefix;
    container.append(label);
  }
  for (const item of links) {
    const a = document.createElement('a');
    a.className = 'newtab__inline-link';
    a.href = item.url;
    a.rel = 'noopener noreferrer';
    a.textContent = item.label;
    container.append(a);
  }
}

/**
 * Loads the bundled 366-day saints calendar JSON (`extension/data/saints.json`).
 *
 * @returns {Promise<Record<string, { name: string, summary: string, wikipedia?: string }> | null>}
 */
async function loadSaintsCalendar() {
  try {
    const res = await fetch(browser.runtime.getURL('data/saints.json'));
    if (!res.ok) {
      return null;
    }
    return await res.json();
  } catch {
    return null;
  }
}

/**
 * Renders today's Mass Gospel from the bundled Douay-Rheims Bible when
 * available from the Liturgical Calendar API, or falls back to a verse drawn
 * across the full Gospels and Psalms of the bundled Douay-Rheims Bible.
 *
 * @param {ReturnType<typeof resolveLiturgicalDay>} day
 */
async function renderDailyScripture(day) {
  const gospelRef = extractMassGospelRef(day);
  if (gospelRef) {
    try {
      const passage = await browser.runtime.sendMessage({
        type: 'lookup-bible',
        ref: gospelRef,
      });
      if (passage && Array.isArray(passage.verses) && passage.verses.length > 0) {
        verseHeadingEl.textContent = 'Today’s Gospel · Douay-Rheims';
        const text = passage.verses.map((v) => v.text).join(' ');
        dailyVerseTextEl.textContent = passage.truncated ? `“${text}…”` : `“${text}”`;
        dailyVerseRefEl.textContent = gospelRef.rawCitation;
        return;
      }
    } catch {
      // Fall through to full-Bible verse selection.
    }
  }

  verseHeadingEl.textContent = 'Scripture · Douay-Rheims';
  try {
    const pick = await browser.runtime.sendMessage({ type: 'pick-daily-scripture' });
    if (pick && pick.text) {
      dailyVerseTextEl.textContent = `“${pick.text}”`;
      dailyVerseRefEl.textContent = pick.reference;
      return;
    }
  } catch {
    // Fall back gracefully if the background script is still waking.
  }
  dailyVerseTextEl.textContent = 'Open today’s Mass readings below to read the Scriptures of the day.';
  dailyVerseRefEl.textContent = '';
}

/**
 * Renders direct per-hour links to today's Liturgy of the Hours on
 * DivineOffice.org, fetching and caching today's hour URLs via the background
 * script if not yet cached for the current local date.
 *
 * @param {Date} now
 */
async function renderDivineOfficeLinks(now) {
  const todayKey = localDateKey(now);
  const stored = await browser.storage.local.get(DIVINE_OFFICE_CACHE_KEY);
  let cached = stored[DIVINE_OFFICE_CACHE_KEY];

  if (!isDivineOfficeCacheValid(cached, todayKey)) {
    try {
      const response = await browser.runtime.sendMessage({
        type: 'ensure-divine-office',
      });
      if (response && response.ok && response.data) {
        cached = response.data;
      }
    } catch {
      // Fall back cleanly to homepage when offline.
    }
  }

  const currentHour = currentCanonicalHour(now);
  const currentResolved = resolveDivineOfficeHourUrl(
    /** @type {'readings'|'lauds'|'daytime'|'vespers'|'compline'} */ (currentHour.id),
    cached,
    now,
  );

  if (currentResolved.isDirect) {
    hoursCurrentLinkEl.href = currentResolved.url;
    hoursCurrentLinkEl.textContent = `${currentHour.name} (${currentHour.latinName})`;
    hoursCurrentNoteEl.textContent = 'On DivineOffice.org';
  } else {
    hoursCurrentLinkEl.href = DIVINE_OFFICE_URL;
    hoursCurrentLinkEl.textContent = 'Liturgy of the Hours (DivineOffice.org)';
    hoursCurrentNoteEl.textContent = `Current hour: ${currentHour.name} (${currentHour.latinName})`;
  }

  hoursAllLinksEl.replaceChildren();
  if (isDivineOfficeCacheValid(cached, todayKey)) {
    const shortLabels = {
      readings: 'Readings',
      lauds: 'Morning',
      daytime: 'Midday',
      vespers: 'Evening',
      compline: 'Night',
    };
    for (const hour of liturgyOfTheHoursLinks()) {
      const resolved = resolveDivineOfficeHourUrl(
        /** @type {'readings'|'lauds'|'daytime'|'vespers'|'compline'} */ (hour.id),
        cached,
        now,
      );
      if (!resolved.isDirect) {
        continue;
      }
      const a = document.createElement('a');
      a.className = 'newtab__inline-link';
      a.href = resolved.url;
      a.rel = 'noopener noreferrer';
      a.textContent = shortLabels[hour.id] || hour.name;
      hoursAllLinksEl.append(a);
    }
    hoursAllLinksEl.hidden = hoursAllLinksEl.childElementCount === 0;
  } else {
    hoursAllLinksEl.hidden = true;
  }
}

/**
 * Renders the new tab page for `now` using the user's settings and cached
 * liturgical calendar (falling back to the offline engine when uncached).
 *
 * @param {Date} now
 */
async function render(now = new Date()) {
  const [storedSettings, saintsCalendar] = await Promise.all([
    browser.storage.sync.get(DEFAULT_SETTINGS),
    loadSaintsCalendar(),
  ]);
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

  // Season, color swatch, and Holy Day / penitential badges.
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

  // Primary celebration and commemorations.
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

  // Seasonal public-domain sacred art as full-bleed background image.
  const artwork = getSeasonalArtwork(day.season);
  const artUrl = browser.runtime.getURL(artwork.src.replace(/^\.\.\//, ''));
  document.documentElement.style.setProperty('--narthex-art-url', `url("${artUrl}")`);
  seasonArtCaptionEl.textContent = artwork.caption;

  // Saint of the day (366-day calendar) + public-domain excerpt (when available) + info links.
  const saintInfo = getSaintOfTheDay(now, day, saintsCalendar);
  saintEyebrowEl.textContent = 'Saint of the day';
  saintHeadingEl.textContent = saintInfo.profile.name;

  if (saintInfo.profile.title) {
    saintTitleEl.textContent = saintInfo.profile.title;
    saintTitleEl.hidden = false;
  } else {
    saintTitleEl.hidden = true;
  }

  saintSummaryEl.textContent = saintInfo.profile.summary;

  if (saintInfo.profile.quote) {
    saintQuoteEl.textContent = `“${saintInfo.profile.quote}”`;
    saintWorkEl.textContent = saintInfo.profile.work
      ? `— ${saintInfo.profile.work}`
      : '';
    saintQuoteBoxEl.hidden = false;
  } else {
    saintQuoteBoxEl.hidden = true;
  }

  saintLinksEl.replaceChildren();
  appendReferenceLinks(saintLinksEl, saintInfo.links, 'Read more:');

  // If today's liturgical celebration names a saint different from the featured
  // profile, surface direct reference links for that liturgical saint in the header.
  celebrationLinksEl.replaceChildren();
  const extraLiturgicalSaints = saintInfo.liturgicalSaintNames.filter(
    (name) => !saintInfo.profile.name.toLowerCase().includes(name.replace(/^(?:saints?|sts?\.)\s+/i, '').toLowerCase()),
  );
  if (extraLiturgicalSaints.length > 0) {
    const first = extraLiturgicalSaints[0];
    appendReferenceLinks(
      celebrationLinksEl,
      saintInfoLinks(first),
      `${first}:`,
    );
    celebrationLinksEl.hidden = false;
  } else {
    celebrationLinksEl.hidden = true;
  }

  // Daily Scripture (today's Mass Gospel when available from LitCal, else full Douay-Rheims).
  await renderDailyScripture(day);

  // Daily Mass readings link & citations.
  const readings = dailyReadingsLink(now, settings.nation);
  readingsLinkEl.href = readings.url;
  readingsLinkEl.textContent = `${readings.label} (${readings.source})`;
  readingsMetaEl.textContent = `Sunday Cycle ${day.sundayCycle} · Weekday Cycle ${day.weekdayCycle}`;

  const citationParts = [
    day.readings?.firstReading,
    day.readings?.responsorialPsalm,
    day.readings?.secondReading,
    day.readings?.gospel,
  ].filter(Boolean);
  if (citationParts.length > 0) {
    readingsCitationsEl.textContent = citationParts.join(' · ');
    readingsCitationsEl.hidden = false;
  } else {
    readingsCitationsEl.hidden = true;
  }

  // Liturgy of the Hours on DivineOffice.org (direct per-hour links cached daily).
  await renderDivineOfficeLinks(now);

  // Mass & confession finder note.
  const hasLocationPerm = await browser.permissions
    .contains(LOCATION_PERMISSION)
    .catch(() => false);
  massFinderNoteEl.textContent =
    settings.massFinderLocation && hasLocationPerm
      ? 'Uses your approximate location on masstimes.org.'
      : 'Opens masstimes.org (enable approximate location in Settings for nearby results).';

  // Collapsible seasonal prayer (Angelus / Regina Caeli).
  const prayer = getSeasonalPrayer(day);
  prayerTitleEl.textContent = prayer.title;
  prayerSubtitleEl.textContent = prayer.subtitle;
  prayerLinesEl.replaceChildren();
  for (const line of prayer.lines) {
    const p = document.createElement('p');
    p.textContent = line;
    prayerLinesEl.append(p);
  }

  // Upcoming feasts & holy days this week.
  const upcoming = getUpcomingFeasts(now, cached, {
    nation: settings.nation,
    daysAhead: 7,
  });
  upcomingListEl.replaceChildren();
  if (upcoming.length > 0) {
    for (const item of upcoming) {
      const li = document.createElement('li');
      li.className = 'newtab__upcoming-item';

      const dot = document.createElement('span');
      dot.className = 'newtab__swatch';
      dot.setAttribute('aria-hidden', 'true');
      dot.style.backgroundColor = PALETTES[item.color]?.colors.toolbar || '';

      const body = document.createElement('div');
      body.className = 'newtab__upcoming-body';

      const dateEl = document.createElement('span');
      dateEl.className = 'newtab__upcoming-date';
      dateEl.textContent = item.date.toLocaleDateString(undefined, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      });

      const nameEl = document.createElement('span');
      nameEl.className = 'newtab__upcoming-name';
      nameEl.textContent = item.name;

      body.append(dateEl, nameEl);

      if (item.isHolyDay || item.gradeName) {
        const gradeEl = document.createElement('span');
        gradeEl.className = 'newtab__upcoming-grade';
        gradeEl.textContent = item.isHolyDay
          ? `${item.gradeName ? `${item.gradeName} · ` : ''}Holy Day of Obligation`
          : item.gradeName;
        body.append(gradeEl);
      }

      li.append(dot, body);
      upcomingListEl.append(li);
    }
    upcomingSection.hidden = false;
  } else {
    upcomingSection.hidden = true;
  }

  // Active novenas.
  await renderActiveNovenas(now);

  // Footer calendar label.
  const calendarLabel = formatNationLabel(settings.nation);
  calendarInfoEl.textContent =
    day.source === 'offline' ? `${calendarLabel} (offline)` : calendarLabel;
}

/**
 * Renders active novenas on the new tab page with a one-click mark-prayed toggle.
 *
 * @param {Date} now
 */
async function renderActiveNovenas(now) {
  const stored = await browser.storage.sync.get({ [NOVENAS_STORAGE_KEY]: [] });
  const novenas = normalizeNovenas(stored[NOVENAS_STORAGE_KEY]);
  const active = novenas
    .map((novena) => ({ novena, status: getNovenaStatus(novena, now) }))
    .filter(({ status }) => status.state === 'active');

  novenasListEl.replaceChildren();
  if (active.length === 0) {
    novenasSection.hidden = true;
    return;
  }

  for (const { novena, status } of active) {
    const li = document.createElement('li');
    li.className = 'newtab__novena-item';

    const info = document.createElement('div');
    info.className = 'newtab__novena-info';

    const title = document.createElement('span');
    title.className = 'newtab__novena-title';
    title.textContent = `${novena.title} — Day ${status.dayNumber} of ${NOVENA_DAYS}`;
    info.append(title);

    if (novena.intention) {
      const sub = document.createElement('span');
      sub.className = 'newtab__novena-sub';
      sub.textContent = novena.intention;
      info.append(sub);
    }

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'newtab__action-btn';
    btn.textContent = status.prayedToday ? 'Prayed today' : 'Mark prayed';
    btn.addEventListener('click', async () => {
      const current = await browser.storage.sync.get({ [NOVENAS_STORAGE_KEY]: [] });
      const updated = normalizeNovenas(current[NOVENAS_STORAGE_KEY]).map((item) =>
        item.id === novena.id
          ? toggleNovenaDayPrayed(item, status.dayNumber)
          : item,
      );
      await browser.storage.sync.set({ [NOVENAS_STORAGE_KEY]: updated });
      await renderActiveNovenas(now);
    });

    li.append(info, btn);
    novenasListEl.append(li);
  }

  novenasSection.hidden = false;
}

// Quick Catholic reference lookup bar.
lookupForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const query = lookupInput.value.trim();
  if (!query) {
    return;
  }

  // If the query is a Bible reference, display the Douay-Rheims passage inline.
  const matches = findBibleReferences(query);
  if (matches.length > 0) {
    try {
      const passage = await browser.runtime.sendMessage({
        type: 'lookup-bible',
        ref: matches[0],
      });
      if (passage && Array.isArray(passage.verses) && passage.verses.length > 0) {
        const resolved = resolveOmniboxInput(query);
        lookupResultRefEl.textContent = `${passage.reference} (${passage.translation})`;
        lookupResultTextEl.textContent = passage.verses
          .map((v) => `${v.number} ${v.text}`)
          .join(' ');
        lookupResultExternalEl.href = resolved.url;
        lookupResultEl.hidden = false;
        return;
      }
    } catch {
      // Fall through to external navigation.
    }
  }

  const { url } = resolveOmniboxInput(query);
  window.location.assign(url);
});

lookupResultCloseBtn.addEventListener('click', () => {
  lookupResultEl.hidden = true;
});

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
