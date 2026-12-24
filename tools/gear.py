"""What is left of what protected them: half a shield, a helmet, a breastplate, a greave and a bracer; the clean cloth round an arm that ends in iron; and what somebody rich had on him.

python3 tools/gear.py OUT_DIR [PREVIEW.jpg VIEWER_DIR]      writes gear.glb there, and src/data/gear.json

Each piece is cut round the body that wears it, in the pose this body was made in (public/assets/chars), then moved so that its middle is the origin.
gear.json says where that is: `on` the bone it follows, `at` metres from that bone in the space of the body at rest, `seg` the part it leaves with, `kg` and `balls` what it is for the physics, `stops` what a blade meets there: [x, lowest y, highest y, z, radius] of upright rods.
The dagger is a weapon like those of weapons.glb: the fist at the origin, the blade towards +Y.
One page of 512 dots dresses them all: strips that close on themselves above, one island for each piece below."""
import io
import json
import os
import sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, gaussian_filter1d
from scipy.spatial import Delaunay
import weapons_poor as wp
from chars_glb import Glb, JI, SI, Writer, norm, rest_world
from wear_build import fbm, noise
from weapons_poor import Thing, line, nib

ASSETS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'assets')
CHARS = os.path.join(ASSETS, 'chars')
S = 512
# strips: v from, v to. Islands: x, y, width, height in dots
wp.ROWS = dict(iron=(.004, .088), edge=(.096, .152), leather=(.160, .228), cloth=(.236, .318), gold=(.326, .388), wood=(.396, .440))
ISLES = dict(shield=(0, 232, 196, 280), helm=(200, 232, 196, 104), plate=(200, 340, 196, 116), greave=(400, 232, 108, 124), bracer=(400, 360, 108, 92), chain=(400, 456, 108, 52), hoop=(200, 460, 196, 48))
lin = lambda *c: np.array(c, float)
BONE = 228.5 / S                                                                     # between the strips and the islands: from the black of an eye to dry bone


# ---- the bodies ----

class Rest:
    """a body in the pose it was made in"""
    def __init__(self, name):
        g = Glb(os.path.join(CHARS, name + '.glb'))
        at = g.j['meshes'][0]['primitives'][0]['attributes']
        self.rot, self.pos, _ = rest_world(g)
        self.V, self.seg, self.uv = g.acc(at['POSITION']).astype(float), np.round(g.acc(at['_SEG']).ravel()).astype(int), g.acc(at['TEXCOORD_0']).astype(float)
        im = np.asarray(Image.open(io.BytesIO(bytes(g.image(0)))).convert('RGB')).astype(float) / 255
        h, w = im.shape[:2]
        self.C = im[np.clip((self.uv[:, 1] * h).astype(int), 0, h - 1), np.clip((self.uv[:, 0] * w).astype(int), 0, w - 1)]

    def joint(self, n):
        return self.pos[JI[n]]

    def dressed(self, *parts):
        """the same one with clothes of public/assets/wear on: file/mesh"""
        V, seg = [], []
        for q in parts:
            f, m = q.split('/')
            g = Glb(os.path.join(ASSETS, 'wear', f + '.glb'))
            for k in g.j['meshes']:
                if k.get('name') == m:
                    at = k['primitives'][0]['attributes']
                    V.append(g.acc(at['POSITION']).astype(float))
                    seg.append(np.round(g.acc(at['_SEG']).ravel()).astype(int))
        self.V, self.seg = np.concatenate(V), np.concatenate(seg)
        return self


def reach(V, c, d, near, least=0.):
    """how far the skin goes from c along each direction d: the furthest of what lies close to that direction"""
    P = V - c
    a = P @ d.T                                                                     # (points, directions)
    r = np.linalg.norm(P, axis=1)[:, None]
    ok = a > r * np.cos(np.radians(near))
    return np.maximum(np.where(ok, a, 0).max(0), least)


def round_about(V, c, rows, turns, high=.03, up=lin(0, 1, 0), front=lin(0, 0, 1)):
    """how far the skin goes from an axis, for each height (metres along `up` from c) and each angle (degrees from `front` towards his left)"""
    side = np.cross(up, front)
    P = V - c
    h, x, z = P @ up, P @ side, P @ front
    out = np.zeros((len(rows), len(turns)))
    for i, y in enumerate(rows):
        m = abs(h - y) < high
        for j, t in enumerate(np.radians(turns)):
            q = x[m] * np.sin(t) + z[m] * np.cos(t)
            across = abs(x[m] * np.cos(t) - z[m] * np.sin(t))
            q = q[across < np.maximum(q, .01) * 1.1]
            out[i, j] = q.max() if len(q) else 0
    return out


# ---- the page ----

def field(w, h, scale, seed, n=4):
    """noise over an island, in metres"""
    y, x = np.mgrid[0:h, 0:w] / 300.
    return fbm(np.stack([x + seed * 3.1, y - seed * 1.7, np.full_like(x, seed * .77)], 2), scale, seed, n)


def metal(w, h, border, seed, base=(.120, .124, .136), rust=1., keen=1.):
    """iron that nobody has oiled for years. border: metres from each dot to the closest edge of the piece"""
    big, mid, fine = field(w, h, 9, seed), field(w, h, 34, seed + 1), field(w, h, 110, seed + 2, 2)
    c = lin(*base) * (1 + .55 * big + .30 * mid + .14 * fine)[..., None]
    y, x = np.mgrid[0:h, 0:w]
    rng = np.random.default_rng(seed)
    scr = np.zeros((h, w))
    for _ in range(26):                                                              # what met it, long ago
        a, l = rng.uniform(-.7, .7), rng.uniform(8, 34)
        cx, cy = rng.uniform(0, w), rng.uniform(0, h)
        u, v = (x - cx) * np.cos(a) + (y - cy) * np.sin(a), -(x - cx) * np.sin(a) + (y - cy) * np.cos(a)
        scr = np.maximum(scr, np.exp(-(v / .8) ** 2) * (abs(u) < l / 2) * rng.uniform(.3, 1))
    c = c + (scr * .085)[..., None] * lin(1, 1, .96)
    k = np.clip((big * 1.3 + mid * .8 + .10 + .25 * np.exp(-border / .02)) * 2.0 * rust, 0, 1)[..., None]
    c = c * (1 - .88 * k) + lin(.088, .042, .022) * (1 + .7 * fine + .5 * mid)[..., None] * .88 * k
    pit = np.clip(noise(np.stack([x / 300. + seed, y / 300., 0 * x], 2), 60, seed + 5) * 1.8 - .8, 0, 1)[..., None]
    c = c * (1 - .55 * pit)
    lit = np.exp(-(border / .0045) ** 2)[..., None] * keen                           # where hands and stones have rubbed it
    return c * (1 - .7 * lit) + lin(.215, .213, .205) * .7 * lit


def rivet(c, x, y, r=2.2):
    h, w = c.shape[:2]
    j, i = np.mgrid[0:h, 0:w]
    d = np.hypot(i - x, j - y) / r
    k = np.clip(1.5 - d, 0, 1)[..., None]
    c[:] = c * (1 - k * .5 * (d[..., None] > .9)) + k * (d[..., None] <= 1.0) * lin(.10, .098, .092) * np.clip(1.1 - .5 * ((i - x) + (j - y)) / r, .3, 1.8)[..., None]


def page(isles):
    v, u = np.mgrid[0:S, 0:S] / S
    a = u * 2 * np.pi
    at = lambda r, k, z=0.0: np.stack([np.cos(a) * r, np.sin(a) * r, v * k + z], 2)
    big, small = fbm(at(.9, 9), 3.0, 4), noise(at(9, 110), 5.0, 5)
    pits = np.clip(noise(at(6, 80), 5.0, 6) * 1.6 - .5, 0, 1)[..., None]
    out = np.zeros((S, S, 3))
    rust = lin(.090, .062, .046) * (1 + .5 * big + .25 * small)[..., None] * (1 - .5 * pits)
    steel = lin(.205, .204, .198) * (1 + .20 * small + .18 * noise(at(.6, 200), 5.0, 12))[..., None] * (1 - .35 * pits)
    hide = lin(.088, .056, .036) * (1 + .5 * big + .3 * small)[..., None]
    turn = (u * 14 + (v - .236) * 12.2) % 1.0                                          # one turn of the cloth over the other
    linen = lin(.335, .305, .240) * (1 + .12 * big + .06 * small)[..., None] * (.86 + .14 * turn ** .6 - .50 * np.exp(-(turn / .085) ** 2) - .15 * np.exp(-((1 - turn) / .05) ** 2))[..., None] * (1 + .04 * np.sin(v * S * 2.1))[..., None]
    old = np.clip((u - .40) / .17, 0, 1) * (u < .70) * np.clip(.62 + 1.1 * big + .5 * small, 0, 1)                      # where the iron comes out it is never quite dry
    linen = linen * (1 - .80 * old)[..., None] + lin(.060, .018, .012) * (.80 * old)[..., None]
    gilt = lin(.47, .305, .085) * (1 + .35 * big + .20 * small)[..., None] * (1 - .55 * pits)
    ash = lin(.150, .112, .076) * (1 + .35 * big + .4 * noise(at(.9, 150), 4.0, 1))[..., None]
    for n, c in (('iron', rust), ('edge', steel), ('leather', hide), ('cloth', linen), ('gold', gilt), ('wood', ash)):
        lo, hi = wp.ROWS[n]
        m = (v >= lo - .004) & (v < hi + .004)
        out[m] = c[m]
    out[226:232] = lin(.010, .009, .008) + (np.clip(np.linspace(0, S / 72, S), 0, 1) ** 2.4)[:, None] * lin(.54, .50, .40)      # short: from afar a long one would be read blurred
    for n, c in isles.items():
        x, y, w, h = ISLES[n]
        out[y:y + h, x:x + w] = c
    return np.clip(out, .003, 1)


