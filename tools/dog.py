"""The dog: a thin one, black, grey at the muzzle. Carved out of distances, cut down to a few thousand triangles, painted hair by hair.

    python3 tools/dog.py WORK public/assets [--look]        about a minute; --look only carves him and shows him in WORK/look.png

Where his joints are is in src/data/dog.json. The file it makes is read like a garment (src/gfx/wardrobe.js, readGarment): one mesh, three pages."""
import json
import os
import sys

import cv2
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
D = json.load(open(os.path.join(HERE, '../src/data/dog.json')))
CELL = .004
LOW, HIGH = np.array([-.13, -.012, -.52]), np.array([.13, .93, .67])
v = lambda *a: np.array(a, float)
T, F, H = {k: np.array(p, float) for k, p in D['trunk'].items()}, np.array(D['front']), np.array(D['hind'])
TAIL = np.array(D['tail'])
# What each bone is called, in the order the game has them: the trunk, what hangs from it, then the legs, left ones first.
BONES = ['pelvis', 'loin', 'back', 'chest', 'neck', 'nape', 'head', 'jaw', 'ear_l', 'ear_r', 'tail0', 'tail1', 'tail2', 'tail3'] + [f'{n}_{s}' for s in 'lr' for n in ('blade', 'arm', 'fore', 'wrist', 'paw')] + [f'{n}_{s}' for s in 'lr' for n in ('thigh', 'shank', 'hock', 'foot')]
B = {n: i for i, n in enumerate(BONES)}


# ---- distances ----
def cone(p, a, b, ra, rb, flat=1.):
    """A round cone from a to b. flat: how wide it is across him, for as thick as it is along him."""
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


