"""Builds the game bodies: python3 tools/chars_build.py SOURCE_DIR OUT_DIR WORK_DIR [id ...] [--paint] [--fit]

SOURCE_DIR holds <id>.glb (rigged, metres, facing +Z). Steps: weld, close the fists, smooth the skinning, cut at the joints,
reduce to the budget, drop what nobody ever sees in the clips, unwrap, transfer the painting, repaint for the night,
fit capsules, write <id>.glb and chars.json.
--paint starts from the shapes and transfers kept in WORK_DIR. The fights are tuned on the capsules of OUT_DIR/chars.json: they are kept
if there are any, unless --fit is given. Needs numpy, scipy, opencv, Pillow, bpy, xatlas, embreex."""
import io
import json
import os
import sys
import time
import numpy as np
import cv2
from scipy.sparse import csr_matrix
from scipy.spatial import cKDTree
import bpy  # noqa: F401  (mathutils comes with it)
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from chars_glb import *
from chars_mesh import *
from chars_cut import Mesh, cap_faces, border_loops, crossing_loops
from chars_config import CHARS
from chars_fist import close_hand
from chars_unwrap import unwrap
import chars_bake as bk
import chars_paint as pt
import chars_fit as fit

LIMB = {'arm': ('Arm', 'ForeArm', 'Hand'), 'fore': ('ForeArm', 'Hand'), 'thigh': ('UpLeg', 'Leg', 'Foot', 'ToeBase'), 'shin': ('Leg', 'Foot', 'ToeBase')}
CHAIN = {k + s[0]: [s + b for b in v] for k, v in LIMB.items() for s in ('Left', 'Right')}
CHAIN['head'] = ['neck', 'Head', 'head_end', 'headfront']
CHAIN['pelvis'] = ['Hips'] + CHAIN['thighL'] + CHAIN['thighR']
CHAIN['torso'] = [j for j in JOINTS if j not in CHAIN['pelvis']]
OWNER = {'head': 'Head', 'armL': 'LeftArm', 'foreL': 'LeftForeArm', 'armR': 'RightArm', 'foreR': 'RightForeArm', 'torso': 'Spine01',
         'thighL': 'LeftUpLeg', 'shinL': 'LeftLeg', 'thighR': 'RightUpLeg', 'shinR': 'RightLeg'}
BELOW = {'torso': ['torso', 'head', 'armL', 'foreL', 'armR', 'foreR'], 'armL': ['armL', 'foreL'], 'armR': ['armR', 'foreR'],
         'thighL': ['thighL', 'shinL'], 'thighR': ['thighR', 'shinR'], 'head': ['head'], 'foreL': ['foreL'], 'foreR': ['foreR'],
         'shinL': ['shinL'], 'shinR': ['shinR']}
CUTS = [('pelvis', 'torso'), ('torso', 'head'), ('torso', 'armL'), ('torso', 'armR'), ('armL', 'foreL'), ('armR', 'foreR'),
        ('pelvis', 'thighL'), ('pelvis', 'thighR'), ('thighL', 'shinL'), ('thighR', 'shinR')]
SIDES = (('Left', 'L'), ('Right', 'R'))


