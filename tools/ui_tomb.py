#!/usr/bin/env python3
"""Cuts the tomb: what he carries on the lid, what he has become under it.

    python3 tools/ui_tomb.py FOLDER_WITH_THE_ORIGINALS

Two engravings of one slab, laid one over the other: the effigy, and the same man without his skin. The niches are carved
here, so that their places are known to the dot. The dithering is done by the game (src/ui/press.js), the files keep plain tones.

    public/assets/ui/tomb.webp    the lid, the flesh, the plinth, one under the other
    public/assets/ui/things.webp  sixteen small things, 4 by 4, tone on top, silhouette right under it
    public/assets/ui/arms.webp    five weapons, point down, the same way
    public/assets/ui/tomb.json    where everything is

The originals are not in the repository. Coordinates below are those of a picture 975 wide.
"""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd

OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'assets', 'ui')
SLAB = (45, 48, 930, 1270)                  # what is kept of the slab
PLINTH = 188                                # height of the block under it
WIDE = 560                                  # of the kept picture

# Where things lie: left, top, width, height.
SIDE = 148
NICHES = {'brow': (70, 74, SIDE, SIDE), 'throat': (70, 300, SIDE, SIDE), 'hand': (70, 526, SIDE, SIDE), 'belt': (70, 752, SIDE, SIDE), 'rest': (760, 74, 148, 1010)}
BAG = {f'bag{i}': (73 + i * 227, 1270 + 20, SIDE, SIDE) for i in range(4)}
LINES = {'brow': ((222, 148), (408, 160)), 'throat': ((222, 374), (300, 374), (455, 292)), 'hand': ((222, 600), (300, 600), (440, 470)), 'belt': ((222, 826), (300, 826), (352, 668))}
# The fingers that close over whatever he holds, and the axis of it.
AXIS = 489
FISTS = [[(450, 417), (460, 410), (472, 408), (480, 409), (504, 410), (509, 413), (510, 420), (509, 424), (505, 427), (510, 429), (512, 434), (511, 440), (508, 442), (510, 444), (510, 452), (509, 456), (506, 457), (507, 464), (504, 468), (496, 470), (486, 472), (476, 476), (464, 479), (450, 481), (440, 480), (436, 460), (436, 440), (442, 426)],
         [(464, 484), (468, 481), (480, 478), (496, 477), (502, 478), (512, 480), (524, 484), (538, 489), (540, 492), (544, 508), (542, 524), (539, 536), (528, 539), (512, 540), (496, 540), (482, 537), (474, 536), (471, 531), (474, 528), (479, 527), (467, 523), (466, 516), (469, 514), (466, 511), (462, 508), (462, 502), (466, 500), (469, 498), (464, 495), (462, 489)]]

THINGS = ['casque', 'cendre', 'meche', 'dent', 'cloche', 'os_noir', 'bague', 'alliance', 'corde', 'aiguille', 'fiole', 'clou', 'main', 'page', 'de', 'cle']
CELL = 112
# white point, gamma: what is black by nature has to be lit more
LIGHT = {'casque': (.62, .74), 'cendre': (.34, .62), 'meche': (.8, .9), 'dent': (.92, 1.05), 'cloche': (.6, .74), 'os_noir': (.42, .66), 'bague': (.44, .68), 'alliance': (.56, .72), 'corde': (.66, .8),
         'aiguille': (.78, .85), 'fiole': (.58, .74), 'clou': (.44, .68), 'main': (.6, .76), 'page': (.3, .72), 'de': (.62, .78), 'cle': (.5, .7)}
