"""The body under the clothes: the free MakeHuman figure (CC0) laid on the skeleton of the hero, his hands closed round a handle.

    python3 tools/wear_body.py MAKEHUMAN_DIR HERO_GLB OUT.npz

MAKEHUMAN_DIR holds base.obj, default_weights.mhw and the .target files of LOOK, straight from the MakeHuman repository.
Everything is in metres, in the rest pose of the hero: whatever is sewn on this body fits him."""
import json
import os
import sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from chars_glb import Glb, JI, JOINTS, norm, rest_world, quat_mat

# a lean man who has not eaten enough: target and how much of it
LOOK = {'caucasian-male-young': .62, 'caucasian-male-old': .38, 'universal-male-young-averagemuscle-minweight': .45, 'universal-male-young-maxmuscle-averageweight': .30}
# our joint for every bone of theirs
MAP = {'root': 'Hips', 'pelvis': 'Hips', 'spine05': 'Spine02', 'spine04': 'Spine01', 'spine03': 'Spine01', 'spine02': 'Spine', 'spine01': 'Spine', 'breast': 'Spine',
       'clavicle': 'Shoulder', 'shoulder01': 'Shoulder', 'upperarm01': 'Arm', 'upperarm02': 'Arm', 'lowerarm01': 'ForeArm', 'lowerarm02': 'ForeArm', 'wrist': 'Hand', 'metacarpal': 'Hand', 'finger': 'Hand',
       'upperleg01': 'UpLeg', 'upperleg02': 'UpLeg', 'lowerleg01': 'Leg', 'lowerleg02': 'Leg', 'foot': 'Foot', 'toe': 'ToeBase', 'neck01': 'neck', 'neck02': 'neck', 'neck03': 'Head'}
SIDE = {'L': 'Left', 'R': 'Right'}
BEND = np.radians((40, 124, 184))               # the three phalanges round the handle, from the back of the hand
TILT = np.radians(20)                           # the handle leans towards the fingers
KNUCKLE = (-.003, .1120, .002)                  # where the fingers begin, in the space of a right hand
HANDLE = np.array((-.0344, .1268, -.0015))      # the middle of the handle there: the grip of chars.json


def turn(a, b):
    v, c = np.cross(a, b), a @ b
    k = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + k + k @ k / max(1 + c, 1e-6)


def about(axis, a):
    k = np.array([[0, -axis[2], axis[1]], [axis[2], 0, -axis[0]], [-axis[1], axis[0], 0]])
    return np.eye(3) + np.sin(a) * k + (1 - np.cos(a)) * k @ k


def read(folder, look=LOOK):
    """Vertices (metres, feet on the ground), quads, the part every quad belongs to, joints, weights of their bones."""
    V, F, G, g = [], [], [], None
    for l in open(os.path.join(folder, 'base.obj')):
        if l.startswith('v '):
            V.append([float(x) for x in l.split()[1:4]])
        elif l.startswith('g '):
            g = l.split()[1]
        elif l.startswith('f '):
            F.append([int(x.split('/')[0]) - 1 for x in l.split()[1:]])
            G.append(g)
    V, F, G = np.array(V), np.array(F), np.array(G)
    for name, k in look.items():
        for l in open(os.path.join(folder, name + '.target')):
            a = l.split()
            if len(a) == 4 and a[0] != '#':
                V[int(a[0])] += k * np.array([float(x) for x in a[1:]])
    V /= 10
    at = {n[6:]: V[np.unique(F[G == n])].mean(0) for n in np.unique(G) if n.startswith('joint-')}
    low = V[np.unique(F[G == 'body'])][:, 1].min()
    V[:, 1] -= low
    at = {k: v - [0, low, 0] for k, v in at.items()}
    with open(os.path.join(folder, 'default_weights.mhw')) as f:
        w = json.load(f)['weights']
    return V, F, G, at, w


class Lay:
    """x -> M (x - a) + b"""

    def __init__(self, M, a, b):
        self.M, self.a, self.b = np.asarray(M, float), np.asarray(a, float), np.asarray(b, float)

    def __call__(self, x):
        return (x - self.a) @ self.M.T + self.b

    def then(self, o):
        return Lay(o.M @ self.M, self.a, o(self.b[None])[0])


def bone(a0, a1, b0, b1, wide=1.0):
    d, e = norm(a1 - a0), norm(b1 - b0)
    k = np.linalg.norm(b1 - b0) / np.linalg.norm(a1 - a0)
    return Lay(turn(d, e) @ (wide * np.eye(3) + (k - wide) * np.outer(d, d)), a0, b0)


