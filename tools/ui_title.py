#!/usr/bin/env python3
"""The Lady of the title: from one tall painting on black, the picture the title prints and the map of what the wind takes in it.

    python3 tools/ui_title.py lady.png [public/assets/ui] [--look]

title.webp      the painting, grey: the paper is black, the folds stand out, and nothing of the cloth is quite white
title_map.webp  R: how much the wind moves this part (0 her face, her body and her arms, 1 the ends of the cloth). G: what is her (1) and what is behind her (0).
                B: how far along the cloth, from her body outwards. Small and soft.
"""
import sys
from pathlib import Path
import cv2
import numpy as np

args = [a for a in sys.argv[1:] if not a.startswith('--')]
out = Path(args[1] if len(args) > 1 else Path(__file__).resolve().parent.parent / 'public/assets/ui')
src = cv2.imread(args[0], cv2.IMREAD_GRAYSCALE)
SH, SW = src.shape
W, H = 810, 1440

# The cloth hides her: two shadows under it say too much (centre, half axes, angle, in thousandths of the width and of the height).
a = src.astype(np.float32)
for cx, cy, rx, ry, turn in ((503, 499, 62, 27, -28), (330, 508, 34, 22, 20)):
    m = np.zeros_like(src)
    cv2.ellipse(m, (round(cx * SW / 1000), round(cy * SH / 1000)), (round(rx * SW / 1000), round(ry * SH / 1000)), turn, 0, 360, 255, -1)
    s = 8                                                                    # the shade is taken from around it, the weave stays its own
    low = cv2.GaussianBlur(a, (0, 0), 14)
    small = cv2.resize(low, (SW // s, SH // s), interpolation=cv2.INTER_AREA).astype(np.uint8)
    fill = cv2.inpaint(small, cv2.resize(m, (SW // s, SH // s), interpolation=cv2.INTER_NEAREST), 9, cv2.INPAINT_TELEA)
    fill = cv2.GaussianBlur(cv2.resize(fill.astype(np.float32), (SW, SH), interpolation=cv2.INTER_CUBIC), (0, 0), 10)
    k = cv2.GaussianBlur(m.astype(np.float32) / 255, (0, 0), 16)
    a = a + np.maximum(fill - low, 0) * k

a = cv2.resize(a, (W, H), interpolation=cv2.INTER_AREA)
a = np.clip((a - 13) / (232 - 13), 0, 1)
# Folds: what is darker than its surroundings gets darker still, so that four or five inks are enough to say it.
wide = cv2.GaussianBlur(a, (0, 0), 26)
near = cv2.GaussianBlur(a, (0, 0), 1.1)
b = np.clip(a + (a - wide) * 0.55 * np.clip(a * 3, 0, 1) + (a - near) * 0.9, 0, 1)
b = np.clip(b, 0, 1) ** 1.62 * 0.86
cv2.imwrite(str(out / 'title.webp'), (b * 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 84])

w, h = 180, 320
her = cv2.resize(cv2.morphologyEx((cv2.GaussianBlur(a, (0, 0), 2) > 0.11).astype(np.uint8) * 255, cv2.MORPH_CLOSE, np.ones((13, 13), np.uint8)), (w, h), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
her = cv2.GaussianBlur(her, (0, 0), 1.4)
# what does not move: capsules, in heights of the picture, from a view of it 765 wide and 1360 tall
yy, xx = np.mgrid[0:h, 0:w]; px = (xx + .5) / w * (W / H); py = (yy + .5) / h
def capsule(x0, y0, x1, y1, r0, r1):
    ax, ay, bx, by, r0, r1 = (v / 1360 for v in (x0, y0, x1, y1, r0, r1))
    t = np.clip(((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2), 0, 1)
    return np.hypot(px - ax - t * (bx - ax), py - ay - t * (by - ay)) - (r0 + t * (r1 - r0))
body = np.minimum.reduce([capsule(372, 360, 378, 420, 74, 70), capsule(400, 580, 375, 780, 150, 116), capsule(350, 900, 350, 1360, 122, 130), capsule(255, 580, 207, 1100, 26, 30), capsule(520, 760, 592, 1130, 46, 34)])
far = np.clip(body / 0.24, 0, 1)
r = np.clip(body / 0.15, 0, 1) ** 1.15
r = np.maximum(r, np.clip((py - .74) / .26, 0, 1) ** 1.3 * 0.22)             # the cloth round her legs hangs, a little of the wind gets there
soft = lambda v, s: cv2.GaussianBlur(v.astype(np.float32), (0, 0), s)
rgb = np.dstack([soft(r, 4), her, soft(far, 4)])
cv2.imwrite(str(out / 'title_map.webp'), (rgb[..., ::-1] * 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 101])
print({p: (out / p).stat().st_size for p in ('title.webp', 'title_map.webp')})
if '--look' in sys.argv:
    o = cv2.cvtColor((b * 255).astype(np.uint8), cv2.COLOR_GRAY2BGR).astype(np.float32); k = cv2.resize(rgb[..., ::-1] * 255, (W, H), interpolation=cv2.INTER_CUBIC)
    cv2.imwrite('/tmp/look/title_map.jpg', np.hstack([o, np.clip(o * .5 + k * .5, 0, 255)]), [cv2.IMWRITE_JPEG_QUALITY, 88])
