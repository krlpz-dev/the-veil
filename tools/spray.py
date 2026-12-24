"""The spray the wind throws over the edge of the cliffs (src/gfx/fx/post.js): python3 tools/spray.py public/assets/env

Mist that the wind really blows, for a few seconds, in a box that repeats itself both ways so that it covers any screen: it is drawn out from left to right, torn, and curls where it slows down.
What it was a moment before lies behind what it is now, which gives it a depth, and the light goes through all of it from the upper left.
Red: that light. Green: how thick it is, as many points at every thickness, so that a share of it can be asked for.
"""
import sys

import cv2
import numpy as np

N, M, SEED = 1024, 512, 5                                      # pixels of the picture, of the box the wind blows in
JETS, WHIRLS, LUMPS = 1.5, 1.0, (3, 7)                          # how strong the wind is from one height to the other, and what turns on itself in it; lumps of mist in the box at the start, across and from top to bottom
BLOWS, HOP, SLICES = 84, 2.6, 44                              # steps of the wind, pixels the fastest of it goes in one, how many of the last ones make the depth
THICK, TOWARDS = 3.4, (-1.5, -2.1)                              # how fast the light dies in it; pixels aside and up, one slice nearer to us


def lumps(rng, across, down, sizes=5):
    """Clouds that repeat themselves both ways, from the largest lumps to the smallest."""
    fx, fy = np.meshgrid(np.fft.rfftfreq(M) * M, np.fft.fftfreq(M) * M)
    f = np.sqrt((fx / across) ** 2 + (fy / down) ** 2)
    a = np.fft.irfft2(np.fft.rfft2(rng.standard_normal((M, M))) * np.where(f < 2 ** sizes, (1 + f * f) ** -1.25, 0) * (f > 0), s=(M, M)).astype(np.float32)
    return a / a.std()


def main(out):
    rng, (y, x) = np.random.default_rng(SEED), np.mgrid[0:M, 0:M].astype(np.float32)
    fx, fy = np.meshgrid(np.fft.rfftfreq(M) * 2 * np.pi, np.fft.fftfreq(M) * 2 * np.pi)
    f2 = fx * fx + fy * fy
    f2[0, 0] = 1
    at = lambda a, px, py: cv2.remap(np.pad(a, 8, mode='wrap'), px % M + 8, py % M + 8, cv2.INTER_CUBIC)

    def wind(turn):
        flow = np.fft.rfft2(turn) / f2
        flow[0, 0] = 0
        return np.fft.irfft2(1j * fy * flow, s=(M, M)).astype(np.float32), np.fft.irfft2(-1j * fx * flow, s=(M, M)).astype(np.float32)

    h = 2 * np.pi * y / M
    jets = np.sin(h * 2 + 0.6) + 0.7 * np.sin(h * 3 + 2.1) + 0.5 * np.sin(h * 5 + 4.0)
    turn = JETS * jets / jets.std() + WHIRLS * lumps(rng, 5, 7, 3)
    mist, slices = lumps(rng, *LUMPS), []
    for i in range(BLOWS):
        vx, vy = wind(turn)
        dt = HOP / np.percentile(np.hypot(vx, vy), 99)
        mx, my = x - vx * dt / 2, y - vy * dt / 2
        px, py = x - at(vx, mx, my) * dt, y - at(vy, mx, my) * dt
        turn, mist = at(turn, px, py), at(mist, px, py)
        if i >= BLOWS - SLICES:
            slices.append(mist)

    # through it, from the front to the back
    seen, toward, back = (np.ones((M, M), np.float32) for _ in range(3))
    light, deep = np.zeros((M, M), np.float32), np.zeros((M, M), np.float32)
    dx, dy = TOWARDS
    for k, a in enumerate(reversed(slices)):
        rho = np.log1p(np.exp((a * 0.8 + 0.7 * (k / SLICES - 0.5)) * 2.2)) / 2.2 * np.float32(THICK / SLICES)                # never quite nothing: there is a haze everywhere
        toward, back = (at(b, x - dx, y - dy) for b in (toward, back))
        here = seen * (1 - np.exp(-rho))
        light += here * np.maximum(toward, 0.75 * back)
        deep += here
        seen *= np.exp(-rho)
        toward *= np.exp(-1.6 * rho)
        back *= np.exp(-0.4 * rho)

    big = lambda a: cv2.resize(np.pad(a, 4, mode='wrap'), (N + 16, N + 16), interpolation=cv2.INTER_CUBIC)[8:8 + N, 8:8 + N]
    fine = lambda a: np.tile(a, (2, 2))                         # the same again, half as large, in what is already there
    norm = lambda a: (a - a.mean()) / a.std()
    thick, lit = norm(deep), norm(light / np.maximum(deep, 0.05))
    thick = big(thick) + 0.22 * fine(thick)
    lit = big(lit) + 0.45 * big(norm(deep)) + 0.26 * fine(lit + 0.5 * norm(deep))
    edges = np.quantile(thick[::2, ::2], np.linspace(0, 1, 257))
    share = np.interp(thick.ravel(), edges, np.linspace(0, 1, 257)).reshape(N, N)
    lo, hi = np.percentile(lit[::2, ::2], (0.4, 99.6))
    lit = np.clip((lit - lo) / (hi - lo), 0, 1)

    cv2.imwrite(f'{out}/spray.webp', (np.dstack([np.zeros_like(lit), share, lit]) * 255 + 0.5).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 82])       # cv2 writes blue first


main(sys.argv[1])
