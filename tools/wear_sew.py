"""Sews clothes on the body of wear_body.py: a pattern drawn round him as a distance field, then the weight of the cloth does the folds.

A pattern is a function of points (n, 3) -> distance to the surface of the cloth, and a list of cuts (the cloth stays where they are positive)."""
import numpy as np
import bpy
from skimage.measure import marching_cubes


def smin(a, b, k):
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)


def step(a, b, x):
    x = np.clip((x - a) / (b - a), 0, 1)
    return x * x * (3 - 2 * x)


def tube(p, line, r, k=0):
    """Distance to a chain of cones: line (m, 3), radius at every point."""
    out = np.full(len(p), 9.)
    for a, b, ra, rb in zip(line[:-1], line[1:], r[:-1], r[1:]):
        ab = b - a
        t = np.clip((p - a) @ ab / (ab @ ab), 0, 1)
        d = np.linalg.norm(p - a - t[:, None] * ab, axis=1) - (ra + (rb - ra) * t)
        out = np.minimum(out, d) if not k else smin(out, d, k)
    return out


def along(p, line):
    """Way along a broken line, in metres from its start, of the point of it nearest to p."""
    best, s, l0 = np.full(len(p), 9.), np.zeros(len(p)), 0
    for a, b in zip(line[:-1], line[1:]):
        ab = b - a
        L = np.linalg.norm(ab)
        t = (p - a) @ ab / (L * L)
        if a is not line[0]:
            t = np.maximum(t, 0)
        if b is not line[-1]:
            t = np.minimum(t, 1)
        d = np.linalg.norm(p - a - t[:, None] * ab, axis=1)
        n = d < best
        best[n], s[n] = d[n], l0 + t[n] * L
        l0 += L
    return s, best


def sections(V, W, trunk, ys, wide=.012):
    """Half width, half depth and middle (z) of the trunk (or of both legs together) at every height."""
    own = W[:, trunk].sum(1) > .6
    P = V[own]
    out = []
    for y in ys:
        q = P[np.abs(P[:, 1] - y) < wide]
        out.append((np.abs(q[:, 0]).max(), np.ptp(q[:, 2]) / 2, (q[:, 2].max() + q[:, 2].min()) / 2) if len(q) > 8 else (np.nan,) * 3)
    out = np.array(out)
    for c in range(3):
        ok = ~np.isnan(out[:, c])
        out[:, c] = np.interp(ys, ys[ok], out[ok, c])
    return out


def stack(p, ys, sec, power=2.4):
    """Distance to a pile of rounded sections."""
    a, b, c = (np.interp(p[:, 1], ys, sec[:, i]) for i in range(3))
    r = (np.abs(p[:, 0] / a) ** power + np.abs((p[:, 2] - c) / b) ** power) ** (1 / power)
    return (r - 1) * np.minimum(a, b)


def mesh(field, box, size=.011, cuts=()):
    """The surface field = 0 inside the box, without what the cuts take away."""
    lo, hi = np.array(box[0], float), np.array(box[1], float)
    n = np.ceil((hi - lo) / size).astype(int) + 1
    g = np.stack(np.meshgrid(*(lo[i] + np.arange(n[i]) * size for i in range(3)), indexing='ij'), -1)
    d = field(g.reshape(-1, 3)).reshape(n)
    V, F, _, _ = marching_cubes(d.astype(np.float32), 0, spacing=(size,) * 3)
    V = V + lo
    F = F[:, ::-1].astype(int)
    a = V[F]
    s = np.einsum('ij,ij->i', np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]), a.mean(1) - V.mean(0)).sum()
    if s < 0:
        F = F[:, ::-1]
    for c in cuts:
        k = c(V)
        V, F = clip(V, F, k)
    return V, F


def clip(V, F, d):
    """Cuts the surface where d changes sign and keeps the positive side."""
    s = d > 0
    n = s[F].sum(1)
    keep, new, cache, faces = F[n == 3], [], {}, []

    def mid(i, j):
        k = (min(i, j), max(i, j))
        if k not in cache:
            t = d[k[0]] / (d[k[0]] - d[k[1]])
            cache[k] = len(V) + len(new)
            new.append(V[k[0]] + (V[k[1]] - V[k[0]]) * t)
        return cache[k]
    for f in F[(n == 1) | (n == 2)]:
        q = s[f]
        i = int(np.nonzero(q == (q.sum() == 1))[0][0])
        a, b, c = f[i], f[(i + 1) % 3], f[(i + 2) % 3]
        ab, ac = mid(a, b), mid(a, c)
        if q[i]:
            faces.append((a, ab, ac))
        else:
            faces += [(ab, b, c), (ab, c, ac)]
    V = np.vstack([V, new]) if new else V
    F = np.vstack([keep, np.array(faces, int).reshape(-1, 3)])
    return tidy(V, F)


def tidy(V, F, tol=.0015):
    """Without points nothing uses, without slivers."""
    key, inv = np.unique(np.round(V / tol).astype(np.int64), axis=0, return_inverse=True)
    inv = inv.reshape(-1)
    first = np.zeros(len(key), int)
    first[inv[::-1]] = np.arange(len(V))[::-1]
    F = inv[F]
    F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]
    u = np.unique(F)
    back = np.full(len(key), -1)
    back[u] = np.arange(len(u))
    return V[first[u]], back[F]


