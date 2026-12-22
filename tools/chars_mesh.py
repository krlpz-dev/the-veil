"""Mesh work of the character builder: rays, normals, edge-collapse decimation."""
import heapq
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components, dijkstra
from chars_glb import norm


class Rays:
    """Closed triangle mesh in Embree."""

    def __init__(self, V, F):
        from embreex import rtcore_scene
        from embreex.mesh_construction import TriangleMesh
        self.scene = rtcore_scene.EmbreeScene()
        TriangleMesh(self.scene, V[F].astype(np.float32))

    def hit(self, o, d, far):
        """First hits: face (-1 none), distance, barycentric (u, v) of the second and third corners."""
        r = self.scene.run(np.ascontiguousarray(o, np.float32), np.ascontiguousarray(d, np.float32),
                           np.full(len(o), far, np.float32), output=1)
        return r['primID'], r['tfar'], r['u'], r['v']

    def free(self, o, d, far, chunk=2_000_000):
        """Free way of every ray, from 0 (blocked at once) to 1 (nothing before far)."""
        out = np.ones(len(o), np.float32)
        for k in range(0, len(o), chunk):
            s = slice(k, k + chunk)
            t = self.scene.run(np.ascontiguousarray(o[s], np.float32), np.ascontiguousarray(d[s], np.float32),
                               np.full(len(o[s]), far, np.float32), query='DISTANCE')
            out[s] = np.clip(t / far, 0, 1)
        return out


def through(V, F, P, D, reach):
    """Where rays leave the first solid they are in, or go into: face (-1: none within reach), barycentric weights."""
    rays, (fn, _) = Rays(V, F), face_normals(V, F)
    out, bary, o, left = np.full(len(P), -1), np.zeros((len(P), 3)), P + D * 4e-4, np.full(len(P), reach)
    go = np.arange(len(P))
    for _ in range(3):
        f, t, u, v = rays.hit(o[go], D[go], reach)
        ok = (f >= 0) & (t < left[go])
        go, f, t, u, v = go[ok], f[ok], t[ok], u[ok], v[ok]
        leave = (fn[f] * D[go]).sum(1) > .3
        g = go[leave]
        out[g], bary[g] = f[leave], np.stack([1 - u - v, u, v], 1)[leave]
        o[go] += D[go] * (t + 2e-4)[:, None]
        left[go] -= t
        go = go[~leave]
        if not len(go):
            break
    return out, bary


def dome(n, seed=1):
    """n cosine-weighted directions around +Z."""
    k = np.arange(n) + .5
    r, a = np.sqrt(k / n), k * np.pi * (3 - np.sqrt(5)) + seed
    return np.stack([r * np.cos(a), r * np.sin(a), np.sqrt(1 - r * r)], 1)


def frame(N):
    """Two tangents for every normal."""
    s = np.where(N[:, 2] >= 0, 1.0, -1.0)
    a = -1 / (s + N[:, 2])
    b = N[:, 0] * N[:, 1] * a
    return (np.stack([1 + s * N[:, 0] ** 2 * a, s * b, -s * N[:, 0]], 1), np.stack([b, s + N[:, 1] ** 2 * a, -N[:, 1]], 1))


def openness(rays, P, N, n=64, far=5.0, eps=.0015, power=1.0):
    """Mean free way of cosine-weighted rays: 1 in the open, 0 buried."""
    D = dome(n)
    T, B = frame(N)
    o = P + N * eps
    acc = np.zeros(len(P))
    rng = np.random.default_rng(3)
    a = rng.uniform(0, 2 * np.pi, len(P))
    c, s = np.cos(a)[:, None], np.sin(a)[:, None]
    T, B = T * c + B * s, B * c - T * s
    for k in range(0, n, 16):
        d = D[k:k + 16]
        dirs = (T[None] * d[:, None, None, 0] + B[None] * d[:, None, None, 1] + N[None] * d[:, None, None, 2]).reshape(-1, 3)
        acc += (rays.free(np.tile(o, (len(d), 1)), dirs, far) ** power).reshape(len(d), -1).sum(0)
    return acc / n


