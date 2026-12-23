#!/usr/bin/env python3
"""The Lady of the title: from one tall painting on black, everything the title prints of her, and what is round her.

    python3 tools/ui_title.py her.png her_cut.png wood.png leaves.png one_cut.png other_cut.png [public/assets/ui] [--look]

her.png         the painting.  her_cut.png: the same with her shape in its alpha.  wood.png: the same tall frame, at night, lit from where she stands.  leaves.png: four pieces on pure green
one_cut.png, other_cut.png: two flayed figures, seen from the front, with their shapes in their alpha
title.webp      she, engraved: the tones break into lines that follow the folds, her face and her arms stay smooth, and nothing is as white as her sword
title_map.webp  R: how much the wind moves this part (0 her body and her sword, 1 the ends of the cloth). G: what is her (1) and what is behind her (0). B: how far along the cloth, from her body outwards: the waves run that way. Small and soft
title_wood.webp the wood, grey. Most of it stays under the second ink
title_far.webp  who comes behind her, two cells of 256 x 512, their feet at 504. R: their tones. G: their shapes
title_over.webp grey, a sheet: on the left four cells of 600 x 450, the tones of the leaves above and their shapes below; on the right, half as large as she is, her shape, the light air round her, and under them her sword, a quarter as large (src/ui/vapour.js)
"""
import sys
from pathlib import Path
import cv2
import numpy as np

args = [a for a in sys.argv[1:] if not a.startswith('--')]
out = Path(args[6] if len(args) > 6 else Path(__file__).resolve().parent.parent / 'public/assets/ui')
W, H, CW, CH = 810, 1440, 600, 450
DOT = 1.9                                                                     # how many points of the picture one dot of a phone covers

# ---- where things are in the painting, in thousandths: x of its width, y of its height. A radius is in thousandths of the width, unless it is said otherwise
FACE = (472, 276, 60, 55)                                                     # centre, half axes
ARMS = [[(630, 470), (682, 625)], [(364, 352), (342, 477), (318, 625)]]       # shoulder or elbow, to the hand
POMMEL, GRIP, GUARD = (638, 574.6, 16.5), (643, 577, 663, 607, 9.5), (637, 663.5, 752, 630, 10.6)
BLADE = (695, 650, 17.5, 13, .92, 907, 946.5)                                 # the middle of its top, half its width there and before the point, how far down that is, the point
STILL = [(474, 244, 476, 306, 40, 40), (482, 362, 474, 520, 74, 64), (466, 560, 470, 940, 62, 84), (630, 470, 682, 640, 18, 20), (364, 352, 342, 477, 18, 18), (342, 477, 318, 625, 18, 16)]   # what the wind leaves alone. Radii in thousandths of the height

soft = lambda a, s: cv2.GaussianBlur(np.asarray(a, np.float32), (0, 0), s)
fit = lambda a, w=W, h=H: cv2.resize(a, (w, h), interpolation=cv2.INTER_AREA).astype(np.float32)
grey = lambda p: cv2.imread(p, cv2.IMREAD_GRAYSCALE)
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
at = lambda x, y: np.float32([x / 1000 * W, y / 1000 * H])


def save(name, a, q):
    cv2.imwrite(str(out / name), (np.clip(a, 0, 1) * 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, q])


