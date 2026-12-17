# Newsora brand guide

**Newsora: a smarter way to stay informed.**

## Logo

| Asset | File |
| --- | --- |
| Horizontal logo, for light backgrounds | `frontend/public/brand/newsora-logo.svg` / `.png` |
| Horizontal logo, for dark backgrounds | `frontend/public/brand/newsora-logo-reversed.svg` / `.png` |
| Symbol (N mark), light / dark | `newsora-symbol.svg`, `newsora-symbol-reversed.svg` (+ 512 px PNGs) |
| Wordmark only, light / dark | `newsora-wordmark.svg`, `newsora-wordmark-reversed.svg` |
| App icon (rounded tile) | `newsora-app-icon.svg` / `.png` (1024 px) |
| App icon, square / maskable | `newsora-app-icon-square.svg`, `newsora-app-icon-maskable.svg` |
| Favicon | `frontend/src/app/icon.svg`, `favicon.ico` (16/32/48) |
| Apple touch icon | `frontend/src/app/apple-icon.png` (180 px) |
| PWA icons | `frontend/public/icon-192.png`, `icon-512.png`, `icon-maskable-512.png` |
| Social card | `frontend/src/app/opengraph-image.png`, `twitter-image.png` (1200×630) |

**The mark.** A geometric N built as a folded ribbon: a single Electric Blue diagonal runs in front of two navy stems, which are cut parallel to it with an even gap. It is symmetric under a 180° rotation and drawn on a 48-unit grid, so it stays crisp from 16 px to billboard size.

**The wordmark.** NEWSORA set in Manrope Bold, converted to outlines, tracked +6%.

**Usage.**
- On light backgrounds use the standard version (navy + blue). On navy or dark photos use the reversed version (white + blue).
- Keep clear space of at least half the symbol's width around the logo.
- Minimum size: 16 px for the symbol, 96 px wide for the horizontal logo.
- Don't recolour, add gradients, shadows, glows or outlines, stretch, or rotate the logo. Don't place the standard version on dark backgrounds.

## Colour

The logo uses two colours only: Midnight Navy and Electric Blue. The interface uses flat colour with no gradients.

| Name | Hex | Role |
| --- | --- | --- |
| Midnight Navy | `#101827` | Primary ink, dark-theme background, app icon tile |
| Electric Blue | `#2563EB` | Brand accent: logo diagonal, primary buttons, active states, links |
| Deep Indigo | `#3730A3` | Reserved secondary accent (charts, illustrations) |
| Teal | `#0F766E` | Reserved for positive / informational states |
| White | `#FFFFFF` | Light surfaces, reversed logo ink |
| Cool Grey | `#94A3B8` | Secondary text and dividers on dark |

News categories and incident severities keep their own functional colours (red for breaking, amber for developing, and so on); they mark content, not the brand.

Theme tokens live in `frontend/src/app/globals.css` as RGB triplets (`--bg`, `--surface`, `--raised`, `--line`, `--ink`, `--muted`, `--faint`, `--brand`, `--accent`, …) with dark as the default and `.light` overriding them. Brand constants for code are in `frontend/src/lib/brand.ts`.

## Typography

| Role | Typeface | Weights |
| --- | --- | --- |
| Display: headlines, page titles, wordmark | Manrope | 600, 700, 800 |
| Text and interface | Inter | 400–600 |

Both load through `next/font/google` (self-hosted at build time, no runtime request to Google). Tailwind exposes them as `font-display` and `font-sans`.

## Components

`frontend/src/components/ui/Logo.tsx` exports `LogoMark` (the symbol), `Wordmark`, and the default `Logo` (symbol + wordmark linked to home; `compact` shows only the symbol). They draw from shared path data in `brandPaths.ts`, use theme tokens, and switch between light and dark automatically.

## Regenerating assets

From `frontend/`, with a copy of Manrope Bold (SIL Open Font Licence):

```
pip install fonttools
python3 tools/brand/generate.py path/to/Manrope-Bold.ttf                     # SVGs + src/components/ui/brandPaths.ts
NODE_PATH=$(npm root -g) node tools/brand/rasterize.js path/to/Manrope-Bold.ttf   # PNGs and social cards (Playwright Chromium)
python3 tools/brand/make_ico.py                                              # favicon.ico
```
