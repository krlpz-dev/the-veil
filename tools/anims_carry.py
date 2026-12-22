"""The hero between two blows: how he stands and walks, with the weapon in both hands, put away, or on a leg that no longer answers.
The blows never start from here: they keep the stance they were made on (hero_stance), and the game leads the body from one to the other."""
from anims_src import *
from anims_hero import hero_stance

WALK, LIMP = 1.6, 1.0                                                         # m/s of the two gaits on a body of 1.8 m
BACK = ('Spine02', 'Spine01', 'Spine')


def straight(c, keep=0.0, joints=BACK + ('neck', 'Head', 'LeftShoulder', 'RightShoulder')):
    """these joints as they are at rest above what carries them; keep: share of their own movement that stays"""
    for n in joints:
        j = J[n]
        c.q[:, j] = qcont(qslerp(np.repeat(c.sk.rq[j][None], c.F, 0), c.q[:, j], np.full(c.F, keep)))
    return c


def cycle(name, sk, a, b, left, right, F):
    """one stride of a recorded walk (source frames a to b), closed, on F frames: the left foot lands on frame 0, the right one half a cycle later"""
    from scipy.interpolate import PchipInterpolator
    c, n = close_loop(cut(src(name, sk), a, b), 9), b - a
    l, r = (left - a) / n, (right - a) / n
    p = PchipInterpolator([-0.5, 0, 0.5, 1, 1.5], [r - 1, l, r, l + 1, r + 1])
    return wrap_sample(c, p(np.arange(F) / F))


def even(c, k=0.5):
    """what one side does, the other does half a cycle later"""
    m = wrap_sample(mirror(c), np.arange(c.F) / c.F + 0.5)
    m.h[:, 2] += c.h[:, 2].mean() - m.h[:, 2].mean()
    return blend(c, m, k)


def pend(c, side, ph, at=3.0, swing=19.0, elbow=17.0, flex=11.0, out_=9.0, lag=0.055, chest=0.5):
    """a free arm: it swings against the leg of its own side, the forearm late, the hand later still. ph: 0 when its own foot lands"""
    s = 1 if side == 'Left' else -1
    a = lambda d: -np.cos(2 * np.pi * (ph - d))                               # -1: behind, 1: in front
    y = yaw_of(c, 'Spine') * chest
    o, up = np.radians(out_), np.radians(at + swing * a(0.02))
    def way(ang, o):
        return qrot(qaxis(Y, y), np.stack([s * np.sin(o) * np.ones(c.F), -np.cos(o) * np.cos(ang), np.cos(o) * np.sin(ang)], 1))
    bend = np.radians(elbow + flex * a(0.02 + lag))
    point(c, side + 'Arm', way(up, o))
    point(c, side + 'ForeArm', way(up + bend, o * 0.35))
    point(c, side + 'Hand', way(up + bend + np.radians(7 + 6 * a(0.02 + 2 * lag)), o * 0.2))
    return c


def stride(sk, F=26, lean=5.0):
    """the walk of somebody who knows where he goes: straight, slow in the shoulders, the heel first"""
    L = sk.leg / 0.98
    c = even(cycle('confident', sk, 94, 135, 106, 129, F))
    ph = np.arange(F) / F
    m = c.h.mean(0)
    c.h = m + (c.h - m) * [0.75, 0.0, 0.6]
    calm(c, 'Hips', 0.8, loop=True)
    straight(c, 0.85, BACK)
    w = tread(c, WALK * L, 0.58, {'Left': (0.078 * L, 0.045 * L), 'Right': (-0.078 * L, 0.045 * L)})
    rot(c, 'torso', [(0, (lean, 0, 0))])
    straight(c, 0.4, ('neck', 'Head', 'LeftShoulder', 'RightShoulder'))
    return c, w, ph, L


