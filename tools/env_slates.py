#!/usr/bin/env python3
"""A ground nobody painted: the slates of a roof. Their grain is taken from the rock that is painted already.

    python3 tools/env_slates.py [public/assets/env]      ground_slates and its relief"""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd

OUT = sys.argv[1] if len(sys.argv) > 1 else 'public/assets/env'; N = 512; R = np.random.default_rng(7)
read = lambda n: np.asarray(Image.open(f'{OUT}/ground_{n}.webp').convert('RGB').resize((N, N))).astype(np.float32) / 255
roll = lambda a: np.roll(a, (int(R.integers(N)), int(R.integers(N))), (0, 1))


def save(name, rgb, high, deep):
    gx = (np.roll(high, -1, 1) - np.roll(high, 1, 1)) * deep; gy = (np.roll(high, -1, 0) - np.roll(high, 1, 0)) * deep; l = np.sqrt(gx * gx + gy * gy + 1); n = np.dstack([np.dstack([-gx / l, gy / l, 1 / l]) * .5 + .5, np.clip(.35 + high * .5, 0, 1)])
    for f, a in ((name, rgb), (name + '_n', n)): Image.fromarray(np.uint8(np.clip(a, 0, 1) * 255 + .5)).resize((1024, 1024), Image.LANCZOS).save(f'{OUT}/ground_{f}.webp', quality=82, method=6)


def slates():
    rock = read('rock'); g = rock.mean(2, keepdims=True); rock = g * .75 + rock * .25; out = np.zeros((N, N, 3), np.float32); high = np.zeros((N, N), np.float32); rows, cols = 8, 8; h, w = N // rows, N // cols; yy, xx = np.mgrid[0:N, 0:N]
    for j in range(rows):
        for i in range(cols):
            x0 = (i * w + (w // 2 if j % 2 else 0) + int(R.integers(-3, 4))) % N; low = int(R.integers(-3, 4)); u = (xx - x0) % N; v = (yy - j * h) % N; m = (u < w - 2) & (v < h + low - 1); t = roll(rock)
            shade = R.uniform(.5, .82) * (.62 + .38 * np.clip(v / 12, 0, 1)) * (1 - .55 * np.clip((v - (h + low - 6)) / 5, 0, 1)); out[m] = (t * shade[..., None])[m]; high[m] = (.25 + .6 * v / h + t.mean(2) * .3)[m]
    save('slates', nd.gaussian_filter(out, (.5, .5, 0), mode='wrap') * np.array([.94, .97, 1.04]), high, 2.2)


slates()
