#!/usr/bin/env python3
"""The engraved marks one touches: the six pages of what he carries, his bag, a level, the six skills, his luck.

    python3 tools/ui_signs.py FOLDER_WITH_THE_ORIGINALS_OF_THE_TOMB

Each is one plain thing, cut out of an engraving the game already has, or cut here with the same strokes: light from the upper left, no line round it.
They are seen small: what is fine in them is softened, and the light is made stronger.

    python3 tools/ui_signs.py --page        only the black page, added to the sheet that is there

    public/assets/ui/signs.webp   one beside the other in the order of NAMES (src/ui/signs.js has the same), tones on top, shapes under them

The original of the arm (flesh_a.png) is not in the repository.
"""
import os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'assets', 'ui')
NAMES = ['equipment', 'flesh', 'bag', 'arm', 'skills', 'level', 'hand', 'wind', 'shield', 'hood', 'swirl', 'weight', 'coins', 'bird', 'page']
CELL, S = 160, 640
ARM = [(128, 290), (128, 215), (148, 160), (190, 122), (235, 116), (272, 135), (275, 165), (243, 220), (226, 262), (224, 330), (202, 400), (188, 430), (250, 414), (303, 398), (355, 350), (405, 328), (470, 330), (492, 350), (482, 380), (488, 402), (480, 442), (440, 456), (400, 467), (330, 478), (250, 502), (170, 538), (110, 563), (70, 567), (48, 530), (46, 500), (68, 430), (92, 360)]
# His muscles, made larger than they were: middle, how far, how much.
STRONG = [((196, 300), 175, .54), ((200, 180), 140, .24), ((180, 480), 150, .44)]
yy, xx = np.mgrid[:S, :S].astype(np.float32)
blur = nd.gaussian_filter
rng = np.random.default_rng(5)
GRAIN = blur(rng.normal(0, 1, (S, S)).astype(np.float32), 2); GRAIN /= GRAIN.std()


def art(name):
    im = Image.open(os.path.join(OUT, name + '.webp')).convert('L'); w, h = im.width, im.height // 2; a = im.crop((0, 0, w, h)); return np.asarray(a.resize((w * S // h, S), Image.LANCZOS)).astype(np.float32) / 255


def solid(t, low=.05):
    m = nd.binary_fill_holes(nd.binary_closing(np.pad(t > low, 20), iterations=6))[20:-20, 20:-20]; lab, n = nd.label(m)
    return (lab == 1 + np.argmax(nd.sum(m, lab, range(1, n + 1)))).astype(np.float32)