# What each kind of weapon asks from the hands, seen from the middle of the shoulders and turned with the chest (metres): where the palm of the right hand is, where
# the weapon points (degrees: to his left, up), the plane of its flat side, where the left hand holds it (along it, from the right one), elbows, how far the chest turns.
HOLD = {
    'sword': dict(at=(-0.10, -0.36, 0.33), az=26, el=14, n=(-0.9, 0.25, 0.35), other=-0.092, elbow=(-0.55, -0.55, -0.65), left=(0.75, -0.65, -0.1), chest=-9),
    'axe': dict(at=(-0.13, -0.35, 0.29), az=44, el=33, n=(-0.7, 0.5, 0.5), other=-0.17, elbow=(-0.65, -0.5, -0.55), left=(0.75, -0.65, -0.1), chest=-12),
    'spear': dict(at=(-0.21, -0.40, 0.03), az=36, el=11, n=(-0.8, 0.3, 0.5), other=0.40, elbow=(-0.45, -0.2, -0.9), left=(0.6, -0.8, 0.0), chest=-28),
    'dagger': dict(at=(-0.15, -0.31, 0.32), az=14, el=22, n=(-0.9, 0.3, 0.3), other=None, elbow=(-0.55, -0.6, -0.55), left=None, chest=6),
}


def both(c, kind, ph=None, sway=1.0, drop=0.0, el=0.0, az=0.0, loop=True):
    """the weapon in front of him, in both hands (one for what is short). It is heavy: it goes down after each step and swings against the hips.
    ph: phase of the walk, None when he stands; drop: how much lower (m); el, az: degrees added to where it points"""
    sk, h = c.sk, HOLD[kind]
    L = sk.leg / 0.98
    rot(c, 'torso', [(0, (0, h['chest'], 0))])
    P = c.fk()[0]
    y = yaw_of(c, 'Spine')
    turned = qaxis(Y, lowpass(y, 2.0, True) if loop else y)
    mid = (P[:, J['LeftArm']] + P[:, J['RightArm']]) / 2
    one = np.ones(c.F)
    az, el, up, side = (h['az'] + np.asarray(az)) * one, (h['el'] + np.asarray(el)) * one, -np.asarray(drop) * one, 0 * one
    if ph is not None:
        up = up - 0.011 * np.cos(4 * np.pi * (ph - 0.16)) * sway
        side = 0.014 * np.cos(2 * np.pi * (ph - 0.10)) * sway
        el = el - 2.6 * np.cos(4 * np.pi * (ph - 0.21)) * sway
        az = az + 3.0 * np.cos(2 * np.pi * (ph - 0.16)) * sway
    a, e = np.radians(az), np.radians(el)
    d = qrot(turned, np.stack([np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)], 1))
    q = frame_q(d, qrot(turned, np.array(h['n'], float)))
    palm = mid + qrot(turned, np.outer(one, h['at']) * L + np.stack([side, up, 0 * one], 1))
    # the wrist is behind the palm: carry() wants the wrist
    gp, gq = grip_of(sk)
    carry(c, 'Right', palm - qrot(qmul(q, qinv(gq)), gp), q, elbow=np.array(h['elbow'], float), loop=loop)
    if h['other'] is not None:
        second_hand(c, h['other'], elbow=np.array(h['left'], float), loop=loop)
    return c


def bow(c, ph, by=5.0, weight=0.88, at=(0, 1.41, 4.0)):
    """the hood: level, a little low, and late on the steps"""
    look(c, np.array(at) * [1, c.sk.leg / 0.98, 1], weight)
    return turn(c, 'Head', deg(np.stack([by + 0.8 * np.cos(4 * np.pi * (ph - 0.12)), 0 * ph, 0 * ph], 1)))


def hero_stroll(sk):
    """nothing in his hands"""
    c, w, ph, L = stride(sk)
    bow(c, ph)
    pend(c, 'Left', ph)
    pend(c, 'Right', ph - 0.5, swing=17.0)
    return out(c, loop=True, speed=WALK * L, windows=w)


def hero_walk(sk, kind='sword'):
    """the weapon ready"""
    c, w, ph, L = stride(sk)
    calm(c, 'Spine', 0.6, loop=True)
    both(c, kind, ph)
    if kind == 'dagger':
        pend(c, 'Left', ph, at=10.0, swing=13.0, elbow=38.0, flex=9.0, out_=12.0)
    bow(c, ph)
    return out(c, loop=True, speed=WALK * L, windows=w)


