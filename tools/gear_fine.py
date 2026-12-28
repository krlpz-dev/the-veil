#!/usr/bin/env python3
"""What was made to be looked at: a black harness, one great shoulder, thorns of the Void, plated legs, the head of a wolf, the feathers of a crow, three helmets.

    python3 tools/gear_fine.py OUT_DIR      writes fine.glb there, and src/data/harness.json

Cut round the hero in the pose he was made in, as gear.py does, and said in the same words (`on`, `at`, `seg`, `kg`, `balls`). Each piece follows one bone, so that a harness is several of them.
One page of strips dresses them all: across a strip goes a plate from its top to its rim, which is where hands and stones have rubbed it."""
import io, json, os, sys
import numpy as np
from PIL import Image
import weapons_poor as wp
import gear
from chars_glb import JI, SI, Writer, norm
from gear import Rest, balls, round_about, sheet
from scipy.ndimage import gaussian_filter
from wear_build import fbm, noise
from weapons_poor import Thing, line

S = 512
NAMES = ['steel', 'edge', 'mail', 'leather', 'brass', 'bone', 'fur', 'feather', 'black', 'shine', 'dark']
TALL = dict(steel=120, edge=20, mail=54, leather=36, brass=24, bone=42, fur=56, feather=44, black=60, shine=28, dark=10)
ROWS, y0 = {}, 1
for n in NAMES: ROWS[n] = ((y0 + 1.5) / S, (y0 + TALL[n] - 1.5) / S); y0 += TALL[n] + 1
wp.ROWS = ROWS
lin = lambda *c: np.array(c, float)
UP, ON = lin(0, 1, 0), {}


def page():
    v, u = np.mgrid[0:S, 0:S] / S; a = u * 2 * np.pi; at = lambda r, k, z=0.: np.stack([np.cos(a) * r, np.sin(a) * r, v * k + z], 2); out = np.zeros((S, S, 3))
    big, mid, small = fbm(at(.9, 7), 3., 4), noise(at(3, 26), 4., 8), noise(at(9, 80), 6., 5); pits = np.clip(noise(at(6, 60), 5., 6) * 1.6 - .6, 0, 1); scratch = np.clip(noise(at(.5, 230), 6., 9) * 2 - .7, 0, 1); grain = noise(at(.9, 90), 4., 1)
    q = {n: np.clip((v - ROWS[n][0]) / (ROWS[n][1] - ROWS[n][0]), 0, 1) for n in NAMES}; g = lambda x: x[..., None]
    rust = lin(.085, .043, .024); k = q['steel']; steel = lin(.036, .038, .043) * g(1 + .45 * big + .22 * mid + .12 * small) + lin(.075, .076, .078) * g(.5 * scratch); steel = steel * g(.62 + .55 * k) * g(1 - .5 * pits)
    r = np.clip(big * 1.5 + mid * .5 - .30, 0, 1); steel = steel * g(1 - .6 * r) + rust * g(.32 * r); lit = np.exp(-((1 - k) / .055) ** 2) + .45 * np.exp(-((k - .80) / .012) ** 2); steel = steel * g(1 - .6 * np.clip(lit, 0, 1)) + lin(.27, .27, .26) * g(.62 * np.clip(lit, 0, 1) * (1 - .4 * pits)); steel *= g(1 - .55 * np.exp(-((k - .765) / .016) ** 2))
    edge = lin(.27, .27, .258) * g(1 + .15 * small + .2 * scratch) * g(1 - .3 * pits)
    x, y = u * 90, q['mail'] * 7; j = np.floor(y); dx, dy = ((x + .5 * (j % 2)) % 1) * 2 - 1, (y % 1) * 2 - 1; ring = np.exp(-((np.hypot(dx, dy) - .66) / .24) ** 2); mail = lin(.012, .012, .013) + lin(.15, .152, .15) * g(ring * (1 + .4 * big))
    leather = lin(.060, .040, .029) * g(1 + .4 * big + .3 * small) * g(1 - .55 * np.exp(-((np.abs(q['leather'] - .5) - .38) / .03) ** 2)); brass = lin(.235, .160, .062) * g(1 + .35 * big + .2 * small) * g(1 - .5 * pits)
    bone = lin(.30, .265, .205) * g(1 + .22 * grain + .3 * big) * g(1 - .55 * np.clip(noise(at(.6, 60, 4), 4., 31) * 2 - .8, 0, 1)); hair = noise(np.stack([np.cos(a) * 14, np.sin(a) * 14, v * 9], 2), 4., 44); lock = noise(np.stack([np.cos(a) * 4, np.sin(a) * 4, v * 5], 2), 4., 45)
    fur = lin(.062, .055, .049) * g(np.clip(.95 + .95 * hair + .8 * lock, .10, 3.2)); k = q['feather']; quill = np.exp(-((k - .5) / .035) ** 2); barb = np.sin((u * 150 + np.abs(k - .5) * 9) * 2 * np.pi) * .5 + .5
    feather = lin(.020, .022, .027) * g(1 + .8 * barb * (np.abs(k - .5) > .05) + .4 * big) + lin(.09, .09, .10) * g(quill) + lin(.035, .042, .055) * g(np.exp(-((np.abs(k - .5) - .30) / .12) ** 2))
    vein = np.exp(-(np.abs(fbm(at(1.1, 12), 3.4, 21)) / .035) ** 2); black = lin(.011, .012, .015) * g(1 + .5 * big) + lin(.05, .055, .064) * g(vein) + lin(.10, .11, .125) * g(np.exp(-((1 - q['black']) / .07) ** 2)); shine = lin(.032, .035, .042) * g(1 + .4 * scratch) + lin(.17, .18, .195) * g(np.clip(q['shine'] * 1.4 - .4, 0, 1) ** 2)
    gain = dict(steel=.50, edge=.60, black=.42, shine=.62, feather=.50, fur=.58, mail=.6, brass=.75, bone=.85)                 # the game lights iron a lot: this is black iron
    for n, c in dict(steel=steel, edge=edge, mail=mail, leather=leather, brass=brass, bone=bone, fur=fur, feather=feather, black=black, shine=shine, dark=0 * steel + .003).items(): lo, hi = ROWS[n]; m = (v >= lo - 2 / S) & (v < hi + 2 / S); out[m] = c[m] * gain.get(n, 1)
    return np.clip(out, .002, 1)


