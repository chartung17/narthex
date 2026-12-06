# AGENTS.md

Guidance for AI coding agents (and humans) working on Narthex. Read this before
making changes. The roadmap and user-facing overview live in `README.md`.

## What this project is

Narthex is a Firefox extension for Catholics: browser colors that follow the
liturgical calendar, a new tab page with the day's celebration and readings,
prayer reminders, and related tools. It is licensed MIT.

## Hard constraints

- **Firefox desktop only**, minimum version 153 (the current ESR). Do not add
  Chrome-only APIs, a `chrome.*` compatibility layer, or `gecko_android`
  settings. Android may be considered later; it is not supported now.
- **Manifest V3.** The background script is a non-persistent event page
  (`background.scripts`), not a service worker.
- **No build step.** The `extension/` folder is exactly what ships. Write plain
  JavaScript ES modules that run as-is in Firefox: no bundler, no TypeScript, no
  transpiler, no minification. This keeps AMO review simple (reviewers see the
  source directly, and no separate source-code submission is needed). Use JSDoc
  comments for types.
- **Third-party code** goes in `extension/vendor/<name>/`, unmodified, with its
  license file and a note of the version and source URL. Prefer small,
  dependency-free libraries. Check that the license is MIT-compatible.
- **No remote code.** Never load or `eval` scripts from the network; AMO
  rejects this. Fetching *data* (JSON) from an approved API is fine.
- **Permissions are added only with the feature that needs them.** Prefer
  `optional_permissions` / `optional_host_permissions` requested at runtime for
  anything broad (for example, access to all websites). Every new permission
  must be explained in the PR description, since AMO reviewers will ask.
- **Data collection must be declared.** The manifest's
  `browser_specific_settings.gecko.data_collection_permissions` currently says
  `"none"`. Any feature that sends personal data off the device (for example,
  location to a Mass-times site) must update it (usually as an *optional*
  permission) and the README's privacy section in the same PR.

## Out of scope

Do not add these, even if they seem related. They were deliberately excluded:

- SafeSearch enforcement, YouTube Restricted Mode, or any content filtering
- Accountability reporting or monitoring of browsing
- DNS changes
- Analytics, telemetry, ads, or tracking of any kind

Lent mode (blocking sites the user has chosen to give up) is in scope because
the user chooses and controls it; it must always be easy to turn off.

## Layout

```
extension/            Everything that ships in the .xpi
  manifest.json
  background/         Event page: alarms, theming, notifications, data refresh
  newtab/             New tab page (HTML/CSS/JS)
  options/            Settings page
  lib/                Pure, browser-independent modules (unit tested in Node)
  styles/base.css     Shared CSS variables and base styles
  icons/
  vendor/             Third-party code, unmodified (create when needed)
test/                 Unit tests for extension/lib, run with node --test
web-ext-config.mjs    web-ext settings (source dir, artifacts dir)
```

## Architecture rules

- **Keep logic in `extension/lib/`** as pure functions that take plain inputs
  (dates, settings objects) and return plain outputs. `lib/` modules must not
  touch `browser.*`, `document`, or `window`, so they can be tested in Node.
  Pages and the background script are thin layers that call into `lib/`.
- **Use `browser.*`** (Firefox's promise-based API) directly. No polyfill.
- **Background script:** register every event listener synchronously at the top
  level, and do not rely on module-level variables surviving between events.
  Persist state with `browser.storage.local` (or `storage.sync` for settings).
  Use `browser.alarms` for anything scheduled, such as the midnight rollover.
- **Dates:** liturgical days follow the user's *local* date. Use
  `lib/dates.js` (`localDateKey`, `nextLocalMidnight`); never key days with
  `toISOString()`, which is UTC.
- **Pages** use vanilla DOM APIs, no frameworks. No inline scripts or inline
  event handlers (Manifest V3's content security policy blocks them).
- **Typography:** one system serif stack everywhere, `var(--narthex-font)` in
  `styles/base.css` (Iowan Old Style / Palatino Linotype). Don't add other
  font families, font files or web fonts (loading them from a CDN would also
  leak a request on every new tab). Don't set titles in all capitals.

## Liturgical calendar

- **Computed locally (offline):** Easter and the other moveable dates, season
  boundaries, Sundays, default liturgical colors (including rose on Gaudete and
  Laetare Sundays), and the Rosary mysteries for each weekday.
- **Fetched:** saints and other celebrations for the user's chosen nation from
  the Liturgical Calendar API (https://litcal.johnromanodorazio.com, Apache-2.0),
  cached per year in `browser.storage.local`. The extension must keep working
  (season and color, without saint names) when the API is unreachable.
- Calendar rules differ by nation (for example, Epiphany and Ascension may be
  moved to Sunday). Never hard-code one country's rules as universal.
- When implementing a liturgical rule, cite its source (for example, the
  *Universal Norms on the Liturgical Year and the Calendar*, by paragraph) in a
  code comment, and add tests that cover the edge cases.

## Content and licensing

- Do not bundle or display text from copyrighted translations or documents,
  including the NABRE, RSV-CE, the *Catechism of the Catholic Church*, or
  copyrighted saint biographies. Link to official sources instead.
- Public-domain texts (for example, the Douay-Rheims Bible) may be bundled.
  Record the source of any bundled text.
- Do not reproduce trademarked logos or artwork.

## Privacy

- Nothing leaves the device unless a feature needs it and the user has turned
  it on. Location is opt-in and rounded before it is used.
- No telemetry, analytics or crash reporting.

## Commands

```sh
npm install      # install web-ext (dev dependency only)
npm start        # launch Firefox with the extension loaded; reloads on save
npm test         # unit tests (node --test)
npm run lint     # web-ext lint (AMO validation); warnings fail the run
npm run build    # package to web-ext-artifacts/
```

CI (`.github/workflows/ci.yml`) runs lint, the tests in three time zones, and
the build on every PR. Before opening a PR, run `npm test` and `npm run lint`,
and when touching date logic, also run the tests with
`TZ=Pacific/Kiritimati npm test` and `TZ=Pacific/Honolulu npm test`.

## Code style

- 2-space indentation, single quotes, semicolons, LF line endings (enforced by
  `.editorconfig` and `.gitattributes`; do not remove `.gitattributes`).
- JSDoc on every exported function.
- Every new `lib/` function gets unit tests in `test/`.
- Accessible by default: semantic HTML, keyboard-usable controls, and text that
  meets WCAG AA contrast on every liturgical color, in light and dark mode.

## Git workflow

- Never commit directly to `main`. Work on a branch and open a pull request.
- Keep PRs to one roadmap phase or a smaller piece of one.
- When a roadmap phase is finished, tick it off in `README.md` in the same PR.
- Bump `version` in both `extension/manifest.json` and `package.json` together.
