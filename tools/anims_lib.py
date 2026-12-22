"""Skeletal animation toolkit: read rigged glTF, retarget, edit, measure, pack.

Poses are kept as local joint rotations (F, 24, 4; quaternions xyzw) and hips positions (F, 3) in metres,
on the skeleton of one character. Y up, the character faces +Z, its left is +X.
"""
import json
import struct
import numpy as np

FPS = 30
JOINTS = ['Hips', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase',
          'Spine02', 'Spine01', 'Spine', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand',
          'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'neck', 'Head', 'head_end', 'headfront']
PARENT_NAMES = [None, 'Hips', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'Hips', 'RightUpLeg', 'RightLeg', 'RightFoot',
                'Hips', 'Spine02', 'Spine01', 'Spine', 'LeftShoulder', 'LeftArm', 'LeftForeArm',
                'Spine', 'RightShoulder', 'RightArm', 'RightForeArm', 'Spine', 'neck', 'Head', 'Head']
J = {n: i for i, n in enumerate(JOINTS)}
PARENTS = [-1 if p is None else J[p] for p in PARENT_NAMES]
MIRROR = [J[n.replace('Left', '#').replace('Right', 'Left').replace('#', 'Right')] for n in JOINTS]
X, Y, Z = np.eye(3)


# ---------------------------------------------------------------- quaternions (xyzw)
def norm(v, axis=-1):
    return v / np.maximum(np.linalg.norm(v, axis=axis, keepdims=True), 1e-12)


def qmul(a, b):
    a, b = np.broadcast_arrays(np.asarray(a, float), np.asarray(b, float))
    ax, ay, az, aw = np.moveaxis(a, -1, 0)
    bx, by, bz, bw = np.moveaxis(b, -1, 0)
    return np.stack([aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx,
                     aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz], -1)


def qinv(q):
    return np.asarray(q, float) * np.array([-1, -1, -1, 1.0])


def qrot(q, v):
    q, v = np.asarray(q, float), np.asarray(v, float)
    u, w = q[..., :3], q[..., 3:]
    t = 2 * np.cross(u, v)
    return v + w * t + np.cross(u, t)


def qexp(r):
    """rotation vector -> quaternion"""
    r = np.asarray(r, float)
    a = np.linalg.norm(r, axis=-1, keepdims=True)
    return np.concatenate([r * np.where(a < 1e-8, 0.5, np.sin(a / 2) / np.maximum(a, 1e-12)), np.cos(a / 2)], -1)


def qlog(q):
    """quaternion -> rotation vector, shortest way"""
    q = np.asarray(q, float)
    q = np.where(q[..., 3:] < 0, -q, q)
    s = np.linalg.norm(q[..., :3], axis=-1, keepdims=True)
    a = 2 * np.arctan2(s, q[..., 3:])
    return q[..., :3] * np.where(s < 1e-9, 2.0, a / np.maximum(s, 1e-12))


def qaxis(axis, ang):
    return qexp(norm(np.asarray(axis, float)) * np.asarray(ang, float)[..., None])


def qslerp(a, b, t):
    t = np.asarray(t, float)
    return norm(qmul(a, qexp(qlog(qmul(qinv(a), b)) * t[..., None])))


def qbetween(u, v):
    """shortest rotation taking direction u to direction v"""
    u, v = np.broadcast_arrays(norm(np.asarray(u, float)), norm(np.asarray(v, float)))
    q = np.concatenate([np.cross(u, v), 1 + (u * v).sum(-1, keepdims=True)], -1)
    bad = q[..., 3] < 1e-6
    if np.any(bad):
        alt = np.cross(u, np.where(np.abs(u[..., :1]) < 0.9, X, Y))
        q = np.where(bad[..., None], np.concatenate([norm(alt), np.zeros_like(q[..., 3:])], -1), q)
    return norm(q)


def matq(m):
    """rotation matrices (..., 3, 3) -> quaternions"""
    m = np.asarray(m, float)
    K = np.empty(m.shape[:-2] + (4, 4))
    xx, xy, xz = m[..., 0, 0], m[..., 0, 1], m[..., 0, 2]
    yx, yy, yz = m[..., 1, 0], m[..., 1, 1], m[..., 1, 2]
    zx, zy, zz = m[..., 2, 0], m[..., 2, 1], m[..., 2, 2]
    K[..., 0, 0], K[..., 0, 1], K[..., 0, 2], K[..., 0, 3] = xx - yy - zz, xy + yx, xz + zx, zy - yz
    K[..., 1, 0], K[..., 1, 1], K[..., 1, 2], K[..., 1, 3] = xy + yx, yy - xx - zz, yz + zy, xz - zx
    K[..., 2, 0], K[..., 2, 1], K[..., 2, 2], K[..., 2, 3] = xz + zx, yz + zy, zz - xx - yy, yx - xy
    K[..., 3, 0], K[..., 3, 1], K[..., 3, 2], K[..., 3, 3] = zy - yz, xz - zx, yx - xy, xx + yy + zz
    return np.linalg.eigh(K / 3)[1][..., :, -1]


def qmat(q):
    q = np.asarray(q, float)
    x, y, z, w = np.moveaxis(q, -1, 0)
    return np.stack([np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], -1),
                     np.stack([2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], -1),
                     np.stack([2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)], -1)], -2)


