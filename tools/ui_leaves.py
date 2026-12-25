"""What Malthaus has drawn on his leaves, for the grimoire and the moment one of them is found: public/assets/ui/book/leaf_<n>.webp, 440 x 400, black ink on white.

    python3 tools/ui_leaves.py <three sheets of four drawings, two by two>
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parent.parent / 'public/assets/ui/book'
W, H = 440, 400
for s, name in enumerate(sys.argv[1:4]):
    sheet = Image.open(name).convert('L')
    w, h = sheet.width // 2, sheet.height // 2
    for i in range(4):
        cell = sheet.crop(((i % 2) * w, (i // 2) * h, (i % 2 + 1) * w, (i // 2 + 1) * h))
        a = np.asarray(cell)
        paper = float(np.percentile(a, 70))                                    # the paper goes, and only the ink is left
        a = np.clip((a - 18) / (paper - 14 - 18), 0, 1)
        ink = np.argwhere(a < 0.6)
        (y0, x0), (y1, x1) = np.percentile(ink, 0.1, axis=0), np.percentile(ink, 99.9, axis=0)
        cell = Image.fromarray((a * 255).astype(np.uint8)).crop((int(x0) - 12, int(y0) - 12, int(x1) + 12, int(y1) + 12))
        k = min(W / cell.width, H / cell.height)
        cell = cell.resize((round(cell.width * k), round(cell.height * k)), Image.LANCZOS)
        page = Image.new('L', (W, H), 255)
        page.paste(cell, ((W - cell.width) // 2, H - cell.height))
        page.convert('RGB').save(OUT / f'leaf_{s * 4 + i + 1}.webp', quality=72, method=6)
