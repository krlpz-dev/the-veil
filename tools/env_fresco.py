#!/usr/bin/env python3
"""A painted wall: men on their knees before a circle, and the circle scratched by everybody who went past.
It is made of what the atlas already has (those who kneel are its own sprites, flattened into three pigments), and takes the free corner of the sheet:
nothing else of it moves. Run again after env_sprites.py and env_json.py, which do not know it.
   python3 tools/env_fresco.py public/assets/env [preview.png]
   python3 tools/env_fresco.py public/assets/env --whole [preview.png]      the same wall before anybody scratched it, on a sheet of its own (fresque.webp): the circle was a disc of stone, broken in two"""
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cv2
import numpy as np
from PIL import Image

from env_lib import blur, encode_normal, normal_from, save_webp, slope, smooth
from env_mark import soft

W, H, UP = 234, 150, 4                                                 # atlas texels (90 a metre), and how much larger it is painted
PLASTER, OCHRE, SOOT, PALE = [np.array(c, np.float32) for c in ((.44, .415, .365), (.31, .165, .095), (.075, .065, .06), (.52, .50, .46))]
MEN = [('kneel_d', 104, 124, .88), ('kneel_a', 133, 125, .90), ('kneel_c', 163, 121, .84), ('kneel_d', 190, 125, .86), ('kneel_a', 215, 125, .84)]      # who, where his knees are, how large
CIRCLE = (47, 71, 33)


def over(img, colour, k):
    img[:] = img * (1 - k[..., None]) + colour * k[..., None]