def qcont(q):
    """same hemisphere from one frame to the next (axis 0)"""
    q = np.array(q, float)
    for f in range(1, len(q)):
        s = (q[f] * q[f - 1]).sum(-1, keepdims=True) < 0
        q[f] = np.where(s, -q[f], q[f])
    return q


def frame_q(y, z):
    """orientation whose local +Y is y and whose local +Z is as close as possible to z"""
    y = norm(np.asarray(y, float))
    z = np.asarray(z, float)
    z = norm(z - (z * y).sum(-1, keepdims=True) * y)
    return matq(np.stack([np.cross(y, z), y, z], -1))


# ---------------------------------------------------------------- glTF
CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


def read_glb(path):
    b = open(path, 'rb').read()
    total, off, js, bn = struct.unpack('<III', b[:12])[2], 12, None, b''
    while off < total:
        n, t = struct.unpack('<II', b[off:off + 8])
        d = b[off + 8:off + 8 + n]
        off += 8 + n
        if t == 0x4E4F534A:
            js = json.loads(d)
        elif t == 0x004E4942:
            bn = d
    return js, bn


def accessor(js, bn, i):
    a = js['accessors'][i]
    bv = js['bufferViews'][a['bufferView']]
    o, n, dt = bv.get('byteOffset', 0) + a.get('byteOffset', 0), NC[a['type']], np.dtype(CT[a['componentType']])
    st, sz = bv.get('byteStride') or n * dt.itemsize, n * dt.itemsize
    raw = np.frombuffer(bn, np.uint8, st * (a['count'] - 1) + sz, o)
    idx = np.arange(a['count'])[:, None] * st + np.arange(sz)[None]
    v = np.frombuffer(raw[idx].tobytes(), dt).reshape(a['count'], n)
    if a.get('normalized'):
        v = v.astype(float) / np.iinfo(dt).max
    return v