def isle(n, s, t):
    """uv of a point of an island, s and t from 0 to 1, two dots away from its border"""
    x, y, w, h = ISLES[n]
    return np.stack([(x + 2 + s * (w - 4)) / S, (y + 2 + t * (h - 4)) / S], -1)


# ---- a sheet of iron bent round somebody ----

def sheet(t, P, UV, on, thick=.006, back='iron', lip=.0, close=False, cut=None, hem='edge'):
    """P (rows, columns, 3): the outside; on (rows-1, columns-1): which of its fields are there. The inside is the same thing a little closer, in the dark. cut (rows, columns): it is torn where that goes under nothing, across the fields"""
    m, n = P.shape[:2]
    gu, gv = np.gradient(P, axis=1), np.gradient(P, axis=0)
    N = norm(np.cross(gu, gv))
    mid = P.reshape(-1, 3).mean(0)
    if (N * (P - mid)).sum() < 0:
        N = -N
    I = P - N * thick
    idx = np.arange(m * n).reshape(m, n)
    out, inn, rim = [], [], []
    face = lambda a, b, c, V, want: (a, b, c) if np.cross(V[b] - V[a], V[c] - V[a]) @ want > 0 else (a, c, b)
    F0, F1 = P.reshape(-1, 3), I.reshape(-1, 3)
    NN = N.reshape(-1, 3)
    for i in range(m - 1):
        for j in range(n - 1):
            if not on[i, j]:
                continue
            q = idx[i, j], idx[i, j + 1], idx[i + 1, j], idx[i + 1, j + 1]
            for a, b, c in ((q[0], q[1], q[2]), (q[1], q[3], q[2])):
                out.append(face(a, b, c, F0, NN[a]))
                inn.append(face(a, b, c, F1, -NN[a]))
            for (di, dj), e in (((-1, 0), (q[0], q[1])), ((1, 0), (q[2], q[3])), ((0, -1), (q[0], q[2])), ((0, 1), (q[1], q[3]))):
                a, b = i + di, j + dj
                if close:
                    b %= n - 1
                if not (0 <= a < m - 1 and 0 <= b < n - 1 and on[a, b]):
                    rim.append((e, NN[e[0]] * 0 + (P[i, j] + P[i + 1, j + 1]) / 2))
    UV = UV.reshape(-1, 2)
    if cut is not None:
        G, more, new, tears = cut.ravel(), {}, [], []
        def at(a, b):
            k = (min(a, b), max(a, b))
            if k not in more:
                more[k] = len(F0) + len(new)
                new.append((k, G[k[0]] / (G[k[0]] - G[k[1]])))
            return more[k]
        def torn(F, edges):
            left = []
            for f in F:
                q, e = [], []
                for a, b in zip(f, f[1:] + f[:1]):
                    if G[a] > 0:
                        q.append(a)
                    if (G[a] > 0) != (G[b] > 0):
                        q.append(at(a, b))
                        e.append(q[-1])
                left += [(q[0], q[i], q[i + 1]) for i in range(1, len(q) - 1)]
                if edges and e:
                    tears.append((e, [k for k in f if G[k] <= 0]))
            return left
        f3 = lambda F: [tuple(int(k) for k in f) for f in F]
        out, inn = torn(f3(out), True), torn(f3(inn), False)
        rim = [((a, b), c) for (a, b), c in rim if G[a] > 0 and G[b] > 0]
        i, u = np.array([k for k, _ in new]), np.array([u for _, u in new])[:, None]
        F0, F1, UV = (np.concatenate([X, X[i[:, 0]] * (1 - u) + X[i[:, 1]] * u]) for X in (F0, F1, UV))
        rim += [((e[0], e[1]), 2 * F0[e].mean(0) - F0[k].mean(0)) for e, k in tears]
    t.add(F0, UV, out)
    lo, hi = wp.ROWS[back]
    d = np.stack([(F1[:, 0] + F1[:, 2]) * .6 + .2, lo + (hi - lo) * (.5 + .45 * np.sin(F1[:, 1] * 9))], 1)
    t.add(F1, d, inn)
    e0, e1 = wp.ROWS[hem]
    for (a, b), c in rim:
        V = np.array([F0[a], F0[b], F1[a], F1[b]])
        o = V.mean(0) - c
        f = []
        for q in ((0, 1, 2), (1, 3, 2)):
            f.append(q if np.cross(V[q[1]] - V[q[0]], V[q[2]] - V[q[0]]) @ o > 0 else (q[0], q[2], q[1]))
        s = V[:, 1] * .6 + V[:, 0] * .3
        t.add(V, np.stack([s, np.array([e0, e0, e1, e1]) * .5 + (e0 + e1) / 4], 1), f)
    return t


# ---- the pieces ----

