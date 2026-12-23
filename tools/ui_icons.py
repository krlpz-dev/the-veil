#!/usr/bin/env python3
"""The stone of the beginning: a block of black glass broken in two, with an eye in it, and the crack is what the eye looks through.

    python3 tools/ui_icons.py STONE.png CUT.png public        [--look DIR]

STONE.png: the painted stone. CUT.png: the same with nothing behind it.
Writes the icon of the game at every size a phone or a browser asks for (public/icons. A phone that has the game already only takes a new icon when its name in
manifest.webmanifest is new), and the two halves the page shows while the game comes
(public/assets/ui/eye.webp: the left half, then the right one, a dot for a pixel. See src/eye.js).

night.png is what an Android phone shows while it opens the installed game: nothing. The phone has no other way to ask for it than the size of the icon: 83 dp for the home screen,
128 dp for that picture, and the smallest `maskable` one that is large enough. So the two of them share the sizes in manifest.webmanifest, each one a dot apart from the other, and
tests/icons.test.js looks at what comes out of it on every screen. A computer would take the black one for the icon: it reads manifest.desk.webmanifest."""
import base64
import io
import os
import sys
import cv2
import numpy as np
from PIL import Image

INKS = np.array([[0, 0, 0], [31, 50, 50], [92, 118, 108], [206, 200, 176], [246, 244, 232]], np.uint8)          # those of the Lady, src/ui/vapour.js
BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]])
SIDE = 2048                                                                                                     # everything below is measured in a stone this large
EYE, WIDE, CRACK = (987, 954), (639, 549), (987, 15)                                                            # its middle; how far its lids go; where the crack is, and half its width where the eye is
UP = [(212, 463), (250, 424), (300, 394), (350, 374), (410, 358), (470, 349), (545, 356), (600, 374), (650, 399), (700, 434), (766, 479)]        # the edge of the lids, in thousandths
LOW = [(738, 487), (690, 515), (640, 545), (570, 569), (500, 578), (440, 578), (380, 562), (330, 538), (280, 505), (238, 474)]
WET = ((372, 405), (66, 40), -28)                                                                               # a glint the painter left on it. Glass this old has none
HALF = 166                                                                                                      # dots of the stone while the game comes


def soft(a, s):
    return cv2.GaussianBlur(np.asarray(a, np.float32), (0, 0), s)


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def look(g):
    """What is between the lids: splinters of glass stand all round the crack, darkest against it."""
    K, rng = SIDE / 1000, np.random.default_rng(6)
    m, wet = np.zeros_like(g), np.zeros_like(g)
    cv2.fillPoly(m, [np.int32(np.array(UP + LOW) * K)], 255)
    (x, y), (a, b), turn = WET
    cv2.ellipse(wet, (int(x * K), int(y * K)), (int(a * K), int(b * K)), turn, 0, 360, 255, -1)
    dry = cv2.inpaint(cv2.resize(g, (512, 512), interpolation=cv2.INTER_AREA), (cv2.resize(wet, (512, 512)) > 90).astype(np.uint8), 5, cv2.INPAINT_TELEA)
    dry, g, m, wet = cv2.resize(dry, (SIDE, SIDE), interpolation=cv2.INTER_CUBIC) / 255., g / 255., soft(m, 5) / 255, soft(wet, 6) / 255
    g = g * (1 - wet) + dry * wet
    yy, xx = np.mgrid[0:SIDE, 0:SIDE].astype(np.float32)
    dx, dy = (xx - 482 * K) / K, (yy - 466 * K) / K
    r, a = np.hypot(dx, dy * 1.12), (np.arctan2(dy, dx) + np.pi) / (2 * np.pi)
    wave = cv2.resize(rng.standard_normal((24, 24)).astype(np.float32), (SIDE, SIDE), interpolation=cv2.INTER_CUBIC)
    rays = [np.interp(a * n, np.arange(n + 1), np.r_[rng.random(n), 0]) for n in (720, 300, 90)]
    gap = np.abs(dx) - 15 * np.sqrt(np.clip(1 - (dy / 118) ** 2, 0, 1))                                         # from the edge of the crack
    saw, reach = (r / 31 + wave * .16) % 1, 150 + 45 * rays[2]
    ring = np.clip(1 - saw * 1.5, 0, 1) ** 2.4 * np.clip(saw / .05, 0, 1)
    iris = np.clip((rays[0] * .5 + rays[1] * .65 - .34) * 2.1, 0, 1) * np.clip((reach - r) / 40, 0, 1) * (.34 + .66 * np.clip((r - 22) / 45, 0, 1)) * (.70 + .5 * np.exp(-((r - 62) / 30) ** 2))
    iris += .10 * np.clip((reach - r) / 30, 0, 1) + ring * .42 * np.clip((r - 190) / 30, 0, 1)
    ball = np.clip(.22 * g + iris * (.70 + .30 * np.clip(-(dx * .6 + dy * .8) / 150, -1, 1)) + .55 * np.exp(-np.maximum(gap, 0) / 7) * np.clip(1 - np.abs(dy) / 118, 0, 1), 0, 1) * np.clip(gap / 3.2, 0, 1)
    return np.clip(g * (1 - m) + ball * (.25 + .75 * np.clip(soft(m, 16) * 1.9 - .75, 0, 1)) * m, 0, 1)


