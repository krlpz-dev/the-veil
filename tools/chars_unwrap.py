"""Unwrapping: charts grown by xatlas, merged with their neighbours as long as they stay flat enough, packed by importance.
Seen from far a page is read through its small copies, where neighbours run into each other: dark charts lie at one end of
the page, pale ones at the other, and the more two charts differ the further apart they stay."""
import heapq
import cv2
import numpy as np
from scipy.sparse import coo_matrix, csc_matrix
from scipy.sparse.csgraph import connected_components
from scipy.sparse.linalg import splu
from chars_mesh import face_normals


class Surface:
    """Faces, their flat shapes and who touches whom."""

    def __init__(self, V, F):
        self.V, self.F = V, F
        P = V[F]
        e1, e2 = P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]
        l = np.maximum(np.linalg.norm(e1, axis=1), 1e-9)
        x = e1 / l[:, None]
        n, self.area = face_normals(V, F)
        y = np.cross(n, x)
        self.n = n
        q = np.zeros((len(F), 3, 2))            # every face laid flat, counter-clockwise
        q[:, 1, 0] = l
        q[:, 2, 0], q[:, 2, 1] = (e2 * x).sum(1), np.maximum((e2 * y).sum(1), 1e-7)
        self.flat = q
        self.area = np.maximum(self.area, 1e-10)
        # pairs of faces across an edge: opposite directions, exactly two faces, or the pair that bends least
        m = len(F)
        h = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]])
        own, cor = np.tile(np.arange(m), 3), np.repeat([0, 1, 2], m)
        s = np.sort(h, axis=1)
        o = np.lexsort((s[:, 1], s[:, 0]))
        i, j = o[:-1], o[1:]
        same = (s[i] == s[j]).all(1) & (h[i, 0] == h[j, 1])
        used = np.zeros(len(h), bool)
        pairs = []
        for a, b in zip(i[same], j[same]):
            if not used[a] and not used[b]:
                used[a] = used[b] = True
                pairs.append((a, b))
        a, b = np.array(pairs).T
        self.ea, self.eb = own[a], own[b]                   # faces
        self.ca, self.cb = cor[a], cor[b]                   # the corner where the edge starts, in each face
        self.el = np.linalg.norm(V[h[a, 0]] - V[h[a, 1]], axis=1)

    def weld(self, faces, inside):
        """Corner numbers of a chart: corners are one vertex when the chart is whole around them. inside: its edges."""
        re = np.full(len(self.F), -1)
        re[faces] = np.arange(len(faces))
        a, b, ca, cb = re[self.ea[inside]], re[self.eb[inside]], self.ca[inside], self.cb[inside]
        A = np.r_[a * 3 + ca, a * 3 + (ca + 1) % 3]
        B = np.r_[b * 3 + (cb + 1) % 3, b * 3 + cb]
        n = 3 * len(faces)
        k, lab = connected_components(coo_matrix((np.ones(len(A)), (A, B)), shape=(n, n)), directed=False)
        return lab.reshape(-1, 3), k