def shield():
    """an iron shield, its lower half gone; the arms painted on it have been scratched off with the nails. +Z is what it shows, +Y is up, +X his left"""
    w, h = ISLES['shield'][2:]
    X0, X1, Y0, Y1 = -.30, .30, -.46, .34
    half = lambda y: .285 * np.where(y > -.02, 1, np.sqrt(np.clip(1 - ((-.02 - y) / .44) ** 2, 0, 1)) ** 1.0)
    rng = np.random.default_rng(7)
    ys = np.linspace(.300, -.44, 26)
    left = [(x, .300 + .022 * np.cos(x / .285 * np.pi / 2) - .010) for x in np.linspace(-.285, .285, 13)]
    right = [(half(y), y) for y in np.linspace(.262, -.300, 13)]
    # the break: from low on his left to high on his right, along the grain of nothing
    b = np.linspace(0, 1, 15)
    jag = np.column_stack([.205 - .490 * b, -.318 + .205 * b + .055 * np.sin(b * 9)]) + rng.uniform(-.017, .017, (15, 2))
    lft = [(-.285, y) for y in np.linspace(-.075, .262, 8)]
    ring = np.array(left + right + [tuple(q) for q in jag] + lft)
    ring[2] += [.006, -.020]                                                         # somebody has struck it there
    ring[3] += [.0, -.030]
    crack = np.array([(.052, .310), (.030, .205), (.066, .120), (.036, .020), (.074, -.060), (.050, -.170), (.066, -.290)])      # it will give way along this one
    n = len(ring)
    inside = lambda q, R=ring: (np.array([((R[:, 1] > y) != (np.roll(R[:, 1], -1) > y)) & (x < (np.roll(R[:, 0], -1) - R[:, 0]) * (y - R[:, 1]) / (np.roll(R[:, 1], -1) - R[:, 1] + 1e-12) + R[:, 0]) for x, y in q]).sum(1) % 2) == 1
    g = np.array([(x, y) for y in np.arange(-.40, .31, .052) for x in np.arange(-.26, .27, .052)]) + rng.uniform(-.008, .008, (14 * 11, 2))
    dist = lambda q, R: np.min(np.linalg.norm(q[:, None] - R[None], axis=2), 1)
    dense = np.concatenate([np.linspace(ring[i], ring[(i + 1) % n], 6) for i in range(n)])
    cr = np.concatenate([np.linspace(crack[i], crack[i + 1], 4)[:-1] for i in range(len(crack) - 1)] + [crack[-1:]])
    cr = cr[inside(cr)]
    g = g[inside(g) & (dist(g, dense) > .022) & (dist(g, cr) > .024)]
    Q = np.concatenate([ring, cr, g])
    T = Delaunay(Q).simplices
    mid = Q[T].mean(1)
    T = T[inside(mid)]
    mid = Q[T].mean(1)
    bend = lambda q: -.95 * q[:, 0] ** 2 - .12 * (q[:, 1] - .05) ** 2
    dent = lambda q: -.020 * np.exp(-((q[:, 0] + .13) ** 2 + (q[:, 1] - .10) ** 2) / .0035) - .014 * np.exp(-((q[:, 0] - .17) ** 2 + (q[:, 1] + .05) ** 2) / .002)
    whole = dist(Q, np.concatenate([np.array(left), np.array(right), np.array(lft)]))
    z = bend(Q) + dent(Q) + .009 * (whole < .012)
    xc = np.interp(mid[:, 1], crack[::-1, 1], crack[::-1, 0])
    parts = {}
    uv = isle('shield', (Q[:, 0] - X0) / (X1 - X0), (Y1 - Q[:, 1]) / (Y1 - Y0))
    for name, on in (('shield', mid[:, 0] <= xc), ('shield_half', mid[:, 0] > xc)):
        t = Thing()
        F = T[on]
        P = np.column_stack([Q, z])
        g3 = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
        F = np.where(g3[:, 2:] > 0, F, F[:, ::-1])
        t.add(P, uv, F)
        B = P - [0, 0, .010]
        lo, hi = wp.ROWS['wood']
        t.add(B, np.stack([Q[:, 1] * .6, lo + (hi - lo) * ((Q[:, 0] - X0) * 9 % 1)], 1), F[:, ::-1])
        e = {}
        for f in F:
            for a, c in ((f[0], f[1]), (f[1], f[2]), (f[2], f[0])):
                e[(a, c)] = 1
        lo, hi = wp.ROWS['edge']
        for a, c in e:
            if (c, a) in e:
                continue
            V = np.array([P[a], P[c], B[a], B[c]])
            t.add(V, np.stack([V[:, 0] + V[:, 1], [lo, lo, hi, hi]], 1), [(0, 2, 1), (1, 2, 3)])
        parts[name] = t
    # what holds it to the arm: two straps, one near the elbow, one in the hand
    for x, name in ((-.110, 'shield'), (.105, 'shield_half')):
        a = np.linspace(-1, 1, 7)
        arc = np.column_stack([np.full(7, x), .012 + .070 * a, bend(np.array([[x, 0]]))[0] - .012 - .088 * np.cos(a * np.pi / 2) ** .7])
        t = parts[name]
        lo, hi = wp.ROWS['leather']
        V = np.concatenate([arc - [.020, 0, 0], arc + [.020, 0, 0]])
        t.add(V, np.stack([np.r_[a, a] * .06, np.r_[np.full(7, lo), np.full(7, hi)]], 1), [q for i in range(6) for q in ((i, 7 + i, i + 1), (i + 1, 7 + i, 8 + i))])
    # ---- what it looks like
    yy, xx = np.mgrid[0:h, 0:w]
    qx, qy = X0 + (xx - 2) / (w - 4) * (X1 - X0), Y1 - (yy - 2) / (h - 4) * (Y1 - Y0)
    q = np.stack([qx, qy], 2).reshape(-1, 2)
    d_all, d_rim = dist(q, dense).reshape(h, w), dist(q, np.concatenate([np.linspace(r[i], r[i + 1], 6) for r in (np.array(left), np.array(right), np.array(lft)) for i in range(len(r) - 1)])).reshape(h, w)
    c = metal(w, h, d_all, 21, base=(.105, .098, .092), rust=1.05)
    # the arms: a pale field, a dark tower on it, and nobody can say whose any more
    paint = np.clip(.95 + .5 * field(w, h, 11, 31), 0, 1) * (d_rim > .030)
    tower = ((abs(qx) < .100) & (qy < .19) & (qy > -.30)) | ((abs(qx) < .137) & (qy < .245) & (qy > .150) & ((qy < .195) | (np.floor((qx + .137) / .0548).astype(int) % 2 == 0)))
    col = np.where(tower[..., None], lin(.066, .0085, .0075), lin(.375, .325, .235)) * (1 + .30 * field(w, h, 40, 33) + .22 * field(w, h, 7, 34))[..., None]
    down = field(w, h, 30, 35) * .6 + noise(np.stack([qx * 70, qy * 9, np.full_like(qx, 3.7)], 2), 1, 36) * .55                # it leaves in long strips, from the top to the bottom, and first of all where he has bitten the ground with it
    flakes = np.clip((down + .52 - .9 * np.clip((-.13 - qy) / .2, 0, 1)) * 6, 0, 1)
    nails = [(-.268, .24), (-.268, .10), (-.268, -.03), (-.14, .296), (.0, .300), (.14, .296), (.268, .24), (.268, .10), (.268, -.05), (.238, -.18)]
    runs = np.zeros((h, w))
    r3 = np.random.default_rng(12)
    for x, y in nails + [(r3.uniform(-.24, .24), .272) for _ in range(9)]:                       # the rain, year after year
        wd, ln = r3.uniform(.006, .015), r3.uniform(.10, .30)
        t = np.clip((y - qy) / ln, 0, 1)
        runs = np.maximum(runs, np.exp(-((qx - x - .006 * np.sin(qy * 23 + x * 90)) / (wd * (1 - .5 * t))) ** 2) * (qy < y) * (1 - t) ** .8 * r3.uniform(.55, 1))
    scr = np.zeros((h, w))
    r2 = np.random.default_rng(3)
    for hand in range(9):                                                            # four nails at a time, over and over, across what was painted there
        a, cx, cy, l = r2.uniform(-1.9, -1.1) if hand % 3 else r2.uniform(-.6, .3), r2.uniform(-.13, .13), r2.uniform(-.17, .20), r2.uniform(.12, .26)
        for k in range(4):
            ox = cx + (k - 1.5) * .017 * np.sin(-a) + r2.uniform(-.003, .003)
            oy = cy + (k - 1.5) * .017 * np.cos(a) + r2.uniform(-.003, .003)
            u, v = (qx - ox) * np.cos(a) + (qy - oy) * np.sin(a), -(qx - ox) * np.sin(a) + (qy - oy) * np.cos(a)
            v = v + .010 * np.sin(u * 11 + hand)
            scr = np.maximum(scr, np.exp(-(v / .0034) ** 2) * (abs(u) < l / 2) * r2.uniform(.6, 1))
    k = (paint * flakes * (1 - scr))[..., None]
    c = c * (1 - .92 * k) + col * .92 * k + (scr * (d_rim > .02) * .10)[..., None] * lin(1, .96, .88)
    r_ = (runs * (d_rim > .024) * .82)[..., None]
    c = c * (1 - r_) + lin(.105, .043, .018) * (1 + .5 * field(w, h, 60, 37))[..., None] * r_
    seam = np.exp(-(abs(qx - np.interp(qy, crack[::-1, 1], crack[::-1, 0])) / .0035) ** 2)[..., None]
    c = c * (1 - .8 * seam)
    band = np.exp(-((d_rim - .026) / .003) ** 2)[..., None]                            # the iron band round it
    c = c * (1 - .6 * band)
    c = np.where((d_rim < .022)[..., None], metal(w, h, d_rim, 23, rust=.8), c)
    for x, y in nails:
        rivet(c, (x - X0) / (X1 - X0) * (w - 4) + 2, (Y1 - y) / (Y1 - Y0) * (h - 4) + 2, 2.6)
    return parts, c


