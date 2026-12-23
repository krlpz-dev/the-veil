#!/usr/bin/env python3
"""Cuts the tomb: what he carries on the lid, what he has become under it.

    python3 tools/ui_tomb.py FOLDER_WITH_THE_ORIGINALS

Four engravings of one slab, laid one over the other: the same man in three sets of clothes, and without his skin. His clothes are lifted off
him (tools/ui_dress.py) and put back by the game, so that he lies there in what he really has on. The niches are carved here, so that
their places are known to the dot. The dithering is done by the game (src/ui/press.js), the files keep plain tones.

    public/assets/ui/tomb.webp    the lid with nobody's clothes, the flesh, the plinth, one under the other
    public/assets/ui/dress.webp   his clothes, each cut out
    public/assets/ui/tomb.json    where everything is, in dots

The originals are not in the repository.
"""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from ui_dress import layers

OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'assets', 'ui')
WIDE, LID, COURSES = 560, 690, (97, 105)     # the kept picture: its width, the lid, the two courses of stone under it
# From a picture 975 wide to the dots: he stands in the middle, a little smaller than his stone.
SMALL, AXIS, MID, TOP = .565, 489, 281, 48
EDGE = (50, 928)                            # where the slab begins and ends in the pictures: it is made wider than it was

# Where things lie: left, top, width, height, in dots.
SIDE, CUP = 94, 78
NICHES = {'brow': (14, 16, SIDE, SIDE), 'throat': (14, 143, SIDE, SIDE), 'hand': (14, 270, SIDE, SIDE), 'belt': (14, 397, SIDE, SIDE), 'rest': (452, 16, SIDE, 476)}
row = lambda name, y, n, i0=0: {f'{name}{i}': (14 + (i + i0) * 90.8, y, CUP, CUP) for i in range(n)}
QUICK, SPELL, BAG = row('quick', LID + 9, 3), row('spell', LID + 9, 3, 3), row('bag', LID + COURSES[0] + 9, 6)
put = lambda x, y: (MID + (x - AXIS) * SMALL, (y - TOP) * SMALL)
LINES = [[(108, 62), (150, 62), (222, 58)], [(108, 190), (150, 190), (258, 140)], [(108, 317), (146, 317), (246, 238)], [(108, 444), (152, 444), (216, 300)]]
# The fingers that close over whatever he holds.
FISTS = [[(450, 417), (460, 410), (472, 408), (480, 409), (504, 410), (509, 413), (510, 420), (509, 424), (505, 427), (510, 429), (512, 434), (511, 440), (508, 442), (510, 444), (510, 452), (509, 456), (506, 457), (507, 464), (504, 468), (496, 470), (486, 472), (476, 476), (464, 479), (450, 481), (440, 480), (436, 460), (436, 440), (442, 426)],
         [(464, 484), (468, 481), (480, 478), (496, 477), (502, 478), (512, 480), (524, 484), (538, 489), (540, 492), (544, 508), (542, 524), (539, 536), (528, 539), (512, 540), (496, 540), (482, 537), (474, 536), (471, 531), (474, 528), (479, 527), (467, 523), (466, 516), (469, 514), (466, 511), (462, 508), (462, 502), (466, 500), (469, 498), (464, 495), (462, 489)]]

# How each weapon is held: where its grip is in its picture in arms.webp (tools/ui_things.py), and how high it begins on him.
GRIPS = {'epee': [59.4, 179], 'dague': [25.8, 196], 'lance': [21.5, 157], 'hache': [85.6, 188], 'or': [55.0, 179], 'fourche': [36.1, 157], 'serpe': [88.8, 196], 'gourdin': [45.1, 183], 'troncon': [40.1, 179], 'beche': [32.1, 166], 'epee_rouillee': [58.0, 179], 'hachette': [68.6, 190], 'faux': [136.3, 160]}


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


def save(v, name, quality, alpha=None):
    p = os.path.join(OUT, name); g = lambda q: Image.fromarray((np.clip(q, 0, 1) * 255 + .5).astype(np.uint8)); im = g(v).convert('RGB')
    if alpha is not None: im.putalpha(g(alpha))
    im.save(p, 'WEBP', quality=quality, method=6, alpha_quality=70); print(f'{name:14s} {im.width}x{im.height} {os.path.getsize(p):7d} bytes')


