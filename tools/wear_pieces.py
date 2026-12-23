"""The wardrobe itself: what is sewn, how it falls, how it is painted. Used by wear_build.py."""
import os
import numpy as np
import cv2
import wear_flesh as wf
import wear_hair as wh
import wear_sew as sew
from chars_glb import JI, SI, norm
from chars_paint import step
from wear_build import fbm, hang, noise, soup

H = lambda b, n: b['pos'][JI[n]]
own = lambda W, *names: W[:, [JI[n] for n in names]].sum(1)
bump = lambda x, m, s: np.exp(-((x - m) / s) ** 2)


def load_body(path):
    z = np.load(path)
    b = {k: z['body_' + k] for k in 'VFW'}
    b['eyes'] = {k: z['eyes_' + k] for k in 'VFW'}
    b['rot'], b['pos'] = z['rot'], z['pos']
    return b


# ---- him ----

def bare(b):
    """What no piece of clothing ever covers: head, neck and the opening of a collar, forearms and hands, shins and feet."""
    V, W = b['V'], b['W']
    seen = (V[:, 1] > 1.44) | ((V[:, 1] > 1.29) & (np.abs(V[:, 0]) < .115) & (V[:, 2] > -.01))
    for s in ('Left', 'Right'):
        a, e = H(b, s + 'Arm'), H(b, s + 'ForeArm')
        arm = own(W, s + 'Arm', s + 'ForeArm', s + 'Hand') > .5
        seen |= arm & (((V - e) @ norm(e - a) > -.050) | (own(W, s + 'ForeArm', s + 'Hand') > .5))
        seen |= (own(W, s + 'UpLeg', s + 'Leg', s + 'Foot', s + 'ToeBase') > .5) & (V[:, 1] < .60)
    return seen


def make_body(b, work, log):
    e = b['eyes']
    n = len(b['V'])
    V, F, W = np.vstack([b['V'], e['V']]), np.vstack([b['F'], e['F'] + n]), np.vstack([b['W'], np.tile(np.eye(24)[JI['Head']], (len(e['V']), 1))])
    A = {'eye': np.r_[np.zeros(n), np.ones(len(e['V']))]}
    w = 1 + 5 * own(W, 'LeftHand', 'RightHand') + 3 * own(W, 'Head') + 5 * own(W, 'Head') * (V[:, 2] > .06) * (V[:, 1] < 1.70) + 1.5 * own(W, 'LeftFoot', 'RightFoot', 'LeftToeBase', 'RightToeBase')
    w[n:] = 3
    face = lambda c: 1.3 * ((c[:, 1] > 1.50) & (c[:, 2] > .02)) + .35 * (np.abs(c[:, 0]) > .44)
    return dict(V=V, F=F, W=W, A=A, covered=~np.r_[bare(b), np.ones(len(e['V']), bool)], weight=w, fine=face)


def what_body(q):
    return {'skin': 1, 'eye': step(.4, .6, q.A['eye'])}


def paint_skin(q, c):
    e, ey, ez = q.eyes, q.eyes[1], q.eyes[2]
    x, y, z, ax = q.x, q.y, q.z, np.abs(q.x)
    face = step(ez - .055, ez - .030, z) * step(1.49, 1.51, y)
    skin = q.W['skin']
    L, a, b = c[..., 0], c[..., 1], c[..., 2]

    def tint(k, dl, da, db):
        k = np.clip(k, 0, 1) * skin
        L[...] += k * dl
        a[...] += k * da
        b[...] += k * db
    # blood under the skin: nose, ears, lids, knuckles, knees, feet
    tint(face * bump(ax, 0, .016) * bump(y, ey - .036, .016), -.02, .022, .004)
    tint(step(.066, .076, ax) * step(1.50, 1.52, y) * bump(y, ey - .012, .035), -.02, .024, .0)
    tint(face * bump(ax, e[0], .020) * bump(y, ey - .004, .015), -.13, .016, -.006)
    tint(face * bump(ax, e[0], .024) * bump(y, ey - .016, .008), -.07, .010, -.012)          # he has not slept
    tint(face * bump(ax, .040, .016) * bump(y, ey - .052, .020), -.09, .0, -.004)            # hollow cheeks
    tint(face * bump(ax, 0, .021) * bump(y, ey - .0775, .0052), -.17, .034, -.004)           # lips
    tint(face * bump(ax, 0, .023) * bump(y, ey - .0772, .0013), -.22, .0, .0)
    brow = face * step(.007, .014, ax) * step(.052, .040, ax) * bump(y, ey + .0205 + .10 * np.maximum(ax - .030, 0) * -1, .0050)
    tint(brow * (.75 + .5 * noise(q.P, 420, 2)), -.33, -.006, -.010)
    beard = step(ez - .085, ez - .055, z) * step(1.485, 1.505, y) * step(ey - .038, ey - .058, y + .25 * np.maximum(ax - .030, 0)) * (1 - bump(ax, 0, .020) * bump(y, ey - .0775, .0065))
    tint(beard * (.62 + .30 * noise(q.P, 520, 4)), -.15, -.016, -.022)
    far = np.maximum(ax - .44, 0) / .06
    tint(step(0, 1, far) * step(.4, 1, q.ridge), -.02, .020, .004)
    # dirt: feet, hands, knees, and what sweat has carried down his face
    mud = np.clip(fbm(q.P, 22, 9) * 1.6 + .5, 0, 1)
    tint(step(.16, .02, y) * (.45 + .7 * mud), -.26, .002, .010)
    tint(step(.50, .10, y) * step(.45, .8, mud) * .8, -.15, .004, .014)
    tint(step(.40, .52, ax) * step(.42, .8, mud), -.17, .004, .010)
    tint(step(1.49, 1.52, y) * step(.55, .9, np.clip(fbm(q.P * [1, .45, 1], 30, 12) * 1.7 + .5, 0, 1)) * .8, -.12, .003, .010)
    # eyes: grey, with something dark in the middle
    k = q.W['eye']
    r = np.hypot(ax - e[0] - .0005, (y - ey))
    white = np.stack([.70 - .25 * step(.004, .012, y - ey), .008 + 0 * L, .012 + 0 * L], 2)
    iris = np.where((r < .0022)[..., None], np.array([.10, 0, 0]), np.array([.44, -.012, -.020]))
    eye = np.where((r < .0062)[..., None], iris, white)
    eye[..., 0] -= .20 * bump(r, .0062, .0010)
    return c * (1 - k[..., None]) + eye * k[..., None]