class Skel:
    """Rest pose of one character, in metres."""

    def __init__(s, path, name=None):
        js, bn = read_glb(path)
        s.path, s.name, nodes, par = path, name or path, js['nodes'], {}
        for i, n in enumerate(nodes):
            for c in n.get('children') or []:
                par[c] = i
        ids = {n.get('name'): i for i, n in enumerate(nodes)}
        s.ids = ids
        W = {}

        def world(i):
            if i not in W:
                n = nodes[i]
                m = np.eye(4)
                m[:3, :3] = qmat(n.get('rotation', [0, 0, 0, 1])) * np.array(n.get('scale', [1, 1, 1]))
                m[:3, 3] = n.get('translation', [0, 0, 0])
                W[i] = world(par[i]) @ m if i in par else m
            return W[i]
        M = np.stack([world(ids[n]) for n in JOINTS])
        s.rp = M[:, :3, 3].copy()                                            # rest world positions
        s.rw = matq(norm(M[:, :3, :3].transpose(0, 2, 1)).transpose(0, 2, 1))  # rest world rotations
        s.js, s.bn = js, bn
        s.finish()

    def finish(s):
        s.off, s.rq = np.zeros((24, 3)), np.zeros((24, 4))
        for i, p in enumerate(PARENTS):
            s.off[i] = s.rp[i] if p < 0 else qrot(qinv(s.rw[p]), s.rp[i] - s.rp[p])
            s.rq[i] = s.rw[i] if p < 0 else qmul(qinv(s.rw[p]), s.rw[i])
        d = lambda a, b: float(np.linalg.norm(s.rp[J[a]] - s.rp[J[b]]))
        s.thigh = {k: d(k + 'UpLeg', k + 'Leg') for k in ('Left', 'Right')}
        s.shin = {k: d(k + 'Leg', k + 'Foot') for k in ('Left', 'Right')}
        s.arm = {k: d(k + 'Arm', k + 'ForeArm') for k in ('Left', 'Right')}
        s.fore = {k: d(k + 'ForeArm', k + 'Hand') for k in ('Left', 'Right')}
        s.leg = float(s.rp[0, 1])                                            # hips height at rest

    def mesh(s):
        """rest vertices (world), triangles, uv, joint indices (our order), weights, colour per vertex"""
        if hasattr(s, '_mesh'):
            return s._mesh
        js, bn = s.js, s.bn
        node = next(n for n in js['nodes'] if 'mesh' in n and 'skin' in n)
        pr, sk = js['meshes'][node['mesh']]['primitives'][0], js['skins'][node['skin']]
        at = pr['attributes']
        v = accessor(js, bn, at['POSITION']).astype(float)
        f = accessor(js, bn, pr['indices']).reshape(-1, 3).astype(np.int32)
        remap = np.array([J[js['nodes'][j]['name']] for j in sk['joints']])
        jo = remap[accessor(js, bn, at['JOINTS_0'])]
        w = accessor(js, bn, at['WEIGHTS_0']).astype(float)
        w = w / w.sum(1, keepdims=True)
        ibm = accessor(js, bn, sk['inverseBindMatrices']).astype(float).reshape(-1, 4, 4).transpose(0, 2, 1)
        inv = np.zeros((24, 4, 4))
        inv[remap] = ibm
        rest = np.eye(4)[None].repeat(24, 0)
        rest[:, :3, :3], rest[:, :3, 3] = qmat(s.rw), s.rp
        k = np.linalg.norm(np.linalg.inv(inv[0])[:3, 0])                       # joint units of the file -> metres
        T = rest @ np.diag([k, k, k, 1.0]) @ inv
        hv = np.concatenate([v, np.ones((len(v), 1))], 1)
        rv = np.einsum('vk,vkab,vb->va', w, T[jo], hv)[:, :3]
        col = np.full((len(v), 3), 0.62)
        seg = accessor(js, bn, at['_SEG'])[:, 0] if '_SEG' in at else None
        cap = accessor(js, bn, at['_CAP'])[:, 0] if '_CAP' in at else None
        if 'TEXCOORD_0' in at:
            try:
                import cv2
                uv = accessor(js, bn, at['TEXCOORD_0']).astype(float)
                mat = js['materials'][pr['material']]['pbrMetallicRoughness']
                t = js['textures'][mat['baseColorTexture']['index']]
                src = t.get('source', t.get('extensions', {}).get('EXT_texture_webp', {}).get('source'))
                bv = js['bufferViews'][js['images'][src]['bufferView']]
                raw = np.frombuffer(bn, np.uint8, bv['byteLength'], bv.get('byteOffset', 0))
                img = cv2.blur(cv2.imdecode(raw, cv2.IMREAD_COLOR), (5, 5))[..., ::-1] / 255.0
                h, wd = img.shape[:2]
                col = img[np.clip((uv[:, 1] % 1) * h, 0, h - 1).astype(int), np.clip((uv[:, 0] % 1) * wd, 0, wd - 1).astype(int)]
            except Exception:
                pass
        if cap is not None:
            f = f[(cap[f] == 0).all(1)]
        s._mesh = dict(v=rv, f=f, j=jo, w=w, c=col, seg=seg)
        return s._mesh

    def soles(s):
        """points under each foot, in the local space of Foot and ToeBase"""
        if hasattr(s, '_soles'):
            return s._soles
        m, out = s.mesh(), {}
        dom = m['j'][np.arange(len(m['j'])), m['w'].argmax(1)]
        for side in ('Left', 'Right'):
            pts = []
            for jn in ('Foot', 'ToeBase'):
                j = J[side + jn]
                v = m['v'][(dom == j)]
                if len(v) == 0:
                    v = s.rp[[j]] * [1, 0, 1]
                v = v[v[:, 1] < np.percentile(v[:, 1], 12) + 0.012]
                pts.append((j, qrot(qinv(s.rw[j]), v - s.rp[j])))
            out[side] = pts
        s._soles = out
        return out