# ---------------------------------------------------------------- on a leg that no longer answers
def limp(sk, F=34):
    """the right leg is dragged: a long time on the left one, hardly any on the other"""
    L = sk.leg / 0.98
    c = cycle('injured', sk, 33, 78, 34, 34 + 22.5, F)
    ph = np.arange(F) / F
    w = {'Left': (0, 20), 'Right': (18, 30)}
    gait(c, LIMP * L, w, fade=5, heel=(-8, 0, 40), fold=55, drag={'Left': 0.09, 'Right': 0.035}, at={'Left': (0.10 * L, -0.03 * L), 'Right': (-0.14 * L, -0.02 * L)})
    return c, w, ph, L


def hero_limp_free(sk):
    c, w, ph, L = limp(sk)
    return out(c, loop=True, speed=LIMP * L, windows=w)


def hero_limp(sk, kind='sword'):
    c, w, ph, L = limp(sk)
    straight(c, 0.75, BACK)
    both(c, kind, ph, sway=1.5, drop=0.05, el=-16)
    return out(c, loop=True, speed=LIMP * L, windows=w)


# ---------------------------------------------------------------- standing
def planted(sk, F, high, yaw, left, right, lean):
    """both feet where they are asked (x, z, yaw), the hips above them, the back straight"""
    L = sk.leg / 0.98
    c = hold(src('slash', sk), 86, F)
    c.h = np.outer(np.ones(F), [0.0, high * sk.leg, 0.0])
    set_rot(c, 'Hips', qmul(qmul(qaxis(Y, np.full(F, yaw * D2R)), qaxis(X, np.full(F, 2.0 * D2R))), sk.rw[0]))
    straight(c)
    rot(c, 'torso', [(0, (lean, -yaw * 0.35, 0))])
    return c, {'Left': (left[0] * L, left[1] * L, left[2]), 'Right': (right[0] * L, right[1] * L, right[2])}


def breathe(F, seed=5):
    """t, two breaths (0 empty, 1 full; the second one longer), the slow shift of the weight, what never comes back the same"""
    a = 2 * np.pi * np.arange(F) / (F - 1)
    n = noise(F - 1, seed, 0.5, loop=True)
    return a, 0.5 - 0.5 * np.cos(2 * a + 0.35 * np.sin(a)), np.concatenate([n, n[:1]])


def hero_idle(sk, kind='sword'):
    """his guard: the left foot in front, straight, the weapon between him and the rest of the world"""
    F = 121 if kind == 'sword' else 61
    c, st = planted(sk, F, 0.935, -8, (0.17, 0.21, 16), (-0.21, -0.17, -44), 9)
    a, br, n = breathe(F)
    c.h += np.stack([0.011 * np.sin(a), 0.008 * br - 0.004, 0.007 * np.cos(a)], 1)
    spine(c, (np.outer(br, [-2.4, 0, 0]) + np.outer(np.sin(a), [0, 1.3, 0.6]) + n * [0.35, 0.4, 0.25]) * D2R, share=(0.2, 0.3, 0.5))
    both(c, kind, drop=-0.008 * np.roll(br, 6) + 0.004, el=1.6 * np.roll(br, 10) + 0.7 * np.roll(n[:, 0], 5), az=1.4 * np.sin(a - 0.9) + 0.6 * n[:, 1])
    if kind == 'dagger':
        S = c.fk()[0][:, J['LeftArm']]
        reach(c, 'Left', S + np.array([-0.03, -0.15, 0.33]) * sk.leg + np.outer(np.roll(br, 8), [0, 0.008, 0.004]), hand_q(np.array([-0.45, 0.75, 0.45]), np.array([-0.5, -0.2, -0.8]), 'Left'), elbow=np.array([0.7, -0.75, 0.0]), loop=True)
    look(c, (0, 1.36 * sk.leg / 0.98, 3.2), 0.85)
    turn(c, 'Head', (np.outer(np.sin(a - 0.7), [0.6, 2.2, 0]) + n * [0.5, 0.8, 0.3] + [4, 0, 0]) * D2R)
    for s in st:
        steps(c, s, [(0, 9, *st[s])])
    return out(cut(c, 0, F - 2), loop=True)