# Every piece of him: how it is added (metres over which it melts into the rest), whose bone it follows, its shape. |x| only: he is the same on both sides.
def pieces():
    t, f, h = T, F, H
    yield .001, ('chest',), lambda p: ball(p, v(0, .543, .105), v(.078, .130, .190), 6)                         # a deep and narrow cage
    yield .06, ('chest',), lambda p: ball(p, v(0, .470, .190), v(.048, .070, .085), -14)                        # the keel between his arms
    yield .07, ('back',), lambda p: ball(p, v(0, .588, -.035), v(.060, .082, .130), 5)
    yield .07, ('loin',), lambda p: ball(p, v(0, .609, -.150), v(.047, .058, .120), 8)                          # nothing in his belly
    yield .05, ('pelvis',), lambda p: ball(p, v(0, .600, -.270), v(.058, .061, .092), -16)
    yield .022, ('back',), lambda p: cone(p, v(0, .658, .10), v(0, .673, -.06), .010, .011)                     # his spine
    yield .022, ('loin',), lambda p: cone(p, v(0, .673, -.06), v(0, .665, -.20), .011, .012)
    yield .024, ('pelvis',), lambda p: cone(p, v(0, .665, -.20), v(0, .630, -.35), .012, .017)
    yield .024, ('pelvis',), lambda p: ball(p, v(.041, .646, -.212), v(.015, .013, .028), -10)                  # the two points of his hips
    yield .025, ('pelvis',), lambda p: ball(p, v(.032, .600, -.355), v(.015, .017, .017))
    yield .026, ('chest',), lambda p: ball(p, v(0, .664, .165), v(.024, .017, .055), 8)                         # withers
    yield .034, ('blade_l',), lambda p: ball(p, v(.052, .585, .205), v(.021, .092, .043), 28, -8)
    yield .034, ('arm_l',), lambda p: cone(p, f[1] + v(-.004, 0, -.006), f[2] + v(0, .004, 0), .040, .030, .8)
    yield .020, ('arm_l',), lambda p: ball(p, f[2] + v(.002, .006, -.016), v(.012, .016, .013))                 # the point of the elbow
    yield .020, ('fore_l',), lambda p: cone(p, f[2] + v(0, -.008, .006), f[3] + v(0, .07, -.001), .0270, .0160, .86)
    yield .003, ('fore_l',), lambda p: cone(p, f[3] + v(0, .07, -.001), f[3], .0160, .0138, .86)
    yield .010, ('wrist_l',), lambda p: ball(p, f[3] + v(0, -.002, .003), v(.0148, .024, .0150))
    yield .003, ('wrist_l',), lambda p: cone(p, f[3], f[4], .0134, .0146, .92)
    yield .016, ('paw_l',), lambda p: ball(p, f[4] + v(.001, -.020, .022), v(.0255, .0205, .038), -6)
    yield .045, ('thigh_l',), lambda p: ball(p, v(.052, .515, -.250), v(.031, .118, .070), -20)
    yield .040, ('thigh_l',), lambda p: cone(p, h[0] + v(.004, -.05, .02), h[1] + v(-.004, .012, -.008), .058, .034, .62)
    yield .018, ('shank_l',), lambda p: ball(p, h[1] + v(0, .002, .006), v(.020, .027, .020))                    # knee
    yield .020, ('shank_l',), lambda p: cone(p, h[1] + v(0, -.012, -.016), h[1] * .42 + h[2] * .58, .033, .0175, .72)
    yield .003, ('shank_l',), lambda p: cone(p, h[1] * .42 + h[2] * .58, h[2] + v(0, .012, .006), .0175, .0126, .72)
    yield .014, ('shank_l',), lambda p: cone(p, h[1] * .7 + h[2] * .3 + v(0, 0, -.030), h[2] + v(0, .020, -.014), .009, .0068)      # the tendon behind it
    yield .012, ('hock_l',), lambda p: ball(p, h[2] + v(0, .010, -.012), v(.0122, .019, .013), -20)
    yield .006, ('hock_l',), lambda p: cone(p, h[2] + v(0, 0, -.002), h[3], .0146, .0136, .92)
    yield .016, ('foot_l',), lambda p: ball(p, h[3] + v(.001, -.0195, .022), v(.0232, .0190, .036), -6)
    yield .05, ('neck',), lambda p: cone(p, t['neck'] + v(0, -.035, -.02), t['nape'] + v(0, -.010, 0), .068, .049, .74)
    yield .012, ('nape',), lambda p: cone(p, t['nape'] + v(0, -.010, 0), t['head'] + v(0, .004, -.004), .049, .043, .8)
    yield .025, ('head',), lambda p: ball(p, v(0, .822, .428), v(.0435, .038, .058), -8)                         # skull
    yield .018, ('head',), lambda p: ball(p, v(.028, .804, .432), v(.018, .026, .036))                           # what he bites with
    yield .026, ('head',), lambda p: cone(p, v(0, .810, .470), v(0, .788, .590), .0325, .0205, .86)
    yield .011, ('head',), lambda p: ball(p, v(.0215, .831, .474), v(.0115, .0090, .018), -10)                   # brows
    yield .010, ('head',), lambda p: ball(p, v(0, .795, .609), v(.0118, .0108, .0110))                           # nose
    yield .012, ('jaw',), lambda p: cone(p, v(0, .782, .468), v(0, .764, .578), .0225, .0130, .88)
    yield .016, ('ear_l',), lambda p: ball(p, v(.047, .860, .404), v(.0085, .024, .025), 10, 34)                 # his ears stand up, then fall over
    yield .012, ('ear_l',), lambda p: ball(p, v(.066, .862, .423), v(.022, .0068, .027), -26, 30)
    yield .024, ('tail0',), lambda p: cone(p, TAIL[0], TAIL[1], .0210, .0140)
    yield .002, ('tail1',), lambda p: cone(p, TAIL[1], TAIL[2], .0140, .0118)
    yield .002, ('tail2',), lambda p: cone(p, TAIL[2], TAIL[3], .0118, .0090)
    yield .002, ('tail3',), lambda p: cone(p, TAIL[3], TAIL[4], .0090, .0045)


def relief(p):
    """What can be counted on him: his ribs, the knots of his spine, the hollow behind them. Metres, outwards."""
    x, y, z = np.abs(p[..., 0]), p[..., 1], p[..., 2]
    s = z + (y - .60) * .42                                             # they lean back as they go down
    on = np.exp(-((z + .005 - .04) / .115) ** 4) * np.exp(-((y - .555) / .075) ** 4) * np.clip((x - .025) / .03, 0, 1)
    ribs = (np.cos(s * 2 * np.pi / .0285) * .5 + .5) ** 1.6 - .45
    knots = (np.cos(z * 2 * np.pi / .034) * .5 + .5) ** 2 * np.exp(-(x / .012) ** 2) * np.clip((y - .635) / .02, 0, 1) * (z < .16) * (z > -.33)
    return ribs * on * .0052 + knots * .0040