def load_clip(path, index=0):
    """the animation of a glb, on the skeleton of that same file"""
    sk = Skel(path)
    js, bn = sk.js, sk.bn
    an = js['animations'][index]
    par = {c: i for i, n in enumerate(js['nodes']) for c in (n.get('children') or [])}
    top = js['nodes'][par[sk.ids['Hips']]]
    k = np.array(top.get('scale', [1, 1, 1]), float)
    times = max((accessor(js, bn, sm['input'])[:, 0] for sm in an['samplers']), key=len)
    F = int(round(float(times[-1] - times[0]) * FPS)) + 1
    t = times[0] + np.arange(F) / FPS
    q = sk.rq[None].repeat(F, 0).copy()
    h = np.zeros((F, 3)) + sk.rp[0]
    for c in an['channels']:
        name, path_ = js['nodes'][c['target']['node']].get('name'), c['target']['path']
        if name not in J or path_ == 'scale' or (path_ == 'translation' and name != 'Hips'):
            continue
        sm = an['samplers'][c['sampler']]
        ti, v = accessor(js, bn, sm['input'])[:, 0].astype(float), accessor(js, bn, sm['output']).astype(float)
        if len(ti) == 1:
            r = v.repeat(F, 0)
        else:
            i = np.clip(np.searchsorted(ti, t, 'right') - 1, 0, len(ti) - 2)
            u = np.clip((t - ti[i]) / (ti[i + 1] - ti[i]), 0, 1)
            r = qslerp(v[i], v[i + 1], u) if path_ == 'rotation' else v[i] + (v[i + 1] - v[i]) * u[:, None]
        if path_ == 'rotation':
            q[:, J[name]] = norm(r)
        else:
            h = r * k
    return Clip(sk, qcont(q), h)


# ---------------------------------------------------------------- clips
class Clip:
    def __init__(s, skel, q, h, travel=None):
        s.sk, s.q, s.h = skel, np.array(q, float), np.array(h, float)
        s.travel = np.zeros(len(s.q)) if travel is None else np.array(travel, float)

    F = property(lambda s: len(s.q))
    dur = property(lambda s: (len(s.q) - 1) / FPS)
    t = property(lambda s: np.arange(len(s.q)) / FPS)

    def copy(s):
        return Clip(s.sk, s.q, s.h, s.travel)

    def fk(s):
        """world positions (F,24,3) and rotations (F,24,4)"""
        P, W = np.zeros((s.F, 24, 3)), np.zeros((s.F, 24, 4))
        for i, p in enumerate(PARENTS):
            if p < 0:
                P[:, i], W[:, i] = s.h, s.q[:, i]
            else:
                P[:, i] = P[:, p] + qrot(W[:, p], s.sk.off[i])
                W[:, i] = qmul(W[:, p], s.q[:, i])
        return P, W

    def set_world(s, W):
        """local rotations from world rotations"""
        for i, p in enumerate(PARENTS):
            s.q[:, i] = W[:, i] if p < 0 else qmul(qinv(W[:, p]), W[:, i])
        s.q = qcont(norm(s.q))
        return s

    def delta(s):
        """world rotation of every joint relative to the rest pose"""
        return qmul(s.fk()[1], qinv(s.sk.rw))


STRAIGHT = [J[n] for n in ('LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand',
                           'LeftUpLeg', 'LeftLeg', 'RightUpLeg', 'RightLeg')]


def retarget(clip, skel, keep=()):
    """same limb directions in the world on another skeleton. keep: joints that keep their own rest offset (posture)"""
    D = clip.delta()
    W = np.zeros((clip.F, 24, 4))
    for i in range(24):
        a = skel.rw[i]
        if i in STRAIGHT and JOINTS[i] not in keep:
            a = qmul(qbetween(qrot(skel.rw[i], Y), qrot(clip.sk.rw[i], Y)), a)
        W[:, i] = qmul(D[:, i], a)
    k = skel.leg / clip.sk.leg
    out = Clip(skel, W.copy(), clip.h * k, clip.travel * k)
    return out.set_world(W)


def mirror(clip):
    """left and right exchanged (through world rotations, so that small rig asymmetries stay where they are)"""
    D = clip.delta()[:, MIRROR] * np.array([1, -1, -1, 1.0])
    out = Clip(clip.sk, clip.q, clip.h * [-1, 1, 1], clip.travel)
    return out.set_world(qmul(D, clip.sk.rw))


def sample(clip, frames):
    """clip at fractional frames (clamped); cubic on positions, slerp on rotations"""
    f = np.clip(np.asarray(frames, float), 0, clip.F - 1)
    i = np.minimum(f.astype(int), max(clip.F - 2, 0))
    u = f - i
    k = np.minimum(i + 1, clip.F - 1)
    a, b = clip.q[i], clip.q[k]
    q = qslerp(a, b, np.repeat(u[:, None], 24, 1))
    from scipy.interpolate import CubicSpline
    if clip.F > 3:
        h, tr = CubicSpline(np.arange(clip.F), clip.h)(f), CubicSpline(np.arange(clip.F), clip.travel)(f)
    else:
        h, tr = clip.h[i] + (clip.h[k] - clip.h[i]) * u[:, None], clip.travel[i] + (clip.travel[k] - clip.travel[i]) * u
    return Clip(clip.sk, qcont(q), h, tr)