def even(V, F, size=.011, rounds=3):
    """Triangles of one size (blender's remesher does not know open borders, a few passes of relaxation do)."""
    o = thing('even', V, F)
    bpy.context.view_layer.objects.active = o
    import bmesh
    b = bmesh.new()
    b.from_mesh(o.data)
    for _ in range(rounds):
        long_ = [e for e in b.edges if e.calc_length() > size * 1.45]
        bmesh.ops.subdivide_edges(b, edges=long_, cuts=1)
        bmesh.ops.triangulate(b, faces=b.faces[:])
        short = [e for e in b.edges if e.calc_length() < size * .55 and not e.is_boundary and not any(v.is_boundary for v in e.verts)]
        bmesh.ops.collapse(b, edges=short, uvs=False)
        bmesh.ops.beautify_fill(b, faces=b.faces[:], edges=[e for e in b.edges if not e.is_boundary])
        bmesh.ops.smooth_vert(b, verts=[v for v in b.verts if not v.is_boundary], factor=.35, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    b.to_mesh(o.data)
    b.free()
    V, F = arrays(o.data)
    bpy.data.objects.remove(o)
    return V, F


def thing(name, V, F):
    m = bpy.data.meshes.new(name)
    m.from_pydata(V.tolist(), [], F.tolist())
    m.update()
    o = bpy.data.objects.new(name, m)
    bpy.context.scene.collection.objects.link(o)
    return o


def arrays(m):
    V = np.empty(len(m.vertices) * 3, np.float32)
    m.vertices.foreach_get('co', V)
    m.calc_loop_triangles()
    F = np.empty(len(m.loop_triangles) * 3, np.int32)
    m.loop_triangles.foreach_get('vertices', F)
    return V.reshape(-1, 3).astype(float), F.reshape(-1, 3).astype(int)


def wipe():
    for c in (bpy.data.objects, bpy.data.meshes):
        for o in list(c):
            c.remove(o)


# y up here, z up in blender: gravity is told to follow us
def drape(V, F, body, frames=60, pin=None, shrink=None, tight=.3, mass=.25, stiff=12, bend=.4, gap=.006, more=(), self_=True, quality=7, air=1.5, tear=None):
    """The cloth (V, F) falls on the body (V, F). pin, shrink: weights per vertex (held, drawn in). Returns the new places."""
    wipe()
    sc = bpy.context.scene
    sc.gravity = (0, -9.81, 0)
    for i, (bv, bf) in enumerate((body, *more)):
        b = thing(f'body{i}', np.asarray(bv), np.asarray(bf))
        b.modifiers.new('c', 'COLLISION')
        b.collision.thickness_outer, b.collision.thickness_inner = gap, .02
        b.collision.cloth_friction = 12
    o = thing('cloth', V, F)
    m = o.modifiers.new('cloth', 'CLOTH')
    s, c = m.settings, m.collision_settings
    s.quality, s.mass, s.air_damping = quality, mass, air
    s.tension_stiffness = s.compression_stiffness = stiff
    s.shear_stiffness, s.bending_stiffness = stiff * .5, bend
    s.tension_damping = s.compression_damping = 8
    c.use_collision, c.distance_min, c.collision_quality = True, gap, 4
    c.use_self_collision, c.self_distance_min = self_, .004
    if pin is not None:
        g = o.vertex_groups.new(name='pin')
        for i in np.nonzero(pin > 0)[0]:
            g.add([int(i)], float(pin[i]), 'REPLACE')
        s.vertex_group_mass, s.pin_stiffness = 'pin', 1
    if shrink is not None:
        g = o.vertex_groups.new(name='shrink')
        for i in np.nonzero(shrink > 0)[0]:
            g.add([int(i)], float(shrink[i]), 'REPLACE')
        s.vertex_group_shrink, s.shrink_min, s.shrink_max = 'shrink', 0, tight
    m.point_cache.frame_start, m.point_cache.frame_end = 1, frames
    sc.frame_start, sc.frame_end = 1, frames
    for f in range(1, frames + 1):
        sc.frame_set(f)
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get())
    out, _ = arrays(e.to_mesh())
    e.to_mesh_clear()
    return out


def thick(V, F, t=.003):
    """The same cloth with two sides and closed borders."""
    n = np.zeros_like(V)
    a = V[F]
    np.add.at(n, F.ravel(), np.repeat(np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]), 3, 0))
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]])
    k = np.sort(e, 1)
    u, inv, cnt = np.unique(k, axis=0, return_inverse=True, return_counts=True)
    rim = e[cnt[inv.reshape(-1)] == 1]
    N = len(V)
    side = np.concatenate([np.stack([rim[:, 1], rim[:, 0], rim[:, 0] + N], 1), np.stack([rim[:, 1], rim[:, 0] + N, rim[:, 1] + N], 1)])
    return np.vstack([V + n * t * .5, V - n * t * .5]), np.vstack([F, F[:, ::-1] + N, side])
