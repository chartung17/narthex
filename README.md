# Narthex

A Catholic companion for Firefox. Narthex is named for the entrance hall of a
church, the space you pass through on the way in. It colors your browser to
match the liturgical season, puts the day's saint and readings on your new tab
page, and helps you keep a rhythm of prayer while you work.

**Install:** [Narthex on addons.mozilla.org](https://addons.mozilla.org/firefox/addon/narthex/).
Requires Firefox desktop 153 or later. Narthex is in early development.

## Features

- **Liturgical calendar engine.** Computes Easter, season boundaries, Sundays,
  and default liturgical colors offline on your device. Fetches saints and
  celebrations for your chosen nation from the
  [Liturgical Calendar API](https://litcal.johnromanodorazio.com) and caches
  them once per liturgical year.
- **Liturgical browser theming.** Automatically updates Firefox's colors to
  match the day's liturgical color (violet, white, red, green, and rose on
  Gaudete and Laetare Sundays) at local midnight, with optional gold for
  solemnities, optional black for All Souls' Day, WCAG AA contrast on every
  color, and an off switch.
- **Daily new tab page.** Displays today's celebration, liturgical season,
  seasonal public-domain sacred art, a quick Catholic reference lookup bar
  (with inline Douay-Rheims Bible passages), the saint of the day with a
  public-domain excerpt from their writings and links to read more, a daily
  Douay-Rheims Scripture verse, links to today's Mass readings (USCCB in the
  United States, Universalis elsewhere) and the Liturgy of the Hours on
  DivineOffice.org, a collapsible Angelus or Regina Caeli prayer, upcoming
  feasts for the week, and active novenas.
- **Mass and confession finder.** Opens nearby Mass and confession times on
  masstimes.org, with an optional, off-by-default setting to share your
  approximate location.
- **Prayer reminders and notices.** Customizable Angelus reminders (switching
  automatically to the Regina Caeli during Easter Time), an optional 3:00 p.m.
  Divine Mercy reminder, and daily notices for days of fasting and abstinence
  and holy days of obligation following your nation's rules.
- **Address-bar lookups.** Type `nx` in the Firefox address bar for quick
  references: Catechism paragraphs (`nx ccc 1234`), Bible passages
  (`nx jn 3:16`), Code of Canon Law (`nx cic 1251`), New Advent (`nx na`), and
  vatican.va (`nx vat`).
- **Bible-reference hover.** Opt-in hover tooltips that display Bible passages
  inline on web pages using the public-domain Douay-Rheims translation. Website
  access is requested only when you turn this feature on.
- **Novena tracker.** Start any nine-day novena with an optional intention and
  daily reminder time, track progress day by day, and mark today's prayer
  complete from Settings or the new tab page.
- **Lent mode.** Choose websites to give up for Lent; Narthex blocks them from
  Ash Wednesday until Easter Sunday, with an option to allow them on Sundays.
  You choose the sites and can turn Lent mode off at any time.

### Out of scope

Narthex is an extension, not a browser, and does not do content filtering.
These are deliberately excluded: SafeSearch or YouTube Restricted Mode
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

Bible passages use the public-domain Douay-Rheims Bible (1899 American
Edition / Challoner Revision), sourced from
[yoarikso/douayrheimsbible](https://github.com/yoarikso/douayrheimsbible)
(MIT License); see [extension/data/SOURCE.md](extension/data/SOURCE.md).

Seasonal sacred art on the new tab page uses public-domain museum works from
Wikimedia Commons (Fra Angelico, Gerard van Honthorst, Andrea Mantegna, and
Caravaggio); see [extension/art/SOURCE.md](extension/art/SOURCE.md).

## License

[MIT](LICENSE) © 2026 chartung17
