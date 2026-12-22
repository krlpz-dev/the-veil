#!/usr/bin/env python3
"""Turns the engraved artworks into what the interface prints.

    python3 tools/ui_art.py FOLDER_WITH_THE_ORIGINALS [name ...]

The dithering itself is done by the game (src/ui/press.js), dot by dot, at the size of the screen that shows it, so the
files keep plain tones: each picture is one grey WebP, the tone on top and the density of the third ink (dried blood)
right under it. The originals are not in the repository.
"""
import os, sys
import numpy as np
from PIL import Image, ImageFilter

OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'assets', 'ui')
PLATE = (288, 360)

# id: file, box (centre x, centre y, width) in fractions of the original, black point, white point, gamma
PLATES = {
    'os_noir': ('os_noir_a', (.50, .50, .94), .060, .74, .80), 'clou': ('clou_a', (.50, .53, .94), .060, .66, .82),
    'hache': ('hache_a', (.50, .52, .95), .060, .66, .84), 'alliance': ('alliance_a', (.49, .50, .90), .060, .66, .84),
    'cloche': ('cloche_a', (.50, .52, .88), .060, .66, .82), 'meche': ('meche_a', (.50, .53, .86), .060, .76, .82),
    'lance': ('lance_a', (.47, .52, .94), .060, .60, .84), 'page': ('page_a', (.50, .50, .94), .060, .70, .82),
    'fiole': ('fiole_a', (.50, .50, .92), .060, .70, .82), 'cendre': ('cendre_a', (.50, .47, .88), 0, 1, 1),
    'epee': ('epee_a', (.50, .50, .94), .060, .68, .82), 'dague': ('dague_a', (.50, .50, .94), .060, .68, .82),
    'or': ('or_a', (.50, .50, .94), .060, .70, .82),
    'corde': ('corde_a', (.50, .50, .92), .060, .70, .82), 'aiguille': ('aiguille_a', (.50, .50, .92), .060, .72, .82),
    # four subjects on one sheet
    'bague': ('sheet_a', (.232, .250, .415), .060, .74, .84), 'dent': ('sheet_a', (.752, .270, .400), .060, .84, .92),
    'main': ('sheet_a', (.250, .742, .440), .060, .62, .80), 'casque': ('sheet_a', (.754, .742, .445), .050, .56, .80),
}


def tones(im):
    a = np.asarray(im.convert('RGB')).astype(np.float32) / 255
    lum = a @ np.array([.30, .55, .15], np.float32)
    red = np.clip((a[..., 0] - np.maximum(a[..., 1], a[..., 2]) * 1.22 - .012) * 8, 0, 1)
    return lum, red


def levels(v, lo, hi, gamma):
    return np.clip((v - lo) / (hi - lo), 0, 1) ** gamma


def sharpen(v, radius, amount):
    im = Image.fromarray((np.clip(v, 0, 1) * 255).astype(np.uint8))
    return np.clip(v + (v - np.asarray(im.filter(ImageFilter.GaussianBlur(radius))).astype(np.float32) / 255) * amount, 0, 1)


def edge(w, h, m, soft):
    """1 inside, 0 on the border: the paper of the original has light edges that must not be printed."""
    x = np.minimum(np.arange(w), np.arange(w)[::-1]); y = np.minimum(np.arange(h), np.arange(h)[::-1])
    f = lambda d: np.clip((d - m) / soft, 0, 1)
    return np.outer(f(y), f(x))


def grey(v):
    return Image.fromarray((np.clip(v, 0, 1) * 255 + .5).astype(np.uint8), 'L')


def save(im, name, quality):
    p = os.path.join(OUT, name); tmp = p + '.tmp.webp'
    im.convert('RGB').save(tmp, 'WEBP', quality=quality, method=6); os.replace(tmp, p)
    print(f'{name:22s} {im.width}x{im.height} {os.path.getsize(p):7d} bytes')


def box(im, cx, cy, w, ratio):
    pw = im.width * w; ph = pw * ratio
    l, t = im.width * cx - pw / 2, im.height * cy - ph / 2
    return im.crop((round(l), round(t), round(l + pw), round(t + ph)))


# The hand pressed into the ash, traced on the original (fractions of its width and height): the drawing lost it in the light.
HAND = [(150, 302), (182, 305), (198, 350), (236, 352), (238, 316), (262, 258), (294, 256), (296, 280), (276, 330), (292, 330), (318, 264), (350, 258), (362, 272), (340, 304), (318, 338), (332, 350), (360, 296),
        (388, 288), (394, 302), (372, 330), (334, 368), (344, 376), (402, 338), (424, 346), (420, 364), (362, 392), (350, 400), (330, 430), (280, 448), (220, 444), (176, 424), (160, 390), (152, 340)]