def smooth(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


# ---- source ----

def load(path):
    g = Glb(path)
    p = g.j['meshes'][0]['primitives'][0]
    A = p['attributes']
    P = g.acc(A['POSITION']).astype(float)
    I = g.acc(p['indices']).reshape(-1, 3).astype(int)
    rot, pos, names = rest_world(g)
    remap = np.array([JI[n] for n in names])
    W = np.zeros((len(P), 24))
    w, j = g.acc(A['WEIGHTS_0']).astype(float), g.acc(A['JOINTS_0']).astype(int)
    for k in range(4):
        np.add.at(W, (np.arange(len(P)), remap[j[:, k]]), w[:, k])
    _, first, inv = np.unique(np.round(P / 1e-5).astype(np.int64), axis=0, return_index=True, return_inverse=True)
    m = g.j['materials'][p['material']]
    q = m['pbrMetallicRoughness']

    def img(t):
        b = np.frombuffer(g.image(g.j['textures'][t['index']]['source']), np.uint8)
        return cv2.imdecode(b, cv2.IMREAD_COLOR)[:, :, ::-1]
    return dict(V=P[first], F=inv.reshape(-1)[I], W=W[first] / W[first].sum(1, keepdims=True), uv=g.acc(A['TEXCOORD_0']).astype(float)[I],
                n=norm(g.acc(A['NORMAL']).astype(float))[I], rot=rot, pos=pos,
                color=img(q['baseColorTexture']), normal=img(m['normalTexture']), mr=img(q['metallicRoughnessTexture']))


def fists(cid, s):
    """Closes the hands of the source (positions and normals). Returns the grips {R, L}."""
    grips = {}
    if not CHARS[cid]['fists']:
        return grips
    V0 = s['V']
    V = V0
    for side, q in SIDES:
        V, hold, info = close_hand(V, s['F'], s['W'], s['rot'], s['pos'], cid, side)
        grips[q] = hold
    moved = (np.linalg.norm(V - V0, axis=1) > 1e-6)[s['F']].any(1)
    s['V'] = V
    s['n'][moved] = corner_normals(V, s['F'])[moved]
    return grips


# ---- shape ----

# wide poses: what stays hidden in all of them is never seen
POSES = [{}, {'LeftUpLeg': (-.8, 0, .1), 'RightUpLeg': (.5, 0, 0), 'LeftLeg': (.5, 0, 0), 'RightLeg': (.6, 0, 0), 'LeftArm': (.6, 0, 0), 'RightArm': (-.6, 0, 0)},
         {'LeftUpLeg': (.5, 0, 0), 'RightUpLeg': (-.8, 0, -.1), 'LeftLeg': (.6, 0, 0), 'RightLeg': (.5, 0, 0), 'LeftArm': (0, 0, .9), 'RightArm': (0, 0, -.9), 'neck': (-.4, 0, 0)},
         {'LeftArm': (-1.3, 0, 0), 'RightArm': (-1.3, 0, 0), 'LeftUpLeg': (-1.2, 0, .3), 'RightUpLeg': (-1.2, 0, -.3), 'LeftLeg': (1.4, 0, 0), 'RightLeg': (1.4, 0, 0), 'neck': (.4, .3, 0)}]


def clips(cid, s, step=4):
    """Joint transforms of the frames of the real clips, one after the other."""
    path = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../public/assets/chars', cid + '.anim.')
    if not os.path.exists(path + 'json'):
        return []
    with open(path + 'json') as f:
        a = json.load(f)
    J, b = [JI[k] for k in a['joints']], np.fromfile(path + 'bin', np.int16).astype(float)
    k, pool = 3 + 4 * len(J), []
    lr, lp = local_of(s['rot'], s['pos'])
    for c in a['clips'].values():
        for i in range(0, c['frames'], step):
            r = b[c['offset'] + i * k:][:k]
            R, P = lr.copy(), lp.copy()
            R[J], P[JI['Hips']] = [quat_mat(q) for q in r[3:].reshape(-1, 4)], r[:3] / 4096
            pool.append(world_of(R, P))
    return pool


def frames(cid, s, n=7):
    """Joint transforms of the wide poses, and of the n frames of the real clips that differ most from everything before them."""
    out, pool = [bent(s['rot'], s['pos'], p) for p in POSES], clips(cid, s)
    if not pool:
        return out
    turn = lambda q: q[0][:, :, 1].ravel()          # where every bone points
    far = np.full(len(pool), np.inf)
    T = np.array([turn(q) for q in pool])
    for q in out:
        far = np.minimum(far, np.linalg.norm(T - turn(q), axis=1))
    for _ in range(n):
        i = int(far.argmax())
        out.append(pool[i])
        far = np.minimum(far, np.linalg.norm(T - T[i], axis=1))
    return out


def light(s, n=48):
    """How open every face of the source is to the outside, at best, over the poses."""
    out = np.zeros(len(s['F']))
    for p in s['frames']:
        V = skin(s['V'], s['W'], s['rot'], s['pos'], *p)
        rays, (fn, _), c = Rays(V, s['F']), face_normals(V, s['F']), V[s['F']]
        for b in ((1 / 3, 1 / 3, 1 / 3), (.8, .1, .1), (.1, .8, .1), (.1, .1, .8)):
            out = np.maximum(out, openness(rays, np.einsum('ijk,j->ik', c, np.array(b)), fn, n, far=1.2, power=8))
    return out


def ready(cid, s):
    """Importance of every vertex, and which faces are never seen (further than 15 mm from anything the camera can reach).
    Heads, hands and ragged hems count most; what is never seen only has to keep the sections closed."""
    V, F = s['V'], s['F']
    o, (fn, _) = light(s), face_normals(V, F)
    open_ = np.zeros(len(V))
    np.maximum.at(open_, F.ravel(), np.repeat(o, 3))
    dark = np.minimum(away(V, F, np.nonzero(open_ > .012)[0], .03), .03) / .03
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]])
    k = np.lexsort(np.sort(e, axis=1).T)
    a, b = k[::2] % len(F), k[1::2] % len(F)        # both faces of every edge of a closed mesh
    hem = np.zeros(len(V))
    np.maximum.at(hem, e[k[::2]].ravel(), np.repeat(((fn[a] * fn[b]).sum(1) < -.1) & (np.minimum(o[a], o[b]) < .7), 2))
    b = lambda *n: s['W'][:, [JI[x] for x in n]].sum(1)
    hand, head = b('LeftHand', 'RightHand'), b('Head', 'head_end', 'headfront')
    foot = b('LeftFoot', 'RightFoot', 'LeftToeBase', 'RightToeBase')
    face = head * (V[:, 2] > s['pos'][JI['Head'], 2])
    imp = np.clip(open_ / .2, .3, 1) ** 1.5 * (1 + 4 * hand + 2 * head + CHARS[cid].get('face', 8) * face + foot + 2 * hem)
    return imp * (1 - dark) + .01 * dark, dark[F].min(1) > .5


def side_of(m, d):
    c = d[m.F]
    hi, lo = c.max(1), c.min(1)
    return (np.where(np.abs(hi) > np.abs(lo), hi, lo) > 0).astype(int)