def helm(b):
    """a pointed helmet, open on the face: the eyes are seen under it. A piece of it is missing behind his right ear"""
    head = b.V[(b.seg == SI['head']) & (b.V[:, 1] > b.joint('Head')[1] + .02)]
    lo, hi = np.percentile(head, 2, axis=0), np.percentile(head, 98, axis=0)
    c = lin((lo[0] + hi[0]) / 2, b.joint('Head')[1] + .165, (lo[2] + hi[2]) / 2 - .008)
    th, ph = np.radians(np.linspace(-180, 180, 25)), np.radians(np.array([-62, -46, -30, -14, 2, 17, 32, 47, 61, 74, 84, 90.]))
    TH, PH = np.meshgrid(th, ph)
    D = np.stack([np.cos(PH) * np.sin(TH), np.sin(PH), np.cos(PH) * np.cos(TH)], 2)
    R = reach(head, c, D.reshape(-1, 3), 24).reshape(TH.shape)
    R = np.maximum(R, .085)
    R[:, -1] = R[:, 0] = (R[:, -1] + R[:, 0]) / 2
    R = gaussian_filter(np.concatenate([R[:, :-1]] * 3, 1), (.8, 1.1))[:, 24:49]
    P = c + D * (R + .016)[..., None]
    k = np.clip((P[..., 1] - c[1]) / .13, 0, 1.4)
    P[..., 1] += .040 * k ** 3                                                       # it comes to a point, a little behind the middle
    P[..., 2] -= .026 * k ** 3
    drop = np.clip(-(P[..., 1] - c[1]) / .1, 0, 1)
    P[..., [0, 2]] += (norm(P[..., [0, 2]] - c[[0, 2]]) * .010 * drop[..., None])      # and opens out over the neck
    for a, p, s, r in ((62, 34, .014, .06), (-120, 18, .010, .05)):
        q = c + lin(np.cos(np.radians(p)) * np.sin(np.radians(a)), np.sin(np.radians(p)), np.cos(np.radians(p)) * np.cos(np.radians(a))) * .12
        P -= D * (s * np.exp(-((P - q) ** 2).sum(2) / r ** 2))[..., None]
    on = np.ones((len(ph) - 1, 24), bool)
    a = np.degrees((th[:-1] + th[1:]) / 2)
    for i in range(len(ph) - 1):
        f = np.degrees((ph[i] + ph[i + 1]) / 2)
        on[i] &= ~((abs(a) < 46) & (f < 12))                                        # the face
        on[i] &= ~((abs(a) < 62) & (f < -34))
        on[i] &= ~((a < -96) & (a > -142) & (f < -20))                               # what was broken off
        on[i] &= ~((a < -110) & (a > -128) & (f < -2))
    w, h = ISLES['helm'][2:]
    s, v = (TH + np.pi) / (2 * np.pi), 1 - (PH - ph[0]) / (ph[-1] - ph[0])
    t = sheet(Thing(), P, isle('helm', s, v), on, .007, close=True)
    yy, xx = np.mgrid[0:h, 0:w]
    qa, qp = (xx - 2) / (w - 4) * 360 - 180, 90 - (yy - 2) / (h - 4) * (90 + 62)
    fx, fy = np.radians(qa) * .115 * np.cos(np.radians(np.clip(qp, -60, 85))), np.radians(qp) * .115
    edge = np.minimum.reduce([np.abs(np.radians(abs(qa) - 46)) * .115 + 9 * (qp > 14), np.abs(np.radians(qp - 9.5)) * .115 + 9 * (abs(qa) > 48), np.abs(np.radians(qp + 60)) * .115])
    c_ = metal(w, h, edge, 41, rust=.72)
    comb = np.exp(-(fx / .006) ** 2)[..., None] * (qp > 12)[..., None]
    c_ = c_ * (1 + .55 * comb)
    band = np.exp(-((edge - .020) / .0032) ** 2)[..., None]
    c_ = c_ * (1 - .5 * band)
    for x in (-52, -58, 52, 58, 0, -24, 24, 90, -90, 150, -160):
        rivet(c_, (x + 180) / 360 * (w - 4) + 2, (90 - (16 if abs(x) < 47 else -14 if abs(x) < 60 else -50)) / 152 * (h - 4) + 2, 1.9)
    return t, c_, 'Head', 'head', 1.6


def cuirass(b):
    """the front of a breastplate, a hole in it where it ended, and the straps that go round what is left of his back"""
    red = (b.C[:, 0] > b.C[:, 1] * 1.55) & (b.C[:, 0] > .14)                           # the scarf goes over it
    m = (b.seg == SI['torso']) & ~red & (abs(b.V[:, 0]) < .185)
    c = lin(0, 0, -.045)
    ys = np.array([1.105, 1.135, 1.175, 1.215, 1.255, 1.295, 1.335, 1.375, 1.415])
    tu = np.linspace(-104, 104, 19)
    R = round_about(b.V[m], c, ys, tu, .035)
    R = np.where(R < .06, np.nan, R)
    for i in range(len(ys)):
        q = R[i]
        g = np.isfinite(q)
        R[i] = np.interp(tu, tu[g], q[g]) if g.any() else .13
    R = gaussian_filter(np.pad(R, 3, mode='edge'), (1.2, 1.3))[3:-3, 3:-3] + .015
    T, Y = np.meshgrid(np.radians(tu), ys)
    R = R + .020 * np.exp(-(np.degrees(T) / 15) ** 2) * np.exp(-((Y - 1.20) / .10) ** 2)      # the ridge
    R[0] += .020
    R[1] += .004
    scarf = b.V[(b.seg == SI['torso']) & red]
    P = np.stack([c[0] + np.sin(T) * R, Y, c[2] + np.cos(T) * R], 2)
    over = round_about(scarf, c, ys, tu, .03)
    k = np.where(over > .05, np.minimum(R, over - .012), R)
    k = np.where(ys[:, None] > 1.30, np.maximum(k, R - .05), R)
    P = np.stack([c[0] + np.sin(T) * k, Y, c[2] + np.cos(T) * k], 2)
    a = (tu[:-1] + tu[1:]) / 2
    on = np.ones((len(ys) - 1, len(a)), bool)
    for i in range(len(ys) - 1):
        y = (ys[i] + ys[i + 1]) / 2
        on[i] &= abs(a) < np.interp(y, [1.10, 1.26, 1.33, 1.42], [104, 104, 66, 44])
        on[i] &= ~((a > 58) & (y < 1.17))                                            # it has lost that corner
        on[i] &= ~((a > 80) & (y < 1.21))
    w, h = ISLES['plate'][2:]
    s, v = (T + np.radians(104)) / np.radians(208), 1 - (Y - ys[0]) / (ys[-1] - ys[0])
    t = sheet(Thing(), P, isle('plate', s, v), on, .007)
    lo, hi = wp.ROWS['leather']
    for y, th in ((1.300, .030), (1.130, .034)):                                       # two straps behind
        tb = np.linspace(78 if y > 1.2 else 60, 282 if y > 1.2 else 284, 13)
        r = round_about(b.V[(b.seg == SI['torso']) & ~red], c, [y - c[1]], tb, .03)[0]
        r = gaussian_filter1d(np.where(r < .05, np.median(r), r), 1.2, mode='nearest') + .010
        q = np.stack([c[0] + np.sin(np.radians(tb)) * r, np.full(13, y), c[2] + np.cos(np.radians(tb)) * r], 1)
        V = np.concatenate([q - [0, th / 2, 0], q + [0, th / 2, 0]])
        f = np.array([z for i in range(12) for z in ((i, i + 1, 13 + i), (i + 1, 14 + i, 13 + i))])
        out = np.cross(V[f[:, 1]] - V[f[:, 0]], V[f[:, 2]] - V[f[:, 0]])
        ok = (out * (V[f].mean(1) - [c[0], y, c[2]])).sum(1) > 0
        f = np.where(ok[:, None], f, f[:, ::-1])
        t.add(V, np.stack([np.r_[tb, tb] / 360 * .6, np.r_[np.full(13, lo), np.full(13, hi)]], 1), f)
    yy, xx = np.mgrid[0:h, 0:w]
    qa, qy = (xx - 2) / (w - 4) * 208 - 104, ys[-1] - (yy - 2) / (h - 4) * (ys[-1] - ys[0])
    fx = np.radians(qa) * .17
    arm = np.interp(qy, [1.10, 1.26, 1.33, 1.42], [104, 104, 66, 44])
    edge = np.minimum.reduce([abs(np.radians(arm - abs(qa))) * .17, abs(qy - ys[0]), abs(qy - ys[-1]) + .004])
    c_ = metal(w, h, edge, 51, rust=.68)
    c_ = c_ * (1 + .45 * np.exp(-(fx / .007) ** 2) * (qy < 1.36))[..., None]
    for y in (1.142, 1.176):                                                         # the lames of the waist
        c_ = c_ * (1 - .62 * np.exp(-((qy - y) / .0030) ** 2))[..., None] + (.05 * np.exp(-((qy - y + .006) / .003) ** 2))[..., None]
    hx, hy = (fx + .062) * np.cos(.5) + (qy - 1.268) * np.sin(.5), -(fx + .062) * np.sin(.5) + (qy - 1.268) * np.cos(.5)
    hole = np.hypot(hx / .030, hy / .0085)                                             # what went in there was wide and flat
    c_ = np.where((hole < 1)[..., None], .004, c_ * (1 - .55 * np.exp(-((hole - 1.25) / .30) ** 2))[..., None] + (.10 * np.exp(-((hole - 1.75) / .22) ** 2))[..., None])
    for x, y in ((-92, 1.155), (-92, 1.24), (88, 1.24), (-60, 1.345), (60, 1.345), (-30, 1.155), (0, 1.155), (30, 1.155)):
        rivet(c_, (x + 104) / 208 * (w - 4) + 2, (ys[-1] - y) / (ys[-1] - ys[0]) * (h - 4) + 2, 2.0)
    return t, c_, 'Spine01', 'torso', 4.0