def parts_body(m, planes):
    """Head, arms and legs apart, so that a hood, gloves or boots can take their place, and every section of the flesh."""
    c = m.V[m.F].mean(1)
    head, arms, legs = c[:, 1] > 1.28, (np.abs(c[:, 0]) > .24) & (c[:, 1] > .62), c[:, 1] < .62
    out = {'head': soup(m, vis=m.vis & head & ~arms), 'arms': soup(m, vis=m.vis & arms), 'legs': soup(m, vis=m.vis & legs)}
    r = soup(m, planes, True, np.zeros(len(m.F), bool))
    out['cuts'] = r
    return out


# ---- hair ----

def make_hair(style):
    def make(b, work, log):
        S = wh.Skull(b, b['eyes'])
        L = wh.locks(S, style)
        V, F = wh.mass(S, L, style)
        lock, t, a = wh.nearest(V, L)
        return dict(V=V, F=F, W=np.tile(np.eye(24)[JI['Head']], (len(V), 1)), A={'t': t}, locks=L)
    return make


def hair_piece(style, tris):
    def extra(q, c):
        L = wh.locks(wh.Skull(BODY, BODY['eyes']), style)
        P = q.P[q.cov]
        lock, t, a = wh.nearest(P, L)
        rng = np.random.default_rng(4)
        tone = rng.normal(size=len(L))[lock]
        strand = noise(np.stack([a * 2.6, t * 1.1, lock * 3.7], 1), 1.0, 1) * .6 + noise(np.stack([a * 6.5, t * 1.8, lock * 5.1], 1), 1.0, 2) * .4
        l = c[..., 0][q.cov]
        l = l * (1 + .16 * tone) + .085 * strand * (.5 + .5 * np.sin(np.pi * np.clip(t, 0, 1))) - .06 * step(.25, .0, t) + .03 * step(.6, 1, t)
        c[..., 0][q.cov] = np.maximum(l, .10)
        return c
    return dict(make=make_hair(style), tris=tris, page=256, closed=True, solid=('head', 'Head'), poses=0, bend=0, sharp=180, reach=.02, radii=(.004, .010, .025),
                what=lambda q: {'hair': 1}, look={'hair': dict(L=.31, hue=(.012, .024), mottle=.02, thread=0, form=1.2, crease=.55, edge=(.06, .012, .030), rough=.55)}, extra=extra,
                around=lambda b, w: [b], off=.002)


# ---- sewing ----

def trunk_sections(b, ys):
    t = [JI[n] for n in ('Hips', 'Spine02', 'Spine01', 'Spine', 'neck')]
    l = [JI[n] for n in ('LeftUpLeg', 'RightUpLeg', 'Hips')]
    k = step(.88, 1.0, ys)[:, None]
    return sew.sections(b['V'], b['W'], l, ys) * (1 - k) + sew.sections(b['V'], b['W'], t, ys) * k


def skin_far(b, own_):
    """Distance to the part of the skin chosen by own_, negative inside."""
    from scipy.spatial import cKDTree
    V, F = b['V'], b['F']
    a = V[F]
    n = np.zeros_like(V)
    np.add.at(n, F.ravel(), np.repeat(np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]), 3, 0))
    n = norm(n)[own_]
    P = V[own_]
    tree = cKDTree(P)

    def f(p):
        d, i = tree.query(p)
        s = np.sign(((p - P[i]) * n[i]).sum(1))
        return d * np.where(s == 0, 1, s)
    return f


def arm_lines(b, reach=.58):
    """From inside the shoulder to somewhere on the forearm."""
    out = []
    for s in ('Left', 'Right'):
        o, a, e, h = H(b, s + 'Shoulder'), H(b, s + 'Arm'), H(b, s + 'ForeArm'), H(b, s + 'Hand')
        out.append(np.array([o * .35 + a * .65 + [0, -.03, .02], a + [0, -.01, .03], e + [0, -.004, .004], e * (1 - reach) + h * reach]))
    return out


def biggest(V, F, n=1):
    """Only the n largest pieces of cloth."""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    k = np.concatenate([F[:, [0, 1]], F[:, [1, 2]]])
    _, lab = connected_components(coo_matrix((np.ones(len(k)), (k[:, 0], k[:, 1])), (len(V), len(V))), directed=False)
    c = np.bincount(lab[F[:, 0]])
    f = F[np.isin(lab[F[:, 0]], np.argsort(-c)[:n])]
    u = np.unique(f)
    back = np.full(len(V), -1)
    back[u] = np.arange(len(u))
    return V[u], back[f]


def sewn(name, pattern):
    """Runs a pattern once, keeps the fallen cloth, gives it two sides and its bones."""
    def make(b, work, log):
        path = os.path.join(work, name + '_cloth.npz')
        if os.path.exists(path):
            z = np.load(path)
            P, F, D, A = z['P'], z['F'], z['D'], {k[2:]: z[k] for k in z.files if k.startswith('A_')}
        else:
            P, F, D, A = pattern(b, log)
            np.savez_compressed(path, P=P, F=F, D=D, **{'A_' + k: v for k, v in A.items()})
            log('cloth fallen:', len(D), 'points')
        W = np.zeros((len(D), 24))
        W[:] = hang(D, b, own(b['W'], 'Head', 'LeftHand', 'RightHand') < .3, F=F)
        V, F2 = sew.thick(D, F, A.pop('thick', None) if 'thick' in A else .004)
        two = lambda v: np.r_[v, v]
        s = dict(V=V, F=F2, W=np.vstack([W, W]), A={k: two(v) for k, v in A.items()} | {'in': np.r_[np.zeros(len(D)), np.ones(len(D))]})
        return with_more(s, name, b, D, F, W)
    return make


MORE = {}


def with_more(s, name, b, D, F, W):
    """Belts, ropes and buckles sit on the fallen cloth."""
    if name not in MORE:
        return s
    for V, T, w, tag in MORE[name](b, D, F, W):
        n = len(s['V'])
        s['V'], s['F'], s['W'] = np.vstack([s['V'], V]), np.vstack([s['F'], T + n]), np.vstack([s['W'], w])
        s['A'] = {k: np.r_[v, np.zeros(len(V))] for k, v in s['A'].items()}
        s['A'][tag] = np.r_[s['A'].get(tag, np.zeros(n)), np.ones(len(V))]
    return s


def ring(line, r, n=8, twist=0, flat=1.0, closed=True):
    """A rope or a strap along a closed line. flat: how much thinner it is across."""
    m = len(line)
    t = norm(np.roll(line, -1, 0) - np.roll(line, 1, 0))
    mid = line.mean(0)
    o = line - mid
    o[:, 1] = 0
    o = norm(o - t * (o * t).sum(1, keepdims=True))
    u = np.cross(t, o)
    a = np.arange(n) * 2 * np.pi / n
    V = np.concatenate([line + (np.cos(q) * r * flat) * o + (np.sin(q) * r) * u for q in a]).reshape(n, m, 3)
    F = []
    for i in range(n):
        j = (i + 1) % n
        k = np.arange(m)
        l = (k + 1) % m
        F += [np.stack([i * m + k, j * m + k, i * m + l], 1), np.stack([i * m + l, j * m + k, j * m + l], 1)]
    V, F = V.reshape(-1, 3), np.concatenate(F)
    c = V[F]
    if (np.cross(c[:, 1] - c[:, 0], c[:, 2] - c[:, 0]) * (c.mean(1) - np.repeat(line[None], 1, 0)[0][F[:, 0] % m])).sum() < 0:
        F = F[:, ::-1]
    return V, F


