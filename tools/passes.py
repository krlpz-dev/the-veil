"""What goes past the picture between two places of the camp, of the park, of the town and of the abbey (src/gfx/fx/post.js): python3 -I tools/passes.py public/assets/env

banner.webp: the cloth of a banner, close enough to see how it was woven. It repeats itself both ways. Red: its threads, what has faded, what has run. Green: its folds. Blue: where it has holes.
thicket.webp: a hedge, close enough to be in it (hedge.webp, made by tools/env_grounds.py). Red: its leaves. Green: how far each of them stands out. Blue: the light on them.
shutters.webp: the boards of a shutter, seen from inside. Red: the wood. Green: where one board ends and the next begins. Blue: how worn it is.
pages.webp: one page out of a book, burnt on one side. Red: the paper. Green: what is written on it. Blue: what is left of it.
"""
import sys

import cv2
import numpy as np

SIZE = 512
rng = np.random.default_rng(7)


def soft(a, s, t=None):
    """Blurred, still without a seam."""
    t = s if t is None else t
    p = min(int(3 * max(s, t)) + 1, SIZE - 1)
    b = cv2.GaussianBlur(np.pad(a, p, mode='wrap'), (0, 0), sigmaX=s, sigmaY=t)
    return b[p:-p, p:-p]


def even(a, low=1, high=99):
    a, b = np.percentile(a, low), np.percentile(a, high)
    return a, b


def part(a, low=1, high=99):
    lo, hi = even(a, low, high)
    return np.clip((a - lo) / (hi - lo), 0, 1)


def noise(s, t=None):
    return part(soft(rng.standard_normal((SIZE, SIZE)).astype(np.float32), s, t))


def save(path, r, g, b, q=64):
    cv2.imwrite(path, (np.dstack([b, g, r]) * 255 + .5).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, q])


def banner(out):
    y, x = np.mgrid[0:SIZE, 0:SIZE].astype(np.float32)
    over = np.sin(x * np.pi / 2) * np.sin(y * np.pi / 2)                        # a thread over, a thread under
    warp, weft = noise(.6, 26), noise(26, .6)
    thread = .5 + .16 * over + .42 * (warp - .5) + .36 * (weft - .5)
    faded, ran = noise(34), noise(5, 48)
    red = part(thread * (.55 + .5 * faded) - .34 * np.clip(ran - .58, 0, 1) * 2, .5, 99.5)
    green = part(noise(16, 90) * .7 + noise(7, 50) * .3)
    holes = part(noise(9, 13) * .75 + noise(2.2, 3.2) * .25, .1, 99.9)
    save(out + '/banner.webp', red, green, holes)


def thicket(out):
    paint = cv2.resize(cv2.imread(out + '/hedge.webp')[:680, :680].astype(np.float32) / 255, (SIZE, SIZE), interpolation=cv2.INTER_AREA)
    relief = cv2.resize(cv2.imread(out + '/hedge_n.webp')[:680, :680, ::-1].astype(np.float32) / 255, (SIZE, SIZE), interpolation=cv2.INTER_AREA)
    k = 40                                                                      # a piece of the tile, closed upon itself
    w = np.linspace(0, 1, k)

    def close(a):
        for _ in range(2):
            a = a.copy()
            m = (a[:, :k] * w + a[:, -k:] * (1 - w))
            a[:, :k] = m
            a = np.roll(a[:, :SIZE - k], 0, 1)
            a = cv2.resize(a, (SIZE, SIZE), interpolation=cv2.INTER_AREA).T
        return a
    grey, high, up = close(paint.mean(-1)), close(relief[..., 2]), close(relief[..., 1])
    save(out + '/thicket.webp', part(grey, 1, 99.5), part(high), part(up))



def shutters(out):
    y, x = np.mgrid[0:SIZE, 0:SIZE].astype(np.float32)
    wide = SIZE / 4                                                             # four boards to the tile
    n = np.floor(x / wide).astype(int) % 4
    grain, long = np.empty((SIZE, SIZE), np.float32), noise(2.4, 60)
    for i in range(4):                                                          # each of them out of another part of the tree
        fine = np.roll(noise(.9, 40) * .55 + noise(3.2, 90) * .45, i * 97, 0)
        grain[n == i] = (fine * rng.uniform(.7, 1) + rng.uniform(0, .22))[n == i]
    edge = np.minimum(x % wide, wide - x % wide) + (noise(1.5, 22) - .5) * 3
    seam = 1 - np.clip(edge / 5, 0, 1)
    save(out + '/shutters.webp', part(grain * .8 + long * .2), seam, part(noise(14, 30) * .6 + noise(3, 9) * .4))


def pages(out):
    y, x = (np.mgrid[0:SIZE, 0:SIZE].astype(np.float32) + .5) / SIZE
    paper = part(noise(1.2) * .25 + noise(26) * .5 + noise(7) * .25) * .5 + .5
    ink = np.zeros((SIZE, SIZE), np.float32)
    for i in range(17):                                                         # lines of a small hand, of words of any length
        row, at, end = .13 + i * .044, .16, .84 if i % 6 != 5 else .5
        while at < end:
            long = min(rng.uniform(.03, .11), end - at)
            tall = .010 + .004 * np.sin(x * 260 + i) * np.sin(x * 97 + i * 3)
            ink = np.maximum(ink, ((np.abs(y - row) < tall) & (x > at) & (x < at + long)) * (.55 + .45 * noise(1.1)))
            at += long + .016
    rim = np.minimum(np.minimum(x, 1 - x), np.minimum(y, 1 - y))
    burnt = np.minimum(rim * 5, (1.12 - x * .75 - y * .62) * 1.5) + (noise(18) - .5) * .5 + (noise(4) - .5) * .16
    save(out + '/pages.webp', paper, cv2.GaussianBlur(ink.astype(np.float32), (0, 0), .7), np.clip(burnt * 1.6, 0, 1) * (rim > .012))


if __name__ == '__main__':
    banner(sys.argv[1])
    thicket(sys.argv[1])
    shutters(sys.argv[1])
    pages(sys.argv[1])
