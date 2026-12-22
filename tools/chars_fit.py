"""Capsules, eyes and grips of a body, read on its mesh. Everything in the local space of the bone that carries it, metres."""
import numpy as np
from scipy.optimize import least_squares
from chars_glb import *
from chars_config import CHARS
from chars_bake import scatter
from chars_mesh import Rays, face_normals


def seg_dist(p, a, b):
    d = b - a
    t = np.clip(((p - a) @ d) / max(d @ d, 1e-12), 0, 1)
    return np.linalg.norm(p - a - t[:, None] * d, axis=1)


def weighted(x, w, q):
    o = np.argsort(x)
    return x[o][min(np.searchsorted(np.cumsum(w[o]), q * w.sum()), len(x) - 1)]


def capsule(p, w, axis=None, inside=.62):
    """Best capsule around weighted surface points: robust least squares on the distance to its skin, held near a first
    guess (limbs are open tubes: nothing else would stop their ends), then a radius that leaves the share `inside` of the
    surface within. axis: first guess of the direction."""
    c = (p * w[:, None]).sum(0) / w.sum()
    if axis is None:
        _, v = np.linalg.eigh(((p - c) * w[:, None]).T @ (p - c))
        axis = v[:, 2]
    axis = norm(np.asarray(axis, float))
    k = np.random.default_rng(2).choice(len(p), min(len(p), 1500), p=w / w.sum())
    q = p[k]
    for _ in range(3):              # the guess follows the direction found
        t = (p - c) @ axis
        r = weighted(np.linalg.norm(p - c - t[:, None] * axis, axis=1), w, .5)
        lo, hi = weighted(t, w, .015), weighted(t, w, .985)
        m = (lo + hi) / 2
        lo, hi = min(lo + r * .85, m - 1e-3), max(hi - r * .85, m + 1e-3)
        x0 = np.r_[c + axis * lo, c + axis * hi, r]
        far = max(.35 * (hi - lo), .5 * r)
        f = lambda x: np.r_[seg_dist(q, x[:3], x[3:6]) - x[6], (x[:6] - x0[:6]) * 2.5]
        x = least_squares(f, x0, loss='soft_l1', f_scale=.012, max_nfev=120,
                          bounds=(np.r_[x0[:6] - far, r * .4], np.r_[x0[:6] + far, r * 1.8])).x
        a, b = x[:3], x[3:6]
        if np.linalg.norm(b - a) < .02:
            break
        c, axis = (a + b) / 2, norm(b - a)
    return a, b, weighted(seg_dist(p, a, b), w, inside)


LEFT, RIGHT = ('Left', 'L'), ('Right', 'R')


