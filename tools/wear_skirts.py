#!/usr/bin/env python3
"""What the women who go over the strand have on: the gown of the others, cut at the middle of the leg and hitched up on one side, linen sleeves turned up above the elbow,
an apron, a kerchief knotted behind, and a round leather bag that hangs from the left hand.

    python3 tools/wear_skirts.py [public/assets/wear] [WORK_DIR]        writes skirts.glb there

Two meshes on one page: `skirts` is the wool and the leather, `linen` everything that was white. Each has its own dye (src/data/wear.js, picker). `locks` is what one sees of her hair, on the page of hair_mane.
It is cut out of gown.glb: the folds are the ones that took so long to fall. What the hem has lost leaves room on the page for the rest."""
import io, os, sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, gaussian_filter1d
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import wear_over as wo
from chars_glb import JI, SI, Glb, norm, rest_world
from wear_build import export, fbm

HERE = os.path.dirname(os.path.abspath(__file__)); OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '..', 'public', 'assets', 'wear'); S = 1024
lin = lambda *c: np.array(c, float)
# the page: what is new lies where the inside of the gown was. x, y, width, height in dots of 1024
ISLES = dict(apron=(8, 8, 316, 416), scarf=(340, 8, 400, 168), tail=(752, 8, 96, 168), cuff=(340, 192, 256, 56), bag=(612, 192, 236, 220), cord=(340, 264, 256, 24), black=(872, 24, 24, 24), belt=(340, 304, 256, 56))
HEM, SIDE = .352, .118                                                                # metres from the ground, and how much higher on the side where it is tucked into the belt


def uv(n, a, b):
    x, y, w, h = ISLES[n]; return np.stack(np.broadcast_arrays((x + 3 + np.asarray(a, float) * (w - 6)) / S, (y + 3 + np.asarray(b, float) * (h - 6)) / S), -1)


# ---- what is there already ----

class Part:
    """corners with everything that goes with them, and faces"""
    def __init__(self): self.P, self.N, self.U, self.W, self.seg, self.F, self.n = [], [], [], [], [], [], 0
    def add(self, P, N, U, W, seg, F):
        P = np.asarray(P, float).reshape(-1, 3); k = len(P); self.P.append(P); self.N.append(np.asarray(N, float).reshape(-1, 3)); self.U.append(np.asarray(U, float).reshape(-1, 2)); self.W.append(np.broadcast_to(W, (k, 24)).copy())
        self.seg.append(np.broadcast_to(seg, (k,)).astype(float)); self.F.append(np.asarray(F, int).reshape(-1, 3) + self.n); self.n += k
    def soup(self): c = np.concatenate; return dict(pos=c(self.P), nrm=c(self.N), uv=c(self.U), W=c(self.W), seg=c(self.seg), cap=np.zeros(self.n), idx=c(self.F))


def mesh(file, name):
    g = Glb(os.path.join(OUT, file + '.glb')); p = next(m for m in g.j['meshes'] if m['name'] == name)['primitives'][0]; a = p['attributes']; P = g.acc(a['POSITION']).astype(float); J, w, W = g.acc(a['JOINTS_0']).astype(int), g.acc(a['WEIGHTS_0']).astype(float), np.zeros((len(P), 24)); np.add.at(W, (np.arange(len(P))[:, None], J), w)
    return P, norm(g.acc(a['NORMAL']).astype(float)), g.acc(a['TEXCOORD_0']).astype(float), W, np.round(g.acc(a['_SEG']).ravel()).astype(int), g.acc(p['indices']).reshape(-1, 3).astype(int)


