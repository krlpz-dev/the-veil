#!/usr/bin/env python3
"""Turns the engraved artworks into what the interface prints.

    python3 tools/ui_art.py FOLDER_WITH_THE_ORIGINALS [name ...]

The dithering itself is done by the game (src/ui/press.js), dot by dot, at the size of the screen that shows it, so the
files keep plain tones: each picture is one grey WebP, the tone on top and the density of the third ink (dried blood)
right under it. The originals are not in the repository.
"""
import json, os, sys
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


# ---- the eye: two states of one engraving, and the curves of its lids (traced once on the original)
S, OX, OY = 1500 / 1100, 160, 640
CURVES = {
    'up': [(100, 452), (135, 432), (170, 398), (210, 362), (250, 330), (300, 294), (350, 261), (400, 234), (450, 214), (500, 202), (550, 198), (600, 200), (650, 211), (700, 232), (750, 262), (800, 300), (850, 350), (885, 398), (985, 400)],
    'low': [(100, 456), (135, 448), (165, 470), (210, 474), (250, 478), (300, 491), (350, 508), (400, 525), (450, 538), (500, 546), (550, 549), (600, 548), (650, 541), (700, 527), (750, 506), (800, 476), (850, 434), (885, 402), (985, 402)],
    'fold': [(100, 440), (135, 395), (170, 345), (210, 275), (250, 218), (300, 168), (350, 133), (400, 108), (450, 95), (500, 89), (550, 88), (600, 90), (650, 97), (700, 112), (750, 135), (800, 167), (850, 210), (900, 265), (950, 330), (985, 392)],
    'shut': [(100, 440), (135, 415), (170, 398), (210, 392), (250, 393), (300, 396), (350, 403), (400, 413), (450, 423), (500, 431), (550, 436), (600, 438), (650, 437), (700, 433), (750, 429), (800, 425), (850, 420), (900, 413), (950, 405), (985, 398)],
}
PUPIL, WINDOW = (906.7, 1134.0), (1680, 1640)  # original pixels
IRIS, HOLE = 243, 77
EYE = (544, 531)


def eye(src):
    from scipy.interpolate import PchipInterpolator
    from scipy.ndimage import map_coordinates, gaussian_filter
    op, cl = (np.asarray(Image.open(os.path.join(src, f'eye_{n}_a.png')).convert('L')).astype(np.float32) / 255 for n in ('open', 'closed'))
    # The engraver left a window reflected in the iris. There is no window: turn the fibres of the top over it.
    cx, cy = PUPIL
    yy, xx = np.mgrid[0:op.shape[0], 0:op.shape[1]].astype(np.float32)
    r, a = np.hypot(xx - cx, yy - cy), np.degrees(np.arctan2(yy - cy, xx - cx)) % 360
    turned = map_coordinates(op, [cy + r * np.sin(np.radians(a + 74)), cx + r * np.cos(np.radians(a + 74))], order=1, mode='nearest')
    glare = gaussian_filter((((xx - 806) / 66) ** 2 + ((yy - 1036) / 74) ** 2 < 1).astype(np.float32), 7) * (r > HOLE + 4)
    op = op * (1 - glare) + turned * glare
    op = np.where(r < HOLE - 6, 0, op)
    l, t = cx - WINDOW[0] / 2, cy - WINDOW[1] / 2
    W, H = EYE; k = W / WINDOW[0]
    cut = lambda v: np.asarray(grey(v).crop((round(l), round(t), round(l + WINDOW[0]), round(t + WINDOW[1]))).resize(EYE, Image.LANCZOS)).astype(np.float32) / 255
    e = edge(W, H, 2, 26)
    O, C = (levels(cut(v), .075, .86, .92) * e for v in (op, cl))
    save(grey(O), 'eye_open.webp', 66)
    lid = (round((300 - l) * k), round((750 - t) * k), round((1535 - l) * k), round((1440 - t) * k))
    save(grey(C).crop(lid), 'eye_lid.webp', 66)
    knots = 48; x0, x1 = OX + 100 * S, OX + 985 * S; xs = np.linspace(x0, x1, knots)
    fit = {n: PchipInterpolator(*zip(*[(OX + x * S, OY + y * S) for x, y in p]))(xs) for n, p in CURVES.items()}
    data = {'size': EYE, 'lid': lid, 'pupil': [round((cx - l) * k, 2), round((cy - t) * k, 2)], 'hole': round(HOLE * k, 2), 'iris': round(IRIS * k, 2),
            'x': [round((x0 - l) * k, 2), round((x1 - l) * k, 2)], **{n: [round((v - t) * k, 1) for v in vals.tolist()] for n, vals in fit.items()}}
    with open(os.path.join(OUT, 'eye.json'), 'w') as f:
        json.dump(data, f, separators=(',', ':'))
    print('eye.json', os.path.getsize(os.path.join(OUT, 'eye.json')), 'bytes', data['pupil'], data['iris'], data['hole'])


def frame(src):
    """The carved frame: tone only, kept at its own proportions."""
    path = os.path.join(src, 'frame_a.png')
    if not os.path.exists(path):
        print('frame waits'); return
    lum, _ = tones(Image.open(path))
    ys, xs = np.nonzero(np.asarray(grey(lum).filter(ImageFilter.GaussianBlur(5))) > 34)
    l, r, t, b = xs.min(), xs.max(), ys.min(), ys.max()
    im = grey(levels(lum, .06, .66, .85)).crop((l, t, r + 1, b + 1)).resize((320, 400), Image.LANCZOS)
    save(im, 'frame.webp', 78)
    v = np.asarray(im).astype(np.float32); mid = v[180:220].mean(0); print('frame inner edges', int(np.argmax(mid[40:] < 6)) + 40)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    src, want = sys.argv[1], sys.argv[2:]
    for i in PLATES:
        if not want or i in want: plate(src, i)
    if not want or 'eye' in want: eye(src)
    if not want or 'frame' in want: frame(src)
