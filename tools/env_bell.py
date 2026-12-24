#!/usr/bin/env python3
"""The belfry of the burnt village and its bell (src/game/bell.js), cut out of the painting that shows it: the masonry without the bell, and the bell hanging straight, then further and further out. To the other side it is the same, turned round.
It takes new rows at the foot of the sheet of the village: nothing else of it moves. Run again after env_lands.py, which does not know it.
   python3 tools/env_bell.py <clocher_1.png> public/assets/env"""
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cv2
import numpy as np
from PIL import Image

from env_lib import blur, encode_normal, normal_from, save_webp, slope

PPM, TALL = 90, 4.9                                                    # atlas texels a metre; metres from the ground to the top of it
LIT = (.85, 1.3)                                    # the painting is a night one, and the game makes its own night
SWING = [0, 9, 18, 27]                                                 # degrees
K = 2.56                                                               # the outlines below were drawn on the painting at 450 x 800
OUTER = [(208, 55), (240, 85), (290, 130), (300, 180), (330, 190), (352, 214), (345, 255), (362, 390), (355, 500), (400, 570), (392, 600), (388, 700), (78, 700), (78, 575), (92, 500), (80, 398), (92, 260), (80, 215), (110, 175), (145, 120)]
HOLE = [(178, 240), (200, 243), (203, 268), (192, 300), (172, 350), (180, 368), (270, 368), (272, 345), (250, 300), (243, 268), (246, 243), (262, 243), (264, 390), (270, 500), (258, 535), (195, 535), (188, 500), (180, 395)]
GABLE = [(182, 196), (188, 150), (210, 132), (236, 145), (248, 192), (232, 185), (200, 185)]
BELL = [(196, 243), (246, 243), (254, 300), (278, 350), (278, 390), (168, 390), (168, 350), (192, 300)]
SKY = [[(186, 528), (266, 528), (266, 556), (186, 558)], [(358, 495), (372, 495), (398, 572), (366, 572)]]
PIVOT = (222, 232)                                                     # where it turns, on the beam


def outline(im):
    """What is stone, wood or bronze, and not sky."""
    h, w = im.shape[:2]
    fill = lambda *l: cv2.fillPoly(np.zeros((h, w), np.uint8), [np.int32(np.array(p) * K) for p in l], 1)
    one = lambda n: np.ones((n, n), np.uint8)
    m = np.full((h, w), cv2.GC_BGD, np.uint8)
    m[cv2.dilate(fill(OUTER), one(25)) > 0] = cv2.GC_PR_FGD
    near = cv2.dilate(fill(HOLE, GABLE), one(41)) > 0
    m[(cv2.erode(fill(OUTER), one(75)) > 0) & ~near] = cv2.GC_FGD
    m[cv2.erode(fill(HOLE), one(13)) > 0] = cv2.GC_BGD
    m[int(700 * K):] = cv2.GC_BGD
    cv2.grabCut(im, m, None, np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_MASK)
    on = ((m == 1) | (m == 3)).astype(np.uint8)
    pale = cv2.GaussianBlur(im.astype(np.float32).mean(2), (0, 0), 2) > 112                                        # what is left of the sky in the corners of the openings
    wide = cv2.morphologyEx((pale & (cv2.dilate(fill(HOLE, GABLE), one(61)) > 0)).astype(np.uint8), cv2.MORPH_OPEN, one(11))
    on[wide > 0] = 0
    on[cv2.dilate((pale & (fill(*SKY) > 0)).astype(np.uint8), one(5)) > 0] = 0
    on[int(690 * K):] = 0
    _, l, s, _ = cv2.connectedComponentsWithStats(on)
    on = (l == 1 + np.argmax(s[1:, 4])).astype(np.uint8)
    _, l, s, _ = cv2.connectedComponentsWithStats(on * fill(BELL))                                                 # without the edges of the pillars beside it
    return on.astype(np.float32), (l == 1 + np.argmax(s[1:, 4])).astype(np.float32)


def small(rgb, al, k):
    size = (round(rgb.shape[1] * k), round(rgb.shape[0] * k))
    a = cv2.resize(al, size, interpolation=cv2.INTER_AREA)
    c = cv2.resize(rgb * al[..., None], size, interpolation=cv2.INTER_AREA) / np.maximum(a, 1e-3)[..., None]
    return np.dstack([c.clip(0, 1), a])


def relief(p):
    gx, gy = slope(blur(p[..., :3].mean(2), 1) * 3)
    return encode_normal(normal_from(gx * .5, gy * .5))


