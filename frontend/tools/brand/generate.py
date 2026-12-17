"""
Generates the Newsora logo artwork: the orbital globe emblem (with its coral signal marker), the
"Newsora." wordmark (Inter SemiBold, outlined to paths, coral full stop), the horizontal logo in light
and reversed versions, the app icon, the favicon, and the shared shape data for the React logo components.

    pip install fonttools
    python3 tools/brand/generate.py path/to/Inter-SemiBold.ttf

Rasterising to PNG/ICO is done by tools/brand/rasterize.js (Playwright), which reads the SVGs written here.
"""
import json
import math
import sys
from pathlib import Path

from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "public" / "brand"

CHARCOAL, CORAL, OFFWHITE, MIDNIGHT = "#1E242B", "#E65127", "#F3F4F6", "#11151C"

# ---------------------------------------------------------------- emblem (48 x 48 grid, centre 24, 24)
# A line-drawn globe (meridians, parallels) inside crossing orbits, with a coral signal marker on the
# upper-right of the globe. Lines are cut away around the marker so it reads at any size.
# Three drawings of the same idea, each tuned for a size range:
#   detail  - 64 px and up: four orbits, two meridian ellipses, curved parallels, hairline strokes
#   compact - 24 to 64 px (header, app icon): two orbits, one meridian, heavier strokes
#   mini    - 16 to 32 px (favicon): globe, one meridian, equator, one orbit, solid marker


def _parallel(y: float, r: float, sag: float) -> str:
    half = math.sqrt(r * r - (y - 24) ** 2)
    return f"M{24 - half:.2f} {y:.2f}Q24 {y + sag:.2f} {24 + half:.2f} {y:.2f}"


def _orbit(rot: float, rx: float, ry: float) -> dict:
    return {"t": "ellipse", "cx": 24, "cy": 24, "rx": rx, "ry": ry, "transform": f"rotate({rot} 24 24)"}


EMBLEMS = {
    "detail": {
        "stroke": 1.1,
        "lines": [
            *[_orbit(a, 22.6, 9.4) for a in (0, 45, 90, 135)],
            {"t": "circle", "cx": 24, "cy": 24, "r": 17},
            {"t": "ellipse", "cx": 24, "cy": 24, "rx": 6.2, "ry": 17},
            {"t": "ellipse", "cx": 24, "cy": 24, "rx": 12, "ry": 17},
            {"t": "path", "d": "M24 7V41M7 24H41"},
            {"t": "path", "d": _parallel(14.6, 17, 2.8)},
            {"t": "path", "d": _parallel(33.4, 17, 2.8)},
        ],
        "marker": {"cx": 30.0, "cy": 15.9, "ring": 2.5, "dot": 1.15, "hole": 4.0, "ringStroke": 1.15},
    },
    "compact": {
        "stroke": 2.3,
        "lines": [
            _orbit(45, 22.4, 8.4), _orbit(-45, 22.4, 8.4),
            {"t": "circle", "cx": 24, "cy": 24, "r": 16.4},
            {"t": "ellipse", "cx": 24, "cy": 24, "rx": 7.4, "ry": 16.4},
            {"t": "path", "d": "M7.6 24H40.4"},
        ],
        "marker": {"cx": 31.2, "cy": 15.4, "ring": 3.2, "dot": 1.5, "hole": 5.8, "ringStroke": 2.0},
    },
    "mini": {
        "stroke": 3.6,
        "lines": [
            _orbit(-30, 22.4, 7.8),
            {"t": "circle", "cx": 24, "cy": 24, "r": 16.2},
            {"t": "ellipse", "cx": 24, "cy": 24, "rx": 7.2, "ry": 16.2},
        ],
        "marker": {"cx": 31.6, "cy": 14.6, "ring": 0, "dot": 4.6, "hole": 7.8, "ringStroke": 0},
    },
}


def _shape(s: dict) -> str:
    attrs = " ".join(f'{k}="{v}"' for k, v in s.items() if k != "t")
    return f"<{s['t']} {attrs}/>"


