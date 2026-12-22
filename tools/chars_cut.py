"""Cuts a closed skinned mesh into body segments: plane splits, border loops and cap faces."""
import numpy as np
from collections import defaultdict
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from chars_glb import norm


class Mesh:
    """V, W: per vertex. F: faces. C: per-corner arrays (m, 3, k), interpolated by the splits. lab: per-face label."""

    def __init__(self, V, F, W, C=None, lab=None):
        self.V, self.F, self.W = np.asarray(V, float), np.asarray(F, int), np.asarray(W, float)
        self.C = {k: np.asarray(v, float) for k, v in (C or {}).items()}
        self.lab = np.zeros(len(self.F), int) if lab is None else np.asarray(lab, int)

    def copy(self):
        return Mesh(self.V.copy(), self.F.copy(), self.W.copy(), {k: v.copy() for k, v in self.C.items()}, self.lab.copy())

    def split(self, faces, d, snap=0.003, direction=None):
        """Splits the given faces (bool mask) along d = 0. d: signed distance per vertex.
        Vertices nearer than snap are moved onto the surface (along direction) and count as on it.
        Neighbours outside the mask take the new vertices of the shared edges, so the mesh stays closed.
        Returns d for the new vertex list (exactly 0 on the cut)."""
        d = d.copy()
        s = d[self.F]
        cr = faces & (s.max(1) > 0) & (s.min(1) < 0)
        near = np.zeros(len(self.V), bool)
        near[self.F[cr].ravel()] = True
        near &= np.abs(d) < snap
        if direction is not None:
            self.V[near] -= d[near, None] * direction
        d[near] = 0
        sg = np.sign(d).astype(int)
        s = sg[self.F]
        cr = np.nonzero(faces & (s.max(1) > 0) & (s.min(1) < 0))[0]
        newv, neww, cache = [], [], {}
        base = len(self.V)

        def cut_edge(i, j):
            k = (i, j) if i < j else (j, i)
            if k not in cache:
                a, b = k
                t = d[a] / (d[a] - d[b])
                cache[k] = base + len(newv)
                newv.append(self.V[a] + (self.V[b] - self.V[a]) * t)
                neww.append(self.W[a] + (self.W[b] - self.W[a]) * t)
            return cache[k]

        nf, nc, nl = [], defaultdict(list), []

        def emit(tri, corner, lab):
            nf.append(tri)
            nl.append(lab)
            for k in self.C:
                nc[k].append(corner[k])

        for f in cr:
            i = self.F[f]
            c = {k: self.C[k][f] for k in self.C}
            sf = s[f]
            z = np.nonzero(sf == 0)[0]
            if len(z) == 1:      # one corner on the plane: two triangles
                a = z[0]
                b, e = (a + 1) % 3, (a + 2) % 3
                m = cut_edge(i[b], i[e])
                t = d[i[b]] / (d[i[b]] - d[i[e]])
                mc = {k: c[k][b] + (c[k][e] - c[k][b]) * t for k in c}
                emit([i[a], i[b], m], {k: [c[k][a], c[k][b], mc[k]] for k in c}, self.lab[f])
                emit([i[a], m, i[e]], {k: [c[k][a], mc[k], c[k][e]] for k in c}, self.lab[f])
            else:                # one corner alone on its side: three triangles
                a = [q for q in range(3) if sf[q] == -sf[(q + 1) % 3] and sf[q] == -sf[(q + 2) % 3]][0]
                b, e = (a + 1) % 3, (a + 2) % 3
                m, n = cut_edge(i[a], i[b]), cut_edge(i[a], i[e])
                t, u = d[i[a]] / (d[i[a]] - d[i[b]]), d[i[a]] / (d[i[a]] - d[i[e]])
                mc = {k: c[k][a] + (c[k][b] - c[k][a]) * t for k in c}
                ec = {k: c[k][a] + (c[k][e] - c[k][a]) * u for k in c}
                emit([i[a], m, n], {k: [c[k][a], mc[k], ec[k]] for k in c}, self.lab[f])
                pm, pn = newv[m - base], newv[n - base]
                if np.linalg.norm(pm - self.V[i[e]]) < np.linalg.norm(pn - self.V[i[b]]):
                    emit([m, i[b], i[e]], {k: [mc[k], c[k][b], c[k][e]] for k in c}, self.lab[f])
                    emit([m, i[e], n], {k: [mc[k], c[k][e], ec[k]] for k in c}, self.lab[f])
                else:
                    emit([m, i[b], n], {k: [mc[k], c[k][b], ec[k]] for k in c}, self.lab[f])
                    emit([n, i[b], i[e]], {k: [ec[k], c[k][b], c[k][e]] for k in c}, self.lab[f])
        done = np.zeros(len(self.F), bool)
        done[cr] = True
        if cache:
            touched = np.zeros(base, bool)
            touched[np.array(list(cache)).ravel()] = True
            for f in np.nonzero(~done & (touched[self.F].sum(1) >= 2))[0]:
                i = [int(x) for x in self.F[f]]
                ks = [(min(i[q], i[(q + 1) % 3]), max(i[q], i[(q + 1) % 3])) for q in range(3)]
                hit = [q for q in range(3) if ks[q] in cache]
                if not hit:
                    continue
                done[f] = True
                c = {k: self.C[k][f] for k in self.C}
                mid = {}
                for q in hit:
                    a, b = i[q], i[(q + 1) % 3]
                    mid[q] = (cache[ks[q]], {k: c[k][q] + (c[k][(q + 1) % 3] - c[k][q]) * (d[a] / (d[a] - d[b])) for k in c})
                # walk round the triangle with its new vertices, then cut off ears at the old corners between two of them
                ring = []
                for q in range(3):
                    ring.append((i[q], {k: c[k][q] for k in c}, q))
                    if q in mid:
                        ring.append((*mid[q], None))
                while len(ring) > 3:
                    n = len(ring)
                    best = None
                    for q in range(n):
                        p, o, r = ring[q - 1], ring[q], ring[(q + 1) % n]
                        A, B, D = (self.V[x[0]] if x[0] < base else newv[x[0] - base] for x in (p, o, r))
                        w = np.linalg.norm(np.cross(B - A, D - A)) / max(((B - A) ** 2).sum(), ((D - B) ** 2).sum(), ((D - A) ** 2).sum())
                        if best is None or w > best[0]:
                            best = (w, q)
                    q = best[1]
                    t3 = (ring[q - 1], ring[q], ring[(q + 1) % n])
                    emit([x[0] for x in t3], {k: [x[1][k] for x in t3] for k in c}, self.lab[f])
                    ring.pop(q)
                emit([x[0] for x in ring], {k: [x[1][k] for x in ring] for k in c}, self.lab[f])
        if done.any():
            keep = ~done
            if newv:
                self.V = np.vstack([self.V, newv])
                self.W = np.vstack([self.W, neww])
                d = np.concatenate([d, np.zeros(len(newv))])
            self.F = np.vstack([self.F[keep], np.array(nf, int)])
            self.lab = np.concatenate([self.lab[keep], np.array(nl, int)])
            for k in self.C:
                self.C[k] = np.concatenate([self.C[k][keep], np.array(nc[k], float)])
        return d

    def edges(self):
        """Sorted unique edges, and for every face its three edge numbers."""
        e = np.sort(np.concatenate([self.F[:, [0, 1]], self.F[:, [1, 2]], self.F[:, [2, 0]]]), axis=1)
        u, inv = np.unique(e, axis=0, return_inverse=True)
        return u, inv.reshape(3, -1).T

    def pieces(self, faces, side, d):
        """Connected components of the masked faces. Two faces are apart when they meet on the cut (d = 0 at both
        ends of their edge) and lie on different sides of it."""
        idx = np.nonzero(faces)[0]
        e, fe = self.edges()
        on = (d[e[:, 0]] == 0) & (d[e[:, 1]] == 0)
        key = np.stack([fe[idx].ravel(), np.repeat(side[idx], 3) * on[fe[idx].ravel()]], 1)
        u, inv = np.unique(key, axis=0, return_inverse=True)
        m = len(idx)
        g = coo_matrix((np.ones(3 * m), (np.repeat(np.arange(m), 3), m + inv.reshape(-1))), shape=(m + len(u), m + len(u)))
        n, lab = connected_components(g, directed=False)
        out = np.full(len(self.F), -1)
        out[idx] = lab[:m]
        return out

    def area(self):
        a = self.V[self.F]
        return 0.5 * np.linalg.norm(np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]), axis=1)


