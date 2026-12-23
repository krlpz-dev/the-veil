"""Hair and beards: locks laid on the skull one by one, melted into one mass that can be carved like the rest."""
import numpy as np
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes
from chars_glb import JI, norm

# how: comb (deg: 0 = straight away from the crown, + turns), wild (deg), long (m, min and max), thick (m), fall (weight), line: height of the hair line over the eyes at 0, 35, 60, 80, 100, 180 degrees from the nose
STYLES = {
    'short': dict(seed=3, gap=.0135, long=(.035, .055), thick=.0085, wild=34, fall=.18, comb=14, line=(.066, .056, .034, -.004, -.034, -.070), front=.55),
    'mane': dict(seed=5, gap=.0150, long=(.150, .200), thick=.0110, wild=16, fall=.55, comb=6, line=(.060, .050, .026, -.010, -.040, -.080), front=1),
    'tied': dict(seed=8, gap=.0135, long=(.105, .125), thick=.0085, wild=6, fall=.0, comb=0, line=(.068, .058, .036, .000, -.034, -.076), front=1, knot=(0, -.004, -.108)),
    'ring': dict(seed=11, gap=.0135, long=(.030, .050), thick=.0085, wild=26, fall=.30, comb=0, line=(.190, .190, .120, .016, .004, -.074), front=1),
}
BEARDS = {
    'beard': dict(seed=21, gap=.0110, long=(.026, .050), thick=.0070, wild=14, fall=.35),
    'long_beard': dict(seed=23, gap=.0115, long=(.080, .115), thick=.0075, wild=9, fall=.40),
}


class Skull:
    def __init__(self, body, eyes):
        V, F, W = body['V'], body['F'], body['W']
        a = V[F]
        n = np.zeros_like(V)
        np.add.at(n, F.ravel(), np.repeat(np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]), 3, 0))
        own = (W[:, JI['Head']] + W[:, JI['neck']] > .4) & (V[:, 1] > 1.40)
        self.V, self.N, self.F = V, norm(n), F
        self.eye = eyes['V'][:, 1].mean()
        self.z = eyes['V'][:, 2].mean()
        far = np.linalg.norm(V - [0, self.eye, self.z - .06], axis=1) < .30
        k = np.nonzero(own & far)[0]
        self.k, self.tree = k, cKDTree(V[k])
        self.mid = np.array([0, self.eye + .030, self.z - .085])
        self.own = own

    def far(self, p):
        """Distance to the skin, negative inside, and the skin's normal there."""
        d, i = self.tree.query(p, 3)
        w = 1 / np.maximum(d, 1e-4)
        w /= w.sum(1, keepdims=True)
        n = norm((self.N[self.k[i]] * w[..., None]).sum(1))
        q = (self.V[self.k[i]] * w[..., None]).sum(1)
        return ((p - q) * n).sum(1), n

    def angle(self, p):
        return np.degrees(np.arctan2(np.abs(p[:, 0]), p[:, 2] - self.mid[2]))


def seeds(S, keep, gap, rng):
    """Roots spread over the faces whose middle is kept, at least `gap` apart."""
    c = S.V[S.F].mean(1)
    f = np.nonzero(S.own[S.F].all(1) & keep(c))[0]
    a = S.V[S.F[f]]
    area = np.linalg.norm(np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]), axis=1)
    pick = rng.choice(len(f), 6000, p=area / area.sum())
    r, s = np.sqrt(rng.random(6000)), rng.random(6000)
    P = a[pick, 0] * (1 - r)[:, None] + a[pick, 1] * (r * (1 - s))[:, None] + a[pick, 2] * (r * s)[:, None]
    out = []
    for p in P:
        if all(((p - q) ** 2).sum() > gap * gap for q in out):
            out.append(p)
    return np.array(out)


