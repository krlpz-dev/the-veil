#!/usr/bin/env python3
"""What he keeps his things in: an old leather purse, patched once.

    python3 tools/ui_leather.py THINGS_B.png public/assets/ui

Writes purse.webp: its tones, and under them its shape, cut out of the painted sheet. The coins are drawn by src/ui/purse.js, the bag on his shoulder by src/ui/signs.js.
"""
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd

PURSE, HIGH = (604, 566, 964, 970), 150                           # where it is on the painted sheet, and how high it is here
PATCH = [(168, 262), (246, 250), (262, 322), (182, 340)]          # a piece sewn on its belly, in pixels of the purse


def shape(t, low):
    return nd.binary_fill_holes(nd.binary_closing(np.pad(t > low, 6), iterations=3))[6:-6, 6:-6]


def patched(im):
    """Another leather, darker, with its own grain and a thread all round."""
    t = np.asarray(im, float); m = Image.new('L', im.size, 0); ImageDraw.Draw(m).polygon(PATCH, fill=255); a = np.asarray(m.filter(ImageFilter.GaussianBlur(1.2)), float) / 255
    rng = np.random.default_rng(7); grain = nd.gaussian_filter(rng.normal(0, 1, t.shape), (1.2, 5)) * 26; t = t * (1 - a) + a * np.clip(nd.gaussian_filter(t, 9) * 0.72 + 14 + grain, 0, 255)
    out = Image.fromarray(np.clip(t, 0, 255).astype(np.uint8)); g = ImageDraw.Draw(out); g.line([*PATCH, PATCH[0]], fill=8, width=5, joint='curve')
    for (ax, ay), (bx, by) in zip(PATCH, PATCH[1:] + PATCH[:1]):
        n = max(2, round(np.hypot(bx - ax, by - ay) / 24)); d = np.array([bx - ax, by - ay], float); d /= np.hypot(*d); q = np.array([-d[1], d[0]])
        for i in range(n):
            c = np.array([ax, ay]) + (np.array([bx, by]) - np.array([ax, ay])) * (i + 0.5) / n + d * rng.uniform(-2, 2); g.line([tuple(c - q * 11 - d * 3), tuple(c + q * 11 + d * 3)], fill=238, width=7)
    # what years have rubbed off
    for x, y, l, k in ((52, 300, 46, -0.5), (74, 338, 34, -0.3), (120, 372, 40, 0.1), (96, 214, 26, -1.1), (262, 372, 22, 0.5)):
        for j in range(4): g.line([(x + j * 7, y + j * 5), (x + j * 7 + l * np.cos(k), y + j * 5 + l * np.sin(k))], fill=150 + j * 14, width=2)
    return out


def page(t, m, w, h, out, name):
    a = np.vstack([np.asarray(Image.fromarray(p.astype(np.uint8)).resize((w, h), Image.LANCZOS)) for p in (t, m * 255)]); Image.fromarray(a).save(f'{out}/{name}.webp', quality=88, method=6); print(name, w, h)


def main():
    src, out = sys.argv[1:3]; im = Image.open(src).convert('L').crop(PURSE); m = shape(np.asarray(im), 14); t = np.clip((np.asarray(patched(im), float) - 12) * 1.75, 0, 255) * m
    page(t, m, round(im.width * HIGH / im.height), HIGH, out, 'purse')


main()