def hand(at, s, q, rot, pos):
    """Their open hand -> our hand space (fingers +Y, thumb +Z, palm -X on the right, mirrored on the left), fingers closed. Returns the transform of every bone of the hand."""
    m = 1. if s == 'R' else -1.
    J = lambda n: at[f'{q}-{n}']
    y = norm((J('finger-3-1') + J('finger-4-1')) / 2 - J('hand'))
    z = norm(J('finger-2-1') - J('finger-5-1'))
    z = norm(z - y * (z @ y))
    x = np.cross(y, z)                          # out of the back of the right hand, out of the palm of the left one
    B = np.stack([x * m, y, z])
    scale = 1.14                                # a little larger than life: they are seen from far away
    row = np.mean([J(f'finger-{i}-1') for i in (2, 3, 4, 5)], 0)
    open_ = Lay(B * scale, row - B.T @ np.array(KNUCKLE) * [1, 1, 1] / scale, np.zeros(3))
    d = np.array([0, np.sin(TILT), np.cos(TILT)])         # the handle, in the space of a right hand
    P = lambda n: open_(J(n)[None])[0]
    out = {'wrist.' + s: open_}
    for i in (1, 2, 3, 4):
        out[f'metacarpal{i}.{s}'] = open_
    for i in (2, 3, 4, 5):
        p = [P(f'finger-{i}-{k}') for k in (1, 2, 3, 4)]
        base = p[0].copy()
        for k in range(3):
            v = norm(p[k + 1] - p[k])
            way = np.cross(d, [1., 0, 0]) * np.cos(BEND[k]) - np.array([1., 0, 0]) * np.sin(BEND[k])
            L = Lay(turn(v, norm(way + d * (v @ d) * .25)), p[k], base)
            out[f'finger{i}-{k + 1}.{s}'] = open_.then(L)
            base = L(p[k + 1][None])[0]
    # the thumb closes the ring over the first two fingers
    p = [P(f'finger-1-{k}') for k in (1, 2, 3, 4)]
    e = np.cross(d, [1., 0, 0])                                 # up the fingers
    ring = lambda a, r, z: HANDLE + r * (np.cos(np.radians(a)) * np.array([1., 0, 0]) + np.sin(np.radians(a)) * e) + d * z
    size = [np.linalg.norm(p[k + 1] - p[k]) for k in range(3)]
    t = [p[0], ring(290, .046, .050), ring(238, .046, .044), None]
    for _ in range(40):                                         # every bone keeps its length, the root its place
        t[3] = ring(196, .040, .022)
        for k in (2, 1, 0):
            t[k] = t[k + 1] + norm(t[k] - t[k + 1]) * size[k]
        t[0] = p[0]
        for k in (0, 1, 2):
            t[k + 1] = t[k] + norm(t[k + 1] - t[k]) * size[k]
    for k in range(3):
        out[f'finger1-{k + 1}.{s}'] = open_.then(Lay(turn(norm(p[k + 1] - p[k]), norm(t[k + 1] - t[k])), p[k], t[k]))
    j = JI[SIDE[s] + 'Hand']
    home = Lay(rot[j] @ np.diag([m, 1, 1]), np.zeros(3), pos[j])
    return {k: v.then(home) for k, v in out.items()}, home(open_(at[f'{q}-hand'][None]))[0], d * [m, 1, 1]