def flatten(q, area, T, n, rounds=6):
    """Lays a chart flat: least squares conformal map, then as rigid as possible. q: flat faces, T: vertices of the faces."""
    m = len(T)
    W = np.stack([(q[:, 2] - q[:, 1]), (q[:, 0] - q[:, 2]), (q[:, 1] - q[:, 0])], 1)      # opposite edges
    k = 1 / np.sqrt(2 * area)
    wr, wi = W[..., 0] * k[:, None], W[..., 1] * k[:, None]
    r, c = np.repeat(np.arange(m), 3), T.ravel()
    A = coo_matrix((np.r_[wr.ravel(), -wi.ravel(), wi.ravel(), wr.ravel()],
                    (np.r_[r, r, r + m, r + m], np.r_[c, c + n, c, c + n])), shape=(2 * m, 2 * n)).tocsc()
    # two far vertices are held
    seen = np.zeros((n, 2))
    e = coo_matrix((np.ones(3 * m), (T.ravel(), np.roll(T, -1, 1).ravel())), shape=(n, n)).tocsr()
    from scipy.sparse.csgraph import breadth_first_order
    p0 = breadth_first_order(e, 0, directed=False, return_predecessors=False)[-1]
    p1 = breadth_first_order(e, p0, directed=False, return_predecessors=False)[-1]
    if p0 == p1:
        return None
    pins = np.array([p0, p1, p0 + n, p1 + n])
    val = np.array([0, 1.0, 0, 0])
    free = np.setdiff1d(np.arange(2 * n), pins)
    Af, b = A[:, free], -A[:, pins] @ val
    H = (Af.T @ Af + 1e-10 * _eye(len(free))).tocsc()
    try:
        x = np.zeros(2 * n)
        x[pins] = val
        x[free] = splu(H).solve(Af.T @ b)
    except RuntimeError:
        return None
    uv = np.stack([x[:n], x[n:]], 1)
    u = uv[T]
    s = _cross(u[:, 1] - u[:, 0], u[:, 2] - u[:, 0]).sum() / 2
    if abs(s) < 1e-12:
        return None
    if s < 0:
        uv[:, 1] *= -1
        s = -s
    uv *= np.sqrt(area.sum() / s)
    # as rigid as possible: turn every face, then the best compromise
    cot = np.stack([_cot(q[:, 0], q[:, 1], q[:, 2]), _cot(q[:, 1], q[:, 2], q[:, 0]), _cot(q[:, 2], q[:, 0], q[:, 1])], 1)    # at 0, 1, 2
    I = np.r_[T[:, 1], T[:, 2], T[:, 0]]
    J = np.r_[T[:, 2], T[:, 0], T[:, 1]]
    w = np.r_[cot[:, 0], cot[:, 1], cot[:, 2]]
    L = coo_matrix((np.r_[w, w, -w, -w], (np.r_[I, J, I, J], np.r_[I, J, J, I])), shape=(n, n)).tocsc()
    try:
        lu = splu((L + 1e-9 * _eye(n)).tocsc())
    except RuntimeError:
        return uv
    d = np.concatenate([q[:, 1] - q[:, 2], q[:, 2] - q[:, 0], q[:, 0] - q[:, 1]])          # q_i - q_j for the pairs above
    f = np.tile(np.arange(m), 3)
    for _ in range(rounds):
        S = np.zeros((m, 2, 2))
        g = uv[I] - uv[J]
        np.add.at(S, f, w[:, None, None] * g[:, :, None] * d[:, None, :])
        ang = np.arctan2(S[:, 1, 0] - S[:, 0, 1], S[:, 0, 0] + S[:, 1, 1])                 # nearest rotation
        co, si = np.cos(ang)[f], np.sin(ang)[f]
        t = w[:, None] * np.stack([co * d[:, 0] - si * d[:, 1], si * d[:, 0] + co * d[:, 1]], 1)
        b = np.zeros((n, 2))
        np.add.at(b, I, t)
        np.add.at(b, J, -t)
        uv = lu.solve(b)
    return uv - uv.min(0)


def _eye(n):
    return csc_matrix((np.ones(n), np.arange(n), np.arange(n + 1)), shape=(n, n))


def _cross(a, b):
    return a[..., 0] * b[..., 1] - a[..., 1] * b[..., 0]


def _cot(a, b, c):
    u, v = b - a, c - a
    return (u * v).sum(1) / np.maximum(np.abs(_cross(u, v)), 1e-12)


def stretch(q, uv):
    """For every face the worst of its lengthening and shortening (1: none, inf: turned over)."""
    e = np.stack([q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]], 2)
    g = np.stack([uv[:, 1] - uv[:, 0], uv[:, 2] - uv[:, 0]], 2)
    J = g @ np.linalg.inv(e)
    a, b, c, d = J[:, 0, 0], J[:, 0, 1], J[:, 1, 0], J[:, 1, 1]
    p, r = np.hypot(a + d, c - b) / 2, np.hypot(a - d, c + b) / 2
    s1, s2 = p + r, p - r
    return np.where(s2 > 1e-6, np.maximum(s1, 1 / np.maximum(s2, 1e-6)), np.inf)


def crosses(a, b):
    """True when any two of the segments a-b (n, 2) cut each other away from their ends."""
    n = len(a)
    lo, hi = np.minimum(a, b), np.maximum(a, b)
    i, j = np.nonzero(np.triu(((lo[:, None] < hi[None]) & (lo[None] < hi[:, None])).all(2), 1))
    if not len(i):
        return False
    side = lambda p, q, r: _cross(q - p, r - p)
    d1, d2 = side(a[i], b[i], a[j]), side(a[i], b[i], b[j])
    d3, d4 = side(a[j], b[j], a[i]), side(a[j], b[j], b[i])
    k = 1e-9
    return bool(((d1 * d2 < -k * k) & (d3 * d4 < -k * k)).any())