def field(p, who=False, bare=True):
    """How far each point is from his skin; who: which piece it is nearest to as well; bare: with what can be counted on him."""
    q = p.copy()
    q[..., 0] = np.abs(q[..., 0])
    d, near, best = None, None, None
    for i, (k, _, f) in enumerate(pieces()):
        e = f(q)
        if d is None:
            d = e
        else:
            d = smin(d, e, k)
        if who:
            near, best = (np.zeros(e.shape, int), e.copy()) if near is None else (np.where(e < best, i, near), np.minimum(e, best))
    if bare:
        d = d - relief(p)
    return (d, near) if who else d


def grid():
    """The whole block, piece by piece, each one only where it can be felt."""
    n = np.round((HIGH - LOW) / CELL).astype(int) + 1
    ax = [LOW[i] + np.arange(n[i]) * CELL for i in range(3)]
    half = np.arange(n[0])[ax[0] > -CELL * 1.5]                         # one side, the other is its mirror
    P = np.stack(np.meshgrid(ax[0][half], ax[1], ax[2], indexing='ij'), -1).astype(np.float32)
    d = field(P, bare=False).astype(np.float32)                          # what is only relief is painted afterwards
    first = half[0]
    full = np.empty(n, np.float32)
    full[first:] = d
    m = n[0] - 1 - np.arange(first)
    full[:first] = full[m]
    return full


def carve():
    from skimage.measure import marching_cubes
    V, F_, _, _ = marching_cubes(grid(), 0., spacing=(CELL,) * 3)
    return V + LOW, F_


def normals(V, e=.0025):
    g = np.stack([field(V + np.eye(3)[i] * e) - field(V - np.eye(3)[i] * e) for i in range(3)], -1)
    return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)


# ---- fewer triangles, and a flat skin ----
def thin(V, F_, left):
    """Down to so many triangles, and laid flat."""
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m = bpy.data.meshes.new('dog')
    m.from_pydata(V.tolist(), [], F_.tolist())
    o = bpy.data.objects.new('dog', m)
    bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    o.modifiers.new('thin', 'DECIMATE').ratio = left / len(F_)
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
    U[:, 1] = 1 - U[:, 1]                                               # pictures are read from the top
    return P.reshape(-1, 3), I.reshape(-1, 3), U.reshape(-1, 3, 2)


def follows(P, I):
    """Which bones each point follows: the one of the piece it lies on, then that spreads over the skin, two or three centimetres on each side of a joint."""
    who = [b[0] for _, b, _ in pieces()]
    _, near = field(P, True)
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
    size /= np.maximum(np.bincount(e.ravel(), minlength=len(P)), 1)     # how far one step of it goes
    wide = np.where(P[:, 1] > .45, .034, .016)
    wide = np.where((P[:, 2] > .40) & (P[:, 1] > .72), .011, wide)
    steps = np.clip((wide / size) ** 2, 1, 40)
    for i in range(int(steps.max())):
        t = np.clip(steps - i, 0, 1)[:, None] * .5
        W = W * (1 - t) + (A @ W) * t
    best = np.argsort(-W, 1)[:, :4]
    w = np.take_along_axis(W, best, 1)
    w[w < .02] = 0
    return best, w / w.sum(1, keepdims=True)


# ---- his coat ----
def unlike(q):
    """One number per point of a grid, always the same."""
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


# Which way the hair of each part of him lies.
LIES = {'pelvis': (0, -.25, -1), 'loin': (0, -.18, -1), 'back': (0, -.22, -1), 'chest': (0, -.42, -1), 'neck': (0, -.8, -.7), 'nape': (0, -.75, -.7), 'head': (0, .12, -1), 'jaw': (0, 0, -1), 'ear': (.7, -.35, .4),
        'tail0': (0, -.8, -.6), 'tail1': (0, -.95, -.35), 'tail2': (0, -1, 0), 'tail3': (0, -1, .2), 'blade': (.05, -.8, -.5), 'arm': (0, -.8, -.6), 'fore': (0, -1, -.12), 'wrist': (0, -1, .1), 'paw': (0, -.3, 1),
        'thigh': (.08, -.9, -.45), 'shank': (0, -.75, -.65), 'hock': (0, -1, .1), 'foot': (0, -.3, 1)}
WAY = np.array([np.array(LIES[n.split('_')[0]], float) * ((-1, 1, 1) if n.endswith('_r') else (1, 1, 1)) for n in BONES])
WAY /= np.linalg.norm(WAY, axis=1, keepdims=True)