def tube_of(b, segs, a, z, rows, turns, gap, soft=(1.0, 1.0), high=.022, cut=.075):
    """a shell round a limb that goes from a to z. rows: along it, 0 to 1; turns: degrees from its front"""
    up = norm(z - a)
    L = np.linalg.norm(z - a)
    front = norm(lin(0, 0, 1) - up * up[2])
    V = b.V[np.isin(b.seg, [SI[s] for s in segs])]
    P = V - a
    h = P @ up
    V = V[(np.linalg.norm(P - h[:, None] * up, axis=1) < cut)]
    R = round_about(V, a, np.asarray(rows) * L, turns, high, up, front)
    good = R > .012
    for i in range(len(rows)):
        R[i] = np.interp(turns, np.asarray(turns)[good[i]], R[i][good[i]]) if good[i].any() else np.median(R[good]) if good.any() else .04
    R = gaussian_filter(np.pad(R, 3, mode='edge'), soft)[3:-3, 3:-3] + gap
    side = np.cross(up, front)
    T, H = np.meshgrid(np.radians(turns), np.asarray(rows) * L)
    dirs = np.sin(T)[..., None] * side + np.cos(T)[..., None] * front
    return a + H[..., None] * up + dirs * R[..., None], dirs, R, T, H, up


def greave(b):
    """what covered the front of his right leg, from the knee to the ankle"""
    a, z = b.joint('RightLeg'), b.joint('RightFoot')
    rows, turns = np.array([-.10, -.02, .07, .16, .32, .52, .72, .88]), np.linspace(-112, 112, 13)
    P, D, R, T, H, up = tube_of(b, ['shinR', 'thighR'], a, z, rows, turns, .012)
    knee = np.exp(-((rows - .02) / .07) ** 2)[:, None] * np.exp(-(turns / 62) ** 2)[None]
    P = P + D * (.022 * knee)[..., None]
    P[0] += D[0] * .006
    on = np.ones((7, 12), bool)
    m = (turns[:-1] + turns[1:]) / 2
    for i in range(7):
        r = (rows[i] + rows[i + 1]) / 2
        on[i] &= abs(m) < np.interp(r, [-.1, .06, .12, .5, .9], [70, 88, 112, 112, 92])
    on[6, :3] = False
    w, h = ISLES['greave'][2:]
    s, v = (T + np.radians(112)) / np.radians(224), (np.broadcast_to(rows[:, None], T.shape) + .10) / .98
    t = sheet(Thing(), P, isle('greave', s, v), on, .006)
    yy, xx = np.mgrid[0:h, 0:w]
    qa, qr = (xx - 2) / (w - 4) * 224 - 112, (yy - 2) / (h - 4) * .98 - .10
    side = np.interp(qr, [-.1, .06, .12, .5, .9], [70, 88, 112, 112, 92])
    edge = np.minimum.reduce([abs(np.radians(side - abs(qa))) * .055, abs(qr + .10) * .36, abs(qr - .88) * .36])
    c = metal(w, h, edge, 61, rust=.8)
    c = c * (1 + .5 * np.exp(-(np.radians(qa) * .055 / .005) ** 2) * (qr > .1))[..., None] * (1 - .65 * np.exp(-((qr - .10) / .012) ** 2))[..., None]
    for x, r in ((-74, .02), (74, .02), (-98, .30), (98, .30), (-98, .62), (98, .62)):
        rivet(c, (x + 112) / 224 * (w - 4) + 2, (r + .10) / .98 * (h - 4) + 2, 1.9)
    return t, c, 'RightLeg', 'shinR', 1.5


def bracer(b):
    """round the forearm of the sword"""
    a, z = b.joint('RightForeArm'), b.joint('RightHand')
    rows, turns = np.array([.16, .22, .40, .60, .78, .86]), np.linspace(-180, 180, 13)
    P, D, R, T, H, up = tube_of(b, ['foreR'], a, z, rows, turns, .012, cut=.06)
    P[:, -1] = P[:, 0] = (P[:, 0] + P[:, -1]) / 2
    P[0] += D[0] * .016
    P[1] += D[1] * .006
    P[-1] += D[-1] * .005
    w, h = ISLES['bracer'][2:]
    s, v = (T + np.pi) / (2 * np.pi), (np.broadcast_to(rows[:, None], T.shape) - .16) / .70
    t = sheet(Thing(), P, isle('bracer', s, v), np.ones((5, 12), bool), .005, close=True)
    yy, xx = np.mgrid[0:h, 0:w]
    qr = (yy - 2) / (h - 4) * .70 + .16
    c = metal(w, h, np.minimum(abs(qr - .16), abs(qr - .86)) * .25, 71, rust=.75)
    for r in (.36, .62):
        c = c * (1 - .55 * np.exp(-((qr - r) / .012) ** 2))[..., None]
    for x in (.12, .40, .62, .88):
        rivet(c, x * (w - 4) + 2, (.80 - .16) / .70 * (h - 4) + 2, 1.8)
    return t, c, 'RightForeArm', 'foreR', 1.0


def wrap(b):
    """clean cloth, done again every day, from the elbow to where the hand was. The iron comes out of the end of it"""
    a, z = b.joint('RightForeArm'), b.joint('RightHand')
    n = 21
    rows, turns = np.linspace(-.03, 1.16, n), np.linspace(-180, 180, 13)
    P, D, R, T, H, up = tube_of(b, ['foreR', 'armR'], a, z, np.clip(rows, .0, .86), turns, 0, (1.2, 1.2), .024, .075)
    L = np.linalg.norm(z - a)
    R = np.where(rows[:, None] > .86, R[np.searchsorted(rows, .86) - 1][None], R)
    r = np.maximum(R + .0065, .041) * np.interp(rows, [-.03, .1, .9, 1.02, 1.10, 1.16], [1.0, 1, 1.0, .98, .78, .34])[:, None]
    r[0] += .003
    lay = ((T / (2 * np.pi) + .5) + np.arange(n)[:, None] * .5) % 1.0
    r = r + .0042 * lay * (rows[:, None] < 1.05)
    r[:, -1] = r[:, 0] = (r[:, 0] + r[:, -1]) / 2
    P = a + (rows[:, None, None] * L) * up + D * r[..., None]
    lo, hi = wp.ROWS['cloth']
    t = Thing()
    UV = np.stack([(T + np.pi) / (2 * np.pi) / 14 + rows[:, None] * .52, np.broadcast_to(lo + (hi - lo) * (.08 + .84 * (T + np.pi) / (2 * np.pi)), T.shape)], 2)
    idx = np.arange(n * 13).reshape(n, 13)
    F = []
    V = P.reshape(-1, 3)
    for i in range(n - 1):
        for j in range(12):
            for f in ((idx[i, j], idx[i, j + 1], idx[i + 1, j]), (idx[i, j + 1], idx[i + 1, j + 1], idx[i + 1, j])):
                o = np.cross(V[f[1]] - V[f[0]], V[f[2]] - V[f[0]]) @ D[i, j]
                F.append(f if o > 0 else (f[0], f[2], f[1]))
    t.add(V, UV.reshape(-1, 2), F)
    front = norm(lin(0, 0, 1) - up * up[2])
    side = np.cross(up, front)
    for k, (s1, l) in enumerate(((.9, .095), (-.5, .070))):                            # the knot, near the elbow
        p0 = a + up * L * .16 + front * (r[4].max() + .004) - side * .012
        d = norm(front * .55 - up * .45 + side * s1)
        q = np.array([p0, p0 + d * l * .5 + front * .012, p0 + d * l + lin(0, -.020, 0)])
        wd = np.cross(norm(q[2] - q[0]), front)
        V = np.concatenate([q - wd * .014, q + wd * .014])
        f = [(0, 1, 3), (1, 4, 3), (1, 2, 4), (2, 5, 4)]
        uv = np.stack([np.tile([0, .02, .04], 2) + .3 * k, np.r_[np.full(3, lo + .01), np.full(3, hi - .01)]], 1)
        t.add(V, uv, f)
    return t, None, 'RightForeArm', 'foreR', .5


