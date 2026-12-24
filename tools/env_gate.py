#!/usr/bin/env python3
"""The great door of the castle of the scholars (src/world/chateau.js), made out of the planks of the small one: one leaf, the left one, in four states from shut to wide open. The right one is the same, turned round.
It takes new rows at the foot of the sheet of the cliffs: nothing else of it moves. Run again after env_lands.py and env_wolf.py, which do not know it.
   python3 tools/env_gate.py <the door, 540x560, cut out of walls.png> public/assets/env"""
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cv2
import numpy as np
from PIL import Image

from env_lib import blur, encode_normal, normal_from, save_webp, slope

PPM, SCALE = 90, 1.5                                                   # atlas texels a metre at scale 1; how large the game draws it (LEAF in chateau.js)
WIDE, TALL = 1.62, 4.7                                                 # metres
SWING = [0, 24, 52, 78]                                                # degrees: how far it is open
PLANKS = (128, 312, 240, 516)                                          # x0, x1, y0, y1: planks, with one band of iron


def leaf(path):
    a = np.asarray(Image.open(path).convert('RGB'), np.float32) / 255
    x0, x1, y0, y1 = PLANKS
    t = a[y0:y1, x0:x1]
    row = np.hstack([t, t[:, ::-1][:, 6:]])
    rows = [row, row[:, ::-1]] * 2
    a = np.vstack(rows)
    g = a @ np.array([.5, .3, .2], np.float32)
    a = .62 * g[..., None] * np.array([1.02, 1, .96], np.float32) + .38 * a                                                  # old oak, gone grey in the frost
    a = np.clip(a * 1.45 + .015, 0, 1)
    h, w = a.shape[:2]
    x = np.arange(w)[None, :, None] / w
    y = np.arange(h)[:, None, None] / h
    a *= 1 - .75 * np.exp(-((1 - x) / .018) ** 2) - .45 * np.exp(-(x / .03) ** 2)                                            # the line where the two of them meet, and the hinge
    return a * (1 - .30 * np.clip((y - .86) / .14, 0, 1))


def turned(a, deg):
    """Seen from the front and from above while it goes inwards: narrower, its free edge further up, and darker."""
    k = PPM / SCALE
    c, s = np.cos(np.radians(deg)), np.sin(np.radians(deg))
    w, h, up = max(6, round(WIDE * c * k)), round(TALL * k), round(WIDE * s * .55 * k)
    H, W = a.shape[:2]
    big = 4
    src = np.float32([[0, 0], [W, 0], [W, H], [0, H]])
    dst = np.float32([[0, up], [w, up * .15], [w, up * .15 + h * (1 - .05 * s)], [0, up + h]]) * big
    m = cv2.getPerspectiveTransform(src, dst)
    size = (w * big, (h + up) * big)
    rgb = cv2.warpPerspective(a, m, size, flags=cv2.INTER_AREA, borderMode=cv2.BORDER_REPLICATE)
    al = cv2.warpPerspective(np.ones((H, W), np.float32), m, size)
    small = lambda q: cv2.resize(q, (w, h + up), interpolation=cv2.INTER_AREA)
    rgb, al = small(rgb), small(al)
    v = rgb.mean(2)
    gx, gy = slope(blur(v, 1) * 3)
    return np.dstack([(rgb * (1 - .45 * s)).clip(0, 1), al]), encode_normal(normal_from(gx * .5 + .5 * s, gy * .5)), h + up


def glow():
    """What is behind it: nothing but light."""
    w, h = 54, 80
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    v = np.clip(1 - .10 * (np.abs(x / w - .5) * 2) ** 2, 0, 1)
    return np.dstack([v, v * .99, v * .94, np.ones_like(v)]), encode_normal(normal_from(np.zeros((h, w), np.float32), np.zeros((h, w), np.float32))), h


if __name__ == '__main__':
    src, env = sys.argv[1:3]
    at = lambda n: os.path.join(env, n)
    read = lambda n, m: np.asarray(Image.open(at(n)).convert(m), np.float32) / 255
    text = open(at('env.json')).read()
    land = json.loads(text)['lands']['falaises']
    sheet, normal = read('falaises.webp', 'RGBA'), read('falaises_n.webp', 'RGB')
    H0 = land['h'] if 'gate_0' not in land['props'] else land['props']['gate_0']['y'] - 4                                    # where it was put last time
    a = leaf(src)
    pics = {f'gate_{i}': turned(a, d) for i, d in enumerate(SWING)}
    pics['gate_light'] = glow()
    H = (H0 + max(p[0].shape[0] for p in pics.values()) + 8 + 15) // 16 * 16
    sheet = np.vstack([sheet[:H0], np.zeros((H - H0, sheet.shape[1], 4), np.float32)])
    flat = normal[:1, :1] * 0 + np.array([.5, .5, 0], np.float32)
    normal = np.vstack([normal[:H0 // 2], np.broadcast_to(flat, ((H - H0) // 2, normal.shape[1], 3))])
    x, lines = 4, []
    for n, (pic, nrm, foot) in pics.items():
        h, w = pic.shape[:2]
        sheet[H0 + 4:H0 + 4 + h, x:x + w] = pic
        n2 = cv2.resize(np.dstack([nrm, np.zeros((h, w), np.float32)])[..., :3], ((w + 1) // 2, (h + 1) // 2), interpolation=cv2.INTER_AREA)
        normal[H0 // 2 + 2:H0 // 2 + 2 + n2.shape[0], x // 2:x // 2 + n2.shape[1]] = n2
        ax = w / 2 if n == 'gate_light' else 0
        lines.append(f'"{n}":' + json.dumps(dict(x=x, y=H0 + 4, w=w, h=h, ax=ax, ay=foot, solid=0, h3=4.7, cast=0, sway=0, flat=False, hang=True), separators=(',', ':')))
        x += (w + 9) // 2 * 2
    save_webp(at('falaises.webp'), sheet, 86, alpha_quality=80)
    save_webp(at('falaises_n.webp'), normal, 84)
    text = re.sub(r'"gate_\w+":\{[^}]*\},\n', '', text)
    i = text.index('"falaises"')
    text = text[:i] + re.sub(r'"h":\s*\d+', f'"h":{H}', text[i:], count=1).replace('"man_outline"', ',\n'.join(lines) + ',\n"man_outline"', 1)
    json.loads(text)
    open(at('env.json'), 'w').write(text)
    print(H0, H, x, [os.path.getsize(at(f)) // 1024 for f in ('falaises.webp', 'falaises_n.webp')], 'KB')
    Image.fromarray((sheet[H0:] * 255).astype(np.uint8)).convert('RGB').save('/tmp/gate.png')