def round_waist(D, y, out, n=40, low=None):
    """The line the cloth makes at height y, pushed out."""
    q = D[(np.abs(D[:, 1] - y) < .012) & (np.abs(D[:, 0]) < .26)]
    c = np.array([0, y, q[:, 2].mean()])
    a = np.arctan2(q[:, 0], q[:, 2] - c[2])
    r = np.hypot(q[:, 0], q[:, 2] - c[2])
    t = np.arange(n) * 2 * np.pi / n
    near = [r[np.abs((a - k + np.pi) % (2 * np.pi) - np.pi) < .22] for k in t]
    R = np.array([w.max() if len(w) else np.nan for w in near])
    ok = ~np.isnan(R)                               # an open front: the belt goes straight across
    R = np.interp(np.arange(n), np.nonzero(ok)[0], R[ok], period=n)
    R = (np.roll(R, 1) + 2 * R + np.roll(R, -1)) / 4 + out
    dy = np.zeros(n) if low is None else low(t)
    return np.stack([np.sin(t) * R, y + dy, c[2] + np.cos(t) * R], 1)


# ---- the shirt he was born into this with ----

def pattern_shirt(b, log, hem=.70, ease=1.0, reach=.62, sleeve=(.080, .078, .073, .068), waist=.32, wild=1.0, frames=52):
    ys = np.arange(.56, 1.52, .02)
    S = trunk_sections(b, ys)
    S[:, 0] += ease * np.interp(ys, [.6, .9, 1.05, 1.25, 1.45], [.105, .060, .050, .045, 0])
    S[:, 1] += ease * np.interp(ys, [.6, .9, 1.05, 1.25, 1.45], [.095, .055, .045, .040, 0])
    up = own(b['W'], 'Spine', 'Spine01', 'LeftShoulder', 'RightShoulder', 'LeftArm', 'RightArm', 'neck') > .5
    far, arms = skin_far(b, up), arm_lines(b, reach)

    def field(p):
        d = sew.stack(p, ys, S)
        d = np.where(p[:, 1] > 1.46, np.maximum(d, p[:, 1] - 1.46), d)
        d = sew.smin(d, far(p) - .015, .02)
        for a in arms:
            d = sew.smin(d, sew.tube(p, a, sleeve), .03)
        return d

    def neck(v):
        x = np.abs(v[:, 0])
        return 1.452 - (v[:, 1] + .55 * v[:, 2]) - .16 * np.maximum(0, .066 - x) * step(-.02, .05, v[:, 2])      # round, lower in front

    def side(v):                                   # past the shoulders the neck does not count
        return np.where(np.abs(v[:, 0]) > .105, 1, neck(v))
    slit = lambda v: np.where((v[:, 2] > .02) & (v[:, 1] > 1.26), np.abs(v[:, 0]) - .030 * np.clip((v[:, 1] - 1.27) / .13, 0, 1), 1)
    low = lambda v: v[:, 1] - (hem + wild * (.014 * np.sin(v[:, 0] * 27 + 1) + .010 * np.sin(v[:, 2] * 41 + v[:, 0] * 13)))

    def ends(v):
        o = np.ones(len(v))
        for a in arms:
            s, d = sew.along(v, a)
            L = np.linalg.norm(np.diff(a, axis=0), axis=1).sum()
            o = np.where(d < .14, np.minimum(o, L - .004 - s), o)
        return o
    P, F = sew.mesh(field, ((-.66, hem - .04, -.30), (.66, 1.52, .32)), .012, (side, slit, low, ends))
    P, F = biggest(P, F)
    P, F = sew.even(P, F, .0125)
    log('pattern', len(P), 'points')
    belt = bump(P[:, 1], 1.035, .016) * (np.abs(P[:, 0]) < .26)
    D = sew.drape(P, F, (b['V'], b['F']), frames=frames, shrink=belt, tight=waist, mass=.20, stiff=9, bend=.12)
    s = np.min([sew.along(P, a)[0] - np.linalg.norm(np.diff(a, axis=0), axis=1).sum() + 9 * (sew.along(P, a)[1] > .14) for a in arms], 0)
    return P, F, D, {'y': P[:, 1], 'x': P[:, 0], 'cuff': np.where(s > 1, -1, s)}


def rope_belt(b, D, F, W):
    out = []
    for y, o in ((1.043, .0035), (1.026, .0045)):
        V, T = ring(round_waist(D, y, o, 44, lambda t: .004 * np.sin(t * 2 + y * 90)), .0078, 7)
        out.append((V, T, hang(V, dict(V=D, W=W), k=8), 'rope'))
    # the knot, and the two ends that hang from it
    k = round_waist(D, 1.034, .012, 44)[3]
    a = np.linspace(0, 2 * np.pi, 9)[:-1]
    V, T = ring(k + np.stack([.012 * np.cos(a), .012 * np.sin(a), .004 * np.sin(a * 2)], 1), .0085, 6)
    out.append((V, T, np.tile(np.eye(24)[JI['Hips']], (len(V), 1)), 'rope'))
    for dx, L in ((-.010, .15), (.012, .11)):
        n = 7
        t = np.linspace(0, 1, n)
        line = k + np.stack([dx * (1 + 1.4 * t), -.012 - L * t, .012 + .006 * np.sin(t * 5) + .016 * t], 1)
        r = .0068
        ang = np.arange(6) * 2 * np.pi / 6
        V = np.concatenate([line + r * (np.cos(q) * np.array([1., 0, 0]) + np.sin(q) * np.array([0, 0, 1.])) for q in ang]).reshape(6, n, 3)
        idx = np.arange(6 * n).reshape(6, n)
        T = []
        for i in range(6):
            j = (i + 1) % 6
            for q in range(n - 1):
                T += [(idx[i, q], idx[i, q + 1], idx[j, q]), (idx[j, q], idx[i, q + 1], idx[j, q + 1])]
        V = np.vstack([V.reshape(-1, 3), line[:1], line[-1:]])
        for i in range(6):
            j = (i + 1) % 6
            T += [(6 * n, idx[i, 0], idx[j, 0]), (6 * n + 1, idx[j, -1], idx[i, -1])]
        T = np.array(T)
        c = V[T]
        if (np.cross(c[:, 1] - c[:, 0], c[:, 2] - c[:, 0]) * (c.mean(1) - line.mean(0))).sum() < 0:
            T = T[:, ::-1]
        out.append((V, T, np.tile(np.eye(24)[JI['Hips']], (len(V), 1)), 'rope'))
    return out


