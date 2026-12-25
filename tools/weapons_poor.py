"""What a village has left to kill with: a fork short of a tine, a sickle, a root with nails in it, a scythe that lost its point, half a sword, a spade.
And what somebody without a tool has torn off: a plank with its nails, a corner of a door, the end of a bench. And the pincers of those who go over the strand, and the iron of a man who was cutting stone.

python3 tools/weapons_poor.py OUT_DIR [PREVIEW.jpg VIEWER_DIR]      writes tools.glb and adds its numbers to weapons.json

Same space as weapons.glb: the fist at the origin, the weapon towards +Y, its edge towards +X. Everything is swept or cut by hand here;
one small page of strips dresses them all (wood, worn wood, rust, bare edge, rope, what has dried on it)."""
import io
import json
import os
import sys
import numpy as np
from PIL import Image
from chars_glb import Writer, norm
from wear_build import fbm, noise

S = 512
ROWS = dict(wood=(.005, .235), worn=(.245, .395), rust=(.405, .645), edge=(.655, .795), rope=(.805, .895), dried=(.905, .995))
LONG = 1.6                                                                       # metres of wood or iron along the whole page


# ---- the page ----

def page():
    v, u = np.mgrid[0:S, 0:S] / S
    out = np.zeros((S, S, 3))
    a = u * 2 * np.pi                                                             # closes on itself from left to right
    at = lambda r, k, z=0.0: np.stack([np.cos(a) * r, np.sin(a) * r, v * k + z], 2)
    grain = noise(at(.9, 60), 4.0, 1) * .6 + noise(at(2.2, 150, 3), 3.0, 2) * .4
    split = np.clip(noise(at(.5, 46, 7), 3.2, 3) * 2.2 - .9, 0, 1)
    big, small = fbm(at(.8, 5), 3.0, 4), noise(at(9, 60), 6.0, 5)
    lin = lambda *c: np.array(c, float)
    w = lin(.235, .185, .135) * (1 + .42 * grain + .30 * big)[..., None] * (1 - .62 * split)[..., None]
    k = np.clip(.5 + big, 0, 1)[..., None]
    w = w * (1 - .35 * k) + lin(.27, .255, .225) * .35 * k * (1 + .3 * grain)[..., None]                     # grey where the rain has been
    worn = lin(.172, .125, .086) * (1 + .22 * grain + .25 * big)[..., None] * (1 - .4 * split)[..., None]
    pits = np.clip(noise(at(6, 44), 5.0, 6) * 1.6 - .5, 0, 1)
    rust = lin(.082, .049, .034) * (1 + .45 * big + .20 * small)[..., None] * (1 - .55 * pits)[..., None]
    fire = np.clip(noise(at(3, 20), 5.0, 8) * 1.8 - .7, 0, 1)[..., None]
    rust = rust * (1 - .6 * fire) + lin(.170, .078, .036) * .6 * fire
    bare = np.clip(noise(at(1.2, 90), 5.0, 9) * 2.4 - 1.45, 0, 1)[..., None]
    rust = rust * (1 - .7 * bare) + lin(.190, .188, .178) * .7 * bare
    y = (v - ROWS['edge'][0]) / (ROWS['edge'][1] - ROWS['edge'][0])                   # 0 against the rust, 1 on the edge
    eat = np.clip((.42 + .5 * fbm(at(2.4, 6), 5.0, 11) - y) * 5, 0, 1)[..., None]
    steel = lin(.215, .213, .203) * (1 + .18 * small + .15 * noise(at(.6, 120), 5.0, 12))[..., None] * (1 - .3 * pits)[..., None]
    edge = steel * (1 - eat) + rust * eat
    turns = np.sin(2 * np.pi * (u * 26 + 1.1 * (v - .8) * 4)) * .5 + .5
    rope = lin(.160, .122, .080) * (.42 + .75 * turns ** .6)[..., None] * (1 + .25 * small)[..., None]
    red = np.clip(.62 + .9 * fbm(at(1.5, 7), 5.0, 14), 0, 1)[..., None]
    dried = w * (1 - .86 * red) + lin(.060, .020, .013) * .86 * red
    for n, c in (('wood', w), ('worn', worn), ('rust', rust), ('edge', edge), ('rope', rope), ('dried', dried)):
        lo, hi = ROWS[n]
        m = (v >= lo - .005) & (v < hi + .005)
        out[m] = c[m]
    return np.clip(out, .004, 1)


# ---- shapes: lists of (positions, normals or None, uv) triangles ----

