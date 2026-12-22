"""Closes the open hands of a body into fists round a weapon handle, in the rest pose.

Hand space of the rig: fingers along +Y, thumb on +Z, palm towards -X (right hand; the left one is its mirror in X).
Every finger is laid along a path of three phalanges, the thumb is carried onto a curve that closes the ring over them."""
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
from chars_glb import JI, norm

# knuckle: height of the bend line in the middle of the hand; tilt: handle leaning towards the fingers (degrees);
# r: handle radius; tip: rough place of the open thumb's tip; thumb: length of thumb that moves;
# bend: angle of the three phalanges; end: where the thumb tip lies: along the handle, up the fingers, out of them.
HANDS = {
    ('hero', 'Right'): dict(knuckle=.122, tilt=20, r=.0165, tip=(-.080, .162, .050), thumb=.090, bend=(48, 150, 228), end=(.012, .004, .010)),
    ('hero', 'Left'): dict(knuckle=.122, tilt=20, r=.0165, tip=(-.085, .162, .050), thumb=.090, bend=(48, 150, 228), end=(.012, .004, .010)),
    ('ancien', 'Right'): dict(knuckle=.106, tilt=20, r=.0165, tip=(-.005, .125, .095), thumb=.100, bend=(42, 142, 222), end=(.010, .004, .004)),
    ('ancien', 'Left'): dict(knuckle=.112, tilt=20, r=.0165, tip=(-.005, .140, .088), thumb=.105, bend=(42, 142, 222), end=(.010, .004, .004)),
    ('noble', 'Right'): dict(knuckle=.126, tilt=20, r=.0165, tip=(-.082, .140, .055), thumb=.088, bend=(48, 150, 228), end=(.014, .004, .008)),
    ('noble', 'Left'): dict(knuckle=.134, tilt=20, r=.0165, tip=(-.078, .150, .060), thumb=.088, bend=(48, 150, 228), end=(.014, .004, .008)),
}