def capsules(cid, r, s):
    """r: the assembled body (skin and caps). Returns the capsule list of chars.json."""
    P, own = r['pos'][r['idx']], r['W'][r['idx']].mean(1)
    seg = r['seg'][r['idx'][:, 0]].astype(int)
    cap = r['cap'][r['idx'][:, 0]] > 0
    S, f, _ = scatter(P, 60_000)
    seg, own, cap = seg[f], own[f], cap[f]
    w = np.where(cap, .6, 1.0)
    pos, rot = s['pos'], s['rot']
    out = []

    def add(name, bone, pick, axis=None, inside=.62, line=None, sole=False):
        """line: bone from .. to; what hangs far from it (scarves, aprons) counts less than what grows on it."""
        if pick.sum() < 30:
            return
        q = w[pick]
        if line:
            u, v = pos[JI[line[0]]], pos[JI[line[1]]]
            d = seg_dist(S[pick], u, v)
            q = q * np.exp(-(d / (1.9 * weighted(d, q, .35))) ** 4) + 1e-6
            axis = v - u if axis is None else axis
        a, b, rad = capsule(S[pick], q, axis, inside)
        if sole:                    # feet do not sink into the ground
            for e in (a, b):
                e[1] = max(e[1], rad - .006)
        j = JI[bone]
        loc = lambda x: [round(float(v), 4) for v in rot[j].T @ (x - pos[j])]
        out.append(dict(seg=SI[name], bone=bone, a=loc(a), b=loc(b), r=round(float(rad), 4)))
    bones = lambda *n: own[:, [JI[x] for x in n]].sum(1)
    X = np.array([1.0, 0, 0])
    add('pelvis', 'Hips', seg == 0, X)
    # torso: three slices, each carried by the bone that moves it most
    t = seg == 1
    y = S[:, 1]
    lo, hi = CHARS[cid]['waist'][0][1], CHARS[cid].get('chest', pos[JI['LeftArm']][1] + .06)
    n = 3
    for k in range(n):
        a, b = lo + (hi - lo) * k / n, lo + (hi - lo) * (k + 1) / n
        pick = t & (y > (a if k else -9)) & (y <= (b if k < n - 1 else hi if cid == 'abomination' else 9))
        spine = {b_: bones(*q)[pick].sum() for b_, q in (('Spine02', ('Spine02',)), ('Spine01', ('Spine01',)),
                 ('Spine', ('Spine', 'LeftShoulder', 'RightShoulder', 'neck')))}
        add('torso', max(spine, key=spine.get), pick, X, line=('Spine02', 'neck') if cid == 'ancien' else None)
    if cid == 'abomination':
        add('torso', 'Spine', t & (y > hi))
    if (seg == 2).any():
        bone = JOINTS[int(own[seg == 2].sum(0).argmax())]
        add('head', 'Head' if bone in ('neck', 'Head', 'head_end', 'headfront') else bone, seg == 2, np.array([0, 1.0, 0]))
    for S_, q in (LEFT, RIGHT):
        hand, foot = bones(S_ + 'Hand') > .5, bones(S_ + 'Foot', S_ + 'ToeBase') > .5
        add('arm' + q, S_ + 'Arm', seg == SI['arm' + q], line=(S_ + 'Arm', S_ + 'ForeArm'))
        add('fore' + q, S_ + 'ForeArm', (seg == SI['fore' + q]) & ~hand, line=(S_ + 'ForeArm', S_ + 'Hand'))
        add('fore' + q, S_ + 'Hand', (seg == SI['fore' + q]) & hand)
        add('thigh' + q, S_ + 'UpLeg', seg == SI['thigh' + q], line=(S_ + 'UpLeg', S_ + 'Leg'))
        add('shin' + q, S_ + 'Leg', (seg == SI['shin' + q]) & ~foot, line=(S_ + 'Leg', S_ + 'Foot'))
        add('shin' + q, S_ + 'Foot', (seg == SI['shin' + q]) & foot, sole=True)
    # how much of the skin the capsules of its own segment miss
    gap = np.full(len(S), 9.0)
    for c in out:
        j = JI[c['bone']]
        a, b = (rot[j] @ np.array(c[k]) + pos[j] for k in 'ab')
        k = seg == c['seg']
        gap[k] = np.minimum(gap[k], seg_dist(S[k], a, b) - c['r'])
    k = ~cap
    return out, f'capsules {len(out)}, skin beyond them p50 {np.percentile(gap[k], 50) * 1e3:.0f} mm, p90 {np.percentile(gap[k], 90) * 1e3:.0f} mm, p99 {np.percentile(gap[k], 99) * 1e3:.0f} mm'


def eyes(cid, s):
    """Both points sit in the sockets, a little in front of the bottom."""
    e = CHARS[cid]['eyes']
    if not e:
        return None
    x0, half, y, bone = e
    rays, (fn, _) = Rays(s['V'], s['F']), face_normals(s['V'], s['F'])
    r = {}
    for k, sx in (('l', 1), ('r', -1)):
        # the bottom of the socket: mean depth of a few rays from the front
        d = np.array([(0, 0), (.006, 0), (-.006, 0), (0, .006), (0, -.006)])
        o = np.concatenate([d + [x0 + sx * half, y], np.full((5, 1), 3.0)], 1)
        f, t, _, _ = rays.hit(o, np.tile([0, 0, -1.0], (5, 1)), 6.0)
        z = 3.0 - np.median(t)
        j = JI[bone]
        r[k] = [round(float(v), 4) for v in s['rot'][j].T @ (np.array([x0 + sx * half, y, z + .006]) - s['pos'][j])]
    return dict(bone=bone, **r)


def grips(cid, held):
    """Weapon space (blade +Y, edge +X) to hand space. held: from the closed fists, {R, L}: (place, direction of the handle)."""
    g = {}
    for q, sx in (('R', -1), ('L', 1)):
        p, d = held.get(q, (np.array([sx * .03, .09, 0]), norm(np.array([0, .42, .91]))))
        f = np.array([0, d[2], -d[1]])
        m = np.stack([f, d, np.cross(f, d)], 1)
        g[q] = dict(pos=[round(float(v), 4) for v in p], quat=[round(float(v), 5) for v in mat_quat(m)])
    return g


def describe(cid, r, s, held, log):
    c, text = capsules(cid, r, s)
    log(text)
    return dict(height=CHARS[cid]['height'], eyes=eyes(cid, s), capsules=c, grip=grips(cid, held), flesh=CHARS[cid]['flesh'])
