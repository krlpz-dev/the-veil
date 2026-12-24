#!/usr/bin/env python3
"""The open grimoire, seen from above: its right-hand page, the thickness of what comes after, the leather under it, and the corner of a page that curls up.

    python3 tools/ui_tome.py FOLDER_WITH_THE_PAINTING        (p1.png, 1152 x 2048, not in the repository)

    public/assets/ui/book/open.webp     the book, the corner laid flat again: src/ui/tome.js cuts it in nine, so that it fits any screen
    public/assets/ui/book/corner.webp   the corner alone, on nothing
"""
import os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'assets', 'ui', 'book')
a = np.asarray(Image.open(os.path.join(sys.argv[1], 'p1.png')).convert('L')).astype(np.float32); H, W = a.shape
yy, xx = np.mgrid[:H, :W]
BOX = (30, 52, 1130, 1938)                          # the book, without the table it lies on
FLAP = [(909, 1443), (856, 1463), (797, 1478), (723, 1484), (704, 1543), (704, 1614), (714, 1674), (726, 1727), (773, 1644), (844, 1537)]
FOLD = [(1000, 1270), (992, 1324), (968, 1378), (937, 1417), (909, 1443), (844, 1537), (773, 1644), (726, 1727), (696, 1774), (676, 1790), (1000, 1790)]       # from there to the edge of the book: the page under it, in the shade
COLD = [(0, 10, 12, 12), (.3, 38, 62, 60), (.62, 112, 140, 127), (1, 226, 217, 192)]                                                            # the ink of the game (src/ui/fine.js)
blur = nd.gaussian_filter
soft = lambda m, s: blur(m.astype(np.float32), s)


def drawn(pts): im = Image.new('L', (W, H)); ImageDraw.Draw(im).polygon(pts, fill=1); return np.asarray(im)


def cold(v):
    v = np.clip(v, 0, 255) / 255; return np.stack([np.interp(v, [s[0] for s in COLD], [s[c] for s in COLD]) for c in (1, 2, 3)], -1)


def paper(v):
    """The tone of old skin, grey, never brown."""
    v = np.clip(v, 0, 255)[..., None] / 255; return v * np.array([214, 206, 186])


# ---- the page without its corner: what is higher on it, turned over, then its foot, taken from the left. The clasp is gone, the board goes on.
b = a.copy(); up = a[np.clip(2 * 1255 - yy, 0, H - 1), xx]; m = soft((xx > 560) & (xx < 1010) & (yy > 1262) & (yy < 1752), 9); b = b * (1 - m) + up * m
side = a[yy, np.clip(2 * 585 - xx, 0, W - 1)]; near = (yy > 1650) & (yy < 1740); side = side * np.clip(blur(b * near, 60) / np.maximum(blur(side * near, 60), 1e-3), .8, 1.25)
m = soft((xx > 600) & (xx < 966) & (yy > 1745) & (yy < 1812), 6); b = b * (1 - m) + side * m
clasp = a[np.clip(yy + 170, 0, H - 1), xx]; m = soft((xx > 1062) & (yy > 940) & (yy < 1112), 5); b = b * (1 - m) + clasp * m

# ---- it is old: the skin has cockled, more towards its edges, and it is stained
rng = np.random.default_rng(11); cloud = lambda sy, sx: (lambda n: n / n.std())(blur(rng.normal(0, 1, (H, W)).astype(np.float32), (sy, sx)))
page = soft(b > 105, 5) * soft((xx > 66) & (xx < 992) & (yy > 98) & (yy < 1800), 3); edge = np.minimum.reduce([(992 - xx) / 420, (yy - 98) / 420, (1800 - yy) / 420]).clip(0, 1); loose = .35 + .65 * (1 - edge) ** 1.5
high = cloud(170, 48) * 17 + cloud(60, 90) * 7 + cloud(16, 20) * .8; gy, gx = np.gradient(high); light = np.clip((-gx * .8 - gy * .6) * loose, -1, 1)
stain = np.clip(cloud(70, 70) - 1.0, 0, 1.6) * .10 + np.clip(cloud(18, 18) - 1.7, 0, 1) * .10; rim = np.exp(-np.clip(np.minimum.reduce([992 - xx, yy - 98, 1800 - yy]), 0, None) / (26 + 16 * cloud(24, 24).clip(-1, 2))) * .34
fold = 1 - .55 * np.exp(-np.clip(xx - 68, 0, None) / 46.)
aged = b * (1 + light * .42) * (1 - stain) * (1 - rim) * fold * 1.04
leaves = soft((xx < 1057) & (yy > 92) & (yy < 1868 + (xx - 60) * .012), 2)                # what comes after, seen from its side, and the page before it: skin too
rest = cold(b * .74) * (1 - leaves[..., None]) + paper(b * 1.12) * leaves[..., None]
out = rest * (1 - page[..., None]) + paper(aged) * page[..., None]
Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).crop(BOX).save(os.path.join(OUT, 'open.webp'), quality=84, method=6)

# ---- the corner: the back of the page, and its shade on the one under it
f = soft(drawn(FLAP), 1.2); under = soft(drawn(FOLD), 1.2); shade = np.clip(1 - blur(a, 2) / np.maximum(blur(b, 6), 1), 0, .85) * under * soft((xx < 975) & (yy < 1775), 14)
alpha = np.clip(f + shade * (1 - f), 0, 1); rgb = paper(a * .86) * (f / np.maximum(alpha, 1e-3))[..., None]
Image.fromarray(np.dstack([rgb, alpha * 255]).clip(0, 255).astype(np.uint8), 'RGBA').crop((676, 1264, 1000, 1794)).save(os.path.join(OUT, 'corner.webp'), quality=86, method=6)
