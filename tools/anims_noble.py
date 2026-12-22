"""The veiled noble: a straight back, one hand on the sword and the other behind him. He does not move, and then he has moved."""
from anims_src import *

NT = (-0.94, -0.30, -0.10)                                                    # thumb up
CUT = np.array([-0.30, -0.95, 0.05])                                          # palm up, right to left
BACK = np.array([-0.24, 0.96, -0.05])                                         # palm down, left to right
BEHIND = ((-0.19, -0.42, -0.165), (-0.97, 0.20, -0.02), (0.0, 0.10, -1.0))    # the idle hand in the small of the back (from its shoulder, chest forward)
ELBOW_B = np.array([0.80, -0.10, -0.60])
ELBOW_R = (-0.55, -0.65, -0.45)


def noble_guard(sk):
    """in profile, right side first, the point at the height of the other's throat"""
    c = Clip(sk, sk.rq[None], sk.rp[:1])
    move(c, [(0, (0.0, -0.055, 0.0))])
    rot(c, 'Hips', [(0, (0, 46, 0))])
    rot(c, 'torso', [(0, (1, 8, 0))])
    wield(c, [(0, (-0.12, 1.20, 0.55), dirs(2, 13), NT)], elbow=np.array(ELBOW_R))
    hand_behind(c)
    look(c, (0.0, 1.62, 3.0), 0.95)
    for s, x, z, y in (('Left', 0.13, -0.21, 74), ('Right', -0.06, 0.26, 4)):
        steps(c, s, [(0, 0, x, z, y)])
    return c


def behind(yaw):
    """the same place for a chest that faces yaw (degrees)"""
    R = qaxis(Y, np.array(yaw * D2R))
    return tuple(tuple(qrot(R, np.array(v))) for v in BEHIND)


ELBOW_L = qrot(qaxis(Y, np.array(54 * D2R)), ELBOW_B)


def hand_behind(c, w=1.0):
    """w: how much the left hand is there (the rest: where it was)"""
    S = c.fk()[0][:, J['LeftArm']]
    R = qaxis(Y, yaw_of(c, 'Spine'))
    return reach(c, 'Left', S + qrot(R, np.array(BEHIND[0])), qmul(R, hand_q(BEHIND[1], BEHIND[2], 'Left')), w, elbow=qrot(R, ELBOW_B), loop=c.F > 60 and np.ndim(w) == 0)


def noble_wait(sk):
    """the duel: nothing moves but the breath, and that is the threat"""
    p = noble_guard(sk)
    F = 150
    c = hold(p, 0, F)
    st = feet(p)
    a = 2 * np.pi * np.arange(F) / F
    c.h += np.stack([0.004 * np.sin(a), 0.003 * np.sin(2 * a), 0.006 * np.sin(a + 0.6)], 1)
    spine(c, deg(np.stack([-0.8 * np.sin(2 * a), 0.7 * np.sin(a), 0.3 * np.sin(a - 0.5)], 1)))
    turn(c, 'RightArm', deg(np.stack([0.9 * np.sin(2 * a - 0.7), 0.8 * np.sin(a - 0.6), 0 * a], 1)))
    look(c, (0.0, 1.62, 3.0), 0.95)
    for s in st:
        steps(c, s, [(0, 99, *st[s])])
    c.q = qcont(c.q)
    return out(c, loop=True)


def noble_idle(sk):
    """nobody yet: the sword hangs, the head turns slowly from one side to the other, the rest is a statue"""
    F = 180
    c = Clip(sk, np.repeat(sk.rq[None], F, 0), np.repeat(sk.rp[:1], F, 0))
    t = c.t
    a = 2 * np.pi * np.arange(F) / F
    c.h += np.stack([0.006 * np.sin(a), -0.018 + 0.003 * np.sin(2 * a), 0.006 * np.cos(a)], 1)
    rot(c, 'Hips', [(0, (0, 14, 0)), (F / FPS, (0, 14, 0))])
    spine(c, deg(np.stack([-0.9 * np.sin(2 * a), 0.8 * np.sin(a), 0.4 * np.sin(a - 0.6)], 1)))
    S = c.fk()[0][:, J['RightArm']]
    carry(c, 'Right', S + [-0.13, -0.52, 0.07], frame_q(dirs(-14, -50)[None].repeat(F, 0), np.array([-0.90, -0.10, -0.35])), elbow=np.array([-0.55, -0.1, -0.8]), loop=True)
    hand_behind(c)
    y = curve(c, [(0, 0), (1.0, 0), (2.0, 24), (3.1, 24), (4.4, -20), (5.2, -20), (F / FPS, 0)])
    look(c, np.stack([np.sin(y * D2R) * 3, 0 * y + 1.55, np.cos(y * D2R) * 3], 1), 0.95)
    rot(c, 'Head', [(0, (3, 0, 0)), (F / FPS, (3, 0, 0))])
    for s, x, z, y_ in (('Left', 0.11, 0.05, 16), ('Right', -0.12, -0.04, -14)):
        steps(c, s, [(0, 99, x, z, y_)])
    c.q = qcont(c.q)
    return out(c, loop=True)