def lies(W, J):
    f = (WAY[J] * W[..., None]).sum(1)
    return f / np.maximum(np.linalg.norm(f, axis=1, keepdims=True), 1e-9)


def strands(P, W, J, size, long=.034, wide=.0034):
    """Hair, one lock beside the other: 0 between them, 1 on top. Each part of him has its own way; where two of them meet, both are there."""
    out = np.zeros(len(P))
    for b in np.unique(J[W > .02]):
        w = (W * (J == b)).sum(1)
        k = np.flatnonzero(w > .02)
        f = WAY[b]
        g = np.cross(f, (0, 0, 1) if abs(f[2]) < .8 else (0, 1, 0))
        g /= np.linalg.norm(g)
        q = P[k] + (noise(P[k] / .035 + b)[:, None] - .5) * .009 * np.cross(f, g)
        z = size[k]
        c = np.stack([q @ f / z / long, q @ g / z / wide, q @ np.cross(f, g) / z / wide], 1)
        out[k] += w[k] * (noise(c + 31.7) * .62 + noise(c * 2.1 + 11.3) * .38)
    return np.clip((out - .24) / .5, 0, 1)


def eye():
    """The middle of his left eye, on his skin."""
    p, d = v(.024, .8185, .4870), v(.80, .34, .50) / np.linalg.norm(v(.80, .34, .50))
    for _ in range(40):
        p = p - d * field(p[None])[0] * .8
    return p