def cut(clip, a, b):
    return Clip(clip.sk, clip.q[a:b + 1], clip.h[a:b + 1], clip.travel[a:b + 1])


def warp(clip, pairs):
    """re-time: pairs of (new time s, source time s), monotone cubic in between"""
    from scipy.interpolate import PchipInterpolator
    n, o = np.array(pairs, float).T
    F = int(round(n[-1] * FPS)) + 1
    m = PchipInterpolator(n, o)(np.minimum(np.arange(F) / FPS, n[-1]))
    return sample(clip, m * FPS)


def blend(a, b, w, joints=None):
    """a -> b by weight w (scalar, (F,) or (F,24)); hips position follows the Hips weight"""
    w = np.asarray(w, float)
    w = np.broadcast_to(w if w.ndim == 2 else np.atleast_1d(w)[:, None], (a.F, 24)).copy()
    if joints is not None:
        m = np.zeros(24)
        m[[J[n] for n in joints]] = 1
        w = w * m
    out = a.copy()
    out.q = qcont(qslerp(a.q, b.q, w))
    out.h = a.h + (b.h - a.h) * w[:, :1]
    out.travel = a.travel + (b.travel - a.travel) * w[:, 0]
    return out


def join(a, b, over):
    """a then b, cross-faded over `over` frames"""
    n = a.F + b.F - over
    ia, ib = np.minimum(np.arange(n), a.F - 1), np.clip(np.arange(n) - (a.F - over), 0, b.F - 1)
    A, B = Clip(a.sk, a.q[ia], a.h[ia], a.travel[ia]), Clip(b.sk, b.q[ib], b.h[ib], b.travel[ib])
    return blend(A, B, smooth01((np.arange(n) - (a.F - over)) / max(over - 1, 1)))


def smooth01(x):
    x = np.clip(np.asarray(x, float), 0, 1)
    return x * x * (3 - 2 * x)


def bump(t, a, b, c, d):
    """0 before a, rises to 1 at b, stays until c, back to 0 at d"""
    return smooth01((np.asarray(t, float) - a) / max(b - a, 1e-6)) * (1 - smooth01((np.asarray(t, float) - c) / max(d - c, 1e-6)))


def keys(t, ks, kind='pchip'):
    """values from keys [(time, value or list)], smooth; flat outside"""
    from scipy.interpolate import PchipInterpolator, CubicSpline
    k = np.array([a for a, _ in ks], float)
    v = np.array([np.atleast_1d(np.asarray(b, float)) for _, b in ks])
    tt = np.clip(np.asarray(t, float), k[0], k[-1])
    if len(k) == 1:
        r = np.repeat(v, len(tt), 0)
    elif kind == 'spline' and len(k) > 2:
        r = CubicSpline(k, v, bc_type='clamped')(tt)
    else:
        r = PchipInterpolator(k, v)(tt)
    return r[:, 0] if r.shape[1] == 1 else r


def lowpass(x, sigma, loop=False):
    from scipy.ndimage import gaussian_filter1d
    return gaussian_filter1d(np.asarray(x, float), sigma, axis=0, mode='wrap' if loop else 'nearest')


def smooth_rot(q, sigma, loop=False):
    """gaussian smoothing of quaternion tracks (F, ..., 4)"""
    return norm(lowpass(qcont(q), sigma, loop))


# ---------------------------------------------------------------- pose editing
def turn(clip, joint, r):
    """adds a rotation given in character space (rotation vector, radians, (3,) or (F,3)) to a joint and all it carries"""
    j = J[joint]
    W = clip.fk()[1]
    p = PARENTS[j]
    dq = qexp(np.broadcast_to(np.asarray(r, float), (clip.F, 3)))
    w = qmul(dq, W[:, j])
    clip.q[:, j] = w if p < 0 else qmul(qinv(W[:, p]), w)
    return clip


def turn_local(clip, joint, r):
    """adds a rotation in the joint's own space (rotation vector)"""
    clip.q[:, J[joint]] = qmul(clip.q[:, J[joint]], qexp(np.broadcast_to(np.asarray(r, float), (clip.F, 3))))
    return clip


def spine(clip, r, share=(0.3, 0.35, 0.35), head=0.0):
    """bend or twist spread over the three spine joints; head: how much of it the neck gives back"""
    r = np.broadcast_to(np.asarray(r, float), (clip.F, 3))
    for n, k in zip(('Spine02', 'Spine01', 'Spine'), share):
        turn(clip, n, r * k)
    if head:
        turn(clip, 'neck', -r * head * 0.5)
        turn(clip, 'Head', -r * head * 0.5)
    return clip