def merge(S, fc, uv, tone, worst=1.55, mean=1.13, least=.10, unlike=.16, log=None):
    """Joins neighbouring charts while the result can be laid flat without overlap: fewer seams, less room lost between charts.
    fc: chart of every face, uv: per corner in metres. Both are changed in place. Charts of unlike colours stay apart."""
    faces = {c: np.nonzero(fc == c)[0] for c in np.unique(fc)}
    look = lambda f: (tone[f] * S.area[f, None]).sum(0) / S.area[f].sum()
    hue = {c: look(f) for c, f in faces.items()}
    links = {}                                       # (a, b) -> edge numbers
    ca, cb = fc[S.ea], fc[S.eb]
    for k in np.nonzero(ca != cb)[0]:
        links.setdefault((min(ca[k], cb[k]), max(ca[k], cb[k])), []).append(k)
    near = {c: set() for c in faces}
    for a, b in links:
        near[a].add(b)
        near[b].add(a)
    rim = {c: 0.0 for c in faces}
    for (a, b), k in links.items():
        l = S.el[k].sum()
        rim[a] += l
        rim[b] += l
    inner = {c: [] for c in faces}
    for k in np.nonzero(ca == cb)[0]:
        inner[ca[k]].append(k)
    ver = {c: 0 for c in faces}
    heap = []

    def push(a, b):
        a, b = min(a, b), max(a, b)
        l = S.el[links[a, b]].sum()
        r = l / max(min(rim[a], rim[b]), 1e-9)
        if r > least:
            heapq.heappush(heap, (-r, a, b, ver[a], ver[b]))
    for a, b in links:
        push(a, b)
    tries = done = 0
    while heap:
        r, a, b, va, vb = heapq.heappop(heap)
        if a not in faces or b not in faces or ver[a] != va or ver[b] != vb or np.linalg.norm(hue[a] - hue[b]) > unlike:
            continue
        f = np.concatenate([faces[a], faces[b]])
        ed = np.array(inner[a] + inner[b] + links[a, b])
        T, n = S.weld(f, ed)
        tries += 1
        x = flatten(S.flat[f], S.area[f], T, n)
        if x is None or not np.isfinite(x).all():
            continue
        st, A = stretch(S.flat[f], x[T]), S.area[f]
        o = np.argsort(st)
        c = np.cumsum(A[o]) / A.sum()
        if A[~np.isfinite(st)].sum() > 5e-4 * A.sum() or st[o][np.searchsorted(c, .95)] > worst:
            continue
        ok = np.isfinite(st)
        if (st[ok] * A[ok]).sum() / A[ok].sum() > mean:
            continue
        # outline: edges of single faces inside the chart
        re = np.zeros(len(S.F), int)
        re[f] = np.arange(len(f))
        inn = np.zeros((len(f), 3), bool)
        inn[re[S.ea[ed]], S.ca[ed]] = True
        inn[re[S.eb[ed]], S.cb[ed]] = True
        i, j = np.nonzero(~inn)
        if crosses(x[T[i, j]], x[T[i, (j + 1) % 3]]):
            continue
        done += 1
        uv[f] = x[T]
        faces[a], inner[a], hue[a] = f, list(ed), look(f)
        rim[a] += rim[b] - 2 * S.el[links.pop((a, b))].sum()
        ver[a] += 1
        near[a].discard(b)
        for c in near.pop(b):
            if c == a:
                continue
            k = links.pop((min(b, c), max(b, c)))
            near[c].discard(b)
            near[c].add(a)
            near[a].add(c)
            links.setdefault((min(a, c), max(a, c)), []).extend(k)
        fc[faces[b]] = a
        del faces[b], rim[b], inner[b], ver[b]
        for c in near[a]:
            push(a, c)
    if log:
        log(f'{done} charts merged in {tries} tries, {len(faces)} left')
    return fc


def _charts(P, idx):
    import xatlas
    a = xatlas.Atlas()
    a.add_mesh(P.astype(np.float32), idx.astype(np.uint32))
    c = xatlas.ChartOptions()
    c.max_cost, c.max_iterations = 6.0, 4
    a.generate(c, xatlas.PackOptions())
    return a