def face_normals(V, F):
    n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    return norm(n), np.linalg.norm(n, axis=1) / 2


def corner_angles(V, F):
    a = V[F]
    out = np.zeros((len(F), 3))
    for k in range(3):
        u, v = norm(a[:, (k + 1) % 3] - a[:, k]), norm(a[:, (k + 2) % 3] - a[:, k])
        out[:, k] = np.arccos(np.clip((u * v).sum(1), -1, 1))
    return out


def corner_normals(V, F, sharp=180.0):
    """Angle-weighted vertex normals per corner (m, 3, 3). Edges bent more than `sharp` degrees split them."""
    fn, _ = face_normals(V, F)
    w = corner_angles(V, F)
    if sharp >= 180:
        n = np.zeros_like(V)
        for k in range(3):
            np.add.at(n, F[:, k], fn * w[:, k:k + 1])
        return norm(n)[F]
    m = len(F)
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]])
    own = np.tile(np.arange(m), 3)
    ca, cb = np.repeat([0, 1, 2], m), np.repeat([1, 2, 0], m)       # corner numbers of both ends of every half edge
    s = np.sort(e, axis=1)
    o = np.lexsort((s[:, 1], s[:, 0]))
    same = (s[o][1:] == s[o][:-1]).all(1)
    i, j = o[:-1][same], o[1:][same]
    ok = (fn[own[i]] * fn[own[j]]).sum(1) > np.cos(np.radians(sharp))
    i, j = i[ok], j[ok]
    # corners of the same vertex on both sides of a smooth edge belong together
    A, B = [], []
    for ci, vi in ((ca, 0), (cb, 1)):
        for cj, vj in ((ca, 0), (cb, 1)):
            k = e[i, vi] == e[j, vj]
            A.append(own[i][k] * 3 + ci[i][k])
            B.append(own[j][k] * 3 + cj[j][k])
    A, B = np.concatenate(A), np.concatenate(B)
    _, lab = connected_components(coo_matrix((np.ones(len(A)), (A, B)), shape=(3 * m, 3 * m)), directed=False)
    n = np.zeros((lab.max() + 1, 3))
    np.add.at(n, lab, (fn[:, None] * w[..., None]).reshape(-1, 3))
    return norm(n)[lab].reshape(m, 3, 3)