MORE['shirt'] = rope_belt


def stains(q, c, k, L, a, b, much=1.0):
    k = np.clip(k, 0, 1)[..., None] * much
    return c * (1 - k) + (c * [.55, 1, 1] + [L * .45, a, b]) * k


def seam(q, c, d, wide=.0016, depth=.05, dash=None):
    """A sewn line where d = 0 (metres)."""
    k = np.exp(-(d / wide) ** 2)
    if dash is not None:
        k = k * (.45 + .55 * (np.sin(dash * 2 * np.pi / .012) > -.2))
    c[..., 0] -= depth * 2 * k
    q.lift -= .0025 * np.exp(-(d / (wide * 2.2)) ** 2)
    return c


def patch(q, c, at, size, turn=0., tone=(-.05, .004, .012)):
    """A square of another cloth, sewn by somebody in a hurry."""
    p = q.P - np.array(at)
    n = q.N
    front = (n * norm(np.array(at) * [1, 0, 1] - [0, 0, .01])).sum(-1) > .2
    u, v = p[..., 0] * np.cos(turn) + p[..., 1] * np.sin(turn), -p[..., 0] * np.sin(turn) + p[..., 1] * np.cos(turn)
    if abs(at[0]) > abs(at[2]):
        u = p[..., 2] * np.cos(turn) + p[..., 1] * np.sin(turn)
        v = -p[..., 2] * np.sin(turn) + p[..., 1] * np.cos(turn)
    d = np.maximum(np.abs(u) - size[0], np.abs(v) - size[1])
    k = step(.001, -.001, d) * front * (np.linalg.norm(p, axis=-1) < max(size) * 1.8)
    c[..., 0] += k * (tone[0] + .03 * noise(q.P, 300, 8))
    c[..., 1] += k * tone[1]
    c[..., 2] += k * tone[2]
    edge = np.exp(-(d / .0022) ** 2) * front * (np.linalg.norm(p, axis=-1) < max(size) * 1.8)
    tick = np.abs(((np.where(np.abs(u) * size[1] > np.abs(v) * size[0], v, u) / .010) % 1) - .5) < .16
    c[..., 0] -= edge * (.10 + .16 * tick)
    q.lift += .0016 * k
    return c


def paint_shirt(q, c):
    P, y = q.P, q.A['y']
    low, cuff = step(.86, .66, y), step(-.10, -.005, q.A['cuff'])
    mud = np.clip(fbm(P, 13, 21) * 1.5 + .5, 0, 1)
    c = stains(q, c, low * (.30 + .9 * mud) * .80, .42, .005, .018)
    c = stains(q, c, cuff * (.25 + .8 * mud) * .85, .40, .004, .016)
    c = stains(q, c, step(.66, .92, np.clip(fbm(P, 7, 33) * 1.5 + .5, 0, 1)) * .45, .60, .003, .018)                         # old sweat, old rain
    c = stains(q, c, step(1.36, 1.43, y) * (.35 + .5 * mud) * .6, .50, .004, .018)
    c = stains(q, c, step(.60, .80, np.clip(noise(P * [1, .55, 1] + [.31, 0, 0], 9, 41) * .5 + .5 - .9 * np.abs(q.x + .10) - .5 * np.abs(y - .95), 0, 1)) * .8, .27, .046, .026)        # not all of it is his
    c = seam(q, c, np.where(np.abs(q.x) > .09, np.abs(np.abs(q.x) - .205 - .10 * (y - 1.3)), 9) * (y > 1.16) + 9 * (y <= 1.16), .0022, .035)       # shoulders sewn low
    c = patch(q, c, (.085, .84, .16), (.030, .036), .12)
    c = patch(q, c, (-.10, 1.20, -.12), (.034, .028), -.2, (.03, .0, .006))
    inside = step(.5, .6, q.A['in']) * (1 - q.A.get('rope', 0))
    c[..., 0] *= 1 - .45 * inside * (1 - q.wide)
    rope = q.A.get('rope', np.zeros_like(y))
    tw = np.sin((q.x * 1.0 + q.y * 1.2 + q.z * .6) * 520)
    c[..., 0] += step(.4, .6, rope) * .07 * tw
    return c


LINEN = dict(L=.80, hue=(.001, .009), mottle=.045, grain=9, thread=.016, form=1.15, crease=.50, edge=(.04, .002, .010), rough=.92)
ROPE = dict(L=.44, hue=(.012, .046), mottle=.06, grain=60, thread=.03, form=.8, crease=.6, edge=(.10, .012, .05), rough=.9)


# ---- the dress of the women one meets ----

def pattern_gown(b, log, hem=.085, frames=58):
    """Gathered under the chest by a cord, wide enough to walk in. The sleeves stop under the elbow."""
    ys, top = np.arange(.02, 1.52, .02), np.arange(.88, 1.52, .02)
    T = trunk_sections(b, top)
    S = np.stack([np.interp(ys, top, T[:, i]) for i in range(3)], 1)
    S[:, 0] += np.interp(ys, [.05, .5, .92, 1.10, 1.25, 1.45], [.150, .115, .062, .032, .044, 0])
    S[:, 1] += np.interp(ys, [.05, .5, .92, 1.10, 1.25, 1.45], [.175, .135, .070, .036, .040, 0])
    up = own(b['W'], 'Spine', 'Spine01', 'LeftShoulder', 'RightShoulder', 'LeftArm', 'RightArm', 'neck') > .5
    far, arms = skin_far(b, up), arm_lines(b, .20)
    folds = lambda p: np.interp(p[:, 1], [.05, .7, 1.06], [.020, .013, 0]) * np.sin(13 * np.arctan2(p[:, 0], p[:, 2]) + 5 * p[:, 1])

    def field(p):
        d = sew.stack(p, ys, S, 2.15) + folds(p)
        d = np.where(p[:, 1] > 1.46, np.maximum(d, p[:, 1] - 1.46), d)
        d = sew.smin(d, far(p) - .013, .02)
        for a in arms:
            d = sew.smin(d, sew.tube(p, a, (.080, .086, .084, .074)), .03)
        return d

    def neck(v):
        x = np.abs(v[:, 0])
        return np.where(x > .115, 1, 1.432 - (v[:, 1] + .50 * v[:, 2]) - .20 * np.maximum(0, .082 - x) * step(-.02, .05, v[:, 2]))
    low = lambda v: v[:, 1] - (hem + .010 * np.sin(v[:, 0] * 31 + 1) + .008 * np.sin(v[:, 2] * 37 + v[:, 0] * 11))

    def ends(v):
        o = np.ones(len(v))
        for a in arms:
            s, d = sew.along(v, a)
            o = np.where(d < .15, np.minimum(o, np.linalg.norm(np.diff(a, axis=0), axis=1).sum() - .004 - s), o)
        return o
    P, F = sew.mesh(field, ((-.62, hem - .04, -.44), (.62, 1.50, .46)), .0125, (neck, low, ends))
    P, F = biggest(P, F)
    P, F = sew.even(P, F, .0135)
    log('pattern', len(P), 'points')
    cord = bump(P[:, 1], 1.125, .014) * (np.abs(P[:, 0]) < .24)
    cuff = np.max([bump(sew.along(P, a)[0], np.linalg.norm(np.diff(a, axis=0), axis=1).sum() - .035, .010) * (sew.along(P, a)[1] < .13) for a in arms], 0)
    D = sew.drape(P, F, (b['V'], b['F']), frames=frames, shrink=np.maximum(cord, cuff * .8), tight=.30, mass=.24, stiff=9, bend=.16)
    return P, F, D, {'y': P[:, 1], 'x': P[:, 0], 'cord': cord, 'cuff': cuff}


