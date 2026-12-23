#!/usr/bin/env python3
"""The Lady of the title: from one tall engraving, the picture the title prints and the map of what floats in it.

    python3 tools/ui_title.py lady.png [public/assets/ui]

title.webp      the engraving, grey, a little sharper than drawn
title_map.webp  R: how much this part of her floats (0 face, hands and bust, 1 the ends of the veils). G: what is her (1) and what is behind her (0). Small and soft.
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

src = Image.open(sys.argv[1]).convert('L')
out = Path(sys.argv[2] if len(sys.argv) > 2 else Path(__file__).resolve().parent.parent / 'public/assets/ui')
W, H = 810, 1440

im = src.resize((W, H), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.1, 60, 0))
a = np.asarray(im).astype(np.float32)
# the paper of the engraving is not quite black: it is, here
a = np.clip((a - 14) * 255 / (255 - 14), 0, 255)
# the last lines of the dress go out before the edge of the picture, where one reads
y = np.linspace(0, 1, H)[:, None]
a *= 1 - np.clip((y - 0.745) / 0.115, 0, 1) ** 1.3 * 0.94
Image.fromarray(a.astype(np.uint8)).save(out / 'title.webp', quality=80, method=6)

# her outline, veils included, in thousandths of the width and of the height
HER = [(486, 232), (572, 252), (612, 305), (672, 380), (765, 428), (752, 495), (695, 530), (750, 566), (806, 614), (902, 676), (896, 722), (820, 752), (840, 806), (766, 846), (700, 872), (490, 886), (287, 864), (150, 832),
       (190, 770), (84, 700), (72, 664), (190, 606), (260, 586), (218, 494), (150, 462), (156, 366), (300, 330), (355, 292), (408, 246)]
w, h = 180, 320
m = Image.new('L', (w * 4, h * 4), 0)
ImageDraw.Draw(m).polygon([(x / 1000 * w * 4, y / 1000 * h * 4) for x, y in HER], fill=255)
m = m.resize((w, h), Image.LANCZOS)
her = np.asarray(m.filter(ImageFilter.GaussianBlur(4))).astype(np.float32) / 255

# what does not move: capsules from the head to the belt, from the shoulders to the hands
yy, xx = np.mgrid[0:h, 0:w]; px = (xx + .5) / w * (W / H); py = (yy + .5) / h
def capsule(x0, y0, x1, y1, r0, r1):
    ax, ay, bx, by = x0 * W / H, y0, x1 * W / H, y1
    t = np.clip(((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2), 0, 1)
    return np.hypot(px - ax - t * (bx - ax), py - ay - t * (by - ay)) - (r0 + t * (r1 - r0))
d = np.minimum.reduce([capsule(.5, .30, .5, .47, .066, .085), capsule(.5, .47, .5, .57, .085, .07), capsule(.36, .52, .5, .45, .035, .03), capsule(.64, .52, .5, .45, .035, .03)])
floats = np.clip(d / 0.20, 0, 1) ** 1.25
floats = np.maximum(floats, np.clip((py - .60) / .30, 0, 1) * 0.55)          # the dress hangs, and hangs less and less
r = np.asarray(Image.fromarray((floats * her * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(3)))
rgb = np.dstack([r, (her * 255).astype(np.uint8), np.zeros_like(r)])
Image.fromarray(rgb).save(out / 'title_map.webp', lossless=True, method=6)
print({p: (out / p).stat().st_size for p in ('title.webp', 'title_map.webp')})
if '--look' in sys.argv:
    o = np.asarray(im.resize((w * 4, h * 4))).astype(np.float32); k = np.asarray(Image.fromarray(rgb).resize((w * 4, h * 4))).astype(np.float32)
    Image.fromarray(np.clip(np.dstack([o * .6 + k[..., 0] * .5, o * .6 + k[..., 1] * .18, o * .6]), 0, 255).astype(np.uint8)).save('/tmp/look/map.jpg', quality=88)