def cut(m, parent, child, p, n, radius, wmin=.5, snap=.005, most=None):
    """Cuts the child off its parent along a plane, only where the section passes within `radius` of p.
    most: per vertex, how far past the plane it may count: a loose sleeve is one with the flank of its shirt."""
    p, n = np.asarray(p, float), norm(np.asarray(n, float))
    ps, cs = SI[parent], SI[child]
    d = (m.V - p) @ n
    if most is not None:
        d = np.minimum(d, most)
    sel = np.zeros(len(m.F), bool)
    for loop in crossing_loops(m, m.lab == ps, d):
        q = m.V[np.unique(m.F[loop])] - p
        q = q - (q @ n)[:, None] * n
        if np.linalg.norm(q, axis=1).min() < radius:
            sel[loop] = True
    d = m.split(sel, d, snap=snap, direction=n)
    reg = m.lab == ps
    side = side_of(m, d)
    lab, A = m.pieces(reg, side, d), m.area()
    cw = m.W[:, [JI[x] for x in CHAIN[child]]].sum(1)[m.F].mean(1)
    for k in np.unique(lab[reg]):
        f = lab == k
        a = max(A[f].sum(), 1e-12)
        if (side[f] * A[f]).sum() > .5 * a and (cw[f] * A[f]).sum() > wmin * a:
            m.lab[f] = cs


def cut_hips(m, y, k, jag=.012, snap=.004):
    """Both hips at once: two leaning planes and, below them, a ragged vertical line between the legs (skirts, aprons)."""
    nL, nR = norm(np.array([k, -1., 0])), norm(np.array([-k, -1., 0]))
    p = np.array([0, y, 0.])

    def zig(v):
        return v[:, 0] - jag * (2 * np.abs((v[:, 1] * 9 + .3 * np.sin(v[:, 2] * 20)) % 1 * 2 - 1) - 1)
    low = (np.minimum((m.V - p) @ nL, (m.V - p) @ nR) > -.03)[m.F].any(1)
    mid = m.split((m.lab == 0) & low, zig(m.V), snap=snap, direction=np.array([1., 0, 0]))
    s = side_of(m, mid)
    for sg, n in ((1, nL), (0, nR)):
        d = m.split((m.lab == 0) & (s == sg), (m.V - p) @ n, snap=snap, direction=n)
        if len(d) > len(mid):
            mid = np.concatenate([mid, zig(m.V[len(mid):])])
        s = side_of(m, mid)
    sl, sr, reg = side_of(m, (m.V - p) @ nL), side_of(m, (m.V - p) @ nR), m.lab == 0
    m.lab[reg & (s == 1) & (sl == 1)] = SI['thighL']
    m.lab[reg & (s == 0) & (sr == 1)] = SI['thighR']
    return nL, nR


def cut_all(cid, m, pos, loose=False):
    """Labels every face with its segment. Returns the cuts: (parent, child) -> (normal towards the child, point of the bone).
    loose: wide cloth, which only follows the arm where the arm moves it."""
    C = CHARS[cid]
    J = lambda n: pos[JI[n]]
    big = 1.5 if cid == 'abomination' else 1
    planes = {}
    m.lab[:] = SI['torso']
    for (S, q), sx, off in zip(SIDES, (1, -1), C['shoulder']):
        n = norm(np.array([sx * .9336, -.3584, 0]))
        a, d = J(S + 'Arm'), norm(J(S + 'ForeArm') - J(S + 'Arm'))
        p = a + d * (off / (d @ n))
        planes['torso', 'arm' + q] = (n, p)
        cut(m, 'torso', 'arm' + q, p, n, .10 * big, most=(m.W[:, [JI[x] for x in CHAIN['arm' + q]]].sum(1) - .35) * .2 if loose else None)
    if C['neck']:
        p, n = (np.array(x, float) for x in C['neck'])
        planes['torso', 'head'] = (norm(n), J('neck') + (J('Head') - J('neck')) * .7)
        cut(m, 'torso', 'head', p, n, .16, .35)
    if C.get('skull'):
        p, n, near, _ = C['skull']
        planes['torso', 'head'] = (np.array(n, float), np.array(p, float))
        cut(m, 'torso', 'head', p, n, near, -1)
    p, n = (np.array(x, float) for x in C['waist'])
    planes['pelvis', 'torso'] = (norm(n), J('Spine02'))
    cut(m, 'torso', 'pelvis', p, -n, .2 * big, .35)
    for S, q in SIDES:
        a = J(S + 'ForeArm')
        n = norm(J(S + 'Hand') - a)
        planes['arm' + q, 'fore' + q] = (n, a)
        cut(m, 'arm' + q, 'fore' + q, a + n * C['elbow'], n, .1 * big)
    y, k = C['hip']
    for (S, q), n in zip(SIDES, cut_hips(m, y, k)):
        planes['pelvis', 'thigh' + q] = (n, J(S + 'UpLeg') + norm(J(S + 'Leg') - J(S + 'UpLeg')) * .06)
    planes['thighL', 'thighR'] = (np.array([-1., 0, 0]), np.array([0, y - .1, 0]))
    for S, q in SIDES:
        a = J(S + 'Leg')
        n = norm(J(S + 'Foot') - a)
        planes['thigh' + q, 'shin' + q] = (n, a)
        cut(m, 'thigh' + q, 'shin' + q, a + n * C['knee'], n, .13 * big)
    return planes


