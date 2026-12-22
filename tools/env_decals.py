#!/usr/bin/env python3
"""Flat ground decals, seen from straight above, and the final env.json.
   python3 -I tools/env_decals.py RAW_DIR OUT_DIR"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cv2
import numpy as np
from scipy import ndimage as ndi

from env_lib import (bands, bleed, blur, encode_normal, half_normal, load, lum, normal_from, pack, save_webp, shrink, slope, smooth, split_sheet,
                     tone, trim_edge)
from env_lay import drop, leaves, noise

SHEET = (4, 3, ['roots_flat', 'cracks', 'cracks_2', 'scratches', 'stain', 'puddle', 'leaves_red', 'leaves_brown', 'moss', 'moss_2',
                'ash', 'drag_marks'])
# size: metres across (the longest side of the square). ppm: atlas texels per metre. bump: relief. soft: keeps half tones in alpha.
# warp: the painted outline is bent by this share of the size (nothing symmetrical lies on a real ground).
DECALS = {
    'medallion': dict(size=7.2, ppm=136, lum=.33, sat=.7, bump=1.0, kind='stone'),
    'roots_flat': dict(size=4.0, ppm=100, lum=.19, sat=.75, bump=1.2, kind='raised', warp=.035),
    'cracks': dict(size=4.0, ppm=96, lum=.09, sat=.5, bump=1.0, kind='sunk'),
    'cracks_2': dict(size=4.0, ppm=96, lum=.09, sat=.5, bump=1.0, kind='sunk'),
    'scratches': dict(size=1.4, ppm=150, lum=.42, sat=.6, bump=1.0, kind='sunk'),
    'stain': dict(size=2.4, ppm=100, lum=.13, sat=.9, bump=.4, kind='flat', soft=True, warp=.05),
    'puddle': dict(size=2.4, ppm=110, lum=.16, sat=.6, bump=.5, kind='water', soft=True),
    'leaves_red': dict(size=2.6, ppm=110, lum=.19, sat=1.0, bump=1.1, kind='raised'),
    'leaves_brown': dict(size=2.6, ppm=110, lum=.27, sat=.75, bump=1.1, kind='raised'),
    'moss': dict(size=2.4, ppm=110, lum=.22, sat=.72, bump=1.0, kind='moss', soft=True),
    'moss_2': dict(size=2.4, ppm=110, lum=.22, sat=.72, bump=1.0, kind='moss', soft=True),
    'ash': dict(size=2.2, ppm=110, lum=.24, sat=.4, bump=.9, kind='raised', soft=True),
    'drag_marks': dict(size=3.0, ppm=100, lum=.17, sat=.7, bump=1.2, kind='sunk', soft=True, warp=.02),
    'page_ground': dict(size=.5, ppm=160, bump=1.0, kind='page', soft=True),
}


def square(s):
    """Centres the picture in a square canvas."""
    h, w = s.shape[:2]
    n = max(h, w)
    out = np.zeros((n, n, 4), np.float32)
    y, x = (n - h) // 2, (n - w) // 2
    out[y:y + h, x:x + w] = s
    return bleed(out, .5)


def bent(s, amount, rng):
    """Bends a square picture with a slow noise."""
    n = s.shape[0]
    dx, dy = [(noise(n, n * .16, rng) + noise(n, n * .06, rng) * .35) * amount * n for _ in range(2)]
    y, x = np.mgrid[0:n, 0:n].astype(np.float32)
    pm = np.dstack([s[..., :3] * s[..., 3:], s[..., 3]]).astype(np.float32)
    q = cv2.remap(pm, x + dx, y + dy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)
    return bleed(np.dstack([q[..., :3] / np.maximum(q[..., 3:], 1e-3), q[..., 3]]), .5)


def litter(piles, n, ppm, rng, count, length):
    """Dead leaves fallen as they please: thick here, rare there. piles: [(leaves, share)]."""
    c = np.zeros((n, n, 4), np.float32)
    crowd = noise(n, n * .13, rng) + noise(n, n * .05, rng) * .4
    shares = np.array([s for _, s in piles], float)
    i = 0
    while i < count:
        x, y = rng.uniform(.04, .96, 2) * n
        r = np.hypot(x / n - .5, y / n - .5) * 2
        if rng.random() > np.clip(1.05 - r, 0, 1) ** .8 or crowd[int(y), int(x)] < rng.normal(-.1, .8):
            continue
        pile = piles[rng.choice(len(piles), p=shares / shares.sum())][0]
        old = i / count                                                # the last ones to fall are the brightest
        drop(c, pile[rng.integers(0, len(pile))], x, y, length * ppm * rng.uniform(.75, 1.2), rng, (.45 + .6 * old) * rng.uniform(.8, 1.25), wrap=False, shade=.7)
        i += 1
    c[..., :3] /= np.maximum(c[..., 3:], 1e-3)
    return bleed(np.clip(c, 0, 1), .5)


def pool(n, soil, rng):
    """A puddle that found its own shape. Returns the picture and the water."""
    y, x = np.mgrid[-1:1:n * 1j, -1:1:n * 1j].astype(np.float32)
    far = np.hypot(x / .88, y / .66)
    f = 1 - far + noise(n, n * .11, rng) * .2 + noise(n, n * .05, rng) * .07 - smooth(.95, 1.3, far) * 1.5
    water, wet = smooth(.2, .24, f), smooth(-.2, .2, f)
    mud = soil[:n, :n] * .5
    sky = noise(n, n * .16, rng) * .5 + noise(n, n * .05, rng) * .2 + x * .5 - y * .6                    # what is left of a sky in it
    deep = np.array([.105, .118, .112]) * (1 + .38 * np.tanh(sky))[..., None] + soil[:n, :n] * .14 * smooth(.6, .2, f)[..., None]
    film = np.exp(-((f - .235) / .016) ** 2)[..., None] * .09          # the skin of the water, at its edge
    c = mud * (1 - water[..., None]) + deep * water[..., None] + film
    grain = lum(mud) / lum(mud).mean()
    return np.dstack([np.clip(c, 0, 1), np.maximum(water * .97, wet * smooth(.35, 1.5, 1.6 * wet + .55 - .3 * grain) * .85)]).astype(np.float32), water


def cushions(paint, n, ppm, rng, count, sizes=(.025, .085)):
    """Moss as it grows: small domes packed together, fewer and fewer towards the edge. paint: where the greens come from."""
    m = paint[..., 3] > .6
    ys, xs = np.nonzero(m)
    pal = paint[ys, xs, :3]
    y = lum(pal)
    pal = pal[(y > np.quantile(y, .3)) & (y < np.quantile(y, .95))]
    mean = pal.mean(0)
    crowd = noise(n, n * .1, rng) + noise(n, n * .035, rng) * .5
    grid = np.mgrid[0:n, 0:n].astype(np.float32)
    top, col = np.zeros((n, n), np.float32), np.zeros((n, n, 3), np.float32)
    ragged = noise(n, 2.2, rng) * .22 + noise(n, 5, rng) * .2
    i = 0
    while i < count:
        x, y = rng.uniform(.05, .95, 2) * n
        far = np.hypot(x / n - .5, y / n - .5) * 2
        if far > .97 or crowd[int(y), int(x)] < rng.normal(-.9 + 2.6 * far ** 2, .45):
            continue
        r = ppm * (sizes[0] + (sizes[1] - sizes[0]) * rng.random() ** 1.6) * (1.15 - .55 * far)
        k = int(r * 1.5) + 2
        b = np.s_[max(int(y) - k, 0):int(y) + k + 1, max(int(x) - k, 0):int(x) + k + 1]
        d = np.hypot(grid[1][b] - x, (grid[0][b] - y) * rng.uniform(.85, 1.2)) / r + ragged[b]
        h = np.sqrt(np.clip(1 - d * d, 0, 1)) * r * .62
        t = h > top[b] + (rng.random() < .25) * .6
        c = (pal[rng.integers(0, len(pal))] * .55 + mean * .45) * rng.uniform(.72, 1.22)
        col[b] = np.where(t[..., None], c, col[b])
        top[b] = np.where(t, np.maximum(h, top[b]), top[b])
        i += 1
    speck = noise(n, 1.1, rng) * .17 + noise(n, 2.6, rng) * .1
    lit = .5 + .62 * np.clip(top / (blur(top, ppm * .07) + .6), 0, 1.5) ** .8
    shade = np.clip(blur((top > 0).astype(np.float32), ppm * .02) * 1.3, 0, 1) * .5
    return np.dstack([np.clip(col * (lit * (1 + speck))[..., None], 0, 1), np.where(top > .4, 1, shade)]).astype(np.float32), top


def black_page(n, rng):
    """A sheet torn from the book: nothing on it but the Void, and the pale fibres of the tear."""
    y, x = np.mgrid[-1:1:n * 1j, -1:1:n * 1j].astype(np.float32)
    a = .16
    u, v = x * np.cos(a) - y * np.sin(a), x * np.sin(a) + y * np.cos(a)
    rag, fine = noise(n, n * .035, rng), noise(n, n * .012, rng)
    left = u + .60 + rag * .035 + fine * .018                          # the torn side
    others = np.minimum(np.minimum(.58 - u, .78 - v), v + .78) + noise(n, n * .09, rng) * .012 + rag * .006
    corner = (.95 - (u + v)) * .7 + rag * .03 + fine * .014            # and a corner gone
    d = np.minimum(np.minimum(left, others), corner)
    sheet = smooth(-.008, .012, d)
    tear = np.minimum(left, corner)
    pale = (smooth(.13 + rag * .03, .02, tear) + smooth(.06, .01, others) * .6).clip(0, 1) * (.85 + fine * .12).clip(.4, 1.1)
    c = pale[..., None] * np.array([.60, .54, .43]) + .002
    shade = smooth(-.16, .02, d) * .62
    fold = -np.abs(v - .05 + u * .06) * .5 - np.abs(u + .1) * .22       # it was folded in four
    height = (fold + noise(n, n * .2, rng) * .05 + smooth(.25, 0, others) * .1) * n * .22
    return np.dstack([np.where(sheet[..., None] > .5, c, .01), np.maximum(sheet, shade * (1 - sheet))]).astype(np.float32), height


def relief(s, d, known=None):
    y = lum(s[..., :3])
    a = s[..., 3]
    if d['kind'] == 'page':
        return normal_from(*slope(blur(known + smooth(.4, .9, a) * .8, .5)))
    if d['kind'] == 'moss':
        gx, gy = slope(blur(known, .5) + bands(y, (.8,))[0] * .16)
        return normal_from(gx * d['bump'], gy * d['bump'])
    b = bands(y, (.8, 2, 5, 11, 22))
    if d['kind'] == 'stone':
        h = b[0] * .25 + b[1] * .6 + b[2] * 1.2 + b[3] * 1.3 + b[4] * 1.0
    elif d['kind'] == 'sunk':
        h = -blur(a, .8) * 2.4 + b[1] * .15
    elif d['kind'] == 'water':                                         # a flat skin, a low bank
        h = -blur(known, 1.6) * 2.2 + (b[1] * .3 + b[2] * .5) * (1 - known)
    else:
        h = blur(a, 1.2) * 1.6 + b[0] * .25 + b[1] * .5 + b[2] * .7 + b[3] * .5
    gx, gy = slope(blur(h * .7, .35))
    k = d['bump']
    f = np.clip(blur(a, 1.0) * 1.4, 0, 1)
    return normal_from(gx * k * f, gy * k * f)


def build(raw, out, seed=11):
    rng = np.random.default_rng(seed)
    parts = {}
    img = load(os.path.join(raw, 'decals.png'))
    for name, s in zip(SHEET[2], split_sheet(img, SHEET[0], SHEET[1], reach=25, floor=.06)):
        if s is not None:
            parts[name] = s
    parts['medallion'] = load(os.path.join(raw, 'medallion.png'))
    red, brown = leaves(parts['leaves_red']), leaves(parts['leaves_brown'])
    tiles, known = {}, {}
    for name, d in DECALS.items():
        n = int(round(d['size'] * d['ppm']))
        if name == 'page_ground':
            t, h = black_page(n * 4, rng)
            tiles[name] = np.clip(cv2.resize(t, (n, n), interpolation=cv2.INTER_AREA), 0, 1)
            known[name] = cv2.resize(h.astype(np.float32), (n, n), interpolation=cv2.INTER_AREA) / 4
            continue
        if name == 'puddle':
            soil = cv2.resize(load(os.path.join(raw, 'mud.png'), False)[100:1300, 100:1300], (n * 2, n * 2), interpolation=cv2.INTER_AREA)
            t, w = pool(n * 2, soil / lum(soil).mean() * .2, rng)
            tiles[name] = cv2.resize(t, (n, n), interpolation=cv2.INTER_AREA)
            known[name] = cv2.resize(w, (n, n), interpolation=cv2.INTER_AREA)
            continue
        if name in ('moss', 'moss_2'):
            t, h = cushions(parts[name], n * 2, d['ppm'] * 2, rng, 1500 if name == 'moss' else 1100)
            t[..., :3] = tone(t[..., :3], d['lum'], d['sat'], mask=t[..., 3] > .9)
            tiles[name] = np.clip(cv2.resize(t, (n, n), interpolation=cv2.INTER_AREA), 0, 1)
            known[name] = cv2.resize(h, (n, n), interpolation=cv2.INTER_AREA) / 2
            continue
        if name in ('leaves_red', 'leaves_brown'):
            piles = [(red, .86), (brown, .14)] if name == 'leaves_red' else [(brown, .93), (red, .07)]
            s = litter(piles, n * 2, d['ppm'] * 2, rng, 250, .135)
        else:
            s = parts.get(name)
            if s is None:
                continue
            if name == 'medallion':
                s = trim_edge(s, 5)
                ys, xs = np.where(s[..., 3] > .5)
                s = s[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
            s = square(s)
        if d.get('warp'):
            s = np.pad(s, ((p := int(s.shape[0] * d['warp'] * 1.6), p), (p, p), (0, 0)))
            s = bent(s, d['warp'], rng)
        if d.get('soft'):
            t = shrink(s, n / s.shape[0], .4, .5)
            al = cv2.resize(s[..., 3], (t.shape[1], t.shape[0]), interpolation=cv2.INTER_AREA)
            t[..., 3] = smooth(.02, .9, al)
        else:
            t = shrink(s, n / s.shape[0], .5, .42)
        m = t[..., 3] > .5
        t[..., :3] = tone(t[..., :3], d['lum'], d['sat'], mask=m)
        tiles[name] = t
    sizes = {k: (t.shape[1], t.shape[0]) for k, t in tiles.items()}
    W = 2048
    for H in (1024, 1280, 1408, 1536, 1792, 2048):
        spots = pack(sizes, W, H) if sum(w * h for w, h in sizes.values()) < W * H else None
        if spots:
            break
    col, nrm, meta = np.zeros((H, W, 4), np.float32), np.full((H, W, 3), .5, np.float32), {}
    nrm[..., 2] = .9
    for k, t in tiles.items():
        x, y = spots[k]
        h, w = t.shape[:2]
        col[y:y + h, x:x + w] = t
        rough = np.full((h, w), .85, np.float32)
        r = relief(t, DECALS[k], known.get(k))
        if k == 'puddle':
            rough = .55 - .42 * known[k]
        nrm[y:y + h, x:x + w] = np.dstack([encode_normal(r), rough])
        meta[k] = dict(x=int(x), y=int(y), w=w, h=h, size=DECALS[k]['size'])
    cover = col[..., 3] > .02
    d, (iy, ix) = ndi.distance_transform_edt(~cover, return_indices=True)
    near = d < 16
    col[..., :3] = np.where(near[..., None], col[iy, ix, :3], .1)
    a = save_webp(os.path.join(out, 'decals.webp'), col, 76, alpha_quality=60)
    b = save_webp(os.path.join(out, 'decals_n.webp'), half_normal(nrm), 76)
    print(f'decals: {len(tiles)} in {W}x{H}, {a // 1024} + {b // 1024} KB')
    return meta


if __name__ == '__main__':
    raw, out = sys.argv[1], sys.argv[2]
    json.dump(build(raw, out), open(os.path.join(out, 'decals.part.json'), 'w'))
