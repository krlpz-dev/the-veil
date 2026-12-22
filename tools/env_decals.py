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
                     tone)
from env_lay import drop, leaves, noise

SHEET = (4, 3, ['roots_flat', 'cracks', 'cracks_2', 'scratches', 'stain', 'puddle', 'leaves_red', 'leaves_brown', 'moss', 'moss_2',
                'ash', 'drag_marks'])
# size: metres across (the longest side of the square). ppm: atlas texels per metre. bump: relief. soft: keeps half tones in alpha.
# warp: the painted outline is bent by this share of the size (nothing symmetrical lies on a real ground).
DECALS = {
    'medallion': dict(size=7.2, ppm=136, lum=.345, sat=.58, bump=1.0, kind='raked'),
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


def stream(x, y, R):
    """A flow round a stone of radius R: its value (one line wherever it is a multiple of the pitch) and how tight the lines are."""
    r2 = np.maximum(x * x + y * y, R * R * .9)
    q = R * R / r2
    return y * (1 - q), np.hypot(2 * q * x * y / r2, 1 - q * (x * x - y * y) / r2)


def bare(paint, S):
    """Stone without its joints: they are painted over with what is beside them, then the grain comes back."""
    p = cv2.resize(paint, (900, 900), interpolation=cv2.INTER_AREA)
    v = lum(p)
    j = ndi.binary_dilation(blur(v, 2) < blur(v, 60) * .84, iterations=7)
    q = cv2.inpaint((p * 255).astype(np.uint8), j.astype(np.uint8), 6, cv2.INPAINT_TELEA).astype(np.float32) / 255
    return cv2.resize(np.where(blur(j.astype(np.float32), 2)[..., None] > .02, blur(q, 2.2), q), (S, S), interpolation=cv2.INTER_CUBIC).clip(0, 1)


def raked(n, ppm, paint, piles, rng, radius=2.95, well=.62, pitch=.208, deep=.034):
    """The mark, in the matter of the courtyard: a round floor of large slabs, furrows cut in them that part round a well of polished black.
    The slabs have settled since: at every joint the furrows miss each other by a finger. Returns the picture, the height, the roughness, the well."""
    S, k = n * 2, ppm * 2.                                              # twice as fine, brought down at the end
    y, x = ((np.mgrid[0:S, 0:S] + .5) / k - n / ppm / 2).astype(np.float32)
    r = np.hypot(x, y)
    u, v0 = x - .17, y + .11                                            # the well is not quite in the middle
    q = np.hypot(u, v0)
    grit = noise(S, 1.6, rng) * .55 + noise(S, 4, rng) * .45
    # slabs
    seeds = []
    for _ in range(4000):
        p = rng.uniform(-3.6, 3.6, 2)
        if all(np.hypot(*(p - q)) > 1.12 for q in seeds):
            seeds.append(p)
    seeds = np.array(seeds)
    wx, wy = x + noise(S, k * .16, rng) * .022 + noise(S, k * .04, rng) * .006, y + noise(S, k * .16, rng) * .022 + noise(S, k * .04, rng) * .006
    d = np.stack([np.hypot(wx - a, (wy - b) * 1.25) for a, b in seeds])
    two = np.partition(d, 1, axis=0)
    ids, gap = d.argmin(0), (two[1] - two[0]) * .5                     # metres to the joint
    N = len(seeds)
    turn, dx, dy, lift, own = rng.normal(0, .014, N), rng.normal(0, .012, N), rng.normal(0, .020, N), np.clip(rng.normal(0, 1, N), -1.6, 1.6), rng.uniform(0, 1, N)
    near = smooth(well * 1.8, well * 1.1, q)                           # round the well they were cut last, and fit
    ax, ay = x - seeds[ids, 0], y - seeds[ids, 1]
    X, Y = x + (dx[ids] - ay * turn[ids]) * (1 - near), y + (dy[ids] + ax * turn[ids]) * (1 - near)
    psi, tight = stream(X - .17, Y + .11, well * .74)                    # the hole is wider than the flow knows: three furrows run into it and stop
    wave = np.cos(2 * np.pi * (psi + noise(S, k * .30, rng) * .009 + noise(S, k * .05, rng) * .0022) / pitch)
    walked = smooth(.62, .1, np.abs(x * .5 + y - .9 + noise(S, k * .5, rng) * .14)) * smooth(1.0, 1.9, r)                     # where people came and went
    worn = np.clip(.92 + noise(S, k * .5, rng) * .14 - .62 * walked, .2, 1)
    sharp = smooth(.50, .98, wave + noise(S, k * .018, rng) * .05)                                                              # the point of the chisel
    cut = (.62 * (.5 + .5 * wave) ** 1.25 + .38 * sharp) * worn * np.clip(1.3 / tight, .6, 1.05)
    tooth = noise(S, 2.6, rng) * .6 + ndi.gaussian_filter(rng.standard_normal((S, S)).astype(np.float32), (9, 2)) * 5.5            # its blows, across the furrow
    flank = smooth(-.75, .1, wave) * smooth(.95, .5, wave) * worn
    joint = smooth(.016, .004, gap + noise(S, k * .03, rng) * .003) * (1 - near * .8)
    cracks = np.zeros((S, S), np.float32)
    for _ in range(13):                                                # and it cracked
        a, px, py, w, pts = rng.uniform(0, 6.283), rng.uniform(-2.7, 2.7), rng.uniform(-2.7, 2.7), rng.uniform(1.2, 2.6), []
        for _ in range(int(rng.uniform(26, 80))):
            pts.append(((px + n / ppm / 2) * k, (py + n / ppm / 2) * k))
            a += rng.normal(0, .32)
            px, py = px + np.cos(a) * .035, py + np.sin(a) * .035
        cv2.polylines(cracks, [np.int32(pts)], False, 1., int(round(w)), cv2.LINE_AA)
    cracks = blur(cracks, .7) * smooth(well + .02, well + .25, q)
    # height, in metres
    h = -deep * cut + lift[ids] * .0035 * (1 - near) - .022 * np.maximum(joint, cracks * .7) + noise(S, k * .02, rng) * .0008 + grit * .0005 + tooth * flank * .0011
    h -= .030 * smooth(well + .05, well - .005, q) ** 1.5              # the last inch goes down
    # earth lies in the grooves, and it lies level: here a finger of it, there to the brim
    level = -deep * np.clip(.98 - .42 * np.maximum(0, noise(S, k * .42, rng) * .8 + noise(S, k * .12, rng) * .35 + .10 * x + .1), .12, 1) - 9 * smooth(well + .30, well + .12, q)
    silt = smooth(-.0015, .0035, level + grit * .0012 - h)
    bed = np.maximum(h, level + grit * .0011)
    low = np.clip(-h / deep, 0, 1)
    v = lum(paint)
    stone = bare(paint, S)
    light = lum(stone)
    c = stone * (.30 / np.maximum(blur(light, k * .5), .05))[..., None]                                                      # large differences belong to the slabs
    tint = np.where((own < .45)[ids][..., None], np.array([1.04, 1.0, .93]), np.array([.96, 1.0, 1.02]))
    c = c * tint * (1 + .055 * lift[ids])[..., None] * (1 + grit * .055 + noise(S, k * .06, rng) * .05)[..., None]
    c = c * ((1 - .40 * low ** 1.1) * (1 - .42 * sharp * worn) * (1 + .22 * smooth(-.35, -.95, wave) * worn) * (1 + .07 * tooth * flank) * (1 - .55 * np.maximum(joint, cracks)))[..., None]      # hollows are dark, crests are rubbed clean
    earth = np.array([.205, .172, .130]) * (1 + grit * .16 + noise(S, k * .05, rng) * .1)[..., None]
    c = c * (1 - silt[..., None] * .9) + earth * silt[..., None] * .9
    green = smooth(.5, 1.7, noise(S, k * .3, rng) + noise(S, k * .06, rng) * .5) * smooth(.25, .8, low) * smooth(well + .1, well + .4, q)
    c = c * (1 - .6 * green[..., None]) + np.array([.15, .18, .09]) * (1 + grit * .25)[..., None] * .6 * green[..., None]
    h = bed
    # dead leaves stop in the grooves, more on one side
    leaf = np.zeros((S, S, 4), np.float32)
    drift = noise(S, k * .5, rng) + .5 * x - .25 * y
    kept = 0
    for _ in range(12000):
        if kept > 120:
            break
        px, py = rng.uniform(-radius, radius, 2)
        i, j = int((py + n / ppm / 2) * k), int((px + n / ppm / 2) * k)
        if r[i, j] > radius - .08 or q[i, j] < well + .09 or low[i, j] < .4 or drift[i, j] < rng.normal(.6, .55):
            continue
        pile = piles[0 if rng.random() < .5 else 1]
        drop(leaf, pile[rng.integers(0, len(pile))], j, i, .115 * k * rng.uniform(.7, 1.15), rng, rng.uniform(.45, .95), wrap=False, shade=.6)
        kept += 1
    la = leaf[..., 3:].clip(0, 1)
    c = c * (1 - la) + leaf[..., :3]
    h = h + blur(la[..., 0], 1.5) * .006
    # the well: nothing was cut there, nothing to hold on to
    hole = smooth(well + .004, well - .004, q)
    c = c * (1 - hole[..., None]) + np.array([.010, .011, .012]) * hole[..., None]
    h = h * (1 - hole) - .050 * hole
    # it ends slab by slab, and some are gone
    reach = radius + rng.normal(-.03, .07, N)
    far = np.hypot(seeds[:, 0], seeds[:, 1])
    reach[(far > 2.35) & (rng.random(N) < .16)] = 0
    rim = np.where(reach[ids] > 1, r - reach[ids], 1) + noise(S, k * .07, rng) * .012 + noise(S, k * .015, rng) * .006
    edge = smooth(.010, -.010, rim) * (1 - smooth(.010, .002, gap) * (np.abs(r - radius) < .5) * .4)
    h = h - .02 * smooth(-.035, .0, rim)
    c = c * (1 - .35 * smooth(-.05, .0, rim))[..., None]
    c = np.where((edge < .5)[..., None], earth * .45, c)
    rough = .84 * (1 - hole) + .07 * hole
    pic = np.dstack([c, np.maximum(edge, np.clip(blur(edge, k * .045) * 1.15, 0, 1) * .55)]).astype(np.float32)
    down = lambda a: cv2.resize(a.astype(np.float32), (n, n), interpolation=cv2.INTER_AREA)
    return np.clip(down(pic), 0, 1), down(h) * ppm, down(rough), down(hole)


def relief(s, d, known=None):
    y = lum(s[..., :3])
    a = s[..., 3]
    if d['kind'] == 'raked':
        return normal_from(*slope(blur(known, .4)))
    if d['kind'] == 'page':
        return normal_from(*slope(blur(known + smooth(.4, .9, a) * .8, .5)))
    if d['kind'] == 'moss':
        gx, gy = slope(blur(known, .5) + bands(y, (.8,))[0] * .16)
        return normal_from(gx * d['bump'], gy * d['bump'])
    b = bands(y, (.8, 2, 5, 11, 22))
    if d['kind'] == 'sunk':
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
    red, brown = leaves(parts['leaves_red']), leaves(parts['leaves_brown'])
    tiles, known, shine = {}, {}, {}
    for name, d in DECALS.items():
        n = int(round(d['size'] * d['ppm']))
        if name == 'medallion':                                        # it has its own chance: the others stay what they were
            t, known[name], shine[name], hole = raked(n, d['ppm'], load(os.path.join(raw, 'flags.png'), False), [red, brown], np.random.default_rng(77))
            t[..., :3] = np.where(hole[..., None] > .5, t[..., :3], tone(t[..., :3], d['lum'], d['sat'], mask=(t[..., 3] > .9) & (hole < .1)))
            tiles[name] = t
            continue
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
        rough = shine.get(k, np.full((h, w), .85, np.float32))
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