def border(m, a, b):
    return np.intersect1d(np.unique(m.F[np.isin(m.lab, a)]), np.unique(m.F[np.isin(m.lab, b)]))


def clean_weights(m, blend, solid=None, sleeves=True):
    """A severed piece must not hang on bones it leaves behind: from each cut down only the child's bones count,
    fading in over `blend` metres above the cut. Cloth between the legs keeps following both.
    sleeves: False for what lies on the shoulders and has none: it goes with the arm, as the shirt under it does."""
    for q, S in (('L', 'Left'), ('R', 'Right')) if sleeves else ():          # an arm that rises must not pull the flank like a wing
        ch = np.zeros(24, bool)
        ch[[JI[S + b] for b in LIMB['arm']]] = True
        side = np.unique(m.F[m.lab == SI['torso']])
        d = away(m.V, m.F, border(m, [SI['torso']], [SI['arm' + q]]), .2)[side]
        most = 1 - smooth((np.where(np.isfinite(d), d, 9) / blend - .5) / 1.5)
        a = m.W[side][:, ch].sum(1)
        k = np.minimum(a, most) / np.maximum(a, 1e-9)
        W = m.W[side]
        W[:, ch] *= k[:, None]
        rest = W[:, ~ch].sum(1)
        W[:, ~ch] *= ((1 - a * k) / np.maximum(rest, 1e-9))[:, None]
        W[rest < .02, JI[S + 'Shoulder']] += 1 - W[rest < .02].sum(1)
        m.W[side] = W
    legs = [[SI[x] for x in BELOW['thigh' + q]] for q in 'LR']
    g = away(m.V, m.F, border(m, *legs), .12)
    middle = np.where(np.isfinite(g), 1 - smooth(g / .10), 0)
    for a, b in CUTS:
        if not (m.lab == SI[b]).any() or (b == 'head' and solid):
            continue
        ch = np.zeros(24, bool)
        ch[[JI[x] for x in CHAIN[b]]] = True
        g = away(m.V, m.F, border(m, [SI[a]], [SI[b]]), blend)
        s = np.where(np.isfinite(g), smooth(1 - g / blend), 0)
        s[np.unique(m.F[np.isin(m.lab, [SI[x] for x in BELOW[b]])])] = 1
        if b[:4] in ('thig', 'shin'):
            s = s * (1 - middle)
        q = m.W[:, ch].sum(1)
        q2 = q + (1 - q) * s
        W = m.W.copy()
        W[:, ch] *= np.where(q > 1e-6, q2 / np.maximum(q, 1e-6), 0)[:, None]
        W[:, ~ch] *= np.where(1 - q > 1e-6, (1 - q2) / np.maximum(1 - q, 1e-6), 0)[:, None]
        none = (q <= 1e-6) & (s > 0)
        W[none] = m.W[none] * (1 - s[none])[:, None]
        W[none, JI[OWNER[b]]] += s[none]
        m.W = np.where((s > 0)[:, None], W, m.W)
    m.W /= m.W.sum(1, keepdims=True)
    if solid:                       # a skull does not bend
        v = np.unique(m.F[m.lab == SI['head']])
        m.W[v] = np.eye(24)[JI[solid]]


def four(W):
    """The four strongest bones of every vertex."""
    o = np.argsort(-W, axis=1)[:, :4]
    r, w = np.zeros_like(W), np.take_along_axis(W, o, 1)
    np.put_along_axis(r, o, w / w.sum(1, keepdims=True), 1)
    return r


def even(V, W, near=.022, like=.45, rounds=2):
    """Weights become a smooth function of space, except between points that hang on different bones (arm and flank, two legs):
    cloth keeps its layers in order, and nothing tears where the rig had noise."""
    p = cKDTree(V).query_pairs(2.2 * near, output_type='ndarray')
    d = ((V[p[:, 0]] - V[p[:, 1]]) ** 2).sum(1) / near ** 2
    i, j, n = np.r_[p[:, 0], p[:, 1]], np.r_[p[:, 1], p[:, 0]], len(V)
    for _ in range(rounds):
        k = np.exp(-.5 * (d + ((W[p[:, 0]] - W[p[:, 1]]) ** 2).sum(1) / like ** 2))
        A = csr_matrix((np.r_[k, k], (i, j)), (n, n))
        W = (A @ W + W) / (np.asarray(A.sum(1)) + 1)
    return W


def round_normals(V, F):
    N = np.zeros_like(V)
    np.add.at(N, F.ravel(), corner_normals(V, F, 180).reshape(-1, 3))
    return norm(N)


def fixed(m):
    """Vertices on the borders of the cuts, and the segments of every vertex."""
    of = np.zeros((len(m.V), len(SEGS)), bool)
    of[m.F.ravel(), np.repeat(m.lab, 3)] = True
    return of.sum(1) > 1, of