def grow(S, root, way, long_, H, rng, steps=6):
    """The path of one lock: leaves the skin, bends, never enters the head."""
    step = long_ / steps
    p, d, path = root.copy(), way, [root - S.far(root[None])[1][0] * .004]
    for _ in range(steps):
        d = norm(d + np.array([0, -1., 0]) * H['fall'] + rng.normal(size=3) * .10)
        p = p + d * step
        f, n = S.far(p[None])
        room = H['thick'] * .75
        if f[0] < room:
            p = p + n[0] * (room - f[0])
            d = norm(d - n[0] * min(0, d @ n[0]))
        path.append(p.copy())
    return np.array(path)


def locks(S, style):
    """Every lock: points (m, 3) and radius at each."""
    H = STYLES.get(style) or BEARDS[style]
    rng = np.random.default_rng(H['seed'])
    out = []
    if style in STYLES:
        line = lambda p: S.eye + np.interp(S.angle(p), (0, 35, 60, 80, 100, 180), H['line'])
        R = seeds(S, lambda p: p[:, 1] > line(p), H['gap'], rng)
        crown = np.array([0, 9, 0]) + [0, 0, S.mid[2] - .020]
        knot = S.mid + H['knot'] if 'knot' in H else None
        for r in R:
            n = S.far(r[None])[1][0]
            if knot is not None:
                w = knot - r
            else:
                w = r - [crown[0], r[1], crown[2]]
                w = w + [0, -.03 - .4 * np.hypot(w[0], w[2]), 0]
                if r[2] > S.mid[2] + .03 and H['front'] == 1:              # parted in the middle, thrown to the sides
                    w = w * [1, 1, .3] + [np.sign(r[0] + rng.normal() * .012) * .055, 0, -.02]
            w = norm(w - n * (w @ n))
            a = np.radians(H['comb'] + rng.normal() * H['wild'])
            w = w * np.cos(a) + np.cross(n, w) * np.sin(a)
            L = rng.uniform(*H['long'])
            if knot is not None:
                L = np.linalg.norm(knot - r) * 1.12
            path = grow(S, r, norm(w + n * .25), L, H, rng)
            if knot is not None:
                t = np.linspace(0, 1, len(path))[:, None] ** 2
                path = path * (1 - t) + (knot + rng.normal(size=3) * .004) * t
            out.append((path, H['thick'] * rng.uniform(.85, 1.2) * (1 - .72 * np.linspace(0, 1, len(path)) ** 1.6)))
        if knot is not None:                                               # the knot, and what is left hanging of it
            a = np.linspace(0, 2.2 * np.pi, 12)
            out.append((knot + np.stack([.017 * np.cos(a), .017 * np.sin(a), -.006 - .010 * np.sin(a * .5)], 1), np.full(12, .013)))
            for _ in range(5):
                q = knot + [rng.normal() * .008, 0, -.018]
                w = np.array([rng.normal() * .012, -.02, -.008])
                out.append((np.array([q + w * i + [0, -.002 * i * i, 0] for i in range(5)]), .0085 * (1 - .18 * np.arange(5))))
    else:
        ey, ez = S.eye, S.z
        def there(p):
            a = S.angle(p)
            cheek = np.interp(a, (0, 14, 30, 60, 84, 95), (-.066, -.058, -.052, -.030, .006, .010))
            mouth = (np.abs(p[:, 0]) < .024) & (np.abs(p[:, 1] - (ey - .079)) < .0075)
            under = np.interp(p[:, 2] - S.mid[2], (-.01, .05, .10), (-.070, -.125, -.140))
            return (p[:, 1] < ey + cheek) & (a < 92) & (p[:, 1] > ey + under) & ~mouth & (p[:, 2] > S.mid[2] - .005)
        for r in seeds(S, there, H['gap'], rng):
            n = S.far(r[None])[1][0]
            w = np.array([r[0] * .8, -.10, .035])
            w = norm(w - n * (w @ n) * .8)
            a = np.radians(rng.normal() * H['wild'])
            w = w * np.cos(a) + np.cross(n, w) * np.sin(a)
            chin = np.exp(-(r[0] / .045) ** 2) * np.clip((ey - .055 - r[1]) / .04, .25, 1)
            path = grow(S, r, norm(w + n * .2), rng.uniform(*H['long']) * (.35 + .65 * chin), H, rng, 5)
            out.append((path, H['thick'] * rng.uniform(.8, 1.15) * (1 - .7 * np.linspace(0, 1, len(path)) ** 1.5)))
    return out


