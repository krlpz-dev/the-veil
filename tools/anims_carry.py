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


def of(f, kind):
    return lambda sk: f(sk, kind)


CARRY = dict(stance=lambda sk: out(hold(hero_stance(sk), 0, 2)), idle=hero_idle, walk=hero_walk, limp=hero_limp, rest=hero_rest, stroll=hero_stroll, limp_free=hero_limp_free)
for _k in ('dagger', 'spear', 'axe'):
    CARRY.update({'idle_' + _k: of(hero_idle, _k), 'walk_' + _k: of(hero_walk, _k), 'limp_' + _k: of(hero_limp, _k)})