class Thing:
    def __init__(self):
        self.V, self.T, self.F = [], [], []
        self.n = 0

    def add(self, V, uv, F):
        self.V.append(np.asarray(V, float))
        self.T.append(np.asarray(uv, float))
        self.F.append(np.asarray(F, int).reshape(-1, 3) + self.n)
        self.n += len(V)

    def tube(self, path, rad, row='wood', sides=8, u0=0., caps=(True, True), wob=0., seed=0, flat=1.0, spin=0.):
        """something round: path (n, 3), radius at each point; flat: thinner across Z"""
        P, R = np.asarray(path, float), np.broadcast_to(np.asarray(rad, float), (len(path),))
        t = norm(np.gradient(P, axis=0))
        a = np.arange(sides + 1) / sides * 2 * np.pi + spin
        ref = np.array([0, 0, 1.0])
        n1 = norm(np.cross(np.broadcast_to(ref, t.shape), t))
        n1 = np.where(np.linalg.norm(np.cross(np.broadcast_to(ref, t.shape), t), axis=1)[:, None] < .2, norm(np.cross(np.broadcast_to([1.0, 0, 0], t.shape), t)), n1)
        n2 = np.cross(t, n1)
        ring = P[:, None] + R[:, None, None] * (np.cos(a)[None, :, None] * n1[:, None] + flat * np.sin(a)[None, :, None] * n2[:, None])
        if wob:
            r = 1 + wob * noise(np.concatenate([ring[:, :-1], ring[:, :1]], 1), 34, seed)
            ring = P[:, None] + (ring - P[:, None]) * r[..., None]
        ring[:, -1] = ring[:, 0]
        s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
        lo, hi = ROWS[row]
        uv = np.stack(np.broadcast_arrays((u0 + s / LONG)[:, None], lo + (hi - lo) * np.linspace(0, 1, sides + 1)[None]), 2)
        m, k = len(P), sides + 1
        q = np.array([[i * k + j, i * k + j + 1, (i + 1) * k + j, (i + 1) * k + j, i * k + j + 1, (i + 1) * k + j + 1] for i in range(m - 1) for j in range(sides)]).reshape(-1, 3)
        self.add(ring.reshape(-1, 3), uv.reshape(-1, 2), q[:, ::-1])
        for end, on in ((0, caps[0]), (m - 1, caps[1])):
            if on and R[end] > .002:
                c = np.vstack([ring[end, :-1], P[end]])
                f = [[j, (j + 1) % sides, sides] for j in range(sides)]
                uvc = np.column_stack([u0 + s[end] / LONG + (c - P[end])[:, 0] / LONG, np.full(len(c), (lo + hi) / 2) + (c - P[end])[:, 2]])
                self.add(c, uvc, np.array(f)[:, ::-1] if end else f)
        return self

    def strip(self, spine, edge, thick, u0=0., bevel=.45, row='rust', two=False):
        """a blade along a curve: spine (n, 3) and edge (n, 3), thick at the spine, nothing at the edge. two: both sides cut"""
        A, B = np.asarray(spine, float), np.asarray(edge, float)
        t = np.broadcast_to(np.asarray(thick, float), (len(A),))[:, None] * [0, 0, .5]
        M = A + (B - A) * (1 - bevel)
        s = np.r_[0, np.cumsum(np.linalg.norm(np.diff((A + B) / 2, axis=0), axis=1))] / LONG + u0
        lo, hi = ROWS[row]
        e0, e1 = ROWS['edge']
        n = len(A)
        for side in (1, -1):
            for p, q, v0, v1 in ((A + side * t, M + side * t * .8, lo, hi), (M + side * t * .8, B, e0, e1)):
                V = np.concatenate([p, q])
                uv = np.concatenate([np.stack([s, np.full(n, v0)], 1), np.stack([s, np.full(n, v1)], 1)])
                f = [x for i in range(n - 1) for x in ((i, n + i, i + 1), (i + 1, n + i, n + i + 1))]
                f = np.array(f)
                g = np.cross(V[f[:, 1]] - V[f[:, 0]], V[f[:, 2]] - V[f[:, 0]])
                self.add(V, uv, f if (g[:, 2] * side).sum() > 0 else f[:, ::-1])
        if not two:                                                                # the back of the blade
            V = np.concatenate([A + t, A - t])
            uv = np.concatenate([np.stack([s, np.full(n, lo)], 1), np.stack([s, np.full(n, lo + .03)], 1)])
            f = np.array([x for i in range(n - 1) for x in ((i, i + 1, n + i), (i + 1, n + i + 1, n + i))])
            g = np.cross(V[f[:, 1]] - V[f[:, 0]], V[f[:, 2]] - V[f[:, 0]])
            out = (np.repeat(A[:-1] - B[:-1], 2, 0) * g).sum() > 0
            self.add(V, uv, f if out else f[:, ::-1])
        return self

    def done(self, sharp=48):
        """one normal per corner: smooth, except where two faces turn by more than `sharp`"""
        V, T, F = np.concatenate(self.V), np.concatenate(self.T), np.concatenate(self.F)
        g = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
        ok = np.linalg.norm(g, axis=1) > 1e-10
        F, g = F[ok], g[ok]
        fn = norm(g)
        _, same = np.unique(np.round(V, 5), axis=0, return_inverse=True)
        same = same.ravel()
        by = {}
        for i, f in enumerate(F):
            for c in f:
                by.setdefault(same[c], []).append(i)
        key, out = {}, []
        P, N, U = [], [], []
        for i, f in enumerate(F):
            for c in f:
                l = [j for j in by[same[c]] if fn[j] @ fn[i] > np.cos(np.radians(sharp))]
                n = norm(g[l].sum(0))
                k = (c, *np.round(n, 2))
                if k not in key:
                    key[k] = len(P)
                    P.append(V[c])
                    N.append(n)
                    U.append(T[c])
                out.append(key[k])
        return np.array(P), np.array(N), np.array(U), np.array(out).reshape(-1, 3)


