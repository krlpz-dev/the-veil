#!/usr/bin/env python3
"""Cuts the small engravings of all that can be carried.

    python3 tools/ui_things.py FOLDER_WITH_THE_ORIGINALS

    public/assets/ui/things.webp  small things, in rows, tone on top, silhouette right under it
    public/assets/ui/arms.webp    the weapons, point down, the same way
    public/assets/ui/things.json  where everything is, in dots

The dithering is done by the game (src/ui/press.js), the files keep plain tones. The prints of black magic are added at the end by tools/ui_magic.py.
The originals are not in the repository.
"""
import json, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd
import ui_magic

OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'assets', 'ui')
SHEETS = [('things_a.png', 4, ['casque', 'cendre', 'meche', 'dent', 'cloche', 'os_noir', 'bague', 'alliance', 'corde', 'aiguille', 'fiole', 'clou', 'main', 'page', 'de', 'cle']),
          ('things_b.png', 4, ['bandage', 'herbs', 'flask', 'salve', 'coins', 'purse', 'flint', 'kindling', 'log', 'horse', 'spectacles', 'letter', 'whistle', 'tally', 'glove', 'doll']),
          ('wear_a.png', 3, ['shirt', 'jerkin', 'coat', 'rags', 'hose', 'boots', 'mantle', 'cloak', 'hood']),
          ('wear_b.png', 1, ['sheet']),
          ('fire_a.png', 1, ['campfire'])]
CELL, COLS = 112, 7
# white point, gamma: what is black by nature has to be lit more
LIGHT = {'casque': (.62, .74), 'cendre': (.34, .62), 'meche': (.8, .9), 'dent': (.92, 1.05), 'cloche': (.6, .74), 'os_noir': (.42, .66), 'bague': (.44, .68), 'alliance': (.56, .72), 'corde': (.66, .8),
         'aiguille': (.78, .85), 'fiole': (.58, .74), 'clou': (.44, .68), 'main': (.6, .76), 'page': (.3, .72), 'de': (.62, .78), 'cle': (.5, .7), 'sheet': (.95, 1.15)}
HOLLOW = {'bague', 'alliance', 'corde', 'aiguille', 'cle', 'spectacles', 'flint'}   # one sees through them
# The sheets of weapons, 975 high. For each: its columns, how tall it is beside the others (of 975), white point, gamma, and what is under it on the sheet and not his.
# The second one was painted over tools/ui_arms.py, which draws the models of the game: what one sees here is what he holds.
SMALL = .565
ARMS = [('arms_a.png', {'epee': (22, 240, 838, .62, .76), 'dague': (290, 492, 372, .6, .76), 'lance': (615, 685, 880, .6, .74), 'hache': (792, 1022, 800, .56, .72), 'or': (1070, 1270, 838, .5, .68)}),
        ('arms_b.png', {'fourche': (32, 150, 880, .62, .74), 'serpe': (146, 428, 404, .62, .76), 'gourdin': (472, 640, 620, .58, .74), 'troncon': (674, 870, 476, .6, .76), 'beche': (905, 1015, 800, .6, .74),
                        'epee_rouillee': (1034, 1238, 780, .6, .76), 'hachette': (1250, 1424, 480, .58, .74, 640), 'faux': (1390, 1686, 830, .6, .74)})]


def grey(p):
    return np.asarray(Image.open(p).convert('L')).astype(np.float32) / 255


def shrink(v, w, h):
    return np.asarray(Image.fromarray((np.clip(v, 0, 1) * 255).astype(np.uint8)).resize((w, h), Image.LANCZOS)).astype(np.float32) / 255


def blur(v, r):
    return nd.gaussian_filter(v, r)


def sharpen(v, r, k):
    return np.clip(v + (v - blur(v, r)) * k, 0, 1)


def levels(v, lo, hi, gamma):
    return np.clip((v - lo) / (hi - lo), 0, 1) ** gamma