def cut(t, m, turn=0, flip=False, fill=.94):
    """In the middle of its square, as large as it can be."""
    a, b = (Image.fromarray((np.clip(v, 0, 1) * 255).astype(np.uint8)) for v in (t, m))
    if flip: a, b = (v.transpose(Image.FLIP_LEFT_RIGHT) for v in (a, b))
    if turn: a, b = (v.rotate(turn, Image.BICUBIC, expand=True) for v in (a, b))
    box = b.point(lambda v: 255 if v > 90 else 0).getbbox(); a, b = a.crop(box), b.crop(box); k = CELL * fill / max(a.size); size = [max(1, round(v * k)) for v in a.size]; out = []
    for v in (a, b): c = Image.new('L', (CELL, CELL)); c.paste(v.resize(size, Image.LANCZOS), ((CELL - size[0]) // 2, (CELL - size[1]) // 2)); out.append(np.asarray(c).astype(np.float32) / 255)
    return out


def plain(t, m, soft=1.0, hi=.8, gamma=.8):
    """Less of what is fine, more light."""
    t = blur(t, soft); t = t + (t - blur(t, 7)) * .7; top = np.percentile(t[m > .5], 96); return np.clip(t / top * hi / .8, 0, 1) ** gamma * m, m


def swell(v, pad=120):
    v = np.pad(v, pad, mode='edge'); y, x = np.mgrid[:v.shape[0], :v.shape[1]].astype(np.float32)
    for (cx, cy), r, k in STRONG: dx, dy = x - cx - pad, y - cy - pad; f = 1 - k * np.clip(1 - (dx * dx + dy * dy) / (r * r), 0, 1) ** 2; x, y = cx + pad + dx * f, cy + pad + dy * f
    return nd.map_coordinates(v, [y, x], order=1, mode='nearest')


# ---- cut here
def poly(pts, k=1.0):
    im = Image.new('L', (S * 2, S * 2)); ImageDraw.Draw(im).polygon([(x * 2, y * 2) for x, y in pts], fill=255); return np.asarray(im.resize((S, S), Image.LANCZOS)).astype(np.float32) / 255


def strokes(tone, angle, step=13):
    """What is dark is left dark between strokes of the burin, which get thicker with the light."""
    a = np.radians(angle); p = ((xx * np.cos(a) + yy * np.sin(a)) + GRAIN * 1.3) % step / step; d = np.abs(p - .5) * 2; line = np.clip((tone * 1.35 - d) * 4 + .5, 0, 1); return np.clip(tone * .35 + line * tone * .85, 0, 1)


def rounded(m, deep=26):
    """Light on something that is round: brighter towards the upper left of its own shape."""
    d = blur(m, deep); gy, gx = np.gradient(d); return np.clip(.5 + (gx + gy) * deep * 1.5, 0, 1)


def ribbon(pts, wide):
    """A stroke that is thick in the middle and thin at its ends."""
    p = np.array(pts, float); n = len(p); im = Image.new('L', (S, S)); g = ImageDraw.Draw(im)
    for i in range(n): r = wide(i / (n - 1)); g.ellipse((p[i][0] - r, p[i][1] - r, p[i][0] + r, p[i][1] + r), fill=255)
    return blur(np.asarray(im).astype(np.float32) / 255, 1)


def over(a, b):
    t, m = a; T, M = b; near = np.clip(blur(M, 9) * 1.5, 0, 1) * (1 - M); return t * (1 - M) * (1 - near * .85) + T * M, np.maximum(m, M)


def card(cx, cy, w, h, turn, mark=None):
    a = np.radians(turn); u, v = (xx - cx) * np.cos(a) + (yy - cy) * np.sin(a), -(xx - cx) * np.sin(a) + (yy - cy) * np.cos(a); rag = GRAIN * 1.6; e = np.minimum(w / 2 - np.abs(u), h / 2 - np.abs(v)) + rag; m = np.clip(e / 2 + .5, 0, 1)
    paper = np.clip(.86 - .0007 * (u + v) + blur(GRAIN, 5) * .5, .2, 1); field = np.clip((e - 26) / 3, 0, 1); t = strokes(paper, turn + 62, 11) * (1 - field) + field * .05
    if mark is not None: t = np.maximum(t, mark(u, v) * field)
    return t, m


def sword(u, v):
    blade = (np.abs(u) < 24 * np.clip((v + 178) / 60, 0, 1)) & (v < 80) & (v > -178); hilt = (np.abs(v - 90) < 15) & (np.abs(u) < 72); grip = (np.abs(u) < 13) & (v > 88) & (v < 150); end = np.hypot(u, v - 162) < 22
    return np.where(blade, np.where(u < 0, .95, .5), 0) + np.where((hilt | grip | end) & ~blade, .8, 0)


def rises(u, v):
    return np.maximum.reduce([np.clip((26 - np.abs(v - c - np.abs(u) * .8)) / 3, 0, 1) * (np.abs(u) < 92) * (.95 - .0025 * (u + 90)) for c in (-110, -10)])


def shield():
    r = np.hypot(xx - 320, yy - 320) + GRAIN * 1.5; m = np.clip((300 - r) / 2, 0, 1); lit = np.clip(.95 - ((xx - 90) + (yy - 90)) / 760, .12, 1); board = np.floor((xx - 20) / 86); gap = np.abs((xx - 20) % 86 - 43) > 39
    wood = strokes(lit * (.95 + .14 * np.sin(board * 2.4)), 4, 12) * np.where(gap, .1, 1); rim = np.clip((r - 252) / 2, 0, 1); a = np.arctan2(yy - 320, xx - 320); iron = np.clip(.62 - .42 * np.cos(a - .785) * np.where(r > 276, 1, -.7), .08, 1); t = wood * (1 - rim) + iron * rim; t *= 1 - .85 * np.clip(1 - np.abs(r - 250) / 7, 0, 1)
    b = np.hypot(xx - 320, yy - 320); t *= 1 - .8 * np.clip((112 - b) / 12, 0, 1) * (b > 86); dome = np.clip(1.02 - np.hypot(xx - 292, yy - 290) / 112, .05, 1); t = np.where(b < 88, dome, t)
    for i in range(8): x, y = 320 + 276 * np.cos(i * .785 + .39), 320 + 276 * np.sin(i * .785 + .39); q = np.hypot(xx - x, yy - y); t = np.where(q < 13, np.clip(1.1 - np.hypot(xx - x + 4, yy - y + 4) / 14, .1, 1), np.where(q < 18, .04, t))
    return t, m


def curl(x0, y, x1, r, up, wide):
    s = -1 if up else 1; a = np.linspace(0, 4.5, 90); k = np.linspace(1, .5, 90); pts = [(x, y + 7 * np.sin(x / 70)) for x in np.linspace(x0, x1, 120)]; cx, cy = x1, y + 7 * np.sin(x1 / 70) + s * r; pts += [(cx + np.sin(q) * r * z, cy - s * np.cos(q) * r * z) for q, z in zip(a, k)]
    return ribbon(pts, lambda u: wide * (.12 + .88 * np.sin(np.pi * min(1, u * .86 + .1)) ** .8))


def wind():
    m = np.zeros((S, S), np.float32); t = m.copy()
    for o in ((30, 262, 390, 84, True, 27), (90, 345, 500, 74, True, 25), (50, 428, 330, 70, False, 23)): q = curl(*o); t = np.where(q > .4, strokes(np.clip(rounded(q, 9) * 1.5, .25, 1), 84, 10), t); m = np.maximum(m, q)
    return t, m


def swirl():
    m = np.zeros((S, S), np.float32); t = m.copy()
    for j in range(5):
        a = np.linspace(0, 3.6, 170); r = 62 + 232 * (a / 3.6) ** 1.15; q = ribbon([(320 + R * np.cos(A + j * 1.2566), 320 + R * np.sin(A + j * 1.2566)) for A, R in zip(a, r)], lambda u: 5 + 25 * np.sin(np.pi * u) ** .9); t = np.where(q > .4, strokes(np.clip(rounded(q, 9) * 1.5, .25, 1), 40, 10), t); m = np.maximum(m, q)
    return t, np.maximum(m, (np.hypot(xx - 320, yy - 320) < 74).astype(np.float32))


def weight():
    ring = np.clip((26 - np.abs(np.hypot(xx - 320, yy - 150) - 78)) / 2, 0, 1); body = poly([(190, 236), (450, 236), (560, 600), (80, 600)]); lit = np.clip(.95 - ((xx - 100) + (yy - 230)) / 760, .1, 1); return over((np.clip(rounded(ring, 10) * 1.2, .1, 1), ring), (strokes(lit, 20, 13), body))


def page():
    """A black page, torn, with the sign that is on it."""
    t = art('large/tear'); return cut(np.clip(t * 1.25, 0, 1) ** .8, solid(t, .06))


def add(name, one):
    """Puts one more at the end of the sheet that is there: for whoever has not the originals."""
    p = os.path.join(OUT, 'signs.webp'); old = np.asarray(Image.open(p).convert('L')).astype(np.float32) / 255; i = NAMES.index(name) * CELL; a = np.hstack([old[:, :i], np.vstack(one)]); Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(p, 'WEBP', quality=92, method=6); print(a.shape, os.path.getsize(p))


def main(src):
    im = np.asarray(Image.open(os.path.join(src, 'flesh_a.png')).convert('L').crop((440, 400, 440 + S, 400 + S))).astype(np.float32) / 255; one = {}
    def take(name, t, m, **o): one[name] = cut(*plain(t, m, o.pop('soft', 1.6), o.pop('hi', .84), o.pop('gamma', .75)), **o)
    for name, file, o in (('equipment', 'plate_casque', dict(gamma=.62)), ('bag', 'large/purse', {}), ('hand', 'cards/s_palm', dict(turn=180)), ('hood', 'large/hood', dict(gamma=.62))): t = art(file); take(name, t, solid(t), **o)
    t = art('cards/s_ribs'); m = solid(t, .09); m[520:] = 0; t *= np.clip((520 - yy[:, :t.shape[1]]) / 110, 0, 1); take('flesh', t, m, gamma=1.25, soft=1.2); m = blur(poly(ARM), 1); take('arm', swell(im), swell(m), turn=62)
    one['skills'] = cut(*over(over(card(196, 340, 250, 400, -17), card(444, 340, 250, 400, 17)), card(320, 318, 270, 430, 0, sword))); one['level'] = cut(*over(card(235, 350, 330, 470, -9), card(350, 310, 350, 500, 4, rises)))
    for name, fn in (('wind', wind), ('shield', shield), ('swirl', swirl), ('weight', weight)): one[name] = cut(*fn())
    sheet = np.asarray(Image.open(os.path.join(OUT, 'things.webp')).convert('L')).astype(np.float32) / 255; i, C = 20, 112; at = lambda y: sheet[(i // 7) * C + y:(i // 7 + 1) * C + y, (i % 7) * C:(i % 7 + 1) * C]; one['coins'] = cut(at(0), at(sheet.shape[0] // 2))
    bird = np.asarray(Image.open(os.path.join(OUT, 'held_bird.webp')).convert('L')).astype(np.float32) / 255; h, w = bird.shape[0] // 2, bird.shape[1] // 6; one['bird'] = cut(*plain(bird[:h, :w], bird[h:, :w], .5, .9, .6))
    one['page'] = page()
    a = np.vstack([np.hstack([one[n][k] for n in NAMES]) for k in (0, 1)]); p = os.path.join(OUT, 'signs.webp'); Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(p, 'WEBP', quality=84, method=6); print(a.shape, os.path.getsize(p))


if __name__ == '__main__':
    add('page', page()) if sys.argv[1] == '--page' else main(sys.argv[1])
