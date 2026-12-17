"""
Generates the Newsora logo artwork: the N symbol, the NEWSORA wordmark (Manrope Bold, outlined to paths),
the horizontal logo in light and reversed versions, the app icon, and the shared path data for the React
logo components.

    pip install fonttools
    python3 tools/brand/generate.py path/to/Manrope-Bold.ttf

Rasterising to PNG/ICO is done by tools/brand/rasterize.js (Playwright), which reads the SVGs written here.
"""
import json
import sys
from pathlib import Path

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "public" / "brand"

NAVY, BLUE, WHITE = "#101827", "#2563EB", "#FFFFFF"

# ---------------------------------------------------------------- symbol (48 x 48 grid)
# A folded ribbon: the diagonal runs in front from the top-left corner to the bottom-right corner, and both
# stems pass behind it, each cut parallel to the diagonal with an even gap. The mark has 180° symmetry.
DIAGONAL = "M6 6H18L42 42H30Z"
STEMS = "M6 42H16V26L6 11ZM42 6H32V22L42 37Z"


def symbol_svg(stem: str, diagonal: str, size: int = 48, bg: str | None = None, pad: float = 0, rx: float = 0) -> str:
    """The symbol on a square canvas; with bg it becomes an app icon tile."""
    scale = (48 - 2 * pad) / 48
    tile = f'<rect width="48" height="48" rx="{rx}" fill="{bg}"/>' if bg else ""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="0 0 48 48">{tile}'
            f'<g transform="translate({pad} {pad}) scale({scale})">'
            f'<path fill="{stem}" d="{STEMS}"/><path fill="{diagonal}" d="{DIAGONAL}"/></g></svg>\n')


# ---------------------------------------------------------------- wordmark


def wordmark_paths(font_path: str, text: str = "NEWSORA", tracking: float = 0.06):
    """Outlines text with the font; returns (path d, left bearing, inked width, cap height) in font units, y down."""
    font = TTFont(font_path)
    gs = font.getGlyphSet()
    cmap = font.getBestCmap()
    upm = font["head"].unitsPerEm
    cap = font["OS/2"].sCapHeight
    x = 0.0
    d = []
    for i, ch in enumerate(text):
        name = cmap[ord(ch)]
        pen = SVGPathPen(gs)
        # Flip y (font units are y-up) and move the cap line to y = 0.
        gs[name].draw(TransformPen(pen, (1, 0, 0, -1, x, cap)))
        d.append(pen.getCommands())
        x += gs[name].width + (tracking * upm if i < len(text) - 1 else 0)
    # Trim the side bearings so the artwork starts and ends on ink.
    lsb = font["hmtx"][cmap[ord(text[0])]][1]
    last_name = cmap[ord(text[-1])]
    adv = font["hmtx"][last_name][0]
    glyf = font["glyf"][last_name]
    glyf.recalcBounds(font["glyf"])
    rsb = adv - glyf.xMax
    width = x - lsb - rsb
    return " ".join(d), lsb, width, cap


def main(font_path: str):
    OUT.mkdir(parents=True, exist_ok=True)
    d, lsb, wwidth, cap = wordmark_paths(font_path)

    # Horizontal logo: symbol 48 tall, wordmark cap height 20, centred on the symbol, 14 units apart.
    cap_h = 20.0
    s = cap_h / cap
    gap = 14
    word_w = wwidth * s
    total_w = 48 + gap + word_w
    word_y = (48 - cap_h) / 2

    def word_group(fill: str, x0: float, y0: float) -> str:
        return f'<g transform="translate({x0:.3f} {y0:.3f}) scale({s:.6f}) translate({-lsb} 0)"><path fill="{fill}" d="{d}"/></g>'

    def logo_svg(stem: str, word: str) -> str:
        return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {total_w:.2f} 48" width="{total_w * 5:.0f}" height="240">'
                f'<path fill="{stem}" d="{STEMS}"/><path fill="{BLUE}" d="{DIAGONAL}"/>'
                f'{word_group(word, 48 + gap, word_y)}</svg>\n')

    def wordmark_svg(fill: str) -> str:
        return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {word_w:.2f} {cap_h}" width="{word_w * 10:.0f}" height="{cap_h * 10:.0f}">'
                f'{word_group(fill, 0, 0)}</svg>\n')

    files = {
        "newsora-symbol.svg": symbol_svg(NAVY, BLUE, 512),
        "newsora-symbol-reversed.svg": symbol_svg(WHITE, BLUE, 512),
        "newsora-logo.svg": logo_svg(NAVY, NAVY),
        "newsora-logo-reversed.svg": logo_svg(WHITE, WHITE),
        "newsora-wordmark.svg": wordmark_svg(NAVY),
        "newsora-wordmark-reversed.svg": wordmark_svg(WHITE),
        # App icon: the reversed symbol on a navy tile. The maskable version keeps the mark in the safe zone.
        "newsora-app-icon.svg": symbol_svg(WHITE, BLUE, 1024, bg=NAVY, pad=9, rx=10),
        "newsora-app-icon-square.svg": symbol_svg(WHITE, BLUE, 1024, bg=NAVY, pad=9, rx=0),
        "newsora-app-icon-maskable.svg": symbol_svg(WHITE, BLUE, 1024, bg=NAVY, pad=13, rx=0),
    }
    for name, svg in files.items():
        (OUT / name).write_text(svg)
    # Favicon: a tighter crop so the mark stays legible at 16 px.
    (ROOT / "src" / "app" / "icon.svg").write_text(symbol_svg(WHITE, BLUE, 48, bg=NAVY, pad=6, rx=10))

    # Shared path data for the React components (src/components/ui/Logo.tsx).
    ts = ROOT / "src" / "components" / "ui" / "brandPaths.ts"
    ts.write_text(
        "// Generated by tools/brand/generate.py. Do not edit by hand.\n"
        "/** The N symbol on a 48 x 48 grid: two stems behind, one diagonal in front. */\n"
        f"export const SYMBOL_STEMS = {json.dumps(STEMS)};\n"
        f"export const SYMBOL_DIAGONAL = {json.dumps(DIAGONAL)};\n"
        "/** The NEWSORA wordmark (Manrope Bold, tracked +6%), outlined. Draw inside a box WORDMARK_WIDTH x WORDMARK_HEIGHT. */\n"
        f"export const WORDMARK_PATH = {json.dumps(d)};\n"
        f"export const WORDMARK_TRANSFORM = {json.dumps(f'scale({s:.6f}) translate({-lsb} 0)')};\n"
        f"export const WORDMARK_WIDTH = {word_w:.2f};\n"
        f"export const WORDMARK_HEIGHT = {cap_h};\n"
    )
    print("wordmark width", round(word_w, 2), "logo width", round(total_w, 2))


if __name__ == "__main__":
    main(sys.argv[1])