def pack(q, fc, area, tone, size, gap=4, far=16, cell=2, log=None):
    """Lays charts on a square page. q: corners (m, 3, 2) in metres, fc: chart of every face, tone: colour of every chart.
    Large ones first, dark ones from the top down, pale ones from the bottom up. Returns uv in 0..1 and pixels per metre."""
    n, G = fc.max() + 1, size // cell
    parts, where = [], [np.nonzero(fc == c)[0] for c in range(n)]
    for f in where:
        p = q[f].reshape(-1, 2)
        ang = np.radians(cv2.minAreaRect(p.astype(np.float32))[2])
        p = p @ np.array([[np.cos(ang), -np.sin(ang)], [np.sin(ang), np.cos(ang)]])
        parts.append((p - p.min(0)).reshape(-1, 3, 2))
    d = np.linalg.norm(tone[:, None] - tone[None], axis=2)
    room = np.where(d < .06, gap, np.where(d < .12, 2 * gap, far)) // cell
    o = np.argsort(tone[:, 0])
    A = np.array([area[f].sum() for f in where])
    dark = np.zeros(n, bool)
    dark[o[np.cumsum(A[o]) < .5 * A.sum()]] = True
    order = np.argsort([-np.prod(p.reshape(-1, 2).max(0) + .02) for p in parts])
    disc = {r: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1,) * 2) for r in np.unique(room)}
    turns = [np.array(m, float) for m in ([[1, 0], [0, 1]], [[0, 1], [-1, 0]], [[-1, 0], [0, -1]], [[0, -1], [1, 0]])]

    def trial(t):
        put, out = [], np.zeros_like(q)
        for c in order:
            block = np.zeros((G, G), np.float32)
            for k, y, x, halo in put:
                h = halo[room[c, k]]
                r = (h.shape[0] - halo[0][0]) // 2, (h.shape[1] - halo[0][1]) // 2
                y0, x0 = y - r[0], x - r[1]
                a, b = max(y0, 0), max(x0, 0)
                np.maximum(block[a:y0 + h.shape[0], b:x0 + h.shape[1]], h[a - y0:G - y0, b - x0:G - x0], out=block[a:y0 + h.shape[0], b:x0 + h.shape[1]])
            best = None
            for R in turns:
                p = parts[c].reshape(-1, 2) @ R
                p = (p - p.min(0)) * t / cell
                w, h = (np.ceil(p.max(0)) + 1).astype(int)
                if w > G or h > G:
                    continue
                M = np.zeros((h, w), np.uint8)
                for tri in np.round((p.reshape(-1, 3, 2)) * 16 - 8).astype(np.int32):
                    cv2.fillConvexPoly(M, tri, 1, cv2.LINE_8, 4)
                free = cv2.matchTemplate(block, M.astype(np.float32), cv2.TM_CCORR) < .5
                if not free.any():
                    continue
                ys = np.nonzero(free.any(1))[0]
                y = ys[0] if dark[c] else ys[-1]
                x = np.nonzero(free[y])[0][0]
                cost = (y + h if dark[c] else G - y) + .02 * x
                if best is None or cost < best[0]:
                    best = cost, y, x, M, p
            if best is None:
                return None
            _, y, x, M, p = best
            halo = {0: M.shape}
            for r, e in disc.items():
                halo[r] = cv2.dilate(cv2.copyMakeBorder(M, r, r, r, r, cv2.BORDER_CONSTANT), e).astype(np.float32)
            put.append((c, y, x, halo))
            out[where[c]] = ((p + [x, y]) * cell / size).reshape(-1, 3, 2)
        return out
    lo, hi, best = (.45 * size ** 2 / A.sum()) ** .5, (.85 * size ** 2 / A.sum()) ** .5, None
    for k in range(12):
        if k > 5 and best is not None:
            break
        t = lo * .93 ** (k - 5) if k >= 5 and best is None else (lo * hi) ** .5       # many small charts: smaller and smaller until they fit
        r = trial(t)
        if r is not None:
            best, lo = (r, t), t
        else:
            hi = t
    if best is None:
        raise RuntimeError('the charts do not fit')
    if log:
        log(f'packed at {best[1]:.0f} px/m, {A.sum() * best[1] ** 2 / size ** 2:.0%} of the page used')
    return best


def unwrap(V, F, density, tone, size=1024, gap=4, log=None):
    """density, tone: importance and colour (L, a, b) of every face. Returns uv per corner (m, 3, 2) with v down as in glTF,
    the chart of every face, and pixels per metre at density 1."""
    a = _charts(V, F)
    vm, idx, uv = a[0]
    idx, uv = idx.astype(int), uv.astype(float) * [a.width, a.height]
    assert (vm[idx] == F).all()
    S = Surface(V, F)
    e = np.concatenate([idx[:, [0, 1]], idx[:, [1, 2]]])
    _, lab = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(len(uv), len(uv))), directed=False)
    fc = np.unique(lab[idx[:, 0]], return_inverse=True)[1].reshape(-1)
    x = uv[idx]
    au = np.abs(_cross(x[:, 1] - x[:, 0], x[:, 2] - x[:, 0])) / 2
    x *= np.sqrt(np.bincount(fc, S.area) / np.maximum(np.bincount(fc, au), 1e-12))[fc][:, None, None]
    merge(S, fc, x, tone, log=log)
    fc = np.unique(fc, return_inverse=True)[1].reshape(-1)
    A = np.bincount(fc, S.area)
    D = np.bincount(fc, S.area * density) / A
    T = np.stack([np.bincount(fc, S.area * tone[:, k]) for k in range(3)], 1) / A[:, None]
    uv, t = pack(x * D[fc][:, None, None], fc, S.area * D[fc] ** 2, T, size, gap, log=log)
    return uv, fc, t
