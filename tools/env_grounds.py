#!/usr/bin/env python3
"""Tileable grounds and masonry of the kit: colour, relief, height.
   python3 -I tools/env_grounds.py RAW_DIR OUT_DIR [name ...]
RAW_DIR holds the paintings (2048 px). See env_weave.py and env_lay.py for the way a small painted motif becomes a large tile."""
import hashlib
import json
import os
import pickle
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cv2
import numpy as np
from scipy import ndimage as ndi

from env_lib import bands, blur, encode_normal, flatten, load, lum, normal_from, save_webp, slope, smooth, split_sheet, tile, tone
from env_lay import drop, leaves, noise, overgrow, pave, rows_of, tighten, tufts, weather
from env_weave import blocks, match, motif, weave

N = 1024                                                               # the engine wants every ground and wall at this size
SIZE = 1536                                                            # they are composed larger, then reduced
CACHE = '/tmp/env_tiles'

# how: 'weave' (any angle), 'pave' (the painted stones laid again, one by one, on an irregular grid), 'blocks' (masonry, stone by stone),
#      'fold' (painting without repetition: only its edges are joined), 'whole' (its edges meet already)
# of: [(painting, period in px, metres of one period, share)]. m: metres of the tile. kind: how the relief is read.
# lum, sat, tint, contrast: values. bump: slopes. rough: [low places, high places], shine: it is kept point by point (stones, water), otherwise one value. cell: usual stone size, bevel: its worn edge, in texels.
# tight: (texels won by the stones on the joints, how far they are stretched for it). joint: height of the joints, 0..1.
# worn: rough, pitted stone. even: how much of the difference of value between two stones is removed (a pale one would be seen in every tile).
# calm: rust leaves faded, so that none is seen twice. hue: how much of the hue variation of a second painting is kept.
# holes: another ground shows through: its share, the size of the spots in m, lip: shadow at their edge, keep: how far light things stand out,
# hue: how far it takes the hue of the first one.
# upright: painted things keep their light side up. press: large light things (stones) are pushed back into the ground, crisp: their edges are not.
# clump, tufts: groups the leaves. flat: how much of the large light and dark areas is removed. rise: contrast of the heights.
# rows: height in px of the painted rows. leaves: (number, metres, pile) dead leaves that lie on it. A name in _ is only an ingredient.
GROUNDS = {
    '_soil':   dict(how='weave', m=8.0, of=[('dirt', 1024, 2.667, 1)], cover=2.2, r=1.0, kind='soft'),
    'dirt':    dict(how='weave', m=8.0, of=[('dirt2', 1024, 1.333, .55), ('dirt2', 1024, .889, .45)], upright=True, cover=3.0, r=.56, kind='soft', lum=.205, sat=.72, bump=1.1,
                    rough=(.95, .75), contrast=1.1, sharp=.6, flat=.85, press=.3, crisp=1.25, rise=.55,
                    holes=dict(of='_soil', share=.4, spot=.42, keep=.7, light=1.0, hue=.75)),
    'grass':   dict(how='weave', m=8.0, of=[('grass2', 512, 1.6, .87), ('grass_old', 512, 1.333, .13)], cover=3.2, r=.72, kind='soft', calm=.8, hue=.35,
                    lum=.235, sat=.8, contrast=1.0, bump=1.2, rough=(.95, .8), sharp=.4, holes=dict(of='dirt', share=.05, spot=.2, lip=.3), flat=.75, tufts=dict(count=5000)),
    'leaves':  dict(how='weave', m=8.0, of=[('leaves', 512, 1.333, 1)], cover=3.4, r=.7, kind='soft', lum=.225, sat=.7, contrast=1.14, bump=1.3, rough=(.95, .78), sharp=.5,
                    clump=.09, flat=.75, leaves=(900, .1, 'leaves_brown'), holes=dict(of='_soil', share=.04, spot=.2, lip=.3)),
    'mud':     dict(how='fold', m=8.0, of=[('mud', 0, 10.0, 1)], over=.18, kind='mud', shine=True, lum=.2, sat=.8, bump=1.2, rough=(.42, .85)),
    'flags':   dict(how='weave', stone=True, m=8.0, of=[('flags2', 1024, 4.0, 1)], cover=2.4, r=1.25, kind='stone', lum=.29, sat=.72, bump=1.05,
                    rough=(.95, .62), shine=True, cell=24, bevel=2.6, contrast=1.0, tight=(4, 14), joint=.36, worn=dict(grain=1.0), even=.6),
    'cobbles': dict(how='pave', m=8.0, of=[('cobbles2', 0, 7.0, 1)], rows=128, grid=(16, 16), lay=dict(broken=.05, corner=7, edge=.05), soil='_soil', weeds=('grass', .24),
                    kind='stone', lum=.28, sat=.7, bump=1.1, rough=(.95, .6), shine=True, bevel=2.8, contrast=1.05, joint=.34, worn=dict(grain=1.2)),
    # the burnt village
    'ash':     dict(how='weave', m=8.0, of=[('ash', 1024, 4.0, 1)], cover=2.8, r=1.1, kind='soft', lum=.25, sat=.55, bump=1.15, rough=(.95, .82), contrast=1.1, sharp=.5, flat=.7),
    # the cliffs, and the caves under them
    'turf':    dict(how='weave', m=8.0, of=[('turf', 1024, 3.2, 1)], cover=3.0, r=.9, kind='soft', lum=.25, sat=.62, bump=1.2, rough=(.95, .82), contrast=1.1, sharp=.5, flat=.8, tint=(.97, 1, 1)),
    'rock':    dict(how='weave', m=8.0, of=[('cave_floor', 2048, 7.4, 1)], cover=2.6, r=1.25, kind='rock', lum=.24, sat=.55, bump=1.35, rough=(.95, .7), shine=True, contrast=1.08, sharp=.5, flat=.75),
    # the caves and the shore: what water has rolled for a long time
    'shingle': dict(how='weave', m=8.0, of=[('pebbles', 512, 2.667, 1)], cover=3.0, r=.8, kind='stone', cell=15, bevel=3, joint=.3, lum=.225, sat=.5, bump=1.1, rough=(.9, .5), shine=True, contrast=1.05, sharp=.5, flat=.8, tint=(1.02, 1, .97)),
    # the strand: what the sea has left when it went. It has wrinkled the sand, and it still shines where the water has not dried
    'sand':    dict(how='weave', m=8.0, of=[('sand', 1024, 5.333, .55), ('wet', 1024, 4.0, .45)], upright=True, cover=2.2, r=1.2, kind='mud', shine=True, lum=.262, sat=.42, bump=1.5, rough=(.42, .88), contrast=1.08, sharp=.5, flat=.75, tint=(1, 1, 1)),
    'silt':    dict(how='weave', m=8.0, of=[('silt', 1024, 5.333, 1)], upright=True, cover=2.2, r=1.3, kind='mud', shine=True, lum=.185, sat=.42, bump=1.35, rough=(.42, .6), contrast=1.06, sharp=.5, flat=.7),
    'wrack':   dict(how='weave', m=8.0, of=[('wrack', 1024, 2.667, 1)], cover=2.8, r=.72, kind='soft', lum=.15, sat=.5, bump=1.35, rough=(.7, .5), contrast=1.1, sharp=.5, flat=.7, calm=.8),
    'fish':    dict(how='whole', m=8.0, of=[('fish', 0, 8.0, 1)], kind='soft', lum=.27, sat=.5, bump=1.5, rough=(.85, .55), shine=True, contrast=1.05, sharp=.5, flat=.3),
    # the crypts: people lie under every slab
    'tombs':   dict(how='whole', m=8.0, of=[('tombs', 0, 8.0, 1)], kind='stone', cell=44, bevel=3, joint=.34, lum=.26, sat=.5, bump=1.1, rough=(.95, .6), shine=True, contrast=1.04, sharp=.5, flat=.6, tint=(.97, 1.01, .97)),
}
WALLS = {
    'wall':    dict(how='blocks', m=7.6, of=[('wall', 1024, 4.1, 1)], course=.42, kind='stone', lum=.29, sat=.75, bump=1.15, rough=(.95, .8), cell=16, bevel=3.4, joint=.2,
                    worn=dict(grain=1.0, pits=.7), even=.3),
    'walltop': dict(how='blocks', m=4.8, of=[('walltop', 1024, 2.5, 1)], course=.5, kind='stone', lum=.33, sat=.72, bump=1.1, rough=(.95, .8), cell=26, bevel=5,
                    worn=dict(grain=.9, pits=.7), even=.5),
    'cliff':   dict(how='fold', m=7.5, of=[('cliff', 0, 9.6, 1)], over=.2, kind='rock', lum=.24, sat=.7, bump=1.5, rough=(.95, .85)),
    'daub':    dict(how='fold', m=4.2, of=[('daub', 0, 5.4, 1)], over=.2, kind='rock', lum=.27, sat=.7, bump=1.25, rough=(.95, .88)),
    'basalt':  dict(how='fold', m=8.0, of=[('basalt', 0, 9.4, 1)], over=.16, kind='rock', lum=.23, sat=.55, bump=1.5, rough=(.95, .8)),
    'cave':    dict(how='fold', m=7.6, of=[('cave_wall', 0, 7.8, 1)], over=.16, kind='rock', lum=.24, sat=.68, bump=1.4, rough=(.95, .55), shine=True, sharp=.5),
    # the park of the nobles: its hedges are walls. The leaves are cut out of the painting of a hedge (tools/key_grey.py works on the same one)
    'hedge':   dict(how='weave', m=6.0, of=[('hedge', 1024, 1.5, .55), ('hedge_b', 1024, 1.5, .45)], upright=True, cover=3.0, r=.6, kind='soft', lum=.15, sat=.36, bump=1.5, rough=(.95, .7), contrast=1.12, sharp=.5, flat=.8),
    'hedgetop': dict(how='weave', m=4.8, of=[('hedge_b', 1024, 1.3, 1)], cover=3.0, r=.55, kind='soft', lum=.2, sat=.36, bump=1.5, rough=(.95, .7), contrast=1.1, sharp=.5, flat=.85),
    # the town: plaster between beams. The forges: black blocks, and a hundred years of smoke on them
    'colombage': dict(how='fold', m=5.6, of=[('v_wall', 0, 6.4, 1)], over=.14, kind='rock', lum=.21, sat=.6, bump=1.15, rough=(.95, .88), contrast=.8),
    'suie':    dict(how='fold', m=6.4, of=[('f_wall', 0, 7.2, 1)], over=.14, kind='rock', lum=.17, sat=.4, bump=1.35, rough=(.9, .7), contrast=1.05),
    'niches':  dict(how='whole', m=7.6, of=[('crypt_wall', 0, 7.6, 1)], kind='rock', lum=.25, sat=.62, bump=1.25, rough=(.95, .8), contrast=1.05, sharp=.5, flat=.35),
}


