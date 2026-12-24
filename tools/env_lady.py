#!/usr/bin/env python3
"""The White Lady of the lake (src/gfx/lake.js), cut out of the painting where she stands on the water: public/assets/env/lady.webp.

    python3 tools/env_lady.py <sources-jeu> [<public/assets/env>]

Her veil lets the night through: what is dark in it is see-through. The foot of the picture is where she touches the water.
"""
import os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd

BOX = (52, 284, 1100, 1272)                      # in the painting, 1152 x 2048: from the top of her head to her feet
HIGH = 288                                       # pixels

src, out = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(__file__), '../public/assets/env')
t = np.asarray(Image.open(os.path.join(src, 'vues/dame_eau_1.png')).convert('L').crop(BOX), np.float32) / 255
soft = nd.gaussian_filter(t, 2)
body = nd.binary_fill_holes(nd.binary_closing(soft > .2, iterations=9)); lab, n = nd.label(body); body = lab == 1 + np.argmax(nd.sum(body, lab, range(1, n + 1)))
near = np.clip(nd.gaussian_filter(nd.binary_erosion(body, iterations=2).astype(np.float32), 2), 0, 1)
a = near * np.clip((soft - .06) / .3, 0, 1) ** .8
H, W = t.shape; a *= np.clip((H - np.arange(H)[:, None]) / 14, 0, 1)      # her hem goes into the water
c = np.clip(t / np.maximum(np.clip(a, .35, 1), .01), 0, 1) * .92
w = round(W * HIGH / H); small = lambda v: np.asarray(Image.fromarray(np.uint8(np.clip(v, 0, 1) * 255 + .5)).resize((w, HIGH), Image.LANCZOS), np.float32) / 255
A = small(a); C = small(c * a) / np.maximum(A, .02); g = np.uint8(np.clip(C, 0, 1) * 255 + .5)
f = os.path.join(out, 'lady.webp'); Image.fromarray(np.dstack([g, g, g, np.uint8(A * 255 + .5)])).save(f, quality=84, alpha_quality=88, method=6, exact=True); print(f, (w, HIGH), os.path.getsize(f), 'bytes')