def line(*p, n=2):
    """a smooth way through points"""
    p = np.asarray(p, float)
    if p.shape[1] == 2:
        p = np.column_stack([p, np.zeros(len(p))])
    if n <= 2:
        return p
    k = np.arange(len(p))
    t = np.linspace(0, len(p) - 1, n)
    from scipy.interpolate import PchipInterpolator, CubicSpline
    return (CubicSpline if len(p) > 2 else PchipInterpolator)(k, p)(t)


def nib(rng, n, depth, every):
    """bites taken out of an edge: n values, 0 or up to depth"""
    out = np.zeros(n)
    for i in rng.choice(n, every, replace=False):
        out[i] = depth * rng.uniform(.4, 1)
    return out


def fork():
    t = Thing()
    y = np.linspace(-.78, .70, 13)
    p = np.column_stack([.011 * np.sin(y * 3.1 + .6), y, .009 * np.sin(y * 4.3)])
    r = .0165 + .0016 * np.sin(y * 9)
    t.tube(p[:6], r[:6], 'wood', 7, wob=.12, seed=2, caps=(True, False))
    t.tube(p[5:9], r[5:9] * .97, 'worn', 7, u0=.35, wob=.10, seed=2, caps=(False, False))
    t.tube(p[8:], r[8:], 'wood', 7, u0=.6, wob=.12, seed=2, caps=(False, True))
    t.tube(line((0, .655), (0, .69), (0, .79)), [.0235, .0225, .015], 'rust', 7)
    tines = [line((0, .775, 0), (-.052, .795, .006), (-.092, .845, .018), (-.100, .93, .030), (-.098, 1.05, .022), (-.094, 1.16, -.004), n=11),
             line((0, .775, 0), (0, .87, .022), (.002, .97, .031), (.001, 1.07, .020), (0, 1.175, -.004), n=9),
             line((0, .775, 0), (.052, .795, .006), (.092, .845, .018), (.102, .905, .036), (.090, .955, .070), n=8)]
    for i, q in enumerate(tines):
        n = len(q)
        rr = np.linspace(.0088, .0022, n) if i < 2 else np.linspace(.0090, .0066, n)
        k = n - (4 if i < 2 else 1)
        t.tube(q[:k + 1], rr[:k + 1], 'rust', 5, u0=.13 * i, caps=(False, i == 2), flat=.85)
        if i < 2:
            t.tube(q[k:], rr[k:], 'edge', 5, u0=.3 + .2 * i, caps=(False, False), flat=.85)
    return t, dict(length=1.95, blade=[.86, 1.165], radius=.045, second=[0, -.42, 0], edge='both', y=[-.78, 1.165])


