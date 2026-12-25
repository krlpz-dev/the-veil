"""The sheet of water one leaves the strand through (src/gfx/fx/post.js): python3 tools/ebb.py public/assets/env

What the last wave carries on its back when it comes over flat sand, in a square that repeats itself both ways. The camera looks down on it at an angle, so everything in it is wider than it is high.
Red: the lace of foam, the thick threads whiter than the thin ones, so that it can be worn away. Green: how high the water stands in its small ripples. Blue: the little valleys the water leaves in the sand when it runs back.
"""
import sys

import cv2
import numpy as np
from scipy.spatial import cKDTree

N, SEED, FLAT = 1024, 11, 0.62                                  # pixels; how much what lies on the ground is flattened by the way we look at it


def noise(rng, across, down, slope=1.6, sizes=5):
    """Clouds that repeat themselves both ways: how many of the largest across and down, how fast the small ones fade."""
    fx, fy = np.meshgrid(np.fft.rfftfreq(N) * N, np.fft.fftfreq(N) * N)
    f = np.sqrt((fx / across) ** 2 + (fy / down) ** 2)
    a = np.fft.irfft2(np.fft.rfft2(rng.standard_normal((N, N))) * np.where(f < 2 ** sizes, (.35 + f * f) ** (-slope / 2 - .5), 0) * (f > 0), s=(N, N)).astype(np.float32)
    return a / a.std()


def net(rng, cells, x, y):
    """Foam gathers where two cells of water meet: how near one is to such a line, and to the corners where three of them do. In cells."""
    rows = max(2, round(cells / FLAT))
    q = np.stack(np.meshgrid(np.arange(cells), np.arange(rows)), -1).reshape(-1, 2) + .5 + rng.uniform(-.46, .46, (cells * rows, 2))
    q[:, 0] += .5 * (np.floor(q[:, 1]) % 2)
    q = q % [cells, rows]
    all_ = np.concatenate([q + [i * cells, j * rows] for i in (-1, 0, 1) for j in (-1, 0, 1)])
    d, _ = cKDTree(all_).query(np.stack([x * cells % cells, y * rows % rows], -1).reshape(-1, 2).astype(np.float32), k=3, workers=4)
    d = d.reshape(N, N, 3).astype(np.float32)
    return d[..., 1] - d[..., 0], d[..., 2] - d[..., 0]


def main(out):
    rng = np.random.default_rng(SEED)
    y, x = np.mgrid[0:N, 0:N].astype(np.float32) / N
    # the water drags the threads about
    wx, wy = noise(rng, 5, 7), noise(rng, 5, 7)
    fine = noise(rng, 26, 40, 1.2, 4)
    lace = np.zeros((N, N), np.float32)
    for cells, wide, much, drag in ((7, .070, 1, .017), (15, .085, .74, .009), (34, .12, .46, .004)):
        line, corner = net(rng, cells, x + wx * drag, y + wy * drag * FLAT)
        thick = np.clip(.55 + .45 * noise(rng, cells * .8, cells * 1.2), .12, 1.6) * wide
        web = np.exp(-(line / thick) ** 2) * .82 + np.exp(-(corner / (thick * 2.6)) ** 2) * .42
        gone = np.clip(.62 + .55 * noise(rng, 4, 6), 0, 1)                                   # there are places where it has already come apart
        lace = np.maximum(lace, web * much * (gone if cells > 7 else .55 + .45 * gone))
    lace = np.clip(lace * (1 + .22 * fine), 0, 1)
    # small bubbles, in the threads and around them
    dots = np.clip(noise(rng, 150, 220, .4, 2) - 1.5, 0, 1)
    lace = np.clip(lace + dots * cv2.GaussianBlur(lace, (0, 0), 7) * 1.1, 0, 1)

    # ripples: long and low, one behind the other, and shorter ones that cross them
    a = np.sin(2 * np.pi * (9 * y + .30 * wx + .16 * noise(rng, 4, 9))) + .6 * np.sin(2 * np.pi * (17 * y + 2 * x + .34 * wy)) + .5 * np.sin(2 * np.pi * (19 * y - 3 * x + .30 * wx))
    high = a / a.std() * .75 + noise(rng, 14, 34, 1.4, 4) * .8
    # valleys: threads that part and meet again, all of them the way the water runs
    v = [1 - np.abs(noise(rng, across, down, 1.7, 3)) * 1.5 for across, down in ((17, 4), (31, 7))]
    vales = np.clip(np.maximum(v[0], v[1] * .8), 0, 1) ** 2.2

    even = lambda b: np.clip((b - np.percentile(b, .5)) / (np.percentile(b, 99.5) - np.percentile(b, .5)), 0, 1)
    img = (np.dstack([even(vales), even(high), lace]) * 255 + .5).astype(np.uint8)
    cv2.imwrite(out + '/ebb.webp', img, [cv2.IMWRITE_WEBP_QUALITY, 72])


if __name__ == '__main__':
    main(sys.argv[1])
