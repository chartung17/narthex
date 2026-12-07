# Narthex

A Catholic companion for Firefox. Narthex is named for the entrance hall of a
church, the space you pass through on the way in. It colors your browser to
match the liturgical season, puts the day's saint and readings on your new tab
page, and helps you keep a rhythm of prayer while you work.

**Status:** early development. Not yet available on addons.mozilla.org.
Firefox desktop 153 or later.

## Roadmap

Phases are listed in the order they will be built. Each phase builds on the
ones before it.

- [x] **0. Scaffolding.** Manifest V3 extension skeleton, placeholder new tab
  and settings pages, web-ext tooling, unit tests, CI, and project docs.
- [x] **1. Liturgical calendar engine.** Compute Easter, season boundaries,
  Sundays and default liturgical colors on the device, so the core works
  offline. Fetch the saints and celebrations for the user's nation from the
  [Liturgical Calendar API](https://litcal.johnromanodorazio.com) and cache
  them once a year. Add a nation setting.
- [x] **2. Liturgical theming.** Browser colors follow the day's liturgical
  color (violet, white, red, green, and rose on Gaudete and Laetare Sundays),
  updating at local midnight. Optional gold for solemnities and black for All
  Souls. Readable text on every color, and an off switch.
- [x] **3. New tab page.** Today's celebration and season, the saint of the
  day, a link to the day's readings (USCCB in the United States, Universalis
  elsewhere), the Rosary mysteries of the day, and Liturgy of the Hours links.
  **First public release (v0.1).**
- [x] **4. Mass and confession finder.** Optional, opt-in use of your location
  (rounded before use) to open nearby Mass and confession times on
  masstimes.org.
- [x] **5. Reminders and notices.** Angelus (Regina Caeli during Eastertide)
  at times you choose, an optional 3 p.m. Divine Mercy reminder, and notices
  for days of fasting and abstinence and holy days of obligation, following
  your nation's rules.
- [x] **6. Address-bar lookups.** One keyword for quick references, for
  example `nx ccc 1234` (Catechism paragraph), `nx jn 3:16` (Bible verse), and
  lookups for canon law, New Advent and vatican.va.
- [x] **7. Bible-reference hover.** Hover over a Bible reference on any page
  to read the passage, using the public-domain Douay-Rheims translation. Access
  to websites is requested only when you turn this feature on.
- [x] **8. Novena tracker.** Start a novena and get a reminder each of the
  nine days.
- [ ] **9. Lent mode.** Choose sites to give up for Lent; Narthex blocks them
  from Ash Wednesday until Easter, with an option to allow them on Sundays.
  You choose the sites and can turn it off at any time.

**Later ideas:** Extraordinary Form calendar, Latin word lookup, parish
bulletin feeds, Spanish translation, Firefox for Android.

### Out of scope

Narthex is an extension, not a browser, and does not do content filtering.
These are deliberately not planned: SafeSearch or YouTube Restricted Mode
enforcement, accountability reporting, DNS changes, and any analytics or
tracking.

## Privacy

Narthex collects no personal data by default and has no analytics or telemetry.
Settings are stored in your browser.

The **Mass and confession finder** has an optional, off-by-default setting to
use your approximate location (declared as an optional `locationInfo`
data-collection permission and optional `geolocation` permission). If you turn
it on and click **Find Mass & Confession**, Narthex opens `masstimes.org` with
your approximate location and never stores your location or sends it anywhere
else. You can turn it off at any time in Narthex Settings or Firefox's
`about:addons` page.

## Development

You need [Node.js](https://nodejs.org) 22 or later and Firefox desktop 153 or
later.

```sh
npm install      # install web-ext
npm start        # open Firefox with Narthex loaded; reloads when you save
npm test         # run unit tests
npm run lint     # check the extension against addons.mozilla.org rules
npm run build    # package the extension into web-ext-artifacts/
```

On Windows, if `npm start` can't find Firefox, point it at the executable:

```sh
npm start -- --firefox="C:\Program Files\Mozilla Firefox\firefox.exe"
```

You can also load the extension by hand: open `about:debugging`, choose
**This Firefox**, then **Load Temporary Add-on**, and select
`extension/manifest.json`. It stays loaded until Firefox restarts.

There is no build step: the `extension/` folder is exactly what ships. See
[AGENTS.md](AGENTS.md) for project conventions, architecture rules and the
contribution workflow.

### Project layout

```
extension/      The extension itself (manifest, background script, pages, lib)
test/           Unit tests for extension/lib
.github/        CI workflow
```

## Credits

Calendar data for saints and celebrations comes from the
[Liturgical Calendar API](https://github.com/Liturgical-Calendar/LiturgicalCalendarAPI)
by Rev. John R. D'Orazio (Apache License 2.0).

Bible hover passages use the public-domain Douay-Rheims Bible (1899 American
Edition / Challoner Revision), sourced from
[yoarikso/douayrheimsbible](https://github.com/yoarikso/douayrheimsbible)
(MIT License); see [extension/data/SOURCE.md](extension/data/SOURCE.md).

## License

[MIT](LICENSE) © 2026 chartung17
