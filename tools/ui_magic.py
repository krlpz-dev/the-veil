"""The small prints of black magic: a torn leaf for each spell, a bone for each spell that somebody else had in him.

    python3 tools/ui_magic.py [public/assets/ui]

Nothing is painted here: the signs are the strokes of src/data/glyphs.json, the leaves are cut by calculation and the bones are modelled in tools/ui_bones.py (tools/ui_things.py calls this one).
Adds its cells after those of things.webp (tone on top, silhouette under it) and their names to things.json. Run again, it replaces its own.
"""
import json, os, sys
import cv2
import numpy as np
from PIL import Image
from ui_bones import bone

HERE = os.path.dirname(os.path.abspath(__file__)); OUT = sys.argv[1] if len(sys.argv) > 1 and __name__ == '__main__' else os.path.join(HERE, '../public/assets/ui'); GLYPHS = json.load(open(os.path.join(HERE, '../src/data/glyphs.json')))
CELL, S = 112, 448                                      # a cell, and what it is worked at


def curve(p, n=14):
    """The points of a stroke, joined without corners."""
    p = np.array(p, float)
    if len(p) < 3: return np.linspace(p[0], p[-1], n)
    q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); out = []
    for i in range(1, len(q) - 2):
        a, b, c, d = q[i - 1:i + 3]; t = np.linspace(0, 1, n, endpoint=i == len(q) - 3)[:, None]
        out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
    return np.vstack(out)


def sign(id, size, cx, cy, r, wide):
    """The sign, as a hand draws it: heavy where it begins, dry where it ends."""
    m = np.zeros((size, size), np.uint8); rng = np.random.default_rng(len(id) * 7 + ord(id[0]))
    for s in GLYPHS[id]:
        p = curve(s); n = len(p); p = p + np.stack([np.interp(np.arange(n), np.linspace(0, n, 6), rng.normal(0, .012, 6)) for _ in 'xy'], 1)
        for i in range(n - 1):
            u = i / max(n - 1, 1); a, b = p[i], p[i + 1]; w = wide * (.52 + .74 * abs(np.sin(np.arctan2(b[1] - a[1], b[0] - a[0]) + .6))) * (1.2 - .5 * u) * (.9 + .2 * rng.random())
            cv2.line(m, (int((cx + a[0] * r) * 16), int((cy + a[1] * r) * 16)), (int((cx + b[0] * r) * 16), int((cy + b[1] * r) * 16)), 255, max(1, int(round(w))), cv2.LINE_AA, 4)
    return m.astype(np.float32) / 255


def field(size, cells, seed):
    """Soft noise, -1..1."""
    r = np.random.default_rng(seed).normal(0, 1, (cells + 3, cells + 3)).astype(np.float32); return cv2.resize(r, (size, size), interpolation=cv2.INTER_CUBIC) * .5


def leaf(id, seed):
    """A page nobody should have kept: black, torn on three sides, dog-eared. The sign is what is left of the paper."""
    y, x = np.mgrid[0:S, 0:S].astype(np.float32) / S * 2 - 1; rng = np.random.default_rng(seed); a = np.radians(rng.uniform(-9, 9)); u = x * np.cos(a) + y * np.sin(a); v = -x * np.sin(a) + y * np.cos(a)
    tear = lambda k, s: field(S, 7, s) * .05 + field(S, 26, s + 1) * .022 + field(S, 90, s + 2) * .010
    d = np.minimum.reduce([u + .66 + tear(0, seed), .64 - u + tear(1, seed + 5) * 1.4, v + .88 + tear(2, seed + 9) * .5, .86 - v + tear(3, seed + 13) * 1.6]); d = np.minimum(d, (1.30 - u + v) / 1.41 + field(S, 9, seed + 20) * .02)
    m = np.clip(d * S * .5 + .5, 0, 1); relief = field(S, 5, seed + 30) * .5 + field(S, 13, seed + 31) * .20; gx = cv2.Sobel(relief, cv2.CV_32F, 1, 0, ksize=5) * .16; gy = cv2.Sobel(relief, cv2.CV_32F, 0, 1, ksize=5) * .16
    t = 40 + 34 * np.clip(-(gx + gy) * 2.2, -1, 1.6) + 9 * field(S, 120, seed + 40); t += 30 * np.clip(-(x + y) * .5, -1, 1)
    rim = np.clip(1 - d / .045, 0, 1); t = t * (1 - rim) + (150 + 60 * field(S, 60, seed + 50)) * rim                       # where it was torn the paper is still pale
    g = sign(id, S, S * .5, S * .5, S * .335, S * .040); halo = cv2.GaussianBlur(g, (0, 0), S * .012); t = t * (1 - .75 * np.clip(halo * 1.6, 0, 1)); t = t * (1 - g) + 246 * g
    return np.clip(t, 0, 255), m


# As small as this, black on black would not be seen: more of the light, and a wider edge.
def lifted(t, m): e = np.clip(m - cv2.erode(m, np.ones((7, 7), np.uint8)), 0, 1); return np.maximum(255 * np.clip(t / 255 * 1.25, 0, 1) ** .60, 150 * e), m
def small(v): return cv2.resize(v.astype(np.float32), (CELL, CELL), interpolation=cv2.INTER_AREA)


def main():
    meta = json.load(open(f'{OUT}/things.json')); old = np.array(Image.open(f'{OUT}/things.webp').convert('L')); cols = meta['cols']; rows = old.shape[0] // CELL // 2
    kept = [i for i in meta['things'] if i not in GLYPHS and not i.startswith('bone_')]; ids = kept + [k for g in GLYPHS for k in (g, 'bone_' + g)]; R = -(-len(ids) // cols); T = np.zeros((R * CELL, cols * CELL), np.uint8); M = np.zeros_like(T)
    cell = lambda i: np.s_[i // cols * CELL:(i // cols + 1) * CELL, i % cols * CELL:(i % cols + 1) * CELL]
    for i, id in enumerate(kept): j = meta['things'].index(id); T[cell(i)] = old[cell(j)]; M[cell(i)] = old[rows * CELL:][cell(j)]
    for k, g in enumerate(GLYPHS):
        for id, (t, m) in ((g, leaf(g, 100 + k * 37)), ('bone_' + g, lifted(*bone(g, 300 + k * 11)))): i = ids.index(id); a = small(m); T[cell(i)] = np.clip(small(t * m) / np.maximum(a, .02), 0, 255) * (a > .02); M[cell(i)] = a * 255
        a, b = leaf(g, 100 + k * 37); o = Image.new('L', (288, 720)); o.paste(Image.fromarray(np.uint8(np.clip(cv2.resize((a * b).astype(np.float32), (272, 272), interpolation=cv2.INTER_AREA), 0, 255))), (8, 44)); p = f'{OUT}/large/{g}.webp'      # the page itself, large
        if not os.path.exists(p): o.convert('RGB').save(p, quality=84, method=6)
    Image.fromarray(np.vstack([T, M])).convert('RGB').save(f'{OUT}/things.webp', quality=80, method=6); meta['things'] = ids; json.dump(meta, open(f'{OUT}/things.json', 'w'), separators=(',', ':')); print(len(ids), 'things', T.shape, os.path.getsize(f'{OUT}/things.webp'))


if __name__ == '__main__': main()