def clip(M, seg, F, d):
    """keeps what is on the good side of d (one number per corner), and cuts the faces that cross it"""
    M, seg, d, out, new = [*M], [*seg], [*d], [], {}
    def mid(i, j):
        k = (min(i, j), max(i, j))
        if k not in new: t = d[i] / (d[i] - d[j]); new[k] = len(M); M.append(M[i] + (M[j] - M[i]) * t); seg.append(seg[i] if d[i] > 0 else seg[j]); d.append(0.)
        return new[k]
    for f in F:
        on = [d[i] >= 0 for i in f]; n = sum(on)
        if n == 3: out.append(tuple(f))
        elif n:
            k = on.index(n == 1); a, b, c = f[k], f[(k + 1) % 3], f[(k + 2) % 3]
            if n == 1: out.append((a, mid(a, b), mid(a, c)))
            else: x, y = mid(b, a), mid(c, a); out += [(b, c, x), (c, y, x)]
    used = np.unique(np.array(out)); back = np.full(len(M), -1); back[used] = np.arange(len(used)); return np.array(M)[used], np.array(seg)[used], back[np.array(out)]


def hem(x, z):
    """how high the wool ends, all round: it has been cut with something that was not made for it, and one side is in the belt"""
    a = np.arctan2(x, z); return HEM + .016 * np.sin(3 * a + .7) + .012 * np.sin(8 * a + 2.1) + .007 * np.sin(17 * a) + SIDE * np.exp(-((a - 1.25) / .62) ** 2)


# ---- what is new ----

def ways(R, P, F, c, d):
    """how far the cloth is from c along each d, at most: the last fold one goes through"""
    A, B, C = (P[F[:, i]] for i in range(3)); e1, e2 = B - A, C - A; out = np.zeros(len(d))
    for i, (o, v) in enumerate(zip(c, d)):
        h = np.cross(v, e2); det = (e1 * h).sum(1); ok = abs(det) > 1e-12; inv = np.where(ok, 1 / np.where(ok, det, 1), 0); s = o - A; u = (s * h).sum(1) * inv; q = np.cross(s, e1); w = (v * q).sum(1) * inv; t = (e2 * q).sum(1) * inv; m = ok & (u >= -1e-6) & (w >= -1e-6) & (u + w <= 1 + 1e-6) & (t > 0); out[i] = t[m].max() if m.any() else 0
    return out


def normals(G, closed=False):
    """of a sheet of points (rows, columns)"""
    e = np.gradient(G, axis=0); a = np.gradient(G, axis=1)
    if closed: a[:, 0] = a[:, -1] = (G[:, 1] - G[:, -2]) / 2
    return norm(np.cross(a, e))


def quads(m, n, turn=False): f = np.array([q for i in range(m - 1) for j in range(n - 1) for q in ((i * n + j, (i + 1) * n + j, i * n + j + 1), (i * n + j + 1, (i + 1) * n + j, (i + 1) * n + j + 1))]); return f[:, ::-1] if turn else f


def sheet(part, G, n, W, seg, closed=False, out=None):
    """a grid of points with its island. out: a point it must look away from"""
    m, k = G.shape[:2]; N = normals(G, closed); F = quads(m, k); c = G.reshape(-1, 3)[F]; g = np.cross(c[:, 1] - c[:, 0], c[:, 2] - c[:, 0]); away = c.mean(1) - (out if out is not None else G.reshape(-1, 3).mean(0))
    if (g * away).sum() < 0: F = F[:, ::-1]
    if (N.reshape(-1, 3) * (G.reshape(-1, 3) - (out if out is not None else G.reshape(-1, 3).mean(0)))).sum() < 0: N = -N
    a, b = np.meshgrid(np.linspace(0, 1, k), np.linspace(0, 1, m)); part.add(G, N, uv(n, a, b), W if np.ndim(W) == 1 else W.reshape(-1, 24), seg if np.ndim(seg) == 0 else seg.ravel(), F)


def tube(part, path, r, n, W, seg, sides=8, closed=False, up=lin(0, 1, 0)):
    P = np.asarray(path, float); t = norm(np.gradient(P, axis=0)); t = t if not closed else norm(np.roll(P[:-1], -1, 0) - np.roll(P[:-1], 1, 0))[[*range(len(P) - 1), 0]]; s = norm(np.cross(t, up) + 1e-6); q = np.cross(s, t); a = np.linspace(0, 2 * np.pi, sides + 1); r = np.broadcast_to(np.asarray(r, float), (len(P),))
    G = P[:, None] + r[:, None, None] * (np.cos(a)[None, :, None] * s[:, None] + np.sin(a)[None, :, None] * q[:, None]); N = norm(G - P[:, None]); F = quads(len(P), sides + 1); V = G.reshape(-1, 3); g = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    if (g * N.reshape(-1, 3)[F[:, 0]]).sum() < 0: F = F[:, ::-1]
    x, y = np.meshgrid(np.linspace(0, 1, sides + 1), np.linspace(0, 1, len(P))); part.add(G, N, uv(n, y, x), W, seg, F)


