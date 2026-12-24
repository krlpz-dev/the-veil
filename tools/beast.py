"""What every animal of the game is made with: carved out of distances, cut down to a few thousand triangles, painted hair by hair.

An animal is a Beast of its own (tools/dog.py, tools/wolf.py, tools/boar.py): the pieces it is made of, its coat, where a blade can part it.

    python3 tools/wolf.py WORK public/assets [--look]        about a minute; --look only carves it and shows it in WORK/look.png

Where its joints are is in src/data/<name>.json. The file it makes is read like a garment (src/gfx/wardrobe.js, readGarment): one mesh, three pages."""
import json
import os
import sys

import cv2
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
v = lambda *a: np.array(a, float)
# What each bone is called, in the order the game has them (src/anim/paws.js): the first 24 stand where the joints of a man do.
BONES = ['pelvis', 'loin', 'back', 'chest', 'neck', 'head', 'nape', 'jaw'] + [f'{n}_{s}' for s in 'lr' for n in ('blade', 'arm', 'fore', 'wrist')] + [f'{n}_{s}' for s in 'lr' for n in ('thigh', 'shank', 'hock', 'foot')] + ['paw_l', 'paw_r', 'ear_l', 'ear_r', 'tail0', 'tail1', 'tail2', 'tail3']
B = {n: i for i, n in enumerate(BONES)}
# What a blade can take away, and in what order the game knows it (src/anim/skeleton.js).
SEGS = ['pelvis', 'torso', 'head', 'armL', 'foreL', 'armR', 'foreR', 'thighL', 'shinL', 'thighR', 'shinR']
S = {n: i for i, n in enumerate(SEGS)}


# ---- distances ----
def cone(p, a, b, ra, rb, flat=1.):
    """A round cone from a to b. flat: how wide it is across it, for as thick as it is along it."""
    p, a, b = p / v(flat, 1, 1), a / v(flat, 1, 1), b / v(flat, 1, 1)
    ba = b - a
    l2 = ba @ ba
    rr = ra - rb
    a2 = l2 - rr * rr
    il2 = 1 / l2
    pa = p - a
    y = pa @ ba
    z = y - l2
    x2 = ((pa * l2 - y[..., None] * ba) ** 2).sum(-1)
    y2, z2 = y * y * l2, z * z * l2
    k = np.sign(rr) * rr * rr * x2
    d = (np.sqrt(np.maximum(x2 * a2 * il2, 0)) + y * rr) * il2 - ra
    d = np.where(np.sign(z) * a2 * z2 > k, np.sqrt(x2 + z2) * il2 - rb, d)
    return np.where(np.sign(y) * a2 * y2 < k, np.sqrt(x2 + y2) * il2 - ra, d) * min(flat, 1)


def ball(p, c, r, tip=0., side=0.):
    """An ellipsoid. tip: degrees it is tipped over, its top backwards; side: degrees its top leans outwards."""
    q = p - c
    if tip:
        s, k = np.sin(np.radians(tip)), np.cos(np.radians(tip))
        q = np.stack([q[..., 0], q[..., 1] * k - q[..., 2] * s, q[..., 1] * s + q[..., 2] * k], -1)
    if side:
        s, k = np.sin(np.radians(side)), np.cos(np.radians(side))
        q = np.stack([q[..., 0] * k - q[..., 1] * s, q[..., 0] * s + q[..., 1] * k, q[..., 2]], -1)
    a, b = np.linalg.norm(q / r, axis=-1), np.linalg.norm(q / (r * r), axis=-1)
    return a * (a - 1) / np.maximum(b, 1e-9)


