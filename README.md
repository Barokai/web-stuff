# Web Experiments Collection

A collection of small browser tools and experiments, built as one [Vite](https://vite.dev) multi-page app and deployed to GitHub Pages.

## Projects

| Tool | What it does |
|---|---|
| [Audio Visualizer](./audio-visualizer-from-microphone/) | Real-time visualization of microphone input (bars, waves, circles, audio-reactive fractal), with microphone selection and fullscreen |
| [Network Tools](./network-tools/) | IPv4 + IPv6 CIDR calculator (network/broadcast address, usable host range, mask) an "is this IP in the range?" check, subnet splitting, range comparison and merging, CSV/JSON export |
| [Camera Utils](./camera-utils/) | Camera preview and capture with filters (invert, grayscale, sepia, ASCII art, pixelate, edge detection) and image download |

Each tool has its own `README.md`, which is also shown in the tool's "Documentation" panel.

## Getting started

Requires [Bun](https://bun.sh/docs/installation) (version: `packageManager` in `package.json`) for packages and scripts, and Node.js (version: `.node-version`), which Vite and Vitest run on.

```bash
bun install
bun run dev
```

`bun run dev` starts the Vite dev server with hot reload and opens the landing page.

| Command | What it does |
|---|---|
| `bun run dev` | Dev server with hot reload |
| `bun run build` | Typecheck (`tsc`) and build all pages into `dist/` |
| `bun run preview` | Serve the built `dist/` locally |
| `bun run test` | Run the unit tests (Vitest) |
| `bun run typecheck` | Typecheck only |
| `bun run lint` | Lint with [Oxlint](https://oxc.rs) (`.oxlintrc.json`) |
| `bun run version:patch` / `version:minor` / `version:major` | Bump the version in `package.json` (shown in every page footer); do it in the same PR as the change, with an entry in `CHANGELOG.md` |

The microphone and camera need a secure context: `localhost` works, a hosted copy needs HTTPS (GitHub Pages provides it).

## Layout

```text
index.html, src/                  landing page
audio-visualizer-from-microphone/ index.html, README.md, src/
network-tools/                    index.html, README.md, src/  (tests next to the code: *.test.ts)
camera-utils/                     index.html, README.md, src/
shared/docs.ts                    renders a tool's README (marked + DOMPurify)
shared/version.ts                 footer with the package.json version, opens the "About" overlay (privacy, repo link)
shared/changelog.ts               renders CHANGELOG.md for "What's new" in the "About" overlay + test
shared/install.ts                 "Install app" button (browser prompt, or the manual steps on iOS) + test
shared/dialog.ts, shared.css      the modal overlay and the styles of these shared elements
shared/pwa.ts                     registers the service worker (production builds only)
build/service-worker.ts           generates dist/sw.js (precache of the whole build) + test
public/                           web app manifest and icons, copied to dist/ as is
scripts/make-icons.mjs            regenerates the PNG icons
vite.config.ts                    lists every page as a build input
CHANGELOG.md                      changes per version, for the people using the tools
CONTRIBUTING.md                   short contributor guide (points to AGENTS.md)
docs/PLAN.md                      what is still worth doing, in order
```

### Adding a tool

1. Create `<tool>/index.html`, `<tool>/README.md` and `<tool>/src/script.ts`, and reference the script with `<script type="module" src="./src/script.ts">`.
2. Render the docs from the script: `import readme from '../README.md?raw'` and `renderDocs(readme)` from `shared/docs`.
3. Add the page to `build.rollupOptions.input` in `vite.config.ts`.
4. Add a card to the landing page (`index.html`) and a row to the table above.
5. Add `<link rel="manifest" href="/manifest.webmanifest">` and call `registerServiceWorker()` from `shared/pwa` and `showInstallButton(showVersion())` from `shared/install` and `shared/version` in the script, so the tool works offline, can be installed and shows the version.
6. If the tool stores anything in the browser, list it in the "About" text in `shared/version.ts`.

## Deployment

`.github/workflows/static.yml` runs on every push and pull request: install, lint, test, typecheck and build. On `main`, the `dist/` folder is deployed to GitHub Pages. The build uses a relative base (`./`), so it works under the repository's Pages path.

`.github/workflows/tag.yml` tags each new version on `main` as `v<version>`.

## Offline / install (PWA)

Every page links `manifest.webmanifest` and registers `sw.js`, which the build generates after bundling: it precaches every file in `dist/` (relative URLs, so it works under `/web-stuff/`) and serves them cache-first. After one online visit all tools work offline, and the site can be installed with the "Install app" button (top of the landing page, footer of each tool) or from the browser menu. The button appears once the browser reports the site as installable (Chrome, Edge and other Chromium browsers); on iOS, which has no install prompt, it shows the "Add to Home Screen" steps. It is hidden in the installed app and in browsers without either. Each build gets a new cache name (hash of the files), so a deploy replaces the old cache on the next visit; caches of other sites on the same domain are left alone (the update applies on the visit after it is fetched). The service worker is only registered in production builds, not by `bun run dev`. The icons are `public/icon.svg` plus 192/512 px PNGs, which `node scripts/make-icons.mjs` regenerates (same artwork, no dependencies).

## Privacy

Everything runs in the browser: no backend, no analytics, no cookies. Only the audio visualizer stores something (your presets and the selected microphone, in local storage), plus the offline copy of the app's files. Tap the version in the footer for the details.

## Browser support

Current Chromium, Firefox and Safari. The tools use ES modules, the Web Audio API, `getUserMedia` and Canvas.

## Disclaimer

Built with help from AI coding assistants (GitHub Copilot and Claude). Please verify results independently before relying on them, especially the network calculations.