def sheets(m, thick=.024, rounds=16):
    """Both sides of a thin sheet (cloth, plates) must hang on the same bones exactly, or it turns inside out when it moves:
    every vertex shares its weights with the point it has behind it, until they agree."""
    V, F = m.V, m.F
    edge, of = fixed(m)
    N = round_normals(V, F)
    f, b = through(V, F, V, -N, thick)
    i = np.nonzero(f >= 0)[0]
    i = i[~(F[f[i]] == i[:, None]).any(1) & of[i, m.lab[f[i]]] & ~edge[i]]
    f, b = F[f[i]], b[i]
    for _ in range(rounds):
        W = m.W.copy()
        W[i] = .5 * W[i] + .5 * np.einsum('ij,ijk->ik', b, m.W[f])
        m.W = W
    m.W /= m.W.sum(1, keepdims=True)


def apart(m, poses, rot, pos, thick=.024, gap=.0015, most=.014, rounds=5):
    """Layers of cloth that lie on one another must not come through in any frame of the clips: the one that is seen least gives way,
    by what is missing in the worst frame. Returns the new places of the vertices."""
    V, F = m.V.copy(), m.F
    edge, _ = fixed(m)                              # the borders of the cuts stay where they are
    fn, _ = face_normals(V, F)
    o = np.zeros(len(V))
    np.maximum.at(o, F.ravel(), np.repeat(openness(Rays(V, F), V[F].mean(1), fn, 64, far=1.2), 3))
    S = [(A, p - np.einsum('jab,jb->ja', A, pos)) for A, p in ((q[0] @ rot.transpose(0, 2, 1), q[1]) for q in poses)]
    for r in range(rounds + 1):
        N = round_normals(V, F)
        who, what, bary = [], [], []
        for w in (1, -1):                           # what lies over a vertex, seen from below
            f, b = through(V, F, V, w * N, thick)
            i = np.nonzero(f >= 0)[0]
            i = i[~(F[f[i]] == i[:, None]).any(1) & ~edge[i]]
            who.append(i)
            what.append(f[i])
            bary.append(b[i])
        who, what, bary = np.concatenate(who), F[np.concatenate(what)], np.concatenate(bary)
        up = lambda P: norm(np.cross(P[what[:, 1]] - P[what[:, 0]], P[what[:, 2]] - P[what[:, 0]]))
        side = lambda P: ((P[who] - np.einsum('ij,ijk->ik', bary, P[what])) * up(P)).sum(1)
        rest = side(V)                              # negative: under the other layer
        room = -np.minimum(gap, .3 * np.abs(rest))
        bad = np.zeros(len(who))
        for A, T in S:
            x = side(np.einsum('vab,vb->va', np.tensordot(m.W, A, 1), V) + m.W @ T) - room
            bad = np.maximum(bad, np.where(x < thick, x, 0))
        if r == rounds:
            break
        give = np.clip(.5 + 2 * (np.einsum('ij,ij->i', bary, o[what]) - o[who]), 0, 1)      # the one that is seen less moves
        n, step = up(V), np.minimum(bad, most)
        D, k = np.zeros_like(V), np.zeros(len(V))   # the largest push counts most
        for i, d, a in [(who, -n, step * give)] + [(what[:, c], n, step * (1 - give) * bary[:, c]) for c in range(3)]:
            np.add.at(D, i, d * (a ** 3)[:, None])
            np.add.at(k, i, a ** 2)
        D /= np.maximum(k, 1e-12)[:, None]
        D[edge] = 0
        D = V + D - m.V
        V = m.V + D * np.minimum(1, 1.6 * most / np.maximum(np.linalg.norm(D, axis=1), 1e-9))[:, None]
    return V, (bad > 5e-4).sum(), len(who)


def front(rays, n, o, view):
    """First face that looks at the camera (the game does not draw the others), and where."""
    f, go, o = np.full(len(o), -1), np.arange(len(o)), o.copy()
    for _ in range(6):
        g, t, *_ = rays.hit(o[go], np.tile(-view, (len(go), 1)), 9)
        ok = g >= 0
        go, g, t = go[ok], g[ok], t[ok]
        b = n[g] @ view > 0
        f[go[b]] = g[b]
        o[go] -= view * (t + 2e-4 * ~b)[:, None]
        go = go[~b]
        if not len(go):
            break
    return f, o