def paint_gown(q, c):
    P, y = q.P, q.A['y']
    mud = np.clip(fbm(P, 11, 71) * 1.5 + .5, 0, 1)
    c = stains(q, c, step(.52, .10, y + .10 * (mud - .5)) * (.45 + .75 * mud), .30, .010, .028)              # she has walked through all of it
    c = stains(q, c, step(.62, .90, mud) * .45, .55, .004, .018)
    c = stains(q, c, step(.62, .82, np.clip(noise(P * [1, .8, 1] + [.2, 0, 0], 8, 77) * .5 + .5 - 1.4 * np.abs(q.x - .05) - .7 * np.abs(y - .84), 0, 1)) * .6, .34, .020, .020)
    c[..., 0] -= .10 * q.A['cord'] + .06 * q.A['cuff']
    q.lift -= .002 * q.A['cord']
    c = patch(q, c, (-.12, .50, .27), (.036, .042), .1, (-.07, .002, .008))
    c[..., 0] *= 1 - .45 * step(.5, .6, q.A['in']) * (1 - q.wide)
    return c


FLAX = dict(L=.70, hue=(.002, .014), mottle=.05, grain=9, thread=.018, form=1.2, crease=.55, edge=(.05, .003, .012), rough=.93)


# ---- what is left of his trousers ----

def pattern_rags(b, log, hem=(.235, .285), wide=(.028, .034, .040), top=.985, tear=1.0, frames=46):
    ys = np.arange(.80, 1.10, .02)
    S = trunk_sections(b, ys)
    S[:, 0] += .020
    S[:, 1] += .020
    legs = []
    for s in ('Left', 'Right'):
        u, k, f = H(b, s + 'UpLeg'), H(b, s + 'Leg'), H(b, s + 'Foot')
        legs.append(np.array([u + [0, .03, .0], u * .5 + k * .5 + [0, 0, .006], k + [0, 0, .008], f * .55 + k * .45 + [0, 0, -.004], f + [0, -.03, -.004]]))
    skin = skin_far(b, own(b['W'], 'LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg', 'Hips') > .5)

    def field(p):
        d = np.maximum(sew.stack(p, ys, S), .86 - p[:, 1])
        for l in legs:
            d = sew.smin(d, sew.tube(p, l, (.098, .092, .078, .074, .078)), .022)
        return np.minimum(d, skin(p) - .012)
    zig = lambda v: tear * (.020 * np.sin(v[:, 0] * 60 + v[:, 2] * 25) + .024 * np.abs(np.sin(v[:, 0] * 23 - v[:, 2] * 37 + 1.7)) - .012)
    low = lambda v: v[:, 1] - np.where(v[:, 0] > 0, hem[0], hem[1]) - zig(v)
    # long tears that open from below
    rip = lambda v: np.minimum(np.where(v[:, 1] < .40, np.abs(v[:, 0] - .150) - .016 * np.clip((.40 - v[:, 1]) / .14, 0, 1) + (v[:, 2] < .02) * 1, 1),
                               np.where(v[:, 1] < .44, np.abs(v[:, 0] + .205) - .014 * np.clip((.44 - v[:, 1]) / .14, 0, 1) + (v[:, 2] > .05) * 1, 1)) if tear else np.ones(len(v))
    P, F = sew.mesh(field, ((-.36, min(hem) - .06, -.22), (.36, top + .04, .26)), .011, (lambda v: top - v[:, 1], low, rip))
    P, F = biggest(P, F)
    P, F = sew.even(P, F, .0115)
    log('pattern', len(P), 'points')
    belt = step(top - .03, top - .012, P[:, 1])
    D = sew.drape(P, F, (b['V'], b['F']), frames=frames, pin=belt, mass=.26, stiff=11, bend=.25)
    return P, F, D, {'y': P[:, 1], 'x': P[:, 0], 'z': P[:, 2]}


def paint_rags(q, c):
    P, y = q.P, q.A['y']
    mud = np.clip(fbm(P, 12, 51) * 1.5 + .5, 0, 1)
    c = stains(q, c, step(.62, .25, y) * (.35 + .8 * mud), .30, .010, .030)
    knee = bump(y, .50, .055) * step(.02, .05, q.z)
    c[..., 0] += knee * .07 * (1 + noise(P, 60, 3))
    c = seam(q, c, np.abs(np.abs(q.x) - .215 + .08 * (.9 - y)) + 9 * (np.abs(q.z - .01) > .05), .002, .05)
    c = patch(q, c, (.13, .56, .11), (.036, .044), .15, (.075, .004, .012))
    c = patch(q, c, (-.12, .70, -.10), (.040, .034), -.1, (-.07, .0, -.012))
    c = stains(q, c, step(.70, .86, np.clip(noise(P, 10, 61) * .5 + .5, 0, 1)) * .7, .20, .030, .018)
    c[..., 0] += .05 * np.sin((q.P[..., 1] + .25 * q.P[..., 0]) * 2 * np.pi / .034) * .20              # a weave of two wools
    c[..., 0] *= 1 - .45 * step(.5, .6, q.A['in']) * (1 - q.wide)
    return c


WOOL = dict(L=.40, hue=(.008, .026), mottle=.055, grain=11, thread=.022, form=1.1, crease=.5, edge=(.10, .008, .034), rough=.95)

