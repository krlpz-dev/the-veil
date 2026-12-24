#!/usr/bin/env python3
"""The water of the lake of the White Lady before she comes: lac_1.png, made to go with the painting of her hand (scene_calm.webp). Then ui_scenes.py.

    python3 tools/ui_lake.py <where it goes>
"""
import os, sys
import cv2
import numpy as np

out = sys.argv[1]; W, H = 1152, 2048
up = lambda a: cv2.resize(a, (W, H), interpolation=cv2.INTER_CUBIC)
soft = lambda a, s: cv2.GaussianBlur(a, (0, 0), s)
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
rng = np.random.default_rng(3); cloud = lambda n: up(soft(rng.normal(0, 1, (n * 2, n)).astype(np.float32), 1.0)); mist = cloud(9) * 1.6 + cloud(22) * .7

# 1. The water: rings that die away, and a little light that comes from nowhere.
cx, cy = .555 * W, .579 * H
r = np.hypot(xx - cx + 14 * mist, (yy - cy + 9 * mist) * 1.16)
rings = .5 + .5 * np.sin(np.sqrt(r) * 2.15 + mist * .35); wide = np.exp(-(r / 420) ** 2)
v = .17 + .07 * mist + .16 * wide * (rings ** 3 - .25) * (1 + .5 * mist) + .10 * np.exp(-((xx - cx - 150) / 260) ** 2 - ((yy - cy + 40) / 330) ** 2)
gleam = np.exp(-((xx - cx - 34 * mist) / 90) ** 2) * (.25 + .75 * rings) * np.clip(1 - np.abs(yy - cy) / 760, 0, 1); v += .22 * gleam
v *= np.clip(1.15 - np.hypot((xx - cx) / 760, (yy - cy) / 1010), .12, 1); v += rng.normal(0, .018, v.shape)
lac = np.clip(v, 0, 1).astype(np.float32); cv2.imwrite(os.path.join(out, 'lac_1.png'), np.uint8(lac * 255 + .5))