def noise(shape, step, seed):
    r = np.random.default_rng(seed).random((shape[0] // step + 3, shape[1] // step + 3)).astype(np.float32)
    return nd.zoom(r, step, order=1)[:shape[0], :shape[1]]


def carve(v, box, K, seed, deep=.012):
    """A hole cut square in the stone by somebody in no hurry. The light comes from the upper left: the far walls take it. K: dots of v for one of the box."""
    k = K * .633; x, y, w, h = [int(round(q * K)) for q in box]; m = int(26 * k); X0, Y0 = max(0, x - m), max(0, y - m); X1, Y1 = min(v.shape[1], x + w + m), min(v.shape[0], y + h + m)
    a = v[Y0:Y1, X0:X1]; H, W = a.shape; yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); xx += X0; yy += Y0
    rough = (noise((H, W), max(2, int(9 * k)), seed) - .5) * 7 * k + (noise((H, W), max(2, int(3 * k)), seed + 9) - .5) * 3 * k
    # distance to the edge of the hole, positive inside, corners a little round
    r = 12 * k; dx = np.maximum(x + r - xx, xx - (x + w - r)); dy = np.maximum(y + r - yy, yy - (y + h - r))
    d = r - np.where((dx > 0) & (dy > 0), np.hypot(dx, dy), np.maximum(dx, dy)) + rough
    left, top, right, bottom = xx - x + rough, yy - y + rough, x + w - xx + rough, y + h - yy + rough
    wall = 15 * k; far = np.clip((wall - np.minimum(right, bottom)) / wall, 0, 1); near = np.clip((wall * .8 - np.minimum(left, top)) / wall, 0, 1)
    tex = a / max(.05, float(a.mean())); floor = deep + .02 * noise((H, W), max(2, int(5 * k)), seed + 3) + .05 * np.clip(1 - np.minimum(right, bottom) / (60 * k), 0, 1) ** 2
    lit = np.where(right < bottom, .30, .40) * (.55 + .45 * far) * np.clip(tex, .5, 1.5)
    inside = np.where(far > 0, lit, floor); inside = np.where(near > 0, np.minimum(inside, .008), inside)
    lip = np.clip(1 - np.abs(d + 2.2 * k) / (2.6 * k), 0, 1); bright = np.clip((xx - x) / w * .5 + (yy - y) / h * .5, 0, 1)      # the edge itself, worn round, brighter away from the light
    out = np.clip(a * (1 - .35 * np.clip(1 - np.abs(d) / (9 * k), 0, 1)) + lip * (.10 + .30 * bright), 0, 1)
    v[Y0:Y1, X0:X1] = np.where(d > 0, inside, out)


def scratch(shape, pts, K, wide=1.7, hole=3.5):
    """A line cut in the stone, with a small hole at its end: what is dark in it, and its lit edge."""
    im = Image.new('L', (shape[1], shape[0]), 0); d = ImageDraw.Draw(im); p = [(x * K, y * K) for x, y in pts]; d.line(p, fill=255, width=max(2, round(wide * K)), joint='curve')
    if hole: x, y = p[-1]; r = hole * K; d.ellipse((x - r, y - r, x + r, y + r), fill=255)
    m = blur(np.asarray(im).astype(np.float32) / 255, .32 * K); return m, np.roll(np.roll(m, int(round(1.5 * K)), 0), int(round(.8 * K)), 1) * (1 - m)


def groove(v, pts, K, **o):
    m, lit = scratch(v.shape, pts, K, **o); return np.clip(v * (1 - .93 * m) + lit * .42, 0, 1)


def widen(v, K, k):
    """The slab, as wide as the paper: its own two edges, moved outwards, melt into it where the niches will be. Between the corners they
    come from another height, or one would see the same stones twice."""
    H, W = int(LID * K), int(WIDE * K); x0 = int(round(MID * K - AXIS * k)); y0 = int(TOP * k); src = np.pad(v, ((0, 0), (400, 400)), mode='edge'); at = lambda s: src[y0:y0 + H, 400 - x0 + s:400 - x0 + s + W]
    s = lambda t: (lambda t: t * t * (3 - 2 * t))(np.clip(t, 0, 1)); l, r = int(EDGE[0] * k + x0), int(W - EDGE[1] * k - x0); xx, yy = np.arange(W), np.arange(H)[:, None]; near = np.minimum(yy, H - 1 - yy); a, b = s((xx - 22 * K) / (40 * K)), s((xx - W + 62 * K) / (40 * K)); c = s((near - 46 * K) / (34 * K))

    def side(e, by):
        o = np.roll(e, int(by * H), 0); seam = int(by * H) % H; d = np.abs(yy - seam); w = s((d - 6 * K) / (30 * K)); return e * (1 - c * w) + o * c * w
    return side(at(l), .43) * (1 - a) + at(0) * a * (1 - b) + side(at(-r), .58) * b


def course(a, side, high, K, k, seed):
    """One course of the block under the tomb: the plain side of the slab, laid down along its diagonal, so that it keeps the light where it was."""
    w, h = int(WIDE * K), int(high * K); x = 50 if side == 0 else 716; strip = a[int(56 * k):int(56 * k) + w, int(x * k):int(x * k) + h].T; v = strip.copy(); H, W = v.shape
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); u = K * .633; e = np.minimum(np.minimum(xx, W - xx), np.minimum(yy + (60 * u if side == 0 else 0), H - yy)) + (noise((H, W), int(10 * u), seed) - .5) * 12 * u
    v *= np.clip(e / (7 * u), 0, 1); v += np.clip(1 - np.abs(yy - 5 * u) / (3.5 * u), 0, 1) * .22 * np.clip(e / (12 * u), 0, 1); return v * np.clip((yy + 2 * u) / (3 * u), 0, 1)