def crossing_loops(m, faces, d):
    """Groups of faces crossed by d = 0, connected through crossed edges."""
    s = d > 0
    cr = np.nonzero(faces & s[m.F].any(1) & ~s[m.F].all(1))[0]
    key, own = [], []
    for k, (a, b) in enumerate(((0, 1), (1, 2), (2, 0))):
        i, j = m.F[cr, a], m.F[cr, b]
        x = s[i] != s[j]
        key.append(np.sort(np.stack([i[x], j[x]], 1), axis=1))
        own.append(np.nonzero(x)[0])
    if not len(cr):
        return []
    key, own = np.vstack(key), np.concatenate(own)
    u, inv = np.unique(key, axis=0, return_inverse=True)
    n = len(cr)
    g = coo_matrix((np.ones(len(own)), (own, n + inv.reshape(-1))), shape=(n + len(u), n + len(u)))
    c, lab = connected_components(g, directed=False)
    return [cr[lab[:n] == k] for k in np.unique(lab[:n])]


def border_loops(m, a, b):
    """Closed vertex loops of the border between labels a and b, walked as the faces of a walk them.
    Open chains (where a third label meets) are closed through their nearest ends."""
    F, lab = m.F, m.lab
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]])
    l = np.tile(lab, 3)
    here = {}
    for (i, j), q in zip(e[l == b], l[l == b]):
        here[(int(i), int(j))] = 1
    nxt = defaultdict(list)
    n = 0
    for i, j in e[l == a]:
        if (int(j), int(i)) in here:
            nxt[int(i)].append(int(j))
            n += 1
    prev = defaultdict(int)
    for i in nxt:
        for j in nxt[i]:
            prev[j] += 1
    chains = []
    starts = [i for i in nxt if prev[i] < len(nxt[i])]
    while n:
        if starts:
            i = starts.pop()
            if not nxt[i]:
                continue
        else:
            i = next(k for k in nxt if nxt[k])
        c = [i]
        while nxt[c[-1]]:
            c.append(nxt[c[-1]].pop())
            n -= 1
            if c[-1] == c[0] and not starts:
                break
        chains.append(c)
    loops = [c[:-1] for c in chains if c[0] == c[-1] and len(c) > 3]
    open_ = [c for c in chains if c[0] != c[-1]]
    while open_:
        c = open_.pop()
        while True:
            end, start = m.V[c[-1]], m.V[c[0]]
            best, bd = None, np.linalg.norm(end - start)
            for k, o in enumerate(open_):
                q = np.linalg.norm(m.V[o[0]] - end)
                if q < bd:
                    best, bd = k, q
            if best is None:
                break
            c = c + open_.pop(best)
        if len(c) > 2:
            loops.append(c)
    return loops


