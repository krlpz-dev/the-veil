#!/usr/bin/env python3
"""What is round the Lady of the title: the wood behind her, and the leaves that come in front of her.

    python3 tools/ui_wood.py wood.png leaves.png lady_cut.png [public/assets/ui] [--look]

wood.png        the same tall frame as hers, at night, lit from where she stands.  leaves.png: four pieces on pure green.  lady_cut.png: her painting with her shape in its alpha
title_wood.webp the wood, grey. Most of it stays under the second ink
title_over.webp grey, two things in one sheet: on the left four cells of 400 x 300, their tones above and their shapes below (CELL, PIECES in src/ui/vapour.js), on the right her shape, half as large as she is
"""
import sys
from pathlib import Path
import cv2
import numpy as np

args = [a for a in sys.argv[1:] if not a.startswith('--')]
out = Path(args[3] if len(args) > 3 else Path(__file__).resolve().parent.parent / 'public/assets/ui')
W, H, CW, CH = 810, 1440, 400, 300
grey = lambda p: cv2.cvtColor(cv2.imread(p), cv2.COLOR_BGR2GRAY).astype(np.float32) / 255
save = lambda name, a, q: cv2.imwrite(str(out / name), (np.clip(a, 0, 1) * 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, q])

# ---- the wood. The bark is said by its hollows: they get darker, its ridges a little lighter, and the grain of the painting goes: the screen of dots has its own
a = cv2.resize(grey(args[0]), (W, H), interpolation=cv2.INTER_AREA)
a = cv2.bilateralFilter(a, 5, .05, 2.2)
a = np.clip((a - .012) / .46, 0, 1) ** .60                                    # the trees far behind are only a little less black than the night: they are pulled out of it
wide, near = cv2.GaussianBlur(a, (0, 0), 18), cv2.GaussianBlur(a, (0, 0), 1.2)
b = np.clip(a + (a - wide) * .80 + (a - near) * 1.0, 0, 1) ** 1.12 * .92
save('title_wood.webp', b, 64)

# ---- the leaves. How green a point is says how much of the paper is left in it
src = cv2.imread(args[1]).astype(np.float32) / 255
bl, gr, rd = cv2.split(src)
shape = np.clip(1 - (np.clip(gr - np.maximum(rd, bl), 0, 1) - .06) / .70, 0, 1)
tone = np.clip(np.maximum(rd, bl) / np.maximum(shape, .25), 0, 1) * (shape > .02)
n, lab, st, _ = cv2.connectedComponentsWithStats(cv2.dilate((shape > .3).astype(np.uint8), np.ones((25, 25), np.uint8)), connectivity=8)
big = sorted((i for i in range(1, n) if st[i][4] > 60000), key=lambda i: st[i][1])
assert len(big) == 4, len(big)
sheet = np.zeros((CH * 4, CW * 2 + 8 + W // 2), np.float32)
for k, i in enumerate(big):
    x, y, w, h = (int(v) for v in st[i][:4]); mine = (lab[y:y + h, x:x + w] == i)
    s = min((CW - 8) / w, (CH - 8) / h); tw, th = round(w * s), round(h * s)
    m, t = shape[y:y + h, x:x + w] * mine, tone[y:y + h, x:x + w]
    m2 = cv2.resize(m, (tw, th), interpolation=cv2.INTER_AREA); t2 = cv2.resize(t * m, (tw, th), interpolation=cv2.INTER_AREA) / np.maximum(m2, .04)
    m2 = np.clip((m2 - .10) / .62, 0, 1)                                      # a twig thinner than a dot is still a twig
    t2 = np.clip(t2, 0, 1); t2 = np.clip(t2 + (t2 - cv2.GaussianBlur(t2, (0, 0), 6)) * .5, 0, 1)
    inside = np.clip((m2 - .55) / .4, 0, 1); flat = t2 * inside                                 # their edges are soft: what is under the edge is what is just inside it, and nothing of the paper
    for q in (1.2, 4, 14):
        k2 = cv2.GaussianBlur(inside, (0, 0), q); f = cv2.GaussianBlur(t2 * inside, (0, 0), q) / np.maximum(k2, 1e-4); flat = np.where(inside > .9, flat, np.where(k2 > .02, f * (1 - inside) + t2 * inside, flat)); t2 = np.where(k2 > .02, flat, t2); inside = np.maximum(inside, (k2 > .02).astype(np.float32))
    cx, cy = (k % 2) * CW + (CW - tw) // 2, (k // 2) * CH + (CH - th) // 2
    sheet[cy:cy + th, cx:cx + tw] = flat; sheet[CH * 2 + cy:CH * 2 + cy + th, cx:cx + tw] = m2
    print('piece', k, 'in its cell', [round(v, 3) for v in ((CW - tw) / 2 / CW, (CH - th) / 2 / CH, tw / CW, th / CH)])

# ---- her shape
c = cv2.imread(args[2], cv2.IMREAD_UNCHANGED)[..., 3].astype(np.float32) / 255
c = cv2.resize(cv2.erode(c, np.ones((3, 3), np.uint8)), (W // 2, H // 2), interpolation=cv2.INTER_AREA)
sheet[:H // 2, CW * 2 + 8:] = c
save('title_over.webp', sheet, 80)
print('sheet', sheet.shape[::-1], {p: (out / p).stat().st_size for p in ('title_wood.webp', 'title_over.webp')})
if '--look' in sys.argv:
    cv2.imwrite('/tmp/look/title_wood.jpg', (np.clip(b, 0, 1) * 255).astype(np.uint8)); cv2.imwrite('/tmp/look/title_over.jpg', (sheet * 255).astype(np.uint8))