def carried_level(c, yaw, lean, sway):
    """the hips face yaw (degrees), the back is straight whatever the legs do; the feet keep the path they had"""
    tr = {s: foot_track(c, s) for s in ('Left', 'Right')}
    sk, F = c.sk, c.F
    c.q[:, 0] = qmul(qaxis(Y, np.broadcast_to(np.asarray(yaw, float) * D2R, (F,))), sk.rw[0])
    for n in ('Spine', 'Spine01', 'Spine02', 'neck', 'Head', 'LeftShoulder', 'RightShoulder', 'LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm', 'LeftHand', 'RightHand'):
        c.q[:, J[n]] = sk.rq[J[n]]
    spine(c, deg(np.stack([np.broadcast_to(np.asarray(lean, float), (F,)), 0 * sway, sway], 1)))
    for s, (b, y, p) in tr.items():
        solve_foot(c, s, b, y, p)
    return c


def noble_step(sk, v, F, arm):
    """a walk that a cup of water would not notice. arm: 'low' (going somewhere) or 'guard' (in front of somebody)"""
    c = wrap_sample(src('guardwalk', sk), np.arange(F) / F + 24.0 / 52)
    ph = 2 * np.pi * np.arange(F) / F
    w = {'Left': (0, round(0.59 * F)), 'Right': (F // 2, F // 2 + round(0.59 * F))}
    g = arm == 'guard'
    c.h[:, 1] = sk.leg + (-0.062 if g else -0.040) + 0.010 * np.cos(2 * (ph - 2 * np.pi * 0.30))
    c.h[:, 0] = 0.014 * np.cos(ph - 2 * np.pi * 0.27)
    c.h[:, 2] = c.h[:, 2].mean()
    carried_level(c, (34 if g else 16) + (3 if g else 6) * np.sin(ph - 0.1), 2, -1.2 * np.cos(ph - 2 * np.pi * 0.26))
    gait(c, v, w, fade=4, heel=(-17, 0, 40), wide=0.02 if g else 0.0, ahead=0.05, drag=0.13, fold=72)
    y = np.degrees(yaw_of(c, 'Hips'))
    spine(c, deg(np.stack([0.5 * np.cos(2 * ph - 0.8), (12 if g else 0) - 0.9 * (y - y.mean()) - (0 if g else 2) * np.sin(ph - 0.5), 0 * ph], 1)))
    S = c.fk()[0][:, J['RightArm']]
    s1, b2 = np.sin(ph - 0.4), np.cos(2 * ph - 1.4)
    if g:
        pos = S + np.array([0.02, -0.34, 0.36]) + np.outer(s1, [0, 0, 0.008])
        carry(c, 'Right', pos, frame_q(norm(np.stack([0.03 + 0.01 * s1, 0.215 + 0.012 * b2, 0 * ph + 0.97], 1)), np.array(NT)), elbow=np.array(ELBOW_R), loop=True)
    else:
        pos = S + np.array([-0.13, -0.51, 0.10]) + np.outer(s1, [0, 0.004, 0.050]) + np.outer(b2, [0, 0.005, 0])
        carry(c, 'Right', pos, frame_q(norm(np.stack([0 * ph - 0.20, -0.62 + 0.03 * b2, 0.76 + 0.05 * s1], 1)), np.array([-0.90, -0.10, -0.35])), elbow=np.array([-0.55, -0.1, -0.8]), loop=True)
    hand_behind(c)
    look(c, (0.0, 1.62, 4.0), 0.95)
    return out(c, loop=True, speed=v, windows=w)


def noble_run(sk, v=4.4, F=20):
    """crosses the court without haste showing: the sword flies behind, the head does not move"""
    c = wrap_sample(src('run', sk), np.arange(F) / F + 1.0 / 20)
    ph = 2 * np.pi * np.arange(F) / F
    w = {'Left': (0, 5), 'Right': (F // 2, F // 2 + 5)}
    c.h[:, 1] = c.h[:, 1] - 0.065 - 0.4 * (c.h[:, 1] - c.h[:, 1].mean())
    c.h[:, 0] -= c.h[:, 0].mean()
    carried_level(c, 10 + 8 * np.sin(ph), 9, -2.5 * np.cos(ph - 2 * np.pi * 0.16))
    gait(c, v, w, fade=4, heel=(-6, 0, 50), ahead=0.16, drag=0.42)
    y = np.degrees(yaw_of(c, 'Hips'))
    spine(c, deg(np.stack([2 * np.cos(2 * ph - 1.0), -1.3 * (y - y.mean()) - 4, 0 * ph], 1)))
    S = c.fk()[0][:, J['RightArm']]
    s1, b2 = np.sin(ph - 0.5), np.cos(2 * ph - 1.6)
    carry(c, 'Right', S + np.array([-0.20, -0.46, -0.10]) + np.outer(s1, [0, 0, 0.05]) + np.outer(b2, [0, 0.012, 0]), frame_q(norm(np.stack([0 * ph - 0.42, -0.30 + 0.05 * b2, -0.86 + 0 * ph], 1)), np.array([-0.60, 0.75, 0.05])), elbow=np.array([-0.7, 0.1, -0.7]), loop=True)
    reach(c, 'Left', c.fk()[0][:, J['LeftArm']] + np.array([-0.05, -0.31, 0.27]) + np.outer(-s1, [0, 0, 0.05]) + np.outer(b2, [0, 0.012, 0]), hand_q((-0.75, 0.10, 0.60), (-0.1, -0.5, -0.85), 'Left')[None].repeat(F, 0), elbow=np.array([0.75, -0.6, -0.1]), loop=True)
    look(c, (0.0, 1.62, 4.0), 0.95)
    return out(c, loop=True, speed=v, windows=w)


def advance_feet(w, b, T, d, front=0.34, back=-0.30, turn=-34, late=0.30):
    """right foot first, the left one follows: he arrives as he stood"""
    return dict(Left=[(0, 0.10, 0, 0, 0), (0.30, w + 0.03, 0.01, 0.0, turn), (b + 0.06, b + late, 0.0, d + back + 0.21, turn * 0.4), (T - 0.16, 9, 0, d, 0)],
                Right=[(0, w - 0.13, 0, 0, 0), (w + 0.05, b + late + 0.06, 0.0, d + front - 0.26, 0), (T - 0.10, 9, 0, d, 0)], lift=0.05, roll=26)


def noble_slash1(sk, w=0.60, h=0.14, e=0.50, d=1.20):
    """opens like a door, slowly; closes in one seventh of a second; stays there to be looked at"""
    b = w + h
    T = b + e + 0.30
    body = dict(
        Hips=[(0, (0, 0, 0)), (0.36, (0, -44, 0)), (w - 0.08, (0, -52, 0)), (w + 0.03, (2, -18, 0)), (b, (3, 22, 0)), (b + 0.08, (3, 25, 0)), (b + 0.34, (3, 24, 0)), (T, (0, 0, 0))],
        torso=[(0, (0, 0, 0)), (0.36, (-1, -20, 1)), (w - 0.08, (-2, -26, 2)), (w, (0, -14, 0)), (w + 0.06, (5, 6, -2)), (b, (7, 24, -3)), (b + 0.08, (7, 27, -3)), (b + 0.34, (6, 26, -3)), (T, (0, 0, 0))],
        move=[(0, (0, 0, 0)), (0.40, (0, -0.02, -0.07)), (w - 0.08, (0, -0.03, -0.09)), (w + 0.03, (0, -0.05, 0.05)), (b, (0, -0.13, 0.13)), (b + 0.10, (0, -0.145, 0.12)), (b + 0.34, (0, -0.13, 0.11)), (T, (0, 0, 0))],
        elbow=[(0, ELBOW_R), (0.35, (-0.9, -0.3, -0.2)), (w - 0.06, (-0.85, -0.4, -0.3)), (w, (-0.5, -0.6, -0.6)), (b, (-0.7, -0.6, 0.2)), (b + 0.35, (-0.6, -0.8, 0.2)), (T, ELBOW_R)],
        free_elbow=ELBOW_L, gaze=0.95, look=(0.0, 1.62, 3.0),
        travel=[(0, 0), (w - 0.12, 0.02), (w, 0.42 * d), (w + 0.07, 0.76 * d), (b, 0.95 * d), (b + 0.08, d), (T, d)])
    k = [(0.18, (-0.34, 1.26, 0.40), dirs(-22, 44), (-0.92, -0.25, -0.25)), (0.36, (-0.54, 1.42, 0.02), dirs(-120, 58), (-0.80, -0.55, -0.05)), (w - 0.09, (-0.55, 1.46, -0.16), dirs(-152, 36), (-0.55, -0.82, 0.0)),
         (w, (-0.66, 1.42, 0.12), dirs(-104, 10), CUT), (w + 0.05, (-0.46, 1.37, 0.58), dirs(-46, 5), CUT), (w + 0.092, (-0.06, 1.32, 0.82), dirs(6, 1), CUT), (b, (0.36, 1.24, 0.66), dirs(60, -5), CUT),
         (b + 0.05, (0.50, 1.20, 0.46), dirs(88, -9), CUT), (b + 0.11, (0.53, 1.18, 0.38), dirs(97, -11), CUT), (b + 0.32, (0.53, 1.17, 0.36), dirs(99, -12), CUT), (b + 0.54, (0.24, 1.14, 0.52), dirs(52, -2), (-0.70, -0.70, 0.0))]
    o = strike(noble_guard(sk), k, round(T * FPS) + 1, advance_feet(w, b, T, d), body, dict(wind=w - 0.09, hit0=w, hit1=b, end=b + e), edge=(w, b))
    hand_behind(o['clip'])
    return o


def noble_slash2(sk, w=0.34, h=0.14, e=0.70, d=1.00):
    """the same door, the other way; the wind-up is only the silence between two words"""
    b = w + h
    T = b + e + 0.30
    body = dict(
        Hips=[(0, (3, 24, 0)), (0.16, (1, 28, 0)), (w - 0.07, (1, 29, 0)), (w + 0.03, (3, 6, 0)), (b, (4, -26, 0)), (b + 0.08, (4, -30, 0)), (b + 0.36, (3, -28, 0)), (T, (0, 0, 0))],
        torso=[(0, (6, 26, -3)), (0.16, (2, 33, -3)), (w - 0.07, (0, 35, -3)), (w, (3, 18, 0)), (w + 0.06, (6, -6, 2)), (b, (7, -28, 3)), (b + 0.08, (7, -32, 3)), (b + 0.36, (6, -30, 3)), (T, (0, 0, 0))],
        move=[(0, (0, -0.13, 0.11)), (w - 0.07, (0, -0.05, -0.05)), (w + 0.03, (0, -0.06, 0.05)), (b, (0, -0.13, 0.13)), (b + 0.10, (0, -0.145, 0.12)), (b + 0.36, (0, -0.13, 0.11)), (T, (0, 0, 0))],
        elbow=[(0, (-0.6, -0.7, 0.3)), (w - 0.06, (-0.7, -0.5, 0.5)), (w, (-0.65, -0.65, 0.3)), (b, (-0.35, -0.85, -0.35)), (b + 0.35, (-0.2, -0.6, -0.8)), (T, ELBOW_R)],
        free_elbow=ELBOW_L, gaze=0.95, look=(0.0, 1.62, 3.0),
        travel=[(0, 0), (w - 0.10, 0.02), (w, 0.42 * d), (w + 0.07, 0.76 * d), (b, 0.95 * d), (b + 0.08, d), (T, d)])
    s0 = ((0.50, 1.20, 0.36), dirs(102, -8), BACK)
    k = [(0.14, (0.42, 1.36, 0.24), dirs(140, 16), BACK), (w - 0.07, (0.40, 1.40, 0.20), dirs(152, 18), BACK), (w, (0.44, 1.38, 0.44), dirs(84, 8), BACK), (w + 0.05, (0.12, 1.37, 0.78), dirs(26, 4), BACK),
         (w + 0.092, (-0.30, 1.34, 0.78), dirs(-26, 1), BACK), (b, (-0.62, 1.27, 0.46), dirs(-74, -5), BACK), (b + 0.05, (-0.71, 1.21, 0.22), dirs(-98, -9), BACK), (b + 0.11, (-0.72, 1.18, 0.12), dirs(-107, -11), BACK), (b + 0.36, (-0.72, 1.17, 0.10), dirs(-109, -12), BACK),
         (b + 0.60, (-0.50, 1.14, 0.30), dirs(-56, 0), (-0.80, 0.50, -0.30)), (b + 0.80, (-0.24, 1.17, 0.48), dirs(-12, 10), (-0.93, -0.10, -0.25))]
    o = strike(noble_guard(sk), k, round(T * FPS) + 1, advance_feet(w, b, T, d), body, dict(wind=w - 0.07, hit0=w, hit1=b, end=b + e), edge=(w, b), start=s0)
    hand_behind(o['clip'])
    return o


def noble_lunge(sk, w=0.70, h=0.24, e=0.85, d=3.30):
    """the point never leaves the throat; only the distance disappears"""
    b = w + h
    T = b + e + 0.25
    body = dict(
        Hips=[(0, (0, 0, 0)), (0.40, (0, -6, 0)), (w - 0.08, (0, -8, 0)), (w + 0.05, (6, 4, 0)), (b, (6, 8, 0)), (b + 0.40, (5, 8, 0)), (T, (0, 0, 0))],
        torso=[(0, (0, 0, 0)), (0.40, (-2, -8, 2)), (w - 0.08, (-3, -10, 2)), (w + 0.05, (12, 12, 0)), (b, (13, 18, 0)), (b + 0.10, (15, 18, 0)), (b + 0.40, (12, 16, 0)), (T, (0, 0, 0))],
        move=[(0, (0, 0, 0)), (0.42, (0, -0.10, -0.15)), (w - 0.08, (0, -0.125, -0.17)), (w + 0.04, (0, -0.06, 0.04)), (w + 0.12, (0, -0.04, 0.08)), (b, (0, -0.24, 0.16)), (b + 0.09, (0, -0.31, 0.15)), (b + 0.38, (0, -0.29, 0.14)), (T, (0, 0, 0))],
        elbow=[(0, ELBOW_R), (0.45, (-0.55, 0.0, -0.85)), (w, (-0.55, -0.1, -0.85)), (b, (-0.6, -0.8, 0)), (b + 0.4, (-0.6, -0.75, -0.2)), (T, ELBOW_R)],
        free_elbow=ELBOW_L, gaze=0.95, look=(0.0, 1.62, 3.0),
        travel=[(0, 0), (w - 0.07, 0.02), (w, 0.16 * d), (w + 0.08, 0.50 * d), (w + 0.16, 0.80 * d), (b, 0.965 * d), (b + 0.08, d), (T, d)])
    k = [(0.22, (-0.24, 1.15, 0.30), dirs(2, 12), NT), (0.44, (-0.33, 1.10, 0.01), dirs(3, 9), NT), (w - 0.08, (-0.34, 1.09, -0.05), dirs(3, 8), NT), (w, (-0.31, 1.12, 0.20), dirs(2, 7), NT), (w + 0.03, (-0.23, 1.18, 0.54), dirs(1, 5), NT),
         (w + 0.065, (-0.11, 1.31, 0.84), dirs(0, 2), NT), (w + 0.13, (-0.03, 1.36, 0.95), dirs(0, 0), NT), (b, (-0.03, 1.27, 1.01), dirs(0, -1), NT), (b + 0.12, (-0.04, 1.20, 1.00), dirs(1, -2), NT),
         (b + 0.40, (-0.05, 1.19, 0.97), dirs(1, -2), NT), (b + 0.70, (-0.10, 1.18, 0.70), dirs(2, 8), NT)]
    arm = [(0, *behind(54)), (0.45, (-0.20, -0.42, -0.04), (-0.8, -0.1, -0.5), (-0.5, 0.0, -0.9)), (w + 0.03, (0.10, -0.34, -0.36), (0.1, -0.4, -0.9), (-0.7, -0.5, 0.1)), (b, (0.08, -0.12, -0.50), (0.1, 0.1, -1.0), (-0.6, -0.8, 0.0)), (b + 0.38, (0.08, -0.18, -0.48), (0.1, 0.0, -1.0), (-0.6, -0.8, 0.0)), (b + 0.72, (-0.08, -0.44, -0.16), (-0.7, -0.4, -0.5), (-0.5, -0.1, -0.8))]
    f = dict(Left=[(0, w + 0.03, 0, 0, 0), (b + 0.04, b + 0.36, 0.0, d - 0.44, -6), (b + 0.62, 9, 0, d, 0)], Right=[(0, w - 0.10, 0, 0, 0), (b - 0.02, b + 0.63, 0.02, d + 0.40, 0), (b + 0.92, 9, 0, d, 0)], lift=0.10, roll=36)
    return strike(noble_guard(sk), k, round(T * FPS) + 1, f, body, dict(wind=w - 0.08, hit0=w, hit1=b, end=b + e), edge=None, arm=arm)


def noble_judgment(sk, w=1.05, h=0.14, e=1.15, d=1.00):
    """a salute before the veil, both hands, the sword goes up without hurry to where it can fall from; then the ground opens"""
    b = w + h
    T = b + e + 0.35
    n = (-0.99, -0.06, 0.02)
    body = dict(
        Hips=[(0, (0, 0, 0)), (0.42, (0, -36, 0)), (0.85, (-3, -44, 0)), (w - 0.07, (-3, -44, 0)), (w + 0.02, (2, -38, 0)), (b, (13, -28, 0)), (b + 0.08, (14, -28, 0)), (b + 0.55, (11, -28, 0)), (T, (0, 0, 0))],
        torso=[(0, (0, 0, 0)), (0.42, (0, -6, 0)), (0.85, (-9, -8, 0)), (w - 0.07, (-11, -8, 0)), (w + 0.02, (4, -6, 0)), (b, (24, -2, 0)), (b + 0.08, (28, -2, 0)), (b + 0.18, (26, -2, 0)), (b + 0.58, (22, -2, 0)), (T, (0, 0, 0))],
        move=[(0, (0, 0, 0)), (0.42, (0.02, 0.03, -0.05)), (0.85, (0.02, 0.055, -0.06)), (w - 0.07, (0.02, 0.055, -0.07)), (w + 0.02, (0.01, -0.02, 0.05)), (b, (0, -0.29, 0.14)), (b + 0.08, (0, -0.36, 0.12)), (b + 0.18, (0, -0.345, 0.12)), (b + 0.58, (0, -0.33, 0.10)), (T, (0, 0, 0))],
        neck=[(0, (0, 0, 0)), (w - 0.1, (-2, 0, 0)), (b, (6, 0, 0)), (b + 0.5, (8, 0, 0)), (T, (0, 0, 0))],
        elbow=[(0, ELBOW_R), (0.42, (-0.85, -0.5, -0.1)), (0.85, (-0.95, 0.0, 0.3)), (w, (-0.9, -0.2, 0.3)), (b, (-0.85, -0.5, -0.1)), (b + 0.6, (-0.85, -0.5, -0.2)), (T, ELBOW_R)],
        gaze=0.9, look=[(0, (0, 1.62, 3.0)), (w, (0, 1.6, 3.0)), (b, (0, 0.9, 2.2)), (b + 0.55, (0, 1.0, 2.4)), (T, (0, 1.62, 3.0))],
        travel=[(0, 0), (w - 0.12, 0.02), (w, 0.52 * d), (w + 0.07, 0.80 * d), (b, 0.95 * d), (b + 0.08, d), (T, d)])
    k = [(0.24, (-0.10, 1.30, 0.42), dirs(0, 56), n), (0.42, (-0.08, 1.42, 0.36), dirs(0, 86), n), (0.56, (-0.08, 1.56, 0.33), dirs(0, 89), n), (0.80, (-0.09, 1.96, 0.12), dirs(180, 72), n), (w - 0.07, (-0.09, 2.01, 0.04), dirs(180, 60), n),
         (w, (-0.08, 2.00, 0.34), dirs(2, 78), n), (w + 0.05, (-0.06, 1.74, 0.74), dirs(2, 36), n), (w + 0.092, (-0.05, 1.32, 0.90), dirs(2, -4), n), (b, (-0.04, 0.76, 0.84), dirs(2, -36), n),
         (b + 0.06, (-0.04, 0.70, 0.80), dirs(2, -40), n), (b + 0.12, (-0.04, 0.72, 0.80), dirs(2, -39), n), (b + 0.56, (-0.04, 0.73, 0.78), dirs(2, -39), n), (b + 0.85, (-0.06, 0.94, 0.66), dirs(2, -14), n), (b + 1.15, (-0.10, 1.14, 0.56), dirs(2, 8), NT)]
    arm = [(0, *behind(54)), (0.22, (-0.02, -0.40, 0.10), (-0.3, -0.5, 0.8), (-0.6, -0.4, -0.6)), (0.40, (-0.16, -0.26, 0.28), (-0.5, 0.3, 0.8), (-0.7, -0.5, -0.4)), (b + 0.62, (-0.14, -0.36, 0.30), (-0.4, -0.2, 0.9), (-0.8, -0.4, -0.3)), (b + 0.95, (0.02, -0.46, 0.02), (0.0, -0.9, 0.2), (-0.9, 0.0, -0.4))]
    f = dict(Left=[(0, 0.14, 0, 0, 0), (0.38, w + 0.05, -0.01, 0.10, -58), (b + 0.10, b + 0.62, 0.02, d - 0.30, -50, 0), (b + 0.98, 9, 0, d, 0)], Right=[(0, 0.10, 0, 0, 0), (0.42, w - 0.12, -0.06, -0.24, -10), (w + 0.06, b + 0.72, -0.05, d + 0.16, -4), (b + 1.06, 9, 0, d, 0)], lift=0.05, roll=26)
    f['Left'] = [x[:5] for x in f['Left']]
    two = ([(0, -0.09), (T, -0.09)], [(0, 0), (0.34, 0), (0.50, 1), (b + 0.58, 1), (b + 0.76, 0), (T, 0)])
    o = strike(noble_guard(sk), k, round(T * FPS) + 1, f, body, dict(wind=w - 0.07, hit0=w, hit1=b, end=b + e), edge=(w, b), arm=arm)
    c = o['clip']
    second_hand(c, curve(c, two[0]), curve(c, two[1]), lead='R', elbow=np.array([0.80, -0.45, -0.25]))
    return o


def noble_hurt(sk, T1=0.50, d=-0.22):
    """touched. Half a step back, the head turns away for a moment and comes back; the hand behind his back has not moved"""
    p = noble_guard(sk)
    F = round((T1 + 0.35) * FPS) + 1
    T = (F - 1) / FPS
    c = hold(p, 0, F)
    st = feet(p)
    t = c.t
    tr = curve(c, [(0, 0), (0.05, 0.12 * d), (0.18, 0.7 * d), (0.34, d), (T, d)])
    move(c, [(0, (0, 0, 0)), (0.10, (0.0, -0.01, -0.05)), (0.26, (0, -0.045, -0.02)), (T, (0, 0, 0))])
    rot(c, 'Hips', [(0, (0, 0, 0)), (0.10, (-5, -9, 0)), (0.30, (1, -4, 0)), (T, (0, 0, 0))])
    rot(c, 'torso', [(0, (0, 0, 0)), (0.07, (-9, -13, 4)), (0.18, (-7, -15, 4)), (0.40, (3, -3, 0)), (T, (0, 0, 0))])
    rot(c, 'neck', [(0, (0, 0, 0)), (0.08, (-4, -8, -4)), (0.24, (4, -8, -2)), (0.44, (0, 0, 0)), (T, (0, 0, 0))])
    rot(c, 'Head', [(0, (0, 0, 0)), (0.05, (4, 4, 0)), (0.13, (-9, -20, -9)), (0.28, (6, -14, -6)), (0.48, (0, 0, 0)), (T, (0, 0, 0))])
    a, b = bump(t, 0.0, 0.10, 0.15, 0.58), bump(t, 0.03, 0.15, 0.21, 0.66)
    turn(c, 'RightArm', deg(np.outer(a, [-9, -8, 10])))
    turn(c, 'RightForeArm', deg(np.outer(b, [22, -10, 0])))
    turn(c, 'RightHand', deg(np.outer(b, [16, 0, 0])))
    c.h[:, 2] += tr
    (lx, lz, ly), (rx, rz, ry) = st['Left'], st['Right']
    steps(c, 'Left', [(0, 0.05, lx, lz, ly), (0.21, 9, lx, lz + d, ly)], lift=0.05, roll=14)
    steps(c, 'Right', [(0, 0.24, rx, rz, ry), (0.42, 9, rx, rz + d, ry)], lift=0.035, roll=12)
    return out(extract(c, tr), marks=dict(end=T1))


def on_pommel(c):
    """the left hand laid over the pommel: place of the wrist, fingers, palm"""
    P, W = c.fk()
    g, gq = grip_of(c.sk, 'R')
    q = W[:, J['RightHand']]
    p = P[:, J['RightHand']] + qrot(q, np.asarray(g, float)) - qrot(qmul(q, gq), Y) * 0.12
    return p + np.array([0.085, 0.045, -0.02]), hand_q((-0.85, -0.22, 0.45), (-0.15, -0.95, 0.1), 'Left')


def noble_kneel_pose(sk):
    """on the right knee, both hands on the hilt, the point on the stone, the veil hides the rest"""
    c = Clip(sk, sk.rq[None], sk.rp[:1])
    move(c, [(0, (0.0, -0.53, -0.20))])
    rot(c, 'Hips', [(0, (2, -4, 0))])
    rot(c, 'torso', [(0, (9, 2, 0))])
    n = (-0.97, 0.0, -0.2)
    wield(c, [(0, (-0.06, 0.84, 0.24), dirs(2, -54), n)], elbow=np.array([-0.80, -0.35, -0.2]))
    reach(c, 'Left', *on_pommel(c), elbow=np.array([0.90, -0.25, -0.2]))
    look(c, (0.0, 0.10, 1.05), 0.75)
    rot(c, 'Head', [(0, (10, 0, 0))])
    steps(c, 'Left', [(0, 0, 0.13, 0.20, 8)])
    steps(c, 'Right', [(0, 0, -0.13, -0.60, -4, 66)])
    return unsink(c, -0.004)


def noble_kneel(sk):
    p = noble_kneel_pose(sk)
    F = 120
    c = hold(p, 0, F)
    a = 2 * np.pi * np.arange(F) / F
    spine(c, deg(np.stack([0.5 * np.sin(a), 0 * a, 0 * a], 1)))
    gp, gd, gn = grip_key(p)
    carry(c, 'Right', gp[None].repeat(F, 0), frame_q(gd[None].repeat(F, 0), gn), elbow=np.array([-0.80, -0.35, -0.2]), loop=True)
    reach(c, 'Left', *on_pommel(c), elbow=np.array([0.90, -0.25, -0.2]), loop=True)
    turn(c, 'Head', deg(np.stack([0.6 * np.sin(a - 0.8), 0 * a, 0 * a], 1)))
    c.q = qcont(c.q)
    return out(c, loop=True)


def noble_rise(sk, T1=2.40):
    """the head first, then the whole man, upright, as if somebody had cut the time in between; then the sword, then the profile"""
    k = T1 / 2.4
    F = round((T1 + 0.20) * FPS) + 1
    T = (F - 1) / FPS
    p, g = noble_kneel_pose(sk), noble_guard(sk)
    c = Clip(sk, np.repeat(sk.rq[None], F, 0), np.repeat(sk.rp[:1], F, 0))
    t = c.t
    move(c, [(0, (0.0, -0.53, -0.20)), (0.55 * k, (0.0, -0.53, -0.20)), (0.80 * k, (0.01, -0.47, -0.11)), (1.10 * k, (0.02, -0.26, 0.0)), (1.42 * k, (0.02, -0.06, 0.03)), (1.70 * k, (0.01, -0.03, 0.02)), (2.15 * k, (0.0, -0.055, 0.0)), (T, (0.0, -0.055, 0.0))])
    rot(c, 'Hips', [(0, (2, -4, 0)), (0.55 * k, (2, -4, 0)), (0.85 * k, (8, -4, 0)), (1.40 * k, (0, 4, 0)), (1.60 * k, (0, 14, 0)), (2.10 * k, (0, 46, 0)), (T, (0, 46, 0))])
    rot(c, 'torso', [(0, (9, 2, 0)), (0.45 * k, (4, 2, 0)), (0.85 * k, (10, 2, 0)), (1.40 * k, (0, 0, 0)), (2.10 * k, (1, 8, 0)), (T, (1, 8, 0))])
    n = (-0.97, 0.0, -0.2)
    gp, gd, gn = grip_key(p)
    e = grip_key(g)
    wield(c, [(0, gp, gd, gn), (0.60 * k, gp, gd, gn), (0.90 * k, (-0.06, 0.92, 0.36), dirs(2, -57), n), (1.25 * k, (-0.08, 1.12, 0.40), dirs(1, -40), n), (1.55 * k, (-0.09, 1.24, 0.44), dirs(0, 20), (-0.98, -0.1, -0.1)), (1.78 * k, (-0.09, 1.34, 0.42), dirs(0, 66), (-0.97, -0.2, -0.05)), (1.92 * k, (-0.09, 1.34, 0.43), dirs(0, 66), (-0.97, -0.2, -0.05)), (2.25 * k, *e), (T, *e)],
          elbow=[(0, (-0.80, -0.35, -0.2)), (1.5 * k, (-0.8, -0.5, -0.2)), (T, ELBOW_R)])
    # the left hand leaves the pommel when the sword starts to turn, falls along the thigh and goes behind him
    a, qa = on_pommel(c)
    S = c.fk()[0][:, J['LeftArm']]
    R = qaxis(Y, yaw_of(c, 'Spine'))
    b_, qb = S + qrot(R, np.array(BEHIND[0])), qmul(R, hand_q(BEHIND[1], BEHIND[2], 'Left'))
    m, qm = S + qrot(R, np.array([0.14, -0.51, -0.02])), qmul(R, hand_q((0.05, -1.0, 0.0), (-1.0, 0.0, -0.1), 'Left'))
    u, v = smooth01((t - 1.02 * k) / (0.55 * k)), smooth01((t - 1.55 * k) / (0.60 * k))
    pos = (a * (1 - u[:, None]) + m * u[:, None]) * (1 - v[:, None]) + b_ * v[:, None] + np.outer(np.sin(np.pi * v), [0.05, 0, -0.03])
    reach(c, 'Left', pos, qslerp(qslerp(np.broadcast_to(qa, (F, 4)), qm, u), qb, v), elbow=norm(np.array([0.90, -0.25, -0.2]) * (1 - v[:, None]) + qrot(R, ELBOW_B) * v[:, None]))
    look(c, [(0, (0.0, 0.10, 1.05)), (0.14 * k, (0.0, 0.10, 1.05)), (0.55 * k, (0, 1.45, 2.6)), (1.4 * k, (0, 1.62, 3.0)), (T, (0, 1.62, 3.0))], curve(c, [(0, 0.75), (0.5 * k, 0.95), (T, 0.95)]))
    rot(c, 'Head', [(0, (10, 0, 0)), (0.14 * k, (10, 0, 0)), (0.55 * k, (0, 0, 0)), (T, (0, 0, 0))])
    st = feet(g)
    steps(c, 'Left', [(0, 1.62 * k, 0.13, 0.20, 8), (1.98 * k, 99, *st['Left'])], lift=0.05, roll=20)
    steps(c, 'Right', [(0, 0.78 * k, -0.13, -0.60, -4, 66), (1.34 * k, 1.60 * k, -0.11, 0.18, -8), (1.61 * k, 1.95 * k, -0.11, 0.18, -8), (2.20 * k, 99, *st['Right'])], lift=0.09, roll=34)
    unsink(c, -0.004)
    return out(c, marks=dict(end=T1))


NOBLE = dict(idle=noble_idle, guard=noble_wait, walk=lambda sk: noble_step(sk, 1.4, 34, 'low'), advance=lambda sk: noble_step(sk, 1.15, 36, 'guard'), run=noble_run,
             slash1=noble_slash1, slash2=noble_slash2, lunge=noble_lunge, judgment=noble_judgment, hurt=noble_hurt, kneel=noble_kneel, rise=noble_rise)