def ash(im, b):
    """A bowl of ash: the print of the hand goes dark, and the embers under it are the only red."""
    from PIL import ImageDraw
    from scipy.ndimage import gaussian_filter as soft
    w, h = PLATE; mask = Image.new('L', im.size, 0); ImageDraw.Draw(mask).polygon([(x / 560 * im.width, y / 700 * im.height) for x, y in HAND], fill=255)
    cut = lambda i, m: np.asarray(box(i, *b, h / w).resize((w, h), Image.LANCZOS).convert(m)).astype(np.float32) / 255
    hand = cut(mask.filter(ImageFilter.GaussianBlur(9)), 'L'); rgb = cut(im, 'RGB'); lum = rgb @ np.array([.30, .55, .15], np.float32)
    lum = np.clip(lum + (lum - soft(lum, 8)) * .7, 0, 1); t = levels(lum, .07, .72, .95) * (1 - .6 * hand)
    hot = np.clip((rgb[..., 0] - np.maximum(rgb[..., 1], rgb[..., 2]) * 1.35 - .04) * 10, 0, 1) * hand
    e = edge(w, h, 4, 16)
    return np.clip(sharpen(t, 1.0, .5) + soft(hot, 1.4) * 2.2, 0, 1) * e, np.clip(soft(hot, 1.0) * 3 + soft(hot, 5) * 14, 0, 1) * e


def plate(src, id):
    file, b, lo, hi, gamma = PLATES[id]
    path = os.path.join(src, file + '.png')
    if not os.path.exists(path):
        print(id, 'waits for', file); return
    w, h = PLATE
    if id == 'cendre':
        t, r = ash(Image.open(path).convert('RGB'), b); save(grey(np.vstack([t, np.where(r < .06, 0, r)])), 'plate_cendre.webp', 80); return
    im = box(Image.open(path).convert('RGB'), *b, h / w).resize((w * 2, h * 2), Image.LANCZOS)
    lum, red = tones(im)
    small = lambda v: np.asarray(grey(v).resize((w, h), Image.LANCZOS)).astype(np.float32) / 255
    e = edge(w, h, 4, 16)
    t = sharpen(levels(small(lum), lo, hi, gamma), 1.0, .5) * e
    r = np.asarray(grey(small(red)).filter(ImageFilter.GaussianBlur(.7))).astype(np.float32) / 255 * e
    save(grey(np.vstack([t, np.where(r < .06, 0, r)])), f'plate_{id}.webp', 80)


# The carver had put four closed eyes on the frame. What this place knows is a hole and what parts around it: centre of each
# (in the kept picture), half length along the band, half height across it, lying down or upright.
EYES = [(157, 19, 31, 13, 0), (158, 380, 31, 13, 0), (19, 200, 31, 13, 1), (300, 200, 31, 13, 1)]


def parted(v, x0, y0, a, b, up):
    """A panel dressed flat, five strokes of the chisel that part round a drilled hole."""
    h, w = v.shape; y, x = np.mgrid[0:h, 0:w].astype(np.float32); p, q = x - x0, y - y0
    if up: p, q = q, p
    soft = lambda e0, e1, d: np.clip((e1 - d) / (e1 - e0), 0, 1)
    box = soft(a - 1, a + 1, np.abs(p)) * soft(b - 1, b + 1, np.abs(q)); hole, flow = 4.3, 3.1
    r2 = np.maximum(p * p + q * q, flow * flow); psi = q * (1 - flow * flow / r2); d = np.abs(psi / 4.6 - np.round(psi / 4.6)) * 4.6
    cut = soft(.35, 1.35, d) * (np.abs(np.round(psi / 4.6)) <= 2) * soft(a - 5, a - 2, np.abs(p) + 2 * (np.round(psi / 4.6) % 2))
    grain = np.random.default_rng(7).standard_normal(v.shape) * .035
    band = np.median(v[(box > .9)]) * .9 + .06
    flat = band * (1.12 - .30 * np.abs(q) / b) + grain; lit = np.roll(cut, 1, 1 if up else 0) * (1 - cut)
    flat = flat * (1 - .86 * cut) + .16 * lit; rim = soft(0, 1.3, np.abs(np.maximum(np.abs(p) - a, np.abs(q) - b) + 1.2)) * box
    flat = flat * (1 - .75 * rim); r = np.sqrt(p * p + q * q); flat = np.where(r < hole + .6, flat * soft(hole - .5, hole + .6, hole * 2 - r + .1) , flat)
    return v * (1 - box) + np.clip(flat, 0, 1) * box


def frame(src):
    """The carved frame: tone only, kept at its own proportions."""
    path = os.path.join(src, 'frame_a.png')
    if not os.path.exists(path):
        print('frame waits'); return
    lum, _ = tones(Image.open(path))
    ys, xs = np.nonzero(np.asarray(grey(lum).filter(ImageFilter.GaussianBlur(5))) > 34)
    l, r, t, b = xs.min(), xs.max(), ys.min(), ys.max()
    im = grey(levels(lum, .06, .66, .85)).crop((l, t, r + 1, b + 1)).resize((320, 400), Image.LANCZOS)
    v = np.asarray(im).astype(np.float32) / 255
    for e in EYES: v = parted(v, *e)
    im = grey(v); save(im, 'frame.webp', 78)
    v = np.asarray(im).astype(np.float32); mid = v[180:220].mean(0); print('frame inner edges', int(np.argmax(mid[40:] < 6)) + 40)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    src, want = sys.argv[1], sys.argv[2:]
    for i in PLATES:
        if not want or i in want: plate(src, i)
    if not want or 'frame' in want: frame(src)