def lay(V, at, w, rot, pos):
    """Every vertex on our skeleton, and its weights on our 24 joints."""
    H = lambda n: pos[JI[n]]
    T = {}
    # the trunk keeps its shape: only its height follows ours (hips, shoulders), and the head sits where his hood is
    hy, sy = at['l-upper-leg'][1], at['l-shoulder'][1]
    Hy, Sy = H('LeftUpLeg')[1] + .022, H('LeftArm')[1] + .004
    k = (Sy - Hy) / (sy - hy)
    trunk = Lay(np.diag([1.02, k, 1.0]), [0, hy, 0], [0, Hy, -.012])
    head = Lay(np.eye(3) * 1.035, at['neck'], trunk(at['neck'][None])[0] + [0, -.012, .002])
    for b in ('root', 'pelvis.L', 'pelvis.R', 'spine05', 'spine04', 'spine03', 'spine02', 'spine01', 'breast.L', 'breast.R'):
        T[b] = trunk
    for s, q in (('L', 'l'), ('R', 'r')):
        S = SIDE[s]
        A = lambda n: at[f'{q}-{n}']
        a0, a1 = H(S + 'Arm') + [0, 0, .030], H(S + 'ForeArm') + [0, 0, .004]
        hands, wrist, _ = hand(at, s, q, rot, pos)
        T.update(hands)
        half = trunk(A('shoulder')[None])[0]
        T['clavicle.' + s] = Lay(trunk.M, A('shoulder'), half * .6 + a0 * .4)
        T['shoulder01.' + s] = Lay(trunk.M, A('shoulder'), half * .25 + a0 * .75)
        up = bone(A('shoulder'), A('elbow'), a0, a1, 1.0)
        T['upperarm01.' + s] = T['upperarm02.' + s] = up
        fore = bone(A('elbow'), A('hand'), a1, wrist, .98)
        # the turn of the wrist is shared by the lower half of the forearm
        h = hands['wrist.' + s]
        e = norm(wrist - a1)
        f = lambda M, v: norm(M @ v - e * ((M @ v) @ e))
        ref = norm(np.cross(A('elbow') - A('shoulder'), A('hand') - A('elbow')))
        p1, p2 = f(fore.M, ref), f(h.M, ref)
        a = np.arctan2(np.cross(p1, p2) @ e, p1 @ p2)
        T['lowerarm01.' + s] = Lay(about(e, a * .25) @ fore.M, fore.a, fore.b)
        T['lowerarm02.' + s] = Lay(about(e, a * .7) @ fore.M, fore.a, fore.b)
        # legs: down to the sole, which is on the ground
        hip, knee, foot, toe = H(S + 'UpLeg') + [0, .022, 0], H(S + 'Leg'), H(S + 'Foot'), H(S + 'ToeBase')
        ank = knee + (foot - knee) * ((knee[1] - .078) / (knee[1] - foot[1]))
        ank[2] = foot[2] * .5 + knee[2] * .5 - .012
        T['upperleg01.' + s] = T['upperleg02.' + s] = bone(A('upper-leg'), A('knee'), hip, knee, 1.0)
        T['lowerleg01.' + s] = T['lowerleg02.' + s] = bone(A('knee'), A('ankle'), knee, ank, 1.0)
        want = np.arctan2(toe[0] - foot[0], toe[2] - foot[2])
        have = np.arctan2(A('foot-2')[0] - A('ankle')[0], A('foot-2')[2] - A('ankle')[2])
        T['foot.' + s] = Lay(about(np.array([0, 1., 0]), want - have) * 1.0, A('ankle'), [ank[0], A('ankle')[1], ank[2]])
    out, W, total = np.zeros_like(V), np.zeros((len(V), 24)), np.zeros(len(V))
    for b, list_ in w.items():
        if not list_:
            continue
        i, k = np.array([int(x[0]) for x in list_]), np.array([x[1] for x in list_])
        side = b[-1] if b[-2] == '.' else ''
        stem = b.split('.')[0]
        t = T.get(b) or (T['foot.' + side] if stem.startswith('toe') else None)
        if t is None:
            t = head if stem not in ('neck01',) else Lay((head.M + trunk.M) / 2, at['neck'], (head.b + trunk(at['neck'][None])[0]) / 2)
        name = next((v for q, v in MAP.items() if stem.startswith(q)), 'Head')
        j = JI[SIDE[side] + name] if side and name in ('Shoulder', 'Arm', 'ForeArm', 'Hand', 'UpLeg', 'Leg', 'Foot', 'ToeBase') else JI[name]
        out[i] += k[:, None] * t(V[i])
        W[i, j] += k
        total[i] += k
    ok = total > 0
    out[ok] /= total[ok, None]
    out[~ok] = head(V[~ok])
    W[ok] /= total[ok, None]
    W[~ok, JI['Head']] = 1
    return out, W


def triangles(F):
    F = np.asarray(F)
    return np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]])


def human(folder, hero, look=LOOK):
    g = Glb(hero)
    rot, pos, names = rest_world(g)
    order = [names.index(n) for n in JOINTS]
    rot, pos = np.array(rot)[order], np.array(pos)[order]
    V, F, G, at, w = read(folder, look)
    P, W = lay(V, at, w, rot, pos)
    part = {}
    for name, keep in (('body', ['body']), ('eyes', ['helper-l-eye', 'helper-r-eye']), ('lashes', [x for x in np.unique(G) if 'lash' in x]), ('hair', ['helper-hair'])):
        f = triangles(F[np.isin(G, keep)])
        used = np.unique(f)
        back = np.full(len(P), -1)
        back[used] = np.arange(len(used))
        part[name] = dict(V=P[used], F=back[f], W=W[used], raw=V[used])
    return part, rot, pos


if __name__ == '__main__':
    part, rot, pos = human(sys.argv[1], sys.argv[2])
    out = {f'{k}_{q}': v for k, d in part.items() for q, v in d.items()}
    np.savez_compressed(sys.argv[3], rot=rot, pos=pos, **out)
    b = part['body']
    print({k: (len(d['V']), len(d['F'])) for k, d in part.items()}, 'height', b['V'][:, 1].max().round(3), 'soles', b['V'][:, 1].min().round(3))