def sickle():
    t = Thing()
    t.tube(line((0, -.088), (.002, -.04), (0, .02), (0, .062), n=7), [.0185, .0165, .0150, .0155, .0165, .0150, .0125], 'worn', 8, wob=.06, seed=4)
    t.tube(line((0, .052), (0, .078)), [.0165, .0140], 'rust', 8)
    rng = np.random.default_rng(3)
    n = 17
    out = line((0, .070), (-.046, .135), (-.075, .225), (-.058, .325), (.008, .398), (.100, .420), (.190, .385), n=n)
    c = np.array([.055, .235, 0])
    w = np.interp(np.linspace(0, 1, n), [0, .12, .45, .8, 1], [.010, .026, .036, .028, .003]) - nib(rng, n, .012, 4) * (np.arange(n) > 3)
    t.strip(out, out + norm(c - out) * w[:, None], np.linspace(.0070, .0040, n), bevel=.5)
    return t, dict(length=.51, blade=[.12, .405], radius=.045, second=None, edge='x+', y=[-.088, .415], x=.012)


def club():
    t = Thing()
    y = np.linspace(-.15, .765, 15)
    p = np.column_stack([.020 * np.sin(y * 4.4 + .3) - .006, y, .012 * np.sin(y * 5.7 + 1)])
    r = np.interp(y, [-.15, -.12, .10, .35, .52, .66, .74, .765], [.021, .0185, .0195, .030, .050, .061, .052, .034])
    t.tube(p[:6], r[:6], 'worn', 8, wob=.13, seed=6, caps=(True, False))
    t.tube(p[5:10], r[5:10], 'wood', 8, u0=.3, wob=.20, seed=6, caps=(False, False))
    t.tube(p[9:], r[9:], 'dried', 8, u0=.6, wob=.24, seed=6, caps=(False, True))
    t.tube(line((p[8, 0], .455), (p[8, 0], .492)), [.0475, .0500], 'rust', 9, wob=.05, seed=2)
    rng = np.random.default_rng(11)
    for i in range(9):
        h, a = .535 + .024 * i, i * 2.4 + rng.uniform(-.3, .3)
        c = np.array([np.interp(h, y, p[:, 0]), h, np.interp(h, y, p[:, 2])])
        d = norm(np.array([np.cos(a), rng.uniform(-.1, .5), np.sin(a)]))
        e = c + d * (np.interp(h, y, r) + .040)
        t.tube(np.array([c + d * .035, e]), [.0050, .0018], 'edge' if i % 3 else 'rust', 4, u0=.1 * i, caps=(False, True))
    return t, dict(length=.92, blade=[.46, .755], radius=.062, second=[0, -.11, 0], edge='both', y=[-.15, .765])


def scythe():
    t = Thing()
    y = np.linspace(-.74, .90, 13)
    p = np.column_stack([.030 * np.sin((y + .74) * 3.6) - .020, y, .010 * np.sin(y * 4)])
    p -= p[np.argmin(abs(y))] * [1, 0, 1] * np.exp(-(y / .25) ** 2)[:, None]
    r = np.interp(y, [-.74, 0, .9], [.0190, .0170, .0165])
    t.tube(p[:5], r[:5], 'wood', 7, wob=.10, seed=8, caps=(True, False))
    t.tube(p[4:8], r[4:8] * .97, 'worn', 7, u0=.3, wob=.08, seed=8, caps=(False, False))
    t.tube(p[7:], r[7:], 'wood', 7, u0=.55, wob=.10, seed=8, caps=(False, True))
    t.tube(np.array([[p[2, 0], -.46, 0], [p[2, 0], -.455, .11]]), [.013, .0145], 'worn', 6)                     # the peg of the other hand
    x0 = p[-1, 0]
    t.tube(line((x0, .800), (x0, .895)), [.0215, .0225], 'rope', 8, wob=.05)
    n = 15
    s = np.linspace(0, 1, n)
    back = line((x0 - .018, .872), (x0 + .10, .930), (x0 + .24, .952), (x0 + .38, .930), (x0 + .50, .876), n=n)
    d = norm(np.column_stack([-.18 + .0 * s, -np.ones(n), 0 * s]))
    rng = np.random.default_rng(5)
    w = np.interp(s, [0, .1, .4, .85, 1], [.024, .060, .064, .050, .046]) - nib(rng, n, .020, 5) * (s > .15)
    w[-1] = .012                                                                 # the point stayed in somebody
    t.strip(back, back + d * w[:, None], np.linspace(.0085, .0055, n), bevel=.42)
    tip = back[-1] + d[-1] * .012
    q = np.array([back[-1], tip])
    end = back[-1] + d[-1] * .020
    return t, dict(length=1.68, blade=[.86, .90], radius=.040, second=[0, -.44, 0], edge='x+', y=[-.74, .955], x=.04, line=[round(x0 + .06, 3), .90, round(float(end[0]), 3), round(float(end[1]), 3)])


