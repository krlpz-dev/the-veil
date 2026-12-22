"""Builds public/assets/weapons/{weapons.glb, weapons.json} from one flat drawing of five weapons.

python3 tools/chars_weapons.py DRAWING.png public/assets/weapons
Every part is modelled from its silhouette (thin plates, tubes, bars) and textured by projecting the drawing.
Local space: origin at the centre of the main grip, blade towards +Y, cutting edge in the X direction, metres."""
import io
import json
import os
import sys
import numpy as np
import cv2
import bpy  # noqa: F401  (mathutils comes with it)
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt
from PIL import Image
from scipy import ndimage as ndi

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from chars_glb import Writer, norm  # noqa: E402

ATLAS = 1024


# ---- the drawing ----

def silhouettes(im):
    h, w = im.shape[:2]
    b = cv2.GaussianBlur(im, (0, 0), 1.2)
    ff = np.zeros((h + 2, w + 2), np.uint8)
    for p in ((5, 5), (w - 6, 5), (5, h - 6), (w - 6, h - 6), (w // 2, 20)):
        cv2.floodFill(b.copy(), ff, p, 0, (3, 3, 3), (3, 3, 3), 4 | (255 << 8) | cv2.FLOODFILL_MASK_ONLY)
    m = (ff[1:-1, 1:-1] == 0).astype(np.uint8)
    n, l, st, _ = cv2.connectedComponentsWithStats(m, connectivity=8)
    m = np.isin(l, [i for i in range(1, n) if st[i, 4] > 8000]).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    return cv2.erode(m, np.ones((5, 5), np.uint8))


class Art:
    def __init__(self, path):
        self.im = cv2.imread(path)
        self.mask = silhouettes(self.im)

    def region(self, box, only=None):
        """Mask restricted to a box x0, y0, x1, y1 (and to the piece that holds the point `only`)."""
        x0, y0, x1, y1 = box
        m = np.zeros_like(self.mask)
        m[y0:y1, x0:x1] = self.mask[y0:y1, x0:x1]
        if only:
            _, l = cv2.connectedComponents(m)
            m = (l == l[only[1], only[0]]).astype(np.uint8)
        return m

    def outline(self, box, eps, only=None, corners=None):
        m = self.region(box, only)
        c = max(cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=cv2.contourArea)
        p = cv2.approxPolyDP(c, eps, True)[:, 0].astype(float)
        return p

    def row(self, y, x0, x1):
        c = np.nonzero(self.mask[int(np.clip(y, 0, self.mask.shape[0] - 1)), x0:x1])[0]
        return (x0 + c.min(), x0 + c.max() + 1.0) if len(c) else None

    def col(self, x, y0, y1):
        c = np.nonzero(self.mask[y0:y1, int(x)])[0]
        return (y0 + c.min(), y0 + c.max() + 1.0) if len(c) else None


# ---- solids. Each returns (vertices metres, faces, drawing pixels per vertex) ----

class Part:
    """Accumulates one weapon. X, Y: functions drawing px -> metres."""

    def __init__(self, X, Y):
        self.X, self.Y, self.tri = X, Y, []   # list of (3x3 positions, 3x2 pixels, sheet, smooth)

    def add(self, V, F, P, sheet, smooth=35):
        for f in F:
            self.tri.append((V[list(f)], P[list(f)], sheet, smooth))

    def plate(self, outline, t_out, inner, t_in, sheet, links=(), smooth=20, shrink=0):
        """Flat solid of varying half thickness (metres). Outline points of thickness 0 make a sharp edge."""
        o = np.asarray(outline, float)
        a = np.roll(o, -1, 0)
        if ((o[:, 0] * a[:, 1] - a[:, 0] * o[:, 1]).sum()) < 0:
            o, t_out = o[::-1], np.asarray(t_out)[::-1]
        n = len(o)
        inner = np.asarray(inner, float).reshape(-1, 2)
        pts = np.vstack([o, inner])
        t = np.concatenate([np.asarray(t_out, float), np.asarray(t_in, float)])
        edges = [(i, (i + 1) % n) for i in range(n)] + [(n + i, n + j) for i, j in links]
        r = delaunay_2d_cdt([Vector(p) for p in pts], edges, [list(range(n))], 1, 1e-5, True)
        src = np.array([s[0] if s else -1 for s in r[3]])
        vv = np.array([[p.x, p.y] for p in r[0]])
        tt = np.array([t[s] if s >= 0 else 0 for s in src])
        X, Y = self.X(vv[:, 0]), self.Y(vv[:, 1])
        k = len(vv)
        V = np.vstack([np.stack([X, Y, tt], 1), np.stack([X, Y, -tt], 1)])
        c = vv.mean(0)
        P = np.vstack([vv, vv])
        if shrink:
            P = P + norm(c - P) * shrink
        F = []
        for f in r[2]:
            f = list(f)
            for q in range(1, len(f) - 1):
                tri = [f[0], f[q], f[q + 1]]
                A = np.stack([X[tri], Y[tri]], 1)
                u, v = A[1] - A[0], A[2] - A[0]
                if u[0] * v[1] - u[1] * v[0] < 0:
                    tri = tri[::-1]
                F.append(tri)
                F.append([k + i for i in tri[::-1]])
        for i in range(n):       # side walls
            i0 = int(np.nonzero(src == i)[0][0]) if (src == i).any() else None
            i1 = int(np.nonzero(src == (i + 1) % n)[0][0]) if (src == (i + 1) % n).any() else None
            if i0 is None or i1 is None:
                continue
            quad = [i0, i1, k + i1, k + i0]
            F += [[quad[0], quad[1], quad[2]], [quad[0], quad[2], quad[3]]]
        F = [f for f in F if np.linalg.norm(np.cross(V[f[1]] - V[f[0]], V[f[2]] - V[f[0]])) > 1e-10]
        F = self._out(V, F)
        self.add(V, F, P, sheet, smooth)

    def tube(self, st, sheet, sides=8, smooth=60, caps=(True, True), vmap=None, inset=0.88):
        """st: list of (y px, x left px, x right px, depth ratio, width factor)."""
        ang = (np.arange(sides) + 0.5) * 2 * np.pi / sides
        V, P = [], []
        for s in st:
            y, l, r, ratio, wf = s[:5]
            Y = self.Y(np.array([y]))[0] if len(s) < 6 else s[5]
            cx, hw = (l + r) / 2, (r - l) / 2 * wf
            for a in ang:
                V.append([self.X(np.array([cx]))[0] + np.sin(a) * hw * self.sx, Y, np.cos(a) * hw * self.sx * ratio])
                P.append([cx + np.sin(a) * (r - l) / 2 * inset, y if vmap is None else vmap(s)])
        V, P = np.array(V), np.array(P)
        F, n = [], len(st)
        for i in range(n - 1):
            for k in range(sides):
                a, b = i * sides + k, i * sides + (k + 1) % sides
                F += [[a, b, b + sides], [a, b + sides, a + sides]]
        for end, on in ((0, caps[0]), (n - 1, caps[1])):
            if on:
                F += [[end * sides, end * sides + k, end * sides + k + 1] for k in range(1, sides - 1)]
        self.add(V, self._out(V, F), P, sheet, smooth)

    def bar(self, st, sheet, smooth=30):
        """Cross guard. st: list of (x px, y top px, y bottom px, half depth m)."""
        sec = [(1, .0), (.62, .85), (0, 1), (-.62, .85), (-1, 0), (-.62, -.85), (0, -1), (.62, -.85)]
        V, P = [], []
        for x, a, b, z in st:
            for u, w in sec:
                y = (a + b) / 2 + u * (a - b) / 2
                V.append([self.X(np.array([x]))[0], self.Y(np.array([y]))[0], z * w])
                P.append([x, (a + b) / 2 + u * (a - b) / 2 * 0.8])
        V, P = np.array(V), np.array(P)
        F, n, k = [], len(st), len(sec)
        for i in range(n - 1):
            for q in range(k):
                a, b = i * k + q, i * k + (q + 1) % k
                F += [[a, b, b + k], [a, b + k, a + k]]
        for end in (0, n - 1):
            F += [[end * k, end * k + q, end * k + q + 1] for q in range(1, k - 1)]
        self.add(V, self._out(V, F), P, sheet, smooth)

    @staticmethod
    def _out(V, F):
        """Turns the faces of a closed convex-ish solid outwards (signed volume per connected solid)."""
        F = np.array(F)
        # make the orientation consistent across shared edges, then fix the sign with the volume
        W, inv = np.unique(np.round(V * 1e6).astype(np.int64), axis=0, return_inverse=True)
        inv = inv.reshape(-1)
        E = {}
        for i, f in enumerate(F):
            for a, b in ((0, 1), (1, 2), (2, 0)):
                E.setdefault(frozenset((inv[f[a]], inv[f[b]])), []).append(i)
        seen = np.zeros(len(F), bool)
        for s in range(len(F)):
            if seen[s]:
                continue
            comp, stack = [], [s]
            seen[s] = True
            while stack:
                i = stack.pop()
                comp.append(i)
                g = inv[F[i]]
                di = {(g[0], g[1]), (g[1], g[2]), (g[2], g[0])}
                for a, b in list(di):
                    for j in E[frozenset((a, b))]:
                        if not seen[j]:
                            h = inv[F[j]]
                            if (a, b) in {(h[0], h[1]), (h[1], h[2]), (h[2], h[0])}:
                                F[j] = F[j][::-1]
                            seen[j] = True
                            stack.append(j)
            c = V[F[comp]]
            if (c[:, 0] * np.cross(c[:, 1], c[:, 2])).sum() < 0:
                F[comp] = F[comp][:, ::-1]
        return F.tolist()


def blade(p, art, box, sheet, h0, h1, eps=2.4, base=None, notches=None):
    """Diamond blade: sharp silhouette, straight ridge."""
    free = base or box[3]
    o = art.outline((box[0], box[1], box[2], free), eps)
    if base:
        low = o[:, 1] > free - 4
        o[low, 1] = box[3]
    y0, y1 = o[:, 1].min(), o[:, 1].max()
    if notches is not None:
        o = notches(o)
    ys = np.linspace(y1 - 1, y0 + (y1 - y0) * 0.045, 7)
    mid = []
    for y in ys:
        r = art.row(min(y, free - 6), box[0], box[2])
        mid.append((r[0] + r[1]) / 2)
    c = np.polyfit(ys, mid, 1)          # the ridge is straight
    ridge = np.stack([np.polyval(c, ys), ys], 1)
    k = (y1 - ys) / (y1 - y0)
    t = h0 + (h1 - h0) * k
    p.plate(o, np.zeros(len(o)), ridge, t, sheet, links=[(i, i + 1) for i in range(len(ys) - 1)], smooth=12)


# ---- texture: crops of the drawing, without the ink outline, evenly lit, brighter ----

def lum(a):
    return a @ np.array([.0722, .7152, .2126])   # BGR linear-ish weights


def tone(img, mask, kind, art_box):
    """img: float BGR 0..1 of a crop, mask: silhouette. Returns the painted crop, extended past its border."""
    rng = np.random.default_rng({'steel': 1, 'gold': 2, 'rust': 3}.get(kind, 4))
    h, w = mask.shape
    inside = cv2.erode(mask, np.ones((3, 3), np.uint8), iterations=5 if min(h, w) > 60 else 3) > 0
    if inside.sum() < 50:
        inside = mask > 0
    # the ink lines disappear: every pixel outside takes the nearest inside colour
    ind = ndi.distance_transform_edt(~inside, return_distances=False, return_indices=True)
    a = img[ind[0], ind[1]]
    L = lum(a)
    low = cv2.GaussianBlur(L, (0, 0), 14)
    det = L - low
    dist = ndi.distance_transform_edt(mask > 0)
    n1 = cv2.GaussianBlur(rng.random((h, w)).astype(np.float32), (0, 0), 5)
    n1 = (n1 - n1.mean()) / (n1.std() + 1e-6)
    if kind in ('steel', 'rust', 'gold'):
        base = {'steel': (0.66, 0.40), 'rust': (0.52, 0.45), 'gold': (0.62, 0.42)}[kind]
        T = np.clip(base[0] + (low - low[inside].mean()) * base[1] + det * 1.25, 0.08, 1)
        edge = np.exp(-np.maximum(dist - 3, 0) / 7.0)              # honed edge
        T = np.clip(T + 0.20 * edge * (0.75 + 0.25 * np.clip(n1, -1, 1)), 0, 0.97)
        chroma = a / np.maximum(L, 0.05)[..., None]
        if kind == 'steel':
            tint = np.array([1.045, 1.0, 0.965])
            chroma = 0.35 * chroma + 0.65 * tint
        elif kind == 'gold':
            chroma = 0.55 * chroma + 0.45 * np.array([0.52, 0.93, 1.22])
        else:
            chroma = np.array([0.98, 1.0, 1.01])
        out = np.clip(T[..., None] * chroma, 0, 1)
        if kind == 'rust':                                         # brown bloom that spares the honed edge
            n2 = ndi.gaussian_filter(rng.random((h, w)), (22, 9))
            n2 = (n2 - n2.mean()) / n2.std()
            r = np.clip(0.52 + 0.42 * n2 + 0.22 * n1 + 0.9 * (0.45 - low) - 1.0 * edge, 0, 1)
            r = (r * r * (3 - 2 * r))[..., None] * 0.9
            dark, pale = np.array([0.15, 0.21, 0.33]), np.array([0.27, 0.40, 0.60])     # BGR
            k = np.clip(0.5 + 0.30 * n1 + 2.2 * det, 0, 1)[..., None]
            out = out * (1 - r) + (dark + (pale - dark) * k) * r
    else:
        gain, lift, sat = {'leather': (1.55, 0.05, 1.05), 'wood': (1.25, 0.03, 0.9), 'cloth': (1.35, 0.05, 0.85), 'wire': (1.5, 0.04, 1.0)}[kind]
        g = L[..., None]
        out = np.clip(lift + (g + (a - g) * sat) * gain, 0, 1)
    return out


class Atlas:
    def __init__(self):
        self.rects, self.items = {}, []

    def want(self, name, box, kind, k, art, only=None):
        self.items.append((name, box, kind, k, only))

    def pack(self, art, pad=6):
        out = np.zeros((ATLAS, ATLAS, 3), np.float32)
        used = np.zeros((ATLAS // 2, ATLAS // 2), bool)      # 2 px cells
        full = np.zeros((ATLAS, ATLAS), bool)
        for name, box, kind, k, only in sorted(self.items, key=lambda t: -(t[1][3] - t[1][1]) * t[3]):
            x0, y0, x1, y1 = box
            crop = art.im[y0:y1, x0:x1].astype(np.float32) / 255
            m = art.region(box, only)[y0:y1, x0:x1]
            img = tone(crop, m, kind, box)
            w, h = int(round((x1 - x0) * k)), int(round((y1 - y0) * k))
            img = cv2.resize(img, (w, h), interpolation=cv2.INTER_AREA)
            cw, ch = (w + 2 * pad + 1) // 2, (h + 2 * pad + 1) // 2
            s = np.zeros((used.shape[0] + 1, used.shape[1] + 1), np.int32)
            s[1:, 1:] = used.cumsum(0).cumsum(1)
            free = (s[ch:, cw:] - s[:-ch, cw:] - s[ch:, :-cw] + s[:-ch, :-cw]) == 0
            ys, xs = np.nonzero(free)
            assert len(xs), f'atlas full at {name}'
            i = np.lexsort((ys, xs))[0]
            X, Y = xs[i] * 2, ys[i] * 2
            used[ys[i]:ys[i] + ch, xs[i]:xs[i] + cw] = True
            big = cv2.copyMakeBorder(img, pad, pad, pad, pad, cv2.BORDER_REPLICATE)
            H, W = min(big.shape[0], ATLAS - Y), min(big.shape[1], ATLAS - X)
            out[Y:Y + H, X:X + W] = big[:H, :W]
            full[Y:Y + H, X:X + W] = True
            self.rects[name] = (X + pad, Y + pad, k, x0, y0)
        ind = ndi.distance_transform_edt(~full, return_distances=False, return_indices=True)
        self.fill = full.mean()
        return out[ind[0], ind[1]]

    def uv(self, name, P):
        X, Y, k, x0, y0 = self.rects[name]
        return np.stack([(X + (P[..., 0] - x0) * k) / ATLAS, (Y + (P[..., 1] - y0) * k) / ATLAS], -1)


def lin(a, b, c, d):
    """Drawing px a..b -> metres c..d."""
    return lambda y: c + (np.asarray(y, float) - a) * (d - c) / (b - a)


def pieces(*spans):
    """Piecewise linear map from (px, metres) knots."""
    k = sorted(spans)
    xs, ys = [q[0] for q in k], [q[1] for q in k]

    def f(y):
        y = np.asarray(y, float)
        out = np.interp(y, xs, ys)
        out = np.where(y < xs[0], ys[0] + (y - xs[0]) * (ys[1] - ys[0]) / (xs[1] - xs[0]), out)
        return np.where(y > xs[-1], ys[-1] + (y - xs[-1]) * (ys[-1] - ys[-2]) / (xs[-1] - xs[-2]), out)
    return f


def rows(art, y0, y1, n, x0, x1, ratio, wf):
    out = []
    for y in np.linspace(y0, y1, n):
        l, r = art.row(y, x0, x1)
        out.append((y, l, r, ratio, wf))
    return out


def chips(seed, n, size):
    """Notches bitten into the edges of a blade outline."""
    def f(o):
        rng = np.random.default_rng(seed)
        y0, y1 = o[:, 1].min(), o[:, 1].max()
        c = o[:, 0].mean()
        ys = np.sort(rng.uniform(y0 + 90, y1 - 170, n))
        out = []
        for i in range(len(o)):
            a, b = o[i], o[(i + 1) % len(o)]
            out.append(a)
            L = np.linalg.norm(b - a)
            for y in (ys if a[1] < b[1] else ys[::-1]):
                if min(a[1], b[1]) + 14 < y < max(a[1], b[1]) - 14 and rng.random() < 0.62:
                    t = (y - a[1]) / (b[1] - a[1])
                    p = a + (b - a) * t
                    d = (b - a) / L
                    s = size * rng.uniform(0.6, 1.25)
                    inward = np.array([np.sign(c - p[0]), 0])
                    out += [p - d * s * 0.9, p + inward * s + d * s * 0.25, p + d * s * 0.8]
        return np.array(out)
    return f


def build(src, out):
    art = Art(src)
    A = Atlas()
    W = {}
    J = {}

    def sword(name, cx, sx, blade_box, base, blade_px, guard_box, grip_px, pommel_box, L, sheets, notch=None, disc=False, peen=None):
        y_tip, y_base = blade_px
        g0, g1 = grip_px
        half = L['grip'] / 2
        Y = pieces((y_tip, half + L['guard'] + L['blade']), (y_base, half + L['guard']), (g0, half), (g1, -half), (pommel_box[3], -half - L['pommel']))
        p = Part(lambda x: (np.asarray(x, float) - cx) * sx, Y)
        p.sx = sx
        A.want(f'{name}.blade', blade_box, sheets[0], .9, art) if f'{name}.blade' not in [i[0] for i in A.items] else None
        blade(p, art, blade_box, f'{name}.blade', .0086, .0062, base=base, notches=notch)      # thick: seen edge-on it must still cover a pixel
        # guard
        gb = guard_box
        A.want(f'{name}.guard', gb, sheets[1], .62, art)
        xs = np.linspace(gb[0] + 5, gb[2] - 6, 9)
        st = []
        half_blade = (blade_box[2] - blade_box[0]) / 2
        side = art.col(cx - half_blade - 3, gb[1], gb[3])[0]
        for i, x in enumerate(xs):
            a, b = art.col(x, gb[1], gb[3])
            if abs(x - cx) < half_blade:                 # the blade hides the top of the guard: a low peak in the middle
                a = side - 12 * (1 - abs(x - cx) / half_blade)
            st.append((x, a, b, .0125 - .0045 * abs(i - 4) / 4 + (.002 if i in (0, 8) else 0)))
        p.bar(st, f'{name}.guard')
        A.want(f'{name}.grip', (int(cx - 52), g0 - 6, int(cx + 52), g1 + 10), sheets[2], .7, art)
        p.tube(rows(art, g0 + 4, g1 + 2, 8, int(cx - 60), int(cx + 60), .80, L.get('fat', 1.0)), f'{name}.grip', caps=(False, False))
        pb = pommel_box
        A.want(f'{name}.pommel', pb, sheets[1], .7, art)
        o = art.outline(pb, 2.6)
        c = np.array([(o[:, 0].min() + o[:, 0].max()) / 2, (o[:, 1].min() + o[:, 1].max()) / 2])
        inner = c + (o - c) * .62
        if disc:
            p.plate(o, np.full(len(o), .0095), np.vstack([inner, c[None]]), np.r_[np.full(len(o), .0165), .0165], f'{name}.pommel', smooth=30)
        else:
            p.plate(o, np.full(len(o), .0085), np.vstack([inner, c[None]]), np.r_[np.full(len(o), .0165), .0185], f'{name}.pommel', smooth=45)
        W[name] = p
        tip = half + L['guard'] + L['blade']
        J[name] = dict(length=round(tip + half + L['pommel'], 3), blade=[round(half + L['guard'], 3), round(tip, 3)], y=[round(-half - L['pommel'], 3), round(tip, 3)])

    sword('epee', 353, .00064, (300, 150, 405, 1246), 1204, (158, 1236), (172, 1206, 533, 1280), (1270, 1546), (298, 1540, 408, 1656),
          dict(blade=.80, guard=.026, grip=.135, pommel=.062), ('steel', 'steel', 'leather'), disc=True)
    sword('or', 1982, .00064, (1930, 122, 2036, 1232), 1190, (130, 1222), (1793, 1192, 2173, 1272), (1268, 1541), (1930, 1536, 2036, 1654),
          dict(blade=.90, guard=.028, grip=.135, pommel=.060), ('gold', 'gold', 'wire'))
    sword('dague', 763, .00052, (712, 750, 812, 1322), 1284, (756, 1312), (645, 1290, 882, 1344), (1338, 1582), (712, 1576, 814, 1649),
          dict(blade=.27, guard=.018, grip=.098, pommel=.034), ('steel', 'steel', 'leather'))
    # the enemy's sword: same drawing, eaten by rust and blows
    A.want('epee_rouillee.blade', (300, 150, 405, 1246), 'rust', .9, art)
    sword('epee_rouillee', 353, .00064, (300, 150, 405, 1246), 1204, (158, 1236), (172, 1206, 533, 1280), (1270, 1546), (298, 1540, 408, 1656),
          dict(blade=.73, guard=.026, grip=.132, pommel=.062), ('rust', 'rust', 'leather'), notch=chips(5, 9, 15), disc=True)

    def axe(name, sx, Lh, Ltop, Lbutt, sheets, wf):
        """Lh: height of the head, Ltop: hand to the top of the haft, Lbutt: hand to the butt."""
        cx = 1106
        Y = pieces((385, Ltop), (722, Ltop - Lh), (1650, -Lbutt))
        p = Part(lambda x: (np.asarray(x, float) - cx) * sx, Y)
        p.sx = sx
        box = (1034, 366, 1380, 716)
        A.want(f'{name}.head', box, sheets[0], .62, art)
        m = art.region(box)
        # head only: drop the haft (above the socket, and below it left of the beard)
        h = m.copy()
        h[:405] = np.where(np.arange(m.shape[1])[None] < 1150, 0, h[:405])
        h[524:, :1152] = 0
        c = max(cv2.findContours(h, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=cv2.contourArea)
        o = cv2.approxPolyDP(c, 2.6, True)[:, 0].astype(float)
        up, lo = o[np.argmin(o[:, 1] - .6 * (o[:, 0] - 1300))], o[np.argmax(o[:, 1])]
        i, j = int(np.nonzero((o == up).all(1))[0][0]), int(np.nonzero((o == lo).all(1))[0][0])
        n = len(o)
        way = [(i + k) % n for k in range((j - i) % n + 1)]
        if o[way][:, 0].mean() < 1300:
            way = [(j + k) % n for k in range((i - j) % n + 1)]
        cut = np.zeros(n, bool)
        cut[way] = True
        E = o[way]

        def dist_edge(q):
            return np.min([np.linalg.norm(q - (a + np.clip(((q - a) @ (b - a)) / max((b - a) @ (b - a), 1e-9), 0, 1) * (b - a))) for a, b in zip(E[:-1], E[1:])])
        half_socket = .021 * sx / .00075

        def thick(q):
            d = dist_edge(q)
            body = .0055 + .0070 * np.clip((d - 34) / 170, 0, 1)
            s = np.clip((1172 - q[0]) / 34, 0, 1)
            return (body * (1 - s) + half_socket * s) * (sx / .00075) ** .4
        t = np.array([0 if cut[k] else thick(o[k]) for k in range(n)])
        t[(o[:, 0] < 1060)] *= .72
        inner, ti = [], []
        cen = E.mean(0) + np.array([-150, -20])
        bev = []
        for q in E[1:-1]:                          # the bevel line behind the cutting edge
            r = q + norm(cen - q) * 34
            if cv2.pointPolygonTest(c, (float(r[0]), float(r[1])), True) > 8:
                bev.append(r)
        for r in bev:
            inner.append(r)
            ti.append(.0055)
        for x in (1092, 1140):
            for y in (430, 490):
                inner.append((x, y))
                ti.append(half_socket * (1.12 if x == 1092 else 1.0))
        for q in ((1200, 455), (1250, 470)):
            inner.append(q)
            ti.append(thick(np.array(q, float)))
        p.plate(o, t, inner, ti, f'{name}.head', smooth=28)
        if name == 'hache':
            A.want('haft', (1052, 376, 1166, 1656), sheets[1], .78, art)
        ys = [386, 404, 520, 700, 860, 1040, 1200, 1360, 1500, 1590, 1646]
        st = []
        for y in ys:
            l, r = art.row(y, 1052, 1166 if y > 524 else 1146)
            if 404 < y < 524:
                l, r = 1066, 1144
            st.append((y, l, r, .86, wf))
        p.tube(st, 'haft', sides=8)
        W[name] = p
        lo_y, hi_y = Y(E[:, 1].max()), Y(E[:, 1].min())
        J[name] = dict(length=round(Ltop + Lbutt, 3), blade=[round(float(lo_y), 3), round(float(hi_y), 3)], y=[round(-Lbutt, 3), round(Ltop, 3)], x=round(float((np.median(E[:, 0]) - cx) * sx), 3))

    axe('hache', .00073, .262, .785, .265, ('steel', 'wood'), .66)
    axe('hachette', .00054, .190, .475, .145, ('rust', 'wood'), .86)

    # spear: the drawing is shorter than the real thing, the shaft repeats its lower part
    cx, sx = 1592, .00078
    tip, blade_len, sock = 1.25, .30, .105
    Y = pieces((100, tip), (436, tip - blade_len), (580, tip - blade_len - sock))
    p = Part(lambda x: (np.asarray(x, float) - cx) * sx, Y)
    p.sx = sx
    A.want('lance.head', (1540, 92, 1644, 592), 'steel', .8, art)
    A.want('lance.wrap', (1556, 578, 1630, 706), 'cloth', .8, art)
    A.want('lance.grip', (1558, 988, 1626, 1268), 'cloth', .8, art)
    A.want('lance.shaft', (1562, 1272, 1622, 1640), 'wood', .8, art)
    blade(p, art, (1540, 92, 1644, 446), 'lance.head', .0105, .0062)
    p.tube([(y, *art.row(y, 1540, 1644), 1.0, 1.0) for y in (437, 460, 505, 560, 566, 580)], 'lance.head', sides=8, caps=(False, True))
    y0 = tip - blade_len - sock
    butt = -.80

    def run(sheet, box, Y0, Y1, l, r, n, v0, v1):
        st = []
        for i in range(n):
            k = i / (n - 1)
            st.append((v0 + (v1 - v0) * k, l, r, 1.0, 1.0, Y0 + (Y1 - Y0) * k))
        p.tube(st, sheet, sides=8, caps=(False, Y1 == butt))
    run('lance.wrap', None, y0 + .004, y0 - .105, 1566, 1619, 4, 584, 700)
    knots = [y0 - .10, .62, .37, .135]
    for a, b, f in zip(knots[:-1], knots[1:], (0, 1, 0)):
        run('lance.shaft', None, a, b, 1570, 1615, 2, 1280 if f == 0 else 1630, 1630 if f == 0 else 1280)
    run('lance.grip', None, .14, -.14, 1566, 1618, 6, 994, 1262)
    knots = [-.135, -.36, -.58, butt]
    for a, b, f in zip(knots[:-1], knots[1:], (0, 1, 0)):
        run('lance.shaft', None, a, b, 1570, 1615, 2, 1280 if f == 0 else 1630, 1630 if f == 0 else 1280)
    W['lance'] = p
    J['lance'] = dict(length=round(tip - butt, 3), blade=[round(tip - blade_len, 3), tip], y=[butt, tip])

    img = A.pack(art)
    os.makedirs(out, exist_ok=True)
    meta = dict(epee=(.022, [0, -.09, 0], 'both'), dague=(.018, None, 'both'), lance=(.030, [0, -.45, 0], 'both'), hache=(.035, [0, -.17, 0], 'x+'),
                **{'or': (.022, [0, -.09, 0], 'both')}, epee_rouillee=(.022, None, 'both'), hachette=(.030, None, 'x+'))
    w = Writer('the-veil weapons')
    b = io.BytesIO()
    Image.fromarray((np.clip(img[:, :, ::-1], 0, 1) * 255 + .5).astype(np.uint8)).save(b, 'WEBP', quality=86, method=6)
    im = w.image(b.getvalue(), 'image/webp', 'weapons')
    w.j['samplers'] = [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 33071, 'wrapT': 33071}]
    w.j['textures'] = [{'sampler': 0, 'extensions': {'EXT_texture_webp': {'source': im}}}]
    w.j['extensionsUsed'] = w.j['extensionsRequired'] = ['EXT_texture_webp']
    w.j['materials'] = [{'name': 'weapons', 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': .35, 'roughnessFactor': .45}}]
    data = {}
    for k, name in enumerate(('epee', 'dague', 'lance', 'hache', 'or', 'epee_rouillee', 'hachette')):
        p = W[name]
        pos = np.array([t[0] for t in p.tri])
        fn = np.cross(pos[:, 1] - pos[:, 0], pos[:, 2] - pos[:, 0])
        area = np.linalg.norm(fn, axis=1, keepdims=True)
        fu = fn / np.maximum(area, 1e-12)
        uv = np.array([A.uv(t[2], t[1]) for t in p.tri])
        key = np.round(pos.reshape(-1, 3) * 2e5).astype(np.int64)
        _, inv = np.unique(key, axis=0, return_inverse=True)
        inv = inv.reshape(-1, 3)
        by = {}
        for f in range(len(pos)):
            for c in range(3):
                by.setdefault(inv[f, c], []).append(f)
        nrm = np.zeros_like(pos)
        for f in range(len(pos)):
            lim = np.cos(np.radians(p.tri[f][3]))
            for c in range(3):
                o = by[inv[f, c]]
                q = [g for g in o if fu[g] @ fu[f] > lim]
                nrm[f, c] = (fu[q] * area[q]).sum(0)
        nrm = norm(nrm)
        full = np.concatenate([np.round(pos.reshape(-1, 3), 6), np.round(nrm.reshape(-1, 3), 3), np.round(uv.reshape(-1, 2), 5)], 1)
        u, idx = np.unique(full, axis=0, return_inverse=True)
        idx = idx.reshape(-1).astype(np.uint16)
        prim = {'attributes': {'POSITION': w.acc(u[:, :3].astype(np.float32), 'VEC3', 34962, True), 'NORMAL': w.acc(norm(u[:, 3:6]).astype(np.float32), 'VEC3', 34962),
                               'TEXCOORD_0': w.acc(u[:, 6:].astype(np.float32), 'VEC2', 34962)}, 'indices': w.acc(idx, 'SCALAR', 34963), 'material': 0}
        w.j['meshes'].append({'name': name, 'primitives': [prim]})
        w.j['nodes'].append({'name': name, 'mesh': k})
        r, second, edge = meta[name]
        data[name] = dict(length=J[name]['length'], blade=J[name]['blade'], radius=r, second=second, edge=edge, y=J[name]['y'])
        if 'x' in J[name]:
            data[name]['x'] = J[name]['x']
        print(f"{name:14s} {len(pos)} tri {len(u)} vert  size {np.ptp(pos.reshape(-1, 3), axis=0).round(3)}  {data[name]}")
    w.j['scenes'] = [{'name': 'weapons', 'nodes': list(range(7))}]
    w.write(os.path.join(out, 'weapons.glb.tmp'))
    os.replace(os.path.join(out, 'weapons.glb.tmp'), os.path.join(out, 'weapons.glb'))
    with open(os.path.join(out, 'weapons.json.tmp'), 'w') as f:
        json.dump(data, f, separators=(',', ':'))
    os.replace(os.path.join(out, 'weapons.json.tmp'), os.path.join(out, 'weapons.json'))
    print('atlas fill', round(A.fill, 2), 'glb', os.path.getsize(os.path.join(out, 'weapons.glb')))
    return img


if __name__ == '__main__':
    img = build(sys.argv[1], sys.argv[2])
    if len(sys.argv) > 3:
        cv2.imwrite(sys.argv[3], (np.clip(img, 0, 1) * 255).astype(np.uint8))