def paint(sheet, props, whole=False):
    w, h, rng = W * UP, H * UP, np.random.default_rng(1217)
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    grain, slow, wide = soft((h, w), 1.6, rng), soft((h, w), 14, rng), soft((h, w), 60, rng)
    img = PLASTER * (1 + .035 * grain + .07 * slow + .10 * wide)[..., None]
    band = lambda a, b: smooth(a - 3, a + 3, y) * smooth(b + 3, b - 3, y)
    over(img, OCHRE, band(H * .87 * UP, H * .90 * UP) * .8)            # the line they kneel on, and the border above
    over(img, OCHRE, band(H * .075 * UP, H * .10 * UP) * .7)
    worn = smooth(-1.5, .1, slow + .5 * grain + .5 * wide)             # the pigment has gone here and there
    for name, cx, foot, s in MEN:
        r = props[name]
        a = sheet[r['y']:r['y'] + r['h'], r['x']:r['x'] + r['w']]
        a = cv2.resize(a, None, fx=s * UP, fy=s * UP, interpolation=cv2.INTER_CUBIC).clip(0, 1)
        hh, ww = a.shape[:2]
        x0, y0 = int(cx * UP - ww / 2), int(foot * UP - r['ay'] * s * UP)
        c, d = max(0, -x0), max(0, x0 + ww - w)
        a = a[:, c:ww - d]
        m, l = blur(a[..., 3], 1.5), blur(a[..., :3].mean(-1), 3.0)
        l = (l - np.percentile(l[m > .5], 5)) / np.ptp(np.percentile(l[m > .5], (5, 95)))
        rim = smooth(.02, .30, m) * smooth(1.0, .55, blur(m, 5))       # drawn first, then filled
        z = np.s_[y0:y0 + hh, x0 + c:x0 + c + a.shape[1]]
        k = worn[z]
        over(img[z], OCHRE, smooth(.4, .6, m) * (.55 + .40 * k))
        over(img[z], SOOT, smooth(.4, .6, m) * smooth(.36, .24, l) * (.35 + .5 * k))
        over(img[z], PLASTER * 1.08, smooth(.5, .7, m) * smooth(.78, .92, l) * .75)
        over(img[z], SOOT, rim * (.45 + .45 * k))
    cx, cy, R = [v * UP for v in CIRCLE]
    d = np.hypot(x - cx, y - cy) + 2.4 * slow
    over(img, SOOT, smooth(R + 3, R, d) * (.72 + .2 * worn))
    over(img, OCHRE, smooth(6, 3, abs(d - R * 1.17)) * .85 * worn)
    cut = np.zeros((h, w), np.float32)
    if whole:                                                          # two halves of a disc, a little apart, and the veins that went from one into the other
        lean = np.cos(.32) * (x - cx) + np.sin(.32) * (y - cy) + 1.3 * slow + 2.2 * np.sin((y - cy) * .045)
        inside = smooth(R - 4, R - 9, d)
        for k, (bend, far) in enumerate(((.9, .32), (-.7, .55), (.5, -.38), (-1.1, -.62), (1.5, .05))):
            line = np.abs(-np.sin(bend) * (x - cx) + np.cos(bend) * (y - cy) - far * R + 6 * np.sin((x + y) * .02 + k))
            over(img, OCHRE * 1.5, smooth(2.6, .8, line) * inside * .75 * worn)
        over(img, PLASTER * 1.05, smooth(5.2, 3.6, np.abs(lean)) * smooth(R + 5, R + 1, d))
        over(img, SOOT, smooth(1.5, .5, np.abs(np.abs(lean) - 6)) * inside * .6)
        for k in range(26):                                            # what comes out of it, thin and straight, over the heads of all of them
            t = k / 26 * 6.283
            u, v = (x - cx) * np.cos(t) + (y - cy) * np.sin(t), -(x - cx) * np.sin(t) + (y - cy) * np.cos(t)
            over(img, OCHRE, smooth(2.0, .9, np.abs(v)) * smooth(R * 1.28, R * 1.32, u) * smooth(R * (1.62 if k % 2 else 1.95), R * (1.58 if k % 2 else 1.9), u) * .7 * worn)
    else:
        # Nails, knives, stones: short and angry, most of them across the middle.
        for _ in range(75):
            t, l = rng.normal(-.75, .5) if rng.random() < .75 else rng.uniform(0, 3.1), R * rng.uniform(.5, 2.0)
            px, py = cx + rng.normal(0, R * .36), cy + rng.normal(0, R * .36)
            u, v = np.cos(t) * l / 2, np.sin(t) * l / 2
            b = rng.normal(0, l * .06)
            pts = np.array([[px - u, py - v], [px + b, py - b], [px + u, py + v]])
            q = np.array([(1 - s) ** 2 * pts[0] + 2 * s * (1 - s) * pts[1] + s * s * pts[2] for s in np.linspace(0, 1, 9)])
            one = np.zeros((h, w), np.uint8)
            cv2.polylines(one, [np.round(q * 8).astype(np.int32)], False, 255, int(rng.integers(3, 8)), cv2.LINE_AA, 3)
            cut = np.maximum(cut, one / 255 * rng.uniform(.6, 1))
        cut *= smooth(-2.2, -.8, grain + slow)
        over(img, PALE * (1 + .06 * grain)[..., None], cut * .92)
    # Where the plaster has come off, the wall shows.
    edge = np.minimum(np.minimum(x, w - x) * .8, np.minimum(y, h - y)) / UP + 4.2 * slow + 2.0 * wide + .5 * grain
    holes = smooth(2.05, 2.25, soft((h, w), 26, rng) + .25 * slow)
    alpha = smooth(5.2, 6.4, edge) * (1 - holes)
    lip = smooth(1, .4, blur(alpha, 5)) * alpha
    img *= (1 - .38 * lip)[..., None]
    height = blur(alpha, 3) * 9 + grain * .5 + slow * 1.0 - cut * 5
    small = lambda q: cv2.resize(q, (W, H), interpolation=cv2.INTER_AREA)
    gx, gy = slope(small(height.astype(np.float32)))
    return np.dstack([small(img.astype(np.float32)), small(alpha.astype(np.float32))]).clip(0, 1), encode_normal(normal_from(gx, gy))


def free(sheet, props, w, h):
    used = sheet[..., 3] > 0
    for r in props.values():
        used[r['y']:r['y'] + r['h'], r['x']:r['x'] + r['w']] = True
    s = np.pad(used.astype(np.int64).cumsum(0).cumsum(1), ((1, 0), (1, 0)))
    y, x = np.argwhere(s[h:, w:] - s[:-h, w:] - s[h:, :-w] + s[:-h, :-w] == 0)[0]
    return int(x + 1) // 2 * 2, int(y + 1) // 2 * 2