def glass(g):
    """Broken glass, not granite: the specks go, each plane has one tone, and the edges catch the light."""
    q = cv2.resize((g * 255).astype(np.uint8), (1024, 1024), interpolation=cv2.INTER_AREA)
    a = cv2.medianBlur(q, 17)
    for _ in range(4):
        a = cv2.bilateralFilter(a, 11, 22, 9)
    q, a = q / np.float32(255), a / np.float32(255)
    gx, gy = cv2.Sobel(soft(a, 1.2), cv2.CV_32F, 1, 0, ksize=3), cv2.Sobel(soft(a, 1.2), cv2.CV_32F, 0, 1, ksize=3)
    step = np.clip(np.hypot(gx, gy) * 1.6 - .10, 0, 1)
    thin = np.clip(soft(q, 1.0) - soft(q, 7) - .08, 0, 1) * 2.2
    return cv2.resize(np.clip(a ** 1.35 * .74 + np.minimum(thin, soft(step, 2.2) * 3.2) * .95 + step * .10, 0, 1), g.shape[::-1], interpolation=cv2.INTER_LINEAR)


class Stone:
    def __init__(self, stone, cut):
        g = look(cv2.resize(cv2.imread(stone, 0), (SIDE, SIDE), interpolation=cv2.INTER_LANCZOS4))
        m = cv2.resize(cv2.imread(cut, cv2.IMREAD_UNCHANGED)[..., 3], (SIDE, SIDE), interpolation=cv2.INTER_LINEAR) / np.float32(255)
        n, lab, st, _ = cv2.connectedComponentsWithStats((m > .35).astype(np.uint8))                            # two halves and nothing else
        m *= soft(np.isin(lab, [i for i in range(1, n) if st[i][4] > .25 * st[1:, 4].max()]), 1.2)
        y, x = np.mgrid[0:SIDE, 0:SIDE].astype(np.float32)
        self.eye = np.clip((1.02 - np.hypot((x - EYE[0]) / WIDE[0], (y - EYE[1]) / WIDE[1])) / .05, 0, 1)        # it keeps the cuts of the engraver
        g = np.clip((g - .07) / .86, 0, 1)
        self.g, self.m = g + (glass(g) - g) * (1 - self.eye), m
        ys, xs = np.where(m > .5)
        self.box = (xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2, max(xs.max() - xs.min(), ys.max() - ys.min())

    def square(self, a, n, room):
        """n x n: the stone takes `room` of it."""
        cx, cy, side = self.box
        k = n * room / side
        return cv2.warpAffine(soft(a, max(.3, .42 / k)), np.float32([[k, 0, n / 2 - cx * k], [0, k, n / 2 - cy * k]]), (n, n), flags=cv2.INTER_LINEAR)

    def tones(self, n, room=.90, fall=.34, clear=0.):
        """n x n tones, 0..1. clear: how much is given to the eye and taken from the stone, for the small ones."""
        N = n * 2
        v, m, eye = self.square(self.g * np.clip(self.m * 1.1 - .1, 0, 1), N, room), self.square(self.m, N, room), self.square(self.eye, N, room)
        y, x = (np.mgrid[0:N, 0:N] + .5) / N - .5
        v = np.clip(np.clip(v + (v - soft(v, N / 26)) * .40, 0, 1) ** 1.35 * 1.22, 0, 1) * (1 - fall * np.clip(x * .62 + y * .78 + .42, 0, 1) ** 1.3 * (1 - .75 * eye))
        b = soft(m, N * .010)                                                                                    # a colder light behind it, on its right: one sees all of its shape
        edge = np.clip(-(cv2.Sobel(b, cv2.CV_32F, 1, 0, ksize=3) * .9 + cv2.Sobel(b, cv2.CV_32F, 0, 1, ksize=3) * .36), 0, None)
        edge *= smooth(.30, .40, np.hypot(x, y) / room) * (x > 0) / max(edge.max(), 1e-6)
        rough = soft(np.random.default_rng(2).standard_normal((N, N)), N / 60)
        v = np.maximum(v, edge * np.clip(.62 + rough / rough.std() * .26, .12, 1) * .62 * smooth(-.05, .30, x / room))
        v = v * (1 + clear * .7 * eye) * (1 - clear * .35 * (1 - eye))
        half = lambda a: cv2.resize(a.astype(np.float32), (n, n), interpolation=cv2.INTER_AREA)
        v = half(v)
        return np.clip(v + (v - soft(v, 1.1)) * .8, 0, 1) * np.clip(half(m) * 1.4, 0, 1)

    def crack(self, n, room):
        """Where the right half begins, for each row of dots."""
        far = np.abs(np.arange(n) - (n / 2 + (CRACK[0] - self.box[0]) * n * room / self.box[2]))
        return np.argmin(self.square(self.g * self.m, n, room) + far * .03 + (far > n * .035) * 9, 1)


def dots(v, k):
    """The print: k pixels a dot, five inks."""
    n = v.shape[0]
    y, x = np.mgrid[0:n, 0:n]
    t = np.clip(v, 0, 1) * 4
    f = np.minimum(np.floor(t), 3)
    return Image.fromarray(INKS[(f + (t - f > (BAYER[y & 3, x & 3] + .5) / 16)).astype(int)].repeat(k, 0).repeat(k, 1))


def plain(v):
    """Too small for dots: the same tones, without a screen."""
    t = np.clip(v, 0, 1)[..., None] * 4
    f = np.minimum(np.floor(t), 3).astype(int)[..., 0]
    return Image.fromarray((INKS[f] + (INKS[f + 1].astype(np.float32) - INKS[f]) * (t - f[..., None]) + .5).astype(np.uint8))


def main(stone, cut, out, *more):
    s = Stone(stone, cut)
    os.makedirs(os.path.join(out, 'icons'), exist_ok=True)
    pics = {'eye-512': dots(s.tones(128, .92, clear=.15), 4), 'eye-192': dots(s.tones(96, .94, clear=.25), 2), 'eye-180': dots(s.tones(90, .92, clear=.25), 2),
            'eye-maskable-512': dots(s.tones(128, .78, clear=.25), 4), 'eye-32': plain(s.tones(32, 1., clear=.6))}
    for name, im in pics.items():
        im.save(os.path.join(out, 'icons', name + '.png'), optimize=True)
    Image.new('L', (512, 512), 0).save(os.path.join(out, 'icons', 'night.png'), optimize=True)
    b = io.BytesIO()
    dots(s.tones(64, 1., clear=.5), 1).save(b, 'PNG', optimize=True)
    open(os.path.join(out, 'icons', 'eye.svg'), 'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><image width="64" height="64" style="image-rendering:pixelated" href="data:image/png;base64,{base64.b64encode(b.getvalue()).decode()}"/></svg>\n')
    v, at, x = s.tones(HALF, .985), s.crack(HALF, .985)[:, None], np.arange(HALF)[None]
    halves = Image.fromarray((np.hstack([v * (x < at), v * (x >= at)]) * 255 + .5).astype(np.uint8))
    halves.save(os.path.join(out, 'assets', 'ui', 'eye.webp'), quality=80, method=6)
    if more:
        d = more[-1]
        for name, im in pics.items():
            im.save(os.path.join(d, name + '.png'))
        w = np.asarray(Image.open(os.path.join(out, 'assets', 'ui', 'eye.webp')).convert('L')) / 255.
        im = Image.new('RGB', (HALF * 8, HALF * 4))
        for i in (0, 1):
            im.paste(dots(w[:, i * HALF:(i + 1) * HALF], 4), (i * HALF * 4, 0))
        im.save(os.path.join(d, 'halves.png'))


if __name__ == '__main__':
    main(*sys.argv[1:])