def winding(p, loops):
    """Winding number of 2D points p around closed polylines."""
    w = np.zeros(len(p))
    for l in loops:
        a = l
        b = np.roll(l, -1, axis=0)
        for (ax, ay), (bx, by) in zip(a, b):
            up = (ay <= p[:, 1]) & (by > p[:, 1])
            dn = (ay > p[:, 1]) & (by <= p[:, 1])
            side = (bx - ax) * (p[:, 1] - ay) - (p[:, 0] - ax) * (by - ay)
            w += (up & (side > 0)).astype(int) - (dn & (side < 0)).astype(int)
    return w


def seg_dist(p, loops):
    """Distance of 2D points to closed polylines."""
    out = np.full(len(p), 1e9)
    for l in loops:
        a, b = l, np.roll(l, -1, axis=0)
        for q, r in zip(a, b):
            ab = r - q
            t = np.clip(((p - q) @ ab) / max(ab @ ab, 1e-12), 0, 1)
            out = np.minimum(out, np.linalg.norm(p - q - t[:, None] * ab, axis=1))
    return out


def simple(l, P, tol):
    """Drops the vertices of a closed loop that lie within tol of the line kept (Douglas-Peucker)."""
    n = len(l)
    if n < 6:
        return l
    p = P[np.array(l)]
    a = 0
    b = int(np.linalg.norm(p - p[0], axis=1).argmax())
    keep = {a, b}
    todo = [(a, b), (b, a + n)]
    while todo:
        i, j = todo.pop()
        if j - i < 2:
            continue
        k = np.arange(i + 1, j) % n
        u, w = p[i % n], p[j % n]
        d = w - u
        t = np.clip(((p[k] - u) @ d) / max(d @ d, 1e-12), 0, 1)
        e = np.linalg.norm(p[k] - u - t[:, None] * d, axis=1)
        q = int(e.argmax())
        if e[q] > tol:
            keep.add(int(k[q]))
            todo += [(i, i + 1 + q), (i + 1 + q, j)]
    return [l[i] for i in sorted(keep)] if len(keep) > 2 else l