if __name__ == '__main__':
    src, env = sys.argv[1:3]
    at = lambda n: os.path.join(env, n)
    read = lambda n, m: np.asarray(Image.open(at(n)).convert(m), np.float32) / 255
    im = cv2.imread(src)
    al, bell = outline(im)
    rgb = im[..., ::-1].astype(np.float32) / 255
    rgb = np.clip(rgb.mean(2, keepdims=True) ** .82 * 1.12 * np.array([1.04, 1, .93], np.float32), 0, 1)           # the grey of the painting, warmed like the stones of the village
    ys, xs = np.nonzero(al)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    k = TALL * PPM / (y1 - y0)
    px, py = PIVOT[0] * K, PIVOT[1] * K
    pics = {'belfry': (small(rgb[y0:y1, x0:x1], (al * (1 - bell))[y0:y1, x0:x1], k), (px - x0) * k, (y1 - y0) * k)}
    R = int(175 * K)
    for i, d in enumerate(SWING):
        M = cv2.getRotationMatrix2D((px, py), d, 1)
        turn = lambda a: cv2.warpAffine(a, M, (im.shape[1], im.shape[0]), flags=cv2.INTER_LINEAR)
        a = turn(al * bell)
        c = turn(rgb)
        yy, xx = np.nonzero(a > .05)
        b0, b1, a0, a1 = yy.min(), yy.max() + 1, xx.min(), xx.max() + 1
        pics[f'bell_hung_{i}'] = (small(c[b0:b1, a0:a1], a[b0:b1, a0:a1], k), (px - a0) * k, (b1 - b0) * k)          # it hangs: its own foot, and how high that is
        print(i, 'hangs at', round((y1 - b1) * k / 90, 3))
    text = open(at('env.json')).read()
    land = json.loads(text)['lands']['village']
    sheet, normal = read('village.webp', 'RGBA'), read('village_n.webp', 'RGB')
    H0 = land['h'] if 'belfry' not in land['props'] else land['props']['belfry']['y'] - 4                          # where it was put last time
    H = (H0 + max(p[0].shape[0] for p in pics.values()) + 8 + 15) // 16 * 16
    sheet = np.vstack([sheet[:H0], np.zeros((H - H0, sheet.shape[1], 4), np.float32)])
    normal = np.vstack([normal[:H0 // 2], np.broadcast_to(np.array([.5, .5, 0], np.float32), ((H - H0) // 2, normal.shape[1], 3))])
    x, lines = 4, []
    for n, (pic, ax, ay) in pics.items():
        h, w = pic.shape[:2]
        pic[..., :3] = np.clip(pic[..., :3], 0, 1) ** LIT[0] * LIT[1]
        sheet[H0 + 4:H0 + 4 + h, x:x + w] = np.clip(pic, 0, 1)
        n2 = cv2.resize(relief(pic), ((w + 1) // 2, (h + 1) // 2), interpolation=cv2.INTER_AREA)
        n2 = np.dstack([n2[..., :2], np.zeros(n2.shape[:2], np.float32)])
        normal[H0 // 2 + 2:H0 // 2 + 2 + n2.shape[0], x // 2:x // 2 + n2.shape[1]] = n2
        lines.append(f'"{n}":' + json.dumps(dict(x=x, y=H0 + 4, w=w, h=h, ax=round(ax, 1), ay=round(ay, 1), solid=0, h3=TALL, cast=0, sway=0, flat=False, hang=True), separators=(',', ':')))
        x += (w + 9) // 2 * 2
    save_webp(at('village.webp'), sheet, 86, alpha_quality=80)
    save_webp(at('village_n.webp'), normal, 84)
    text = re.sub(r'"(belfry|bell_hung_\d)":\{[^}]*\},\n', '', text)
    i = text.index('"village"')
    first = min(land['props'], key=lambda n: text.index(f'"{n}"', i) if n != 'belfry' and not n.startswith('bell_hung') else 1e12)
    j = text.index(f'"{first}"', i)
    head = re.sub(r'"h":\s*\d+', f'"h":{H}', text[i:j], count=1)
    text = text[:i] + head + ',\n'.join(lines) + ',\n' + text[j:]
    json.loads(text)
    open(at('env.json'), 'w').write(text)
    print(H0, H, x, first, [os.path.getsize(at(f)) // 1024 for f in ('village.webp', 'village_n.webp')], 'KB')
    s = sheet[H0:]
    Image.fromarray(((s[..., :3] * s[..., 3:] + .35 * (1 - s[..., 3:])) * 255).astype(np.uint8)).save('/tmp/bell.png')
