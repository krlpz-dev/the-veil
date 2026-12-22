#!/usr/bin/env python3
"""The icon of the game: the stone, open, and what turns in it, printed in the dots of the interface at every size a phone or a browser asks for.

    python3 tools/ui_icons.py

Everything comes from the pictures the title uses (public/assets/ui/stone*.webp, whirl.webp). See src/ui/stone.js for the same whirl at work."""
import base64
import io
import json
import os
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT, UI = os.path.join(HERE, '..', 'public'), os.path.join(HERE, '..', 'public', 'assets', 'ui')
INKS = np.array([[0, 0, 0], [31, 52, 51], [97, 124, 113], [207, 198, 174]], np.uint8)                    # COLD, src/ui/press.js
BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]])


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def grey(name):
    return np.asarray(Image.open(os.path.join(UI, name)).convert('L')).astype(np.float64)


def stone():
    """The open block, with the whirl where the ball looks. Tones 0..255, and where the eye is."""
    d = json.load(open(os.path.join(UI, 'stone.json')))
    s, o, w = grey('stone.webp'), grey('stone_open.webp'), grey('whirl.webp')
    x0, y0 = d['open'][:2]
    s[y0:y0 + o.shape[0], x0:x0 + o.shape[1]] = o
    turns, rows, twist, efolds = d['whirl']
    cx, cy, R = d['ball']
    y, x = np.mgrid[0:s.shape[0], 0:s.shape[1]].astype(np.float64)
    r, a = np.hypot(x - cx, y - cy), np.arctan2(y - cy, x - cx) / (2 * np.pi)
    hub = R * .56
    e = np.log(np.maximum(r, 1) / hub) * rows / efolds
    n = np.floor(e / rows)
    row, col = (e - n * rows).astype(int) % rows, (np.floor(a * turns - n * twist)).astype(int) % turns
    oil = w[row, col]
    wide = np.asarray(Image.fromarray(w.astype(np.uint8)).resize((64, 15), Image.BOX).resize((turns, rows), Image.BICUBIC)).astype(np.float64)
    arm = np.clip((wide[row, col] - 40) / 120, 0, 1)
    reach = hub * (.66 + .8 * arm)
    m = smooth(reach * 1.04, reach * .9, r)
    oil = oil * smooth(hub * .16, hub * .46, r) * (1 - .6 * smooth(reach * .7, reach * .98, r)) * 1.25
    inside = np.zeros(s.shape, bool)                                                                        # only where the lid is open
    u = np.linspace(d['x'][0], d['x'][1], len(d['rim']))
    top, low = np.interp(x[0], u, d['rim'], left=1e9, right=1e9), np.interp(x[0], u, d['low'], left=-1, right=-1)
    inside = (y > top[None]) & (y < low[None])
    s = np.where(inside, s * .55, s)
    return np.where(inside, s * (1 - m) + oil * m, s), (cx, cy)


TONES, EYE = stone()


def tone(n, side, up=0.):
    """A square of the block, `side` wide, round the eye, in n x n dots. The light is on the eye, the rest goes out."""
    cx, cy = EYE[0] - 10, EYE[1] - up
    box = (cx - side / 2, cy - side / 2, cx + side / 2, cy + side / 2)
    im = Image.fromarray(np.clip(TONES, 0, 255).astype(np.uint8)).transform((n * 4, n * 4), Image.EXTENT, box, Image.BICUBIC).resize((n, n), Image.LANCZOS)
    t = np.asarray(im).astype(np.float64)
    y, x = (np.mgrid[0:n, 0:n] + .5) / n - .5
    return np.clip(t * 1.5 * (1 - smooth(.22, .62, np.hypot(x + .04, y + .05))), 0, 255)


def dots(n, k, side):
    """n x n dots of k pixels, four inks."""
    t = tone(n, side) / 255 * 3
    f = np.minimum(np.floor(t), 2)
    y, x = np.mgrid[0:n, 0:n]
    q = (f + (t - f > (BAYER[y & 3, x & 3] + .5) / 16)).astype(int)
    return Image.fromarray(INKS[q].repeat(k, 0).repeat(k, 1))


def plain(n, side):
    """Too small for dots: the same tones, without a screen."""
    t = tone(n, side)[..., None] / 255
    return Image.fromarray((np.clip(t * 1.25, 0, 1) * INKS[3] + .5).astype(np.uint8))


def main():
    os.makedirs(os.path.join(OUT, 'icons'), exist_ok=True)
    pics = {'icon-512': dots(128, 4, 452), 'icon-192': dots(96, 2, 452), 'icon-180': dots(90, 2, 452), 'icon-maskable-512': dots(128, 4, 570), 'icon-32': plain(32, 372)}
    for name, im in pics.items():
        im.save(os.path.join(OUT, 'icons', name + '.png'), optimize=True)
    b = io.BytesIO()
    dots(64, 1, 420).save(b, 'PNG', optimize=True)
    open(os.path.join(OUT, 'icons', 'icon.svg'), 'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><image width="64" height="64" style="image-rendering:pixelated" href="data:image/png;base64,{base64.b64encode(b.getvalue()).decode()}"/></svg>\n')


if __name__ == '__main__':
    main()