def hero_rest(sk):
    """the weapon put away: he stands, he listens"""
    F = 121
    c, st = planted(sk, F, 0.972, -5, (0.12, 0.07, 15), (-0.12, -0.05, -21), 5)
    a, br, n = breathe(F, 9)
    c.h += np.stack([-0.014 + 0.013 * np.sin(a), 0.004 * br - 0.004, 0.006 * np.cos(a)], 1)
    rot(c, 'Hips', [(0, (0, 0, 1.6))])
    rot(c, 'torso', [(0, (0, 0, -1.6))])
    spine(c, (np.outer(br, [-2.2, 0, 0]) + np.outer(np.sin(a), [0, 1.8, 0.7]) + n * [0.35, 0.5, 0.3]) * D2R, share=(0.2, 0.3, 0.5))
    for s, k in (('Left', 1), ('Right', -1)):
        turn(c, s + 'Shoulder', np.outer(np.roll(br, 3), [0, 0, 1.6 * k]) * D2R)
        z = np.zeros(F)
        q = lambda d: np.roll(br, d) * 1.2 + 0.8 * np.sin(a - 0.5 * d / 6)
        up, o = np.radians(3 + 0.8 * q(4)), np.radians(9.0)
        way = lambda ang, o: np.stack([k * np.sin(o) + z, -np.cos(o) * np.cos(ang), np.cos(o) * np.sin(ang)], 1)
        point(c, s + 'Arm', way(up, o))
        point(c, s + 'ForeArm', way(up + np.radians(14 + q(7)), o * 0.3))
        point(c, s + 'Hand', way(up + np.radians(22 + 1.6 * q(11)), o * 0.1))
    look(c, (0, 1.40 * sk.leg / 0.98, 4.0), 0.85)
    turn(c, 'Head', (np.outer(np.sin(a - 0.7), [0.8, 5.5, 0]) + n * [0.6, 1.0, 0.4] + [5, 0, 0]) * D2R)
    for s in st:
        steps(c, s, [(0, 9, *st[s])])
    return out(cut(c, 0, F - 2), loop=True)


# ---------------------------------------------------------------- the weapon put away, and fetched
# Where each one sleeps on a body of 1.8 m standing straight (metres: x to his left, y up, z in front): the joint that carries it, where its grip is, where it points,
# which way its flat side looks, how far it comes out before it is free. swing: it hangs. loop: a band round the haft, at this height of the weapon.
STOW = {
    'epee': dict(on='Hips', at=(0.225, 1.03, 0.15), way=(0.16, -0.82, -0.55), flat=(1, 0.1, 0), out=0.44, swing=True),
    'dague': dict(on='Hips', at=(0.20, 1.02, 0.17), way=(0.12, -0.90, -0.42), flat=(1, 0.1, 0), out=0.24, swing=True),
    'or': dict(on='Spine', at=(-0.20, 1.50, -0.25), way=(0.42, -0.905, -0.03), flat=(0, 0, 1), out=0.46),
    'hache': dict(on='Spine', at=(-0.15, 1.36, -0.25), way=(0.40, -0.915, -0.03), flat=(0, 0, 1), out=0.34, loop=0.30),
}


def place(sk, id):
    """the same in the frame of the joint: position, orientation (+Y along the weapon, +X its edge)"""
    s, L, j = STOW[id], sk.leg / 0.98, J[STOW[id]['on']]
    back = qinv(sk.rw[j])
    return qrot(back, np.array(s['at'], float) * L - sk.rp[j]), qmul(back, frame_q(norm(np.array(s['way'], float)), np.array(s['flat'], float)))


def stow_table(sk):
    """what the game needs of it"""
    r = lambda v: [round(float(x), 5) for x in np.ravel(v)]
    t = {}
    for id, s in STOW.items():
        p, q = place(sk, id)
        t[id] = dict(on=s['on'], p=r(p), q=r(q), out=s['out'], **({'swing': True} if s.get('swing') else {}), **({'loop': s['loop']} if 'loop' in s else {}))
    return t