PIECES = {
    'body': dict(make=make_body, tris=3000, page=512, closed=True, sharp=180, what=what_body, extra=paint_skin, parts=parts_body, radii=(.006, .018, .05),
                 look={'skin': dict(L=.665, hue=(.022, .038), mottle=.035, grain=26, thread=0, form=1.0, crease=.45, edge=(.03, .026, .034), rough=.60), 'eye': dict(L=.7, hue=(0, .01), mottle=0, thread=0, form=0, crease=0, rough=.3)}),
    'hair_short': hair_piece('short', 900), 'hair_mane': hair_piece('mane', 1100), 'hair_tied': hair_piece('tied', 900), 'hair_ring': hair_piece('ring', 800),
    'beard': hair_piece('beard', 420), 'beard_long': hair_piece('long_beard', 520),
    'shirt': dict(make=sewn('shirt', pattern_shirt), tris=2300, page=512, what=lambda q: {'linen': 1, 'rope': step(.4, .6, q.A['rope'])}, look={'linen': LINEN, 'rope': ROPE}, extra=paint_shirt, around=lambda b, w: [b], skin=.016, off=.003),
    'gown': dict(make=sewn('gown', pattern_gown), tris=2300, page=512, what=lambda q: {'flax': 1}, look={'flax': FLAX}, extra=paint_gown, around=lambda b, w: [b], skin=.016, off=.003),
    'rags': dict(make=sewn('rags', pattern_rags), tris=1500, page=512, what=lambda q: {'wool': 1}, look={'wool': WOOL}, extra=paint_rags, around=lambda b, w: [b], skin=.016, off=.003),
}


# ---- what can be found ----

def net(P, n, m):
    """Faces of a tube of n columns and m rows, point k = row * n + column."""
    T = []
    for r in range(m - 1):
        for i in range(n):
            j = (i + 1) % n
            a, b, c, d = r * n + i, r * n + j, (r + 1) * n + i, (r + 1) * n + j
            T += [(a, c, b), (b, c, d)] if (i + r) % 2 else [(a, c, d), (a, d, b)]
    return np.array(T)


def found(b, name, mesh):
    """A garment made before, to lay another one on it."""
    from chars_glb import Glb
    g = Glb(os.path.join(b['out'], name + '.glb'))
    p = next(m for m in g.j['meshes'] if m['name'] == mesh)['primitives'][0]
    return g.acc(p['attributes']['POSITION']).astype(float), g.acc(p['indices']).reshape(-1, 3).astype(int)


def pattern_mantle(b, log, long=.255, n=132, m=26, frames=46):
    """A round of heavy wool with a hole for the head."""
    t = np.arange(n) * 2 * np.pi / n
    rows = np.r_[np.linspace(-.036, 0, 4), np.linspace(0, 1, m)[1:]]
    P = []
    for k in rows:
        if k <= 0:
            r, y = .094 + .30 * k, 1.478 - k
            s = np.full(n, k)
        else:
            s = k * (long + .028 * np.cos(2 * t) + .010 * np.sin(5 * t + 1) + .007 * np.sin(11 * t))
            r, y = .094 + s * .99, 1.478 - .06 * s
        P.append(np.stack([np.sin(t) * r, np.broadcast_to(y, n), .004 + np.cos(t) * r], 1))
    P = np.concatenate(P)
    F = net(P, n, len(rows))
    c = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    if c[-n:, 1].mean() < 0:
        F = F[:, ::-1]
    coat = found(b, 'coat', 'coat')
    pin = np.repeat(rows <= .02, n).astype(float)
    D = sew.drape(P, F, (b['V'], b['F']), frames=frames, pin=pin, mass=.42, stiff=16, bend=1.3, more=(coat,), gap=.008)
    log('pattern', len(P), 'points')
    s = np.repeat(np.maximum(rows, 0), n)
    return P, F, D, {'s': s, 't': np.tile(np.cos(t), len(rows)), 'u': np.tile(np.sin(t), len(rows))}


def paint_mantle(q, c):
    P, s = q.P, q.A['s']
    mud = np.clip(fbm(P, 15, 71) * 1.5 + .5, 0, 1)
    c[..., 0] += .05 * step(.80, 1, s) * (1 + noise(P, 90, 2))
    c = seam(q, c, (s - .86) * .25, .0022, .045, None)
    c = stains(q, c, step(.62, 1, s) * (.2 + .8 * mud) * .7, .36, .010, .026)
    c[..., 0] *= 1 - .45 * step(.5, .6, q.A['in']) * (1 - q.wide)
    return c


def legs_field(b, r, ease=.02, top=1.10):
    """Two tubes that leave the hips. r: radius at the hip, mid thigh, knee, mid shin, ankle."""
    ys = np.arange(.80, 1.10, .02)
    S = trunk_sections(b, ys)
    S[:, :2] += ease
    legs = []
    for s in ('Left', 'Right'):
        u, k, f = H(b, s + 'UpLeg'), H(b, s + 'Leg'), H(b, s + 'Foot')
        legs.append(np.array([u + [0, .03, .0], u * .5 + k * .5 + [0, 0, .006], k + [0, 0, .008], f * .55 + k * .45 + [0, 0, -.004], f + [0, -.03, -.004]]))

    def field(p):
        d = np.maximum(sew.stack(p, ys, S), .86 - p[:, 1])
        for l in legs:
            d = sew.smin(d, sew.tube(p, l, r), .022)
        return d
    return field


THIGHS = ('LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg', 'Hips')


def pattern_breeches(b, log, top=.985, hem=.385, frames=42):
    f, skin = legs_field(b, (.104, .100, .090, .066, .060), .026), skin_far(b, own(b['W'], *THIGHS) > .5)
    field = lambda p: np.minimum(f(p), skin(p) - .008)
    P, F = sew.mesh(field, ((-.36, hem - .04, -.22), (.36, top + .04, .26)), .011, (lambda v: top - v[:, 1], lambda v: v[:, 1] - hem))
    P, F = biggest(P, F)
    P, F = sew.even(P, F, .0125)
    log('pattern', len(P), 'points')
    pin = np.maximum(step(top - .03, top - .012, P[:, 1]), step(hem + .03, hem + .012, P[:, 1]))
    D = sew.drape(P, F, (b['V'], b['F']), frames=frames, pin=pin, mass=.30, stiff=11, bend=.35)
    return P, F, D, {'y': P[:, 1]}


def paint_breeches(q, c):
    P, y = q.P, q.A['y']
    mud = np.clip(fbm(P, 12, 81) * 1.5 + .5, 0, 1)
    knee = bump(y, .50, .05) * step(.02, .05, q.z)
    c[..., 0] += knee * .06 * (1 + noise(P, 60, 3))
    c = stains(q, c, step(.56, .40, y) * (.25 + .8 * mud) * .7, .32, .010, .026)
    c = seam(q, c, np.abs(np.abs(q.x) - .215 + .08 * (.9 - y)) + 9 * (np.abs(q.z - .01) > .05), .002, .05)
    c[..., 0] *= 1 - .45 * step(.5, .6, q.A['in']) * (1 - q.wide)
    return c