def stump():
    t = Thing()
    t.tube(line((0, -.098), (0, .0), (0, .066), n=5), [.0150, .0165, .0168, .0160, .0140], 'rope', 8, wob=.05)
    t.tube(line((0, -.132), (0, -.122), (0, -.100), (0, -.094)), [.012, .0235, .0225, .012], 'rust', 8)
    t.tube(np.array([[-.088, .080, 0], [-.045, .073, 0], [0, .071, 0], [.052, .073, 0], [.074, .064, .004]]), [.0088, .0075, .0110, .0075, .0085], 'rust', 6, flat=.9)
    n = 11
    y = np.linspace(.078, .455, n)
    rng = np.random.default_rng(9)
    for x, top, sd in ((-1, .352, 1), (1, .452, 2)):                                # it broke on a slant
        yy = np.linspace(.078, top, n)
        half = np.interp(yy, [.078, .455], [.0265, .0235]) - nib(np.random.default_rng(sd), n, .008, 3)
        half[-1] = .003 if x > 0 else .010
        mid = np.column_stack([np.interp(np.linspace(0, 1, n), [0, .9, 1], [0, 0, .006 * x + .004]), yy, 0 * yy])
        t.strip(mid, np.column_stack([x * half, yy, 0 * yy]), .0088, u0=.2 * sd, bevel=.62, two=True)
    return t, dict(length=.58, blade=[.09, .435], radius=.024, second=None, edge='both', y=[-.132, .452])


def spade():
    t = Thing()
    y = np.linspace(-.70, .62, 11)
    p = np.column_stack([.008 * np.sin(y * 3.4), y, .010 * np.sin(y * 2.6 + .5)])
    r = .0178 + .0010 * np.sin(y * 11)
    t.tube(p[:5], r[:5], 'wood', 7, wob=.10, seed=9, caps=(True, False))
    t.tube(p[4:7], r[4:7] * .97, 'worn', 7, u0=.3, wob=.08, seed=9, caps=(False, False))
    t.tube(p[6:], r[6:], 'wood', 7, u0=.5, wob=.10, seed=9, caps=(False, True))
    t.tube(np.array([[-.062, -.702, 0], [0, -.698, 0], [.058, -.706, 0]]) + p[0] * [1, 0, 1], [.0150, .0180, .0140], 'worn', 7)
    t.tube(line((p[-1, 0], .545), (p[-1, 0], .60), (p[-1, 0], .69)), [.0240, .0230, .010], 'rust', 7)
    ys = np.linspace(.655, .955, 7)
    half = np.interp(ys, [.655, .70, .86, .93, .955], [.086, .092, .080, .058, .030])
    xs = np.linspace(-1, 1, 7)
    rng = np.random.default_rng(12)
    G = np.zeros((7, 7, 3))
    for i, yy in enumerate(ys):
        for j, x in enumerate(xs):
            G[i, j] = [x * half[i], yy + (.012 * rng.uniform(-1, 1) if i == 6 else 0), .020 * (1 - x * x) * (1 - .3 * i / 6) - .006]
    G[6, 5:] -= [.018, .055, 0]                                                    # the corner that met a stone
    G[5, 6] -= [.012, .010, 0]
    lo, hi = ROWS['rust']
    e0, e1 = ROWS['edge']
    for side in (1, -1):
        V = (G + [0, 0, side * .0022]).reshape(-1, 3)
        uv = np.stack([V[:, 0] / LONG * 2.2 + .3 + .2 * side, lo + (hi - lo) * (V[:, 1] - .64) / .32], 1)
        uv[-7:, 1] = e0 + (e1 - e0) * .9
        uv[-14:-7, 1] = np.minimum(uv[-14:-7, 1], hi - .01)
        f = np.array([q for i in range(6) for j in range(6) for q in ((i * 7 + j, i * 7 + j + 1, i * 7 + 7 + j), (i * 7 + j + 1, i * 7 + 8 + j, i * 7 + 7 + j))])
        self_ = f if side > 0 else f[:, ::-1]
        t.add(V, uv, self_)
    return t, dict(length=1.65, blade=[.68, .945], radius=.060, second=[0, -.40, 0], edge='both', y=[-.71, .955])