def ik(clip, root, mid, end, target, pole=None, weight=1.0, stretch=0.995):
    """two-bone IK in world space; keeps the present bending plane unless a pole direction is given.
    The end joint keeps its world rotation."""
    a, b, c = J[root], J[mid], J[end]
    P, W = clip.fk()
    target = np.broadcast_to(np.asarray(target, float), (clip.F, 3))
    w = np.broadcast_to(np.asarray(weight, float), (clip.F,))[:, None]
    target = P[:, c] + (target - P[:, c]) * w
    A, B, C = P[:, a], P[:, b], P[:, c]
    l1, l2 = np.linalg.norm(clip.sk.off[b]), np.linalg.norm(clip.sk.off[c])
    d = target - A
    L = np.clip(np.linalg.norm(d, axis=1), abs(l1 - l2) + 1e-4, (l1 + l2) * stretch)
    dirn = norm(d)
    bend = B - A
    if pole is not None:
        pw = np.broadcast_to(np.asarray(pole, float), (clip.F, 3))
        bend = norm(bend - (bend * dirn).sum(1, keepdims=True) * dirn) * (1 - w) + norm(pw - (pw * dirn).sum(1, keepdims=True) * dirn) * w
    else:                                   # turn the old plane with the limb instead of re-projecting it
        bend = qrot(qbetween(C - A, d), bend)
    perp = norm(bend - (bend * dirn).sum(1, keepdims=True) * dirn)
    ca = (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L)
    nb = A + dirn * (l1 * ca)[:, None] + perp * (l1 * np.sqrt(np.maximum(0, 1 - ca * ca)))[:, None]
    nc = A + dirn * L[:, None]
    wa = qmul(qbetween(B - A, nb - A), W[:, a])
    # the forearm first follows the upper arm, then swings to the hand
    wb = qmul(qbetween(B - A, nb - A), W[:, b])
    wb = qmul(qbetween(qrot(wb, clip.sk.off[c]), nc - nb), wb)
    p = PARENTS[a]
    clip.q[:, a] = qmul(qinv(W[:, p]), wa)
    clip.q[:, b] = qmul(qinv(wa), wb)
    clip.q[:, c] = qmul(qinv(wb), W[:, c])
    for j in (a, b, c):
        clip.q[:, j] = qcont(norm(clip.q[:, j]))
    return clip


def ik_leg(clip, side, target, **k):
    return limb(clip, side + 'UpLeg', side + 'Leg', side + 'Foot', target, **k)


def learn_hinges(sk, clips):
    """elbows and knees of the motion data are perfect hinges: finds the axis in the upper bone, and the constant part of the lower one"""
    sk.hinge = {}
    for side in ('Left', 'Right'):
        for u, l, e in (('Arm', 'ForeArm', 'Hand'), ('UpLeg', 'Leg', 'Foot')):
            b, c = J[side + l], J[side + e]
            q = np.concatenate([k.q[:, b] for k in clips])
            u0 = norm(sk.off[b])
            v = norm(qrot(q, sk.off[c]))
            bent = v @ u0 < np.cos(np.radians(40))
            m = norm(np.cross(u0, v[bent]).mean(0))
            k = qmul(qinv(qbetween(np.broadcast_to(u0, v.shape), v)), q)[bent]
            k = k * np.sign(k @ k[0])[:, None]
            sk.hinge[side + u] = (m, norm(k.mean(0)))
    return sk


def limb(clip, root, mid, end, target, pole=None, weight=1.0, stretch=0.995):
    """ik() for an arm or a leg: the upper bone also turns about its own axis until the hinge lies in the bending plane"""
    ik(clip, root, mid, end, target, pole=pole, weight=weight, stretch=stretch)
    sk = clip.sk
    if not getattr(sk, 'hinge', None):
        return clip
    a, b, c = J[root], J[mid], J[end]
    m, K = sk.hinge[root]
    P, W = clip.fk()
    u, v = norm(P[:, b] - P[:, a]), norm(P[:, c] - P[:, b])
    d = norm(P[:, c] - P[:, a])
    o = P[:, b] - P[:, a]
    o = o - (o * d).sum(1, keepdims=True) * d
    h = np.cross(o, d)
    h = norm(h - (h * u).sum(1, keepdims=True) * u)
    u0 = norm(sk.off[b])
    m = norm(m - (m @ u0) * u0)
    M0, M1 = np.stack([u0, m, np.cross(u0, m)], -1), np.stack([u, h, np.cross(u, h)], -1)
    wa = matq(M1 @ M0.T)
    k = np.broadcast_to(np.asarray(weight, float), (clip.F,)) * smooth01((np.linalg.norm(o, axis=1) - 0.004) / 0.02)   # a straight limb has no plane
    wa = qslerp(W[:, a], wa, k)
    wb = qmul(qmul(wa, qbetween(np.broadcast_to(u0, v.shape), qrot(qinv(wa), v))), K)
    wb = qslerp(W[:, b], wb, k)
    wb = qmul(qbetween(qrot(wb, sk.off[c]), v), wb)
    clip.q[:, a] = qmul(qinv(W[:, PARENTS[a]]), wa)
    clip.q[:, b] = qmul(qinv(wa), wb)
    clip.q[:, c] = qmul(qinv(wb), W[:, c])
    for j in (a, b, c):
        clip.q[:, j] = qcont(norm(clip.q[:, j]))
    return clip