def coat(P, n, W, J):
    """What every point of his skin looks like: colour (as light counts it), which way it faces, how smooth it is, how hidden."""
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    on = lambda *names: sum((W * np.isin(J, [B[m] for m in B if m.split('_')[0] == k])).sum(1) for k in names)
    head, legs, ears = on('head', 'jaw'), on('fore', 'wrist', 'paw', 'hock', 'foot') + on('shank') * .5, on('ear')
    f = lies(W, J)
    f = f - n * (f * n).sum(1, keepdims=True)
    f /= np.maximum(np.linalg.norm(f, axis=1, keepdims=True), 1e-9)
    size = np.where(head + legs > .5, .55, 1.)
    h = strands(P, W, J, size)
    big = noise(P / .055 + 3.1) * .6 + noise(P / .021 + 9.7) * .4
    mix = lambda c, d, k: c + (np.asarray(d) - c) * np.clip(k, 0, 1)[:, None]
    up = np.clip(n[:, 1], 0, 1)
    c = np.tile(v(.062, .057, .054), (len(P), 1))
    c = mix(c, v(.112, .107, .106), up ** 1.5 * .8)                                                             # the moon has lain on his back for years
    c = mix(c, v(.120, .084, .056), np.clip((.50 - y) / .14, 0, 1) * (1 - np.clip(legs, 0, 1)) * .75)           # rust under him
    tan = np.clip(legs, 0, 1) * np.clip((.40 - y) / .16, 0, 1)
    c = mix(c, v(.180, .122, .076), tan * (.55 + .45 * big))
    c = mix(c, v(.150, .125, .098), np.exp(-((y - .515) / .055) ** 2) * np.clip((z - .235) / .03, 0, 1) * np.clip((.035 - x) / .02, 0, 1) * .8)    # a patch between his arms
    old = np.clip((z - .475) / .10, 0, 1) * head
    c = mix(c, v(.330, .318, .300), old * (.45 + .75 * big) * np.where(y > .812, .75, 1))                       # his muzzle is grey
    c = mix(c, v(.250, .240, .225), head * np.exp(-(((x - .020) / .008) ** 2 + ((y - .842) / .007) ** 2 + ((z - .480) / .012) ** 2)) * .9)
    c = mix(c, v(.060, .040, .034), ears * np.clip(-n[:, 1] * 1.5, 0, 1))
    c *= (.42 + 1.05 * h ** 1.25)[:, None]
    c = mix(c, v(.150, .148, .145), np.clip((strands(P, W, J, size, .05, .0021) - .86) * 6, 0, 1) * .45)       # white hairs among the others
    # what has happened to him: two old cuts on his right side, a bare place on his left hip
    for a, b, w in ((v(-.075, .60, .02), v(-.07, .515, .075), .0040), (v(-.074, .585, .055), v(-.072, .53, .095), .0030), (v(-.06, .56, -.235), v(-.072, .50, -.215), .0032)):
        t = np.clip(((P - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)
        e = np.linalg.norm(P - a - t[:, None] * (b - a), axis=1) + (big - .5) * .004
        c = mix(c, v(.155, .108, .092), np.clip((w * 1.6 - e) / w, 0, 1) * .85)
    e = np.linalg.norm((P - v(.055, .625, -.235)) / v(1, 1, 1.4), axis=1) + (big - .5) * .016
    bald = np.clip((.021 - e) / .007, 0, 1)
    c = mix(c, v(.120, .088, .076), bald * .8)
    # mud
    mud = np.clip((.17 - y + (big - .5) * .16) / .10, 0, 1)
    c = mix(c, v(.062, .049, .036) * (.7 + .5 * h[:, None]), mud * .62)
    # his feet, his mouth, his nose, his eyes
    side = np.where(y < .4, x - .066, 0)
    toes = np.clip(1 - np.abs(np.abs(side) - .0095 * (side != 0)) / .0022, 0, 1) + np.clip(1 - np.abs(side) / .0020, 0, 1)
    foot = on('paw', 'foot')
    c = mix(c, v(.010, .009, .008), toes * foot * np.clip(((y < .035) & (np.abs(n[:, 1]) < .95)) * 1., 0, 1) * .8)
    c = mix(c, v(.012, .011, .010), foot * np.clip((-n[:, 1] - .6) * 4, 0, 1))
    lip = .7715 + (z - .50) * -.10
    mouth = np.exp(-((y - lip) / .0024) ** 2) * np.clip((z - .485) / .015, 0, 1) * np.clip((.603 - z) / .01, 0, 1) * head
    c = mix(c, v(.006, .005, .005), mouth)
    nose = np.clip((.0145 - np.linalg.norm((P - v(0, .797, .612)) * v(1, 1, .9), axis=1)) / .003, 0, 1)
    c = mix(c, v(.009, .009, .010), nose)
    E = eye()
    d = np.linalg.norm(np.stack([x, y, z], 1) - E, axis=1)
    c = mix(c, v(.004, .004, .004), np.clip((.0112 - d) / .0025, 0, 1))
    ball_ = np.clip((.0072 - d) / .0012, 0, 1)
    c = mix(c, v(.130, .078, .030), ball_)
    c = mix(c, v(.003, .003, .003), np.clip((.0036 - d) / .0010, 0, 1))
    c = mix(c, v(.95, .95, .92), np.clip((.0019 - np.linalg.norm(np.stack([x, y, z], 1) - E - v(-.001, .0030, .0020), axis=1)) / .0006, 0, 1))
    wet = np.maximum(nose, np.clip((.0085 - d) / .001, 0, 1))
    # how it faces
    a = np.cross(f, n)
    e = .0011
    g = (strands(P + a * e, W, J, size) - strands(P - a * e, W, J, size)) * (1 - wet) * (1 - bald * .8)
    m = n - a * (g * .34)[:, None]
    m /= np.linalg.norm(m, axis=1, keepdims=True)
    rough = .88 - .12 * h + .10 * mud
    rough = rough + (.22 - rough) * wet
    return c, m, np.clip(rough, .15, 1), wet


def hidden(P, n):
    o = 0
    for d in (.012, .030, .065):
        o = o + np.clip(field(P + n * d, bare=False) / d, 0, 1)
    return np.clip(o / 3 * 1.15 - .1, .12, 1)


def paint(P, I, U, J, W, size=1024):
    """His three pages, point by point."""
    N = normals(P)
    lab = np.full((size, size), -1, np.int32)                           # which triangle each dot of the page belongs to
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
        S = Q[k] - n0[k] * field(Q[k], bare=False)[:, None]
        n = normals(S, .0016)
        col[k], m[k], rough[k], wet = coat(S, n, w[k], best[k])
        ao[k] = np.maximum(hidden(S, n), wet)
    e1, e2, d1, d2 = P[I[t, 1]] - P[I[t, 0]], P[I[t, 2]] - P[I[t, 0]], u[:, 1] - u[:, 0], u[:, 2] - u[:, 0]
    r = 1 / np.where(np.abs(k := d1[:, 0] * d2[:, 1] - d2[:, 0] * d1[:, 1]) < 1e-12, 1e-12, k)
    T_ = (e1 * d2[:, 1:2] - e2 * d1[:, 1:2]) * r[:, None]
    B_ = (e2 * d1[:, :1] - e1 * d2[:, :1]) * r[:, None]
    unit = lambda q: q / np.maximum(np.linalg.norm(q, axis=1, keepdims=True), 1e-12)
    T_, B_ = unit(T_ - n0 * (T_ * n0).sum(1, keepdims=True)), unit(B_ - n0 * (B_ * n0).sum(1, keepdims=True))
    ts = np.stack([(m * T_).sum(1), -(m * B_).sum(1), np.maximum((m * n0).sum(1), .2)], 1)
    ts = unit(ts * v(.5, .5, 1))                                        # the game pushes relief twice as far (src/gfx/materials.js)
    srgb = np.where(col <= .0031308, col * 12.92, 1.055 * np.maximum(col, 1e-9) ** (1 / 2.4) - .055)
    pages = {}
    for name, val in (('color', srgb), ('normal', ts * .5 + .5), ('orm', np.stack([ao, rough, rough * 0], 1))):
        im = np.zeros((size, size, 3), np.float32)
        im[iy, ix] = val
        pages[name] = spread(im, lab >= 0)
    return pages


def spread(im, ok, far=14):
    """What lies between the pieces takes the colour of the nearest one: nothing dark comes in at the seams. Farther away it is plain, and weighs nothing."""
    from scipy.ndimage import distance_transform_edt
    d, k = distance_transform_edt(~ok, return_indices=True)
    out = im[k[0], k[1]]
    out[d > far] = im[ok].mean(0)
    return out


def locks(P, N, I, U, J, W, n=300):
    """Locks that stand out of him, each one a sliver of the page under it: along his neck and his back, behind his thighs, under his tail."""
    rng = np.random.default_rng(7)
    a = P[I]
    area = np.linalg.norm(np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]), axis=1)
    m = N[I].mean(1)
    main = np.array([BONES[J[t, W[t].argmax()]].split('_')[0] for t in I[:, 0]])
    want = np.select([np.isin(main, ['neck', 'nape']), np.isin(main, ['tail0', 'tail1', 'tail2', 'tail3']), main == 'thigh', np.isin(main, ['chest', 'back', 'loin', 'pelvis', 'blade']), main == 'arm'],
                     [2.2 + 2 * np.clip(m[:, 1], 0, 1), 2.6 * (m[:, 2] < .2), 2.4 * (m[:, 2] < -.3), 1.8 * np.clip(m[:, 1] - .55, 0, 1) + .9 * np.clip(-m[:, 1] - .4, 0, 1), 1.2 * (m[:, 2] < -.2)], 0.)
    pick = rng.choice(len(I), n, p=want * area / (want * area).sum())
    V_, N_, U_, J_, W_, F_ = [], [], [], [], [], []
    for t in pick:
        l = rng.dirichlet((1, 1, 1))
        o, nn = l @ P[I[t]], l @ N[I[t]]
        nn /= np.linalg.norm(nn)
        i = I[t][l.argmax()]
        f = WAY[J[i, W[i].argmax()]] + rng.normal(0, .16, 3)
        f = f - nn * (f @ nn)
        f /= np.linalg.norm(f)
        g = np.cross(f, nn)
        long, wide, lift = rng.uniform(.020, .038), rng.uniform(.0035, .0055), rng.uniform(.22, .5)
        if main[t].startswith('tail'):
            long *= .8
        uv = l @ U[t]
        k = len(V_)
        V_ += [o - g * wide - nn * .002, o + g * wide - nn * .002, o + f * long + nn * long * lift]
        N_ += [nn, nn, nn + f * .3]
        U_ += [uv] * 3
        J_ += [J[i]] * 3
        W_ += [W[i]] * 3
        F_ += [[k, k + 1, k + 2], [k, k + 2, k + 1]]
    return tuple(np.array(q) for q in (V_, N_, U_, J_, W_, F_))