def main(src):
    a, b, c = (grey(os.path.join(src, f'effigy_{q}.png')) for q in 'abc'); flesh = np.asarray(Image.open(os.path.join(src, 'flesh_a.png')).convert('L').resize((a.shape[1], a.shape[0]), Image.LANCZOS)).astype(np.float32) / 255
    k = a.shape[1] / 975; K = k / SMALL; dress = lambda v, w, h, hi: sharpen(levels(shrink(v, w, h), .035, hi, .80), 1.0, .55)
    stone, worn = layers(a, b, c, k); lid = widen(stone, K, k)
    for i, box in enumerate(NICHES.values()): carve(lid, box, K, 11 + i * 7)
    for p in LINES: lid = groove(lid, p, K)
    base = np.vstack([course(b, 0, COURSES[0], K, k, 4), course(b, 1, COURSES[1], K, k, 9)]); P = sum(COURSES)
    for i, (x, y, w, h) in enumerate([*QUICK.values(), *BAG.values()]): carve(base, (x, y - LID, w, h), K, 60 + i * 5)
    for x, y, w, h in SPELL.values(): y -= LID; q = 7; base = groove(base, [(x + q, y), (x + w - q, y), (x + w, y + q), (x + w, y + h - q), (x + w - q, y + h), (x + q, y + h), (x, y + h - q), (x, y + q), (x + q, y)], K, wide=1.3, hole=0)
    save(np.vstack([dress(lid, WIDE, LID, .62), dress(widen(flesh, K, k), WIDE, LID, .74), dress(base, WIDE, P, .62)]), 'tomb.webp', 74)

    # his clothes, as large as they are on him
    x0, y0 = put(0, 0); w, h = round(a.shape[1] / K), round(a.shape[0] / K); cut, at, X, Y, tall = [], {}, 0, 0, 0
    for id, (t, cover, shade) in worn.items():
        q, s = shrink(cover, w, h), shrink(shade, w, h); m = np.clip(q + s, 0, 1); ys, xs = np.nonzero(m > .02); o = np.s_[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; T = (dress(t, w, h, .62) * q / np.maximum(m, .01))[o]; m = m[o]; H, W = m.shape
        if X + W > 1300: X, Y, tall = 0, Y + tall + 2, 0
        cut.append((X, Y, T, m)); at[id] = [X, Y, W, H, round(xs.min() + x0, 1), round(ys.min() + y0, 1)]; X += W + 2; tall = max(tall, H)
    W, H = max(x + t.shape[1] for x, _, t, _ in cut), max(y + t.shape[0] for _, y, t, _ in cut); T, M = np.zeros((H, W), np.float32), np.zeros((H, W), np.float32)
    for x, y, t, m in cut: T[y:y + t.shape[0], x:x + t.shape[1]] = t; M[y:y + t.shape[0], x:x + t.shape[1]] = m
    save(T, 'dress.webp', 72, M)

    r1 = lambda l: [round(float(v), 1) for v in l]
    json.dump({'size': [WIDE, LID], 'plinth': P, 'niches': {i: r1(q) for i, q in {**NICHES, **QUICK, **BAG, **SPELL}.items()}, 'axis': MID, 'dress': at, 'grips': GRIPS,
               'fists': [[r1(put(*q)) for q in p] for p in FISTS]}, open(os.path.join(OUT, 'tomb.json'), 'w'), separators=(',', ':'))
    print('tomb.json', os.path.getsize(os.path.join(OUT, 'tomb.json')), 'bytes')


if __name__ == '__main__':
    main(sys.argv[1])
