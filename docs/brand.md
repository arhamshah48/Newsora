# Newsora brand guide

**Newsora: a smarter way to stay informed.**

## Logo

| Asset | File |
| --- | --- |
| Horizontal logo, for light backgrounds | `frontend/public/brand/newsora-logo.svg` / `.png` |
| Horizontal logo, for dark backgrounds | `frontend/public/brand/newsora-logo-reversed.svg` / `.png` |
| Emblem (detailed), light / dark | `newsora-symbol.svg`, `newsora-symbol-reversed.svg` (+ 512 px PNGs) |
| Emblem (compact, for small sizes), light / dark | `newsora-symbol-compact.svg`, `newsora-symbol-compact-reversed.svg` (+ PNGs) |
| Wordmark only, light / dark | `newsora-wordmark.svg`, `newsora-wordmark-reversed.svg` |
| App icon (rounded tile) | `newsora-app-icon.svg` / `.png` (1024 px) |
| App icon, square / maskable | `newsora-app-icon-square.svg`, `newsora-app-icon-maskable.svg` |
| Favicon | `frontend/src/app/icon.svg`, `favicon.ico` (16/32/48) |
| Apple touch icon | `frontend/src/app/apple-icon.png` (180 px) |
| PWA icons | `frontend/public/icon-192.png`, `icon-512.png`, `icon-maskable-512.png` |
| Social card | `frontend/src/app/opengraph-image.png`, `twitter-image.png` (1200×630) |

**The emblem.** A layered orbital globe: a globe with meridians and parallels, wrapped in orbit rings, with a coral signal marker (a ring around a dot) where news is breaking. The lines are cut away around the marker so it reads cleanly. It comes in three weights drawn on a 48-unit grid:
- **Detailed**: four orbits and the full graticule, for the logo and anything above about 64 px.
- **Compact**: two orbits and heavier strokes, used in the interface header and app icons.
- **Mini**: one orbit and a solid marker, used only for the 16–32 px favicon.

**The wordmark.** "Newsora" set in Inter SemiBold, converted to outlines, tracked −1.2%, followed by a coral full stop.

**Usage.**
- On light and warm surfaces use the standard version: charcoal `#1E242B` lines with coral `#E65127`.
- On dark surfaces use the reversed version: off-white `#F3F4F6` lines with coral.
- Keep clear space of at least half the emblem's width around the logo.
- Minimum size: 16 px for the emblem (use the mini favicon below 32 px), 96 px wide for the horizontal logo.
- Don't recolour, add gradients, shadows, glows or outlines, stretch, or rotate the logo.

## Colour

Flat surfaces, hairline borders and no decorative gradients or heavy shadows. Coral is the signal colour: breaking news, live markers, the logo's marker and focus states. The secondary accent drives links and primary buttons.

The interface has four themes, chosen from the palette button in the header (or Settings → Appearance). Each is a `data-theme` value on `<html>`; Editorial is the default.

| Theme (`data-theme`) | Canvas | Surface | Text | Secondary text | Signal | Secondary accent | Border |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Editorial (`editorial`) | `#FFFFFF` | `#F7F8FA` | `#1E242B` | `#4B5563` | `#E65127` | `#1E242B` | `#E5E7EB` |
| Midnight (`dark`) | `#11151C` | `#19202A` | `#F3F4F6` | `#9CA3AF` | `#E65127` | `#3B82F6` | `#27303F` |
| Broadsheet (`warm-editorial`) | `#FAF8F5` | `#F2EFE9` | `#1E242B` | `#57534E` | `#E65127` | `#1E242B` | `#E4DFD5` |
| Slate (`signal-slate`) | `#F8FAFC` | `#FFFFFF` | `#1E242B` | `#475569` | `#E65127` | `#2563EB` | `#E2E8F0` |

News categories and incident severities keep their own functional colours (amber for developing, and so on); they mark content, not the brand.

Theme tokens live in `frontend/src/app/globals.css` as RGB triplets (`--bg`, `--surface`, `--raised`, `--line`, `--ink`, `--muted`, `--faint`, `--accent`, `--on-accent`, `--signal`, …), one block per theme. Theme metadata and the pre-paint script are in `frontend/src/lib/themes.ts`. A saved "light" preference maps to Editorial, and a saved "dark" one to Midnight.

## Typography

| Role | Typeface | Weights |
| --- | --- | --- |
| Headlines and page titles | Newsreader (serif) | 500, 600, 700 |
| Interface, body text and wordmark | Inter | 400–600 |

Timestamps, counters and coordinates use tabular figures. Reading text uses a 1.6–1.7 line height and a measure of about 68 characters (`.prose-read`).

Both load through `next/font/google` (self-hosted at build time, no runtime request to Google). Tailwind exposes them as `font-display` and `font-sans`.

## Components

`frontend/src/components/ui/Logo.tsx` exports `LogoMark` (the symbol), `Wordmark`, and the default `Logo` (symbol + wordmark linked to home; `compact` shows only the symbol). `LogoMark` takes `variant` (`detail`, `compact` or `mini`). They draw from shared path data in `brandPaths.ts` and use theme tokens (`ink` for lines, `signal` for the marker), so they follow the active theme.

## Regenerating assets

From `frontend/`, with a copy of Inter SemiBold as a TTF (SIL Open Font Licence):

```
pip install fonttools
python3 tools/brand/generate.py path/to/Inter-SemiBold.ttf                    # SVGs + src/components/ui/brandPaths.ts
NODE_PATH=$(npm root -g) node tools/brand/rasterize.js path/to/Inter-SemiBold.ttf  # PNGs and social cards (Playwright Chromium)
python3 tools/brand/make_ico.py                                              # favicon.ico
```
