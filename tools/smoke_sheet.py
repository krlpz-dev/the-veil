#!/usr/bin/env python3
"""The smoke of a fire (src/gfx/fx/drift.js): eight masses of it, thick, black, swollen in lumps that push one another. Nobody painted them: each is a volume, filled, and lit from two sides through its own soot.
   python3 tools/smoke_sheet.py public/assets/env/soot.webp
One picture, 4 x 2 cells. Red: what the night gives it, from the upper left. Green: what a fire under it gives. Alpha: how deep one is in it, from a little way outside to its heart, so that the game can eat into it."""
import sys
from multiprocessing import Pool

import numpy as np
from PIL import Image

N, D = int(sys.argv[2]) if len(sys.argv) > 2 else 256, int(sys.argv[2]) * 7 // 16 if len(sys.argv) > 2 else 112                                                        # texels a side (a second argument: less, to try), texels deep. A cell is 2 x 2, x to the right, y down
# Each mass: (x, y, z, radius) of what it is made of. The wind comes from the left: the head is on the right, thick and round, and the rest hangs behind it in rags.
MASSES = [
    [(.18, -.05, 0, .42), (-.22, .08, .05, .36), (.42, .16, -.05, .28), (-.05, -.3, 0, .27), (-.5, .2, 0, .2), (.1, .32, .1, .24)],
    [(.34, -.12, 0, .36), (-.02, .06, .1, .34), (-.38, .14, 0, .25), (.5, .14, .05, .22), (.12, -.34, -.05, .22), (-.64, .26, 0, .14)],
    [(-.05, 0, 0, .46), (.34, -.18, .1, .28), (.3, .26, 0, .28), (-.42, -.12, 0, .26), (-.34, .3, -.05, .22)],
    [(.42, -.22, 0, .29), (.14, -.02, .06, .32), (-.2, .16, 0, .28), (-.5, .32, 0, .2), (.6, 0, 0, .18), (.0, -.3, 0, .16)],
    [(.46, .04, 0, .25), (.12, -.04, .05, .27), (-.22, .02, 0, .22), (-.5, .1, 0, .16), (-.7, .14, 0, .1), (.3, .2, 0, .15)],
    [(.52, -.1, 0, .2), (.24, .06, 0, .23), (-.08, .0, .05, .2), (-.36, .14, 0, .17), (-.62, .1, 0, .12), (.38, -.24, 0, .12)],
    [(.1, -.2, 0, .3), (.3, .14, .05, .25), (-.24, .1, 0, .24), (-.46, -.2, 0, .15), (.0, .4, 0, .15), (-.56, .3, 0, .12)],
    [(.24, .0, 0, .24), (-.16, -.1, 0, .19), (.5, .16, 0, .14), (-.44, .06, 0, .13), (.02, .22, 0, .14), (-.66, -.06, 0, .08)],
]


def lumps(rng, X, Y, Z, size):
    """How far every point is from the nearest of a crowd of points, about `size` apart: 0 in the middle of a lump, 1 in the creases."""
    px, py, pz = X / size, Y / size, Z / size
    ix, iy, iz = (np.floor(p).astype(np.int32) for p in (px, py, pz))
    crowd = rng.random((64, 64, 64, 3), np.float32) * .9 + .05
    best = np.full(X.shape, 9., np.float32)
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            for c in (-1, 0, 1):
                q = crowd[(ix + a) & 63, (iy + b) & 63, (iz + c) & 63]
                np.minimum(best, (ix + a + q[..., 0] - px) ** 2 + (iy + b + q[..., 1] - py) ** 2 + (iz + c + q[..., 2] - pz) ** 2, out=best)
    return np.sqrt(best)


def soft(rng, X, Y, Z, size):
    """Smooth noise, -1 to 1, `size` from one hill to the next."""
    p = [X / size, Y / size, Z / size]; i = [np.floor(q).astype(np.int32) for q in p]; f = [(q - k) for q, k in zip(p, i)]; f = [q * q * (3 - 2 * q) for q in f]
    g = rng.random((64, 64, 64), np.float32) * 2 - 1; out = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                out = out + g[(i[0] + a) & 63, (i[1] + b) & 63, (i[2] + c) & 63] * (f[0] if a else 1 - f[0]) * (f[1] if b else 1 - f[1]) * (f[2] if c else 1 - f[2])
    return out


