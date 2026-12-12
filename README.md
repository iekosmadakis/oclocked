# OClocked

World clocks, time travel, and a meeting planner that finds the hours everyone is at work. It runs entirely in the browser: no account, no tracking, no backend, and it works offline.

## Features

- **My clocks**: star the cities you care about. Each card shows the local time and date ("Tomorrow"), the zone's abbreviation and UTC offset, the difference from your reference time, what people there are likely doing (working, off, night, or weekend, using each country's own weekend), whether DST is on, and a notice when the clocks change within two weeks. Click a time to copy it.
- **World**: 255 major cities by region, sorted by size, name, or time of day.
- **Time travel**: drag through the day, type a time (`9pm`, `14:30`, `noon`), or pick a date from 1900 to 2999. Every clock and the planner follow, and **Back to now** returns to the live time. The controls can work in your zone, UTC, or any of your clocks.
- **Meeting planner**: up to 8 cities on one timeline. Each hour is colored by availability, and the hours when everyone is at work are outlined; click one to choose it. Then copy the time for every city, copy a link that opens the same plan, or add the meeting to your calendar (`.ics`).
- **Search**: by city, country, abbreviation (`PST`, `CET`, `JST`), former name (`Kiev`, `Calcutta`), or IANA zone ID. Press `/` to search from anywhere.
- **Settings**: 12- or 24-hour clock, light, dark, or automatic theme, and your working hours. Saved on this device.
- **Installable**: add it to your home screen or desktop. After the first visit it opens without a connection.

## Privacy and security

- No cookies, analytics, or third-party requests. The font ships with the app, and every time is computed locally with the browser's `Intl` API.
- Clocks, the planner, and settings are kept in `localStorage` on your device.
- Production builds carry a strict Content Security Policy: the page may only load its own files, and the one inline script (which applies the theme before first paint) is allowed by its hash. If your host injects scripts of its own, such as an analytics snippet, add them to the policy in `vite.config.ts`.
- A policy in a `<meta>` tag can't prevent framing. Where your host lets you set headers, also send `Content-Security-Policy: frame-ancestors 'none'`.

## Stack

- React 19, TypeScript 7 (strict), Vite 8, and CSS Modules with light and dark themes.
- No date library: offsets, DST, and formatting come from `Intl.DateTimeFormat`.
- City, country, weekend, and abbreviation tables in `src/data`, taken from CLDR and IANA data.
- The Outfit variable font, bundled through `@fontsource-variable/outfit`.
- A service worker generated at build time, which caches the app for offline use (see `vite.config.ts`).

## Development

Requires **Node.js 26 LTS**; the `engines` field in `package.json` pins the same major version.

```bash
npm install
npm run dev        # dev server on http://localhost:5173
npm test           # unit tests, with Node's built-in test runner
npm run build      # type-check, then build to dist/
npm run preview    # serve the build on http://localhost:4173
```

```
src/
  components/  the interface, one CSS module per component
  data/        city, country, and abbreviation tables
  hooks/       useNow, useStore, useDismiss
  lib/         time zones, search, availability, meeting planning
  store/       saved clocks, planner, and settings
tests/         unit tests for src/lib
```

## Deploying

`dist/` is a static site for any static host. The app is a single page whose tabs live in the URL hash, so no rewrite rules are needed. To serve it from a sub-path, set `base` in `vite.config.ts`.

Serve `index.html` and `sw.js` without long-lived caching (for example `Cache-Control: no-cache`) so visitors get new versions promptly; files in `assets/` have hashed names and can be cached for a year.

A shared planner link looks like `/?city=Europe/London%7CLondon&city=Asia/Tokyo%7CTokyo&at=20261214T0900Z&for=60#planner`. Opening it replaces the planner's cities with the link's and selects its time; until the page is closed, the planner offers to restore the cities it replaced.

## License

This project is licensed under the **GNU General Public License v3.0 (GPLv3)**.

Copyright (c) 2026 Ioannis E. Kosmadakis

This program is free software: you can redistribute it and/or modify it under the terms of the GNU General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version.

This program is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU General Public License for more details.

You should have received a copy of the GNU General Public License along with this program. If not, see <https://www.gnu.org/licenses/>.