# ---- how a plate is bent
def plate(t, P, row='steel', thick=.006, on=None, close=False, u0=0., v=(0, 1), k=.8, back='dark'):
    """P (from its top to its rim, across, 3)"""
    P = np.asarray(P, float); m, n = P.shape[:2]; s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P[m // 2], axis=0), axis=1))]; lo, hi = ROWS[row]; w = np.linspace(*v, m); UV = np.stack(np.broadcast_arrays((u0 + s * k)[None], (lo + (hi - lo) * w)[:, None]), 2)
    return sheet(t, P, UV, np.ones((m - 1, n - 1), bool) if on is None else on, thick, back, close=close)
def frame(d, e): d = norm(np.asarray(d, float)); e = np.asarray(e, float); e = norm(e - d * (e @ d)); return d, e, np.cross(d, e)
def hoop(c, d, e, ss, rr, a0, a1, n=13, squash=1., swell=None):
    """round an axis d from c: at ss metres along it, rr from it, from a0 to a1 degrees about e"""
    d, e, f = frame(d, e); a = np.radians(np.linspace(a0, a1, n)); r = np.asarray(rr, float)[:, None] * np.ones(n); r = r + (swell(np.degrees(a)) if swell else 0); return c + np.asarray(ss, float)[:, None, None] * d + r[..., None] * (np.cos(a)[:, None] * e + squash * np.sin(a)[:, None] * f)
def dome(c, d, e, r, lo, hi, a0=-180, a1=180, m=7, n=17, stretch=(1, 1, 1), ridge=0.):
    """a cap round d, from lo to hi degrees away from it. ridge: a crease along e"""
    d, e, f = frame(d, e); q = np.radians(np.linspace(lo, hi, m))[:, None]; a = np.radians(np.linspace(a0, a1, n)); k = 1 + ridge * np.exp(-(np.sin(a) / .22) ** 2) * np.sin(q); return c + r * (stretch[0] * np.cos(q)[..., None] * d + (np.sin(q) * k)[..., None] * (stretch[1] * np.cos(a)[:, None] * e + stretch[2] * np.sin(a)[:, None] * f))
def spike(t, p, r, row='shine', sides=5, n=7, tip=.001, wob=0., seed=0, flat=1.): q = line(*p, n=n); t.tube(q, np.maximum(r * (1 - np.linspace(0, 1, n) ** 1.3), tip), row, sides, wob=wob, seed=seed, flat=flat)
def stud(t, p, r=.007, row='brass'): t.tube(np.array([p, p + norm(np.asarray(p) - [p[0] * .5, p[1], 0]) * r]), [r, r * .5], row, 5)
def side(x): return -1 if x else 1


class Him(Rest):
    def __init__(self):
        super().__init__('hero'); self.dressed('shirt/shirt', 'jerkin/jerkin'); m = self.seg == SI['torso']; self.c = lin(-.002, 0, .010); self.ys = np.linspace(1.00, 1.42, 15); self.ts = np.linspace(-180, 180, 49)
        lo = (self.seg == SI['torso']) | (self.seg == SI['pelvis']); R = round_about(self.V[lo & (np.abs(self.V[:, 0]) < .205)], self.c, self.ys, self.ts, .03); R = np.where(R < .07, np.nan, R)
        for i, q in enumerate(R): g = np.isfinite(q); R[i] = np.interp(self.ts, self.ts[g], q[g])
        R = np.pad(np.pad(R[:, :-1], ((0, 0), (6, 6)), mode='wrap'), ((3, 3), (0, 0)), mode='edge'); R = gaussian_filter(R, (1.2, 1.7))[3:-3, 6:-6]; self.R = np.column_stack([R, R[:, 0]])
    def round(self, y, a):
        from scipy.ndimage import map_coordinates as mc
        one = np.ndim(y) + np.ndim(a) == 0; y, a = np.broadcast_arrays(np.atleast_1d(y), a); o = mc(self.R, [np.interp(y, self.ys, np.arange(len(self.ys))), np.interp((a + 180) % 360 - 180, self.ts, np.arange(len(self.ts)))], order=1); return float(o[0]) if one else o
    def wrap(self, ys, a0, a1, off, n=25, low=None, top=None):
        """round his trunk, off (rows, or rows x columns) metres from his clothes. low(a): how much lower the last row goes"""
        a = np.linspace(a0, a1, n); ys = np.asarray(ys, float); Y = ys[:, None] + (np.linspace(0, 1, len(ys))[:, None] ** 2 * low(a) if low else 0 * a); Y = np.minimum(Y, top(a) - np.linspace(0, .02, len(ys))[:, None]) if top else Y; A = np.broadcast_to(a, Y.shape); off = np.asarray(off, float); off = off[:, None] if off.ndim == 1 else off; r = self.round(Y, A) + off; q = np.radians(A); return np.stack([self.c[0] + np.sin(q) * r, Y, self.c[2] + np.cos(q) * r], 2)


# ---- the harness
ridge = lambda a, w=16: np.exp(-(a / w) ** 2)
def breast(b, row='steel', gorget=True, keel=.030):
    t = Thing(); a = np.linspace(-100, 100, 31); ys = np.array([1.405, 1.37, 1.33, 1.285, 1.24, 1.195, 1.155, 1.12, 1.095]); waist = np.array([0, 0, 0, 0, -.004, -.016, -.032, -.042, -.034]); belly = np.array([.010, .015, .022, .030, .037, .040, .034, .022, .020]) + waist; off = belly[:, None] + keel * ridge(a, 9) * np.array([.1, .3, .5, .8, 1.0, 1.1, 1., .8, .6])[:, None]
    plate(t, b.wrap(ys, -100, 100, off, 31, low=lambda a: -.040 * ridge(a, 26), top=lambda a: np.interp(np.abs(a), [0, 28, 48, 62, 78, 100], [1.385, 1.405, 1.405, 1.35, 1.275, 1.245])), row, .007)
    plate(t, b.wrap([1.415, 1.36, 1.30, 1.23, 1.16, 1.11, 1.09], 96, 264, np.array([.010, .018, .022, .020, .012, .008, .018]) + np.interp([1.415, 1.36, 1.30, 1.23, 1.16, 1.11, 1.09], [1.1, 1.24], [-.036, 0]), 27, top=lambda a: np.interp(np.abs(a - 180), [0, 45, 60, 84], [1.415, 1.415, 1.34, 1.245])), row, .007)
    for s in (1, -1):
        for q in (0, 1): a = np.linspace(s * 14, s * (52 + 8 * q), 9); o = b.wrap(np.array([1.335, 1.329, 1.323]) - .050 * q, a[0], a[-1], [.030 + .007 * q, .035 + .007 * q, .029 + .007 * q], 9, low=None); o[:, :, 1] += .020 * np.linspace(0, 1, 9) ** 2; plate(t, o, 'edge' if row == 'steel' else 'shine', .003)
    if gorget:
        for y, o, w, h in ((1.375, .020, 0, .030), (1.408, -.038, 0, .034)): a = np.linspace(-180, 180, 25); r = np.stack([np.full(25, .118 if y > 1.4 else .150) + d for d in (0., .004, .012 if y > 1.4 else .016)]); r = r * (1 - .10 * np.abs(np.sin(np.radians(a)))); Y = np.stack([np.full(25, y + h), np.full(25, y + h * .4), np.full(25, y - .012)]); q = np.radians(a); plate(t, np.stack([np.sin(q) * r, Y, .012 + np.cos(q) * r * .96], 2), row, .005, close=True)
    return t, 'Spine01', 'torso', 4.2


def fauld(b, row='steel', skirt=True):
    """what hangs from the waist: three hoops that widen, and two long plates in front of the thighs"""
    t = Thing()
    for i in range(3): y = 1.108 - .034 * i; o = -.022 + .017 * i; plate(t, b.wrap([y, y - .02, y - .045], -180, 180, [o, o + .008, o + .018], 33), row, .005, close=True, u0=.13 * i)
    if skirt:
        for s in (1, -1):
            for k in range(3): y = .995 - .062 * k; w = np.linspace(-1, 1, 7); hw = .072 - .010 * k; ys = lin(y, y - .035, y - .078 - (.020 if k == 2 else 0)); P = np.stack([np.stack([s * (.098 + .012 * k) + w * hw * (1 - (.45 * w * w * 0 + (.30 if (k == 2 and j == 2) else 0))), np.full(7, yy) + (.018 * w * w if j == 2 else 0), .172 + .012 * k + .008 * j - .055 * w * w], 1) for j, yy in enumerate(ys)]); plate(t, P, row, .005, u0=.3 * k, back=row)
    return t, 'Hips', 'pelvis', 2.4


def arm(b, x):
    s = side(x); p, q = b.joint('RightArm' if x else 'LeftArm'), b.joint('RightForeArm' if x else 'LeftForeArm'); d = norm(q - p); return s, p, d, frame(d, lin(s * .80, .60, 0))[1]


def pauldron(b, x, row='steel', big=1., high=False, lames=4, keel=.05):
    t = Thing(); s, p, d, e = arm(b, x); up = norm(e * .92 - d * .30 + lin(0, .10, 0)); c = p + d * .015 - e * .012
    plate(t, dome(c, up, d, .128 * big, 0, 84, m=8, n=19, stretch=(1.0, 1.02, 1.05), ridge=keel), row, .006, close=True, k=.8)
    for i in range(lames): z = .062 + .038 * i; r = (.112 - .009 * i) * big; plate(t, hoop(p, d, e, [z, z + .022, z + .046], [r, r + .006, r + .015], -112 + 6 * i, 112 - 6 * i, 13, 1.02, swell=lambda a: .010 * np.exp(-(a / 12) ** 2)), row, .005, u0=.21 * i)
    if high: f = lin(-s, 0, 0); w = np.linspace(-1, 1, 9); P = np.stack([np.stack([p[0] - s * (.050 + .028 * k - .030 * w * w), p[1] + .075 + .115 * k * (1 - .38 * w * w) + 0 * w, p[2] + .055 + .118 * w], 1) for k in np.linspace(0, 1, 5)]); plate(t, P[::-1], row, .006, v=(1, .1), back=row)
    for a in (-60, 0, 60): r = .128 * big; q = dome(c, up, d, r, 74, 75, a, a + 1, 2, 2, (1, 1.02, 1.05))[0, 0]; t.tube(np.array([q, q + norm(q - c) * .009]), [.008, .005], 'brass' if row == 'steel' else 'shine', 5)
    return t, 'RightArm' if x else 'LeftArm', 'armR' if x else 'armL', 1.6


def vambrace(b, x, row='steel', horn=.05):
    t = Thing(); s = side(x); n = 'Right' if x else 'Left'; p, q = b.joint(n + 'ForeArm'), b.joint(n + 'Hand'); d = norm(q - p); L = np.linalg.norm(q - p); e = frame(d, lin(s * .5, .1, -.85))[1]
    plate(t, hoop(p, d, e, L * lin(.22, .45, .70, .98), [.066, .061, .055, .062], -180, 180, 13), row, .005, close=True); plate(t, hoop(p, d, e, L * lin(.90, 1.0, 1.10), [.058, .066, .080], -130, 130, 11), row, .005)
    plate(t, dome(p + d * .012, e, d, .076, 0, 80, m=5, n=13, stretch=(1.15, 1.05, 1)), row, .005, close=True)
    if horn: spike(t, (p + e * .078, p + e * (.078 + horn * .6), p + e * (.078 + horn) - d * .012), .017, 'edge' if row == 'steel' else 'shine', 5)
    return t, n + 'ForeArm', 'foreR' if x else 'foreL', 1.0


def leg(b, x, row='steel'):
    """the knee, its wing, and what covers the shin"""
    t = Thing(); s = side(x); n = 'Right' if x else 'Left'; p, q = b.joint(n + 'Leg'), b.joint(n + 'Foot'); d = norm(q - p); L = np.linalg.norm(q - p); e = lin(.10 * s, 0, 1); m = p + lin(0, 0, .005)
    plate(t, hoop(m, d, e, L * lin(.10, .35, .62, .98), [.088, .092, .080, .078], -180, 180, 15, .92, swell=lambda a: .016 * np.exp(-(a / 14) ** 2)), row, .006, close=True); plate(t, hoop(m, d, e, L * lin(.90, 1.02, 1.16), [.080, .092, .112], -110, 110, 11), row, .005)
    k = p + lin(0, .015, .020); plate(t, dome(k, e, UP, .098, 0, 78, m=6, n=15, stretch=(1.18, 1.05, .95), ridge=.05), row, .006, close=True)
    w = np.linspace(-1, 1, 9); P = np.stack([np.stack([np.full(9, k[0] + s * (.082 + .034 * r)), k[1] + .082 * w * r + .012 * r, k[2] + .010 - .055 * r + .0 * w], 1) for r in np.linspace(.15, 1, 4)]); plate(t, P, row, .005, back=row); plate(t, hoop(p, -d, e, [.055, .085, .125], [.094, .098, .104], -105, 105, 11), row, .005)
    return t, n + 'Leg', 'shinR' if x else 'shinL', 1.7


def thigh(b, x, row='steel'):
    t = Thing(); s = side(x); n = 'Right' if x else 'Left'; p, q = b.joint(n + 'UpLeg'), b.joint(n + 'Leg'); d = norm(q - p); L = np.linalg.norm(q - p); e = lin(.45 * s, 0, 1)
    plate(t, hoop(p, d, e, L * lin(.30, .50, .72, .86), [.118, .114, .106, .108], -115, 115, 15, .95, swell=lambda a: .012 * np.exp(-(a / 14) ** 2)), row, .006); plate(t, hoop(p, d, e, L * lin(.20, .27, .36), [.120, .122, .130], -100, 100, 13, .95), row, .005); return t, n + 'UpLeg', 'thighR' if x else 'thighL', 1.8


def belt(b):
    """from the great shoulder to the other side of him"""
    t = Thing(); a = np.linspace(-180, 180, 41); y = 1.235 + .135 * np.sin(np.radians(a) + 0) ; w = .020; r = b.round(y, a) + .030; q = np.radians(a); P = np.stack([np.stack([b.c[0] + np.sin(q) * (r + k), y + h, b.c[2] + np.cos(q) * (r + k)], 1) for h, k in ((w, -.002), (0, .003), (-w, -.002))]); plate(t, P, 'leather', .006, close=True, k=1.6)
    c = P[1, 17]; o = norm(c - lin(0, c[1], .01)); plate(t, dome(c - o * .004, o, UP, .034, 0, 90, m=4, n=11, stretch=(.45, 1, 1)), 'brass', .004, close=True); return t, 'Spine01', 'torso', .8


# ---- over his head
HEAD = lin(.004, 1.625, .030)
def bowl(ys, rx, rz, zs, n=25, a0=-180, a1=180, nose=0.): a = np.radians(np.linspace(a0, a1, n)); return np.stack([np.stack([HEAD[0] + np.sin(a) * x, np.full(n, y), HEAD[2] + z + np.cos(a) * w + nose * k * np.exp(-(a / .30) ** 2)], 1) for y, x, w, z, k in zip(ys, rx, rz, zs, np.linspace(0, 1, len(ys)))])
def basinet(b):
    t = Thing(); plate(t, bowl([1.845, 1.825, 1.79, 1.745, 1.69, 1.63, 1.56, 1.50], [.004, .034, .070, .100, .116, .120, .118, .114], [.004, .040, .078, .112, .132, .136, .130, .124], [-.058, -.052, -.036, -.020, -.006, 0, 0, .002]), close=True)
    n = 17; a = np.linspace(-82, 82, n); rows = []
    for y, out in ((1.715, .004), (1.685, .012), (1.655, .055), (1.615, .112), (1.575, .082), (1.535, .030), (1.505, .010)): q = np.radians(a); rows.append(np.stack([HEAD[0] + np.sin(q) * .126 * (1 - .15 * (out > .05)), np.full(n, y) + 0 * a, HEAD[2] + np.cos(q) * .140 + out * np.exp(-(a / 27) ** 2)], 1))
    plate(t, np.array(rows), 'steel', .006)
    for s in (1, -1): q = np.radians(s * np.linspace(10, 40, 7)); o = np.stack([HEAD[0] + np.sin(q) * .131, np.full(7, 1.668), HEAD[2] + np.cos(q) * .150 + (.046) * np.exp(-(np.degrees(q) / 27) ** 2)], 1); plate(t, np.stack([o + [0, .0075, -.004], o + [0, 0, .003], o - [0, .0075, -.004]]), 'dark', .003); [t.tube(np.array([[s * (.022 + .017 * i), 1.592 - .012 * j, .030 + .128 + .070 - .030 * i], [s * (.022 + .017 * i), 1.592 - .012 * j, .030 + .140 + .070 - .030 * i]]), [.0040, .0040], 'dark', 5) for i in range(2) for j in range(2)]; c = HEAD + lin(s * .118, .045, .02); t.tube(np.array([c, c + lin(s * .016, 0, 0)]), [.019, .013], 'brass', 8)
    plate(t, bowl([1.525, 1.49, 1.45, 1.415], [.118, .132, .160, .188], [.130, .140, .156, .168], [0, 0, -.004, -.012]), 'mail', .004, close=True, k=1.6); return t, 'Head', 'head', 2.2
# ---- plainer ones, and three of the great helmets
YS, RX, RZ, ZS = [1.845, 1.825, 1.79, 1.745, 1.69], [.004, .036, .074, .102, .117], [.004, .044, .086, .118, .135], [-.030, -.028, -.020, -.010, -.002]
def round_head(t, rows=(), row='steel', a0=-180, a1=180, n=25, close=True, k=.8):
    """a bowl on his head, and what goes on under it: (y, half its width, half its depth, how far back)"""
    y, x, z, o = ([*l, *(r[i] for r in rows)] for i, l in enumerate((YS, RX, RZ, ZS))); plate(t, bowl(y, x, z, o, n, a0, a1), row, close=close, k=k)
def cap(b):
    """boiled leather sewn in four pieces, and its two flaps"""
    t = Thing(); round_head(t, [(1.665, .120, .138, 0)], 'leather', k=1.4)
    for s in (1, -1): a = np.linspace(s * 62, s * 118, 7); plate(t, bowl([1.672, 1.63, 1.585, 1.545], [.119, .117, .108, .094], [.128, .124, .114, .098], [0, 0, .004, .010], 7, a[0], a[-1]), 'leather', .006, back='leather', k=1.4)
    q = np.radians(np.linspace(-90, 90, 13)); P = np.stack([np.stack([.004 + w + 0 * q, 1.69 + .157 * np.cos(q), .028 + .140 * np.sin(q)], 1) for w in (-.008, 0, .008)]); plate(t, P, 'leather', .004, k=1.6); return t, 'Head', 'head', .5
def skull(b):
    t = Thing(); round_head(t, [(1.662, .122, .140, 0)]); q = np.radians(np.linspace(-90, 90, 13)); P = np.stack([np.stack([.004 + w + 0 * q, 1.69 + .160 * np.cos(q) + e, .028 + .143 * np.sin(q)], 1) for w, e in ((-.011, -.002), (0, .006), (.011, -.002))]); plate(t, P, 'edge', .004)
    plate(t, bowl([1.690, 1.676, 1.662], [.122, .126, .125], [.140, .144, .143], [0, 0, 0]), 'edge', .004, close=True); return t, 'Head', 'head', 1.4
def barbute(b):
    """one piece of iron, open in front of his eyes and down to his chin"""
    t = Thing(); round_head(t); plate(t, bowl([1.70, 1.66, 1.61, 1.55, 1.50, 1.465], [.117, .121, .121, .117, .120, .132], [.135, .139, .137, .130, .128, .138], [-.002, 0, 0, 0, -.004, -.010], 27, 34, 326), close=False)
    for s in (1, -1): a = s * np.linspace(9, 36, 6); plate(t, bowl([1.625, 1.59, 1.54, 1.49, 1.462], [.121, .121, .119, .120, .130], [.146, .150, .146, .142, .144], [0, 0, 0, 0, 0], 6, a[0], a[-1]), 'steel', .005)
    plate(t, bowl([1.722, 1.706, 1.692], [.118, .122, .123], [.138, .143, .143], [0, 0, 0], 17, -60, 60), 'edge', .005); w = np.linspace(-1, 1, 5); P = np.stack([np.stack([.004 + w * h, np.full(5, y), .030 + z - .010 * w * w], 1) for y, h, z in ((1.71, .016, .140), (1.67, .011, .153), (1.632, .013, .162), (1.618, .006, .163))]); plate(t, P, 'edge', .005); return t, 'Head', 'head', 2.0
def salade(b):
    """long behind, low in front, and a slit to see through"""
    t = Thing(); round_head(t, [(1.655, .124, .144, 0), (1.625, .130, .150, -.004)]); plate(t, bowl([1.64, 1.60, 1.565, 1.545], [.128, .134, .144, .154], [.146, .160, .188, .214], [-.004, -.008, -.014, -.018], 21, 82, 278), 'steel', .006)
    n = 19; a = np.linspace(-86, 86, n); q = np.radians(a); rows = [np.stack([.004 + np.sin(q) * r, np.full(n, y), .030 + np.cos(q) * (r + .012) + o * np.exp(-(a / 26) ** 2)], 1) for y, r, o in ((1.660, .127, .010), (1.640, .129, .020), (1.605, .127, .026), (1.575, .124, .020))]; plate(t, np.array(rows), 'steel', .006)
    a = np.linspace(-58, 58, 15); q = np.radians(a); o = np.stack([.004 + np.sin(q) * .131, np.full(15, 1.664), .030 + np.cos(q) * .144 + .012 * np.exp(-(a / 26) ** 2)], 1); plate(t, np.stack([o + [0, .008, -.004], o + [0, 0, .003], o - [0, .007, -.004]]), 'dark', .003); q = np.radians(np.linspace(-80, 86, 13)); P = np.stack([np.stack([.004 + w + 0 * q, 1.69 + .158 * np.cos(q) + e, .028 + .142 * np.sin(q)], 1) for w, e in ((-.010, -.002), (0, .008), (.010, -.002))]); plate(t, P, 'edge', .004); return t, 'Head', 'head', 2.4
def armet(b):
    """it closes round his whole head: a comb, a visor in two pieces, and a collar"""
    t = Thing(); round_head(t, [(1.63, .121, .139, 0), (1.56, .114, .130, 0), (1.505, .104, .118, .002)], n=29); n = 17; a = np.linspace(-80, 80, n); q = np.radians(a); face = lambda l, row: plate(t, np.array([np.stack([.004 + np.sin(q) * r, np.full(n, y), .030 + np.cos(q) * (r + .014) + o * np.exp(-(a / 24) ** 2)], 1) for y, r, o in l]), row, .006)
    face(((1.735, .117, .006), (1.705, .126, .014), (1.678, .131, .022)), 'steel'); face(((1.658, .131, .026), (1.622, .131, .052), (1.580, .127, .044), (1.535, .118, .022), (1.505, .110, .008)), 'steel'); o = np.stack([.004 + np.sin(q) * .127, np.full(n, 1.668), .030 + np.cos(q) * .140 + .018 * np.exp(-(a / 24) ** 2)], 1); plate(t, np.stack([o + [0, .010, 0], o, o - [0, .010, 0]]), 'dark', .003)
    q = np.radians(np.linspace(-88, 78, 15)); P = np.stack([np.stack([.004 + w + 0 * q, 1.69 + .157 * np.cos(q) + e, .028 + .141 * np.sin(q)], 1) for w, e in ((-.008, 0), (0, .022), (.008, 0))]); plate(t, P, 'edge', .004)
    for i in range(4): x = .030 + .013 * i; [t.tube(np.array([[.004 + s * x, 1.612 - .003 * i, .205 - .013 * i], [.004 + s * x, 1.560 - .003 * i, .196 - .013 * i]]), [.0032, .0032], 'dark', 4) for s in (1, -1)]
    plate(t, bowl([1.515, 1.485, 1.450, 1.425], [.108, .118, .142, .166], [.122, .130, .148, .160], [0, 0, -.004, -.010]), 'steel', .005, close=True); [t.tube(np.array([[.004 + s * .126, 1.672, .036], [.004 + s * .143, 1.672, .036]]), [.017, .011], 'brass', 8) for s in (1, -1)]; return t, 'Head', 'head', 2.6
def mask(b):
    """a face of silver, that has nothing to say"""
    t = Thing(); n = 17; a = np.linspace(-74, 74, n); q = np.radians(a); rows = []
    for y, r, z, o in ((1.775, .090, .100, 0), (1.745, .104, .122, 0), (1.705, .110, .136, .004), (1.683, .110, .134, .010), (1.655, .109, .134, .020), (1.630, .105, .134, .030), (1.612, .101, .134, .010), (1.590, .095, .134, .013), (1.565, .084, .130, .012), (1.540, .064, .118, .010), (1.525, .040, .104, .004)): rows.append(np.stack([.004 + np.sin(q) * r, np.full(n, y), .030 + np.cos(q) * z + o * np.exp(-(a / 9) ** 2) + .012], 1))
    plate(t, np.array(rows), 'edge', .005, k=.5)
    for s in (1, -1): c = np.radians(np.linspace(0, 360, 11)); P = np.stack([np.stack([.004 + s * .040 + np.cos(c) * .019 * f, 1.684 + np.sin(c) * .0085 * f, .030 + .150 - .10 * np.abs(s * .040 + np.cos(c) * .019 * f) ** 1.2 + .002 + 0 * c], 1) for f in (.05, 1)]); plate(t, P, 'dark', .002)
    return t, 'Head', 'head', .6
def gorget(b):
    """what goes round his neck and over the top of his chest"""
    t = Thing(); plate(t, b.wrap([1.405, 1.375, 1.335, 1.295], -78, 78, [.006, .014, .020, .024], 25, low=lambda a: -.055 * ridge(a, 30), top=lambda a: np.interp(np.abs(a), [0, 28, 60, 78], [1.395, 1.41, 1.41, 1.38])), 'steel', .006); a = np.linspace(-180, 180, 25); q = np.radians(a)
    for y, h, R in ((1.415, .040, .100), (1.392, .030, .128)): r = np.stack([np.full(25, R) + d for d in (0., .004, .014)]) * (1 - .10 * np.abs(np.sin(q))); plate(t, np.stack([np.sin(q) * r, np.stack([np.full(25, y + h), np.full(25, y + h * .4), np.full(25, y - .012)]), .012 + np.cos(q) * r * .96], 2), 'steel', .005, close=True)
    return t, 'Spine', 'torso', 1.3


def feather(t, o, g, l, w, n, seed=0, row='feather', bend=.16):
    """a plume from o, along g, its flat side towards n"""
    g = norm(np.asarray(g, float)); n = norm(np.asarray(n, float) - g * (np.asarray(n, float) @ g)); s = np.cross(g, n); m = 6; q = np.linspace(0, 1, m); hw = w * np.interp(q, [0, .15, .55, .85, 1], [.25, .8, 1, .7, .05]); c = o + g * (q * l)[:, None] + n * (.10 * l * np.sin(q * 2.2) - bend * l * q ** 2)[:, None]; lo, hi = ROWS[row]; P = np.stack([c - s * hw[:, None], c + n * .004, c + s * hw[:, None]], 1); UV = np.stack(np.broadcast_arrays(((seed * .17) % 1 + q * l * .9)[:, None], lin(lo, (lo + hi) / 2, hi)[None]), 2)
    if row == 'fur': UV = np.stack(np.broadcast_arrays((seed * .17) % 1 + lin(-.04, 0, .04)[None], (lo + (hi - lo) * q)[:, None]), 2)      # hair goes from the root to the tip
    idx = np.arange(m * 3).reshape(m, 3); f = np.array([x for i in range(m - 1) for j in range(2) for x in ((idx[i, j], idx[i, j + 1], idx[i + 1, j]), (idx[i, j + 1], idx[i + 1, j + 1], idx[i + 1, j]))]); V = P.reshape(-1, 3); k = np.cross(V[f[:, 1]] - V[f[:, 0]], V[f[:, 2]] - V[f[:, 0]]) @ n; f = f if k.sum() > 0 else f[:, ::-1]; t.add(V, UV.reshape(-1, 2), f); t.add(V - n * .003, UV.reshape(-1, 2), f[:, ::-1])
def wolf(b):
    """its upper jaw comes down over his brow, and the skin of the neck falls on his shoulders"""
    t = Thing(); plate(t, bowl([1.812, 1.795, 1.76, 1.71, 1.65, 1.58, 1.51, 1.45], [.004, .058, .100, .128, .140, .146, .160, .200], [.004, .066, .112, .142, .152, .150, .150, .160], [-.02, -.02, -.014, -.006, -.004, -.012, -.02, -.03], 25, 62, 298), 'fur', .008, k=1.1)
    n = 13; w = np.linspace(-1, 1, n); rows = []
    for z, y, h, d in ((-.10, 1.815, .112, .070), (-.03, 1.842, .122, .084), (.05, 1.838, .114, .088), (.105, 1.808, .090, .082), (.140, 1.782, .066, .068), (.185, 1.768, .055, .058), (.222, 1.758, .046, .050), (.240, 1.738, .024, .030)): rows.append(np.stack([.004 + h * np.sin(w * 1.75) / .985, y - d * (1 - np.cos(w * 1.75)) * .85, HEAD[2] + z + 0 * w], 1))
    plate(t, np.array(rows), 'fur', .008, k=1.3); nose = HEAD + lin(0, .112, .243); t.tube(np.array([nose - lin(0, 0, .02), nose + lin(0, 0, .006), nose + lin(0, -.004, .016)]), [.024, .025, .012], 'dark', 7, flat=.8)
    for s in (1, -1):
        e = HEAD + lin(s * .070, .200, -.030); spike(t, (e - lin(0, .03, 0), e + lin(s * .022, .035, .006), e + lin(s * .036, .088, .020)), .050, 'fur', 6, 6, .003, flat=.5); c = HEAD + lin(s * .050, .150, .135); t.tube(np.array([c, c + lin(s * .007, .004, .005)]), [.012, .007], 'dark', 6)
        for z, l in ((.228, .046), (.205, .030), (.182, .024), (.158, .022), (.135, .020)): o = HEAD + lin(s * (.036 + (.24 - z) * .22), .076, z); spike(t, (o, o - lin(0, l * .6, 0), o - lin(0, l, .006)), .0072, 'bone', 5, 4, .001)
        P = np.stack([np.stack([lin(s * x, y, z) for x, y, z in r]) for r in (((.150, 1.50, .06), (.165, 1.47, .10), (.12, 1.47, .15)), ((.125, 1.40, .10), (.135, 1.37, .15), (.09, 1.38, .18)), ((.105, 1.27, .16), (.11, 1.25, .185), (.07, 1.26, .20)), ((.09, 1.13, .19), (.082, 1.12, .20), (.060, 1.13, .20)))]); plate(t, P, 'fur', .010, k=1.2)
        for i in range(3): o = P[3, i]; spike(t, (o, o - lin(0, .018, -.006), o - lin(0, .036, -.004)), .006, 'bone', 4, 4)
    r = np.random.default_rng(3)
    for k, (y, R, l, n) in enumerate(((1.46, .165, .165, 15), (1.54, .150, .15, 13), (1.63, .138, .14, 12), (1.72, .118, .12, 10))):
        for i in range(n): a = np.radians(np.linspace(68, 292, n)[i] + r.uniform(-5, 5)); out = lin(np.sin(a), 0, np.cos(a)); feather(t, HEAD * [1, 0, 1] + lin(out[0] * R, y, out[2] * R * 1.02), out * (.62 - .13 * k) + lin(0, -1, 0) + r.normal(size=3) * .10, l * r.uniform(.8, 1.2), .036, out + lin(0, .4, 0), i + 17 * k, 'fur', .22)
    return t, 'Head', 'head', 1.
def ruff(b):
    """the rest of the skin, over his shoulders"""
    t = Thing(); r = np.random.default_rng(8)
    for k, (R, y, l, n) in enumerate(((.200, 1.330, .17, 24), (.170, 1.375, .16, 22), (.125, 1.415, .14, 17))):
        for i in range(n): a = np.radians(i * 360 / n + r.uniform(-6, 6)); q = abs(np.sin(a)); out = lin(np.sin(a), 0, np.cos(a)); wide = 1 + .30 * q * (R > .13); feather(t, lin(out[0] * R * wide, y - .012 * q, .005 + out[2] * R * .84), out * (.6 + .4 * q) + lin(0, -1 + .35 * q, 0) + r.normal(size=3) * .12, l * r.uniform(.75, 1.25), .040, out + lin(0, .45, 0), i + 13 * k, 'fur', .20)
    return t, 'Spine', 'torso', 1.2
def plumage(b):
    """four rows over his shoulders, and a collar that stands behind his head"""
    t = Thing(); r = np.random.default_rng(9); c = lin(0, 1.375, .010)
    for k, (R, y, l, w, n) in enumerate(((.205, 1.315, .20, .034, 26), (.185, 1.352, .175, .032, 24), (.150, 1.392, .150, .030, 22), (.112, 1.425, .125, .028, 18))):
        for i in range(n): a = np.radians(i * 360 / n + 7 * k + r.uniform(-4, 4)); o = lin(np.sin(a), 0, np.cos(a) * .80); wide = 1 + .28 * abs(np.sin(a)) * (R > .12); p = lin(o[0] * R * wide, y - .012 * abs(np.sin(a)), .005 + o[2] * R); out = lin(np.sin(a), 0, np.cos(a)); feather(t, p, out * (.55 + .45 * abs(np.sin(a))) + lin(0, -1.05 + .35 * abs(np.sin(a)), 0), l * r.uniform(.85, 1.15), w, out + lin(0, .45, 0), i + 31 * k)
    for i in range(15): a = np.radians(180 + (i - 7) * 17); out = lin(np.sin(a), 0, np.cos(a)); l = .235 - .010 * abs(i - 7); feather(t, lin(out[0] * .125, 1.415, .005 + out[2] * .115), out * .55 + lin(0, 1, 0), l * r.uniform(.9, 1.1), .031, -out + lin(0, .3, 0), i)
    return t, 'Spine', 'torso', .7


# ---- the black harness of a woman: thin plates, close to her, and nothing on them that is not needed. Her body is the one `femme` makes of his (src/anim/grow.js): what goes round her trunk is bent the same way.
def curve(P):
    x, y, z = np.moveaxis(np.asarray(P, float), -1, 0); bell = lambda v, at, w: np.exp(-((v - at) / w) ** 2); dz = z - .014
    k = 1 - .20 * bell(y, 1.13, .10) - .06 * bell(y, 1.27, .09) + .07 * bell(y, .93, .09); bust = .034 * np.clip(dz / .07, 0, 1) * bell(y, 1.285, .062) * (bell(x, .078, .062) + bell(x, -.082, .062))
    return np.stack([x * k, y, .014 + dz * (1 - .12 * bell(y, 1.13, .09) + (dz < 0) * .1 * bell(y, .94, .08)) + bust], -1)
def corset(b):
    t = Thing(); shut = lambda ys, a0, a1, off, n, **o: curve(b.wrap(ys, a0, a1, off, n, **o))
    ys = [1.412, 1.36, 1.315, 1.285, 1.25, 1.21, 1.17, 1.13, 1.095, 1.065]; plate(t, shut(ys, -98, 98, np.array([-.004, .002, .004, .004, .000, -.006, -.012, -.014, -.008, .002])[:, None] + .010 * ridge(np.linspace(-98, 98, 33), 7) * np.linspace(0, 1, 10)[:, None], 33, low=lambda a: -.060 * ridge(a, 20), top=lambda a: np.interp(np.abs(a), [0, 28, 46, 60, 78, 98], [1.412, 1.408, 1.392, 1.345, 1.275, 1.245])), 'steel', .005)
    plate(t, shut([1.395, 1.34, 1.28, 1.22, 1.16, 1.11, 1.07], 94, 266, [.000, .002, .002, -.004, -.012, -.014, .000], 27, low=lambda a: -.030 * ridge(a - 180, 18), top=lambda a: np.interp(np.abs(a - 180), [0, 45, 60, 86], [1.400, 1.395, 1.33, 1.245])), 'steel', .005)
    for s in (1, -1):                                                                                                                           # two lines, from the shoulder to the point of the waist
        w = np.linspace(0, 1, 13); a, y = s * (44 - 37 * w ** .8), 1.372 - .325 * w; r = b.round(y, a); P = []
        for h, o in ((-3.2, .001), (0, .010), (3.2, .001)): q = np.radians(a + h * (1.1 - .5 * w)); P.append(np.stack([b.c[0] + np.sin(q) * (r + o), y, b.c[2] + np.cos(q) * (r + o)], 1))
        plate(t, curve(np.array(P)), 'shine', .003)
    a = np.linspace(-180, 180, 25); q = np.radians(a); plate(t, np.stack([np.stack([.002 + np.sin(q) * r * f, np.full(25, y), z + np.cos(q) * r], 1) for y, r, f, z in ((1.500, .070, .96, .000), (1.468, .076, 1, -.002), (1.438, .088, 1.10, -.004), (1.405, .114, 1.25, .000), (1.372, .134, 1.22, .006))]), 'black', .004, close=True)
    for y, h, R in ((1.440, .040, .070), (1.420, .034, .078), (1.398, .032, .092)): r = np.stack([np.full(25, R) + d for d in (.002, .000, .012)]); plate(t, np.stack([np.sin(q) * r, np.stack([np.full(25, y + h), np.full(25, y + h * .4), np.full(25, y - .012)]), .004 + np.cos(q) * r * .98], 2), 'steel', .004, close=True)
    return t, 'Spine01', 'torso', 2.6
def petals(b):
    """a thin belt of plates on her hips, and long leaves of iron at her sides and behind"""
    t = Thing()
    for i in range(2): y = 1.055 - .032 * i; o = .000 + .008 * i; plate(t, curve(b.wrap([y, y - .018, y - .042], -180, 180, [o, o + .004, o + .010], 33, low=lambda a: -.018 * ridge(a, 22))), 'steel', .004, close=True, u0=.13 * i)
    for row, (y0, long, off, at) in enumerate(((.985, .27, .002, (-150, -106, -62, 62, 106, 150)), (.990, .37, .010, (-128, -84, 84, 128, 180)))):
        for i, m in enumerate(at):
            n = 7; w = np.linspace(-1, 1, n); v = np.linspace(0, 1, 6); hw = np.interp(v, [0, .35, .8, 1], [19, 20, 13, 1.5]); P = []
            for vv, h in zip(v, hw): a = m + w * h; y = y0 - long * vv; q = np.radians(a); r = b.round(1.0, a) * 1.02 + off + .038 * vv + .010 * (1 - w * w); P.append(np.stack([b.c[0] + np.sin(q) * r, np.full(n, y), b.c[2] + np.cos(q) * r], 1))
            plate(t, np.array(P), 'steel', .004, u0=.17 * i)
    return t, 'Hips', 'pelvis', 1.5
def spaulder(b, x):
    t = Thing(); s, p, d, e = arm(b, x); up = norm(e * .92 - d * .30 + lin(0, .10, 0)); c = p + d * .006 - e * .012
    plate(t, dome(c, up, d, .084, 0, 82, m=7, n=19, stretch=(1.0, 1.0, 1.02), ridge=.07), 'steel', .005, close=True)
    for i in range(3): z = .044 + .030 * i; r = .074 - .005 * i; plate(t, hoop(p, d, e, [z, z + .018, z + .040], [r, r + .004, r + .010], -112 + 8 * i, 112 - 8 * i, 13, 1.02, swell=lambda a: .009 * np.exp(-(a / 11) ** 2)), 'steel', .004, u0=.21 * i)
    return t, 'RightArm' if x else 'LeftArm', 'armR' if x else 'armL', .9
def sleeve(b, x):
    """from the elbow, which has a point, to the back of her hand"""
    t = Thing(); s = side(x); n = 'Right' if x else 'Left'; p, q = b.joint(n + 'ForeArm'), b.joint(n + 'Hand'); d = norm(q - p); L = np.linalg.norm(q - p); e = frame(d, lin(s * .5, .1, -.85))[1]
    plate(t, hoop(p, d, e, L * lin(.16, .40, .70, .97), [.055, .051, .043, .045], -180, 180, 13, swell=lambda a: .005 * np.exp(-(a / 12) ** 2)), 'steel', .004, close=True); plate(t, hoop(p, d, e, L * lin(.92, 1.02, 1.14, 1.27), [.046, .050, .048, .040], -100, 100, 11), 'steel', .004)
    plate(t, dome(p + d * .010, norm(e - d * .35), d, .062, 0, 78, m=5, n=13, stretch=(1.32, 1.02, .98), ridge=.08), 'steel', .004, close=True); return t, n + 'ForeArm', 'foreR' if x else 'foreL', .6
def cuisse(b, x):
    t = Thing(); s = side(x); n = 'Right' if x else 'Left'; p, q = b.joint(n + 'UpLeg'), b.joint(n + 'Leg'); d = norm(q - p); L = np.linalg.norm(q - p); e = lin(.45 * s, 0, 1)
    plate(t, hoop(p, d, e, L * lin(.34, .50, .72, .90), [.106, .101, .090, .086], -120, 120, 15, .96, swell=lambda a: .010 * np.exp(-(a / 12) ** 2)), 'steel', .005); plate(t, hoop(p, d, e, L * lin(.26, .32, .40), [.106, .108, .113], -96, 96, 13, .96), 'steel', .004); return t, n + 'UpLeg', 'thighR' if x else 'thighL', 1.1
def greave(b, x):
    t = Thing(); s = side(x); n = 'Right' if x else 'Left'; p, q = b.joint(n + 'Leg'), b.joint(n + 'Foot'); d = norm(q - p); L = np.linalg.norm(q - p); e = lin(.10 * s, 0, 1); m = p + lin(0, 0, .003)
    plate(t, hoop(m, d, e, L * lin(.08, .30, .60, .97), [.073, .078, .065, .060], -180, 180, 15, .94, swell=lambda a: .010 * np.exp(-(a / 11) ** 2)), 'steel', .005, close=True); plate(t, hoop(m, d, e, L * lin(.92, 1.03, 1.16), [.062, .072, .088], -105, 105, 11), 'steel', .004)
    k = p + lin(0, .012, .014); plate(t, dome(k, e, UP, .076, 0, 78, m=6, n=15, stretch=(1.26, 1.22, .92), ridge=.07), 'steel', .005, close=True); plate(t, hoop(p, -d, e, [.045, .070, .100], [.080, .083, .087], -100, 100, 11), 'steel', .004); return t, n + 'Leg', 'shinR' if x else 'shinL', 1.0
def visage(b):
    """a woman's face in black iron, whole down to the chin, with two narrow slits"""
    t = Thing(); n = 25; a = np.linspace(-84, 84, n); q = np.radians(a); rows = []; k = .94
    for y, r, z, nose, lip in ((1.800, .072, .082, 0, 0), (1.775, .088, .108, 0, 0), (1.745, .100, .126, 0, 0), (1.712, .106, .135, .003, 0), (1.690, .107, .131, .009, 0), (1.668, .106, .131, .015, 0), (1.645, .103, .133, .024, 0), (1.632, .100, .133, .025, 0), (1.620, .097, .132, .008, 0), (1.604, .092, .131, .004, .005), (1.592, .088, .130, .002, .001), (1.580, .083, .129, .002, .005), (1.560, .072, .125, .002, 0), (1.540, .054, .116, .004, 0), (1.524, .034, .100, .002, 0)):
        bone = .006 * np.exp(-((np.abs(a) - 34) / 12) ** 2) * np.exp(-((y - 1.650) / .024) ** 2) - .007 * np.exp(-((np.abs(a) - 21) / 9) ** 2) * np.exp(-((y - 1.684) / .013) ** 2); rows.append(np.stack([.004 + np.sin(q) * r * k, np.full(n, y), .026 + np.cos(q) * z * k + nose * np.exp(-(a / 7) ** 2) + lip * np.exp(-(a / 11) ** 2) + bone], 1))
    plate(t, np.array(rows), 'shine', .004, k=.5, v=(0, .42))
    for s in (1, -1): c = np.radians(np.linspace(0, 360, 13)); f = lin(.05, 1)[:, None]; X = s * .037 + np.cos(c) * .019 * f; Y = 1.683 + np.sin(c) * .0052 * f + .10 * (np.abs(X) - .037); aa = np.arcsin(np.clip(X / (.107 * k), -1, 1)); plate(t, np.stack([.004 + X, Y, .026 + np.cos(aa) * .131 * k + .0005 + 0 * X], 2), 'dark', .002)
    return t, 'Head', 'head', .5


MAKE = {'breast': breast, 'fauld': fauld, 'shoulder_l': lambda b: pauldron(b, 0, high=True), 'shoulder_r': lambda b: pauldron(b, 1), 'arm_l': lambda b: vambrace(b, 0), 'arm_r': lambda b: vambrace(b, 1), 'great_l': lambda b: pauldron(b, 0, big=1.18, high=True, lames=5, keel=.07), 'cross': belt, 'knee_l': lambda b: leg(b, 0), 'knee_r': lambda b: leg(b, 1), 'thigh_l': lambda b: thigh(b, 0), 'thigh_r': lambda b: thigh(b, 1),
        'basinet': basinet, 'wolf': wolf, 'ruff': ruff, 'plumage': plumage,
        'cap': cap, 'skull': skull, 'barbute': barbute, 'salade': salade, 'armet': armet, 'mask': mask, 'gorget': gorget,
        'dame_corset': corset, 'dame_petals': petals, 'dame_shoulder_l': lambda b: spaulder(b, 0), 'dame_shoulder_r': lambda b: spaulder(b, 1), 'dame_arm_l': lambda b: sleeve(b, 0), 'dame_arm_r': lambda b: sleeve(b, 1),
        'dame_thigh_l': lambda b: cuisse(b, 0), 'dame_thigh_r': lambda b: cuisse(b, 1), 'dame_leg_l': lambda b: greave(b, 0), 'dame_leg_r': lambda b: greave(b, 1), 'dame_mask': visage}


def main():
    out = sys.argv[1]; b = Him(); im = page(); s = np.where(im <= .0031308, im * 12.92, 1.055 * im ** (1 / 2.4) - .055); o = io.BytesIO(); Image.fromarray((np.clip(s, 0, 1) * 255 + .5).astype(np.uint8)).save(o, 'WEBP', quality=86)
    w = Writer('the-veil fine gear'); j = w.j; j['extensionsUsed'] = j['extensionsRequired'] = ['EXT_texture_webp']; nums = {}
    for k, f in MAKE.items():
        t, on, seg, kg = f(b); P, N, U, F = t.done(42); mid = (P.min(0) + P.max(0)) / 2; P = P - mid; nums[k] = dict(fine=True, on=on, seg=SI[seg], at=[round(float(v), 4) for v in mid - b.joint(on)], kg=kg, balls=balls(P, 3), **(dict(her=True) if k.startswith('dame_') else {}))
        a = dict(POSITION=w.acc(P.astype(np.float32), 'VEC3', 34962, minmax=True), NORMAL=w.acc(np.round(N * 127).astype(np.int8), 'VEC3', 34962, normalized=True), TEXCOORD_0=w.acc(U.astype(np.float32), 'VEC2', 34962)); j['meshes'].append(dict(name=k, primitives=[dict(attributes=a, indices=w.acc(F.astype(np.uint16).ravel(), 'SCALAR', 34963), material=0)])); j['nodes'].append(dict(name=k, mesh=len(j['meshes']) - 1)); print('%-11s %5d faces %5d vertices' % (k, len(F), len(P)))
    j['scenes'] = [dict(nodes=list(range(len(MAKE))))]; i = w.image(o.getvalue(), 'image/webp', 'fine'); j['samplers'] = [dict(magFilter=9729, minFilter=9987, wrapS=10497, wrapT=33071)]; j['textures'] = [dict(sampler=0, extensions=dict(EXT_texture_webp=dict(source=i)))]; j['materials'] = [dict(name='fine', pbrMetallicRoughness=dict(baseColorTexture=dict(index=0), metallicFactor=.3, roughnessFactor=.6))]
    nums['mask_black'] = {**nums['mask'], 'mesh': 'mask', 'coal': True}; w.write(os.path.join(out, 'fine.glb')); f = os.path.join(gear.ASSETS, '..', '..', 'src', 'data', 'harness.json'); open(f, 'w').write('{\n%s\n}\n' % ',\n'.join('  "%s": %s' % (k, json.dumps(v)) for k, v in nums.items())); print('fine.glb %.0f KB' % (os.path.getsize(os.path.join(out, 'fine.glb')) / 1024))


if __name__ == '__main__': main()