def slide(T, x, z):
    """The light one row further: it goes sideways, and spreads a little."""
    for k, axis in ((x, 0), (z, 1)):
        n = int(np.floor(k)); f = k - n
        T = np.roll(T, n, axis) * (1 - f) + np.roll(T, n + 1, axis) * f
    return T * .9 + .05 * (np.roll(T, 1, 0) + np.roll(T, -1, 0))


def through(rho, x, z, thick):
    """What is left of a light that comes from above, once it has gone through the soot. rho: y, x, z."""
    T = np.ones(rho.shape[1:], np.float32); out = np.empty_like(rho)
    for y in range(rho.shape[0]):
        out[y] = T; T = slide(T * np.exp(-rho[y] * thick), x, z); T[0] = T[-1] = 1
    return out


def mass(n):
    rng = np.random.default_rng(1200 + n)
    y, x, z = np.meshgrid(np.linspace(-1, 1, N, dtype=np.float32), np.linspace(-1, 1, N, dtype=np.float32), np.linspace(-.5, .5, D, dtype=np.float32) * D / N * 2, indexing='ij')
    far = 20 + n * 7                                                   # the crowd is nowhere near its own edge
    X, Y, Z = x + far, y + far, z + far
    u, v = soft(rng, X, Y, Z, .42), soft(rng, X, Y, Z, .42); u2, v2 = soft(rng, X, Y, Z, .13), soft(rng, X, Y, Z, .13)      # the air it is thrown into turns, and turns it
    X, Y = (X + u * .13 + u2 * .035) * .74, Y + v * .13 + v2 * .035 + (X - far) * .22                 # and the wind draws it out
    a, b, c = lumps(rng, X, Y, Z, .40), lumps(rng, X, Y, Z, .19), lumps(rng, X, Y, Z, .085)
    grit = soft(rng, X, Y, Z, .045)
    s = np.zeros_like(x)
    for (p, q, w, r) in MASSES[n]:
        s += np.exp(-9 * (np.sqrt((x + u * .1 - p * .92 + .04) ** 2 + (y + v * .1 - q * 1.15) ** 2 + (z - w) ** 2) - r * 1.2))
    s = -np.log(s + 1e-9) / 9                                          # metres to the skin of it
    s += (a - .42) * .34 + (b - .45) * .13 + (c - .45) * .045 + grit * .012
    tail = np.clip(-x * .9 - .05, 0, 1)                                 # behind, it comes apart
    s += tail * (v * .30 + u2 * .16 + v2 * .16 + a * .2 + .02)
    edge = np.clip(1 - np.maximum(np.abs(x), np.abs(y)), 0, 1); s += np.clip(.36 - edge, 0, 1) ** 2 * 7
    rho = np.clip(-s / (.09 + .12 * tail), 0, 1) * (1 - .5 * tail)
    night, fire = through(rho, .55, -.5, .16), through(rho[::-1], .1, -.35, .10)[::-1]
    left, lit, low = np.ones((N, N), np.float32), np.zeros((N, N), np.float32), np.zeros((N, N), np.float32)
    for k in range(D - 1, -1, -1):                                     # from us, inwards
        o = 1 - np.exp(-rho[..., k] * .22); lit += left * o * night[..., k]; low += left * o * fire[..., k]; left *= 1 - o
    full = np.maximum(1 - left, 1e-3)
    return lit / full, low / full, np.clip(.25 - s.min(2) * 1.7, 0, 1)        # a quarter is its skin: less is the air round it, more is how deep it is


if __name__ == '__main__':
    out = sys.argv[1]
    with Pool(3) as pool:
        cells = pool.map(mass, range(8), 1)
    sheet = np.zeros((N * 2, N * 4, 4), np.uint8)
    for i, (lit, low, a) in enumerate(cells):
        y, x = i // 4 * N, i % 4 * N
        for k, v in enumerate((lit / .8, low / .8, lit / .8, a)):
            sheet[y:y + N, x:x + N, k] = np.clip(v, 0, 1) * 255
    Image.fromarray(sheet).save(out, quality=88, method=6, exact=True)