def one(name): w = np.zeros(24); w[JI[name]] = 1; return w


def make():
    P, N, U, W, seg, F = mesh('gown', 'gown'); inner = U[F][..., 1].mean(1) < .42; rot, at, _ = rest_world(Glb(os.path.join(OUT, '..', 'chars', 'hero.glb'))); M = np.concatenate([P, N, U, W], 1); wool, linen = Part(), Part()
    un = lambda M: (M[:, :3], norm(M[:, 3:6]), M[:, 6:8], M[:, 8:]); dark = uv('black', .5, .5)
    # sleeves: beyond a line that goes down from the top of the shoulder
    arm = (P[F][..., 1].min(1) > 1.08) & (abs(P[F][..., 0]).max(1) > .16); x = abs(P[:, 0]) - .186
    for faces, d, part, inside in ((F[arm & ~inner], x, linen, False), (F[arm & ~inner], -x, wool, False), (F[~arm & ~inner], P[:, 1] - hem(P[:, 0], P[:, 2]), wool, False), (F[inner & ~arm], P[:, 1] - hem(P[:, 0], P[:, 2]) - .004, wool, True), (F[inner & arm], np.ones(len(P)), wool, True)):
        m, s, f = clip(M, seg, faces, d); p, n, u, w = un(m); part.add(p, n, np.broadcast_to(dark, u.shape) if inside else u, w, s, f)
    skin_ = cKDTree(P[np.unique(F[~inner])]); own = np.unique(F[~inner])
    def like(G, k=5): d, i = skin_.query(G.reshape(-1, 3), k=k); q = 1 / (d + .004); q /= q.sum(1, keepdims=True); return (W[own][i] * q[..., None]).sum(1).reshape(*G.shape[:-1], 24), seg[own][i[:, 0]].reshape(G.shape[:-1])
    # the apron, on the folds that are in front
    a = np.radians(np.linspace(-58, 58, 17)); y = np.linspace(1.098, .452, 12); A, Y = np.meshgrid(a, y); low = .012 * np.sin(5 * a + .4) + .02 * np.sin(2 * a - 1); Y = Y + ((1.098 - Y) / .646) ** 2 * low; c = np.stack([A * 0, Y, A * 0 + .012], -1); v = np.stack([np.sin(A), A * 0, np.cos(A)], -1)
    R = ways(None, P, F[~inner & ~arm], c.reshape(-1, 3), v.reshape(-1, 3)).reshape(A.shape); R = np.where(R < .05, np.median(R, 1, keepdims=True), R); R = np.maximum(gaussian_filter(R, (.7, 1.3)), R - .002) + .008; R[0] = R[0] * .4 + (R[1] - .004) * .6; G = c + v * R[..., None]; w, s = like(G); sheet(linen, G, 'apron', w, s, out=lin(0, .75, -.1))
    # the belt over both, and the end of it
    a = np.linspace(-np.pi, np.pi, 33); r = {}
    for k, yy in enumerate((1.118, 1.108, 1.080, 1.070)): v = np.stack([np.sin(a), a * 0, np.cos(a)], -1); q = ways(None, P, F[~inner & ~arm], np.broadcast_to(lin(0, yy, .012), v.shape), v); q = np.where(q < .05, np.median(q), q); q[:-1] = np.maximum(gaussian_filter1d(q[:-1], 1.2, mode='wrap'), q[:-1] - .003); q[-1] = q[0]; r[k] = lin(0, yy, .012) + v * (q + (.007, .016, .016, .007)[k])[:, None]
    G = np.stack([r[k] for k in range(4)]); w, s = like(G); sheet(wool, G, 'belt', w, s, closed=True, out=lin(0, 1.09, .012))
    # the sleeves are turned up: a roll of linen round each arm, where the cloth ends
    for side in ('Left', 'Right'):
        a0, a1 = at[JI[side + 'Arm']], at[JI[side + 'ForeArm']]; d = norm(a1 - a0); k = lin(1, 0, 0) * np.sign(a0[0]); q = P[own]; q = q[(q[:, 0] * k[0] > .22) & (q[:, 1] > 1.05)]; t = (q - a0) @ d; mid = a0 + d * (np.linalg.norm(a1 - a0) * .97); u = norm(np.cross(d, lin(0, 0, 1))); v = np.cross(d, u); near = q[abs(t - (mid - a0) @ d) < .045]; rr = np.median(np.linalg.norm((near - mid) - ((near - mid) @ d)[:, None] * d, axis=1)) if len(near) > 5 else .07
        b = np.linspace(0, 2 * np.pi, 13); ring = mid + (np.cos(b)[:, None] * u + np.sin(b)[:, None] * v) * (np.clip(rr, .058, .078) + .004 * np.sin(3 * b + 1))[:, None]; ring[-1] = ring[0]; w = W[own][skin_.query(mid + d * -.03, k=12)[1]].mean(0); tube(linen, ring, .0165 + .004 * np.sin(b * 2), 'cuff', w / w.sum(), SI['arm' + side[0]], 6, True, d)
    # the kerchief: from the brow to the nape, close to the head. What hair there is above its edge is not there any more
    V = mesh('body', 'head')[0]; h = at[JI['Head']]; c = lin(np.median(V[V[:, 1] > 1.6][:, 0]), 1.640, .012); up = norm(lin(0, 1, -.52)); front = norm(lin(0, 0, 1) - up * up[2]); side = np.cross(up, front); t = np.linspace(-np.pi, np.pi, 25); rows = np.radians([90, 68, 48, 30, 14, 2, -5])
    q = V - c; far = np.linalg.norm(q, axis=1); G = np.zeros((len(rows), len(t), 3))
    for i, e in enumerate(rows):
        D = np.cos(e) * (np.sin(t)[:, None] * side + np.cos(t)[:, None] * front) + np.sin(e) * up; a = q @ D.T; ok = a > far[:, None] * np.cos(np.radians(13)); R = np.where(ok, a, 0).max(0); R = np.where(R < .06, .105, R); R[:-1] = np.maximum(gaussian_filter1d(R[:-1], 1.4, mode='wrap'), R[:-1] - .004); R[-1] = R[0]; G[i] = c + D * (R + (.016 if i < 6 else .006) + .004 * np.sin(6 * t + i * .5) * (i > 1) + .016 * np.exp(-((np.abs(t) - np.pi) / .7) ** 2) * np.sin(np.clip(e, 0, 1.2) * 1.3))[:, None]
    G[0] = G[0][:-1].mean(0); G[:, -1] = G[:, 0]; head = one('Head'); sheet(linen, G, 'scarf', head, SI['head'], closed=True, out=c)
    # her own, under it: pressed where the kerchief holds it
    P2, N2, U2, W2, s2, F2 = mesh('hair_mane', 'hair_mane'); q = P2 - c; below = -(q @ up) + .012; out = q - (q @ up)[:, None] * up; r2 = np.linalg.norm(out, axis=1); a2 = np.arctan2(out @ side, out @ front); edge = np.interp(a2, t, np.linalg.norm((G[5] - c) - ((G[5] - c) @ up)[:, None] * up, axis=1)) - .004; k2 = np.clip(below / .075, 0, 1); k2 = k2 * k2 * (3 - 2 * k2); P2 = P2 + out * ((np.minimum(r2, edge) * (1 - k2) + r2 * k2) / np.maximum(r2, 1e-6) - 1)[:, None]
    m, s, f = clip(np.concatenate([P2, N2, U2, W2], 1), s2, F2, below); locks = Part(); locks.add(*un(m), s, f)
    k = G[5, 0] + lin(0, -.004, -.008); b = np.linspace(-1, 1, 6); tube(linen, k + b[:, None] * lin(.022, .003, -.004), .004 + .021 * np.sqrt(np.clip(1 - b ** 2, 0, 1)), 'tail', head, SI['head'], 7)
    for s, way, long_ in ((1, lin(.46, -.80, -.38), .150), (-1, lin(-.62, -.62, -.48), .118)):                         # its two ends
        w = norm(way); e = norm(np.cross(w, lin(0, 0, 1))); f = np.linspace(0, 1, 5); wide = np.interp(f, [0, .35, .8, 1], [.010, .026, .032, .012]); mid = k + f[:, None] * w * long_ + lin(0, -1, 0) * (.030 * f ** 2)[:, None] + np.cross(w, e) * (.012 * np.sin(f * 5))[:, None]
        for back in (0, 1): G = np.stack([mid - e * wide[:, None], mid + np.cross(w, e) * .004 * (-1 if back else 1), mid + e * wide[:, None]], 1); sheet(linen, G, 'tail', head, SI['head'], out=mid.mean(0) - np.cross(w, e) * (.3 if not back else -.3))
    # the bag: along the hand, whatever the hand does
    h = JI['LeftHand']; grip = at[h] + rot[h] @ lin(.0308, .1291, .005); d = norm(grip - at[h]); u = norm(np.cross(d, lin(0, 0, 1))); v = np.cross(d, u); hand = one('LeftHand'); fore = SI['foreL']
    f = np.linspace(0, 1, 9); rr = np.interp(f, [0, .06, .14, .28, .5, .72, .88, .96, 1], [.030, .020, .036, .078, .101, .094, .064, .034, .004]); far = .052 + .238 * f; b = np.linspace(0, 2 * np.pi, 15); lump = 1 + .035 * np.sin(b * 7) * np.exp(-((f[:, None] - .16) / .13) ** 2) + .03 * np.sin(b + 1)
    G = grip + d * far[:, None, None] + (rr[:, None] * lump)[..., None] * (np.cos(b)[None, :, None] * u + np.sin(b)[None, :, None] * v); G[:, -1] = G[:, 0]; sheet(wool, G, 'bag', hand, fore, closed=True, out=grip + d * .19)
    b = np.linspace(0, 2 * np.pi, 13); loop = grip + d * (.032 - .040 * np.cos(b))[:, None] + v * (.030 * np.sin(b))[:, None]; loop[-1] = loop[0]; tube(wool, loop, .0052, 'cord', hand, fore, 5, True, u)
    b = np.linspace(0, 2 * np.pi, 11); ring = grip + d * .066 + .0245 * (np.cos(b)[:, None] * u + np.sin(b)[:, None] * v); ring[-1] = ring[0]; tube(wool, ring, .0058, 'cord', hand, fore, 5, True, d)
    return wool.soup(), linen.soup(), locks.soup()


