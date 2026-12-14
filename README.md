# OtakuPulse

OtakuPulse is a lightweight Manifest V3 browser extension for Chrome and Edge. It collects anime news and episode updates from several sites and shows them in a single side panel. It works with RSS feeds only. It does not need a backend.

## Features

- Side panel UI with a dark theme.
- Source selector for multiple sites.
- Tags for Completed and Ongoing status.
- Search across sites (Hindi Dub News is excluded from search).
- Single scrollbar in the feed list.
- Full synopsis text from post content.
- Episode numbers and season completion for ToonWorld4All.
- GokuHD episode and status parsing.
- Hindi dub feeds from Anime Mirchi, Anime News India, Crunchyroll News, Anime Dub Hindi, AnimeVilla, and AnimeHub4U.

## Supported sources

- ToonWorld4All (`https://toonworld4all.me/feed/`)
- GokuHD (`https://gokuhd.com/feed/`, with redirect fallbacks)
- Anime Mirchi
- Anime News India
- Crunchyroll News (filtered by Hindi or dub)
- Anime Dub Hindi (`https://www.animedubhindi.link/`)
- AnimeVilla (`https://animevilla.org/`)
- AnimeHub4U (`https://animehub4u.in/`)

## Install (unpacked)

1. Download the latest release zip or clone this repository.
2. Open `chrome://extensions` or `edge://extensions`.
3. Enable Developer mode.
4. Click Load unpacked and select the `chrome-extension` folder.
5. Click the toolbar icon to open the side panel.

## Build

The CSS uses Tailwind. To rebuild:

```bash
cd twbuild
npm install
npm run build
```

The output is written to `chrome-extension/popup.css`.

## Project structure

```
chrome-extension/   Extension source (manifest, HTML, CSS, JS, icons, background)
twbuild/            Tailwind build (config, input CSS, package files)
.github/            GitHub templates and workflows
```

## Development

- Edit files in `chrome-extension/`.
- Run `node --check chrome-extension/popup.js` to validate JavaScript.
- Rebuild CSS after changing Tailwind classes.
- Rebuild the zip with `cd chrome-extension && zip -r ../otakupulse-extension.zip .`.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

MIT. See [LICENSE](LICENSE).