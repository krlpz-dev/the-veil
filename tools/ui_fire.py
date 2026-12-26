"""The small prints of the one who has gone on studying the fire (src/data/survivors.js: maitre): three leaves of good paper with a sign in ink on each, and his neighbour's mask, blackened.

    python3 tools/ui_fire.py [public/assets/ui]

Nothing is painted here. A leaf is that of a black page (ui_magic.py) the other way round: pale, whole, and written in dark ink. The mask is the silver one (plate_masque.webp), as if it had been left in soot: its middle tones go, its edges stay.
Their cells come after the others in things.webp (tone on top, silhouette under it). Run again, it replaces its own. ui_magic.py keeps them.
"""
import json, os, sys
import cv2
import numpy as np
from PIL import Image
from ui_magic import CELL, S, curve, field

OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '../public/assets/ui')
tongue = lambda x, y, h, lean=0: [[[x - .02, y], [x - .30 * h, y + .26 * h], [x - .17 * h, y + .58 * h], [x + lean, y + h]], [[x + .02, y], [x + .30 * h, y + .24 * h], [x + .20 * h, y + .50 * h], [x + lean, y + h]]]
SIGNS = {
    'cautere': [[[-.62, -.44], [-.2, -.52], [.22, -.45], [.62, -.54]], *[[[u, -.26], [u + .03, -.74]] for u in (-.42, -.14, .14, .42)], *tongue(0, -.12, .98, .05)],                                       # a wound that is sewn, and what is held over it
    'brandon': [[[0, -.9], [.02, -.5], [-.01, -.2]], [[-.3, -.82], [0, -.9], [.3, -.82]], *tongue(0, -.2, 1.06, -.05), [[0, .02], [-.05, .22], [.02, .44]]],                                             # a stick, and the end of it
    'brasier': [[[-.8, -.62], [-.3, -.68], [.3, -.6], [.8, -.68]], *tongue(-.5, -.5, .72, -.04), *tongue(.02, -.5, 1.24, .05), *tongue(.52, -.5, .8, .02)],                                              # they stand in a row, on the ground
}


def written(id, r=.36, wide=.036):
    g = np.zeros((S, S), np.uint8)
    for s in SIGNS[id]:
        p = curve(s); n = len(p)
        for i in range(n - 1):
            a, b = ([int(round((S * .5 + v[0] * S * r) * 8)), int(round((S * .5 - v[1] * S * r) * 8))] for v in (p[i], p[i + 1])); cv2.line(g, a, b, 255, max(3, int(S * wide * (1.15 - .75 * i / n))), cv2.LINE_AA, 3)
    return g.astype(np.float32) / 255


def leaf(id, seed):
    y, x = np.mgrid[0:S, 0:S].astype(np.float32) / S * 2 - 1; a = np.radians((-5, 4, -3)[seed % 3]); u = x * np.cos(a) + y * np.sin(a); v = -x * np.sin(a) + y * np.cos(a)
    d = np.minimum.reduce([u + .66, .66 - u, v + .86, .86 - v]) + field(S, 60, seed) * .012 + field(S, 9, seed + 3) * .02; m = np.clip(d * S * .5 + .5, 0, 1)
    t = 176 + 26 * field(S, 5, seed + 5) + 10 * field(S, 110, seed + 6) - 70 * np.exp(-np.clip(d, 0, 9) / .07) + 16 * np.clip(-(x + y), -1, 1)                                                                      # brown at the edges, where it has been too close
    g = written(id); return np.clip(t * (1 - g) + 16 * g, 0, 255), m


def mask():
    a = np.array(Image.open(f'{OUT}/plate_masque.webp').convert('L')).astype(np.float32); sil = cv2.morphologyEx((a > 14).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((25, 25), np.uint8)); m = cv2.GaussianBlur(sil.astype(np.float32), (0, 0), .7)
    soft = cv2.GaussianBlur(a, (0, 0), 2.2); k = np.clip(soft / 235, 0, 1); far = cv2.distanceTransform(sil, cv2.DIST_L2, 5); edge = np.exp(-((far - 3) / 2.6) ** 2)
    t = 18 + 66 * k ** 1.6 + 62 * np.clip((k - .80) / .20, 0, 1) ** 2 + .30 * (a - soft) + 105 * edge * np.clip(.35 + k, 0, 1); return np.where(a < 10, 0, np.clip(t, 0, 255)) * m, m


def main():
    meta = json.load(open(f'{OUT}/things.json')); old = np.array(Image.open(f'{OUT}/things.webp').convert('L')); cols, half = meta['cols'], old.shape[0] // 2; new = [*SIGNS, 'masque_noir']; ids = meta['things'] + [i for i in new if i not in meta['things']]
    high = -(-len(ids) // cols) * CELL; T, M = (np.vstack([v, np.zeros((high - half, v.shape[1]), np.uint8)]) for v in (old[:half], old[half:])); small = lambda v: cv2.resize(v.astype(np.float32), (CELL, CELL), interpolation=cv2.INTER_AREA)
    for k, id in enumerate(new):
        if id in SIGNS:
            t, m = leaf(id, 7 + k); o = Image.new('L', (288, 720)); o.paste(Image.fromarray(np.uint8(cv2.resize(t * m, (272, 272), interpolation=cv2.INTER_AREA))), (8, 44)); o.convert('RGB').save(f'{OUT}/large/{id}.webp', quality=84, method=6)
        else:
            t, m = mask(); Image.fromarray(np.uint8(t)).convert('RGB').save(f'{OUT}/plate_{id}.webp', quality=88, method=6)
            y, x = np.nonzero(m > .5); c, r = [(y.min() + y.max()) // 2, (x.min() + x.max()) // 2], int(max(np.ptp(y), np.ptp(x)) * .535); t, m = (np.pad(v, r)[c[0]:c[0] + 2 * r, c[1]:c[1] + 2 * r] for v in (t, m)); t = np.clip(t * 1.25, 0, 255)
        i = ids.index(id); at = np.s_[i // cols * CELL:(i // cols + 1) * CELL, i % cols * CELL:(i % cols + 1) * CELL]; a = small(m); T[at] = np.clip(small(t * m) / np.maximum(a, .02), 0, 255) * (a > .02); M[at] = np.clip(a, 0, 1) * 255
    Image.fromarray(np.vstack([T, M])).convert('RGB').save(f'{OUT}/things.webp', quality=80, method=6); meta['things'] = ids; json.dump(meta, open(f'{OUT}/things.json', 'w'), separators=(',', ':')); print(len(ids), 'things', os.path.getsize(f'{OUT}/things.webp'))


if __name__ == '__main__': main()