def held(clip, f=0):
    """where the weapon is in the right hand, and how it is turned"""
    P, W = clip.fk()
    gp, gq = grip_of(clip.sk)
    j = J['RightHand']
    return P[f, j] + qrot(W[f, j], gp), qmul(W[f, j], gq)


def smoother(x):
    x = np.clip(x, 0, 1)
    return x * x * x * (x * (6 * x - 15) + 10)


def asleep(c, id, gone):
    """where a weapon is along the way into its place; gone: 0 when its point is at the mouth, 1 when it is home. Grip and orientation, (F,3) and (F,4)"""
    s, (P, W) = STOW[id], c.fk()
    p, q = place(c.sk, id)
    j = J[s['on']]
    q = qmul(W[:, j], q)
    return P[:, j] + qrot(W[:, j], p) - qrot(q, Y) * (s['out'] * (1 - gone))[:, None], q


KIND = {'epee': 'sword', 'or': 'sword', 'hache': 'axe', 'dague': 'dagger'}


def gesture(sk, id, F, T, way, body, eyes, elbow, left, fetch=False):
    """a weapon put away, or fetched: what the arms do between the guard and the place where it sleeps (the legs are those of the walk).
    T: free, the point finds the mouth or leaves it; home, it is in, or the hand closes on it; hand, when the hand lets go, or starts to reach for it.
    way: poses between the guard and the mouth [(t, grip, direction, normal)]; body, eyes, elbow: keys of the chest, of what he looks at, of where the right elbow points;
    left: the other hand, keys of its weight and, when it steadies the leather, how far under the grip, its fingers and its palm"""
    guard, c = hero_idle(sk, KIND[id])['clip'], hold(hero_rest(sk)['clip'], 0, F)
    c.h[:, [0, 2]] += hero_rest(sk)['clip'].h[0, [0, 2]]
    L, t, a, b = sk.leg / 0.98, c.t, T['free'], T['home']
    rot(c, 'torso', body)
    grip, turned = asleep(c, id, smoother((t - a) / (b - a)))
    f = int(round(a * FPS))
    mid = [(k, np.array(p, float) * L, frame_q(norm(np.array(d, float)), np.array(n, float))) for k, p, d, n in way]
    ks = [(a, grip[f], turned[f])] + mid + [(t[-1], *held(guard))] if fetch else [(0, *held(guard))] + mid + [(a, grip[f], turned[f])]
    free = (t > a if fetch else t < a)[:, None]
    pos, q = np.where(free, path(t, [k[:2] for k in ks]), grip), qcont(np.where(free, spline_q(t, [(k, r) for k, _, r in ks]), turned))
    # the hand is on the weapon, or free
    w = smooth01((t - T['hand']) / (b - 0.01 - T['hand'])) if fetch else 1 - smooth01((t - T['hand']) / (t[-1] - 0.03 - T['hand']))
    look(c, eyes, 0.75)
    gp, gq = grip_of(sk)
    carry(c, 'Right', pos - qrot(qmul(q, qinv(gq)), gp), q, weight=w, elbow=path(t, elbow))
    weight, *steady = left
    weight = keys(t, weight)
    if steady:
        down, fingers, palm = steady
        grip, turned = asleep(c, id, np.ones(F))
        fingers = np.array(fingers, float)
        spot = grip + (qrot(turned, Y) * down + [0.035, 0, 0] - norm(fingers) * 0.085) * L
        reach(c, 'Left', spot, hand_q(fingers, np.array(palm, float), 'Left'), weight=weight, elbow=np.array([0.55, -0.3, -0.85]))
    else:                                                                        # it leaves the weapon, or comes back to it
        P, W = guard.fk()
        j = J['LeftHand']
        reach(c, 'Left', P[0, j] + np.outer(1 - weight, [0.05, -0.05, 0.02]), W[0, j], weight=weight, elbow=np.array([0.75, -0.6, -0.2]))
    return out(c, marks={'grab': b, 'free': a, 'end': t[-1]} if fetch else {'in': a, 'home': b, 'end': t[-1]})