def look(m, V, on, poses, rot, pos, yaws=4, cell=.006, pitch=42, turn=.37, deep=.03):
    """The clips seen from the camera of the game: for every face, pixels that show it as they should, and pixels where it comes
    through the sheet that covers it in the rest pose."""
    F = m.F[on]
    fn, _ = face_normals(V, F)
    under = through(V, F, V[F].mean(1), fn, .024)[0] >= 0
    a, good, bad = np.radians(pitch), np.zeros(len(F)), np.zeros(len(F))
    for k, p in enumerate(poses):
        q = skin(V, m.W, rot, pos, *p)
        rays, (n, _) = Rays(q, F), face_normals(q, F)
        for i in range(yaws):
            t = 2 * np.pi * (k * turn % 1 + i / yaws)
            h = np.array([np.sin(t), 0, np.cos(t)])
            view = h * np.cos(a) + np.array([0, np.sin(a), 0])
            u = np.cross([0, 1, 0], h)
            up = np.cross(view, u)
            x, z = q @ u, q @ up
            gx, gz = np.meshgrid(np.arange(x.min(), x.max(), cell), np.arange(z.min(), z.max(), cell))
            f, at = front(rays, n, gx.reshape(-1, 1) * u + gz.reshape(-1, 1) * up + view * ((q @ view).max() + .05), view)
            g = np.nonzero(f >= 0)[0]
            g = g[under[f[g]]]
            poke, end = np.zeros(len(f), bool), at @ view - deep
            for _ in range(5):                      # is the sheet that should cover it just behind it?
                g = g[at[g] @ view > end[g]]
                if not len(g):
                    break
                b, at2 = front(rays, n, at[g] - view * 3e-4, view)
                ok = (b >= 0) & (at2 @ view > end[g])
                g, b, at2 = g[ok], b[ok], at2[ok]
                poke[g[~under[b]]] = True
                at[g] = at2
                g = g[under[b]]
            good += np.bincount(f[(f >= 0) & ~poke], minlength=len(F))
            bad += np.bincount(f[poke], minlength=len(F))
    out = np.zeros((2, len(m.F)))
    out[:, on] = good, bad
    return out


def tidy(cid, s, m, vis, log):
    """Sheets that come through one another in the clips: the layers are pushed apart if that helps, then what is still only seen
    coming through is left out. Returns the places of the vertices and the faces that stay."""
    rot, pos = s['rot'], s['pos']
    few, all_ = clips(cid, s, 9), clips(cid, s, 5)
    if not all_:
        return m.V, vis
    share = lambda g: 100 * g[1].sum() / g.sum()
    best = (share(look(m, m.V, vis, few, rot, pos, 3)), m.V, 0)
    say = [round(best[0], 3)]
    for r in (2, 5):
        V = apart(m, all_, rot, pos, rounds=r)[0]
        x = share(look(m, V, vis, few, rot, pos, 3))
        say.append(round(x, 3))
        if x < best[0] - .02:
            best = (x, V, r)
    good, bad = look(m, best[1], vis, all_, rot, pos)
    near = np.isfinite(away(m.V, m.F, np.nonzero(fixed(m)[0])[0], .03))[m.F].any(1)      # stumps show more than the whole body
    drop = (bad > 0) & (bad > .5 * (good + bad)) & ~near
    vis = vis & ~drop
    log(f'pixels where a sheet is come through, for 0, 2 and 5 rounds of pushing: {say} %; {best[2]} rounds kept, {drop.sum()} faces left out: {share(look(m, best[1], vis, few, rot, pos, 3)):.3f} %')
    return best[1], vis


def assemble(m, planes, vis):
    """Vertex and index arrays: the visible skin (corners that agree are shared), then the caps of every cut."""
    lab, F, uv, nrm = np.repeat(m.lab[vis], 3), m.F[vis].reshape(-1), m.C['uv'][vis].reshape(-1, 2), m.C['n'][vis].reshape(-1, 3)
    key = np.concatenate([F[:, None], lab[:, None], np.round(uv * 65536).astype(int), np.round(nrm * 200).astype(int)], 1)
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    v = F[first]
    out = dict(pos=[m.V[v]], nrm=[nrm[first]], uv=[uv[first]], W=[m.W[v]], seg=[lab[first]], cap=[np.zeros(len(v))], idx=[inv.reshape(-1, 3)])
    base = len(v)
    caps = []
    for (a, b), (n, ax) in planes.items():
        for s, t, nn in ((SI[a], SI[b], n), (SI[b], SI[a], -n)):
            c = cap_faces(m, border_loops(m, s, t), nn, ax, False)
            if c is None:
                caps.append((SEGS[s], SEGS[t], 0, 0))
                continue
            k = c['src'] >= 0
            W = np.zeros((len(k), 24))
            W[k] = m.W[c['src'][k]]
            W[~k] = W[k].mean(0)
            for name, x in (('pos', c['pos']), ('nrm', np.tile(c['n'], (len(k), 1))), ('uv', c['uv']), ('W', W),
                            ('seg', np.full(len(k), s)), ('cap', np.full(len(k), 1 + t)), ('idx', c['tri'] + base)):
                out[name].append(x)
            base += len(k)
            caps.append((SEGS[s], SEGS[t], len(c['tri']), round(float(c['D']), 3)))
    r = {k: np.concatenate(v) for k, v in out.items()}
    r['caps'] = caps
    F = r['idx']
    assert (r['seg'][F] == r['seg'][F][:, :1]).all() and (r['cap'][F] == r['cap'][F][:, :1]).all()
    return r