def along(x0, y0, x1, y1, X=xx, Y=yy):
    """distance to a line, in points, and how far along it"""
    (ax, ay), (bx, by) = at(x0, y0), at(x1, y1)
    t = np.clip(((X - ax) * (bx - ax) + (Y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2), 0, 1)
    return np.hypot(X - ax - t * (bx - ax), Y - ay - t * (by - ay)), t


# ---- her sword, drawn four times larger
def sword():
    k = 4
    m = np.zeros((H * k, W * k), np.uint8)
    r = lambda v: v / 1000 * W * k

    def bar(a, b, r0, r1=None):
        u = (b - a) / np.linalg.norm(b - a)
        n = np.float32([-u[1], u[0]])
        r1 = r0 if r1 is None else r1
        cv2.fillPoly(m, [np.int32(np.round([a - n * r(r0), b - n * r(r1), b + n * r(r1), a + n * r(r0)]))], 255, cv2.LINE_AA)

    cv2.circle(m, tuple(int(v) for v in at(*POMMEL[:2]) * k), int(r(POMMEL[2])), 255, -1, cv2.LINE_AA)
    bar(at(*GRIP[:2]) * k, at(*GRIP[2:4]) * k, GRIP[4])
    bar(at(*GUARD[:2]) * k, at(*GUARD[2:4]) * k, GUARD[4])
    x, y, r0, r1, f, px, py = BLADE
    a, b = at(x, y) * k, at(px, py) * k
    c = a + (b - a) * f
    bar(a, c, r0, r1)
    bar(c, b, r1, .4)
    return fit(m) / 255


# ---- the engraving
def folds(a, near=1.6, wide=4.5 * DOT):
    """which way the folds run"""
    b = soft(a, near)
    gx, gy = cv2.Sobel(b, cv2.CV_32F, 1, 0, ksize=3), cv2.Sobel(b, cv2.CV_32F, 0, 1, ksize=3)
    xx_ = yy_ = xy_ = 0
    for s, k in ((wide * .45, 1.), (wide, .5), (wide * 3, .12), (wide * 8, .02)):
        xx_, yy_, xy_ = xx_ + k * soft(gx * gx, s), yy_ + k * soft(gy * gy, s), xy_ + k * soft(gx * gy, s)
    t = .5 * np.arctan2(2 * xy_, xx_ - yy_) + np.pi / 2
    return np.cos(t).astype(np.float32), np.sin(t).astype(np.float32)


def comb(noise, tx, ty, steps, stride=1.4):
    """noise drawn out along the folds, both ways"""
    total, n = noise.copy(), 1.
    read = lambda i, x, y: cv2.remap(i, x, y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
    for way in (1, -1):
        x, y, dx, dy = xx.copy(), yy.copy(), tx * way, ty * way
        for i in range(steps):
            x += dx * stride
            y += dy * stride
            nx, ny = read(tx, x, y), read(ty, x, y)
            s = np.where(nx * dx + ny * dy < 0, -1, 1).astype(np.float32)
            dx, dy = nx * s, ny * s
            k = .5 + .5 * np.cos(np.pi * (i + 1) / (steps + 1))
            total += read(noise, x, y) * k
            n += k
    return total / n


def engrave(a, her, period=2.6, ink=.30, cross=.5, length=11):
    """white lines on black paper: the lighter it is, the wider they are; where it is dark a second set crosses them"""
    dice, (tx, ty) = np.random.default_rng(3), folds(a)
    grain = lambda p: (lambda n: n - soft(n, p * DOT / 2.4))(soft(dice.standard_normal((H, W)), p * DOT / 4.4))

    def even(n):
        v = n[her > .4]
        return np.interp(n, np.quantile(v[::7], np.linspace(0, 1, 257)), np.linspace(0, 1, 257)).astype(np.float32)

    lines, across = even(comb(grain(period), tx, ty, int(length * DOT / 1.4))), even(comb(grain(period * 1.05), -ty, tx, int(length * .55 * DOT / 1.4)))
    cut = lambda n, v: np.clip((v - (1 - n)) / ink * .5 + .5, 0, 1)
    return cut(lines, np.clip(a * 1.04, 0, 1)) * (1 - cross * (1 - cut(across, np.clip(a * 1.7 + .10, 0, 1))) * np.clip(1 - a * 1.5, 0, 1))


alpha = fit(cv2.imread(args[1], cv2.IMREAD_UNCHANGED)[..., 3]) / 255
steel = sword()
her = np.maximum(alpha, steel)
a = fit(grey(args[0]))
a = np.clip((a - 13) / (float(np.percentile(a[her > .6], 99.4)) - 13), 0, 1) * np.clip(her * 1.25, 0, 1)
fx, fy, rx, ry = (v / 1000 for v in FACE)
face = np.clip((1.55 - np.hypot((xx / W - fx) / rx, (yy / H - fy) / ry)) * 1.3, 0, 1)
face = face * face * (3 - 2 * face)
arms = np.zeros((H, W), np.float32)
for line in ARMS:
    for p, q in zip(line, line[1:]):
        arms = np.maximum(arms, np.clip((51 - along(*p, *q)[0]) / 24, 0, 1))
arms *= (1 - face) * np.clip((her - .5) * 2, 0, 1)

# Folds: what is darker than its surroundings gets darker still. On her face the light goes further round, so that both her eyes are guessed.
b = np.clip(a + (a - soft(a, 20)) * .32 * (1 - .35 * face) * np.clip(a * 3, 0, 1) + (a - soft(a, 1.6)) * 1.05, 0, 1) ** 1.24 * .90
calm = a / np.maximum(soft(a, 34), .05) * np.mean(a[face > .6])
near = np.clip(a * .68 + calm * .32 + (a - soft(a, 7)) * .9 + (a - soft(a, 1.6)) * .7, 0, 1) ** 1.14 * .90
b = b + (near - b) * face
b = b + .12 * arms * np.clip(b * 4, 0, 1) * (1 - b) * (a > .02)
b = b + (engrave(np.clip(b, 0, 1), her) - b) * .22 * (1 - .86 * face) * (1 - .7 * arms) * np.clip(her * 1.3, 0, 1)
# Her sword: hardly a scratch on it, and a dark thread between it and her
s = np.clip(steel * 1.05, 0, 1)
b *= 1 - .5 * np.clip(soft(np.clip(steel * 1.2, 0, 1), 5.5) * 1.7, 0, 1) * (1 - s)
t = a * steel / np.maximum(soft(a * steel, 26) / np.maximum(soft(steel, 26), 1e-3), .05) * .90 * np.clip(steel * 3, 0, 1)
t = np.clip(t + (t - soft(t, 2.2) / np.maximum(soft(steel, 2.2), .3)) * 1.1, 0, 1.06) ** 1.2 * .985
b = np.clip(b + (t - b) * s, 0, 1)
save('title.webp', b * np.clip(her * 4, 0, 1), 86)

# ---- the wind
w, h = 180, 320
Y, X = np.mgrid[0:h, 0:w].astype(np.float32)
X, Y = (X + .5) / w * W, (Y + .5) / h * H
body = np.min([d / H - (r0 + t * (r1 - r0)) / 1000 for *l, r0, r1 in STILL for d, t in [along(*l, X, Y)]], axis=0)
free = np.clip(body / .15, 0, 1) ** 1.15
free = np.maximum(free, np.clip((Y / H - .74) / .26, 0, 1) ** 1.3 * .30 * np.clip(body / .02 + .55, 0, 1))      # the cloth round her legs hangs, a little of the wind gets there
rgb = np.dstack([soft(free, 3) * (1 - np.clip(soft(cv2.dilate(fit(steel, w, h), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (17, 17))), 2) * 1.4, 0, 1)), soft(fit(her, w, h), 1.4), soft(np.clip(body / .24, 0, 1), 4)])
save('title_map.webp', rgb[..., ::-1], 101)

# ---- the wood. The bark is said by its hollows: they get darker, its ridges a little lighter, and the grain of the painting goes: the screen of dots has its own
a = cv2.bilateralFilter(fit(grey(args[2])) / 255, 5, .05, 2.2)
a = np.clip((a - .012) / .46, 0, 1) ** .60                                    # the trees far behind are only a little less black than the night: they are pulled out of it
save('title_wood.webp', np.clip(a + (a - soft(a, 18)) * .80 + (a - soft(a, 1.2)) * 1.0, 0, 1) ** 1.12 * .92, 64)

# ---- the leaves. How green a point is says how much of the paper is left in it
bl, gr, rd = cv2.split(cv2.imread(args[3]).astype(np.float32) / 255)
shape = np.clip(1 - (np.clip(gr - np.maximum(rd, bl), 0, 1) - .06) / .70, 0, 1)
tone = np.clip(np.maximum(rd, bl) / np.maximum(shape, .25), 0, 1) * (shape > .02)
n, lab, st, _ = cv2.connectedComponentsWithStats(cv2.dilate((shape > .3).astype(np.uint8), np.ones((25, 25), np.uint8)), connectivity=8)
big = sorted((i for i in range(1, n) if st[i][4] > 60000), key=lambda i: st[i][1])
assert len(big) == 4, len(big)
sheet = np.zeros((CH * 4, CW * 2 + 8 + W // 2), np.float32)
for k, i in enumerate(big):
    x, y, cw, ch = (int(v) for v in st[i][:4])
    mine = lab[y:y + ch, x:x + cw] == i
    f = min((CW - 8) / cw, (CH - 8) / ch)
    tw, th = round(cw * f), round(ch * f)
    m, t = shape[y:y + ch, x:x + cw] * mine, tone[y:y + ch, x:x + cw]
    m2 = fit(m, tw, th)
    t2 = fit(t * m, tw, th) / np.maximum(m2, .04)
    m2 = np.clip((m2 - .10) / .62, 0, 1)                                      # a twig thinner than a dot is still a twig
    t2 = np.clip(t2, 0, 1)
    t2 = np.clip(t2 + (t2 - soft(t2, 6)) * .5, 0, 1)
    inside = np.clip((m2 - .55) / .4, 0, 1)                                   # their edges are soft: what is under the edge is what is just inside it, and nothing of the paper
    flat = t2 * inside
    for q in (1.2, 4, 14):
        k2 = soft(inside, q)
        f = soft(t2 * inside, q) / np.maximum(k2, 1e-4)
        flat = np.where(inside > .9, flat, np.where(k2 > .02, f * (1 - inside) + t2 * inside, flat))
        t2 = np.where(k2 > .02, flat, t2)
        inside = np.maximum(inside, (k2 > .02).astype(np.float32))
    cx, cy = (k % 2) * CW + (CW - tw) // 2, (k // 2) * CH + (CH - th) // 2
    sheet[cy:cy + th, cx:cx + tw] = flat
    sheet[CH * 2 + cy:CH * 2 + cy + th, cx:cx + tw] = m2

# ---- who comes behind her
pair = np.zeros((512, 512, 3), np.float32)
for k, name in enumerate(args[4:6]):
    i = cv2.imread(name, cv2.IMREAD_UNCHANGED).astype(np.float32) / 255
    m, t = i[..., 3], i[..., :3].max(2)
    rows, body = np.where((m > .4).sum(1) > 8)[0], np.where((m > .4)[: int(m.shape[0] * .6)].sum(0) > 8)[0]        # its shadow on the ground is no part of it
    f, cx, every = 496 / (rows[-1] - rows[0]), (body[0] + body[-1]) / 2, np.where((m > .4).sum(0) > 2)[0]
    aside = float(np.clip(cx, every[-1] - 122 / f, every[0] + 122 / f) - cx) * f; cx += aside / f                  # what he holds must fit in his cell too: LEAN in vapour.js
    print('one' if k == 0 else 'two', 'aside', round(aside, 1))
    move = np.float32([[f, 0, 128 - cx * f], [0, f, 504 - rows[-1] * f]])
    small = lambda a: cv2.warpAffine(soft(a, .42 / f), move, (256, 512), flags=cv2.INTER_LINEAR)
    m2 = small(m)
    t2 = small(t * m) / np.maximum(m2, .05)
    pair[:, k * 256:k * 256 + 256] = np.dstack([np.clip(t2 + (t2 - soft(t2, 7)) * .8, 0, 1), np.clip((m2 - .12) / .76, 0, 1), np.zeros_like(m2)])
save('title_far.webp', pair[..., ::-1], 90)

# ---- her shape, the air round her, her sword
hw, hh, x0 = W // 2, H // 2, CW * 2 + 8
sheet[:hh, x0:] = fit(cv2.erode(her, np.ones((3, 3), np.uint8)), hw, hh)
near = fit(her, hw, hh)                                                       # the air follows the mass of her body, not every ribbon
mass = cv2.morphologyEx((near > .5).astype(np.uint8), cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (45, 45))).astype(np.float32)
mass = np.maximum(mass, fit(steel, hw, hh) * .8)
P = 160
air = lambda i, s: soft(cv2.copyMakeBorder(i, P, P, P, P, cv2.BORDER_REPLICATE), s)[P:-P, P:-P]
sheet[hh:H, x0:] = np.clip(.50 * air(near, 7) ** 1.2 + .62 * air(mass, 22) ** 1.15 + .42 * air(mass, 52), 0, 1)
sheet[H:H + hh // 2, x0:x0 + hw // 2] = fit(steel, hw // 2, hh // 2)
save('title_over.webp', sheet, 82)
print('sheet', sheet.shape[::-1], {p: (out / p).stat().st_size for p in ('title.webp', 'title_map.webp', 'title_wood.webp', 'title_far.webp', 'title_over.webp')})

if '--look' in sys.argv:
    o = cv2.cvtColor((b * 255).astype(np.uint8), cv2.COLOR_GRAY2BGR).astype(np.float32)
    k = cv2.resize(rgb[..., ::-1] * 255, (W, H), interpolation=cv2.INTER_CUBIC)
    cv2.imwrite('/tmp/look/title_map.jpg', np.hstack([o, np.clip(o * .5 + k * .5, 0, 255), cv2.cvtColor((sheet[:H, x0:] * 255).astype(np.uint8), cv2.COLOR_GRAY2BGR).astype(np.float32)]).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 88])
