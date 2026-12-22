"""Raw motion clips on the skeletons of the game (cached), and the record that every clip function returns."""
import argparse
import os
from anims_rig import *

ARGS = argparse.Namespace(src='', chars='', verbose=False)
RAW = {'run': 'a016_runfast', 'confident': 'a106_confident', 'injured': 'a111_injured', 'guardwalk': 'a021_walk_fight', 'scratch': 'a036_scratch', 'slash': 'a097_left_slash', 'monster': 'a112_monster',
       'drunk': 'a123_unsteady', 'roll': 'a158_roll', 'kneel': 'a237_axe_chop', 'lungecut': 'a240_thrust', 'spincut': 'a242_charged_slash',
       'standup': 'a344_standup', 'scream': 'a386_scream'}
_CACHE = {}


def src(name, sk):
    """a raw clip on this character's skeleton (cached)"""
    k = (name, sk.name)
    if k not in _CACHE:
        if name not in _CACHE:
            _CACHE[name] = load_clip(os.path.join(ARGS.src, RAW[name] + '.glb'))
        _CACHE[k] = retarget(_CACHE[name], sk)
    return _CACHE[k].copy()


def rig(path, name, grip=None):
    """a character's skeleton, with its real hinges and the way it holds a weapon"""
    sk = Skel(path, name)
    sk.grip = grip
    return learn_hinges(sk, [src(n, sk) for n in ('slash', 'guardwalk', 'kneel', 'scream', 'run')])


def out(clip, loop=False, marks=None, **k):
    """clip, loop, marks {wind, hit0, hit1, end} in seconds; optional speed, windows (feet on the ground), hands"""
    return dict(clip=clip, loop=loop, marks=marks or {}, **k)


def strike(p, keys_, F, feet_, body, marks, edge=None, two=None, start=None, hand='R', free=None, arm=None, tremble=None):
    """an armed blow keyed on a stance p (one frame) and back to it.
    keys_: [(t, wrist, blade, plane normal)] after the guard, or after `start` when the blow continues another one;
    body: keys of joints (degrees), `move` and `travel` (metres), `elbow`, `look`; feet_: {side: [(t0, t1, dx, dz, dyaw)]} from the stance;
    two: (keys of the place of the second hand on the shaft, keys of its weight); free: claw keys of the empty hand,
    arm: the same with places measured from its shoulder"""
    sk = p.sk
    st = feet(p)
    c = hold(p, 0, F)
    T = (F - 1) / FPS
    for n, ks in body.items():
        if n in J and n not in ('neck', 'Head') or n == 'torso':
            rot(c, n, ks)
    move(c, body['move'])
    if tremble:                                                                # (t0, t1, degrees): a load that costs
        n = noise(F, 17, 6.0) * bump(c.t, tremble[0], tremble[0] + 0.1, tremble[1] - 0.05, tremble[1])[:, None] * tremble[2]
        turn(c, 'Spine', n * D2R)
    g = grip_key(p, 0, hand)
    side = 'Right' if hand == 'R' else 'Left'
    other = 'Left' if hand == 'R' else 'Right'
    wield(c, [(0, *(start or g))] + keys_ + [(T, *g)], elbow=body.get('elbow'), edge=edge, hand=hand)
    if tremble:
        turn(c, side + 'Hand', np.roll(n, 2, 0) * 0.8 * D2R)
    if two:
        second_hand(c, curve(c, two[0]), curve(c, two[1]), lead=hand, elbow=np.array([0.75 if other == 'Left' else -0.75, -0.35, -0.55]))
    if free:
        claw(c, other, [(0, *hand_key(p, other))] + free + [(T, *hand_key(p, other))], elbow=body.get('free_elbow'))
    if arm:
        S = c.fk()[0][:, J[other + 'Arm']]
        a, *b = hand_key(p, other)
        rest = (a - p.fk()[0][0, J[other + 'Arm']], *b)
        claw(c, other, ([] if arm[0][0] == 0 else [(0, *rest)]) + arm + [(T, *rest)], elbow=body.get('free_elbow'), base=S)
    look(c, body.get('look', (0.0, 1.30 * sk.leg / 0.98, 2.6)), bump(c.t, 0, 0.12, T - 0.4, T) * body.get('gaze', 0.75))
    for n in ('neck', 'Head'):
        if n in body:
            rot(c, n, body[n])
    travel = curve(c, body['travel'])
    c.h[:, 2] += travel
    for s in ('Left', 'Right'):
        x, z, y = st[s]
        steps(c, s, [(t0, t1, x + dx, z + dz, y + dy) for t0, t1, dx, dz, dy in feet_[s]], lift=feet_.get('lift', 0.07), roll=feet_.get('roll', 30))
    return out(extract(c, travel), marks=marks)