def unhide(m, planes, vis, frames, rot, pos, log):
    """Faces left out as never seen, looked at again on the final shape: whole, and with each limb gone. Seen once: they stay."""
    r = assemble(m, planes, np.ones(len(m.F), bool))
    I, seg, cap = r['idx'], r['seg'][r['idx'][:, 0]].astype(int), r['cap'][r['idx'][:, 0]].astype(int)
    out = np.nonzero(~vis)[0]                       # the skin comes first in r, in the order of m.F
    seen = np.zeros(len(out), bool)
    gone = [[]] + [[SI[x] for x in BELOW[b]] for _, b in CUTS] + [[SI['pelvis']] + [SI[x] for q in 'LR' for x in BELOW['thigh' + q]]]
    for f in frames[:7]:
        V = skin(r['pos'], r['W'], rot, pos, *f)
        for g in gone:
            on = ~np.isin(seg, g) & ((cap == 0) | np.isin(cap - 1, g))
            if (cap > 0).any() and not on.any():
                continue
            k = np.nonzero(~seen & on[out])[0]
            if not len(k):
                continue
            fn, _ = face_normals(V, I[out[k]])
            rays, c = Rays(V, I[on]), V[I[out[k]]]
            o = np.max([openness(rays, np.einsum('ijk,j->ik', c, np.array(b)), fn, 48, far=1.2, power=8) for b in ((1 / 3, 1 / 3, 1 / 3), (.8, .1, .1), (.1, .8, .1), (.1, .1, .8))], 0)
            seen[k] |= o > .02
    if log:
        log(f'{seen.sum()} of {len(out)} hidden faces can be seen after all')
    vis = vis.copy()
    vis[out[seen]] = True
    return vis


def shape(cid, s, log):
    """Source to cut, skinned, unwrapped low mesh within the triangle budget."""
    budget = CHARS[cid]['tris']
    big = 1.5 if cid == 'abomination' else 1
    imp, lost = ready(cid, s)
    m0 = Mesh(s['V'], s['F'], np.concatenate([s['W'], imp[:, None]], 1), {'lost': np.tile(lost[:, None, None], (1, 3, 1)), 'uv': s['uv']})    # the cuts carry them along
    planes = cut_all(cid, m0, s['pos'])
    lo, hi, want = 0, len(m0.F), int(budget * 1.15)
    for k in range(7):
        V, F, W, old = decimate(m0.V, m0.F, m0.W, m0.lab, want, m0.W[:, 24])
        m = Mesh(V, F, W[:, :24], lab=m0.lab[old])
        clean_weights(m, .06 * big, CHARS[cid]['skull'][3] if 'skull' in CHARS[cid] else None)
        sheets(m)
        m.W = four(m.W)
        vis = m0.C['lost'][old, 0, 0] < .5
        m.C = {'uv': np.zeros((len(m.F), 3, 2)), 'n': np.zeros((len(m.F), 3, 3))}
        vis = unhide(m, planes, vis, s['frames'], s['rot'], s['pos'], log)
        r = assemble(m, planes, vis)
        n, caps = len(r['idx']), int((r['cap'][r['idx'][:, 0]] > 0).sum())
        if budget - 40 <= n <= budget:
            break
        lo, hi = (want, hi) if n < budget else (lo, want)
        want = int(np.clip(want + (budget - 20 - n) * 1.1, lo + 2, hi - 2))
    m.out, vis = tidy(cid, s, m, vis, log)
    n = len(assemble(m, planes, vis)['idx'])
    fn, _ = face_normals(m.V, m.F)
    o = openness(Rays(m.V, m.F), m.V[m.F].mean(1), fn, 64)
    b = lambda *q: m.W[:, [JI[x] for x in q]].sum(1)[m.F].mean(1)
    dens = np.clip(.3 + 2 * o, .3, 1) * (1 + .35 * b('Head', 'head_end', 'headfront') + .25 * b('LeftHand', 'RightHand'))
    tone = pt.to_lab(bk.sample(cv2.GaussianBlur(s['color'], (0, 0), 5), m0.C['uv'][old].mean(1)) / 255)
    uv, chart = np.zeros((len(m.F), 3, 2)), np.full(len(m.F), -1)
    uv[vis], chart[vis], ppm = unwrap(m.V, m.F[vis], dens[vis], tone[vis], log=log)
    m.C = {'uv': uv, 'n': corner_normals(m.V, m.F, 80)}
    m.vis, m.chart, m.hair = vis, chart, np.zeros(len(m.F), bool)
    if 'hair' in CHARS[cid]:        # tangled locks are lit as one mass: their normals come from the shape they hang on
        y, back, top = CHARS[cid]['hair']
        c = m.V[m.F].mean(1)
        m.hair = (tone[:, 0] < .34) & ((c[:, 1] > y) | ((c[:, 1] > back) & (c[:, 2] < -.04)))
        P = m.V[m.F[m.hair]]
        a = np.array(top) * [1, 0, 1] + np.minimum(P[..., 1:2], top[1]) * [0, 1, 0]
        m.C['n'][m.hair] = norm(norm(P - a) + .35 * m.C['n'][m.hair])
    log(f'{len(s["F"])} -> {n} triangles ({caps} in the caps, {(~vis).sum()} never seen left out), {chart.max() + 1} charts, {ppm:.0f} px/m')
    return m, planes


# ---- file ----

def webp(a, quality):
    b = io.BytesIO()
    Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(b, 'WEBP', quality=quality, method=6)
    return b.getvalue()


