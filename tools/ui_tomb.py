#!/usr/bin/env python3
"""Cuts the tomb: what he carries on the lid, what he has become under it.

    python3 tools/ui_tomb.py FOLDER_WITH_THE_ORIGINALS

Four engravings of one slab, laid one over the other: the same man in three sets of clothes, and without his skin. His clothes are lifted off
him (tools/ui_dress.py) and put back by the game, so that he lies there in what he really has on. The niches are carved here, so that
their places are known to the dot. The dithering is done by the game (src/ui/press.js), the files keep plain tones.

    public/assets/ui/tomb.webp    the lid with nobody's clothes, the flesh, the plinth, one under the other
    public/assets/ui/dress.webp   his clothes, each cut out
    public/assets/ui/things.webp  small things, in rows, tone on top, silhouette right under it
    public/assets/ui/arms.webp    the weapons, point down, the same way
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

SHEETS = [('things_a.png', 4, ['casque', 'cendre', 'meche', 'dent', 'cloche', 'os_noir', 'bague', 'alliance', 'corde', 'aiguille', 'fiole', 'clou', 'main', 'page', 'de', 'cle']),
          ('things_b.png', 4, ['bandage', 'herbs', 'flask', 'salve', 'coins', 'purse', 'flint', 'kindling', 'log', 'horse', 'spectacles', 'letter', 'whistle', 'tally', 'glove', 'doll']),
          ('wear_a.png', 3, ['shirt', 'jerkin', 'coat', 'rags', 'hose', 'boots', 'mantle', 'cloak', 'hood'])]
CELL, COLS = 112, 7
# white point, gamma: what is black by nature has to be lit more
LIGHT = {'casque': (.62, .74), 'cendre': (.34, .62), 'meche': (.8, .9), 'dent': (.92, 1.05), 'cloche': (.6, .74), 'os_noir': (.42, .66), 'bague': (.44, .68), 'alliance': (.56, .72), 'corde': (.66, .8),
         'aiguille': (.78, .85), 'fiole': (.58, .74), 'clou': (.44, .68), 'main': (.6, .76), 'page': (.3, .72), 'de': (.62, .78), 'cle': (.5, .7)}
HOLLOW = {'bague', 'alliance', 'corde', 'aiguille', 'cle', 'spectacles'}   # one sees through them
# The sheets of weapons, 975 high. For each: its columns, where its grip is, how tall it is in the hands and where it begins there (both of 975), white point, gamma, and what is under it on the sheet and not his.
# The second one was painted over tools/ui_arms.py, which draws the models of the game: what lies on the slab is what he holds.
ARMS = [('arms_a.png', {'epee': (22, 240, 129, 838, 368, .62, .76), 'dague': (290, 492, 390, 372, 398, .6, .76), 'lance': (615, 685, 650, 880, 330, .6, .74), 'hache': (792, 1022, 955, 800, 384, .56, .72), 'or': (1070, 1270, 1169, 838, 368, .5, .68)}),
        ('arms_b.png', {'fourche': (32, 150, 92, 880, 330, .62, .74), 'serpe': (146, 428, 345, 404, 398, .62, .76), 'gourdin': (472, 640, 566, 620, 376, .58, .74), 'troncon': (674, 870, 765, 476, 368, .6, .76), 'beche': (905, 1015, 963, 800, 345, .6, .74),
                        'epee_rouillee': (1034, 1238, 1136, 780, 368, .6, .76), 'hachette': (1250, 1424, 1388, 480, 388, .58, .74, 640), 'faux': (1390, 1686, 1640, 830, 335, .6, .74)})]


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


def silhouette(t, hollow, thresh=.045):
    m = nd.binary_closing(np.pad(t > thresh, 24), iterations=9)[24:-24, 24:-24]; lab, n = nd.label(m)
    if n > 1:
        s = nd.sum(m, lab, range(1, n + 1)); m = np.isin(lab, 1 + np.nonzero(s > max(60, s.max() * .004))[0])
    if not hollow: m = nd.binary_fill_holes(m)
    return m.astype(np.float32)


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

    ids = [i for _, _, l in SHEETS for i in l]; rows = -(-len(ids) // COLS); T = np.zeros((CELL * rows, CELL * COLS), np.float32); M = np.zeros_like(T)
    for name, n, l in SHEETS:
        sheet = grey(os.path.join(src, name)); s0 = sheet.shape[0] // n
        for i, id in enumerate(l):
            r, q = divmod(i, n); t = sheet[r * s0:(r + 1) * s0, q * s0:(q + 1) * s0]; m = silhouette(blur(t, 1.2), id in HOLLOW, .03 if id in ('page', 'cendre') else .045); hi, g = LIGHT.get(id) or (float(np.clip(np.percentile(blur(t, 1.5)[m > .5], 95), .42, .9)), .8)
            ys, xs = np.nonzero(m > .5); s = max(xs.max() - xs.min(), ys.max() - ys.min()) / 2 * 1.04 + 4; cx, cy = (xs.max() + xs.min()) / 2, (ys.max() + ys.min()) / 2; e = int(s) + 1
            pad = lambda v: np.pad(v, e)[int(cy):int(cy) + 2 * e, int(cx):int(cx) + 2 * e]; r, q = divmod(ids.index(id), COLS); o = np.s_[r * CELL:(r + 1) * CELL, q * CELL:(q + 1) * CELL]
            T[o] = sharpen(levels(shrink(pad(t), CELL, CELL), .03, hi, g), 1.0, .7); M[o] = shrink(pad(m), CELL, CELL)
    save(np.vstack([T, M]), 'things.webp', 78)

    col, arms, X = [], {}, 0; tall = round(max(q[3] for _, l in ARMS for q in l.values()) * SMALL) + 4
    for name, l in ARMS:
        sheet = grey(os.path.join(src, name)); z = sheet.shape[0] / 975
        for id, (l, r, axis, high, first, hi, g, *under) in l.items():
            own = np.s_[int(40 * z):int((under[0] if under else 940) * z), int(l * z):int(r * z)]; t = sheet[own].copy(); sheet[own] = 0; m = silhouette(blur(t, 1.2), False); ys = np.nonzero(m.max(1) > .5)[0]; top, end = ys[0], ys[-1] + 1; h = round(high * SMALL); w = round((r - l) * z * h / (end - top))
            T = np.zeros((tall, w + 4), np.float32); M = np.zeros_like(T); T[2:h + 2, 2:w + 2] = sharpen(levels(shrink(t[top:end], w, h), .035, hi, g), 1.0, .6); M[2:h + 2, 2:w + 2] = shrink(m[top:end], w, h)
            col.append(np.vstack([T, M])); arms[id] = {'x': X, 'w': w + 4, 'h': h + 4, 'axis': round(2 + (axis - l) / (r - l) * w, 1), 'top': round(put(0, first)[1] - 2)}; X += w + 4
    save(np.hstack(col), 'arms.webp', 80)

    r1 = lambda l: [round(float(v), 1) for v in l]
    json.dump({'size': [WIDE, LID], 'plinth': P, 'cell': CELL, 'cols': COLS, 'things': ids, 'niches': {i: r1(q) for i, q in {**NICHES, **QUICK, **BAG}.items()}, 'axis': MID, 'arms': arms, 'tall': tall, 'dress': at,
               'fists': [[r1(put(*q)) for q in p] for p in FISTS]}, open(os.path.join(OUT, 'tomb.json'), 'w'), separators=(',', ':'))
    print('tomb.json', os.path.getsize(os.path.join(OUT, 'tomb.json')), 'bytes')


if __name__ == '__main__':
    main(sys.argv[1])
