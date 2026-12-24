"""The bank of smoke one walks through to get out of a burnt village (src/gfx/fx/post.js): python3 tools/smoke.py public/assets/env

A wall of billows, built in volume and looked at from the front. It repeats itself both ways, so that it covers any screen.
Red: the light that falls on it from above. Green: how far it bulges towards us, as many points at every height, so that a share of it can be asked for. Blue: the light of a fire that is under it.
"""
import sys

import cv2
import numpy as np
from scipy.spatial import cKDTree

N, DEPTH, CELLS, BASE = 1024, 128, 5, 128                       # pixels of the picture, slices through it, billows across it, points of the volume they all come from
SIZES = [0.5, 0.235, 0.115, 0.058, 0.028, 0.012]               # how much each size of billow counts, the largest first: every one is half as wide as the one before
DEEP, SWELL, FROM, SOFT, THICK, WARP = 0.45, 0.17, 0.985, 0.27, 14.0, 0.055
LEAN = (-0.9, -1.6)                                             # where the light comes from: how far it goes aside and up while it goes one step in


def billows(n, cells, seed):
    """Round lumps, side by side, in a volume that repeats itself three ways."""
    rng = np.random.default_rng(seed)
    at = np.stack(np.meshgrid(*[np.arange(cells)] * 3, indexing='ij'), -1).reshape(-1, 3)
    tree, a = cKDTree((at + rng.random(at.shape)) / cells, boxsize=1.0), (np.arange(n) + 0.5) / n
    d, _ = tree.query(np.stack(np.meshgrid(a, a, a, indexing='ij'), -1).reshape(-1, 3), workers=-1)
    return (1 - np.clip(d * cells, 0, 1) ** 2).reshape(n, n, n).astype(np.float32)


def widen(tile, size):
    """The same tile, larger or smaller, still without a seam."""
    n, k = tile.shape[0], size / tile.shape[0]
    pad = 4 if k >= 1 else int(np.ceil(4 / k))
    pad = int(np.ceil(pad * k) / k) if k < 1 else pad
    side = round((n + 2 * pad) * k)
    big = cv2.resize(np.pad(tile, pad, mode='wrap'), (side, side), interpolation=cv2.INTER_CUBIC if k >= 1 else cv2.INTER_AREA)
    o = round(pad * k)
    return big[o:o + size, o:o + size]


def soft(cells, seed):
    g = widen(np.random.default_rng(seed).random((cells * 4, cells * 4)).astype(np.float32).reshape(cells * 4, -1)[::4, ::4], N)
    return g * 2 - 1


def clouds(seed):
    return soft(4, seed) * 0.6 + soft(8, seed + 1) * 0.3 + soft(16, seed + 2) * 0.12


def main(out):
    volume = billows(BASE, CELLS, 3)

    def slice_(z, fold):
        u = (z * fold * BASE) % BASE
        i, w = int(u), np.float32(u % 1)
        return np.tile(widen(volume[i] * (1 - w) + volume[(i + 1) % BASE] * w, N // fold), (fold, fold))

    y, x = np.mgrid[0:N, 0:N].astype(np.float32)
    ax, ay, bx, by = (clouds(s) * np.float32(WARP * N) for s in (11, 21, 41, 51))
    wide = soft(2, 31) * 0.5 + soft(4, 32) * 0.5                # the bank itself bulges and hollows
    step, whole = DEEP / DEPTH, np.ones((N, N), np.float32)
    dx, dy = (round(k * step * N) for k in LEAN)
    seen, near, back, under, through = (whole.copy() for _ in range(5))
    moon, fire, high = (np.zeros((N, N), np.float32) for _ in range(3))
    for k in range(DEPTH):
        z = (k + 0.5) / DEPTH
        c, s = np.float32(np.cos(z * DEEP * 9)), np.float32(np.sin(z * DEEP * 9))
        d = sum(np.float32(a) * slice_(z * DEEP + 0.37 * i, 2 ** i) for i, a in enumerate(SIZES))
        d = cv2.remap(d, (x + ax * c + bx * s) % N, (y + ay * c + by * s) % N, cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)
        rho = np.clip((d + z + wide * SWELL - FROM) / SOFT, 0, 1) * np.float32(step * 12 * THICK)
        near, back = (np.roll(a, (-dy, -dx), (0, 1)) for a in (near, back))
        under, through = (np.roll(a, (dy, dx), (0, 1)) for a in (under, through))
        kept = np.exp(-rho)
        here = seen * (1 - kept)
        moon += here * np.maximum(near, 0.7 * back)             # what goes through a cloud scatters: its shadows are never black
        fire += here * np.maximum(under, 0.7 * through)
        high += here * np.float32(1 - z)
        seen *= kept
        near *= np.exp(-0.55 * rho)
        back *= np.exp(-0.13 * rho)
        under *= np.exp(-0.55 * rho)
        through *= np.exp(-0.13 * rho)

    def full(a):
        lo, hi = np.percentile(a[::4, ::4], (0.3, 99.7))
        return np.clip((a - lo) / (hi - lo), 0, 1)

    edges = np.quantile(high[::2, ::2], np.linspace(0, 1, 257))
    share = np.interp(high.ravel(), edges, np.linspace(0, 1, 257)).reshape(N, N)
    picture = np.dstack([full(fire), share, full(moon)])       # cv2 writes blue first
    cv2.imwrite(f'{out}/smoke.webp', (picture * 255 + 0.5).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 82])


main(sys.argv[1])