def export(path, r, s, pages):
    w = Writer()
    o = np.argsort(-r['W'], axis=1)[:, :4]
    q = np.take_along_axis(r['W'], o, 1)
    q = np.round(q / q.sum(1, keepdims=True) * 255).astype(int)
    q[:, 0] += 255 - q.sum(1)               # bytes that add up to one exactly
    o[q == 0] = 0
    f = lambda a: a.astype(np.float32)
    A = {'POSITION': w.acc(f(r['pos']), 'VEC3', 34962, True), 'NORMAL': w.acc(np.round(norm(r['nrm']) * 127).astype(np.int8), 'VEC3', 34962, normalized=True),
         'TEXCOORD_0': w.acc(np.round(np.clip(r['uv'], 0, 1) * 65535).astype(np.uint16), 'VEC2', 34962, normalized=True), 'JOINTS_0': w.acc(o.astype(np.uint8), 'VEC4', 34962),
         'WEIGHTS_0': w.acc(q.astype(np.uint8), 'VEC4', 34962, normalized=True), '_SEG': w.acc(f(r['seg']), 'SCALAR', 34962), '_CAP': w.acc(f(r['cap']), 'SCALAR', 34962)}
    I = w.acc(r['idx'].reshape(-1).astype(np.uint16), 'SCALAR', 34963)
    im = [w.image(webp(a, k), 'image/webp', n) for n, a, k in pages]
    w.j['samplers'] = [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 33071, 'wrapT': 33071}]
    w.j['textures'] = [{'sampler': 0, 'extensions': {'EXT_texture_webp': {'source': i}}} for i in im]
    w.j['materials'] = [{'name': 'body', 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicRoughnessTexture': {'index': 2}},
                         'normalTexture': {'index': 1}, 'occlusionTexture': {'index': 2}}]
    w.j['extensionsUsed'] = w.j['extensionsRequired'] = ['EXT_texture_webp', 'KHR_mesh_quantization']
    w.j['meshes'] = [{'name': 'body', 'primitives': [{'attributes': A, 'indices': I, 'material': 0}]}]
    lr, lp = local_of(s['rot'], s['pos'])
    nodes = [{'name': 'body', 'mesh': 0, 'skin': 0}]
    for i, name in enumerate(JOINTS):
        d = {'name': name, 'translation': [float(x) for x in lp[i]], 'rotation': [float(x) for x in mat_quat(lr[i])]}
        kids = [j + 1 for j, p in enumerate(PARENT_I) if p == i]
        nodes.append({**d, 'children': kids} if kids else d)
    ib = np.zeros((24, 4, 4))
    ib[:, 3, 3] = 1
    for i in range(24):
        ib[i, :3, :3], ib[i, :3, 3] = s['rot'][i].T, -s['rot'][i].T @ s['pos'][i]
    w.j['nodes'] = nodes
    w.j['skins'] = [{'joints': list(range(1, 25)), 'skeleton': 1, 'inverseBindMatrices': w.acc(f(ib.transpose(0, 2, 1)), 'MAT4')}]
    w.j['scenes'] = [{'name': 'Scene', 'nodes': [0, 1]}]
    w.write(path + '.tmp')
    os.replace(path + '.tmp', path)


def build(cid, src, out, work, paint_only):
    t0 = time.time()
    log = lambda *a: print(f'{cid} {time.time() - t0:5.1f}s', *a, flush=True)
    keep = os.path.join(work, cid + '_shape.npz')
    s = load(os.path.join(src, cid + '.glb'))
    grips = fists(cid, s)
    s['W'] = even(s['V'], s['W'])
    s['frames'] = frames(cid, s)
    if paint_only:
        z = np.load(keep, allow_pickle=True)
        m = Mesh(z['V'], z['F'], z['W'], {'uv': z['uv'], 'n': z['n']}, z['lab'])
        m.vis = z['vis']
        planes, baked = z['planes'].item(), z['baked'].item()
    else:
        m, planes = shape(cid, s, log)
        baked = pt.transfer(cid, m, s, m.chart[m.vis], log)
        m.V = m.out                                 # (the painting was taken where the source has its layers)
        np.savez_compressed(keep + '.tmp.npz', V=m.V, F=m.F, W=m.W, uv=m.C['uv'], n=m.C['n'], lab=m.lab, vis=m.vis, planes=np.array(planes, object), baked=np.array(baked, object))
        os.replace(keep + '.tmp.npz', keep)
    pages = pt.paint(cid, baked, s, log)
    r = assemble(m, planes, m.vis)
    export(os.path.join(out, cid + '.glb'), r, s, pages)
    log(f'{len(r["idx"])} triangles, {len(r["pos"])} vertices, {os.path.getsize(os.path.join(out, cid + ".glb")) / 1e6:.2f} MB; empty caps:',
        [c[:2] for c in r['caps'] if not c[2]])
    return fit.describe(cid, r, s, grips, log)


if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    src, out, work, ids = args[0], args[1], args[2], args[3:] or list(CHARS)
    os.makedirs(out, exist_ok=True)
    os.makedirs(work, exist_ok=True)
    for c in ids:
        e = build(c, src, out, work, '--paint' in sys.argv)
        jp = os.path.join(out, 'chars.json')
        data = json.load(open(jp)) if os.path.exists(jp) else {}
        if c in data and '--fit' not in sys.argv:
            e['capsules'] = data[c]['capsules']
        data[c] = e
        with open(jp + '.tmp', 'w') as f:
            json.dump(data, f, separators=(',', ':'))
        os.replace(jp + '.tmp', jp)