def write(path, P, N, I, U, J, W, pages):
    """One mesh and three pages, in the shape the wardrobe of the game reads."""
    sys.path.insert(0, HERE)
    from chars_glb import Writer
    corner = np.concatenate([I.reshape(-1, 1), np.round(U.reshape(-1, 2) * 65535).astype(int)], 1)
    k, back = np.unique(corner, axis=0, return_inverse=True)
    i = k[:, 0]
    out = [P[i], N[i], k[:, 1:] / 65535, J[i], W[i], back.reshape(-1, 3)]
    more = locks(P, N, I, U, J, W)
    out = [np.concatenate([a, b + (len(i) if q == 5 else 0)]) for q, (a, b) in enumerate(zip(out, more))]
    n = out[1] / np.linalg.norm(out[1], axis=1, keepdims=True)
    w = np.round(out[4] * 255).astype(int)
    w[np.arange(len(w)), w.argmax(1)] += 255 - w.sum(1)
    g = Writer('the-veil dog')
    v8 = lambda q: q.astype(np.uint8)
    at = {'POSITION': g.acc(out[0].astype(np.float32), 'VEC3', 34962, True), 'NORMAL': g.acc(np.round(n * 127).astype(np.int8), 'VEC3', 34962, normalized=True), 'TEXCOORD_0': g.acc(np.round(out[2] * 65535).astype(np.uint16), 'VEC2', 34962, normalized=True),
          'JOINTS_0': g.acc(v8(out[3]), 'VEC4', 34962), 'WEIGHTS_0': g.acc(v8(w), 'VEC4', 34962, normalized=True), '_SEG': g.acc(v8(w[:, 0] * 0), 'SCALAR', 34962), '_CAP': g.acc(v8(w[:, 0] * 0), 'SCALAR', 34962)}
    g.j['meshes'].append({'name': 'dog', 'primitives': [{'attributes': at, 'indices': g.acc(out[5].astype(np.uint16).ravel(), 'SCALAR', 34963)}]})
    for name, size, q in (('color', 512, 84), ('normal', 512, 82), ('orm', 256, 80)):
        im = cv2.resize(pages[name], (size, size), interpolation=cv2.INTER_AREA)
        _, b = cv2.imencode('.webp', (np.clip(im, 0, 1) * 255 + .5).astype(np.uint8)[..., ::-1], [cv2.IMWRITE_WEBP_QUALITY, q])
        g.image(b.tobytes(), 'image/webp', name)
    g.write(path)
    return len(out[0]), len(out[5]), os.path.getsize(path)