def lath(t, side, thick, z=0., row='wood', u0=0., bow=.006, seed=0, axis=1):
    """a flat piece of wood: side (n, 3) says at each height where its left and its right edge are (y, left, right). axis 0: it lies across instead of standing up"""
    S_ = np.asarray(side, float)
    y = np.linspace(S_[0, 0], S_[-1, 0], 4 * len(S_) - 3)
    y = np.unique(np.r_[y, S_[:, 0]])
    a, b = np.interp(y, S_[:, 0], S_[:, 1]), np.interp(y, S_[:, 0], S_[:, 2])
    w = z + bow * np.sin(np.linspace(0, np.pi, len(y)) + seed)
    k = .5 * thick * (1 + .10 * noise(np.column_stack([y, y * 0 + seed, y * 0]), 9, seed))
    lo, hi = ROWS[row]
    s = (y - y[0]) / LONG + u0
    n = len(y)
    P = {q: np.column_stack([{'a': a, 'b': b}[q[0]], y, w + (k if q[1] == '+' else -k)]) for q in ('a+', 'b+', 'a-', 'b-')}
    mid = lambda f: lo + (hi - lo) * f
    for p, q, v0, v1 in (('a+', 'b+', .02, .98), ('b+', 'b-', .85, .98), ('b-', 'a-', .98, .02), ('a-', 'a+', .02, .15)):
        V = np.concatenate([P[p], P[q]])
        uv = np.concatenate([np.stack([s, np.full(n, mid(v0))], 1), np.stack([s, np.full(n, mid(v1))], 1)])
        F = np.array([x for i in range(n - 1) for x in ((i, n + i, i + 1), (i + 1, n + i, n + i + 1))])
        t.add(V[:, [1, 0, 2]] if axis == 0 else V, uv, F[:, ::-1] if axis == 0 else F)
    for i, f in ((0, ((0, 2, 1), (0, 3, 2))), (n - 1, ((0, 1, 2), (0, 2, 3)))):
        V = np.array([P[q][i] for q in ('a+', 'b+', 'b-', 'a-')])
        F = np.array(f)
        t.add(V[:, [1, 0, 2]] if axis == 0 else V, [[s[i], mid(.1)], [s[i], mid(.9)], [s[i] + .02, mid(.9)], [s[i] + .02, mid(.1)]], F[:, ::-1] if axis == 0 else F)
    return t


def nail(t, x, y, z, out, bent=0., k=0):
    t.tube(np.array([[x, y, z], [x + bent * .4, y + bent * .3, z + out * .7], [x + bent, y + bent, z + out]]), [.0052, .0046, .0014], 'rust' if k % 2 else 'edge', 4, u0=.07 * k, caps=(False, True))


def plank():
    """split lengthwise: what is left at the bottom is thin enough for two hands"""
    t = Thing()
    lath(t, [(-.40, -.012, .018), (-.30, -.021, .022), (.10, -.021, .023), (.17, -.028, .050), (.24, -.052, .062), (.60, -.066, .066), (.86, -.067, .064), (.895, -.064, .010), (.955, -.060, -.042)], .026, seed=1)
    lath(t, [(-.055, .60, .665), (.03, .597, .668), (.115, .605, .655)], .022, z=.022, row='worn', u0=.4, seed=2, axis=0)
    for k, (x, y, o, b) in enumerate([(-.040, .84, .062, .010), (.030, .80, .055, -.012), (-.028, .735, -.060, .006), (.040, .70, -.050, 0), (.085, .63, .05, .008), (-.030, .62, .055, -.006)]):
        nail(t, x, y, .010 * np.sign(o), o, b, k)
    return t, dict(length=1.32, blade=[.36, .93], radius=.075, second=[0, -.27, 0], edge='both', y=[-.40, .955])


def door():
    """two boards, what held them together, and a hinge"""
    t = Thing()
    lath(t, [(-.38, -.016, .014), (-.24, -.022, .022), (.12, -.023, .024), (.20, -.024, .070), (.26, -.026, .076), (.80, -.028, .076), (.84, .010, .074), (.875, .055, .072)], .030, seed=3)
    lath(t, [(.235, -.085, -.034), (.30, -.128, -.034), (.72, -.130, -.033), (.765, -.120, -.036), (.80, -.060, -.038)], .030, u0=.35, seed=4)
    lath(t, [(-.140, .330, .405), (-.02, .326, .402), (.090, .330, .398)], .026, z=.028, row='worn', u0=.6, seed=5, axis=0)
    lath(t, [(-.135, .640, .678), (-.05, .640, .680), (.060, .645, .675), (.112, .655, .666)], .009, z=-.021, row='rust', u0=.2, bow=.002, seed=6, axis=0)
    t.tube(line((-.137, .632, -.021), (-.139, .66, -.021), (-.137, .688, -.021)), [.0125, .0135, .0125], 'rust', 7)
    for k, (x, y, o, b) in enumerate([(-.09, .366, .045, .004), (.035, .366, .045, -.006), (-.08, .659, -.035, .004), (.03, .659, -.038, 0), (.045, .80, .055, .010)]):
        nail(t, x, y, .010 * np.sign(o), o, b, k)
    return t, dict(length=1.25, blade=[.28, .85], radius=.105, second=[0, -.25, 0], edge='both', y=[-.38, .875])