def cap_faces(m, loops, n, axis_point, flip, thin=0.006, tol=0.003, small=4e-5):
    """Fills planar border loops (vertex lists of m, walked by the faces that stay) with triangles facing n.
    Loops are simplified to `tol` metres first; those around less than `small` square metres are left open.
    Returns positions, uv, faces and for every vertex the border vertex it copies (-1: new, inside).
    uv: disc coordinates, radius 0.5 on the skin, 0 on the bone axis. Thin rims (cloth) stay at the skin radius."""
    from mathutils.geometry import delaunay_2d_cdt
    from mathutils import Vector
    surface = lambda l: abs((np.cross(m.V[l], m.V[np.roll(l, -1)]) @ n).sum()) / 2
    loops = [simple(l, m.V, tol) for l in loops if surface(np.array(l)) > small]
    if not loops:
        return None
    ref = np.array([0, 0, 1.0]) if abs(n[2]) < 0.9 else np.array([1.0, 0, 0])
    u = norm(np.cross(ref, n))
    v = np.cross(n, u)
    idx = np.concatenate([np.array(l) for l in loops])
    P = m.V[idx]
    o = np.asarray(axis_point, float)
    o = o - n * ((o - P.mean(0)) @ n)
    q = np.stack([(P - o) @ u, (P - o) @ v], 1)
    h = (P - o) @ n
    edges, L2, k = [], [], 0
    for l in loops:
        c = len(l)
        r = list(range(k, k + c))
        edges += [(r[i], r[(i + 1) % c]) for i in range(c)]
        L2.append(q[k:k + c][::-1])       # the loops run clockwise around n: reversed, the inside winds +1
        k += c
    # the widest inside point, or the bone when it is well inside
    lo, hi = q.min(0), q.max(0)
    step = max((hi - lo).max() / 60, 0.0015)
    gx, gy = np.meshgrid(np.arange(lo[0], hi[0], step), np.arange(lo[1], hi[1], step))
    g = np.stack([gx.ravel(), gy.ravel()], 1)
    inside = winding(g, L2) > 0
    g = g[inside]
    extra, c2, D = np.zeros((0, 2)), np.zeros(2), 0
    if len(g):
        dist = seg_dist(g, L2)
        D = dist.max()
        c2 = g[dist.argmax()]
        zero = np.zeros((1, 2))
        if winding(zero, L2)[0] > 0 and seg_dist(zero, L2)[0] > 0.45 * D:
            c2 = zero[0]
        pts = [c2]
        # rings between the axis and the skin, only where they are well inside, and only when the axis does not see the whole
        # border: otherwise a fan from the axis is enough
        size = np.sqrt(len(g)) * step
        way = np.concatenate([c2 + (q - c2) * t for t in (.25, .5, .75, .97)])
        star = (winding(way, L2) > 0).mean() > .96
        rings, count = ((), 0) if star or size < .05 else ((0.36, 0.7), 9) if size > 0.15 else ((0.5,), 7)
        for f in rings:
            for a in np.arange(count) * 2 * np.pi / count + f:
                e = np.array([np.cos(a), np.sin(a)])
                t = np.arange(step, 1.0, step)
                ray = c2 + t[:, None] * e
                w = winding(ray, L2) > 0
                far = t[np.argmin(w)] if not w.all() else t[-1]
                p = c2 + e * far * f
                if seg_dist(p[None], L2)[0] > 0.006:
                    pts.append(p)
        if D > thin:
            extra = np.array(pts)
    pts2 = np.vstack([q, extra])
    out = delaunay_2d_cdt([Vector(p) for p in pts2], edges, [], 0, 1e-6, True)
    vv, ff, ov = np.array([[p.x, p.y] for p in out[0]]), out[2], out[3]
    tri = np.array([f for f in ff if len(f) == 3], int).reshape(-1, 3)
    if not len(tri):
        return None
    keep = winding(vv[tri].mean(1), L2) > 0
    tri = tri[keep]
    if not len(tri):
        return None
    used = np.unique(tri)
    re = np.full(len(vv), -1)
    re[used] = np.arange(len(used))
    tri, vv = re[tri], vv[used]
    src = np.array([next((int(idx[s]) for s in ov[i] if s < len(q)), -1) for i in used])
    hh = np.array([next((h[s] for s in ov[i] if s < len(q)), h.mean()) for i in used])
    db = seg_dist(vv, L2)
    db[src >= 0] = 0
    dc = np.linalg.norm(vv - c2, axis=1)
    rad = 0.5 * dc / np.maximum(dc + db, 1e-9)
    if D <= thin:
        rad[:] = 0.5
    ang = np.arctan2(vv[:, 1] - c2[1], vv[:, 0] - c2[0])
    uv = 0.5 + np.stack([np.cos(ang), np.sin(ang)], 1) * rad[:, None]
    pos = o + vv[:, :1] * u + vv[:, 1:] * v + hh[:, None] * n
    a = vv[tri]
    s = (a[:, 1, 0] - a[:, 0, 0]) * (a[:, 2, 1] - a[:, 0, 1]) - (a[:, 2, 0] - a[:, 0, 0]) * (a[:, 1, 1] - a[:, 0, 1])
    tri[s < 0] = tri[s < 0][:, ::-1]
    if flip:
        tri = tri[:, ::-1]
    return dict(pos=pos, uv=uv, tri=tri, src=src, rad=rad, n=-n if flip else n, D=D)