def whole(env, preview=None):
    """The wall that whoever has read enough of Malthaus sees in the ruins (src/world/meets.js): one picture on a sheet of its own, in `lands`."""
    at = lambda n: os.path.join(env, n)
    read = lambda n, m: np.asarray(Image.open(at(n)).convert(m), np.float32) / 255
    text = open(at('env.json')).read()
    data = json.loads(text)
    pic, nrm = paint(read('props.webp', 'RGBA'), data['props'], True)
    if preview:
        Image.fromarray(((pic[..., :3] * pic[..., 3:] + .2 * (1 - pic[..., 3:])) * 255).astype(np.uint8)).resize((W * 5, H * 5)).save(preview)
        return
    w, h, pad = 256, 160, 4
    sheet, normal = np.zeros((h, w, 4), np.float32), np.zeros((h // 2, w // 2, 3), np.float32)
    sheet[pad:pad + H, pad:pad + W] = pic
    n = np.dstack([nrm, np.full((H, W), 6 / 255, np.float32)])
    normal[pad // 2:(pad + H) // 2, pad // 2:(pad + W) // 2] = cv2.resize(n, (W // 2, H // 2), interpolation=cv2.INTER_AREA)
    save_webp(at('fresque.webp'), sheet, 88)
    save_webp(at('fresque_n.webp'), normal, 88)
    land = dict(w=w, h=h, props=dict(fresco_whole=dict(x=pad, y=pad, w=W, h=H, ax=W / 2, ay=H, solid=0.0, h3=round(H / 90, 2), cast=0.0, sway=0, flat=False, hang=True)))
    data['lands'].pop('fresque', None)
    text = re.sub(r',\n"fresque":[^\n]*(?=\}\}$)', '', text)              # the last of the lands, on a line of its own
    open(at('env.json'), 'w').write(text[:-2] + ',\n"fresque":' + json.dumps(land, separators=(',', ':')) + '}}')


if __name__ == '__main__':
    env = sys.argv[1]
    if '--whole' in sys.argv:
        whole(env, sys.argv[3] if len(sys.argv) > 3 else None)
        sys.exit()
    at = lambda n: os.path.join(env, n)
    read = lambda n, m: np.asarray(Image.open(at(n)).convert(m), np.float32) / 255
    text = open(at('env.json')).read()
    props, sheet, normal = json.loads(text)['props'], read('props.webp', 'RGBA').copy(), read('props_n.webp', 'RGB').copy()
    old = props.pop('fresco', None)
    if old:
        sheet[old['y']:old['y'] + H, old['x']:old['x'] + W] = 0
    pic, nrm = paint(sheet, props)
    if len(sys.argv) > 2:
        g = np.full((H, W, 3), .2, np.float32)
        Image.fromarray((np.hstack([pic[..., :3] * pic[..., 3:] + g * (1 - pic[..., 3:]), np.dstack([nrm, g[..., 0]])]) * 255).astype(np.uint8)).resize((W * 6, H * 3)).save(sys.argv[2])
        sys.exit()
    pad = 4
    x, y = (old['x'], old['y']) if old else [v + pad for v in free(sheet, props, W + pad * 2, H + pad * 2)]
    sheet[y:y + H, x:x + W] = pic
    n = np.dstack([nrm, np.full((H, W), 6 / 255, np.float32)])
    normal[y // 2:(y + H) // 2, x // 2:(x + W) // 2] = cv2.resize(n, (W // 2, H // 2), interpolation=cv2.INTER_AREA)
    save_webp(at('props.webp'), sheet, 86)
    save_webp(at('props_n.webp'), normal, 86)
    line = '"fresco":' + json.dumps(dict(x=x, y=y, w=W, h=H, ax=W / 2, ay=H, solid=0.0, h3=round(H / 90, 2), cast=0.0, sway=0, flat=False, like='banner', set=['ruines', 'cour'], hang=True), separators=(',', ':'))
    text = re.sub(r'"fresco":\{[^}]*\},\n', '', text)
    open(at('env.json'), 'w').write(text.replace('"plaque_eye"', line + ',\n"plaque_eye"', 1))
    print(x, y, [os.path.getsize(at(f)) // 1024 for f in ('props.webp', 'props_n.webp')], 'KB')