# ---- the page ----

def paint():
    """linear colour, relief in metres on the new islands, roughness"""
    ms, old = wo.garment('gown'); m = ms['gown']; Q, G = wo.spread(m); p = {k: np.asarray(v.resize((S, S), Image.BICUBIC)).astype(float) / 255 for k, v in old.items()}; q = p['color']; C = np.where(q <= .04045, q / 12.92, ((q + .055) / 1.055) ** 2.4); n, orm = p['normal'].copy(), p['orm'].copy(); fine, mid, big = wo.fog(1.2), wo.fog(7), wo.fog(30)
    x, y, z = Q[..., 0], Q[..., 1], Q[..., 2]; up = y - hem(x, z)
    # the gown: the mud goes, the water stays. Wet as far as the knee, a line of salt where it stopped, and mud on the hem
    clean = C.mean(-1, keepdims=True) * lin(1.04, 1.0, .95); C = C * .35 + clean * .65; reach = .125 + .035 * big + .014 * mid; wet = 1 / (1 + np.exp(np.clip((up - reach) / .010, -30, 30))); salt = np.exp(-((up - reach - .012) / .0075) ** 2) * np.clip(.65 + .5 * mid, 0, 1); mud = np.clip((.052 + .03 * mid + .02 * big - up) / .03, 0, 1); arm = abs(x) > .186
    wet, salt, mud = (np.where(arm | (y > .8), 0, k) for k in (wet, salt, mud)); C = C * (1 - .52 * wet)[..., None] + lin(.40, .40, .38) * (salt * .55)[..., None]; C = C * (1 - .85 * mud[..., None]) + lin(.20, .185, .155) * (mud * (.6 + .25 * np.clip(mid, -1, 1)))[..., None]; orm[..., 1] = orm[..., 1] * (1 - .42 * wet)
    spots = np.clip((mid * .6 + fine * .25 - 1.15) * 3, 0, 1) * arm; C = C * (1 - .7 * spots[..., None]) + lin(.035, .02, .012) * (spots * .6)[..., None]
    H = np.zeros((S, S)); per = np.full((S, S), .001)
    def isle(k): X, Y, w, h = ISLES[k]; b, a = np.mgrid[0:h, 0:w]; return np.s_[Y:Y + h, X:X + w], np.clip((a - 3) / (w - 7), 0, 1), np.clip((b - 3) / (h - 7), 0, 1)
    def put(k, c, h, rough, ao, metre): s, _, _ = isle(k); C[s] = c; H[s] = h; per[s] = metre; orm[s] = np.stack([ao, np.broadcast_to(rough, ao.shape), ao * 0], -1)
    f = lambda k, r: (lambda s: (lambda v: v / v.std())(gaussian_filter(np.random.default_rng(int(r * 10)).normal(size=(s[3], s[2])), r)))(ISLES[k])
    streaks = lambda k, across, down: (lambda s: (lambda v: v / v.std())(gaussian_filter(np.random.default_rng(77).normal(size=(s[3], s[2])), (down, across))))(ISLES[k])
    # the apron: gathered under the belt, and what has run down it since
    s, a, b = isle('apron'); u = (a - .5) * (.55 + .5 * b); fold = sum(w * np.cos(u * k * np.pi * 2 + o + .8 * np.sin(b * 2 + o)) for w, k, o in ((1, 7, .4), (.6, 13, 2.), (.35, 23, 1.1))) / 1.95; fold = fold * (.45 + .55 * np.clip(1 - b * .5, 0, 1)); ao = np.clip(.72 + .36 * fold, .2, 1); B, D, E = f('apron', 26), f('apron', 8), f('apron', 2)
    c = lin(.60, .57, .52) * (.80 + .22 * fold + .04 * E)[..., None]; run = streaks('apron', 7, 34); run = np.clip((run * .8 + D * .35 + 1.0 * np.exp(-((b - .36) / .30) ** 2) * np.exp(-((a - .47) / .30) ** 2) - 1.05) * 1.7, 0, 1); drops = np.clip((f('apron', 3) - 2.1) * 3, 0, 1); run = np.maximum(run, drops * (b > .2)); c = c * (1 - .86 * run[..., None]) + lin(.055, .026, .016) * (run * .75)[..., None]; w = np.clip((b - .80 - .05 * B) * 9, 0, 1); c = c * (1 - .5 * w)[..., None]; e = np.minimum(np.minimum(a, 1 - a) * .53, (1 - b) * .64); c = c * (.55 + .45 * np.clip(e / .012, 0, 1))[..., None]; put('apron', c, fold * .010 + E * .0002, .93 - .35 * w - .2 * run, ao, .53 / 310)
    # the kerchief: every fold goes to the knot
    s, a, b = isle('scarf'); u = np.abs(a - .5) * 2; fold = np.sin((b * 5.2 + u * 3.1 + .35 * np.sin(u * 5)) * np.pi * 1.3) * (.25 + .75 * u ** 1.5) + .4 * np.sin(b * 23 + u * 9) * u; B, E = f('scarf', 22), f('scarf', 2); c = lin(.66, .64, .60) * (.86 + .15 * fold + .03 * E - .10 * np.clip(B, 0, 2))[..., None]; e = np.clip((1 - b) / .05, 0, 1); c = c * (.6 + .4 * e)[..., None]; put('scarf', c, fold * .0055, .92, np.clip(.84 + .2 * fold, .3, 1), .7 / 394)
    s, a, b = isle('tail'); fold = np.cos(b * 9 + 2 * np.sin(a * 3)); put('tail', lin(.60, .58, .54) * (.82 + .16 * fold - .25 * a)[..., None], fold * .003, .92, np.clip(.85 + .15 * fold, 0, 1), .15 / 90)
    s, a, b = isle('cuff'); fold = np.sin(a * 60 + 3 * np.sin(b * 6)) * .5 + .5 * np.sin(b * 22); put('cuff', lin(.58, .55, .50) * (.8 + .18 * fold)[..., None], fold * .0035, .93, np.clip(.8 + .2 * fold, 0, 1), .45 / 250)
    # leather that has been in the water: the bag, its string, the belt
    s, a, b = isle('bag'); B, D, E = f('bag', 20), f('bag', 6), f('bag', 1.5); pull = np.cos(a * 2 * np.pi * 13) * np.exp(-((b - .12) / .16) ** 2); c = lin(.115, .078, .052) * (.85 + .25 * B + .18 * D + .3 * pull)[..., None]; c = np.clip(c, .012, 1); white = np.exp(-((b - .52 - .03 * np.sin(a * 9)) / .012) ** 2) * np.clip(D, 0, 1); c = c + lin(.16, .16, .15) * white[..., None]; put('bag', c, pull * .006 + D * .0008 + E * .0002, .50 + .08 * D, np.clip(.85 + .3 * pull, .2, 1), .6 / 230)
    s, a, b = isle('cord'); t = np.sin(a * 190 + b * 9); put('cord', lin(.20, .165, .115) * (.75 + .35 * t)[..., None], t * .001, .9, a * 0 + .9, .3 / 250)
    s, a, b = isle('belt'); E = f('belt', 2); stitch = (np.sin(a * 420) > .2) * (np.exp(-((b - .22) / .035) ** 2) + np.exp(-((b - .78) / .035) ** 2)); c = lin(.105, .075, .052) * (.9 + .12 * E)[..., None] + lin(.12, .10, .07) * stitch[..., None]; buckle = np.exp(-((np.hypot((a - .5) * 11.5, (b - .5) * .62) - .27) / .07) ** 2); c = c * (1 - buckle[..., None]) + lin(.24, .235, .22) * buckle[..., None]; put('belt', c, buckle * .004 + E * .0002, .55, a * 0 + .9, 1. / 250)
    C[isle('black')[0]] = lin(.02, .018, .016); g = np.zeros((S, S), bool)
    for k in ISLES: g[isle(k)[0]] = True
    gy, gx = np.gradient(H); v = np.dstack([-gx / per, -gy / per, np.ones((S, S))]); v /= np.linalg.norm(v, axis=2, keepdims=True); n[g] = (v * .5 + .5)[g]; n[isle('black')[0]] = (.5, .5, 1); C = np.clip(C, 0, 1)
    return np.where(C <= .0031308, C * 12.92, 1.055 * np.clip(C, 1e-6, 1) ** (1 / 2.4) - .055), n, orm


if __name__ == '__main__':
    wool, linen, locks = make(); c, n, orm = paint(); small = lambda v, s: np.asarray(Image.fromarray((np.clip(v, 0, 1) * 255 + .5).astype(np.uint8)).resize((s, s), Image.LANCZOS)).astype(float) / 255
    export(os.path.join(OUT, 'skirts.glb'), dict(skirts=wool, linen=linen, locks=locks), [('color', small(c, 512), 80), ('normal', small(n, 256), 84), ('orm', small(orm, 256), 78)])
    print('skirts %d faces, linen %d, %.0f KB' % (len(wool['idx']), len(linen['idx']), os.path.getsize(os.path.join(OUT, 'skirts.glb')) / 1024))
