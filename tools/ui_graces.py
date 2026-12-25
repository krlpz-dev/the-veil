"""What the White Lady can be asked for, for her screen and the grimoire: public/assets/ui/book/grace_<id>.webp, 320 x 400, the drawing in the 320 x 320 in the middle.

    python3 tools/ui_graces.py <three sheets of four engravings on black, two by two>
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parent.parent / 'public/assets/ui/book'
WHO = [['main', 'noir', 'plaie', 'pas'], ['corps', 'morts', 'voile', 'froid'], ['sort', 'oubli', 'temps', 'relever']]
S = 320
FADE = 46          # what goes out of the picture goes into the night, over so many dots
edge = np.clip(np.minimum(np.arange(S), np.arange(S)[::-1]) / FADE, 0, 1)
round_ = np.minimum.outer(edge, edge) ** 0.8
for name, who in zip(sys.argv[1:4], WHO):
    sheet = Image.open(name).convert('L')
    a = np.asarray(sheet).astype(np.float32)
    # The darkest line between two drawings is where one cuts.
    cut = lambda v: int(len(v) * 0.42) + int(np.argmin(v[int(len(v) * 0.42):int(len(v) * 0.58)]))
    y = cut(np.convolve(a.mean(1), np.ones(9) / 9, 'same'))
    for i, one in enumerate(who):
        row = a[:y] if i < 2 else a[y:]
        x = cut(np.convolve(row.mean(0), np.ones(9) / 9, 'same'))
        cell = row[:, :x] if i % 2 == 0 else row[:, x:]
        on = cell > 46
        r, c = np.where(on.mean(1) > 0.012)[0], np.where(on.mean(0) > 0.012)[0]
        half = max(r[-1] - r[0], c[-1] - c[0]) / 2 * 1.05
        my, mx = (r[0] + r[-1]) / 2, (c[0] + c[-1]) / 2
        cell = Image.fromarray(np.clip((cell - 14) * 1.12, 0, 255).astype(np.uint8))
        cell = cell.crop(tuple(round(q) for q in (mx - half, my - half, mx + half, my + half))).resize((S, S), Image.LANCZOS)
        cell = Image.fromarray((np.asarray(cell) * round_).astype(np.uint8))
        page = Image.new('L', (S, 400))
        page.paste(cell, (0, 40))
        page.convert('RGB').save(OUT / f'grace_{one}.webp', quality=80, method=6)