def emblem_svg(variant: str, line: str, signal: str, uid: str) -> str:
    """The emblem's elements (no outer <svg>), on the 48 grid."""
    e = EMBLEMS[variant]
    m = e["marker"]
    shapes = "".join(_shape(s) for s in e["lines"])
    ring = (f'<circle cx="{m["cx"]}" cy="{m["cy"]}" r="{m["ring"]}" fill="none" stroke="{signal}" stroke-width="{m["ringStroke"]}"/>'
            if m["ring"] else "")
    return (f'<mask id="{uid}" maskUnits="userSpaceOnUse" x="0" y="0" width="48" height="48">'
            f'<rect width="48" height="48" fill="#fff"/><circle cx="{m["cx"]}" cy="{m["cy"]}" r="{m["hole"]}" fill="#000"/></mask>'
            f'<g fill="none" stroke="{line}" stroke-width="{e["stroke"]}" stroke-linecap="round" mask="url(#{uid})">{shapes}</g>'
            f'{ring}<circle cx="{m["cx"]}" cy="{m["cy"]}" r="{m["dot"]}" fill="{signal}"/>')


def symbol_file(variant: str, line: str, signal: str, size: int, bg: str | None = None, pad: float = 0, rx: float = 0) -> str:
    scale = (48 - 2 * pad) / 48
    tile = f'<rect width="48" height="48" rx="{rx}" fill="{bg}"/>' if bg else ""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="0 0 48 48">{tile}'
            f'<g transform="translate({pad} {pad}) scale({scale})">{emblem_svg(variant, line, signal, "nsm")}</g></svg>\n')


# ---------------------------------------------------------------- wordmark


def outline(font: TTFont, text: str, tracking: float):
    """Outlines text; returns (path d, advance) in font units with y down and the baseline at y = 0."""
    gs, cmap, upm = font.getGlyphSet(), font.getBestCmap(), font["head"].unitsPerEm
    x, d = 0.0, []
    for i, ch in enumerate(text):
        name = cmap[ord(ch)]
        pen = SVGPathPen(gs)
        gs[name].draw(TransformPen(pen, (1, 0, 0, -1, x, 0)))
        d.append(pen.getCommands())
        x += gs[name].width + (tracking * upm if i < len(text) - 1 else 0)
    return " ".join(d), x


def ink_bounds(font: TTFont, text: str, tracking: float):
    gs, cmap, upm = font.getGlyphSet(), font.getBestCmap(), font["head"].unitsPerEm
    x, xs = 0.0, []
    for i, ch in enumerate(text):
        bp = BoundsPen(gs)
        gs[cmap[ord(ch)]].draw(TransformPen(bp, (1, 0, 0, 1, x, 0)))
        if bp.bounds:
            xs += [bp.bounds[0], bp.bounds[2]]
        x += gs[cmap[ord(ch)]].width + (tracking * upm if i < len(text) - 1 else 0)
    return min(xs), max(xs)