def stone_cells(y, cell, merge=.5):
    """Finds every stone of a periodic paving from its dark joints. Returns labels, distance to the joint (texels), darkness."""
    n, p = y.shape[0], 96
    big = np.pad(y, p, 'wrap')
    f = blur(big, 1.0)
    ref = blur(f, cell * 1.3)
    dark = np.clip((ref - f) / (ref * .55), 0, 1)
    hat = cv2.morphologyEx(f, cv2.MORPH_BLACKHAT, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15)))
    dark = np.maximum(dark, np.clip(hat / (ref * .5), 0, 1))
    free = ndi.binary_opening(dark < .42, iterations=1)
    d = ndi.distance_transform_edt(free)
    s = blur(d, 1.6)
    peak = (s == ndi.maximum_filter(s, size=int(cell * 1.5) | 1)) & (s > cell * .22)
    mk, _ = ndi.label(ndi.binary_dilation(peak, iterations=1))
    cost = np.clip(dark * 220 + 25 * np.clip(1 - d / 8, 0, 1), 0, 255).astype(np.uint8)
    lab = ndi.watershed_ift(cost, mk.astype(np.int32))
    # two regions that touch without a dark line between them are one stone
    peakdark = ndi.maximum_filter(dark, 5)
    k = lab.max() + 1
    a = np.concatenate([lab[:, :-1].ravel(), lab[:-1].ravel()]).astype(np.int64)
    b = np.concatenate([lab[:, 1:].ravel(), lab[1:].ravel()]).astype(np.int64)
    v = np.concatenate([peakdark[:, :-1].ravel(), peakdark[:-1].ravel()])
    m = a != b
    key, inv = np.unique(np.minimum(a[m], b[m]) * k + np.maximum(a[m], b[m]), return_inverse=True)
    mean = np.bincount(inv, v[m]) / np.bincount(inv)
    root = np.arange(k)

    def top(i):
        while root[i] != i:
            root[i] = root[root[i]]
            i = root[i]
        return i
    for q in np.argsort(mean):
        if mean[q] > merge:
            break
        root[top(key[q] // k)] = top(key[q] % k)
    lab = np.array([top(i) for i in range(k)])[lab]
    # joints: borders of the stones, and the dark lines tied to them
    e = ndi.maximum_filter(lab, 3) != ndi.minimum_filter(lab, 3)
    line, c = ndi.label(dark > .55)
    area = np.bincount(line.ravel())
    e |= (area[line] > cell * 3) & (dark > .55)
    dist = ndi.distance_transform_edt(~e)
    c = slice(p, p + n)
    return lab[c, c], dist[c, c].astype(np.float32), dark[c, c].astype(np.float32)


def torus_labels(lab):
    """One number per stone, also for those that cross the border of the tile."""
    l = np.unique(lab, return_inverse=True)[1].reshape(lab.shape)
    for a, b in ((l[0], l[-1]), (l[:, 0], l[:, -1])):
        pairs, count = np.unique(np.stack([a, b], 1), axis=0, return_counts=True)
        for (u, v), c in zip(pairs, count):
            if u != v and c > 5:
                l[l == u] = v
    return np.unique(l, return_inverse=True)[1].reshape(lab.shape)


def relief(rgb, g, rng, known=None):
    """Height 0..1 and slopes of a periodic painting. known: labels and joint distance, when the stones were laid here."""
    y = lum(rgb)
    kind = g['kind']
    if kind == 'stone':
        hole = 0
        if known:
            lab, dist, *more = known
            hole = more[0] if more else 0
        else:
            lab, dist, _ = stone_cells(y, g['cell'])
            lab = torus_labels(lab)
        w = g['bevel'] if 'bevel' in g else g['cell'] * .26
        bevel = 1 - np.exp(-(dist / w) ** 1.25)
        k = lab.max() + 1
        tilt = rng.normal(0, .07, (k, 2)) * g.get('tilt', 1)
        lift = rng.uniform(.55, 1, k)
        b = bands(y, (.9, 2.2, 6), True)
        fine = b[0] * .10 + b[1] * .2 + b[2] * .36
        gx, gy = slope(blur(bevel * w * 1.35 - hole * 2.2, .7, True) + fine * 1.1, True)
        on = smooth(1, 4, dist)
        gx, gy = gx + tilt[lab, 0] * on, gy + tilt[lab, 1] * on
        low = g.get('joint', .1)
        h = low + bevel * (.8 - low) * (.5 + .5 * lift[lab]) + np.clip(b[1] * .04 + b[2] * .05, -.12, .15) - hole * .25
        return np.clip(h, 0, 1), gx, gy, np.clip(bevel, 0, 1)
    b = bands(y, (.8, 2, 5, 12, 28), True)
    if kind == 'soft':
        h = b[0] * .13 + b[1] * .42 + b[2] * 1.0 + b[3] * 1.7 + b[4] * 2.1
        hh = np.clip(.5 + .09 * (b[1] * .7 + b[2] + b[3] + b[4] * .8) * g.get('rise', 1), 0, 1)
        if known and known[0] == 'tufts':
            h = h * .5 + blur(known[1], 1.4, True) * 9
            hh = np.clip(.1 + .85 * known[1] + .035 * b[1], 0, 1)
        gx, gy = slope(h * .62, True)
        return hh, gx, gy, hh
    if kind == 'mud':
        c = rgb.max(-1) - rgb.min(-1)
        flat = blur(np.abs(b[0]) + np.abs(b[1]), 5, True)
        still = smooth(.62, .35, flat) * smooth(.05, 0, blur(c - y * .33, 4, True))        # smooth and greyish: water
        still = blur(still, 1.5, True)
        h = b[0] * .3 + b[1] * .7 + b[2] * 1.2 + b[3] * 1.9 + b[4] * 2.6
        gx, gy = slope(blur(h * .62, .4, True), True)
        gx, gy = gx * (1 - still * .93), gy * (1 - still * .93)
        hh = np.clip((.45 + .09 * (b[2] + b[3] + b[4])) * (1 - still) + .08 * still, 0, 1)
        return hh, gx, gy, 1 - still
    big = blur(y, 14, True) - blur(y, 60, True)                        # rock: large volumes first
    big = big / (big.std() + 1e-5)
    h = b[0] * .3 + b[1] * .75 + b[2] * 1.5 + b[3] * 2.6 + b[4] * 3.2 + big * 6
    gx, gy = slope(h * .6, True)
    hh = np.clip(.5 + .1 * (b[2] * .6 + b[3] + b[4]) + big * .08, 0, 1)
    return hh, gx, gy, hh


# ---------------------------------------------------------------- colour

def cached(key, make):
    """Slow steps are kept between two runs, under the hash of what they were made from."""
    os.makedirs(CACHE, exist_ok=True)
    f = os.path.join(CACHE, hashlib.md5(repr(key).encode()).hexdigest()[:16] + '.pkl')
    if not os.path.exists(f):
        v = make()
        with open(f + '.part', 'wb') as o:
            pickle.dump(v, o)
        os.replace(f + '.part', f)
    with open(f, 'rb') as o:
        return pickle.load(o)


def stock(raw, name, rows):
    """The painting and the stones found in it. rows: height in px of its straight rows."""
    def go():
        u = flatten(load(os.path.join(raw, name + '.png'), False), 200, .7, wrap=False)
        st = rows_of(u, rows)
        print(f'    {name}: {len(st)} painted stones')
        return u, st
    return cached(('stock', name, rows, stamp(raw, name)), go)


def stamp(raw, name):
    s = os.stat(os.path.join(raw, name + '.png'))
    return s.st_size, int(s.st_mtime)


def units_of(g, raw, size):
    """The painted motifs at the scale of the tile: [(picture, share)]."""
    out = []
    for n, period, m, share in g['of']:
        u = motif(load(os.path.join(raw, n + '.png'), False), period)
        u = flatten(u, period * .16, .75)
        if g.get('calm'):                                              # a bright dead leaf would come back everywhere
            r = u[..., 0] - u[..., 1]
            k = smooth(.05, .14, blur(r, 2.5, True))[..., None] * g['calm']
            u = u * (1 - k) + (lum(u)[..., None] * np.array([1.12, 1.0, .72], np.float32) * .62) * k
        k = max(int(round(g['m'] / m)), 1)
        px = size // k if g['how'] != 'blocks' else int(round(m * size / g['m']))
        u = cv2.resize(u, (px, px), interpolation=cv2.INTER_AREA if px < period else cv2.INTER_CUBIC)
        if out:
            if 'hue' in g:
                y = lum(u)[..., None]
                mean = (u - y).mean((0, 1))
                u = y + mean + (u - y - mean) * g['hue']
            u = match(u, out[0][0], .85)
        out.append((u.astype(np.float32), share))
    return out


def composed(name, g, raw, seed):
    """The tile at SIZE, before anything is laid on it. For a paving: with its labels and joint distances."""
    rng = np.random.default_rng(seed)
    size, ppm = SIZE, SIZE / g['m']
    if g['how'] == 'pave':
        u, st = stock(raw, g['of'][0][0], g['rows'])
        soil = finished(g['soil'], raw, seed)[0] * .7
        t, lab, dist = pave(u, st, soil, size, *g['grid'], rng, **g.get('lay', {}))
        w, share = g['weeds']
        t, _ = overgrow(t, dist, finished(w, raw, seed)[0] * .95, rng, share)
        return t, lab, dist
    units = units_of(g, raw, size)
    shares = np.array([s for _, s in units], float)
    if g.get('stone') or g['how'] == 'blocks':
        out = []
        for u, _ in units:
            _, dist, dark = stone_cells(lum(u), g['cell'] * size / N)
            out.append(np.dstack([u, smooth(.5, 5.5, dist)]).astype(np.float32))
        units = out
    else:
        units = [u for u, _ in units]
    if g['how'] == 'blocks':
        t, info = blocks(units[0], size, g['course'] * ppm, rng, clear=1 - smooth(.3, .62, ndi.maximum_filter(dark, 3)))
        print('   ', name, info)
    else:
        t, v = weave(units, shares / shares.sum(), size, g['cover'], g['r'] * ppm, rng, [0] if g.get('upright') else None, bool(g.get('stone')))
        print(f'    {name}: seam {v:.4f}')
    return np.clip(t[..., :3], 0, 1), None, None


def folded(g, raw):
    n, _, m, _ = g['of'][0]
    s, c = load(os.path.join(raw, n + '.png'), False), 24
    s = s[c:-c, c:-c]
    s = flatten(s, s.shape[0] * .07, .8, wrap=False)
    t = tile(s, g['over'], 3.0, blur(s, 2.0))
    return cv2.resize(t, (SIZE, SIZE), interpolation=cv2.INTER_AREA)


def whole(g, raw):
    """A painting that was made to repeat: only the few pixels on its seams are brought together."""
    s = load(os.path.join(raw, g['of'][0][0] + '.png'), False)
    for ax in (0, 1):
        s = np.swapaxes(s, 0, ax).copy()
        for j in range(8):
            k, x, y = .5 * (1 - j / 8), s[j].copy(), s[-1 - j].copy()
            s[j], s[-1 - j] = x * (1 - k) + y * k, y * (1 - k) + x * k
        s = np.swapaxes(s, 0, ax)
    return cv2.resize(np.ascontiguousarray(s), (SIZE, SIZE), interpolation=cv2.INTER_AREA)


REV = dict(weave=1, pave=2, blocks=2, fold=1, whole=1)                          # to change with the code of env_weave and env_lay: forgets what was kept
KEYS = ('how', 'm', 'of', 'cover', 'r', 'calm', 'hue', 'stone', 'cell', 'course', 'grid', 'soil', 'weeds', 'over', 'rows', 'lay', 'upright')


def finished(name, raw, seed=7):
    """The colour tile with everything that lies on it, at SIZE. Returns also what is known of its relief."""
    g = {**GROUNDS, **WALLS}[name]
    key = ('tile', 2, REV[g['how']], seed, SIZE, [g.get(k) for k in KEYS], [stamp(raw, o[0]) for o in g['of']], g.get('leaves'), g.get('holes'),
           g.get('clump'), g.get('tufts'), g.get('tight'), g.get('worn'), g.get('even'), [GROUNDS[k] for k in (g.get('soil'), (g.get('weeds') or [0])[0], (g.get('holes') or {}).get('of')) if k])

    def go():
        rng = np.random.default_rng(seed + 100)
        ppm = SIZE / g['m']
        if g['how'] in ('fold', 'whole'):
            return (folded if g['how'] == 'fold' else whole)(g, raw), None
        t, lab, dist = cached(('base', REV[g['how']], seed, SIZE, [g.get(k) for k in KEYS], [stamp(raw, o[0]) for o in g['of']], [GROUNDS[k] for k in (g.get('soil'),
                              (g.get('weeds') or [0])[0]) if k]), lambda: composed(name, g, raw, seed))
        if lab is None and g.get('worn'):
            lab, dist, _ = stone_cells(lum(t), g['cell'] * SIZE / N)
            lab = torus_labels(lab)
            heart = dist > 6                                           # the value of a stone is the one of its middle, joints left out
            y, area = lum(t)[heart], np.bincount(lab[heart], minlength=lab.max() + 1)
            k = np.bincount(lab[heart], y, minlength=len(area)) / np.maximum(area, 1) / y.mean()
            k = np.where(area > 150, np.maximum(k, .5) ** -g.get('even', 0), 1)
            t = np.clip(t * blur(np.clip(k, .7, 1.25)[lab].astype(np.float32), 1.2, True)[..., None], 0, 1)
            if g.get('tight'):
                t = np.clip(tighten(t, dist, *g['tight']), 0, 1)
        known = None if lab is None else (lab, dist)
        if g.get('worn'):
            t, hole = weather(t, dist, ppm, np.random.default_rng(seed + 200), **g['worn'])
            known = (lab, dist, hole)
        if g.get('clump'):
            v = noise(SIZE, .3 * ppm, rng) + noise(SIZE, .11 * ppm, rng) * .6
            t = t * np.clip(1 + v * g['clump'], .5, 1.6)[..., None]
        if g.get('holes'):                                             # the soil shows between the tufts, tall leaves lean over it
            q = {'lip': 0, 'keep': .3, 'light': .86, **g['holes']}
            o = finished(q['of'], raw, seed)[0]
            o = np.clip(o + (t.mean((0, 1)) / lum(t).mean() - o.mean((0, 1)) / lum(o).mean()) * lum(o)[..., None] * q.get('hue', 0), 0, 1)
            y = lum(t)
            y = np.clip((y - blur(y, .1 * ppm, True)) / y.std(), -1, 3)
            v = noise(SIZE, q['spot'] * ppm, rng) + noise(SIZE, q['spot'] * .3 * ppm, rng) * .55
            k = smooth(-.1, .45, v - np.quantile(v, 1 - q['share']) - blur(y, 1.5, True) * q['keep'])[..., None]
            t = t * (1 - q['lip'] * smooth(.6, 0, np.abs(k - .35))) * (1 - k) + o * (lum(t).mean() / lum(o).mean()) * q['light'] * k
        if g.get('tufts'):
            t, up = tufts(t, ppm, rng, **g['tufts'])
            known = ('tufts', up)
        if g.get('leaves'):
            n, length, pile = g['leaves']
            sheet = split_sheet(load(os.path.join(raw, 'decals.png')), 4, 3, reach=25, floor=.06)
            lv = leaves(sheet[7 if pile == 'leaves_brown' else 6])
            gray = float(np.mean([lum(l[..., :3])[l[..., 3] > .5].mean() for l in lv]))
            crowd = noise(SIZE, .5 * ppm, rng)
            c, i = t.copy(), 0
            while i < n:
                x, y = rng.uniform(0, SIZE, 2)
                if crowd[int(y), int(x)] < rng.normal(0, 1):
                    continue
                l = lv[rng.integers(0, len(lv))]
                m = l[..., :3].mean((0, 1))
                l = np.dstack([l[..., :3] * .55 + lum(l[..., :3])[..., None] * np.array([1.16, .98, .74]) * .45, l[..., 3]]).astype(np.float32)
                drop(c, l, x, y, length * ppm * rng.uniform(.75, 1.2), rng, float(lum(t).mean()) / gray * rng.uniform(.75, 1.6), bury=rng.choice([0, .3, .5]))
                i += 1
            t = np.clip(c, 0, 1)
        return t.astype(np.float32), known
    return cached(key, go)


def make(prefix, name, g, raw, out, seed=7):
    if not all(os.path.exists(os.path.join(raw, o[0] + '.png')) for o in g['of']):
        return None
    if g['how'] == 'fold':
        g['m'] = round(g['of'][0][2] * (1 - 48 / load(os.path.join(raw, g['of'][0][0] + '.png'), False).shape[0]) * (1 - g['over']), 3)
    t, known = finished(name, raw, seed)
    small = lambda m: cv2.resize(m, (N, N), interpolation=cv2.INTER_AREA)
    t = np.clip(small(t), 0, 1)
    if known:
        lab, d, *hole = known
        if isinstance(lab, str):
            known = (lab, small(d))
        else:
            known = (cv2.resize(lab, (N, N), interpolation=cv2.INTER_NEAREST), small(d) * N / SIZE, *map(small, hole))
    t = flatten(t, N * .07, g.get('flat', .5))
    s = blur(t, .8, True)
    t = np.clip(t + (t - s) * g.get('sharp', .45), 0, 1)
    if g.get('press'):
        y = lum(t)
        low = blur(y, 2.6, True)
        m = float(np.quantile(low, .45))
        to = np.where(low > m, m + (low - m) * g['press'], low)
        t = t * (to * np.clip(y / np.maximum(low, 1e-3), .2, 3) ** g.get('crisp', 1) / np.maximum(y, 1e-3))[..., None]
    t = tone(t, g['lum'], g['sat'], g.get('tint', (1, 1, 1)), g.get('contrast', 1.05))
    h, gx, gy, up = relief(t, g, np.random.default_rng(seed + 1), known)
    nrm = normal_from(gx * g['bump'], gy * g['bump'])
    lo, hi = g['rough']
    rough = lo + (hi - lo) * up
    if g.get('shine'):                                                 # an alpha channel is heavy: large plain areas are enough
        rough = np.round(blur(rough, 2.0, True) / .06) * .06
    else:
        rough = np.full_like(rough, rough.mean())
    nn = np.dstack([encode_normal(nrm), h, np.clip(rough, .4, 1)]).astype(np.float32)
    f = os.path.join(out, prefix + name)
    a = save_webp(f + '.webp', t, g.get('q', 74))
    b = save_webp(f + '_n.webp', nn, g.get('qn', 70))
    low = blur(lum(t), N / g['m'] * .4, True)
    print(f"{name}: {g['m']} m, lum {np.median(lum(t)):.3f}, blotches {low.std() / low.mean():.3f}, slope {np.degrees(np.arccos(nrm[..., 2])).mean():.1f} deg, {a // 1024} + {b // 1024} KB", flush=True)
    return g['m']


if __name__ == '__main__':
    raw, out, names = sys.argv[1], sys.argv[2], sys.argv[3:]
    for table, key, prefix in ((GROUNDS, 'ground', 'ground_'), (WALLS, 'walls', '')):
        for n, g in table.items():
            if n[0] == '_' or names and n not in names:
                continue
            m = make(prefix, n, g, raw, out)
            if m:
                p = os.path.join(out, 'grounds.part.json')
                meta = json.load(open(p)) if os.path.exists(p) else {'ground': {}, 'walls': {}}
                meta[key][n] = {'metres': m}
                json.dump(meta, open(p, 'w'))