def away(V, F, src, limit):
    """Distance along the edges from the vertices src, up to limit."""
    if not len(src):
        return np.full(len(V), np.inf)
    e = np.unique(np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), axis=1), axis=0)
    w = np.linalg.norm(V[e[:, 0]] - V[e[:, 1]], axis=1)
    g = coo_matrix((np.r_[w, w], (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(len(V), len(V))).tocsr()
    return dijkstra(g, indices=src, min_only=True, limit=limit)


def decimate(V, F, W, lab, target, imp, bend=.06):
    """Quadric edge collapse of a closed mesh down to `target` faces. Small tunnels (rags, hair) may close: sheets that end up
    back to back vanish, so some edges carry four faces but every section stays a set of closed lines.
    lab: segment of every face; the lines between two segments stay on their cut and are only thinned out along it.
    imp: importance per vertex (hidden: low, hands and faces: high).
    bend: price of an edge whose ends follow different bones (keeps the rings of the joints).
    Small faces weigh more than their surface: rags and fingers are made of them.
    Returns vertices, faces, weights and the number each face had before."""
    P = [tuple(map(float, p)) for p in V]
    W = [w.copy() for w in W]
    imp, lab = [float(x) for x in imp], [int(x) for x in lab]
    faces = [list(map(int, f)) for f in F]
    alive = [True] * len(faces)
    ring = [set() for _ in P]
    for k, f in enumerate(faces):
        for i in f:
            ring[i].add(k)
    sets = [frozenset(lab[k] for k in r) for r in ring]
    fn, ar = face_normals(V, F)
    Q = [[0.0] * 10 for _ in P]
    mean = float(ar.mean())
    for k, f in enumerate(faces):
        a, b, c = map(float, fn[k])
        d = -(a * P[f[0]][0] + b * P[f[0]][1] + c * P[f[0]][2])
        s = (float(ar[k]) * mean) ** .5 / 3
        q = (a * a * s, a * b * s, a * c * s, a * d * s, b * b * s, b * c * s, b * d * s, c * c * s, c * d * s, d * d * s)
        for i in f:
            t = Q[i]
            for n in range(10):
                t[n] += q[n]
    area = [sum(float(ar[k]) for k in r) / 3 for r in ring]
    stamp = [0] * len(P)
    # which way every face looks. Needles (the cuts make many) have no direction of their own: they take that of their corners
    side = [max(_d2(P[f[0]], P[f[1]]), _d2(P[f[1]], P[f[2]]), _d2(P[f[2]], P[f[0]])) for f in faces]
    vn = np.zeros((len(P), 3))
    for c in range(3):
        np.add.at(vn, F[:, c], fn * ar[:, None])
    vn = norm(vn)
    look = [tuple(fn[k]) if 2 * ar[k] > .04 * side[k] else tuple(norm(vn[faces[k]].sum(0))) for k in range(len(faces))]

    def err(q, p):
        x, y, z = p
        return (q[0] * x * x + 2 * q[1] * x * y + 2 * q[2] * x * z + 2 * q[3] * x + q[4] * y * y + 2 * q[5] * y * z
                + 2 * q[6] * y + q[7] * z * z + 2 * q[8] * z + q[9])

    def plan(i, j):
        """Prices and places of the vertex that could replace i and j, none when the cuts forbid it."""
        a, b = P[i], P[j]
        si, sj = sets[i], sets[j]
        ci, cj = len(si) > 1, len(sj) > 1
        if ci and cj:
            two = {lab[k] for k in ring[i] & ring[j]}
            if len(two) < 2 or not (si <= sj or sj <= si):
                return []
        q = [x + y for x, y in zip(Q[i], Q[j])]
        l2 = (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2
        mid = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2)
        if ci and cj:
            cand = [mid, a, b] if len(si) == len(sj) == 2 else [a] if len(si) > len(sj) else [b] if len(sj) > len(si) else []
        elif ci or cj:
            cand = [a if ci else b]
        else:
            cand = [mid, a, b]
            det = q[0] * (q[4] * q[7] - q[5] ** 2) - q[1] * (q[1] * q[7] - q[5] * q[2]) + q[2] * (q[1] * q[5] - q[4] * q[2])
            tr = q[0] + q[4] + q[7]
            if det > 1e-4 * tr ** 3 / 27:
                u, v, w = -q[3], -q[6], -q[8]
                x = (u * (q[4] * q[7] - q[5] ** 2) - q[1] * (v * q[7] - q[5] * w) + q[2] * (v * q[5] - q[4] * w)) / det
                y = (q[0] * (v * q[7] - q[5] * w) - u * (q[1] * q[7] - q[5] * q[2]) + q[2] * (q[1] * w - v * q[2])) / det
                z = (q[0] * (q[4] * w - v * q[5]) - q[1] * (q[1] * w - v * q[2]) + u * (q[1] * q[5] - q[4] * q[2])) / det
                if (x - mid[0]) ** 2 + (y - mid[1]) ** 2 + (z - mid[2]) ** 2 < l2:
                    cand.insert(0, (x, y, z))
        dw = float(np.abs(W[i][:24] - W[j][:24]).sum())
        s = (area[i] + area[j]) * l2 * (2e-3 + bend * dw * dw)
        k = max(imp[i], imp[j])
        return [((max(err(q, p), 0) + s) * k * (1 + n * 1e-6), p) for n, p in enumerate(cand)]

    heap = []

    def push(i, j):
        if i > j:
            i, j = j, i
        for c, p in plan(i, j):
            heapq.heappush(heap, (c, i, j, stamp[i], stamp[j], p, False))

    count = len(faces)
    strict = [.35, .1, -.2]             # how much a face may turn: looser only when nothing else is left to collapse
    while count > target:
        if not heap:
            if not strict:
                break
            turn = strict.pop(0)
            for e in {(min(a, b), max(a, b)) for k, f in enumerate(faces) if alive[k] for a, b in ((f[0], f[1]), (f[1], f[2]), (f[2], f[0]))}:
                push(*e)
            if not heap:
                break
        c, i, j, si, sj, p, tunnel = heapq.heappop(heap)
        if stamp[i] != si or stamp[j] != sj:
            continue
        both = ring[i] & ring[j]
        if not both:
            continue
        if not tunnel:
            ni = {v for k in ring[i] for v in faces[k]} - {i}
            nj = {v for k in ring[j] for v in faces[k]} - {j}
            opp = {v for k in both for v in faces[k]} - {i, j}
            if (ni & nj) != opp or len(both) != 2 or len(opp) != 2 or any(len(ring[v]) <= 3 for v in opp):
                heapq.heappush(heap, (c * 3, i, j, si, sj, p, True))
                continue
        ok, new = True, []
        for v in (i, j):
            for k in ring[v] - both:
                q = [p if x in (i, j) else P[x] for x in faces[k]]
                n = _cross(q)
                l = _len(n)
                m = max(_d2(q[0], q[1]), _d2(q[1], q[2]), _d2(q[2], q[0]))
                r = look[k]
                if l < 1e-9 or n[0] * r[0] + n[1] * r[1] + n[2] * r[2] < turn * l:
                    ok = False      # it would look another way
                    break
                if l / m < .06:
                    o = [P[x] for x in faces[k]]
                    if l / m < _len(_cross(o)) / max(_d2(o[0], o[1]), _d2(o[1], o[2]), _d2(o[2], o[0])):
                        ok = False      # it would become a needle
                        break
                new.append((k, tuple(x / l for x in n) if l > .04 * m else r))
            if not ok:
                break
        if not ok:
            continue
        for k, r in new:
            look[k] = r
        a, b = np.array(P[i]), np.array(P[j])
        t = float(np.clip((np.array(p) - a) @ (b - a) / max(((b - a) ** 2).sum(), 1e-12), 0, 1))
        W[i] = W[i] * (1 - t) + W[j] * t
        P[i] = p
        Q[i] = [x + y for x, y in zip(Q[i], Q[j])]
        imp[i] = max(imp[i], imp[j])
        sets[i] = sets[i] | sets[j]
        for k in both:
            alive[k] = False
            for v in faces[k]:
                ring[v].discard(k)
        count -= len(both)
        for k in ring[j]:
            faces[k] = [i if x == j else x for x in faces[k]]
            ring[i].add(k)
        ring[j] = set()
        if tunnel:                      # faces on the same three corners: back to back they cancel out, else one is enough
            same = {}
            for k in list(ring[i]):
                f = faces[k]
                n = f.index(min(f))
                key = (f[n], f[(n + 1) % 3], f[(n + 2) % 3])
                o = same.pop((key[0], key[2], key[1]), None)
                gone = [k, o] if o is not None else [k] if key in same else []
                if not gone:
                    same[key] = k
                for q in gone:
                    alive[q] = False
                    count -= 1
                    for v in faces[q]:
                        ring[v].discard(q)
        area[i] = sum(_len(_cross([P[x] for x in faces[k]])) / 2 for k in ring[i]) / 3
        stamp[i] += 1
        stamp[j] += 1
        if not ring[i]:
            continue
        for v in {v for k in ring[i] for v in faces[k]} - {i}:
            push(i, v)
    keep = [k for k in range(len(faces)) if alive[k]]
    f = np.array([faces[k] for k in keep], int)
    used = np.unique(f)
    re = np.full(len(P), -1)
    re[used] = np.arange(len(used))
    return np.array(P)[used], re[f], np.array(W)[used], np.array(keep)


def _cross(t):
    a, b, c = t
    x1, y1, z1, x2, y2, z2 = b[0] - a[0], b[1] - a[1], b[2] - a[2], c[0] - a[0], c[1] - a[1], c[2] - a[2]
    return y1 * z2 - z1 * y2, z1 * x2 - x1 * z2, x1 * y2 - y1 * x2


def _len(v):
    return (v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) ** .5


def _d2(a, b):
    return (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2
