#!/usr/bin/env python3
"""The cloth of the burnt knight (src/game/dealer.js): that of the old man with nothing of his on it, singed along its edges, and four black bones.
   python3 -I tools/env_dealer.py trader.png bones.png OUT/dealer.png     then env_sprites.py and env_more.py, for dealer_wares"""
import sys

import cv2
import numpy as np

rng = np.random.default_rng(7)
src, sheet, out = sys.argv[1:4]
im = cv2.imread(src, cv2.IMREAD_UNCHANGED)[:, 1100:2230].astype(np.float32)
rgb, a = im[..., :3].copy(), im[..., 3] / 255
H, W = a.shape

# What lies there: from the picture of the old man, in its own dots.
K = 3300 / 1200
goods = np.zeros((H, W), np.uint8)
for poly in ([(468, 118), (690, 118), (690, 140), (715, 140), (715, 222), (640, 240), (590, 236), (565, 250), (505, 238), (508, 218), (478, 216), (474, 186), (448, 186), (448, 168), (470, 164)],):
    cv2.fillPoly(goods, [np.int32([((x - 400) * K, y * K) for x, y in poly])], 1)
goods = cv2.dilate(goods, np.ones((9, 9), np.uint8))
# Its folds, large, and then its threads, from where nothing lies.
small = cv2.resize(rgb.clip(0, 255).astype(np.uint8), None, fx=.125, fy=.125, interpolation=cv2.INTER_AREA)
hole = ((cv2.resize(goods, (small.shape[1], small.shape[0])) > 0) | (cv2.resize(a, (small.shape[1], small.shape[0])) < .98)).astype(np.uint8)
base = cv2.resize(cv2.inpaint(small, cv2.dilate(hole, np.ones((3, 3), np.uint8)), 5, cv2.INPAINT_TELEA), (W, H), interpolation=cv2.INTER_CUBIC).astype(np.float32)
fine = rgb[690:740, 240:420] - cv2.GaussianBlur(rgb[690:740, 240:420], (0, 0), 14)
tile = np.tile(np.concatenate([np.concatenate([fine, fine[:, ::-1]], 1), np.concatenate([fine[::-1], fine[::-1, ::-1]], 1)], 0), (H // 100 + 1, W // 360 + 1, 1))[:H, :W]
soft = cv2.GaussianBlur(goods.astype(np.float32), (0, 0), 5)[..., None]
rgb = rgb * (1 - soft) + (base + tile) * soft

# The fire has gone along its edges, and eaten some of them.
noise = sum(cv2.resize(rng.random((H // s + 2, W // s + 2)).astype(np.float32), (W, H), interpolation=cv2.INTER_CUBIC) * w for s, w in ((90, .5), (34, .3), (12, .2)))
inside = cv2.distanceTransform((a > .5).astype(np.uint8), cv2.DIST_L2, 5)
a = a * np.clip((inside - (noise - .52).clip(0) * 210) / 3, 0, 1)
inside = cv2.distanceTransform((a > .5).astype(np.uint8), cv2.DIST_L2, 5)
burnt = np.clip(1 - inside / (26 + 95 * noise), 0, 1)[..., None]
rgb = rgb * 1.05 * (1 - burnt * .82)

# The bones, seen from above and from the south, as the cloth is.
B = cv2.imread(sheet, cv2.IMREAD_GRAYSCALE).astype(np.float32) / 255
h, w = B.shape
def bone(col, row):
    c = B[row * h // 3:(row + 1) * h // 3, col * w // 5:(col + 1) * w // 5]
    solid = cv2.morphologyEx((c > .07).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(solid)
    solid = (lab == 1 + st[1:, 4].argmax()).astype(np.float32)
    return c, cv2.GaussianBlur(solid, (0, 0), 1.2)
def lays(col, row, x, y, size, turn, flat=.66):
    global rgb, a
    c, m = bone(col, row)
    k = size / max(c.shape)
    cx, cy, s, r = c.shape[1] / 2, c.shape[0] / 2, np.sin(np.radians(turn)), np.cos(np.radians(turn))
    M = np.float32([[k * r, -k * s, 0], [k * s * flat, k * r * flat, 0]])
    M[:, 2] = np.float32([x, y]) - M[:, :2] @ np.float32([cx, cy])
    v, m = (cv2.warpAffine(q, M, (W, H), flags=cv2.INTER_AREA) for q in (c, m))
    shade = cv2.GaussianBlur(cv2.warpAffine(m, np.float32([[1, 0, 9], [0, 1, 13]]), (W, H)), (0, 0), 9)
    rgb = rgb * (1 - .75 * shade[..., None])
    ink = np.clip((v - .18) * 1.5, 0, 1) ** 1.5
    tone = np.stack([ink * 205 + 13, ink * 196 + 11, ink * 190 + 11], -1)
    a = np.maximum(a, m)
    rgb = rgb * (1 - m[..., None]) + tone * m[..., None]
lays(2, 1, 335, 470, 270, -8, .8)      # skull
lays(1, 1, 620, 440, 380, 18)           # shin
lays(3, 2, 500, 600, 330, -70)         # hand
lays(0, 0, 780, 570, 340, 10)          # rib
cv2.imwrite(out, np.dstack([rgb, a * 255]).clip(0, 255).astype(np.uint8))