def main(font_path: str):
    OUT.mkdir(parents=True, exist_ok=True)
    font = TTFont(font_path)
    cap = font["OS/2"].sCapHeight
    tracking = -0.012
    word_d, word_adv = outline(font, "Newsora", tracking)
    dot_d, _ = outline(font, ".", 0)
    x0, _ = ink_bounds(font, "Newsora", tracking)
    _, dot_x1 = ink_bounds(font, "Newsora.", tracking)
    dot_shift = word_adv + tracking * font["head"].unitsPerEm
    # Wordmark box in font units: from the first ink to the end of the full stop, cap line to baseline.
    w_units = dot_x1 - x0
    descent_pad = 0  # "Newsora." has no descenders

    # Horizontal logo: emblem 48 tall; wordmark cap height 17, centred on the emblem; 11 units apart.
    cap_h = 17.0
    s = cap_h / cap
    gap = 11
    word_w = w_units * s
    total_w = 48 + gap + word_w
    word_top = (48 - cap_h) / 2

    def word_group(ink: str, signal: str) -> str:
        t = f"translate({48 + gap:.3f} {word_top + cap_h:.3f}) scale({s:.6f}) translate({-x0:.1f} 0)"
        return (f'<g transform="{t}"><path fill="{ink}" d="{word_d}"/>'
                f'<path fill="{signal}" transform="translate({dot_shift:.1f} 0)" d="{dot_d}"/></g>')

    def logo(line: str, signal: str) -> str:
        return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{total_w * 4:.0f}" height="192" viewBox="0 0 {total_w:.3f} 48">'
                f'{emblem_svg("detail", line, signal, "nlg")}{word_group(line, signal)}</svg>\n')

    def wordmark(ink: str, signal: str) -> str:
        t = f"scale({s:.6f}) translate({-x0:.1f} {cap})"
        return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{word_w * 4:.0f}" height="{cap_h * 4:.0f}" viewBox="0 0 {word_w:.3f} {cap_h}">'
                f'<g transform="{t}"><path fill="{ink}" d="{word_d}"/><path fill="{signal}" transform="translate({dot_shift:.1f} 0)" d="{dot_d}"/></g></svg>\n')

    files = {
        "newsora-logo.svg": logo(CHARCOAL, CORAL),
        "newsora-logo-reversed.svg": logo(OFFWHITE, CORAL),
        "newsora-wordmark.svg": wordmark(CHARCOAL, CORAL),
        "newsora-wordmark-reversed.svg": wordmark(OFFWHITE, CORAL),
        "newsora-symbol.svg": symbol_file("detail", CHARCOAL, CORAL, 512),
        "newsora-symbol-reversed.svg": symbol_file("detail", OFFWHITE, CORAL, 512),
        "newsora-symbol-compact.svg": symbol_file("compact", CHARCOAL, CORAL, 512),
        "newsora-symbol-compact-reversed.svg": symbol_file("compact", OFFWHITE, CORAL, 512),
        # App icons: the compact emblem on a Midnight tile.
        "newsora-app-icon.svg": symbol_file("compact", OFFWHITE, CORAL, 1024, bg=MIDNIGHT, pad=7, rx=10.5),
        "newsora-app-icon-square.svg": symbol_file("compact", OFFWHITE, CORAL, 1024, bg=MIDNIGHT, pad=7),
        "newsora-app-icon-maskable.svg": symbol_file("compact", OFFWHITE, CORAL, 1024, bg=MIDNIGHT, pad=12),
    }
    for name, svg in files.items():
        (OUT / name).write_text(svg)
    (ROOT / "public" / "icon.svg").write_text(files["newsora-app-icon.svg"])
    # Favicon: the mini emblem on a Midnight tile, which reads on light and dark browser chrome alike.
    (ROOT / "src" / "app" / "icon.svg").write_text(symbol_file("mini", OFFWHITE, CORAL, 32, bg=MIDNIGHT, pad=3, rx=10))

    ts = (
        "// Generated by tools/brand/generate.py. Do not edit by hand.\n"
        "/* eslint-disable */\n"
        "export type EmblemShape = { t: \"circle\" | \"ellipse\" | \"path\"; [attr: string]: string | number };\n"
        "export interface Emblem { stroke: number; lines: EmblemShape[]; marker: { cx: number; cy: number; ring: number; dot: number; hole: number; ringStroke: number } }\n"
        f"export const EMBLEMS: Record<\"detail\" | \"compact\" | \"mini\", Emblem> = {json.dumps(EMBLEMS)};\n"
        f"export const WORDMARK_PATH = {json.dumps(word_d)};\n"
        f"export const WORDMARK_DOT_PATH = {json.dumps(dot_d)};\n"
        f"export const WORDMARK_DOT_SHIFT = {dot_shift:.1f};\n"
        f"export const WORDMARK_TRANSFORM = \"scale({s:.6f}) translate({-x0:.1f} {cap})\";\n"
        f"export const WORDMARK_WIDTH = {word_w:.3f};\n"
        f"export const WORDMARK_HEIGHT = {cap_h};\n"
    )
    (ROOT / "src" / "components" / "ui" / "brandPaths.ts").write_text(ts)
    print(f"logo {total_w:.2f} x 48, wordmark {word_w:.2f} x {cap_h}")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
