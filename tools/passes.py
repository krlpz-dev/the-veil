"""What goes past the picture between two places of the camp and of the park (src/gfx/fx/post.js): python3 -I tools/passes.py public/assets/env

banner.webp: the cloth of a banner, close enough to see how it was woven. It repeats itself both ways. Red: its threads, what has faded, what has run. Green: its folds. Blue: where it has holes.
thicket.webp: a hedge, close enough to be in it (hedge.webp, made by tools/env_grounds.py). Red: its leaves. Green: how far each of them stands out. Blue: the light on them.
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


if __name__ == '__main__':
    banner(sys.argv[1])
    thicket(sys.argv[1])