def pattern_hose(b, log, top=.985, frames=30):
    """Woollen hose, strips of linen wound from the ankle to the knee, shoes of soft leather."""
    f = legs_field(b, (.097, .088, .070, .062, .052), .018)
    skin = skin_far(b, own(b['W'], *THIGHS) > .5)
    foot = skin_far(b, own(b['W'], 'LeftFoot', 'RightFoot', 'LeftToeBase', 'RightToeBase', 'LeftLeg', 'RightLeg') > .5)

    def field(p):
        d = np.minimum(np.maximum(f(p), .115 - p[:, 1]), skin(p) - .007)
        return sew.smin(d, np.maximum(np.maximum(foot(p) - .0105, p[:, 1] - .125), -.004 - p[:, 1]), .012)
    P, F = sew.mesh(field, ((-.38, -.02, -.22), (.38, top + .04, .30)), .010, (lambda v: top - v[:, 1],))
    P, F = biggest(P, F)
    P, F = sew.even(P, F, .0115)
    log('pattern', len(P), 'points')
    pin = np.maximum(step(top - .03, top - .012, P[:, 1]), step(.46, .42, P[:, 1]))
    D = sew.drape(P, F, (b['V'], b['F']), frames=frames, pin=pin, mass=.24, stiff=12, bend=.25)
    return P, F, D, {'y': P[:, 1]}


def what_hose(q):
    y = q.A['y']
    return {'wool': 1, 'wrap': step(.108, .116, y) * step(.432, .424, y + .010 * np.sin(q.x * 90)), 'shoe': step(.118, .110, y)}


def paint_hose(q, c):
    P, y = q.P, q.A['y']
    W, side = q.W, np.where(q.x > 0, 1, -1)
    ang = np.arctan2(q.x - side * .155, q.z - .01) * side
    turn = (y / .046 + ang / (2 * np.pi) + .35 * np.sin(ang + y * 20) * .12) % 1                  # one strip, wound upwards
    edge = np.minimum(turn, 1 - turn) * .046
    c[..., 0] -= W['wrap'] * (.17 * np.exp(-(edge / .0030) ** 2) + .05 * (turn - .5))
    q.lift += W['wrap'] * (.0030 * turn - .0035 * np.exp(-(edge / .0026) ** 2))
    mud = np.clip(fbm(P, 14, 91) * 1.5 + .5, 0, 1)
    c = stains(q, c, step(.36, .08, y) * (.25 + .85 * mud) * .85 * (1 - .6 * W['shoe']), .27, .008, .020)
    c = stains(q, c, step(.62, .82, np.clip(noise(P, 9, 92) * .5 + .5, 0, 1)) * .5, .30, .008, .022)
    c = seam(q, c, (y - .112) + 9 * (W['shoe'] < .01), .0024, .10)
    sole = np.abs(P[..., 1] - .010) + 9 * (W['shoe'] < .5)
    c = seam(q, c, sole, .0030, .10)
    c[..., 0] *= 1 - .45 * step(.5, .6, q.A['in']) * (1 - q.wide)
    return c


def pattern_jerkin(b, log, hem=.765, frames=40):
    """Thick leather without sleeves, over the shirt, held by a belt."""
    ys = np.arange(.70, 1.52, .02)
    S = trunk_sections(b, ys)
    S[:, 0] += np.interp(ys, [.7, .9, 1.05, 1.25, 1.45], [.100, .070, .058, .052, .010])
    S[:, 1] += np.interp(ys, [.7, .9, 1.05, 1.25, 1.45], [.090, .066, .054, .050, .012])
    up = own(b['W'], 'Spine', 'Spine01', 'LeftShoulder', 'RightShoulder', 'neck') > .5
    far, arms = skin_far(b, up), arm_lines(b, .3)

    def field(p):
        d = sew.stack(p, ys, S)
        d = np.where(p[:, 1] > 1.46, np.maximum(d, p[:, 1] - 1.46), d)
        d = sew.smin(d, far(p) - .026, .02)
        for a in arms:                              # room for the shoulder under it
            d = sew.smin(d, sew.tube(p, a[:2], (.100, .104)), .03)
        return d
    A = [H(b, s + 'Arm') + [0, -.035, .015] for s in ('Left', 'Right')]
    hole = lambda v: np.min([np.hypot((v[:, 1] - a[1]) / 1.18, v[:, 2] - a[2]) - .098 + 9 * (v[:, 0] * a[0] < .150 * abs(a[0])) for a in A], 0)
    out = lambda v: np.where(np.abs(v[:, 0]) > .150, hole(v), 1)
    cap = lambda v: .235 - np.abs(v[:, 0])
    neck = lambda v: np.where(np.abs(v[:, 0]) > .115, 1, 1.442 - (v[:, 1] + .5 * v[:, 2]) - .10 * np.maximum(0, .075 - np.abs(v[:, 0])) * step(-.02, .05, v[:, 2]))
    front = lambda v: np.where(v[:, 2] > .02, np.abs(v[:, 0]) - np.where(v[:, 1] > 1.10, .30 * np.clip(v[:, 1] - 1.22, 0, 1), .16 * np.clip(.93 - v[:, 1], 0, 1)), 1)
    low = lambda v: v[:, 1] - hem - .006 * np.sin(v[:, 0] * 23 + 2)
    P, F = sew.mesh(field, ((-.34, hem - .03, -.30), (.34, 1.52, .32)), .012, (out, cap, neck, front, low))
    P, F = biggest(P, F)
    P, F = sew.even(P, F, .0135)
    log('pattern', len(P), 'points')
    z = np.load(os.path.join(b['work'], 'shirt_cloth.npz'))
    belt = bump(P[:, 1], 1.035, .018)
    D = sew.drape(P, F, (b['V'], b['F']), frames=frames, shrink=belt, tight=.20, mass=.55, stiff=26, bend=5, more=((z['D'], z['F']),), gap=.005)
    return P, F, D, {'y': P[:, 1], 'x': P[:, 0], 'thick': np.full(len(P), .0065)[:, None]}