def dagger():
    """somebody had it made to be looked at"""
    t = Thing()
    t.tube(line((0, -.055), (0, .0), (0, .052), n=5), [.0125, .0150, .0158, .0150, .0125], 'leather', 8)
    t.tube(line((0, -.092), (0, -.082), (0, -.070), (0, -.056), n=5), [.006, .0205, .0225, .0150, .0110], 'gold', 9)
    t.tube(np.array([[-.074, .083, 0], [-.060, .064, 0], [-.030, .058, 0], [0, .060, 0], [.030, .058, 0], [.060, .064, 0], [.074, .083, 0]]), [.0100, .0072, .0066, .0105, .0066, .0072, .0100], 'gold', 6, flat=.9)
    y = np.linspace(.064, .385, 10)
    half = np.interp(y, [.064, .10, .24, .34, .385], [.0165, .0185, .0160, .0110, .0015])
    for x in (-1, 1):
        t.strip(np.column_stack([0 * y, y, 0 * y]), np.column_stack([x * half, y, 0 * y]), np.linspace(.0085, .0045, 10), bevel=.72, two=True, row='gold' if False else 'iron')
    t.tube(line((0, .062), (0, .070), (0, .098)), [.0190, .0165, .0040], 'gold', 8, flat=.55)
    return t, dict(length=.48, blade=[.08, .365], radius=.018, second=None, edge='both')


def chain(b):
    """a collar of gold plates on his shoulders, and what hangs from it"""
    c = b.joint('neck') + lin(0, -.075, .0)
    t = Thing()
    n = 19
    lo, hi = wp.ROWS['gold']
    u = np.linspace(0, 360, n, endpoint=False)                                        # 0 is in front
    k = np.cos(np.radians(u))
    tilt = np.radians(np.interp(k, [-1, -.3, .1, .6, 1], [34, 44, 42, 4, -30]))
    d = np.stack([np.sin(np.radians(u)) * np.cos(tilt), np.sin(tilt), k * np.cos(tilt)], 1)
    r = reach(b.V, c, d, 9)
    r = gaussian_filter1d(r, .8, mode='wrap') + .010
    p = c + d * r[:, None]
    for i in range(n):
        along, out = norm(p[(i + 1) % n] - p[i - 1]), d[i]
        w = norm(np.cross(along, out))
        l, g = np.linalg.norm(p[(i + 1) % n] - p[i]) * .53, .020 if i % 2 else .0135
        V = np.array([p[i] - along * l, p[i] - along * l * .35 + w * g, p[i] + along * l * .35 + w * g, p[i] + along * l, p[i] + along * l * .35 - w * g, p[i] - along * l * .35 - w * g, p[i] + out * .010])
        f = [(q, (q + 1) % 6, 6) for q in range(6)]
        if np.cross(V[1] - V[0], V[6] - V[0]) @ out < 0:
            f = [x[::-1] for x in f]
        t.add(V, np.stack([.012 * np.arange(7) + .05 * i, lo + (hi - lo) * np.array([.2, .4, .8, .9, .7, .3, .95])], 1), f)
    q = p[0] + lin(0, -.052, .006)                                                    # the thing itself: a disc with something set in it
    a = np.linspace(0, 2 * np.pi, 11)[:-1]
    V = np.concatenate([q + np.column_stack([np.sin(a) * .036, np.cos(a) * .042, 0 * a]), [q + lin(0, 0, .014)]])
    f = [(i, (i + 1) % 10, 10) for i in range(10)]
    if np.cross(V[1] - V[0], V[10] - V[0])[2] < 0:
        f = [x[::-1] for x in f]
    t.add(V, np.stack([.5 + np.r_[np.sin(a), 0] * .03, lo + (hi - lo) * np.r_[np.full(10, .3), .9]], 1), f)
    return t, None, 'Spine', 'torso', .4


def hoop(b):
    """a circle of gold round his head, over the hair"""
    y0 = b.joint('Head')[1]
    head = b.V[(b.seg == SI['head']) & (b.V[:, 1] > y0 + .10)]
    c = lin(np.median(head[:, 0]), y0 + .200, np.median(head[:, 2]))
    tu = np.linspace(-180, 180, 21)
    up = norm(lin(0, 1, .26))
    front = norm(lin(0, 0, 1) - up * up[2])
    R = round_about(head, c, [0.], tu, .022, up, front)[0]
    R = gaussian_filter1d(np.where(R < .05, np.median(R), R)[:-1], 1.0, mode='wrap') + .003
    R = np.r_[R, R[0]]
    side = np.cross(up, front)
    T = np.radians(tu)
    D = np.sin(T)[:, None] * side + np.cos(T)[:, None] * front
    q = c + D * R[:, None]
    t = Thing()
    lo, hi = wp.ROWS['gold']
    m = len(tu)
    tall = .014 + .020 * np.exp(-(tu / 17) ** 2)
    V = np.concatenate([q - up * .0105, q + up * tall[:, None] + D * .003])
    f = np.array([x for i in range(m - 1) for x in ((i, i + 1, m + i), (i + 1, m + 1 + i, m + i))])
    o = (np.cross(V[f[:, 1]] - V[f[:, 0]], V[f[:, 2]] - V[f[:, 0]]) * (V[f].mean(1) - c)).sum(1) > 0
    t.add(V, np.stack([np.r_[tu, tu] / 360, np.r_[np.full(m, lo + .012), np.full(m, hi - .012)]], 1), np.where(o[:, None], f, f[:, ::-1]))
    return t, None, 'Head', 'head', .2


def hat(b):
    """the hat of somebody who digs: a round crown that has been sat on, hardly any brim in front, more of it over the ears, and behind a wide flap that keeps the earth out of his neck. A string round it"""
    y0 = b.joint('Head')[1]
    head = b.V[(b.seg == SI['head']) & (b.V[:, 1] > y0 + .02)]
    up = norm(lin(0, 1, -.16))                                                       # pushed back a little: his eyes are under it
    front = norm(lin(0, 0, 1) - up * up[2])
    side = np.cross(up, front)
    c = lin(np.median(head[:, 0]), y0 + .184, np.median(head[:, 2]))
    tu = np.linspace(-180, 180, 25)
    T, back = np.radians(tu), abs(tu) / 180
    D = np.sin(T)[:, None] * side + np.cos(T)[:, None] * front
    R = round_about(head, c, [0.], tu, .026, up, front)[0]
    R = gaussian_filter1d(np.where(R < .06, np.median(R), R)[:-1], 1.0, mode='wrap') + .010
    R = np.r_[R, R[0]]
    tall = max(.104, ((head - c) @ up).max() + .016)
    soft = lambda x, a, z: np.clip((x - a) / (z - a), 0, 1) ** 2 * (3 - 2 * np.clip((x - a) / (z - a), 0, 1))
    rows = []
    for f in np.radians([87, 66, 46, 26, 8]):                                         # the crown, from its top
        q = c + D * (R * (1.05 * np.cos(f) ** .72 + .02))[:, None] + up * tall * np.sin(f)
        x, z = (q - c) @ side, (q - c) @ front
        q = q - up * (.030 * np.sin(f) ** 3 * np.exp(-((x + .012) / .034) ** 2) * np.exp(-((z - .01) / .085) ** 2))[:, None] + side * .013 * np.sin(f) ** 2
        rows.append(q)
    rows.insert(0, np.broadcast_to(rows[0][:-1].mean(0), rows[0].shape))
    band = c + D * R[:, None]
    wide = .026 + .060 * soft(back, .12, .50) + .072 * soft(back, .56, .92) + .005 * np.sin(T * 5 + 1.1) * (abs(tu) < 179)
    falls = -.60 + 1.10 * soft(back, .10, .50) + .95 * soft(back, .55, .95) + .10 * np.sin(T * 3 + .6) * (abs(tu) < 179)        # how much lower for each metre away from him
    for k in (.0, .34, .68, 1.0):
        rows.append(band + D * (wide * k)[:, None] - up * (falls * wide * k * (.55 + .45 * k))[:, None])
    P = np.stack(rows)
    P[:, -1] = P[:, 0]
    m = len(rows)
    lo, hi = wp.ROWS['leather']
    v = lo + .003 + (hi - lo - .006) * np.arange(m) / (m - 1)
    t = sheet(Thing(), P, np.stack(np.broadcast_arrays((tu / 360 + .5)[None], v[:, None]), 2), np.ones((m - 1, 24), bool), .005, back='leather', close=True, hem='leather')
    q = band + up * .012 + D * .0045 + side * .002
    fat = np.full(len(tu), .0042)
    fat[[3, 9, 10, 17]] = .0085                                                       # a string with knots in it
    t.tube(q, fat, 'cloth', 5, caps=(False, False))
    return t


