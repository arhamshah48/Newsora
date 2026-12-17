/*
 * Renders the PNG brand assets from the SVGs written by generate.py, plus the social preview image.
 * Uses Playwright's Chromium (not a project dependency):
 *     NODE_PATH=$(npm root -g) node tools/brand/rasterize.js path/to/Inter-SemiBold.ttf
 * Then build favicon.ico from the 16/32/48 PNGs it prints (see make_ico.py).
 */
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "../..");
const BRAND = path.join(ROOT, "public/brand");
const svg = (f) => fs.readFileSync(path.join(BRAND, f), "utf8");
const font = fs.readFileSync(process.argv[2]).toString("base64");

async function render(page, html, file, w, h, transparent = true) {
  await page.setViewportSize({ width: w, height: h });
  await page.setContent(`<!doctype html><html><head><style>
    @font-face { font-family: Inter; src: url(data:font/ttf;base64,${font}); font-weight: 600; }
    html,body { margin:0; width:${w}px; height:${h}px; background: transparent; overflow:hidden; }
    body > svg { display:block; width:${w}px; height:${h}px; }
  </style></head><body>${html}</body></html>`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: file, omitBackground: transparent, clip: { x: 0, y: 0, width: w, height: h } });
  console.log("wrote", path.relative(ROOT, file));
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  const out = (f) => path.join(BRAND, f);

  // Logos (transparent background), symbol, app icon.
  for (const [src, dst, w, h] of [
    ["newsora-logo.svg", "newsora-logo.png", 1618, 480],
    ["newsora-logo-reversed.svg", "newsora-logo-reversed.png", 1618, 480],
    ["newsora-symbol.svg", "newsora-symbol.png", 512, 512],
    ["newsora-symbol-reversed.svg", "newsora-symbol-reversed.png", 512, 512],
    ["newsora-symbol-compact.svg", "newsora-symbol-compact.png", 512, 512],
    ["newsora-symbol-compact-reversed.svg", "newsora-symbol-compact-reversed.png", 512, 512],
    ["newsora-app-icon.svg", "newsora-app-icon.png", 1024, 1024],
  ]) await render(page, svg(src), out(dst), w, h);

  // Web app icons: rounded tile for "any", full-bleed tile for "maskable" and for Apple (iOS rounds it itself).
  await render(page, svg("newsora-app-icon.svg"), path.join(ROOT, "public/icon-192.png"), 192, 192);
  await render(page, svg("newsora-app-icon.svg"), path.join(ROOT, "public/icon-512.png"), 512, 512);
  await render(page, svg("newsora-app-icon-maskable.svg"), path.join(ROOT, "public/icon-maskable-512.png"), 512, 512, false);
  await render(page, svg("newsora-app-icon-square.svg"), path.join(ROOT, "src/app/apple-icon.png"), 180, 180, false);
  const fav = fs.readFileSync(path.join(ROOT, "src/app/icon.svg"), "utf8");
  for (const s of [16, 32, 48]) await render(page, fav, path.join(__dirname, `favicon-${s}.png`), s, s);

  // Social preview (Open Graph / Twitter): 1200 x 630, Midnight Dispatch, reversed logo and the tagline.
  const og = `<div style="position:relative;width:1200px;height:630px;background:#11151C;display:flex;flex-direction:column;justify-content:center;padding:0 96px;box-sizing:border-box;font-family:Inter">
      <div style="width:620px">${svg("newsora-logo-reversed.svg").replace(/width="[\d.]+" height="[\d.]+"/, 'width="540" style="display:block"')}</div>
      <div style="margin-top:48px;font-size:46px;font-weight:600;color:#F3F4F6;letter-spacing:-0.02em">A smarter way to stay informed.</div>
      <div style="margin-top:16px;font-size:26px;font-weight:600;color:#9CA3AF">Global news, breaking developments and live incident alerts.</div>
      <div style="position:absolute;left:96px;bottom:72px;width:96px;height:6px;background:#E65127"></div>
    </div>`;
  await render(page, og, path.join(ROOT, "src/app/opengraph-image.png"), 1200, 630, false);
  fs.copyFileSync(path.join(ROOT, "src/app/opengraph-image.png"), path.join(ROOT, "src/app/twitter-image.png"));
  await browser.close();
})();
