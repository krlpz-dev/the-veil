"""The old dead: a soldier whose body still knows its trade. Joints that seize and give way, a shield arm without a shield."""
from anims_src import *

SHIELD = (-0.80, 0.20, 0.35)                                                   # where the fingers of the empty arm point


def old_guard(sk):
    """left foot forward, the weapon low in front of the hip, the other forearm still carries a shield"""
    L = sk.leg / 0.98
    c = hold(src('slash', sk), 86, 1)
    move(c, [(0, (0.01 * L, 0.035 * L, 0.02 * L))])
    rot(c, 'Hips', [(0, (0, 12, 0))])
    rot(c, 'torso', [(0, (7, 2, 5))])
    rot(c, 'RightShoulder', [(0, (0, 0, 6))])
    wield(c, [(0, (-0.33 * L, 0.97 * L, 0.22 * L), dirs(4, 24), (-0.93, -0.18, -0.30))], elbow=np.array([-0.65, -0.35, -0.70]))
    claw(c, 'Left', [(0, (-0.10 * L, -0.13 * L, 0.28 * L), SHIELD, (0.05, -0.35, -0.95))], elbow=np.array([0.80, -0.55, 0.25]), base=c.fk()[0][:, J['LeftArm']])
    look(c, (0.0, 1.05 * L, 2.6), 0.9)
    rot(c, 'Head', [(0, (4, 0, 9))])
    for s, x, z, y in (('Left', 0.12, 0.27, 8), ('Right', -0.16, -0.16, -38)):
        steps(c, s, [(0, 0, x * L, z * L, y)])
    return c


def old_rest(sk):
    """the same man when nobody comes: the weapon has become too heavy, the shield arm has slipped, the chin is on the chest"""
    L = sk.leg / 0.98
    c = old_guard(sk)
    rot(c, 'torso', [(0, (9, -10, 5))])
    rot(c, 'RightShoulder', [(0, (0, 0, 7))])
    wield(c, [(0, (-0.36 * L, 0.80 * L, 0.05 * L), dirs(-14, -33), (-0.90, -0.05, -0.42))], elbow=np.array([-0.60, 0.0, -0.80]))
    claw(c, 'Left', [(0, (0.03 * L, -0.31 * L, 0.10 * L), (-0.45, -0.65, 0.55), (-0.45, -0.30, -0.85))], elbow=np.array([0.85, -0.40, -0.20]), base=c.fk()[0][:, J['LeftArm']])
    look(c, (0.1, 0.0, 1.2), 0.8)
    rot(c, 'Head', [(0, (2, 0, 10))])
    for s, x, z, y in (('Left', 0.13, 0.16, 12), ('Right', -0.15, -0.09, -26)):
        steps(c, s, [(0, 0, x * L, z * L, y)])
    return c


def stand_still(p, F, sway, breath, seed, creak=4.0, glance=None):
    """a pose that lasts: slow sway, no breath to speak of, joints that settle by jerks. glance: (t0, t1, degrees) of the head"""
    sk, L = p.sk, p.sk.leg / 0.98
    c = hold(p, 0, F)
    st = feet(p)
    a = 2 * np.pi * np.arange(F) / F
    n = noise(F, seed, 0.5, loop=True)
    c.h += np.stack([0.014 * np.sin(a), -0.006 - 0.006 * np.cos(2 * a), 0.012 * np.sin(a + 1.2)], 1) * sway * L
    spine(c, deg(np.stack([-breath * (0.5 - 0.5 * np.cos(2 * a)) + 0.8 * sway * np.sin(a - 0.6), 1.6 * sway * np.sin(a - 0.8), 1.8 * sway * np.sin(a - 0.7)], 1)) + n * 0.25 * sway * D2R)
    y = 0 * a
    if glance:
        y = curve(c, [(0, 0), (glance[0], 0), (glance[0] + 0.55, glance[2] * 0.5), (glance[0] + 1.1, glance[2]), (glance[1], glance[2]), (glance[1] + 0.9, 0), ((F - 1) / FPS, 0)])
    turn(c, 'neck', deg(np.stack([1.0 * sway * np.sin(2 * a - 1.2), 0.4 * y, 1.2 * sway * np.sin(a - 1.2)], 1)))
    turn(c, 'Head', deg(np.stack([1.5 * sway * np.sin(2 * a - 1.6) - 0.10 * np.abs(y), 0.75 * y + 1.5 * np.sin(a - 1.4), 2.0 * sway * np.sin(a - 1.6) + 0.15 * y], 1)))
    turn(c, 'RightArm', deg(np.stack([1.2 * np.sin(2 * a - 1.4), 0 * a, 1.6 * np.sin(a - 1.4)], 1) * sway))
    turn(c, 'RightHand', deg(np.stack([2.0 * np.sin(2 * a - 2.0), 1.5 * np.sin(a - 2.0), 0 * a], 1) * sway))
    turn(c, 'LeftArm', deg(np.stack([1.4 * np.sin(2 * a - 1.1), 1.0 * np.sin(a - 1.1), 0 * a], 1) * sway))
    if creak:
        ratchet(c, ('neck', 'Head'), creak)
    for s in st:
        steps(c, s, [(0, 99, *st[s])])
    c.q = qcont(c.q)
    return out(c, loop=True)