def mass(S, strands, style, size=.0034, melt=.0035):
    """One closed surface round all the locks, over a thin layer that follows the skin."""
    lo = np.min([p.min(0) for p, _ in strands], 0) - .02
    hi = np.max([p.max(0) for p, _ in strands], 0) + .02
    n = np.ceil((hi - lo) / size).astype(int)
    D = np.full(n, .02)
    ax = [lo[i] + np.arange(n[i]) * size for i in range(3)]
    for path, r in strands:
        for a, b, ra, rb in zip(path[:-1], path[1:], r[:-1], r[1:]):
            m = max(ra, rb) + .010
            s = tuple(slice(max(0, int((min(a[i], b[i]) - m - lo[i]) / size)), min(n[i], int((max(a[i], b[i]) + m - lo[i]) / size) + 2)) for i in range(3))
            x, y, z = np.meshgrid(ax[0][s[0]], ax[1][s[1]], ax[2][s[2]], indexing='ij')
            ab = b - a
            t = np.clip(((x - a[0]) * ab[0] + (y - a[1]) * ab[1] + (z - a[2]) * ab[2]) / max(ab @ ab, 1e-12), 0, 1)
            d = np.sqrt((x - a[0] - t * ab[0]) ** 2 + (y - a[1] - t * ab[1]) ** 2 + (z - a[2] - t * ab[2]) ** 2) - (ra + (rb - ra) * t)
            o = D[s]
            h = np.clip(.5 + .5 * (o - d) / melt, 0, 1)
            D[s] = o * (1 - h) + d * h - melt * h * (1 - h)
    if style in STYLES:
        H = STYLES[style]
        g = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3)
        f, _ = S.far(g)
        line = S.eye + np.interp(S.angle(g), (0, 35, 60, 80, 100, 180), H['line'])
        cap = np.maximum(f - .0050, line + .004 - g[:, 1]).reshape(n)
        D = np.minimum(D, cap)
    V, F, _, _ = marching_cubes(np.pad(D, 1, constant_values=.02).astype(np.float32), 0, spacing=(size,) * 3)
    V = V + lo - size
    F = F[:, ::-1].astype(int)
    a = V[F]
    if (np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]) * (a.mean(1) - V.mean(0))).sum() < 0:
        F = F[:, ::-1]
    return V, F


def nearest(P, strands, reach=.012):
    """For points on the hair: which lock, how far along it (0..1), and the angle round it."""
    A, B, own, t0, t1 = [], [], [], [], []
    for k, (p, _) in enumerate(strands):
        m = len(p) - 1
        A.append(p[:-1])
        B.append(p[1:])
        own.append(np.full(m, k))
        t0.append(np.arange(m) / m)
        t1.append((np.arange(m) + 1) / m)
    A, B, own, t0, t1 = map(np.concatenate, (A, B, own, t0, t1))
    ab = B - A
    L = np.maximum((ab * ab).sum(1), 1e-12)
    tree = cKDTree((A + B) / 2)
    _, j = tree.query(P, 14)
    q = P[:, None] - A[j]
    t = np.clip((q * ab[j]).sum(-1) / L[j], 0, 1)
    off = q - ab[j] * t[..., None]
    best = np.linalg.norm(off, axis=-1).argmin(1)
    r = np.arange(len(P))
    s, o, t = j[r, best], off[r, best], t[r, best]
    d = norm(ab[s])
    u = norm(np.cross(d, [0.3, 1, .2]))
    return own[s], t0[s] + (t1[s] - t0[s]) * t, np.arctan2((o * np.cross(d, u)).sum(1), (o * u).sum(1))