HOLLOW = {'bague', 'alliance', 'corde', 'aiguille', 'cle'}                 # one sees through them
# columns of the sheet of weapons (of 1300), height in the hands (of 975), white point, gamma
ARMS = {'epee': ((22, 240), 838, .62, .76), 'dague': ((290, 492), 372, .6, .76), 'lance': ((615, 685), 880, .6, .74), 'hache': ((792, 1022), 800, .56, .72), 'or': ((1070, 1270), 838, .5, .68)}
AXES = {'epee': 129, 'dague': 390, 'lance': 650, 'hache': 955, 'or': 1169}
TOPS = {'epee': 368, 'dague': 398, 'lance': 330, 'hache': 384, 'or': 368}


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
    p = os.path.join(OUT, name); im = Image.fromarray((np.clip(v, 0, 1) * 255 + .5).astype(np.uint8)).convert('RGB')
    im.save(p, 'WEBP', quality=quality, method=6); print(f'{name:14s} {im.width}x{im.height} {os.path.getsize(p):7d} bytes')


def noise(shape, step, seed):
    r = np.random.default_rng(seed).random((shape[0] // step + 3, shape[1] // step + 3)).astype(np.float32)
    return nd.zoom(r, step, order=1)[:shape[0], :shape[1]]


def carve(v, box, k, seed, deep=.012):
    """A hole cut square in the stone by somebody in no hurry. The light comes from the upper left: the far walls take it."""
    x, y, w, h = [int(round(q * k)) for q in box]; m = int(26 * k); X0, Y0 = max(0, x - m), max(0, y - m); X1, Y1 = min(v.shape[1], x + w + m), min(v.shape[0], y + h + m)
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


def groove(v, pts, k):
    """A line cut from a niche to the part of the body it is for, with a small hole at its end."""
    im = Image.new('L', (v.shape[1], v.shape[0]), 0); d = ImageDraw.Draw(im); p = [(x * k, y * k) for x, y in pts]; d.line(p, fill=255, width=max(2, round(2.6 * k)), joint='curve')
    x, y = p[-1]; r = 5.5 * k; d.ellipse((x - r, y - r, x + r, y + r), fill=255); m = blur(np.asarray(im).astype(np.float32) / 255, .5 * k)
    lit = np.roll(np.roll(m, int(round(2.4 * k)), 0), int(round(1.2 * k)), 1) * (1 - m); return np.clip(v * (1 - .93 * m) + lit * .42, 0, 1)


def plinth(a, k):
    """The block under the tomb: the plain side of the slab, laid down. Laid down along its diagonal, it keeps the light where it was."""
    x0, y0, x1, y1 = SLAB; strip = a[int(58 * k):int(1240 * k), int(58 * k):int(226 * k)].T; w, h = int((x1 - x0) * k), int(PLINTH * k); v = nd.zoom(strip, (h / strip.shape[0], w / strip.shape[1]), order=1)[:h, :w].copy()
    H, W = v.shape; yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); e = np.minimum(np.minimum(xx, W - xx), np.minimum(yy + 60 * k, H - yy)) + (noise((H, W), int(10 * k), 4) - .5) * 12 * k
    v *= np.clip(e / (7 * k), 0, 1); v += np.clip(1 - np.abs(yy - 5 * k) / (3.5 * k), 0, 1) * .22 * np.clip(e / (12 * k), 0, 1); v *= np.clip((yy + 2 * k) / (3 * k), 0, 1); return v


def silhouette(t, hollow, thresh=.045):
    m = nd.binary_closing(np.pad(t > thresh, 24), iterations=9)[24:-24, 24:-24]; lab, n = nd.label(m)
    if n > 1:
        s = nd.sum(m, lab, range(1, n + 1)); m = np.isin(lab, 1 + np.nonzero(s > max(60, s.max() * .004))[0])
    if not hollow: m = nd.binary_fill_holes(m)
    return m.astype(np.float32)


def main(src):
    a = grey(os.path.join(src, 'effigy_a.png')); b = np.asarray(Image.open(os.path.join(src, 'flesh_a.png')).convert('L').resize((a.shape[1], a.shape[0]), Image.LANCZOS)).astype(np.float32) / 255; k = a.shape[1] / 975
    x0, y0, x1, y1 = SLAB; f = WIDE / (x1 - x0); base = plinth(a, k); lid, flesh = a.copy(), b.copy()
    for i, box in enumerate(NICHES.values()): carve(lid, box, k, 11 + i * 7)
    for p in LINES.values(): lid = groove(lid, p, k)
    for i, (x, y, w, h) in enumerate(BAG.values()): carve(base, (x - x0, y - y1, w, h), k, 60 + i * 5)
    cut = lambda v: v[int(y0 * k):int(y1 * k), int(x0 * k):int(x1 * k)]; H = round((y1 - y0) * f); P = round(PLINTH * f)
    dress = lambda v, w, h, hi: sharpen(levels(shrink(v, w, h), .035, hi, .80), 1.0, .55)
    save(np.vstack([dress(cut(lid), WIDE, H, .62), dress(cut(flesh), WIDE, H, .74), dress(base, WIDE, P, .62)]), 'tomb.webp', 74)

    sheet = grey(os.path.join(src, 'things_a.png')); n = sheet.shape[0] // 4; T = np.zeros((CELL * 4, CELL * 4), np.float32); M = np.zeros_like(T)
    for i, id in enumerate(THINGS):
        r, c = divmod(i, 4); t = sheet[r * n:(r + 1) * n, c * n:(c + 1) * n]; hi, g = LIGHT[id]; m = silhouette(blur(t, 1.2), id in HOLLOW, .03 if id in ('page', 'cendre') else .045)
        ys, xs = np.nonzero(m > .5); s = max(xs.max() - xs.min(), ys.max() - ys.min()) / 2 * 1.04 + 4; cx, cy = (xs.max() + xs.min()) / 2, (ys.max() + ys.min()) / 2; q = int(s) + 1
        pad = lambda v: np.pad(v, q)[int(cy):int(cy) + 2 * q, int(cx):int(cx) + 2 * q]; o = np.s_[r * CELL:(r + 1) * CELL, c * CELL:(c + 1) * CELL]
        T[o] = sharpen(levels(shrink(pad(t), CELL, CELL), .03, hi, g), 1.0, .7); M[o] = shrink(pad(m), CELL, CELL)
        print(id, 'fills', round(2 * s / n, 2), end='  ')
    print(); save(np.vstack([T, M]), 'things.webp', 80)

    sheet = grey(os.path.join(src, 'arms_a.png')); z = sheet.shape[1] / 1300; col, at, X = [], {}, 0; tall = round(max(q[1] for q in ARMS.values()) * f) + 4
    for id, ((l, r), high, hi, g) in ARMS.items():
        t = sheet[int(40 * z):int(940 * z), int(l * z):int(r * z)]; m = silhouette(blur(t, 1.2), False); ys = np.nonzero(m.max(1) > .5)[0]; top, end = ys[0], ys[-1] + 1; h = round(high * f); w = round((r - l) * z * h / (end - top))
        T = np.zeros((tall, w + 4), np.float32); M = np.zeros_like(T); T[2:h + 2, 2:w + 2] = sharpen(levels(shrink(t[top:end], w, h), .035, hi, g), 1.0, .6); M[2:h + 2, 2:w + 2] = shrink(m[top:end], w, h)
        col.append(np.vstack([T, M])); at[id] = {'x': X, 'w': w + 4, 'h': h + 4, 'axis': round(2 + (AXES[id] - l) / (r - l) * w, 1), 'top': round((TOPS[id] - y0) * f - 2)}; X += w + 4
    save(np.hstack(col), 'arms.webp', 80)

    put = lambda q: [round((q[0] - x0) * f, 1), round((q[1] - y0) * f, 1)] + [round(v * f, 1) for v in q[2:]]
    json.dump({'size': [WIDE, H], 'plinth': P, 'cell': CELL, 'things': THINGS, 'niches': {i: put(q) for i, q in {**NICHES, **BAG}.items()}, 'axis': round((AXIS - x0) * f, 1), 'arms': at, 'tall': tall,
               'fists': [[put(q) for q in p] for p in FISTS]}, open(os.path.join(OUT, 'tomb.json'), 'w'), separators=(',', ':'))
    print('tomb.json', os.path.getsize(os.path.join(OUT, 'tomb.json')), 'bytes')


if __name__ == '__main__':
    main(sys.argv[1])