def old_idle(sk):
    return stand_still(old_rest(sk), 150, 1.0, 0.0, 61, 3.5, (1.3, 3.4, -34))


def old_wait(sk):
    return stand_still(old_guard(sk), 100, 0.7, 0.0, 62, 0)


def carried(c, right, left, st_r=None, elbow_r=(-0.62, -0.25, -0.75), elbow_l=(0.80, -0.55, 0.20)):
    """arms of a loop, held by the shoulders: right = (offset of the wrist from the shoulder (F,3), blade, normal), left = (offset, fingers, palm)"""
    P = c.fk()[0]
    F = c.F
    carry(c, 'Right', P[:, J['RightArm']] + right[0], frame_q(norm(np.broadcast_to(right[1], (F, 3))), np.asarray(right[2], float)), elbow=np.array(elbow_r), loop=True)
    P = c.fk()[0]
    reach(c, 'Left', P[:, J['LeftArm']] + left[0], hand_q(np.broadcast_to(np.asarray(left[1], float), (F, 3)), np.broadcast_to(np.asarray(left[2], float), (F, 3)), 'Left'), elbow=np.array(elbow_l), loop=True)
    return c


def old_walk(sk, v=1.25, F=34):
    """stiff knees, the trunk thrown from one leg to the other, the weapon hangs in front of the thigh"""
    L = sk.leg / 0.98
    m = src('monster', sk)
    u = np.arange(F + 1) / F
    c = close_loop(sample(m, keys(u, [(0, 58.5), (0.5, 79.0), (1.0, 99.8)])))
    ph = 2 * np.pi * np.arange(F) / F
    w = {'Left': (0, round(0.58 * F)), 'Right': (F // 2, F // 2 + round(0.58 * F))}
    c.h[:, 1] += L * (-0.028 + 0.014 * np.cos(2 * (ph - 2 * np.pi * 0.30)))
    c.h[:, 0] += 0.026 * L * np.cos(ph - 2 * np.pi * 0.27)
    turn(c, 'Hips', deg(np.stack([2 + 0 * ph, 7 * np.sin(ph - 0.1), -5 * np.cos(ph - 2 * np.pi * 0.25)], 1)))
    gait(c, v, w, fade=5, heel=(-16, 0, 46), ahead=0.075 * L)
    y = np.degrees(yaw_of(c, 'Spine'))
    spine(c, deg(np.stack([11 + 2.5 * np.cos(2 * ph - 0.8), -0.8 * y - 6 * np.sin(ph - 0.7), 4 - 6 * np.cos(ph - 2 * np.pi * 0.28)], 1)))
    look(c, (0.0, 0.7 * L, 2.6), 0.85)
    turn(c, 'Head', deg(np.stack([2 + 3 * np.cos(2 * ph - 1.6), 3 * np.sin(ph - 1.2), 8 - 5 * np.cos(ph - 2 * np.pi * 0.36)], 1)))
    s1, b2 = np.sin(ph - 2 * np.pi * 0.05), np.cos(2 * ph - 1.6)
    right = ((np.array([-0.13, -0.47, 0.07]) + np.outer(s1, [0, 0.01, 0.075]) + np.outer(b2, [0, 0.012, 0])) * L, np.stack([np.full(F, -0.16), -0.52 + 0.07 * b2, 0.84 + 0.05 * s1], 1), (-0.90, -0.05, -0.30))
    left = ((np.array([-0.06, -0.36, 0.26]) + np.outer(-s1, [0.02, 0.0, 0.035]) + np.outer(b2, [0, 0.014, 0])) * L, (-0.55, -0.45, 0.60), (-0.10, -0.40, -0.90))
    carried(c, right, left)
    return out(c, loop=True, speed=v, windows=w)


def old_advance(sk, v=1.12, F=40):
    """in guard: small steps, the back never opens, the weapon does not move"""
    L = sk.leg / 0.98
    v = v * L
    c = wrap_sample(src('guardwalk', sk), np.arange(F) / F + 24.0 / 52)
    ph = 2 * np.pi * np.arange(F) / F
    w = {'Left': (0, round(0.57 * F)), 'Right': (F // 2, F // 2 + round(0.57 * F))}
    c.h[:, 1] += L * (-0.030 + 0.012 * np.cos(2 * (ph - 2 * np.pi * 0.28)))
    c.h[:, 0] += 0.018 * L * np.cos(ph - 2 * np.pi * 0.27)
    turn(c, 'Hips', deg(np.stack([2 + 0 * ph, 14 + 5 * np.sin(ph - 0.1), -3 * np.cos(ph - 2 * np.pi * 0.25)], 1)))
    gait(c, v, w, fade=4, heel=(-12, 0, 32), ahead=0.03 * L, drag=0.15 * L, fold=72)
    y = np.degrees(yaw_of(c, 'Spine'))
    spine(c, deg(np.stack([7 + 1.5 * np.cos(2 * ph - 0.8), 6 - 0.85 * y - 3 * np.sin(ph - 0.7), 4 - 3 * np.cos(ph - 2 * np.pi * 0.28)], 1)))
    look(c, (0.0, 1.10 * L, 2.6), 0.95)
    turn(c, 'Head', deg(np.stack([3 + 1.5 * np.cos(2 * ph - 1.6), 0 * ph, 8 - 2 * np.cos(ph - 2 * np.pi * 0.36)], 1)))
    s1, b2 = np.sin(ph - 2 * np.pi * 0.05), np.cos(2 * ph - 1.6)
    right = ((np.array([-0.14, -0.40, 0.18]) + np.outer(s1, [0, 0.004, 0.018]) + np.outer(b2, [0, 0.010, 0])) * L, np.stack([0.08 + 0.02 * s1, 0.40 + 0.03 * b2, np.full(F, 0.92)], 1), (-0.93, -0.18, -0.30))
    left = ((np.array([-0.10, -0.24, 0.32]) + np.outer(b2, [0, 0.010, 0])) * L, SHIELD, (0.05, -0.35, -0.95))
    carried(c, right, left)
    return out(c, loop=True, speed=v, windows=w)


def old_run(sk, v=2.6, F=22):
    """a jog that wants to be a charge: iron and bones thrown forward, the weapon held up beside the head"""
    L = sk.leg / 0.98
    a = wrap_sample(src('guardwalk', sk), np.arange(F) / F + 24.0 / 52)
    b = wrap_sample(src('run', sk), np.arange(F) / F + 1.0 / 20)
    b.h[:, 0] -= b.h[:, 0].mean() - a.h[:, 0].mean()
    c = blend(a, b, 0.62)
    ph = 2 * np.pi * np.arange(F) / F
    w = {'Left': (0, round(0.36 * F)), 'Right': (F // 2, F // 2 + round(0.36 * F))}
    c.h[:, 1] -= 0.055 * L
    bounce(c, 0.18, 0.030 * L, 0.018 * L)
    turn(c, 'Hips', deg(np.stack([3 + 0 * ph, 6 * np.sin(ph - 0.1), -4 * np.cos(ph - 2 * np.pi * 0.2)], 1)))
    gait(c, v, w, fade=4, heel=(-8, 0, 52), ahead=0.15 * L)
    y = np.degrees(yaw_of(c, 'Spine'))
    spine(c, deg(np.stack([14 + 3 * np.cos(2 * ph - 0.8), -0.7 * y - 5 * np.sin(ph - 0.7), 4 - 4 * np.cos(ph - 2 * np.pi * 0.24)], 1)))
    look(c, (0.0, 1.10 * L, 2.6), 0.95)
    turn(c, 'Head', deg(np.stack([3 * np.cos(2 * ph - 1.6), 0 * ph, 8 - 4 * np.cos(ph - 2 * np.pi * 0.36)], 1)))
    s1, b2 = np.sin(ph - 2 * np.pi * 0.05), np.cos(2 * ph - 1.3)
    right = ((np.array([-0.24, -0.16, 0.20]) + np.outer(s1, [0, 0.01, 0.03]) + np.outer(b2, [0, 0.022, 0])) * L, np.stack([-0.30 + 0 * ph, 0.92 + 0.02 * b2, -0.10 + 0.10 * b2], 1), (-0.90, -0.30, -0.20))
    left = ((np.array([-0.12, -0.24, 0.31]) + np.outer(-s1, [0, 0, 0.03]) + np.outer(b2, [0, 0.018, 0])) * L, SHIELD, (0.05, -0.35, -0.95))
    carried(c, right, left, elbow_r=(-0.80, -0.55, -0.20))
    return out(c, loop=True, speed=v, windows=w)


NT = (-0.94, -0.30, -0.10)                                                    # thumb up
UP = np.array([-0.30, -0.95, 0.05])                                           # palm up, right to left
DOWN = np.array([-0.24, 0.96, -0.05])                                         # palm down, left to right


def old_slash(sk, w=0.68, h=0.14, e=0.80, d=0.90):
    """drags the blade up behind the shoulder by jerks, waits, and lets the weight go; it carries the whole man round"""
    L = sk.leg / 0.98
    b = w + h
    T = b + e + 0.28
    m = lambda x, y, z: (x * L, y * L, z * L)
    body = dict(
        Hips=[(0, (0, 0, 0)), (0.42, (-3, -16, 0)), (w - 0.08, (-4, -18, 0)), (w + 0.03, (4, 8, 0)), (b, (8, 26, 0)), (b + 0.18, (8, 32, 2)), (b + 0.45, (6, 26, 0)), (T, (0, 0, 0))],
        torso=[(0, (0, 0, 0)), (0.24, (-3, -16, 2)), (0.46, (-9, -32, 6)), (w - 0.08, (-11, -35, 7)), (w, (0, -14, 2)), (w + 0.06, (8, 10, -2)), (b, (13, 26, -6)), (b + 0.16, (17, 36, -9)), (b + 0.42, (16, 28, -6)), (T, (0, 0, 0))],
        move=[(0, (0, 0, 0)), (0.46, m(-0.03, 0.01, -0.09)), (w - 0.08, m(-0.03, 0.01, -0.10)), (w + 0.02, m(0.01, -0.03, 0.07)), (b, m(0.03, -0.08, 0.12)), (b + 0.18, m(0.05, -0.09, 0.11)), (b + 0.5, m(0.03, -0.05, 0.05)), (T, (0, 0, 0))],
        neck=[(0, (0, 0, 0)), (0.46, (0, 14, 0)), (w, (0, 6, 0)), (b, (6, -10, 0)), (b + 0.2, (12, -8, 4)), (T, (0, 0, 0))],
        elbow=[(0, (-0.65, -0.35, -0.70)), (0.3, (-0.9, -0.2, -0.3)), (w - 0.06, (-0.75, -0.4, -0.5)), (w, (-0.5, -0.6, -0.6)), (b, (-0.7, -0.6, 0.2)), (b + 0.2, (-0.6, -0.8, 0.2)), (T, (-0.65, -0.35, -0.70))],
        free_elbow=np.array([0.80, -0.55, 0.20]), gaze=0.8,
        travel=[(0, 0), (w - 0.12, 0.03), (w, 0.62 * d), (b, 0.90 * d), (b + 0.14, d), (T, d)])
    k = [(0.18, m(-0.53, 1.09, 0.12), dirs(-50, 40), (-0.80, -0.30, 0.50)), (0.42, m(-0.55, 1.40, -0.26), dirs(-146, 44), (-0.70, -0.65, -0.05)), (w - 0.10, m(-0.55, 1.45, -0.33), dirs(-156, 36), (-0.55, -0.80, 0.0)),
         (w, m(-0.62, 1.32, 0.10), dirs(-106, 9), UP), (w + 0.05, m(-0.46, 1.28, 0.54), dirs(-46, 4), UP), (w + 0.092, m(-0.08, 1.24, 0.80), dirs(6, 0), UP), (b, m(0.32, 1.18, 0.66), dirs(64, -4), UP),
         (b + 0.08, m(0.50, 1.08, 0.32), dirs(116, -10), UP), (b + 0.20, m(0.50, 0.98, 0.18), dirs(134, -20), (-0.35, -0.90, 0.1)), (b + 0.40, m(0.42, 0.92, 0.26), dirs(118, -26), (-0.45, -0.85, 0.1)),
         (b + 0.62, m(0.08, 0.92, 0.42), dirs(50, -12), (-0.75, -0.62, 0.1)), (b + 0.86, m(-0.22, 0.95, 0.34), dirs(12, 14), (-0.92, -0.25, -0.2))]
    arm = [(0.40, m(-0.06, -0.08, 0.32), SHIELD, (0.05, -0.35, -0.95)), (w, m(0.10, -0.22, 0.30), (-0.3, -0.1, 0.9), (-0.5, -0.4, -0.7)), (b, m(0.28, -0.22, -0.14), (0.7, -0.5, -0.1), (-0.4, -0.7, 0.3)), (b + 0.2, m(0.30, -0.26, -0.12), (0.6, -0.7, 0.0), (-0.6, -0.6, 0.2)),
           (b + 0.55, m(0.16, -0.33, 0.10), (0.1, -0.7, 0.6), (-0.8, -0.2, -0.3))]
    f = dict(Left=[(0, w - 0.22, 0, 0, 0), (w - 0.02, b + 0.42, 0.03, d + 0.16, 4), (b + 0.66, 9, 0, d, 0)], Right=[(0, b + 0.02, 0, 0, 0), (b + 0.34, 9, 0, d, 0)], lift=0.08)
    o = strike(old_guard(sk), k, round(T * FPS) + 1, f, body, dict(wind=w - 0.09, hit0=w, hit1=b, end=b + e), edge=(w, b), arm=arm, tremble=(0.30, w - 0.04, 0.9))
    ratchet(o['clip'], ('Spine02', 'Spine01', 'Spine', 'RightArm', 'RightForeArm'), 7.0, (0.0, w - 0.14))
    return o


def old_slash2(sk, w=0.56, h=0.14, e=0.78, d=0.75):
    """the weapon is already on the other side: it comes back the way it went"""
    L = sk.leg / 0.98
    b = w + h
    T = b + e + 0.28
    m = lambda x, y, z: (x * L, y * L, z * L)
    body = dict(
        Hips=[(0, (6, 26, 0)), (0.30, (2, 30, 0)), (w - 0.08, (2, 31, 0)), (w + 0.03, (6, 8, 0)), (b, (8, -12, 0)), (b + 0.18, (8, -20, -2)), (b + 0.45, (6, -14, 0)), (T, (0, 0, 0))],
        torso=[(0, (14, 28, -6)), (0.30, (6, 36, -4)), (w - 0.08, (4, 38, -4)), (w, (8, 18, 0)), (w + 0.06, (12, -6, 3)), (b, (14, -26, 7)), (b + 0.16, (16, -38, 9)), (b + 0.42, (13, -30, 6)), (T, (0, 0, 0))],
        move=[(0, m(0.03, -0.05, 0.03)), (0.34, m(0.03, -0.01, -0.06)), (w - 0.08, m(0.03, -0.01, -0.07)), (w + 0.02, m(0.0, -0.05, 0.08)), (b, m(-0.03, -0.09, 0.12)), (b + 0.18, m(-0.05, -0.09, 0.10)), (b + 0.5, m(-0.02, -0.05, 0.04)), (T, (0, 0, 0))],
        neck=[(0, (4, -8, 0)), (0.34, (0, -14, 0)), (w, (0, -4, 0)), (b, (4, 10, 0)), (b + 0.2, (10, 10, -4)), (T, (0, 0, 0))],
        elbow=[(0, (-0.6, -0.7, 0.3)), (w - 0.06, (-0.7, -0.5, 0.5)), (w, (-0.65, -0.65, 0.3)), (b, (-0.35, -0.85, -0.35)), (b + 0.2, (-0.2, -0.6, -0.8)), (T, (-0.65, -0.35, -0.70))],
        free_elbow=np.array([0.80, -0.45, -0.20]), gaze=0.8,
        travel=[(0, 0), (w - 0.12, 0.03), (w, 0.62 * d), (b, 0.90 * d), (b + 0.14, d), (T, d)])
    s0 = (m(0.36, 1.04, 0.32), dirs(120, -8), DOWN)
    k = [(0.24, m(0.42, 1.24, 0.14), dirs(156, 14), DOWN), (w - 0.10, m(0.42, 1.27, 0.10), dirs(166, 13), DOWN), (w, m(0.42, 1.25, 0.40), dirs(80, 6), DOWN), (w + 0.05, m(0.08, 1.25, 0.72), dirs(22, 3), DOWN),
         (w + 0.092, m(-0.34, 1.23, 0.70), dirs(-30, 0), DOWN), (b, m(-0.62, 1.16, 0.36), dirs(-80, -6), DOWN), (b + 0.08, m(-0.68, 1.06, 0.02), dirs(-122, -12), DOWN), (b + 0.20, m(-0.62, 0.94, -0.12), dirs(-140, -22), DOWN),
         (b + 0.40, m(-0.56, 0.88, -0.10), dirs(-126, -28), (-0.5, 0.8, -0.2)), (b + 0.64, m(-0.46, 0.90, 0.06), dirs(-62, -10), (-0.86, 0.35, -0.35)), (b + 0.86, m(-0.36, 0.94, 0.18), dirs(-10, 14), (-0.93, -0.05, -0.30))]
    arm = [(0, m(0.28, -0.26, -0.06), (0.6, -0.7, 0.2), (-0.6, -0.6, 0.0)), (0.30, m(0.18, -0.26, 0.17), (0.2, -0.5, 0.8), (-0.7, -0.4, -0.4)), (w, m(0.10, -0.25, 0.27), (0.0, -0.3, 0.9), (-0.6, -0.5, -0.5)), (b, m(0.33, -0.18, 0.04), (0.7, -0.4, 0.4), (-0.4, -0.8, 0.0)),
           (b + 0.2, m(0.32, -0.22, 0.10), (0.6, -0.5, 0.5), (-0.4, -0.8, 0.0)), (b + 0.55, m(0.08, -0.24, 0.27), (-0.5, -0.1, 0.7), (-0.2, -0.4, -0.9))]
    f = dict(Left=[(0, w - 0.20, 0, 0, 0), (w - 0.02, b + 0.42, 0.0, d + 0.16, 4), (b + 0.66, 9, 0, d, 0)], Right=[(0, b + 0.02, 0, 0, 0), (b + 0.34, 9, 0, d, 0)], lift=0.07)
    o = strike(old_guard(sk), k, round(T * FPS) + 1, f, body, dict(wind=w - 0.09, hit0=w, hit1=b, end=b + e), edge=(w, b), start=s0, arm=arm, tremble=(0.24, w - 0.04, 0.8))
    ratchet(o['clip'], ('Spine02', 'Spine01', 'Spine', 'RightArm', 'RightForeArm'), 7.0, (0.0, w - 0.14))
    return o


def old_chop(sk, w=0.85, h=0.13, e=0.95, d=0.70):
    """up in three times, the last one hardly gets there; then it falls and the soldier hangs on it"""
    L = sk.leg / 0.98
    b = w + h
    T = b + e + 0.25
    n = (-0.97, -0.16, 0.05)
    m = lambda x, y, z: (x * L, y * L, z * L)
    body = dict(
        Hips=[(0, (0, 0, 0)), (0.30, (-2, -6, 0)), (w - 0.12, (-7, -10, 0)), (w + 0.02, (2, 10, 0)), (b, (11, 24, 0)), (b + 0.32, (12, 24, 0)), (b + 0.62, (6, 12, 0)), (T, (0, 0, 0))],
        torso=[(0, (0, 0, 0)), (0.20, (-4, -8, 2)), (0.42, (-9, -14, 5)), (0.62, (-17, -17, 8)), (w - 0.10, (-20, -18, 9)), (w + 0.02, (0, 0, 2)), (b, (25, 14, -5)), (b + 0.10, (31, 16, -6)), (b + 0.36, (29, 15, -6)), (b + 0.62, (16, 6, -2)), (T, (0, 0, 0))],
        move=[(0, (0, 0, 0)), (0.62, m(-0.02, 0.03, -0.08)), (w - 0.10, m(-0.02, 0.045, -0.10)), (w, m(0, -0.01, 0.05)), (b, m(0.02, -0.13, 0.13)), (b + 0.10, m(0.02, -0.17, 0.12)), (b + 0.16, m(0.02, -0.145, 0.12)), (b + 0.40, m(0.02, -0.16, 0.10)), (b + 0.66, m(0.0, -0.05, 0.03)), (T, (0, 0, 0))],
        neck=[(0, (0, 0, 0)), (w - 0.1, (-4, 8, 0)), (b, (8, -4, 0)), (b + 0.14, (18, -4, 4)), (b + 0.5, (8, 0, 2)), (T, (0, 0, 0))],
        elbow=[(0, (-0.65, -0.35, -0.70)), (0.40, (-0.95, 0.0, 0.1)), (w - 0.1, (-0.95, 0.0, 0.3)), (w, (-0.9, -0.2, 0.3)), (b, (-0.8, -0.6, 0)), (b + 0.5, (-0.7, -0.5, -0.4)), (T, (-0.65, -0.35, -0.70))],
        free_elbow=np.array([0.85, -0.45, 0.0]),
        look=[(0, (0, 1.2 * L, 2.4)), (w, (0, 1.3 * L, 2.0)), (b, (0, 0.8 * L, 1.6)), (b + 0.4, (0, 0.7 * L, 1.6)), (T, (0, 1.2 * L, 2.4))],
        travel=[(0, 0), (w - 0.16, 0.02), (w - 0.01, 0.66 * d), (b, 0.92 * d), (b + 0.10, d), (T, d)])
    k = [(0.20, m(-0.50, 1.08, 0.25), dirs(-20, 60), n), (0.32, m(-0.53, 1.18, 0.17), dirs(-50, 72), n), (0.50, m(-0.50, 1.54, 0.02), dirs(-168, 68), n), (0.60, m(-0.48, 1.60, -0.02), dirs(-172, 62), n), (w - 0.13, m(-0.29, 1.74, -0.06), dirs(180, 44), n),
         (w - 0.09, m(-0.28, 1.75, -0.08), dirs(180, 40), n), (w, m(-0.22, 1.77, 0.32), dirs(4, 80), n), (w + 0.05, m(-0.15, 1.55, 0.74), dirs(3, 38), n), (w + 0.092, m(-0.09, 1.21, 0.90), dirs(3, 2), n), (b, m(-0.04, 0.90, 0.86), dirs(4, -26), n),
         (b + 0.07, m(-0.01, 0.74, 0.76), dirs(6, -40), n), (b + 0.13, m(-0.01, 0.79, 0.78), dirs(6, -34), n), (b + 0.34, m(-0.02, 0.75, 0.74), dirs(6, -38), n), (b + 0.52, m(-0.14, 0.80, 0.62), dirs(-2, -26), n), (b + 0.74, m(-0.30, 0.92, 0.34), dirs(-4, 6), NT)]
    arm = [(0.45, m(-0.05, -0.02, 0.33), (-0.7, 0.35, 0.45), (0.05, -0.35, -0.95)), (w - 0.1, m(-0.02, 0.02, 0.35), (-0.6, 0.4, 0.5), (0.0, -0.35, -0.95)), (b, m(0.29, -0.22, -0.08), (0.7, -0.6, 0.0), (-0.5, -0.7, 0.2)), (b + 0.35, m(0.26, -0.30, 0.02), (0.4, -0.8, 0.2), (-0.7, -0.4, 0.0)),
           (b + 0.68, m(0.12, -0.30, 0.20), (-0.1, -0.5, 0.8), (-0.6, -0.3, -0.6))]
    f = dict(Left=[(0, w - 0.24, 0, 0, 0), (w - 0.01, b + 0.50, 0.02, d + 0.14, 4), (b + 0.72, 9, 0, d, 0)], Right=[(0, b + 0.12, 0, 0, 0), (b + 0.44, 9, 0, d, 0)], lift=0.10)
    o = strike(old_guard(sk), k, round(T * FPS) + 1, f, body, dict(wind=w - 0.09, hit0=w, hit1=b, end=b + e), edge=(w, b), arm=arm, tremble=(0.40, w - 0.04, 1.3))
    ratchet(o['clip'], ('Spine02', 'Spine01', 'Spine', 'RightArm', 'RightForeArm'), 8.0, (0.0, w - 0.16))
    return o


def old_thrust(sk, w=0.60, h=0.12, e=0.75, d=1.30):
    """the oldest gesture: the shield first, the point along the ribs, one long step behind it"""
    L = sk.leg / 0.98
    b = w + h
    T = b + e + 0.28
    m = lambda x, y, z: (x * L, y * L, z * L)
    body = dict(
        Hips=[(0, (0, 0, 0)), (0.36, (0, -16, 0)), (w - 0.08, (0, -18, 0)), (w, (3, 14, 0)), (b, (8, 40, 0)), (b + 0.24, (8, 38, 0)), (T, (0, 0, 0))],
        torso=[(0, (0, 0, 0)), (0.20, (2, -14, 2)), (0.40, (3, -28, 4)), (w - 0.08, (3, -30, 4)), (w, (4, -10, 0)), (b, (15, 30, -3)), (b + 0.24, (15, 28, -2)), (T, (0, 0, 0))],
        move=[(0, (0, 0, 0)), (0.40, m(-0.02, -0.02, -0.11)), (w - 0.08, m(-0.02, -0.025, -0.12)), (w, m(0, -0.06, 0.03)), (b, m(0.02, -0.17, 0.16)), (b + 0.10, m(0.02, -0.18, 0.13)), (b + 0.34, m(0.01, -0.13, 0.08)), (T, (0, 0, 0))],
        elbow=[(0, (-0.65, -0.35, -0.70)), (0.4, (-0.7, 0.0, -0.7)), (b, (-0.6, -0.8, 0)), (b + 0.4, (-0.6, -0.7, -0.3)), (T, (-0.65, -0.35, -0.70))],
        free_elbow=np.array([0.80, -0.50, 0.0]),
        travel=[(0, 0), (w - 0.18, 0.03), (w, 0.52 * d), (w + 0.08, 0.84 * d), (b, 0.94 * d), (b + 0.10, d), (T, d)])
    k = [(0.18, m(-0.38, 1.00, 0.00), dirs(-6, 4), NT), (0.38, m(-0.36, 1.04, -0.32), dirs(-6, 1), NT), (w - 0.08, m(-0.35, 1.05, -0.35), dirs(-6, 2), NT), (w, m(-0.36, 0.96, 0.0), dirs(-5, 6), NT), (w + 0.04, m(-0.34, 0.95, 0.38), dirs(-3, 7), NT),
         (w + 0.075, m(-0.21, 1.04, 0.74), dirs(0, 6), NT), (b, m(-0.05, 1.15, 0.97), dirs(1, 4), NT), (b + 0.12, m(-0.06, 1.12, 0.94), dirs(2, 0), NT), (b + 0.34, m(-0.18, 1.00, 0.68), dirs(-2, -4), NT), (b + 0.60, m(-0.33, 0.93, 0.32), dirs(-2, 10), NT)]
    arm = [(0.36, m(-0.04, -0.03, 0.36), (-0.6, 0.35, 0.60), (0.0, -0.35, -0.95)), (w, m(0.07, -0.13, 0.33), (-0.3, 0.1, 0.9), (-0.4, -0.4, -0.8)), (b, m(0.27, -0.18, -0.20), (0.7, -0.5, -0.4), (-0.5, -0.6, 0.4)), (b + 0.22, m(0.29, -0.26, -0.14), (0.6, -0.7, -0.1), (-0.6, -0.5, 0.3)),
           (b + 0.55, m(0.18, -0.33, 0.08), (0.1, -0.7, 0.6), (-0.8, -0.2, -0.3))]
    f = dict(Left=[(0, b + 0.30, 0, 0, 0), (b + 0.54, 9, 0, d, 0)], Right=[(0, w - 0.20, 0, 0, 0), (w + 0.02, b + 0.55, 0.08, d + 0.56, 26), (b + 0.82, 9, 0, d, 0)], lift=0.08)
    o = strike(old_guard(sk), k, round(T * FPS) + 1, f, body, dict(wind=w - 0.09, hit0=w, hit1=b, end=b + e), edge=(w, b), arm=arm, tremble=(0.28, w - 0.04, 0.8))
    ratchet(o['clip'], ('Spine02', 'Spine01', 'Spine', 'RightArm', 'RightForeArm'), 7.0, (0.0, w - 0.14))
    return o


def old_hurt(sk, T1=0.55, d=-0.26):
    """moves in one piece, like furniture that is pushed; then puts itself back joint by joint"""
    L = m = sk.leg / 0.98
    F = 28
    T = (F - 1) / FPS
    p = old_guard(sk)
    c = hold(p, 0, F)
    st = feet(p)
    t = c.t
    tr = curve(c, [(0, 0), (0.05, -0.04), (0.18, -0.19), (0.32, d), (T, d)])
    move(c, [(0, (0, 0, 0)), (0.06, (0.01 * m, 0.0, -0.05 * m)), (0.20, (0.03 * m, -0.05 * m, -0.05 * m)), (0.36, (0.02 * m, -0.10 * m, 0.0)), (T, (0, 0, 0))])
    rot(c, 'Hips', [(0, (0, 0, 0)), (0.07, (-9, -6, 0)), (0.22, (-8, -12, 4)), (0.42, (4, -6, 2)), (T, (0, 0, 0))])
    rot(c, 'torso', [(0, (0, 0, 0)), (0.06, (-14, -16, 5)), (0.16, (-20, -24, 9)), (0.40, (8, -12, 5)), (0.60, (4, -4, 2)), (T, (0, 0, 0))])
    rot(c, 'neck', [(0, (0, 0, 0)), (0.05, (10, 4, 0)), (0.15, (-12, -6, -6)), (0.38, (8, 0, 0)), (T, (0, 0, 0))])
    rot(c, 'Head', [(0, (0, 0, 0)), (0.05, (10, 6, 0)), (0.16, (-22, -10, -10)), (0.40, (12, 2, -4)), (T, (0, 0, 0))])
    a, b = bump(t, 0.0, 0.11, 0.14, 0.62), bump(t, 0.03, 0.17, 0.22, 0.70)
    turn(c, 'RightArm', deg(np.outer(a, [-20, -10, 26])))
    turn(c, 'RightForeArm', deg(np.outer(b, [-24, 0, 10])))
    turn(c, 'LeftArm', deg(np.outer(a, [-22, 10, -30])))
    turn(c, 'LeftForeArm', deg(np.outer(b, [-18, 0, -12])))
    c.h[:, 2] += tr
    (lx, lz, ly), (rx, rz, ry) = st['Left'], st['Right']
    steps(c, 'Right', [(0, 0.03, rx, rz, ry), (0.18, 0.50, rx - 0.03 * m, rz + d - 0.08 * m, ry - 6), (0.72, 9, rx, rz + d, ry)], lift=0.04, roll=14)
    steps(c, 'Left', [(0, 0.24, lx, lz, ly), (0.44, 9, lx, lz + d, ly)], lift=0.03, roll=12)
    ratchet(c, ('Spine02', 'Spine01', 'Spine', 'Head', 'RightArm', 'LeftArm'), 5.0, (0.38, T))
    return out(extract(c, tr), marks=dict(end=T1))


def old_kneel_pose(sk):
    """one knee down among the graves, the weapon across the thigh, the forehead nearly on the fist"""
    L = sk.leg / 0.98
    c = hold(src('kneel', sk), 34, 1)
    move(c, [(0, (0, 0, 0))])
    rot(c, 'torso', [(0, (6, -4, 4))])
    wield(c, [(0, (-0.26 * L, 0.58 * L, 0.34 * L), dirs(18, -14), (-0.90, -0.30, 0.1))], elbow=np.array([-0.85, -0.10, -0.5]))
    rot(c, 'Head', [(0, (8, 0, 8))])
    return c


def old_kneel(sk):
    p = old_kneel_pose(sk)
    F = 100
    c = hold(p, 0, F)
    a = 2 * np.pi * np.arange(F) / F
    spine(c, deg(np.stack([0.8 * np.sin(a), 0.5 * np.sin(a - 0.8), 0.5 * np.sin(a - 0.5)], 1)))
    turn(c, 'Head', deg(np.stack([1.0 * np.sin(a - 0.9), 0.8 * np.sin(a - 1.2), 0 * a], 1)))
    return out(c, loop=True)


def old_rise(sk, T1=1.35):
    """from the knee: the head first, by jerks, then the front leg takes everything"""
    k = T1 / 1.35
    L = sk.leg / 0.98
    p, g = old_kneel_pose(sk), old_guard(sk)
    F = round(1.62 * k * FPS) + 1
    T = (F - 1) / FPS
    s = track(src('kneel', sk), [(0, 34), (0.38 * k, 60), (0.58 * k, 88), (0.92 * k, 108), (T, 112)])
    s.h[:, [0, 2]] -= s.h[0, [0, 2]]
    c = blend(s, hold(g, 0, F), smooth01((s.t - 0.62 * k) / (0.70 * k)))
    t = c.t
    st = {n: foot_state(s, 0, n) for n in ('Left', 'Right')}
    sg = feet(g)
    b0 = c.h[-1, [0, 2]].copy()
    rot(c, 'torso', [(0, (6, -4, 4)), (0.30 * k, (2, -2, 4)), (0.62 * k, (22, -4, 2)), (0.90 * k, (14, 0, 0)), (1.25 * k, (0, 0, 0)), (T, (0, 0, 0))])
    gp, gd, gn = grip_key(p)
    e = grip_key(g)
    wield(c, [(0, gp, gd, gn), (0.30 * k, gp + [0.0, 0.03, 0.02], dirs(10, -8), (-0.90, -0.30, 0.1)), (0.62 * k, (-0.36 * L, 0.62 * L, 0.30 * L), dirs(-6, -14), NT), (0.90 * k, (-0.38 * L, 0.84 * L, 0.22 * L), dirs(-8, -4), NT), (1.22 * k, *e), (T, *e)],
          elbow=[(0, (-0.85, -0.10, -0.5)), (0.7 * k, (-0.8, -0.2, -0.6)), (T, (-0.65, -0.35, -0.70))])
    hk = hand_key(s, 'Left')
    claw(c, 'Left', [(0, *hk), (0.34 * k, *hk), (0.66 * k, (0.16 * L, 0.66 * L, 0.36 * L), (-0.5, -0.4, 0.7), (-0.2, -0.8, -0.4)), (0.95 * k, (0.14 * L, 0.98 * L, 0.36 * L), (-0.7, 0.0, 0.6), (0.0, -0.5, -0.85)), (1.24 * k, *hand_key(g, 'Left')), (T, *hand_key(g, 'Left'))],
         elbow=np.array([0.80, -0.50, 0.10]))
    look(c, [(0, (0.0, 0.1, 0.9)), (0.12 * k, (0.0, 0.1, 0.9)), (0.34 * k, (0, 1.0 * L, 2.4)), (T, (0, 1.05 * L, 2.6))], 0.9)
    rot(c, 'Head', [(0, (8, 0, 8)), (0.3 * k, (0, 0, 12)), (T, (4, 0, 9))])
    for n in ('Left', 'Right'):
        x, z, y = st[n]
        X_, Z_, Y_ = sg[n]
        if n == 'Left':
            steps(c, n, [(0, 1.02 * k, x, z, y), (1.24 * k, 9, X_, Z_, Y_)], lift=0.04, roll=14)
        else:
            steps(c, n, [(0, 0.60 * k, x, z, y, 58), (0.92 * k, 9, X_, Z_, Y_)], lift=0.10, roll=40, weight=smooth01((t - 0.30 * k) / (0.2 * k)))
    ratchet(c, ('neck', 'Head'), 9.0, (0.0, 0.6 * k))
    ratchet(c, ('Spine02', 'Spine01', 'Spine', 'RightArm', 'LeftArm'), 6.0, (0.4 * k, T))
    return out(c, marks=dict(end=T1))


ANCIEN = dict(idle=old_idle, guard=old_wait, walk=old_walk, advance=old_advance, run=old_run, slash=old_slash, slash2=old_slash2, chop=old_chop, thrust=old_thrust, hurt=old_hurt, kneel=old_kneel, rise=old_rise)
