"""The seals of the oaths, for the grimoire and the screen where he swears: public/assets/ui/book/oath_<id>.webp, 320 x 400.

    python3 tools/ui_seals.py <the six seals, three by two>
"""
import sys
from pathlib import Path

from PIL import Image

OUT = Path(__file__).resolve().parent.parent / 'public/assets/ui/book'
WHO = ['page', 'armure', 'arme', 'remede', 'nuit']
sheet = Image.open(sys.argv[1]).convert('L')
w, h = sheet.width // 3, sheet.height // 2
for i, who in enumerate(WHO):
    cell = sheet.crop(((i % 3) * w, (i // 3) * h, (i % 3 + 1) * w, (i // 3 + 1) * h)).point(lambda v: 0 if v < 10 else v)
    box = cell.point(lambda v: 255 if v > 40 else 0).getbbox()
    mid, half = ((box[0] + box[2]) / 2, (box[1] + box[3]) / 2), max(box[2] - box[0], box[3] - box[1]) / 2 * 1.04
    seal = cell.crop(tuple(round(q) for q in (mid[0] - half, mid[1] - half, mid[0] + half, mid[1] + half))).resize((290, 290), Image.LANCZOS)
    page = Image.new('L', (320, 400))
    page.paste(seal, (15, 55))
    page.convert('RGB').save(OUT / f'oath_{who}.webp', quality=80, method=6)