def ik_arm(clip, side, target, **k):
    return limb(clip, side + 'Arm', side + 'ForeArm', side + 'Hand', target, **k)


def set_rot(clip, joint, w, weight=1.0):
    """world rotation of a joint; what it carries follows"""
    j, W = J[joint], clip.fk()[1]
    p = PARENTS[j]
    q = np.broadcast_to(w, (clip.F, 4))
    q = qslerp(W[:, j], q, np.broadcast_to(np.asarray(weight, float), (clip.F,)))
    clip.q[:, j] = q if p < 0 else qmul(qinv(W[:, p]), q)
    clip.q[:, j] = qcont(norm(clip.q[:, j]))
    return clip


# ---------------------------------------------------------------- feet
def sole_points(clip, side):
    P, W = clip.fk()
    return np.concatenate([P[:, j][:, None] + qrot(W[:, j][:, None], pts[None]) for j, pts in clip.sk.soles()[side]], 1)


def lowest(clip):
    """height of the lowest point of each foot (F,2)"""
    return np.stack([sole_points(clip, s)[..., 1].min(1) for s in ('Left', 'Right')], 1)


def shell(sk, dirs=None):
    """a few points on the skin of every joint (the farthest ones in each direction), in the space of the joint"""
    if not hasattr(sk, '_shell'):
        m = sk.mesh()
        g = np.array([(x, y, z) for x in (-1, 0, 1) for y in (-1, 0, 1) for z in (-1, 0, 1) if x or y or z], float)
        g = norm(np.concatenate([g, g[:, [1, 2, 0]] * [1, 0.5, 0.5]]))
        dom, top = m['j'][np.arange(len(m['j'])), m['w'].argmax(1)], m['w'].max(1)
        sk._shell = []
        for j in range(24):
            v = m['v'][(dom == j) & (top > 0.7)]
            if len(v):
                v = qrot(qinv(sk.rw[j]), v - sk.rp[j])
                sk._shell.append((j, v[np.unique((v @ g.T).argmax(0))]))
    return sk._shell


def skin_low(clip):
    """height of the lowest point of the skin (all of it, not only the feet) for every frame"""
    sk, (P, W) = clip.sk, clip.fk()
    m = sk.mesh()
    if not hasattr(sk, '_bound'):
        sk._bound = np.stack([qrot(qinv(sk.rw[m['j'][:, k]]), m['v'] - sk.rp[m['j'][:, k]]) for k in range(m['j'].shape[1])], 1)
    up = qmat(W)[:, :, 1]
    return np.array([((np.einsum('vkb,vkb->vk', up[f][m['j']], sk._bound) + P[f, m['j'], 1]) * m['w']).sum(1).min() for f in range(clip.F)])


def hands_out(clip, floor=0.0, sigma=1.5, loop=False):
    """lifts by IK any hand that goes into the ground; the wrist keeps its rotation, and the frames where nothing sinks stay as they were"""
    pts = dict(shell(clip.sk))
    for side in ('Left', 'Right'):
        j = J[side + 'Hand']
        P, W = clip.fk()
        d = np.maximum(0, floor - (P[:, j][:, None] + qrot(W[:, j][:, None], pts[j][None]))[..., 1].min(1))
        if d.max() > 1e-3:
            d = np.maximum(d, lowpass(d, sigma, loop))
            c, k = ik_arm(clip.copy(), side, P[:, j] + np.outer(d, Y)), smooth01(d / 0.006)
            for i in (J[side + 'Arm'], J[side + 'ForeArm'], j):
                clip.q[:, i] = qslerp(clip.q[:, i], c.q[:, i], k)
    return clip


