#!/usr/bin/env python3
"""What he keeps his things in: an old leather purse, patched once, and the bag he has on his shoulder.

    python3 tools/ui_leather.py THINGS_B.png public/assets/ui

Writes purse.webp and satchel.webp: their tones, and under them their shapes. The purse is cut out of the painted sheet, the bag is drawn here. The coins are drawn by src/ui/purse.js.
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


def satchel(S=480):
    """It hangs by its strap, seen from the front: a soft bag, a flap that has taken the shape of what is under it, one belt."""
    W, H = S, round(S * 1.04); y, x = np.mgrid[:H, :W].astype(float); u, v = x / W, y / H; t = np.zeros((H, W)); a = np.zeros((H, W), bool); rng = np.random.default_rng(11)
    grain = nd.gaussian_filter(rng.normal(0, 1, (H, W)), 5) * 5; grain += nd.gaussian_filter(rng.normal(0, 1, (H, W)), 1.4) * 1.2
    def put(m, tone, edge=7):
        nonlocal t, a
        t = np.where(m, tone, t); rim = m & ~nd.binary_erosion(m, iterations=edge); t = np.where(rim, 4, t); a |= m
    lit = 1.28 - 0.5 * u - 0.42 * v
    for side in (-1, 1):                                                                          # the strap goes up on both sides, to whatever it hangs from
        k = np.clip(v / 0.42, 0, 1); c = 0.5 + side * (0.035 + 0.345 * k ** 0.8); w = 0.036; put((np.abs(u - c) < w) & (v < 0.43), 176 * lit + grain * 5 + 50 * (np.abs(u - c + 0.012) < 0.012), 6)
    half = 0.40 + 0.085 * np.sin(np.clip((v - 0.33) / 0.62, 0, 1) * np.pi * 0.72) + 0.006 * np.sin(v * 40); foot = 0.955 - 0.5 * np.clip(np.abs(u - 0.5) - 0.24, 0, 1) ** 1.7 + 0.008 * np.sin(u * 23)
    body = (np.abs(u - 0.5) < half) & (v > 0.33) & (v < foot); fold = 34 * np.sin(u * 27 + 4 * np.sin(v * 9)) * np.clip((v - 0.62) * 3, 0, 1); put(body, 104 * lit + fold + grain * 6)
    lip = 0.775 - 1.5 * np.abs(u - 0.49) ** 2.6 + 0.01 * np.sin(u * 29); flap = (np.abs(u - 0.5) < half + 0.018) & (v > 0.30 + 0.55 * np.clip(np.abs(u - 0.5) - 0.33, 0, 1)) & (v < lip)
    bulge = 92 * np.exp(-(((u - 0.33) / 0.19) ** 2 + ((v - 0.47) / 0.13) ** 2)) + 40 * np.exp(-(((u - 0.72) / 0.11) ** 2 + ((v - 0.52) / 0.12) ** 2)); t = np.where(body & (v < lip + 0.085), t * 0.3, t); put(flap, 124 * lit + bulge + grain * 8)
    edge = flap & (v > lip - 0.055) & (v < lip - 0.022); t = np.where(edge, 236 * np.clip(lit + 0.2, 0, 1), t)      # worn pale where the hand takes it
    put((np.abs(u - 0.5) < 0.058) & (v > 0.5) & (v < 0.9), 196 * lit + grain * 5, 7); k = np.maximum(np.abs(u - 0.5) / 0.105, np.abs(v - 0.72) / 0.066); put((k < 1), 250, 4); t = np.where((k < 0.52), 20, t); t = np.where((np.abs(u - 0.5) < 0.012) & (k < 0.6), 235, t)
    for x0, y0, x1, y1 in ((0.2, 0.62, 0.3, 0.57), (0.67, 0.42, 0.77, 0.45), (0.15, 0.84, 0.23, 0.8)):                                                                                      # scratches
        n = np.clip(((u - x0) * (x1 - x0) + (v - y0) * (y1 - y0)) / ((x1 - x0) ** 2 + (y1 - y0) ** 2), 0, 1); t = np.where(np.hypot(u - x0 - n * (x1 - x0), v - y0 - n * (y1 - y0)) < 0.008, 228, t)
    return np.clip(t, 0, 255), a


def page(t, m, w, h, out, name):
    a = np.vstack([np.asarray(Image.fromarray(p.astype(np.uint8)).resize((w, h), Image.LANCZOS)) for p in (t, m * 255)]); Image.fromarray(a).save(f'{out}/{name}.webp', quality=88, method=6); print(name, w, h)


def main():
    src, out = sys.argv[1:3]; im = Image.open(src).convert('L').crop(PURSE); m = shape(np.asarray(im), 14); t = np.clip((np.asarray(patched(im), float) - 12) * 1.75, 0, 255) * m
    page(t, m, round(im.width * HIGH / im.height), HIGH, out, 'purse'); page(*satchel(), 120, 125, out, 'satchel')


main()