def sole(b, side):
    """the sole of a shoe, sewn into a palm: the heel under his wrist, the toe further than his fingers. What it was sewn with goes over the back of the hand, and through it"""
    s = 1 if side == 'Left' else -1
    h, R = b.joint(side + 'Hand'), b.rot[JI[side + 'Hand']]
    at = lambda x, y, z: h + R @ lin(s * x, y, z)                                      # towards the palm, along the fingers, across
    Y = np.linspace(0, 1, 13)
    y = -.066 + .312 * Y
    w = np.interp(Y, [0, .05, .14, .24, .40, .56, .70, .82, .92, .97, 1], [.024, .066, .086, .086, .074, .094, .114, .112, .084, .054, .02])
    m = .006 + np.interp(Y, [0, .4, .75, 1], [0, .004, .010, .004])
    u = np.linspace(-.5, .5, 5)
    bend = .034 - .010 * np.clip((Y - .86) / .14, 0, 1) ** 2                           # worn, and a little turned up at the toe
    P = np.stack([np.stack([at(bend[i] - .004 * (abs(k) > .45), y[i], m[i] + k * w[i]) for k in u]) for i in range(len(Y))])
    lo, hi = wp.ROWS['leather']
    UV = np.stack([np.broadcast_to(.31 * Y[:, None] + .1 * s, P.shape[:2]), np.broadcast_to(lo + .004 + (hi - lo - .008) * (u + .5)[None], P.shape[:2])], 2)
    t = sheet(Thing(), P, UV, np.ones((len(Y) - 1, len(u) - 1), bool), .009, back='leather', hem='leather')
    for k, (v, top, wide) in enumerate(((.022, -.036, .046), (.064, -.039, .052), (.104, -.036, .054), (.142, -.028, .056))):
        lean = .008 * (-1) ** k
        q = np.array([at(.036, v - lean, m[5] - wide), at(.004, v - lean * .6, m[5] - wide * .93), at(top, v - lean * .2, m[5] - wide * .42), at(top - .002, v + lean * .2, m[5] + wide * .40), at(.002, v + lean * .6, m[5] + wide * .95), at(.036, v + lean, m[5] + wide * 1.04)])
        t.tube(q, np.full(6, .0034), 'cloth', 4, caps=(False, False))
    return t


# ---- the dead knight of the nave ----

def great_helm(b):
    """a closed helmet that somebody has opened on his left side: a slit for the right eye, and nothing any more in front of the other one. Two parts: the plate that still covers his right cheek gives way before the rest"""
    head = b.V[(b.seg == SI['head']) & (b.V[:, 1] > b.joint('Head')[1] + .02)]
    lo, hi = np.percentile(head, 2, axis=0), np.percentile(head, 98, axis=0)
    c = lin((lo[0] + hi[0]) / 2, b.joint('Head')[1] + .125, (lo[2] + hi[2]) / 2 - .004)
    th = np.radians(np.linspace(-180, 180, 41))
    ph = np.radians(np.array([-66, -56, -46, -36, -26, -17, -9, -1, 6, 13, 20, 28, 37, 47, 58, 70, 81, 90.]))
    TH, PH = np.meshgrid(th, ph)
    D = np.stack([np.cos(PH) * np.sin(TH), np.sin(PH), np.cos(PH) * np.cos(TH)], 2)
    R = np.maximum(reach(head, c, D.reshape(-1, 3), 24).reshape(TH.shape), .088)
    R[:, -1] = R[:, 0] = (R[:, -1] + R[:, 0]) / 2
    R = gaussian_filter(np.concatenate([R[:, :-1]] * 3, 1), (1.1, 1.8))[:, 40:81]
    P = c + D * (R + .025)[..., None]
    k = np.clip((P[..., 1] - c[1]) / .13, 0, 1.4)
    P[..., 1] += .024 * k ** 3
    front = np.exp(-(np.degrees(TH) / 20) ** 2) * np.clip((40 - np.degrees(PH)) / 30, 0, 1)
    P[..., 2] += .017 * front                                                        # the ridge down the middle of the face
    drop = np.clip(-(P[..., 1] - c[1]) / .1, 0, 1)
    P[..., [0, 2]] += norm(P[..., [0, 2]] - c[[0, 2]]) * .012 * drop[..., None]
    q = c + lin(np.sin(np.radians(58)) * .9, .42, np.cos(np.radians(58)) * .9) * .12  # where the blow came
    P -= D * (.016 * np.exp(-((P - q) ** 2).sum(2) / .05 ** 2))[..., None]
    a, f = np.degrees((th[:-1] + th[1:]) / 2)[None, :], np.degrees((ph[:-1] + ph[1:]) / 2)[:, None]
    A, B = np.degrees(TH), np.degrees(PH)
    f0 = np.interp(A, [-20, -12, -6, 1, 5, 14, 24, 33, 45, 54, 60, 70, 82], [-44, -22, 14, 18, 50, 42, 64, 60, 38, 44, 22, 14, -30])   # the edge of what is missing goes up and down, and as far as the brow: he is looked at from above
    torn = np.maximum(B - f0, 3 * np.maximum(-19 - A, A - 80))
    slit = (a > -46) & (a < -9) & (f > 9) & (f < 21)
    under = (abs(a) < 26) & (f < -58)
    on = ~(slit | under)
    cheek = (a > -64) & (a < 0) & (f < np.interp(a, [-64, -40, -18, 0], [4, 20, 30, 24]))
    s, v = (TH + np.pi) / (2 * np.pi), 1 - (PH - ph[0]) / (ph[-1] - ph[0])
    # its page is that of the pointed helmet: the holes of that one are not marked on it
    uv = isle('helm', s, v)
    whole, part = (sheet(Thing(), P, uv, on & m, .008, close=True, cut=torn) for m in (~cheek, cheek))
    return dict(knight_helm=(whole, 2.4), knight_cheek=(part, .7)), 'Head', 'head'


def skull(b):
    """what is under that helmet: the skull of a man (tools/skull.py), put where his head is"""
    z = np.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'skull.npz'))
    V, F, l = z['V'] / 20000., z['F'].astype(int), z['l'] / 255.
    head = b.V[(b.seg == SI['head']) & (b.V[:, 1] > b.joint('Head')[1] - .02)]
    lo, hi = head.min(0), head.max(0)
    V = V * [.178, .166, .160]
    a, k = np.sin(np.radians(16)), np.cos(np.radians(16))                              # his face is a little lifted: he is always looked at from above
    V = np.stack([V[:, 0], V[:, 1] * k + V[:, 2] * a, V[:, 2] * k - V[:, 1] * a], 1)
    V += [(lo[0] + hi[0]) / 2, hi[1] + .008 - V[:, 1].max(), hi[2] + .012 - V[:, 2].max()]
    t = Thing()
    t.add(V, np.stack([(2 + 70 * l) / S, np.full(len(l), BONE)], 1), F)
    return t


def pauldron(b):
    """what covers his right shoulder: three plates one over the other, opening towards the arm"""
    j = b.joint('RightArm')
    t = Thing()
    for i, (x, r, lo, hi, tilt) in enumerate(((-.022, .118, -96, 100, 0), (-.066, .112, -88, 92, .02), (-.108, .100, -80, 84, .04))):
        a, u = np.radians(np.linspace(lo, hi, 15)), np.linspace(0, 1, 5)
        U, A = np.meshgrid(u, a, indexing='ij')
        rr = r * (1 - .30 * (1 - U) ** 2 * (i == 0)) + .010 * U
        P = np.stack([j[0] + x + .052 - .092 * U - .030 * np.cos(A) * U, j[1] - .018 + np.cos(A) * rr * 1.02 - tilt - .035 * U, j[2] + np.sin(A) * rr * 1.10], 2)
        sheet(t, P, isle('helm', (A - A.min()) / np.ptp(A) * .42 + .04 + .12 * i, .12 + .36 * U), np.ones((4, 14), bool), .006)
    return t, None, 'RightArm', 'armR', 2.2


def balls(P, n):
    """what the physics knows of it: a few balls inside"""
    from scipy.cluster.vq import kmeans2
    lo, hi = P.min(0), P.max(0)
    c, _ = kmeans2(P, n, minit='++', seed=1)
    r = max(.018, min(.07, float(np.sort(hi - lo)[0]) / 2))
    return [[round(float(v), 3) for v in p] + [round(r, 3)] for p in c]


def rods(P, r=.062, step=.105):
    """a sheet of iron as a blade meets it: a fence of rods, close enough for no point to pass between two of them"""
    lo, hi = P[:, 0].min() + r * .8, P[:, 0].max() - r * .8
    out = []
    for x in np.linspace(lo, hi, max(1, int(np.ceil((hi - lo) / step)) + 1)):
        q = P[np.abs(P[:, 0] - x) < .05]
        out.append([round(float(v), 3) for v in (x, q[:, 1].min() + r * .7, q[:, 1].max() - r * .7, np.median(q[:, 2]), r)])
    return out