def bare(p, F, body, hands, feet_, travel, marks, side='R', elbows=None, gaze=None, near=False, shake=None):
    """a blow without a weapon, from the stance p (one frame) back to it. body: keys of joints (degrees) and `move`;
    hands: {side: claw keys (t, wrist, fingers, palm)}; near: the wrists are measured from their shoulder, except the keys that
    end with True (a place in the world, kept between two such keys); shake = (t0, t1, degrees, hertz): the whole trunk trembles"""
    st = feet(p)
    c = hold(p, 0, F)
    T = (F - 1) / FPS
    t = c.t
    move(c, body['move'])
    for n in ('Hips', 'torso', 'LeftShoulder', 'RightShoulder'):
        if n in body:
            rot(c, n, body[n])
    if shake:
        n = noise(F, 23, shake[3]) * bump(t, shake[0], shake[0] + 0.1, shake[1] - 0.1, shake[1])[:, None] * shake[2]
        turn(c, 'Spine', n * D2R)
    for s, ks in hands.items():
        g = hand_key(p, s)
        k = ([] if ks[0][0] == 0 else [(0, *g, True)]) + ks + [(T, *g, True)]
        if near:
            S, j = c.fk()[0][:, J[s + 'Arm']], J[s + 'Arm']
            at = lambda x: np.array([np.interp(x, t, S[:, i]) for i in range(3)])
            fixed = [len(q) > 4 and q[4] for q in k]
            # the stance itself is kept by the shoulder too
            fixed[-1] = False
            if ks[0][0] != 0:
                fixed[0] = False
            home = lambda q, i: np.asarray(q[1], float) - p.fk()[0][0, j] if (i in (0, len(k) - 1) and len(q) > 4) else np.asarray(q[1], float)
            r = [(q[0], (np.asarray(q[1], float) - at(q[0])) if fixed[i] else home(q, i)) for i, q in enumerate(k)]
            a = [(q[0], np.asarray(q[1], float) if fixed[i] else r[i][1] + at(q[0])) for i, q in enumerate(k)]
            w = np.zeros(F)
            for i in range(len(k) - 1):
                if fixed[i] and fixed[i + 1]:
                    w = np.maximum(w, bump(t, k[i][0] - 0.04, k[i][0], k[i + 1][0], k[i + 1][0] + 0.06))
            pos = (path(t, r) + S) * (1 - w[:, None]) + path(t, a) * w[:, None]
            q = spline_q(t, [(x[0], hand_q(x[2], x[3], s)) for x in k])
            e = (elbows or {}).get(s)
            reach(c, s, pos, q, elbow=path(t, e) if isinstance(e, list) else e)
        else:
            claw(c, s, [x[:4] for x in k], elbow=(elbows or {}).get(s))
    if gaze:
        look(c, gaze, 0.85)
    for n in ('neck', 'Head'):
        if n in body:
            rot(c, n, body[n])
    tr = curve(c, travel)
    c.h[:, 2] += tr
    for s in ('Left', 'Right'):
        x, z, y = st[s]
        steps(c, s, [(t0, t1, x + dx, z + dz, y + dy) for t0, t1, dx, dz, dy in feet_[s]], lift=feet_.get('lift', 0.07), roll=feet_.get('roll', 28))
    return out(extract(c, tr), marks=marks, hands=side)