def stow_hip(sk, id):
    """the point goes down along the left leg, finds the mouth without his looking for long, and slides home"""
    s = 1 if id == 'epee' else 0.62
    return gesture(sk, id, 31, dict(free=0.34, home=0.62, hand=0.68),
                   way=[(0.17, (0.04, 1.27, 0.40), (0.42, -0.62, 0.62), (1, 0.4, 0.2))],
                   body=[(0, (3, -6, 0)), (0.30, (9, 17, 0)), (0.62, (8, 13, 0)), (0.98, (0, 0, 0))],
                   eyes=[(0, (0, 1.36, 3.2)), (0.22, (0.75, 0.75, 1.1)), (0.5, (0.65, 0.8, 1.2)), (0.85, (0, 1.4, 4.0))],
                   elbow=[(0, (-0.55, -0.55, -0.65)), (0.3, (-0.75, 0.1, 0.4)), (0.62, (-0.7, -0.35, 0.3)), (0.98, (-0.75, -0.5, -0.4))],
                   left=([(0, 0.0), (0.22, 1.0), (0.66, 1.0), (0.98, 0.0)], 0.17 * s, (-0.2, -0.45, 0.85), (-1, 0, -0.15)))


def bare_hip(sk, id):
    """thumb on the guard, and out"""
    s = 1 if id == 'epee' else 0.62
    return gesture(sk, id, 18, dict(free=0.33, home=0.14, hand=0.0),
                   way=[(0.44, (0.02, 1.24, 0.42), (0.45, -0.25, 0.85), (1, 0.35, 0.2))],
                   body=[(0, (2, 6, 0)), (0.14, (8, 16, 0)), (0.33, (4, -2, 0)), (0.56, (4, -9, 0))],
                   eyes=[(0, (0.2, 1.3, 3.0)), (0.3, (0, 1.36, 3.2))],
                   elbow=[(0, (-0.75, -0.4, 0.2)), (0.14, (-0.7, -0.3, 0.35)), (0.33, (-0.75, 0.1, 0.4)), (0.56, (-0.55, -0.55, -0.65))],
                   left=([(0, 0.0), (0.11, 1.0), (0.30, 1.0), (0.46, 0.35), (0.56, 0.0)], 0.17 * s, (-0.2, -0.45, 0.85), (-1, 0, -0.15)), fetch=True)


def stow_back(sk, id):
    """over the shoulder: the iron goes up, passes behind the head and falls into place by its own weight"""
    return gesture(sk, id, 34, dict(free=0.48, home=0.74, hand=0.80),
                   way=[(0.17, (-0.20, 1.44, 0.34), (-0.05, 0.96, 0.27), (0, 0.27, -0.96)), (0.32, (-0.30, 1.80, 0.12), (-0.10, 0.30, -0.95), (0, -0.95, -0.30))],
                   body=[(0, (3, -6, 0)), (0.32, (-3, -14, -5)), (0.50, (6, -10, -4)), (0.76, (8, -6, -3)), (1.06, (0, 0, 0))],
                   eyes=[(0, (0, 1.36, 3.2)), (0.4, (0.9, 1.05, 2.4)), (0.75, (0.5, 1.15, 3.0)), (1.0, (0, 1.4, 4.0))],
                   elbow=[(0, (-0.55, -0.55, -0.65)), (0.2, (-0.8, -0.3, 0.3)), (0.36, (-0.65, 0.45, 0.6)), (0.76, (-0.55, 0.65, 0.6)), (1.06, (-0.75, -0.5, -0.4))],
                   left=([(0, 1.0), (0.08, 1.0), (0.42, 0.0)],))