def bench():
    """the end of a bench: a thick seat, and one of its legs that still goes out of it"""
    t = Thing()
    lath(t, [(-.42, -.010, .016), (-.33, -.022, .020), (.08, -.023, .023), (.15, -.060, .026), (.21, -.078, .050), (.30, -.082, .078), (.90, -.084, .080), (.925, -.078, .074)], .040, row='worn', u0=.1, bow=.004, seed=7)
    t.tube(line((-.012, .765, -.026), (.000, .772, .030), (.014, .790, .150), (.030, .806, .268), n=7), [.021, .024, .0225, .0215, .020, .0195, .0165], 'wood', 7, wob=.10, seed=3)
    t.tube(line((.030, .69, -.026), (.032, .69, .027)), [.0205, .0205], 'dried', 7)
    for k, (x, y, o, b) in enumerate([(-.055, .885, .035, .004), (.050, .880, -.045, .006)]):
        nail(t, x, y, .016 * np.sign(o), o, b, k)
    return t, dict(length=1.33, blade=[.34, .92], radius=.085, second=[0, -.28, 0], edge='both', y=[-.42, .925])


def pincers():
    """two arms of iron on one pin, and at the end of each of them half a mouth, hollowed like a spoon: whatever is between them comes out of the sand"""
    t = Thing()
    for s in (1, -1):
        t.tube(line((s * .021, -.128, 0), (s * .0245, -.085, 0), (s * .0205, -.03, 0), (s * .0155, .03, 0), (s * .010, .085, s * .004), (-s * .004, .118, s * .0055), (-s * .0135, .165, s * .003), (-s * .0165, .225, 0), (-s * .0150, .292, 0), n=17), np.interp(np.linspace(0, 1, 17), [0, .06, .5, .62, .8, 1], [.0098, .0082, .0080, .0098, .0076, .0088]), 'worn' if s > 9 else 'rust', 6, u0=.21 * (s + 1), flat=.8)
        f = np.linspace(0, 1, 7); y = .280 + .145 * f; wide = np.interp(f, [0, .12, .45, .75, 1], [.012, .026, .029, .018, .003]); deep = np.interp(f, [0, .3, .75, 1], [.014, .026, .017, .004]); q = np.linspace(-1, 1, 7)       # the mouth, open by a finger
        G = np.stack([np.stack([-s * (deep[i] * (1 - .92 * q ** 2) + .0045 + .006 * (1 - f[i])), np.full(7, y[i]), q * wide[i]], 1) for i in range(7)])
        lo, hi = ROWS['rust']; e0, e1 = ROWS['edge']
        for side in (1, -1):
            V = (G + [side * .0013, 0, 0]).reshape(-1, 3); m = np.broadcast_to(abs(q)[None], (7, 7)).ravel(); uv = np.stack([V[:, 1] / LONG * 3 + .13 * s + .3, np.where(m > .9, e0 + (e1 - e0) * .8, lo + (hi - lo) * (.12 + .76 * (V[:, 2] / .06 + .5)))], 1); k = np.array([v for i in range(6) for j in range(6) for v in ((i * 7 + j, i * 7 + j + 1, i * 7 + 7 + j), (i * 7 + j + 1, i * 7 + 8 + j, i * 7 + 7 + j))])
            g = np.cross(V[k[:, 1]] - V[k[:, 0]], V[k[:, 2]] - V[k[:, 0]]); t.add(V, uv, k if (g[:, 0] * side).sum() > 0 else k[:, ::-1])
    t.tube(np.array([[0, .118, -.0145], [0, .118, .0145]]), [.0125, .0125], 'edge', 7); t.tube(np.array([[0, .118, -.0085], [0, .118, .0085]]), [.0215, .0215], 'rust', 8, u0=.4)      # the pin, and what holds it
    return t, dict(length=.56, blade=[.29, .42], radius=.045, second=None, edge='both', y=[-.13, .425])