def contacts(clip, high=0.03, slow=0.35, loop=False, vel=None):
    """frames where each foot carries: low and slow (relative to the ground, moving back at `vel` m/s in place)"""
    out = {}
    for k, side in enumerate(('Left', 'Right')):
        pts = sole_points(clip, side)
        y = pts[..., 1].min(1)
        c = pts.mean(1)
        if loop:
            v = (np.roll(c, -1, 0) - np.roll(c, 1, 0)) * FPS / 2
        else:
            v = np.gradient(c, axis=0) * FPS
        if vel is not None:
            v = v + np.array([0, 0, vel])
        out[side] = (y < high) & (np.linalg.norm(v[:, [0, 2]], axis=1) < slow)
    return out


def ground(clip, target=0.0, smooth=0):
    """moves the hips so that the lowest foot point is at the target height"""
    d = target - lowest(clip).min(1)
    if smooth:
        d = lowpass(d, smooth)
    clip.h[:, 1] += d
    return clip


def unsink(clip, margin=0.0):
    """lifts by IK any foot that goes under the ground"""
    for side in ('Left', 'Right'):
        y = sole_points(clip, side)[..., 1].min(1)
        d = np.maximum(0, margin - y)
        if d.max() > 1e-4:
            P = clip.fk()[0][:, J[side + 'Foot']]
            ik_leg(clip, side, P + np.outer(d, Y))
    return clip


def pin(clip, side, spans, ease=3, lift=0.0, yaw=None):
    """keeps a foot where it is during spans [(first, last[, (x, z)])] and eases in and out of them"""
    P, W = clip.fk()
    j = J[side + 'Foot']
    tgt, w = P[:, j].copy(), np.zeros(clip.F)
    rot = W[:, j].copy()
    for sp in spans:
        a, b = sp[0], sp[1]
        m = (a + b) // 2
        ref = P[a:b + 1, j].mean(0) if len(sp) < 3 else np.array([sp[2][0], P[m, j, 1], sp[2][1]])
        f = np.arange(clip.F)
        k = np.where(f < a, smooth01(1 - (a - f) / (ease + 1)), np.where(f > b, smooth01(1 - (f - b) / (ease + 1)), 1.0))
        use = k > w
        tgt[use, 0], tgt[use, 2] = ref[0], ref[2]
        w = np.maximum(w, k)
    keep = P[:, j].copy()
    keep[:, [0, 2]] += (tgt - keep)[:, [0, 2]] * w[:, None]
    keep[:, 1] += lift
    ik_leg(clip, side, keep)
    set_rot(clip, side + 'Foot', rot)
    return clip


# ---------------------------------------------------------------- weapon
GRIP_DIR = {'R': norm(np.array([0, 0.42, 0.91])), 'L': norm(np.array([0, 0.42, 0.91]))}
GRIP_POS = {'R': np.array([-0.03, 0.09, 0.0]), 'L': np.array([0.03, 0.09, 0.0])}


def set_grips(path):
    """exact grips from chars.json: {id: {R: {pos, quat}, L: ...}}"""
    try:
        return {k: v.get('grip') for k, v in json.load(open(path)).items()}
    except (OSError, ValueError):
        return {}


def grip_of(skel, hand='R'):
    g = getattr(skel, 'grip', None)
    if g and g.get(hand):
        return np.array(g[hand]['pos'], float), norm(np.array(g[hand]['quat'], float))
    d = GRIP_DIR[hand]
    return GRIP_POS[hand], frame_q(d, np.array([1.0, 0, 0]))       # blade +Y, flat side along the palm


def blade(clip, y0=0.12, y1=0.92, hand='R', side_axis=X):
    """guard and tip of a blade held in the hand, and its edge direction: (F,3) each"""
    P, W = clip.fk()
    j = J['RightHand' if hand == 'R' else 'LeftHand']
    pos, q = grip_of(clip.sk, hand)
    d, e = qrot(q, Y), qrot(q, side_axis)
    o = P[:, j] + qrot(W[:, j], pos)
    D = qrot(W[:, j], d)
    return o + D * y0, o + D * y1, qrot(W[:, j], e)


# ---------------------------------------------------------------- packing
def quantise(clips):
    """clips: {name: Clip} -> (bytes, {name: (offset in int16, frames)})"""
    out, meta, n = [], {}, 0
    for name, c in clips.items():
        q = qcont(norm(c.q))
        a = np.concatenate([np.round(c.h * 4096), np.round(q.reshape(c.F, -1) * 32767)], 1)
        a = np.clip(a, -32767, 32767).astype('<i2')
        out.append(a.tobytes())
        meta[name] = (n, c.F)
        n += a.size
    return b''.join(out), meta