def smin(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * .25


# ---- what looks like chance and is always the same ----
def unlike(q):
    """One number per point of a grid."""
    q = q.astype(np.int64)
    h = (q[..., 0] * 374761393 + q[..., 1] * 668265263 + q[..., 2] * 2147483647) & 0xffffffff
    h = ((h ^ (h >> 13)) * 1274126177) & 0xffffffff
    return ((h ^ (h >> 16)) & 0xffff) / 65535.


def noise(q):
    i = np.floor(q)
    f = q - i
    f = f * f * (3 - 2 * f)
    o = 0
    for c in range(8):
        k = np.array([c & 1, c >> 1 & 1, c >> 2 & 1])
        o = o + unlike(i + k) * np.prod(np.where(k, f, 1 - f), -1)
    return o


unit = lambda q: q / np.maximum(np.linalg.norm(q, axis=1, keepdims=True), 1e-9)
mix = lambda c, d, k: c + (np.asarray(d) - c) * np.clip(k, 0, 1)[:, None]
bell = lambda x, w: np.exp(-(x / w) ** 2)


class Beast:
    name = ''                                                            # its file in src/data, and in public/assets
    cell, low, high = .004, (-.13, -.012, -.52), (.13, .93, .67)
    triangles, hair = 7600, 300                                          # how many triangles its body is cut down to, how many locks stand out of it
    page = (512, 512, 256)                                               # how large its three pages are: colour, relief, the rest
    lies = {}                                                            # which way the hair of each part of it lies
    cuts = None                                                          # where a blade can part it: (point, which way the part that goes is), for its left side

    def __init__(self):
        D = json.load(open(os.path.join(HERE, f'../src/data/{self.name}.json')))
        self.T, self.F, self.H, self.tail = {k: np.array(p, float) for k, p in D['trunk'].items()}, np.array(D['front']), np.array(D['hind']), np.array(D['tail'])
        self.jaw, self.ear = np.array(D['jaw']), np.array(D['ear'])
        self.low, self.high = np.array(self.low), np.array(self.high)
        self.way = unit(np.array([np.array(self.lies[n.split('_')[0]], float) * ((-1, 1, 1) if n.endswith('_r') else (1, 1, 1)) for n in BONES]))

    # What each animal says of itself.
    def pieces(self):
        """Every piece of it: how it is added (metres over which it melts into the rest), whose bone it follows, its shape. |x| only: it is the same on both sides."""
        raise NotImplementedError

    def relief(self, p):
        """What can be counted on it. Metres, outwards."""
        return 0.

    def coat(self, P, n, W, J):
        """What every point of its skin looks like: colour (as light counts it), which way it faces, how smooth it is, how wet."""
        raise NotImplementedError

    def wide(self, P):
        """How far on each side of a joint the skin follows both bones."""
        raise NotImplementedError

    def tufts(self, main, m, a):
        """How many locks stand out of each triangle. main: whose bone it follows; m: which way it faces; a: its corners."""
        raise NotImplementedError

    def lock(self, rng, main):
        """How long, how wide a lock is there, and how much it stands out."""
        return rng.uniform(.020, .038) * (.8 if main.startswith('tail') else 1), rng.uniform(.0035, .0055), rng.uniform(.22, .5)

    # ---- its shape ----
    def field(self, p, who=False, bare=True):
        """How far each point is from its skin; who: which piece it is nearest to as well; bare: with what can be counted on it."""
        q = p.copy()
        q[..., 0] = np.abs(q[..., 0])
        d, near, best = None, None, None
        for i, (k, _, f) in enumerate(self.pieces()):
            e = f(q)
            d = e if d is None else smin(d, e, k)
            if who:
                near, best = (np.zeros(e.shape, int), e.copy()) if near is None else (np.where(e < best, i, near), np.minimum(e, best))
        if bare:
            d = d - self.relief(p)
        return (d, near) if who else d

    def grid(self):
        """The whole block: seen from afar first, then closely where its skin is."""
        n = np.round((self.high - self.low) / self.cell).astype(int) + 1
        ax = [self.low[i] + np.arange(n[i]) * self.cell for i in range(3)]
        half = np.arange(n[0])[ax[0] > -self.cell * 1.5]                  # one side, the other is its mirror
        step, m = 4, [len(half), n[1], n[2]]
        far = [np.minimum(np.arange(0, k + step, step), k - 1) for k in m]
        P = np.stack(np.meshgrid(ax[0][half][far[0]], ax[1][far[1]], ax[2][far[2]], indexing='ij'), -1)
        d = self.field(P, bare=False)                                    # what is only relief is painted afterwards
        near = [np.clip(np.round(np.arange(k) / step).astype(int), 0, len(f) - 1) for k, f in zip(m, far)]
        d = d[np.ix_(*near)]
        i = np.nonzero(np.abs(d) < self.cell * step * 1.8)
        P = np.stack([ax[0][half][i[0]], ax[1][i[1]], ax[2][i[2]]], -1)
        out = np.empty(len(P))
        for k in range(0, len(P), 200000):
            out[k:k + 200000] = self.field(P[k:k + 200000], bare=False)
        d[i] = out
        first = half[0]
        full = np.empty(n, np.float32)
        full[first:] = d
        full[:first] = full[n[0] - 1 - np.arange(first)]
        return full

    def carve(self):
        from skimage.measure import marching_cubes
        V, F, _, _ = marching_cubes(self.grid(), 0., spacing=(self.cell,) * 3)
        return V + self.low, F

    def normals(self, V, e=.0025):
        return unit(np.stack([self.field(V + np.eye(3)[i] * e) - self.field(V - np.eye(3)[i] * e) for i in range(3)], -1))

    # ---- fewer triangles, and a flat skin ----
    def thin(self, V, F):
        """Down to so many triangles, and laid flat."""
        import bpy
        bpy.ops.wm.read_factory_settings(use_empty=True)
        m = bpy.data.meshes.new(self.name)
        m.from_pydata(V.tolist(), [], F.tolist())
        o = bpy.data.objects.new(self.name, m)
        bpy.context.collection.objects.link(o)
        bpy.context.view_layer.objects.active = o
        o.select_set(True)
        o.modifiers.new('thin', 'DECIMATE').ratio = self.triangles / len(F)
        bpy.ops.object.modifier_apply(modifier='thin')
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.mesh.quads_convert_to_tris()
        bpy.ops.uv.smart_project(angle_limit=np.radians(72), island_margin=.006, area_weight=.3)
        bpy.ops.uv.pack_islands(rotate=True, scale=True, shape_method='CONCAVE', margin_method='FRACTION', margin=.004)
        bpy.ops.object.mode_set(mode='OBJECT')
        m = o.data
        P = np.empty(len(m.vertices) * 3)
        m.vertices.foreach_get('co', P)
        I = np.empty(len(m.loops), int)
        m.loops.foreach_get('vertex_index', I)
        U = np.empty(len(m.loops) * 2)
        m.uv_layers.active.data.foreach_get('uv', U)
        U = U.reshape(-1, 2)
        U[:, 1] = 1 - U[:, 1]                                             # pictures are read from the top
        return P.reshape(-1, 3), I.reshape(-1, 3), U.reshape(-1, 3, 2)

    def follows(self, P, I):
        """Which bones each point follows: the one of the piece it lies on, then that spreads over the skin, two or three centimetres on each side of a joint."""
        who = [b[0] for _, b, _ in self.pieces()]
        _, near = self.field(P, True)
        W = np.zeros((len(P), len(BONES)))
        right = P[:, 0] < 0
        for i, n in enumerate(near):
            b = who[n]
            W[i, B[b[:-1] + 'r' if right[i] and b.endswith('_l') else b]] = 1
        e = np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]])
        e = np.unique(np.sort(e, 1), axis=0)
        from scipy.sparse import coo_matrix
        l = np.linalg.norm(P[e[:, 0]] - P[e[:, 1]], axis=1)
        k = 1 / np.maximum(l, .002)
        A = coo_matrix((np.concatenate([k, k]), (np.concatenate([e[:, 0], e[:, 1]]), np.concatenate([e[:, 1], e[:, 0]]))), (len(P), len(P))).tocsr()
        A = A.multiply(1 / np.asarray(A.sum(1))).tocsr()
        size = np.zeros(len(P))
        np.add.at(size, e[:, 0], l)
        np.add.at(size, e[:, 1], l)
        size /= np.maximum(np.bincount(e.ravel(), minlength=len(P)), 1)   # how far one step of it goes
        steps = np.clip((self.wide(P) / size) ** 2, 1, 40)
        for i in range(int(steps.max())):
            t = np.clip(steps - i, 0, 1)[:, None] * .5
            W = W * (1 - t) + (A @ W) * t
        return four(W)

    # ---- its coat ----
    def on(self, W, J, *names):
        """How much each point belongs to these parts of it."""
        return sum((W * np.isin(J, [B[m] for m in B if m.split('_')[0] == k])).sum(1) for k in names)

    def strands(self, P, W, J, size, long=.034, wide=.0034):
        """Hair, one lock beside the other: 0 between them, 1 on top. Each part of it has its own way; where two of them meet, both are there."""
        out = np.zeros(len(P))
        for b in np.unique(J[W > .02]):
            w = (W * (J == b)).sum(1)
            k = np.flatnonzero(w > .02)
            f = self.way[b]
            g = np.cross(f, (0, 0, 1) if abs(f[2]) < .8 else (0, 1, 0))
            g /= np.linalg.norm(g)
            q = P[k] + (noise(P[k] / .035 + b)[:, None] - .5) * .009 * np.cross(f, g)
            z = size[k]
            c = np.stack([q @ f / z / long, q @ g / z / wide, q @ np.cross(f, g) / z / wide], 1)
            out[k] += w[k] * (noise(c + 31.7) * .62 + noise(c * 2.1 + 11.3) * .38)
        return np.clip((out - .24) / .5, 0, 1)

    def combed(self, P, n, W, J, size, much, long=.034, wide=.0034):
        """Which way each point faces once its hair is on it. much: how thick the hair is there."""
        f = unit((self.way[J] * W[..., None]).sum(1))
        f = unit(f - n * (f * n).sum(1, keepdims=True))
        a, e = np.cross(f, n), .0011
        g = (self.strands(P + a * e, W, J, size, long, wide) - self.strands(P - a * e, W, J, size, long, wide)) * much
        return unit(n - a * (g * .34)[:, None])

    def onto(self, p, d):
        """The point of its skin that one finds from p, going along d."""
        d = d / np.linalg.norm(d)
        for _ in range(40):
            p = p - d * self.field(p[None])[0] * .8
        return p

    def hidden(self, P, n):
        o = 0
        for d in (.012, .030, .065):
            o = o + np.clip(self.field(P + n * d, bare=False) / d, 0, 1)
        return np.clip(o / 3 * 1.15 - .1, .12, 1)

    def paint(self, P, I, U, J, W, size=1024):
        """Its three pages, point by point."""
        N = self.normals(P)
        lab = np.full((size, size), -1, np.int32)                         # which triangle each dot of the page belongs to
        for t, u in enumerate(U):
            q = np.round((u * size - .5) * 16).astype(np.int32)
            cv2.fillConvexPoly(lab, q, int(t), lineType=cv2.LINE_8, shift=4)
        iy, ix = np.nonzero(lab >= 0)
        t = lab[iy, ix]
        u = U[t]
        p = np.stack([(ix + .5) / size, (iy + .5) / size], 1)
        a, b, c = u[:, 0], u[:, 1], u[:, 2]
        det = (b[:, 1] - c[:, 1]) * (a[:, 0] - c[:, 0]) + (c[:, 0] - b[:, 0]) * (a[:, 1] - c[:, 1])
        det = np.where(np.abs(det) < 1e-12, 1e-12, det)
        l0 = ((b[:, 1] - c[:, 1]) * (p[:, 0] - c[:, 0]) + (c[:, 0] - b[:, 0]) * (p[:, 1] - c[:, 1])) / det
        l1 = ((c[:, 1] - a[:, 1]) * (p[:, 0] - c[:, 0]) + (a[:, 0] - c[:, 0]) * (p[:, 1] - c[:, 1])) / det
        l = np.clip(np.stack([l0, l1, 1 - l0 - l1], 1), 0, 1)
        l /= l.sum(1, keepdims=True)
        at = lambda A: (A[I[t]] * l[..., None]).sum(1)
        Q, n0 = at(P), at(N)
        n0 /= np.linalg.norm(n0, axis=1, keepdims=True)
        full = np.zeros((len(P), len(BONES)))
        np.put_along_axis(full, J, W, 1)
        w = at(full)
        best = np.argsort(-w, 1)[:, :4]
        w = np.take_along_axis(w, best, 1)
        w /= w.sum(1, keepdims=True)
        col, m, rough, ao = (np.zeros((len(Q), 3)), np.zeros((len(Q), 3)), np.zeros(len(Q)), np.zeros(len(Q)))
        for i in range(0, len(Q), 60000):
            k = slice(i, i + 60000)
            S_ = Q[k] - n0[k] * self.field(Q[k], bare=False)[:, None]
            n = self.normals(S_, .0016)
            col[k], m[k], rough[k], wet = self.coat(S_, n, w[k], best[k])
            ao[k] = np.maximum(self.hidden(S_, n), wet)
        e1, e2, d1, d2 = P[I[t, 1]] - P[I[t, 0]], P[I[t, 2]] - P[I[t, 0]], u[:, 1] - u[:, 0], u[:, 2] - u[:, 0]
        r = 1 / np.where(np.abs(k := d1[:, 0] * d2[:, 1] - d2[:, 0] * d1[:, 1]) < 1e-12, 1e-12, k)
        T_ = (e1 * d2[:, 1:2] - e2 * d1[:, 1:2]) * r[:, None]
        B_ = (e2 * d1[:, :1] - e1 * d2[:, :1]) * r[:, None]
        T_, B_ = unit(T_ - n0 * (T_ * n0).sum(1, keepdims=True)), unit(B_ - n0 * (B_ * n0).sum(1, keepdims=True))
        ts = np.stack([(m * T_).sum(1), -(m * B_).sum(1), np.maximum((m * n0).sum(1), .2)], 1)
        ts = unit(ts * v(.5, .5, 1))                                      # the game pushes relief twice as far (src/gfx/materials.js)
        srgb = np.where(col <= .0031308, col * 12.92, 1.055 * np.maximum(col, 1e-9) ** (1 / 2.4) - .055)
        pages = {}
        for name, val in (('color', srgb), ('normal', ts * .5 + .5), ('orm', np.stack([ao, rough, rough * 0], 1))):
            im = np.zeros((size, size, 3), np.float32)
            im[iy, ix] = val
            pages[name] = spread(im, lab >= 0)
        return pages

    def locks(self, P, N, I, U, J, W, lab):
        """Locks that stand out of it, each one a sliver of the page under it."""
        rng = np.random.default_rng(7)
        a = P[I]
        area = np.linalg.norm(np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]), axis=1)
        m = N[I].mean(1)
        main = np.array([BONES[J[t, W[t].argmax()]].split('_')[0] for t in I[:, 0]])
        want = self.tufts(main, m, a)
        pick = rng.choice(len(I), self.hair, p=want * area / (want * area).sum())
        out = [[] for _ in range(7)]
        for t in pick:
            l = rng.dirichlet((1, 1, 1))
            o, nn = l @ P[I[t]], l @ N[I[t]]
            nn /= np.linalg.norm(nn)
            i = I[t][l.argmax()]
            f = self.way[J[i, W[i].argmax()]] + rng.normal(0, .16, 3)
            f = f - nn * (f @ nn)
            f /= np.linalg.norm(f)
            g = np.cross(f, nn)
            long, wide, lift = self.lock(rng, main[t])
            k = len(out[0])
            for q, x in zip(out, ([o - g * wide - nn * .002, o + g * wide - nn * .002, o + f * long + nn * long * lift], [nn, nn, nn + f * .3], [l @ U[t]] * 3, [J[i]] * 3, [W[i]] * 3, [lab[t]] * 3, [[k, k + 1, k + 2], [k, k + 2, k + 1]])):
                q += x
        return [np.array(q) for q in out]

    # ---- where a blade can part it ----
    def parted(self, P, I, U, J, W, N):
        """Its skin cut at the joints, every part closed on both sides. Returns points, normals, places on the page, bones, weights, which part, which cut it closes (0: none), triangles."""
        from chars_cut import Mesh, border_loops, cap_faces, crossing_loops
        full = np.zeros((len(P), len(BONES)))
        np.put_along_axis(full, J, W, 1)
        m = Mesh(P, I, full, {'uv': U, 'n': N[I]})
        m.lab[:] = S['torso'] if self.cuts else 0
        planes = {}
        for up, down, p, n, near, bones in self.planes():
            n = n / np.linalg.norm(n)
            planes[up, down] = (n, p)
            d = (m.V - p) @ n
            faces = np.zeros(len(m.F), bool)
            for loop in crossing_loops(m, m.lab == S[up], d):
                q = m.V[np.unique(m.F[loop])] - p
                if np.linalg.norm(q - (q @ n)[:, None] * n, axis=1).min() < near:
                    faces[loop] = True
            d = m.split(faces, d, snap=.003, direction=n)
            c = d[m.F]
            side = (np.where(np.abs(c.max(1)) > np.abs(c.min(1)), c.max(1), c.min(1)) > 0).astype(int)
            reg = m.lab == S[up]
            part, A = m.pieces(reg, side, d), m.area()
            w = m.W[:, [B[b] for b in bones]].sum(1)[m.F].mean(1)
            for k in np.unique(part[reg]):
                f = part == k
                if (side[f] * A[f]).sum() > .5 * A[f].sum() and (w[f] * A[f]).sum() > .4 * A[f].sum():
                    m.lab[f] = S[down]
        # the skin, its points shared by the triangles of one part that agree there, then what closes each cut
        lab, F, uv, nrm = np.repeat(m.lab, 3), m.F.reshape(-1), m.C['uv'].reshape(-1, 2), unit(m.C['n'].reshape(-1, 3))
        _, first, back = np.unique(np.concatenate([F[:, None], lab[:, None], np.round(uv * 65535).astype(int)], 1), axis=0, return_index=True, return_inverse=True)
        out = [[m.V[F[first]]], [nrm[first]], [uv[first]], [m.W[F[first]]], [lab[first]], [np.zeros(len(first), int)], [back.reshape(-1, 3)]]
        base, told = len(first), []
        for (a, b), (n, p) in planes.items():
            for s, t, nn in ((S[a], S[b], n), (S[b], S[a], -n)):
                c = cap_faces(m, border_loops(m, s, t), nn, p, False)
                told.append(f'{a}-{b} {0 if c is None else len(c["tri"])}')
                if c is None:
                    continue
                k = c['src'] >= 0
                w = np.zeros((len(k), len(BONES)))
                w[k] = m.W[c['src'][k]]
                w[~k] = w[k].mean(0)
                for q, x in zip(out, (c['pos'], np.tile(c['n'], (len(k), 1)), c['uv'], w, np.full(len(k), s), np.full(len(k), 1 + t), c['tri'] + base)):
                    q.append(x)
                base += len(k)
        r = [np.concatenate(q) for q in out]
        if planes:
            print('cut:', ', '.join(told))
            print('triangles of each part:', {n: int((r[4][r[6][:, 0]] == i).sum()) for n, i in S.items()})
        J4, W4 = four(r[3])
        return r[0], r[1], r[2], J4, W4, r[4], r[5], r[6], (m.F, m.C['uv'], m.V, m.W, m.lab)

    def planes(self):
        """Every cut: from what, what goes, a point of the plane, which way the part that goes is, how near the point its edge has to pass, which bones it follows."""
        if not self.cuts:
            return
        legs = lambda names, s: [f'{n}_{s}' for n in names]
        flip = v(-1, 1, 1)
        C = {k: (np.array(p, float), np.array(n, float), r) for k, (p, n, r) in self.cuts.items()}
        yield ('torso', 'head', *C['neck'], ['neck', 'nape', 'head', 'jaw', 'ear_l', 'ear_r'])
        for s, q, k in (('l', 'L', v(1, 1, 1)), ('r', 'R', flip)):
            p, n, r = C['shoulder']
            yield 'torso', 'arm' + q, p * k, n * k, r, legs(('arm', 'fore', 'wrist', 'paw'), s)
        yield ('torso', 'pelvis', *C['waist'], ['pelvis', 'loin', 'tail0', 'tail1', 'tail2', 'tail3'] + legs(('thigh', 'shank', 'hock', 'foot'), 'l') + legs(('thigh', 'shank', 'hock', 'foot'), 'r'))
        for s, q, k in (('l', 'L', v(1, 1, 1)), ('r', 'R', flip)):
            for up, down, at, bones in (('arm', 'fore', 'elbow', ('fore', 'wrist', 'paw')), ('pelvis', 'thigh', 'hip', ('thigh', 'shank', 'hock', 'foot')), ('thigh', 'shin', 'knee', ('shank', 'hock', 'foot'))):
                p, n, r = C[at]
                yield up + (q if up != 'pelvis' else ''), down + q, p * k, n * k, r, legs(bones, s)

    def write(self, path, P, I, U, J, W, pages):
        """One mesh and three pages, in the shape the wardrobe of the game reads."""
        from chars_glb import Writer
        N = self.normals(P)
        *out, idx, (F, uv, V, full, lab) = self.parted(P, I, U, J, W, N)
        J4, W4 = four(full)
        near = self.normals(V)
        *more, tri = self.locks(V, near, F, uv, J4, W4, lab)
        base = len(out[0])
        cap = out.pop()
        out = [np.concatenate([a, b]) for a, b in zip(out, more)]
        cap, idx = np.concatenate([cap, np.zeros(len(more[0]), int)]), np.concatenate([idx, tri + base])
        n, w = unit(out[1]), np.round(out[4] * 255).astype(int)
        w[np.arange(len(w)), w.argmax(1)] += 255 - w.sum(1)
        g = Writer('the-veil ' + self.name)
        v8 = lambda q: q.astype(np.uint8)
        at = {'POSITION': g.acc(out[0].astype(np.float32), 'VEC3', 34962, True), 'NORMAL': g.acc(np.round(n * 127).astype(np.int8), 'VEC3', 34962, normalized=True), 'TEXCOORD_0': g.acc(np.round(np.clip(out[2], 0, 1) * 65535).astype(np.uint16), 'VEC2', 34962, normalized=True),
              'JOINTS_0': g.acc(v8(out[3]), 'VEC4', 34962), 'WEIGHTS_0': g.acc(v8(w), 'VEC4', 34962, normalized=True), '_SEG': g.acc(v8(out[5]), 'SCALAR', 34962), '_CAP': g.acc(v8(cap), 'SCALAR', 34962)}
        g.j['meshes'].append({'name': self.name, 'primitives': [{'attributes': at, 'indices': g.acc(idx.astype(np.uint16).ravel(), 'SCALAR', 34963)}]})
        for (name, q), size in zip((('color', 84), ('normal', 82), ('orm', 80)), self.page):
            im = cv2.resize(pages[name], (size, size), interpolation=cv2.INTER_AREA)
            _, b = cv2.imencode('.webp', (np.clip(im, 0, 1) * 255 + .5).astype(np.uint8)[..., ::-1], [cv2.IMWRITE_WEBP_QUALITY, q])
            g.image(b.tobytes(), 'image/webp', name)
        g.write(path)
        return len(out[0]), len(idx), os.path.getsize(path)

    # ---- a look at it without the game: points, thrown on paper ----
    def look(self, V, F, path, tone=None, size=760, views=((90, 0), (0, 0), (0, 42), (55, 30), (215, 42))):
        rng = np.random.default_rng(1)
        a = V[F]
        area = np.linalg.norm(np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]), axis=1)
        pick = rng.choice(len(F), 2200000, p=area / area.sum())
        r = np.sqrt(rng.random((len(pick), 1)))
        s = rng.random((len(pick), 1))
        w = np.concatenate([1 - r, r * (1 - s), r * s], 1)
        P = (a[pick] * w[..., None]).sum(1)
        n = np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0])
        n = (n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12))[pick]
        c = np.full((len(P), 3), .62) if tone is None else tone(pick, w)
        out, wide = [], (self.high - self.low).max() * 1.02
        for yaw, pitch in views:
            y, q = np.radians(yaw), np.radians(pitch)
            R = np.array([[1, 0, 0], [0, np.cos(q), -np.sin(q)], [0, np.sin(q), np.cos(q)]]) @ np.array([[np.cos(y), 0, -np.sin(y)], [0, 1, 0], [np.sin(y), 0, np.cos(y)]])
            p, m = (P - (self.high + self.low) / 2) @ R.T, n @ R.T
            X, Y = (p[:, 0] / wide + .5) * size, (.5 - p[:, 1] / wide) * size
            ix, iy = X.astype(int), Y.astype(int)
            ok = (ix >= 0) & (iy >= 0) & (ix < size) & (iy < size) & (m[:, 2] > 0)
            k = (iy * size + ix)[ok]
            o = np.argsort(p[ok, 2])
            light = np.clip(m[ok] @ (v(-.45, .75, .5) / np.linalg.norm(v(-.45, .75, .5))), 0, 1) * .8 + .2
            im = np.full((size * size, 3), v(.10, .03, .16))
            im[k[o]] = (c[ok] * light[:, None])[o]
            out.append(im.reshape(size, size, 3))
        im = np.concatenate(out, 1)
        cv2.imwrite(path, (np.clip(im, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)[..., ::-1])

    def make(self, argv):
        work = argv[1]
        os.makedirs(work, exist_ok=True)
        V, F = self.carve()
        print('carved', len(V), 'points', len(F), 'triangles')
        if '--look' in argv:
            return self.look(V, F, os.path.join(work, 'look.png'))
        P, I, U = self.thin(V, F)
        J, W = self.follows(P, I)
        print('thinned', len(P), 'points', len(I), 'triangles')
        pages = self.paint(P, I, U, J, W)
        for k, im in pages.items():
            cv2.imwrite(os.path.join(work, k + '.png'), (np.clip(im, 0, 1) * 255 + .5).astype(np.uint8)[..., ::-1])
        print('written: %d points, %d triangles, %d bytes' % self.write(os.path.join(argv[2], self.name + '.glb'), P, I, U, J, W, pages))


def four(W):
    """The four bones each point follows most."""
    best = np.argsort(-W, 1)[:, :4]
    w = np.take_along_axis(W, best, 1)
    w = np.where(w < .02 * w.sum(1, keepdims=True), 0, w)
    return best, w / w.sum(1, keepdims=True)


def spread(im, ok, far=14):
    """What lies between the pieces takes the colour of the nearest one: nothing dark comes in at the seams. Farther away it is plain, and weighs nothing."""
    from scipy.ndimage import distance_transform_edt
    d, k = distance_transform_edt(~ok, return_indices=True)
    out = im[k[0], k[1]]
    out[d > far] = im[ok].mean(0)
    return out