# ---- a look at him without the game: points, thrown on paper ----
def look(V, F_, path, tone=None, size=760, views=((90, 0), (0, 0), (0, 42), (55, 30), (215, 42))):
    rng = np.random.default_rng(1)
    a = V[F_]
    area = np.linalg.norm(np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]), axis=1)
    pick = rng.choice(len(F_), 2200000, p=area / area.sum())
    r = np.sqrt(rng.random((len(pick), 1)))
    s = rng.random((len(pick), 1))
    w = np.concatenate([1 - r, r * (1 - s), r * s], 1)
    P = (a[pick] * w[..., None]).sum(1)
    n = np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0])
    n = (n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12))[pick]
    c = np.full((len(P), 3), .62) if tone is None else tone(pick, w)
    out = []
    for yaw, pitch in views:
        y, q = np.radians(yaw), np.radians(pitch)
        R = np.array([[1, 0, 0], [0, np.cos(q), -np.sin(q)], [0, np.sin(q), np.cos(q)]]) @ np.array([[np.cos(y), 0, -np.sin(y)], [0, 1, 0], [np.sin(y), 0, np.cos(y)]])
        p, m = (P - v(0, .45, .05)) @ R.T, n @ R.T
        X, Y = (p[:, 0] / 1.2 + .5) * size, (.5 - p[:, 1] / 1.2) * size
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


if __name__ == '__main__':
    work = sys.argv[1]
    os.makedirs(work, exist_ok=True)
    V, F_ = carve()
    print('carved', len(V), 'points', len(F_), 'triangles')
    if '--look' in sys.argv:
        look(V, F_, os.path.join(work, 'look.png'))
        sys.exit()
    P, I, U = thin(V, F_, 7600)
    J, W = follows(P, I)
    print('thinned', len(P), 'points', len(I), 'triangles')
    np.savez(os.path.join(work, 'thin.npz'), P=P, I=I, U=U, J=J, W=W)
    pages = paint(P, I, U, J, W)
    for k, im in pages.items():
        cv2.imwrite(os.path.join(work, k + '.png'), (np.clip(im, 0, 1) * 255 + .5).astype(np.uint8)[..., ::-1])
    print('written: %d points, %d triangles, %d bytes' % write(os.path.join(sys.argv[2], 'dog.glb'), P, normals(P), I, U, J, W, pages))
