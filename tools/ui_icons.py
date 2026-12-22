#!/usr/bin/env python3
"""Draws the mark of the game, seven lines and the hole, at every size a phone or a browser asks for.

    python3 tools/ui_icons.py

Every line is computed (a flow round a stone, see src/ui/eye.js) and goes from one side to the other, like the threads of a
cloth that is larger than the picture. The hole is wider than the flow knows: three lines run into it and stop."""
import os
import numpy as np
from PIL import Image

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public')
BONE, INK = np.array([207, 198, 174]), np.array([0, 0, 0])


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


LINES, FLOW = 7, .46                                                    # the flow believes in a hole of this share of the real one


def bend(x, c, R):
    """Height at x of the line that would be at c without the stone."""
    y = np.where(np.abs(c) < 1e-6, 0, c + np.sign(c) * R * .5)
    for _ in range(40):
        r2 = np.maximum(x * x + y * y, 1e-9)
        f = y * (1 - R * R / r2) - c
        y = y - .8 * f / np.maximum(1 - R * R / r2 + 2 * R * R * y * y / (r2 * r2), .2)
    return y


def mark(n, pitch=.134, hole=.232, thick=.058, at=(.050, .014), over=8, thin=.34):
    """One icon n x n, everything in fractions of its side. thin: what is left of a line at the border."""
    S = n * over
    y, x = (np.mgrid[0:S, 0:S].astype(np.float64) + .5) / S - .5
    u, v = x - at[0], y - at[1]
    out, col = np.zeros((S, S)), (np.arange(S) + .5) / S - .5 - at[0]
    for i in range(LINES):
        c = (i - LINES // 2) * pitch
        mid = bend(col, np.full(S, c), hole * FLOW)
        r = np.hypot(col, mid)
        w = thick / 2 * (thin + (1 - thin) * smooth(.62, hole * .9, r)) * (1 - .10 * np.sin(col * 9 + i * 2.1))   # the light is thickness
        out = np.maximum(out, smooth(w + .25 / n, w - .25 / n, np.abs(v - mid[None])))
    out *= smooth(hole - .3 / n, hole + .3 / n, np.hypot(u, v)) * (1 - .34 * smooth(-.25, .75, x * .35 + y))                 # it comes from above
    tone = out.reshape(n, over, n, over).mean((1, 3))
    return Image.fromarray((INK + (BONE - INK) * tone[..., None] + .5).astype(np.uint8))


def svg():
    """The same for the browsers that take a drawing."""
    hole, cx, cy, d = 7.4, 17.5, 16.5, ''
    for i in range(LINES):
        x = np.linspace(-cx - 1, 33 - cx, 36)
        y = bend(x, np.full(36, (i - LINES // 2) * 4.3), hole * FLOW)
        pen = False
        for a, b in zip(x, y):
            keep = np.hypot(a, b) > hole + .2
            d += f'{"L" if pen else "M"}{a + cx:.1f} {b + cy:.1f}' if keep else ''
            pen = keep
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path d="M0 0h32v32H0z"/><path d="{d}" fill="none" stroke="#cfc6ae" stroke-width="1.8"/></svg>\n'


def save(im, name):
    p = os.path.join(OUT, name)
    im.save(p + '.part', 'PNG', optimize=True)
    os.replace(p + '.part', p)
    print(name, im.size, os.path.getsize(p), 'bytes')


if __name__ == '__main__':
    os.makedirs(os.path.join(OUT, 'icons'), exist_ok=True)
    save(mark(32, .136, .235, .066, (.047, .0156), thin=.70), 'icons/icon-32.png')
    for n in (180, 192, 512):
        save(mark(n), f'icons/icon-{n}.png')
    save(mark(512, .120, .196, .050, (.036, .010)), 'icons/icon-maskable-512.png')                    # the phone may cut a circle in it
    p = os.path.join(OUT, 'icons', 'icon.svg')
    open(p + '.part', 'w').write(svg())
    os.replace(p + '.part', p)
    print('icons/icon.svg', os.path.getsize(p), 'bytes')
