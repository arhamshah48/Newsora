"""Packs the 16/32/48 px favicon PNGs written by rasterize.js into src/app/favicon.ico (needs Pillow)."""
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sizes = [16, 32, 48]
images = [Image.open(HERE / f"favicon-{s}.png").convert("RGBA") for s in sizes]
images[-1].save(ROOT / "src" / "app" / "favicon.ico", format="ICO", sizes=[(s, s) for s in sizes], append_images=images[:-1])
for s in sizes:
    (HERE / f"favicon-{s}.png").unlink()
print("wrote src/app/favicon.ico")