def smooth(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def geodesic(V, F, src, limit):
    e = np.unique(np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), axis=1), axis=0)
    l = np.linalg.norm(V[e[:, 0]] - V[e[:, 1]], axis=1)
    g = coo_matrix((np.r_[l, l], (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(len(V), len(V))).tocsr()
    return dijkstra(g, indices=src, limit=limit)


def turn(a, b):
    """Smallest rotation from unit a to unit b."""
    v, c = np.cross(a, b), a @ b
    k = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + k + k @ k / max(1 + c, 1e-6)


def close_hand(V, F, W, rot, pos, cid, side):
    """V: welded vertices (metres, rest pose). Returns the new vertices, the grip (position, handle direction) in hand space, numbers."""
    P = HANDS[(cid, side)]
    b = JI[side + 'Hand']
    m = np.array([1 if side == 'Right' else -1, 1, 1.0])
    L = ((V - pos[b]) @ rot[b]) * m
    mine = W[:, b] > .5
    tip = np.argmin(np.where(mine, np.linalg.norm(L - np.array(P['tip']), axis=1), 9))
    g = geodesic(L, F, tip, P['thumb'] * 1.6)
    k = np.radians(P['tilt'])
    X = np.array([1.0, 0, 0])
    d, e = np.array([0, np.sin(k), np.cos(k)]), np.array([0, np.cos(k), -np.sin(k)])     # the handle, up the fingers
    K = np.array([0, P['knuckle'], 0])
    u, w, x, z = (L - K) @ e, L @ d, L[:, 0], L[:, 2]
    thumb = mine & (g < P['thumb'] * 1.2)
    fing = mine & ~thumb & (u > -.03)
    roll = fing & (u > 0)
    # inner side of the fingers, slice by slice, and the length of the finger at every z
    us = np.linspace(-.005, u[fing].max(), 12)
    xi = []
    for a in us:
        s = fing & (np.abs(u - a) < .010)
        xi.append(np.percentile(x[s], 8) if s.sum() > 4 else xi[-1])
    xi = np.convolve(np.r_[xi[0], xi, xi[-1]], [.25, .5, .25], 'valid')
    zs = np.linspace(z[roll].min(), z[roll].max(), 15)
    ln = np.array([u[roll & (np.abs(z - q) < .009)].max() if (roll & (np.abs(z - q) < .009)).any() else np.nan for q in zs])
    ln = np.interp(zs, zs[~np.isnan(ln)], ln[~np.isnan(ln)])
    Lf = np.maximum(np.interp(z[roll], zs, ln), .045)
    x0 = np.interp(0, us, xi)
    a1, a2, a3 = np.radians(P['bend'])

    def phi(s):
        return a1 * smooth(s / .10) + (a2 - a1) * smooth((s - .38) / .16) + (a3 - a2) * smooth((s - .68) / .14)
    N = 200
    ss = (np.arange(N) + .5) / N
    px = np.r_[0, np.cumsum(-np.sin(phi(ss)))] / N
    pu = np.r_[0, np.cumsum(np.cos(phi(ss)))] / N
    s = np.clip(u[roll] / Lf, 0, 1.02)
    t = x[roll] - np.interp(u[roll], us, xi)
    t = np.clip(t, -.004, None)
    f = phi(s)
    qx, qu = np.interp(s, np.linspace(0, 1, N + 1), px) * Lf, np.interp(s, np.linspace(0, 1, N + 1), pu) * Lf
    out = L.copy()
    out[roll] = np.outer(x0 + qx + t * np.cos(f), X) + np.outer(qu + t * np.sin(f), e) + np.outer(w[roll], d) + (K - (K @ d) * d)
    # the handle: the roundest place left between the fingers and the palm
    Lm = np.median(ln)
    path = np.stack([x0 + px * Lm, pu * Lm], 1)
    best, c2 = -1, None
    for cx in np.arange(x0 - .035, x0 - .008, .001):
        for cu in np.arange(.002, .025, .001):
            q = min(np.linalg.norm(path - [cx, cu], axis=1).min(), x0 + .004 - cx)
            if q > best:
                best, c2 = q, (cx, cu)
    r = P['r']
    c = X * c2[0] + e * c2[1] + (K - (K @ d) * d)
    thick = np.median(t[(s > .25) & (s < .9)])
    # thumb: from its root to over the first fingers
    root = L[thumb][np.argsort(-g[thumb])[:12]].mean(0)
    a = norm(L[tip] - root)
    size = np.linalg.norm(L[tip] - root)
    q = np.clip(((L[thumb] - root) @ a) / size, -.2, 1.05)
    off = L[thumb] - root - np.outer(q * size, a)
    front = c2[0] - r - thick * 1.6                                         # outer face of the fingers, palm side
    o = P['end']
    end = X * (front - o[2]) + d * o[0] + e * (c2[1] + o[1]) + (K - (K @ d) * d)
    mid = X * (min(root[0], c2[0]) - .018) + d * .060 + e * (c2[1] - .030) + (K - (K @ d) * d)
    q1 = np.clip(q, 0, 1)[:, None]
    curve = (1 - q1) ** 2 * root + 2 * q1 * (1 - q1) * mid + q1 ** 2 * end
    tan = norm(2 * (1 - q1) * (mid - root) + 2 * q1 * (end - mid))
    new = np.array([curve[i] + turn(a, tan[i]) @ off[i] for i in range(len(q))])
    bl = smooth(1 - (g[thumb] - P['thumb'] * .78) / (P['thumb'] * .42))[:, None]
    out[thumb] = L[thumb] * (1 - bl) + new * bl
    # the palm makes room for the handle
    rel = out - c
    ax = rel @ d
    per = rel - np.outer(ax, d)
    dist = np.linalg.norm(per, axis=1)
    inside = mine & (dist < r - .0015) & (np.abs(ax) < .075)
    push = np.where((dist < 1e-4)[:, None], X, per / np.maximum(dist, 1e-6)[:, None])
    palm = inside & ~roll & ~thumb
    push[palm] = norm(push[palm] + X * .8)
    out[inside] += push[inside] * (r - .0015 - dist[inside])[:, None]
    span = w[fing & (np.abs(u) < .02)]
    lo, hi = np.percentile(span, [4, 96])
    hold = c + d * ((lo + hi) / 2)
    res = pos[b] + (out * m) @ rot[b].T
    moved = np.zeros(len(V), bool)
    moved[mine] = np.linalg.norm(out[mine] - L[mine], axis=1) > 1e-5
    return np.where(moved[:, None], res, V), (hold * m, d), dict(thick=thick, room=best, centre=c2, wide=hi - lo, palm=x0)
