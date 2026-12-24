#!/usr/bin/env python3
"""The white wolf that sleeps on the ledge (src/game/ledge.js), cut out of the picture Karl made of the castle of the scholars.
It takes a free corner of the sheet of the cliffs: nothing else of it moves. Run again after env_lands.py, which does not know it.
   python3 tools/env_wolf.py <the picture> public/assets/env"""
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cv2
import numpy as np
from PIL import Image

from env_fresco import free
from env_lib import blur, encode_normal, normal_from, save_webp, slope, smooth

WIDE, PPM = 1.62, 90                                                   # metres, atlas texels a metre
SIZE, AT, K = (3072, 5504), (80, 3400), 1.5                            # of the picture; where the outline begins in it, and how large its dots are
LINE = [(42, 443), (60, 422), (100, 388), (150, 362), (184, 354), (180, 300), (178, 255), (195, 200), (225, 145), (262, 100), (318, 68), (375, 54), (420, 68), (490, 74), (560, 92), (650, 90), (730, 98), (800, 106), (850, 126), (900, 160), (935, 196),
        (948, 240), (952, 300), (960, 340), (962, 390), (950, 425), (900, 440), (830, 446), (760, 444), (700, 446), (640, 448), (618, 440), (614, 426), (592, 418), (560, 424), (520, 428), (521, 458), (512, 486), (490, 491), (460, 486), (420, 478),
        (380, 472), (340, 474), (300, 472), (286, 466), (240, 454), (200, 434), (165, 438), (130, 450), (80, 455), (48, 452)]
FOOT = .80                                                             # how far down the line lies on which it rests


def cut(path):
    im = Image.open(path).convert('L')
    if im.size != SIZE:
        im = im.resize(SIZE, Image.LANCZOS)
    pts = np.array(LINE, np.float32) * K
    x1, y1 = np.ceil(pts.max(0) + 12).astype(int)
    a = np.asarray(im.crop((AT[0], AT[1], AT[0] + x1, AT[1] + y1)), np.float32) / 255
    m = np.zeros(a.shape, np.uint8)
    cv2.fillPoly(m, [np.round(pts * 8).astype(np.int32)], 255, cv2.LINE_AA, 3)
    rng = np.random.default_rng(5)
    hair = cv2.resize(rng.normal(0, 1, (a.shape[0] // 5, a.shape[1] // 5)).astype(np.float32), (a.shape[1], a.shape[0]), interpolation=cv2.INTER_CUBIC)
    m = smooth(.42, .58, blur(m.astype(np.float32) / 255, 5) + .10 * hair)                                                   # fur has no straight edge
    x0, y0 = np.floor(pts.min(0) - 8).astype(int)
    a, m = a[max(0, y0):, max(0, x0):], m[max(0, y0):, max(0, x0):]
    w = round(WIDE * PPM / 2) * 2
    h = round(w * a.shape[0] / a.shape[1] / 2) * 2
    small = lambda q: cv2.resize(q.astype(np.float32), (w, h), interpolation=cv2.INTER_AREA)
    a = blur(a, 2)
    v = np.clip((a - .22) / .62, 0, 1) ** 1.25
    v = np.clip(v + (v - blur(v, 14)) * 1.1, 0, 1)                                                                          # seen from far away: ears, eyes and legs are pushed
    y = np.linspace(0, 1, a.shape[0])[:, None]
    v = (.05 + .60 * v) * (1 - .30 * smooth(.72, 1, y))
    gx, gy = slope(small(blur(m, 26) * 40 + blur(a, 6) * 9))
    return np.dstack([small(v * f) for f in (1, 1.0, 1.02)] + [small(m)]).clip(0, 1), encode_normal(normal_from(gx * .5, gy * .5))


if __name__ == '__main__':
    src, env = sys.argv[1:3]
    at = lambda n: os.path.join(env, n)
    read = lambda n, m: np.asarray(Image.open(at(n)).convert(m), np.float32) / 255
    text = open(at('env.json')).read()
    props, sheet, normal = json.loads(text)['lands']['falaises']['props'], read('falaises.webp', 'RGBA').copy(), read('falaises_n.webp', 'RGB').copy()
    old = props.pop('wolf_white', None)
    if old:
        sheet[old['y']:old['y'] + old['h'], old['x']:old['x'] + old['w']] = 0
    pic, nrm = cut(src)
    h, w = pic.shape[:2]
    x, y = [v + 4 for v in free(sheet, props, w + 8, h + 8)]
    sheet[y:y + h, x:x + w] = pic
    normal[y // 2:(y + h) // 2, x // 2:(x + w) // 2] = cv2.resize(np.dstack([nrm, np.zeros((h, w), np.float32)]), (w // 2, h // 2), interpolation=cv2.INTER_AREA)
    save_webp(at('falaises.webp'), sheet, 86, alpha_quality=80)
    save_webp(at('falaises_n.webp'), normal, 84)
    line = '"wolf_white":' + json.dumps(dict(x=x, y=y, w=w, h=h, ax=w / 2, ay=round(h * FOOT, 1), solid=.45, h3=.5, cast=.3, sway=-1, flat=False), separators=(',', ':'))      # sway below zero: it breathes (src/gfx/sprites.js)
    text = re.sub(r'"wolf_white":\{[^}]*\},\n', '', text)
    open(at('env.json'), 'w').write(text.replace('"man_outline"', line + ',\n"man_outline"', 1))
    print(x, y, w, h, [os.path.getsize(at(f)) // 1024 for f in ('falaises.webp', 'falaises_n.webp')], 'KB')