def save(v, name, quality):
    p = os.path.join(OUT, name); im = Image.fromarray((np.clip(v, 0, 1) * 255 + .5).astype(np.uint8)).convert('RGB'); im.save(p, 'WEBP', quality=quality, method=6); print(f'{name:14s} {im.width}x{im.height} {os.path.getsize(p):7d} bytes')


def silhouette(t, hollow, thresh=.045):
    m = nd.binary_closing(np.pad(t > thresh, 24), iterations=9)[24:-24, 24:-24]; lab, n = nd.label(m)
    if n > 1:
        s = nd.sum(m, lab, range(1, n + 1)); m = np.isin(lab, 1 + np.nonzero(s > max(60, s.max() * .004))[0])
    if not hollow: m = nd.binary_fill_holes(m)
    return m.astype(np.float32)


def things(src):
    ids = [i for _, _, l in SHEETS for i in l]; rows = -(-len(ids) // COLS); T = np.zeros((CELL * rows, CELL * COLS), np.float32); M = np.zeros_like(T)
    for name, n, l in SHEETS:
        sheet = grey(os.path.join(src, name)); s0 = sheet.shape[0] // n
        for i, id in enumerate(l):
            r, q = divmod(i, n); t = sheet[r * s0:(r + 1) * s0, q * s0:(q + 1) * s0]; m = silhouette(blur(t, 1.2), id in HOLLOW, .03 if id in ('page', 'cendre') else .045); hi, g = LIGHT.get(id) or (float(np.clip(np.percentile(blur(t, 1.5)[m > .5], 95), .42, .9)), .8)
            ys, xs = np.nonzero(m > .5); s = max(xs.max() - xs.min(), ys.max() - ys.min()) / 2 * 1.04 + 4; cx, cy = (xs.max() + xs.min()) / 2, (ys.max() + ys.min()) / 2; e = int(s) + 1
            pad = lambda v: np.pad(v, e)[int(cy):int(cy) + 2 * e, int(cx):int(cx) + 2 * e]; r, q = divmod(ids.index(id), COLS); o = np.s_[r * CELL:(r + 1) * CELL, q * CELL:(q + 1) * CELL]
            T[o] = sharpen(levels(shrink(pad(t), CELL, CELL), .03, hi, g), 1.0, .7); M[o] = shrink(pad(m), CELL, CELL)
    save(np.vstack([T, M]), 'things.webp', 78); return ids


def weapons(src):
    col, arms, X = [], {}, 0; tall = round(max(q[2] for _, l in ARMS for q in l.values()) * SMALL) + 4
    for name, l in ARMS:
        sheet = grey(os.path.join(src, name)); z = sheet.shape[0] / 975
        for id, (l, r, high, hi, g, *under) in l.items():
            own = np.s_[int(40 * z):int((under[0] if under else 940) * z), int(l * z):int(r * z)]; t = sheet[own].copy(); sheet[own] = 0; m = silhouette(blur(t, 1.2), False); ys = np.nonzero(m.max(1) > .5)[0]; top, end = ys[0], ys[-1] + 1; h = round(high * SMALL); w = round((r - l) * z * h / (end - top))
            T = np.zeros((tall, w + 4), np.float32); M = np.zeros_like(T); T[2:h + 2, 2:w + 2] = sharpen(levels(shrink(t[top:end], w, h), .035, hi, g), 1.0, .6); M[2:h + 2, 2:w + 2] = shrink(m[top:end], w, h)
            col.append(np.vstack([T, M])); arms[id] = {'x': X, 'w': w + 4, 'h': h + 4}; X += w + 4
    save(np.hstack(col), 'arms.webp', 80); return arms, tall


def main(src):
    ids = things(src); arms, tall = weapons(src); p = os.path.join(OUT, 'things.json')
    json.dump({'cell': CELL, 'cols': COLS, 'things': ids, 'arms': arms, 'tall': tall}, open(p, 'w'), separators=(',', ':')); ui_magic.main(); print('things.json', os.path.getsize(p), 'bytes')


if __name__ == '__main__':
    main(sys.argv[1])