def leather_belt(b, D, F, W):
    out = []
    line = round_waist(D, 1.034, .004, 56)
    V, T = ring(line, .0185, 8, 0, .32)
    out.append((V, T, hang(V, dict(V=D, W=W), k=8), 'belt'))
    k = line[1] + [0, 0, .008]                      # the buckle, and the tongue that hangs beside it
    a = np.linspace(0, 2 * np.pi, 13)[:-1]
    sq = np.maximum(np.abs(np.cos(a)), np.abs(np.sin(a)))
    V, T = ring(k + np.stack([.021 * np.cos(a) / sq, .024 * np.sin(a) / sq, 0 * a], 1), .0042, 6)
    out.append((V, T, np.tile(np.eye(24)[JI['Hips']], (len(V), 1)), 'buckle'))
    n, L = 6, .15
    t = np.linspace(0, 1, n)
    x = np.stack([k[0] - .040 - .016 * t, k[1] - .006 - L * t, k[2] - .004 + .020 * t], 1)
    w = np.where(t > .95, .004, .0125)[:, None] * [1, .1, 0]
    f = np.array([0, 0, .0022])
    V = np.concatenate([x - w + f, x + w + f, x + w - f, x - w - f])
    T = []
    for i in range(4):
        j = (i + 1) % 4
        for r in range(n - 1):
            T += [(i * n + r, i * n + r + 1, j * n + r), (j * n + r, i * n + r + 1, j * n + r + 1)]
    T = np.array(T)
    c = V[T]
    if (np.cross(c[:, 1] - c[:, 0], c[:, 2] - c[:, 0]) * (c.mean(1) - V.mean(0)))[:, 2].sum() < 0:
        T = T[:, ::-1]
    out.append((V, T, np.tile(np.eye(24)[JI['Hips']], (len(V), 1)), 'belt'))
    return out


MORE['jerkin'] = leather_belt


def what_jerkin(q):
    return {'hide': 1, 'belt': step(.4, .6, q.A['belt']), 'iron': step(.4, .6, q.A['buckle'])}


def paint_jerkin(q, c):
    P, y, x = q.P, q.A['y'], q.A['x']
    hide = q.W['hide']
    # panels sewn together, holes for the lace, and the lace
    c = seam(q, c, np.abs(np.abs(q.x) - .155 - .02 * np.sin(y * 9)) + 9 * (hide < .5) + 9 * (y > 1.30), .0024, .09, y)
    c = seam(q, c, np.abs(np.abs(q.x) - .030) + 9 * (hide < .5) + 9 * (q.z < .03), .0022, .07, y)
    c = seam(q, c, (y - .785) + 9 * (hide < .5), .0022, .07, q.x + q.z)
    wear = np.clip(fbm(P, 20, 101) * 1.6 + .5, 0, 1)
    c[..., 0] += hide * .07 * step(.62, .9, wear)
    c = stains(q, c, hide * step(.95, .78, y) * (.3 + .7 * wear) * .6, .20, .012, .022)
    # laced shut from the chest to the belt
    way = (y - 1.06) / .034
    zig = np.abs(np.abs((way % 2) - 1) - (q.x / .030 + 1) / 2) * .045
    lace = (hide > .5) & (q.z > .03) & (y > 1.07) & (y < 1.235) & (np.abs(q.x) < .034)
    c = seam(q, c, np.where(lace, zig, 9), .0030, -.11)
    c = seam(q, c, q.x + 9 * ((hide < .5) | (q.z < .03) | (y > 1.23)), .0022, .10)
    cut = np.abs(q.x * .8 + (y - 1.18)) + 9 * (np.abs(q.x + .10) > .055) + 9 * (q.z < .02)             # somebody has tried
    c = seam(q, c, cut + 9 * (hide < .5), .0030, .13)
    c[..., 0] *= 1 - .5 * step(.5, .6, q.A['in']) * (1 - np.clip(q.A['belt'] + q.A['buckle'], 0, 1)) * (1 - q.wide)
    return c


DYED = dict(L=.405, hue=(-.002, -.0165), mottle=.045, grain=12, thread=.018, form=1.15, crease=.5, edge=(.09, -.002, -.010), rough=.95)
HEAVY = dict(L=.375, hue=(.004, .012), mottle=.05, grain=10, thread=.022, form=1.2, crease=.5, edge=(.10, .005, .020), rough=.96)
OCHRE = dict(L=.42, hue=(.010, .040), mottle=.05, grain=11, thread=.020, form=1.1, crease=.5, edge=(.09, .008, .034), rough=.95)
STRIPS = dict(L=.62, hue=(.005, .028), mottle=.05, grain=16, thread=.02, form=1.0, crease=.5, edge=(.05, .004, .022), rough=.93)
HIDE = dict(L=.345, hue=(.020, .036), mottle=.05, grain=18, thread=0, form=1.15, crease=.55, edge=(.17, .018, .046), rough=.62)
SHOE = dict(L=.27, hue=(.012, .022), mottle=.05, grain=22, thread=0, form=1.0, crease=.5, edge=(.12, .012, .026), rough=.6)
STRAP = dict(L=.30, hue=(.018, .032), mottle=.05, grain=30, thread=0, form=.8, crease=.5, edge=(.20, .018, .045), rough=.55)
IRON = dict(L=.46, hue=(.000, .004), mottle=.08, grain=60, thread=0, form=.8, crease=.5, edge=(.20, .0, .006), rough=.45, metal=1)

PIECES.update({
    'mantle': dict(make=sewn('mantle', pattern_mantle), sleeves=False, tris=900, page=512, what=lambda q: {'wool': 1}, look={'wool': HEAVY}, extra=paint_mantle, around=lambda b, w: [b], skin=.016),
    'breeches': dict(make=sewn('breeches', pattern_breeches), tris=1000, page=512, what=lambda q: {'wool': 1}, look={'wool': DYED}, extra=paint_breeches, around=lambda b, w: [b], skin=.016, off=.003),
    'hose': dict(make=sewn('hose', pattern_hose), tris=1900, page=512, what=what_hose, look={'wool': OCHRE, 'wrap': STRIPS, 'shoe': SHOE}, extra=paint_hose, around=lambda b, w: [b], skin=.012, off=.002),
    'jerkin': dict(make=sewn('jerkin', pattern_jerkin), sleeves=False, tris=1900, page=512, what=what_jerkin, look={'hide': HIDE, 'belt': STRAP, 'iron': IRON}, extra=paint_jerkin, around=lambda b, w: [b], skin=.012),
})

BODY = {}


def _load(path, first=load_body):
    b = first(path)
    BODY.update(b)
    return b


load_body = _load
_paint_skin = paint_skin


def paint_skin(q, c):
    e = BODY['eyes']['V']
    q.eyes = np.array([np.abs(e[:, 0]).mean(), e[:, 1].mean(), e[:, 2].mean()])
    return _paint_skin(q, c)


PIECES['body']['extra'] = paint_skin


def paint_flayed(q, c):
    BODY['names'] = JI
    return wf.painter(BODY)(q, c)


PIECES['flayed'] = {**PIECES['body'], 'shape': 'body', 'extra': paint_flayed}