def chisel():
    """a stone-cutter's iron: six sides, a head that the mallet has spread, and a flat end as wide as two fingers"""
    t = Thing()
    t.tube(line((0, -.092, 0), (.0005, -.080, 0), (0, -.066, 0), (0, .02, 0), (0, .10, 0), (0, .126, 0), n=11), np.interp(np.linspace(0, 1, 11), [0, .06, .14, .5, 1], [.0145, .0190, .0122, .0112, .0088]), 'rust', 6)
    lath(t, [(.108, -.0090, .0090), (.140, -.0122, .0122), (.170, -.0178, .0180), (.183, -.0186, .0186)], .0095, row='edge', u0=.3, bow=0, seed=9)
    return t, dict(length=.28, blade=[.13, .183], radius=.03, second=None, edge='both', y=[-.092, .183])


MAKE = dict(fourche=fork, serpe=sickle, gourdin=club, faux=scythe, troncon=stump, beche=spade, planche=plank, porte=door, banc=bench, pince=pincers, burin=chisel)


def build():
    return {k: (lambda t, d: (*t.done(), d))(*f()) for k, f in MAKE.items()}


def main():
    out = sys.argv[1]
    im = page()
    s = np.where(im <= .0031308, im * 12.92, 1.055 * im ** (1 / 2.4) - .055)
    b = io.BytesIO()
    Image.fromarray((s * 255 + .5).astype(np.uint8)).save(b, 'WEBP', quality=86)
    w = Writer('the-veil tools')
    j = w.j
    j['extensionsUsed'] = j['extensionsRequired'] = ['EXT_texture_webp']
    made = build()
    nums = {}
    for k, (P, N, U, F, d) in made.items():
        U = U.copy()
        a = dict(POSITION=w.acc(P.astype(np.float32), 'VEC3', 34962, minmax=True), NORMAL=w.acc(np.round(N * 127).astype(np.int8), 'VEC3', 34962, normalized=True), TEXCOORD_0=w.acc(U.astype(np.float32), 'VEC2', 34962))
        j['meshes'].append(dict(name=k, primitives=[dict(attributes=a, indices=w.acc(F.astype(np.uint16).ravel(), 'SCALAR', 34963), material=0)]))
        j['nodes'].append(dict(name=k, mesh=len(j['meshes']) - 1))
        nums[k] = d
        print('%-8s %4d faces %4d vertices, from %.2f to %.2f m' % (k, len(F), len(P), P[:, 1].min(), P[:, 1].max()))
    j['scenes'] = [dict(nodes=list(range(len(made))))]
    i = w.image(b.getvalue(), 'image/webp', 'tools')
    j['samplers'] = [dict(magFilter=9729, minFilter=9987, wrapS=10497, wrapT=33071)]
    j['textures'] = [dict(sampler=0, extensions=dict(EXT_texture_webp=dict(source=i)))]
    j['materials'] = [dict(name='tools', pbrMetallicRoughness=dict(baseColorTexture=dict(index=0), metallicFactor=.3, roughnessFactor=.6))]
    w.write(os.path.join(out, 'tools.glb'))
    f = os.path.join(out, 'weapons.json')
    J = json.load(open(f))
    J.update(nums)
    json.dump(J, open(f, 'w'), separators=(',', ':'))
    print('tools.glb %.0f KB' % (os.path.getsize(os.path.join(out, 'tools.glb')) / 1024))
    if len(sys.argv) > 3:                                                             # a picture of them, by the viewer that is in that folder
        sys.path.insert(0, sys.argv[3])
        import dress
        flat = np.zeros((4, 4, 3)) + [.5, .5, 1.0]
        orm = np.zeros((4, 4, 3)) + [1, .6, 0]
        dress_parts = lambda k, P, N, U, F: [(P, F, N, np.column_stack([U[:, 0] % 1.0, U[:, 1]]) if False else U, [s, flat, orm])]
        rows = [np.concatenate([dress.shot(dress_parts(k, *made[k][:4]), yaw, 4, (.05, (made[k][0][:, 1].max() + made[k][0][:, 1].min()) / 2, 0), (made[k][0][:, 1].max() - made[k][0][:, 1].min()) * 1.06, (250, 760)) for k in made], 1) for yaw in (0, 65)]
        Image.fromarray((np.concatenate(rows, 0) * 255).astype(np.uint8)).save(sys.argv[2], quality=90)


if __name__ == '__main__':
    main()