def build():
    old, raw, rich, hair = Rest('ancien'), Rest('frais'), Rest('hero').dressed('coat/coat', 'mantle/mantle'), Rest('hero').dressed('body/head', 'hair_mane/hair_mane')
    made, isles, nums = {}, {}, {}
    two, isles['shield'] = shield()
    for k, t in two.items():
        made[k] = t.done()
        nums[k] = dict(kg=4.2 if k == 'shield' else 2.6, stops=rods(made[k][0]))
    for k, (f, b) in dict(helm=(helm, old), plate=(cuirass, old), greave=(greave, old), bracer=(bracer, old), wrap=(wrap, raw), chain=(chain, rich), hoop=(hoop, hair)).items():
        t, c, on, seg, kg = f(b)
        P, N, U, F = t.done(40 if k != 'wrap' else 60)
        mid = (P.min(0) + P.max(0)) / 2
        made[k] = (P - mid, N, U, F)
        if c is not None:
            isles[k] = c
        nums[k] = dict(on=on, seg=SI[seg], at=[round(float(v), 4) for v in mid - b.joint(on)], kg=kg)
    head, dressed = Rest('hero').dressed('body/head'), Rest('hero').dressed('coat/coat')
    parts, on, seg = great_helm(head)
    t, _, arm, side, kg = pauldron(dressed)
    parts['knight_skull'] = (skull(head), .8)
    parts['hat'] = (hat(head), .4)
    for k, (t, kg, on, seg, b) in {**{k: (t, kg, on, seg, head) for k, (t, kg) in parts.items()}, 'pauldron': (t, kg, arm, side, dressed), 'sole_l': (sole(raw, 'Left'), .25, 'LeftHand', 'foreL', raw), 'sole_r': (sole(raw, 'Right'), .25, 'RightHand', 'foreR', raw)}.items():
        P, N, U, F = t.done(40)
        mid = (P.min(0) + P.max(0)) / 2
        made[k] = (P - mid, N, U, F)
        nums[k] = dict(on=on, seg=SI[seg], at=[round(float(v), 4) for v in mid - b.joint(on)], kg=kg)
    dressed.C = np.zeros((len(dressed.V), 3))                                          # nobody has a scarf under that one
    t, _, on, seg, kg = cuirass(dressed)
    P, N, U, F = t.done(40)
    mid = (P.min(0) + P.max(0)) / 2
    made['knight_plate'] = (P - mid, N, U, F)
    nums['knight_plate'] = dict(on=on, seg=SI[seg], at=[round(float(v), 4) for v in mid - dressed.joint(on)], kg=6.0)
    nums['knight_skull']['bare'] = True                                                # bone, whatever the colour of the iron over it
    for k in ('hat', 'sole_l', 'sole_r'):
        nums[k]['soft'] = True                                                         # it falls without a sound
    for k in nums:
        nums[k]['balls'] = balls(made[k][0], 5 if k in ('shield', 'plate') else 3)
    t, d = dagger()
    made['doree'] = t.done()
    return made, isles, nums, dict(doree=d)


def main():
    out = sys.argv[1]
    made, isles, nums, arms = build()
    for n, (x, y, w, h) in ISLES.items():
        isles.setdefault(n, np.full((h, w, 3), .02))
    im = page(isles)
    s = np.where(im <= .0031308, im * 12.92, 1.055 * im ** (1 / 2.4) - .055)
    b = io.BytesIO()
    Image.fromarray((s * 255 + .5).astype(np.uint8)).save(b, 'WEBP', quality=88)
    w = Writer('the-veil gear')
    j = w.j
    j['extensionsUsed'] = j['extensionsRequired'] = ['EXT_texture_webp']
    for k, (P, N, U, F) in made.items():
        a = dict(POSITION=w.acc(P.astype(np.float32), 'VEC3', 34962, minmax=True), NORMAL=w.acc(np.round(N * 127).astype(np.int8), 'VEC3', 34962, normalized=True), TEXCOORD_0=w.acc(U.astype(np.float32), 'VEC2', 34962))
        j['meshes'].append(dict(name=k, primitives=[dict(attributes=a, indices=w.acc(F.astype(np.uint16).ravel(), 'SCALAR', 34963), material=0)]))
        j['nodes'].append(dict(name=k, mesh=len(j['meshes']) - 1))
        print('%-12s %4d faces %4d vertices  %s' % (k, len(F), len(P), np.round(P.max(0) - P.min(0), 3)))
    j['scenes'] = [dict(nodes=list(range(len(made))))]
    i = w.image(b.getvalue(), 'image/webp', 'gear')
    j['samplers'] = [dict(magFilter=9729, minFilter=9987, wrapS=10497, wrapT=33071)]
    j['textures'] = [dict(sampler=0, extensions=dict(EXT_texture_webp=dict(source=i)))]
    j['materials'] = [dict(name='gear', pbrMetallicRoughness=dict(baseColorTexture=dict(index=0), metallicFactor=.3, roughnessFactor=.6))]
    w.write(os.path.join(out, 'gear.glb'))
    path = os.path.join(ASSETS, '..', '..', 'src', 'data', 'gear.json')
    with open(path) as f:                                                            # what is written there by hand stays: a mesh worn in another way
        nums = {**nums, **{k: v for k, v in json.load(f)['pieces'].items() if 'mesh' in v or 'from' in v}}
    with open(path, 'w') as f:
        f.write('{\n  "arms": %s,\n  "pieces": {\n%s\n  }\n}\n' % (json.dumps(arms), ',\n'.join('    "%s": %s' % (k, json.dumps(v)) for k, v in nums.items())))
    print('gear.glb %.0f KB' % (os.path.getsize(os.path.join(out, 'gear.glb')) / 1024))
    if len(sys.argv) > 3:                                                            # a picture of them on whoever wears them, by the viewer that is in that folder
        look(sys.argv[2], sys.argv[3], s, made, nums)


def look(path, viewer, s, made, nums):
    sys.path.insert(0, viewer)
    import dress
    flat, orm = np.zeros((4, 4, 3)) + [.5, .5, 1.0], np.zeros((4, 4, 3)) + [1, .6, 0]
    part = lambda k, off=(0, 0, 0): (made[k][0] + off, made[k][3], made[k][1], made[k][2] % [1.0, 9.0], [s, flat, orm])
    def skin(path, mesh=None):
        g = Glb(os.path.join(ASSETS, path + '.glb'))
        im = [np.asarray(Image.open(io.BytesIO(bytes(g.image(k)))).convert('RGB')).astype(float) / 255 for k in range(3)]
        p = next(k for k in g.j['meshes'] if mesh in (None, k.get('name')))['primitives'][0]
        at = p['attributes']
        return g.acc(at['POSITION']).astype(float), g.acc(p['indices']).reshape(-1, 3).astype(int), norm(g.acc(at['NORMAL']).astype(float)), g.acc(at['TEXCOORD_0']).astype(float), im
    on = lambda name, skins, *ks: skins + [part(k, np.array(nums[k]['at']) + Rest(name).joint(nums[k]['on'])) for k in ks]
    rich = [skin('wear/coat', 'coat'), skin('wear/mantle', 'mantle'), skin('wear/body', 'head'), skin('wear/hair_mane', 'hair_mane')]
    guard, arm, rich, sh = on('ancien', [skin('chars/ancien')], 'helm', 'plate', 'greave', 'bracer'), on('frais', [skin('chars/frais')], 'wrap'), on('hero', rich, 'chain', 'hoop'), [part('shield'), part('shield_half')]
    row = lambda parts, views, at, high: np.concatenate([dress.shot(parts, y, p, at, high, (300, 420)) for y, p in views], 1)
    rows = [row(guard, ((0, 6), (0, 42), (55, 20), (180, 12)), (0, 1.25, 0), 1.3), row(guard, ((0, 6), (0, 42), (70, 10), (-120, 20)), (0, 1.66, .02), .45), row(arm, ((0, 10), (0, 42), (-70, 10), (180, 10)), (-.33, 1.05, 0), .7),
            row(rich, ((0, 10), (0, 42), (70, 20), (180, 30)), (0, 1.52, 0), .85), row(sh, ((0, 0), (0, 42), (60, 10), (180, 10)), (0, -.06, 0), .95), row([part('doree')], ((0, 0), (40, 20), (90, 0), (0, 42)), (0, .15, 0), .6)]
    Image.fromarray((np.concatenate(rows, 0) * 255).astype(np.uint8)).save(path, quality=90)


if __name__ == '__main__':
    main()