def bare_back(sk, id):
    """the hand behind the neck, a pull, and the weight comes over the shoulder"""
    return gesture(sk, id, 20, dict(free=0.35, home=0.16, hand=0.0),
                   way=[(0.43, (-0.28, 1.76, 0.16), (-0.08, 0.55, -0.83), (0, -0.83, -0.55)), (0.52, (-0.18, 1.48, 0.36), (0.02, 0.95, 0.30), (0, 0.30, -0.95))],
                   body=[(0, (2, 0, 0)), (0.16, (6, -10, -4)), (0.36, (-3, -14, -5)), (0.63, (4, -9, 0))],
                   eyes=[(0, (0, 1.4, 4.0)), (0.3, (0.2, 1.3, 3.2)), (0.6, (0, 1.36, 3.2))],
                   elbow=[(0, (-0.7, 0.2, 0.6)), (0.16, (-0.55, 0.65, 0.6)), (0.40, (-0.65, 0.45, 0.6)), (0.63, (-0.55, -0.55, -0.65))],
                   left=([(0, 0.0), (0.40, 0.0), (0.60, 1.0)],), fetch=True)


# ---------------------------------------------------------------- a spear has no scabbard: at peace it is a staff
BUTT = 0.80                                                                   # metres from the hand to the end of the shaft


def staff(c, foot, hand, loop=True):
    """the spear upright in the right hand. foot: where its end is (F,3); hand: where he holds it, x and z (F,2): the shaft gives the height"""
    d = hand - foot[:, [0, 2]]
    grip = np.stack([hand[:, 0], foot[:, 1] + np.sqrt(BUTT ** 2 - (d ** 2).sum(1)), hand[:, 1]], 1)
    q = frame_q(norm(grip - foot), np.array([1.0, 0, 0.2]))
    gp, gq = grip_of(c.sk)
    return carry(c, 'Right', grip - qrot(qmul(q, qinv(gq)), gp), q, elbow=np.array([-0.6, -0.35, -0.7]), loop=loop)


def pilgrim(c, ph, way, start, share, front, at=0.12, swing=0.17):
    """he walks with it: it comes down at `start`, stays where it is while he goes by, and is carried to the next place. way: metres in one cycle"""
    u = (ph - start) % 1
    k = np.clip((u - share) / (1 - share), 0, 1)
    e = k * k * (3 - 2 * k)
    z = np.where(u < share, front - way * u, front - way * share * (1 - e))
    foot = np.stack([np.full(c.F, -0.37), 0.015 + 0.10 * np.sin(np.pi * k), z], 1)
    return staff(c, foot, np.stack([np.full(c.F, -0.325), at + swing * np.cos(2 * np.pi * (u - 0.03))], 1))


def spear_rest(sk):
    o = hero_rest(sk)
    c = o['clip']
    b = np.sin(2 * np.pi * np.arange(c.F) / (c.F - 1))
    staff(c, np.tile([-0.40, 0.015, 0.16], (c.F, 1)), np.stack([-0.335 + 0.006 * b, 0.13 + 0.008 * np.roll(b, 9)], 1))
    return o


def spear_stroll(sk):
    c, w, ph, L = stride(sk)
    bow(c, ph)
    pend(c, 'Left', ph)
    pilgrim(c, ph, WALK * L * c.F / FPS, 0.0, 0.56, 0.44)
    return out(c, loop=True, speed=WALK * L, windows=w)


def spear_limp(sk):
    """the staff goes with the leg that drags, and carries its share"""
    c, w, ph, L = limp(sk)
    pilgrim(c, ph, LIMP * L * c.F / FPS, 0.46, 0.52, 0.38, at=0.14, swing=0.12)
    return out(c, loop=True, speed=LIMP * L, windows=w)


def of(f, kind):
    return lambda sk: f(sk, kind)


CARRY = dict(stance=lambda sk: out(hold(hero_stance(sk), 0, 2)), idle=hero_idle, walk=hero_walk, limp=hero_limp, rest=hero_rest, stroll=hero_stroll, limp_free=hero_limp_free)
for _k in ('dagger', 'spear', 'axe'):
    CARRY.update({'idle_' + _k: of(hero_idle, _k), 'walk_' + _k: of(hero_walk, _k), 'limp_' + _k: of(hero_limp, _k)})
CARRY.update(rest_spear=spear_rest, stroll_spear=spear_stroll, limp_free_spear=spear_limp)
for _w, _s in STOW.items():
    _in, _out = (stow_hip, bare_hip) if _s['on'] == 'Hips' else (stow_back, bare_back)
    CARRY.update({'stow_' + _w: of(_in, _w), 'bare_' + _w: of(_out, _w)})
