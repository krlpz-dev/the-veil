"""The hero: a man who has carried this sword for too long. Everything starts from and comes back to one guard."""
from anims_src import *

NT = (-0.94, -0.30, -0.10)                                                    # thumb up: plane of a thrust


def hero_stance(sk):
    """left foot forward, knees soft, the hood low, the sword hanging from the arm, point near the ground"""
    c = hold(src('slash', sk), 86, 1)
    move(c, [(0, (0, 0.05, 0))])
    rot(c, 'Hips', [(0, (0, 20, 0))])
    rot(c, 'torso', [(0, (2, 12, 0))])
    rot(c, 'Head', [(0, (4, -6, 0))])
    wield(c, [(0, (-0.37, 0.90, -0.06), dirs(-34, -40), (-0.86, 0.10, -0.50))], elbow=np.array([-0.55, -0.1, -0.85]))
    rot(c, 'LeftArm', [(0, (10, 0, -10))])
    for s in ('Left', 'Right'):
        x, z, yaw = foot_state(c, 0, s)
        steps(c, s, [(0, 0, x * 0.95, z * 0.88, yaw)])
    return c


def hero_idle(sk):
    F, p = 121, hero_stance(sk)
    c = hold(p, 0, F)
    t = c.t / (F - 1)
    a = 2 * np.pi * t
    br = 0.5 - 0.5 * np.cos(2 * a + 0.35 * np.sin(a))                       # two breaths, the second one longer
    st = feet(p)
    c.h += np.stack([0.012 * np.sin(a), -0.010 + 0.010 * br, 0.008 * np.cos(a)], 1)
    n = noise(F - 1, 5, 0.5, loop=True)
    n = np.concatenate([n, n[:1]])
    spine(c, (np.outer(br, [-2.6, 0, 0]) + np.outer(np.sin(a), [0, 1.6, 0.8]) + n * [0.4, 0.5, 0.3]) * D2R, share=(0.2, 0.3, 0.5))
    turn(c, 'neck', np.outer(np.roll(br, 6), [1.6, 0, 0]) * D2R)
    turn(c, 'Head', (np.outer(np.sin(a - 0.7), [0.8, 3.0, 0]) + n * [0.5, 1.0, 0.4]) * D2R)
    for s, k in (('Left', 1), ('Right', -1)):
        turn(c, s + 'Shoulder', np.outer(np.roll(br, 3), [0, 0, 2.2 * k]) * D2R)
    turn(c, 'RightArm', (np.outer(np.roll(br, 8), [0.6, 0, -1.4]) + np.roll(n, 9, 0) * [0.5, 0.5, 0.5]) * D2R)
    turn(c, 'RightHand', (np.outer(np.roll(br, 12), [2.4, 0, 0]) + np.roll(n, 14, 0) * [0.8, 1.2, 0]) * D2R)
    turn(c, 'LeftForeArm', np.outer(np.roll(br, 10), [-2.0, 0, 1.0]) * D2R)
    for s in st:
        steps(c, s, [(0, 9, *st[s])])
    return out(cut(c, 0, F - 2), loop=True)


def lunge_step(c, st, d, off, land, drag, ground, over=0.10, lift=0.05):
    """front foot goes d metres forward (off -> land), the back foot follows (drag -> ground)"""
    (lx, lz, ly), (rx, rz, ry) = st['Left'], st['Right']
    steps(c, 'Left', [(0, off, lx, lz, ly), (land, ground, lx, lz + d + over, ly), (ground + 0.14, 9, lx, lz + d, ly)], lift=lift)
    steps(c, 'Right', [(0, drag, rx, rz, ry), (ground, 9, rx, rz + d, ry)], lift=0.03, roll=20)
    return c


def hero_light1(sk):
    """right to left at the height of the neck, from the shoulder; the front foot stamps as the blade arrives"""
    d, w, h, e = 0.55, 0.24, 0.13, 0.34
    p = hero_stance(sk)
    st = feet(p)
    a = track(src('slash', sk), [(0, 11), (0.13, 14.5), (w, 19.6), (w + h, 25.0), (0.52, 29.0), (0.72, 31), (1.2, 32)])
    q = hold(p, 0, a.F)
    c = blend(q, a, bump(a.t, -0.02, 0.10, 0.52, 1.10))
    t = c.t
    rot(c, 'Hips', [(0, (0, 0, 0)), (0.14, (0, -6, 0)), (w + 0.05, (0, 6, 0)), (0.45, (0, 8, 0)), (0.9, (0, 0, 0))])
    rot(c, 'torso', [(0, (0, 0, 0)), (0.15, (-8, -6, 6)), (w + 0.03, (8, 0, 0)), (w + h, (16, 8, -4)), (0.52, (15, 8, -4)), (0.95, (0, 0, 0))])
    move(c, [(0, (0, 0, 0)), (0.13, (-0.02, 0.03, -0.05)), (w + 0.04, (0.01, -0.05, 0.10)), (w + h + 0.05, (0.02, -0.08, 0.11)), (0.62, (0, -0.03, 0.03)), (0.95, (0, 0, 0))])
    g = grip_key(p)
    n = np.array([-0.30, -0.95, 0.05])                                        # palm up, plane a little lower on its left
    wield(c, [(0, *g), (0.08, (-0.46, 1.18, -0.16), dirs(-100, 30), (-0.75, -0.25, 0.6)), (0.15, (-0.42, 1.38, -0.26), dirs(-158, 40), (-0.72, -0.62, -0.1)),
              (0.19, (-0.46, 1.38, -0.22), dirs(-160, 30), (-0.5, -0.85, 0.0)), (w, (-0.62, 1.30, 0.10), dirs(-108, 10), n), (w + 0.045, (-0.46, 1.27, 0.52), dirs(-46, 4), n),
              (w + 0.085, (-0.08, 1.24, 0.78), dirs(6, 1), n), (w + h, (0.30, 1.22, 0.66), dirs(62, -3), n), (w + h + 0.07, (0.48, 1.24, 0.34), dirs(118, 0), n),
              (0.55, (0.44, 1.28, 0.16), dirs(146, 8), (-0.1, -0.97, 0.1)), (0.66, (0.40, 1.14, 0.22), dirs(136, 0), (-0.40, -0.88, -0.25)),
              (0.80, (0.20, 0.94, 0.42), dirs(62, -28), (-0.55, -0.83, 0.1)), (0.95, (-0.16, 0.88, 0.32), dirs(-8, -40), (-0.93, -0.15, -0.3)), (1.2, *g)],
          elbow=[(0, (-0.55, -0.1, -0.85)), (0.15, (-0.9, -0.3, -0.2)), (w, (-0.5, -0.6, -0.6)), (w + h, (-0.7, -0.6, 0.2)), (0.55, (-0.5, -0.8, 0.3)), (0.85, (-0.8, -0.5, 0)), (1.2, (-0.55, -0.1, -0.85))], edge=(w, w + h))
    look(c, (0.0, 1.35, 2.2), bump(t, 0.0, 0.2, 0.6, 1.0) * 0.7)
    travel = curve(c, [(0, 0), (0.07, 0.01), (w - 0.02, 0.42), (w + h, 0.53), (0.55, d), (1.2, d)])
    c.h[:, 2] += travel
    lunge_step(c, st, d, 0.05, w - 0.01, 0.40, 0.62)
    return out(extract(c, travel), marks=dict(wind=0.17, hit0=w, hit1=w + h, end=w + h + e))


def hero_light2(sk):
    """the return, left to right, the whole body unwinds"""
    d, w, h, e = 0.50, 0.20, 0.13, 0.36
    p = hero_stance(sk)
    st = feet(p)
    c = track(src('spincut', sk), [(0, 27), (0.10, 31.0), (w, 34.0), (w + h, 38.0), (0.50, 42.6), (0.70, 46), (1.0, 50)])
    q = hold(p, 0, c.F)
    c = blend(c, q, smooth01((c.t - 0.55) / 0.42))
    rot(c, 'torso', [(0, (6, 10, 0)), (0.10, (2, 12, 4)), (w, (10, 0, 6)), (w + h, (13, -10, 8)), (0.5, (9, -8, 4)), (0.9, (0, 0, 0))])
    move(c, [(0, (0, -0.02, 0)), (0.10, (0.03, 0.0, -0.04)), (w + 0.03, (0, -0.07, 0.08)), (w + h + 0.04, (-0.02, -0.09, 0.09)), (0.62, (0, -0.03, 0.02)), (0.95, (0, 0, 0))])
    n = np.array([-0.24, 0.96, -0.05])                                        # palm down, the plane falls a little to its right
    g = grip_key(p)
    wield(c, [(0, (0.38, 1.20, 0.26), dirs(138, 8), n), (0.09, (0.41, 1.29, 0.10), dirs(166, 14), n), (0.125, (0.43, 1.30, 0.12), dirs(164, 13), n), (w, (0.42, 1.27, 0.40), dirs(80, 7), n),
              (w + 0.045, (0.10, 1.26, 0.68), dirs(24, 4), n), (w + 0.085, (-0.32, 1.25, 0.66), dirs(-28, 1), n), (w + h, (-0.60, 1.21, 0.36), dirs(-78, -3), n), (w + h + 0.07, (-0.68, 1.17, 0.02), dirs(-120, -5), n),
              (0.52, (-0.62, 1.10, -0.16), dirs(-138, -10), n), (0.64, (-0.56, 1.00, -0.18), dirs(-118, -26), (-0.6, 0.7, -0.3)), (0.80, (-0.44, 0.92, -0.10), dirs(-62, -38), (-0.84, 0.3, -0.45)), (1.0, *g)],
          elbow=[(0, (-0.6, -0.6, 0.5)), (0.12, (-0.7, -0.45, 0.55)), (w, (-0.65, -0.65, 0.35)), (w + h, (-0.35, -0.85, -0.35)), (0.52, (-0.2, -0.6, -0.8)), (0.7, (-0.45, -0.2, -0.87)), (1.0, (-0.55, -0.1, -0.85))], edge=(w, w + h))
    look(c, (0.0, 1.35, 2.2), bump(c.t, -0.1, 0.1, 0.55, 0.9) * 0.7)
    travel = curve(c, [(0, 0), (0.05, 0.01), (w - 0.01, 0.38), (w + h, 0.48), (0.5, d), (1.0, d)])
    c.h[:, 2] += travel
    lunge_step(c, st, d, 0.03, w, 0.36, 0.58)
    return out(extract(c, travel), marks=dict(wind=0.10, hit0=w, hit1=w + h, end=w + h + e))


def hero_heavy(sk):
    """both hands over the right shoulder, a held breath, then everything falls on the target"""
    d, w, h, e = 0.95, 0.46, 0.14, 0.56
    F = 46
    p = hero_stance(sk)
    st = feet(p)
    c = hold(p, 0, F)
    t = c.t
    travel = curve(c, [(0, 0), (0.22, 0.02), (0.34, 0.12), (w, 0.74), (w + h, 0.92), (0.72, d), (1.5, d)])
    rot(c, 'Hips', [(0, (0, 0, 0)), (0.30, (-4, 4, 0)), (0.40, (-6, 0, 0)), (w + 0.02, (4, 42, 0)), (w + h, (13, 62, 0)), (0.80, (12, 60, 0)), (1.15, (3, 18, 0)), (1.45, (0, 0, 0))])
    rot(c, 'torso', [(0, (0, 0, 0)), (0.28, (-20, 4, 6)), (0.40, (-26, 0, 8)), (w, (-10, 10, 4)), (w + 0.08, (20, 22, -4)), (w + h + 0.04, (38, 26, -8)), (0.82, (35, 24, -8)), (1.15, (12, 8, -2)), (1.45, (0, 0, 0))])
    move(c, [(0, (0, 0, 0)), (0.28, (-0.03, 0.035, -0.05)), (0.40, (-0.03, 0.045, -0.07)), (w, (0.0, -0.02, 0.06)), (w + h, (0.03, -0.17, 0.14)), (0.68, (0.03, -0.19, 0.12)), (0.76, (0.03, -0.17, 0.12)), (0.90, (0.02, -0.17, 0.10)), (1.2, (0, -0.05, 0.03)), (1.45, (0, 0, 0))])
    n = np.array([-0.80, -0.42, -0.05])                                         # plane of the cut: from its right shoulder to its left knee
    g = grip_key(p)
    wield(c, [(0, *g), (0.12, (-0.47, 1.14, 0.20), dirs(-50, 30), (-0.85, -0.1, 0.5)), (0.23, (-0.42, 1.52, 0.18), dirs(-140, 62), (-0.85, -0.3, 0.2)),
              (0.33, (-0.22, 1.75, -0.02), dirs(-170, 38), n), (0.41, (-0.20, 1.78, -0.10), dirs(-172, 28), n),
              (w - 0.01, (-0.17, 1.78, 0.18), dirs(-160, 72), n), (w + 0.03, (-0.10, 1.64, 0.60), dirs(-6, 62), n), (w + 0.07, (-0.01, 1.35, 0.86), dirs(6, 14), n),
              (w + 0.11, (0.09, 1.02, 0.90), dirs(16, -22), n), (w + h + 0.02, (0.18, 0.74, 0.82), dirs(26, -40), n), (0.70, (0.24, 0.68, 0.75), dirs(34, -46), n),
              (0.88, (0.22, 0.70, 0.71), dirs(30, -44), n), (1.08, (-0.02, 0.82, 0.60), dirs(-18, -34), n), (1.28, (-0.32, 0.90, 0.20), dirs(-30, -40), (-0.9, 0.0, -0.4)), (1.5, *g)],
          elbow=[(0, (-0.8, -0.4, -0.5)), (0.3, (-0.9, 0.1, 0.2)), (0.45, (-0.8, 0.0, 0.4)), (0.6, (-0.8, -0.5, -0.1)), (1.5, (-0.8, -0.4, -0.5))], edge=(w, w + h))
    second_hand(c, curve(c, [(0, -0.10), (1.5, -0.10)]), bump(t, 0.05, 0.22, 0.86, 1.06), elbow=[(0, (0.8, -0.5, 0)), (0.3, (0.8, 0.1, 0.4)), (0.6, (0.8, -0.4, 0)), (1.5, (0.8, -0.5, 0))])
    look(c, [(0, (0, 1.3, 2.2)), (0.4, (0, 1.4, 2.0)), (0.6, (0.0, 0.9, 1.6)), (0.9, (0, 0.9, 1.6)), (1.4, (0, 1.3, 2.2))], bump(t, 0.05, 0.2, 1.1, 1.45) * 0.8)
    c.h[:, 2] += travel
    (lx, lz, ly), (rx, rz, ry) = st['Left'], st['Right']
    steps(c, 'Left', [(0, 0.26, lx, lz, ly), (w - 0.02, 0.98, lx + 0.03, lz + d + 0.10, ly + 6), (1.16, 9, lx, lz + d, ly)], lift=0.17)
    steps(c, 'Right', [(0, 0.80, rx, rz, ry), (1.08, 9, rx, rz + d, ry)], lift=0.04, roll=24)
    return out(extract(c, travel), marks=dict(wind=0.40, hit0=w, hit1=w + h, end=w + h + e))


def hero_run(sk):
    """leaning sprint; the sword arm hardly swings, the blade trails low behind"""
    F = 20                                                                    # source: one stride of 15 frames; more frames for slow playback
    c = wrap_sample(src('run', sk), np.arange(F) / F)
    v = 4.4 * sk.leg / 0.98
    c.h[:, 1] -= 0.075 * sk.leg
    bounce(c, 2.6 / 15, 0.030, 0.022)
    w = {'Left': (1, 5), 'Right': (11, 15)}
    gait(c, v, w, fade=4, heel=(-4, 4, 50))
    P, W = c.fk()
    sh = P[:, J['RightArm']]
    swing = lowpass(P[:, J['RightHand']] - sh, 1.0, loop=True)
    swing = swing - swing.mean(0)
    ph = np.arange(F) / F * 2 * np.pi
    pos = sh + np.array([-0.25, -0.39, -0.19]) * sk.leg / 0.98 + swing * [0.15, 0.12, 0.22]
    dv = np.stack([np.full(F, -0.56), -0.36 + 0.06 * np.sin(ph * 2 + 0.6), np.full(F, -0.74)], 1) + swing * [0.3, 0.1, 0.1]
    carry(c, 'Right', pos, frame_q(norm(dv), np.array([-0.70, -0.30, 0.65])), elbow=np.array([-0.75, 0.25, -0.6]), loop=True)
    calm(c, 'LeftArm', 0.85)
    turn(c, 'Head', deg(-14, 0, 0))
    return out(c, loop=True, speed=v, windows=w)


def hero_dodge(sk):
    """a hop backwards, eyes on the enemy: something pulls him by the belt, then chest, arms and sword follow, late; the rear foot
    brakes, the knees take the weight. 3 m in 0.36 s, on the very curve that the game gives to a dodge"""
    F, D, d = 20, 0.36, -3.0
    p = hero_stance(sk)
    st = feet(p)
    c = hold(p, 0, F)
    move(c, [(0, (0, 0, 0)), (0.034, (0, -0.07, -0.02)), (0.10, (0, -0.09, -0.06)), (0.20, (0, -0.10, -0.05)), (0.30, (0, -0.15, 0.0)), (0.40, (0.01, -0.27, -0.03)), (0.46, (0.01, -0.26, -0.03)), (0.63, (0, -0.02, 0))])
    rot(c, 'Hips', [(0, (0, 0, 0)), (0.034, (10, -4, 0)), (0.11, (18, -8, 0)), (0.21, (13, -8, 0)), (0.30, (6, -4, 0)), (0.40, (8, 0, 0)), (0.50, (5, 0, 0)), (0.63, (0, 0, 0))])
    rot(c, 'torso', [(0, (0, 0, 0)), (0.034, (16, -2, 0)), (0.11, (30, -6, 0)), (0.21, (24, -8, 0)), (0.30, (10, -6, 0)), (0.40, (18, 2, 3)), (0.50, (13, 2, 1)), (0.63, (0, 0, 0))])
    g = grip_key(p)
    wield(c, [(0, *g), (0.07, (-0.38, 0.92, 0.22), dirs(-24, -14), (-0.90, -0.10, -0.40)), (0.17, (-0.30, 0.98, 0.38), dirs(-8, 10), NT), (0.27, (-0.33, 0.98, 0.32), dirs(-12, 6), NT),
              (0.36, (-0.42, 0.88, 0.10), dirs(-30, -20), (-0.88, -0.10, -0.40)), (0.45, (-0.44, 0.78, -0.12), dirs(-42, -42), (-0.80, 0.15, -0.55)), (0.63, *g)], elbow=np.array([-0.55, -0.1, -0.85]))
    S = c.fk()[0][:, J['LeftArm']]
    a, *b = hand_key(p, 'Left')
    rest = (a - p.fk()[0][0, J['LeftArm']], *b)
    claw(c, 'Left', [(0, *rest), (0.09, (0.16, -0.24, 0.42), (-0.1, -0.1, 1.0), (-0.4, -0.9, -0.1)), (0.20, (0.22, -0.14, 0.44), (0.0, 0.25, 1.0), (-0.4, -0.9, 0.2)), (0.30, (0.32, -0.24, 0.28), (0.3, 0.0, 0.95), (-0.5, -0.85, 0.1)),
                     (0.41, (0.36, -0.36, -0.06), (0.5, -0.6, 0.5), (-0.6, -0.6, -0.4)), (0.63, *rest)], base=S)
    look(c, (0.0, 1.35, 3.5), curve(c, [(0, 0.5), (0.1, 0.95), (0.4, 0.9), (0.63, 0.3)]))
    t = c.t
    travel = d * (1 - np.clip(1 - t / D, 0, 1) ** 1.6)
    c.h[:, 2] += travel
    # the front foot is the last to leave the ground and the last to come back; the other one reaches behind for it
    lz, rz = st['Left'][1], st['Right'][1]
    air = dict(Left=[(0, (0.0, lz, 0)), (0.034, (0.0, 0.60, 34)), (0.10, (0.08, 0.58, 26)), (0.20, (0.13, 0.46, 4)), (0.30, (0.07, 0.30, -6)), (0.367, (0.0, lz, 0)), (0.64, (0.0, lz, 0))],
               Right=[(0, (0.0, rz, 0)), (0.034, (0.05, rz + 0.30, 30)), (0.10, (0.15, rz + 0.30, 44)), (0.20, (0.13, rz - 0.02, 44)), (0.30, (0.0, rz - 0.171, 42)), (0.367, (0.0, rz, 16)), (0.44, (0.0, rz, 0)), (0.64, (0.0, rz, 0))])
    for s, land in (('Left', 0.36), ('Right', 0.295)):
        k = curve(c, air[s], 'linear')
        z = np.where(t >= land, st[s][1] + d, k[:, 1] + travel)
        y = np.where((t >= land) | (t == 0), 0, k[:, 0])
        yaw = np.full(F, st[s][2] * D2R)
        b = np.stack([np.full(F, st[s][0]), y, z], 1)
        b = in_reach(c, s, b, yaw, k[:, 2] * D2R, (t > 0) & (t < land))
        solve_foot(c, s, b, yaw, k[:, 2] * D2R)
    return out(extract(c, travel), marks=dict(go=0.03, land=0.30, end=0.36))


def hero_hurt(sk):
    """struck: the chest is thrown back, the head follows late, a step to catch the weight, bent over the wound"""
    F = 25
    p = hero_stance(sk)
    st = feet(p)
    c = hold(p, 0, F)
    t = c.t
    d = -0.34
    travel = curve(c, [(0, 0), (0.05, -0.05), (0.18, -0.27), (0.32, d), (0.85, d)])
    move(c, [(0, (0, 0, 0)), (0.05, (0.02, 0.02, -0.05)), (0.17, (0.03, -0.05, -0.05)), (0.32, (0.02, -0.15, 0.02)), (0.48, (0.01, -0.12, 0.03)), (0.80, (0, 0, 0))])
    rot(c, 'Hips', [(0, (0, 0, 0)), (0.06, (-10, -8, 0)), (0.18, (-8, -14, 4)), (0.34, (8, -6, 2)), (0.80, (0, 0, 0))])
    rot(c, 'torso', [(0, (0, 0, 0)), (0.067, (-30, -26, 8)), (0.15, (-22, -30, 10)), (0.32, (28, -12, 6)), (0.45, (26, -8, 4)), (0.80, (0, 0, 0))])
    rot(c, 'neck', [(0, (0, 0, 0)), (0.05, (16, 4, 0)), (0.13, (-20, -8, -6)), (0.30, (14, 2, -4)), (0.80, (0, 0, 0))])
    rot(c, 'Head', [(0, (0, 0, 0)), (0.05, (14, 6, 0)), (0.13, (-26, -10, -8)), (0.32, (16, 4, -8)), (0.50, (12, 0, -4)), (0.80, (0, 0, 0))])
    rot(c, 'LeftArm', [(0, (0, 0, 0)), (0.08, (-30, 10, 34)), (0.18, (-20, 20, 40)), (0.38, (6, 0, -4)), (0.80, (0, 0, 0))])
    rot(c, 'LeftForeArm', [(0, (0, 0, 0)), (0.10, (-24, 0, 10)), (0.36, (-40, -40, 0)), (0.52, (-34, -34, 0)), (0.80, (0, 0, 0))])
    rot(c, 'RightArm', [(0, (0, 0, 0)), (0.09, (-22, -10, -34)), (0.20, (-10, -16, -30)), (0.40, (4, 0, 4)), (0.80, (0, 0, 0))])
    rot(c, 'RightHand', [(0, (0, 0, 0)), (0.10, (20, 0, -10)), (0.26, (-10, 0, 0)), (0.44, (10, 0, 0)), (0.80, (0, 0, 0))])
    c.h[:, 2] += travel
    (lx, lz, ly), (rx, rz, ry) = st['Left'], st['Right']
    steps(c, 'Right', [(0, 0.03, rx, rz, ry), (0.17, 9, rx - 0.03, rz + d - 0.12, ry - 6)], lift=0.05, roll=16)
    steps(c, 'Left', [(0, 0.24, lx, lz, ly), (0.44, 9, lx, lz + d, ly)], lift=0.03, roll=12)
    c = blend(c, hold(p, 0, F), smooth01((t - 0.6) / 0.2) * 0.0)
    return out(extract(c, travel), marks=dict(end=0.55))


def hero_walk(sk):
    """wary, heavy steps; the sword hangs and answers each step a little late"""
    F, L = 28, sk.leg / 0.98
    c = wrap_sample(src('guardwalk', sk), np.arange(F) / F)
    v = 0.86 * 52 / F * L
    k = F / 52
    w = {'Left': (round(24 * k), round(53 * k)), 'Right': (round(50 * k), round(79 * k))}
    ph = 2 * np.pi * np.arange(F) / F                                         # left contact near 13, right near 27
    c.h[:, 1] += -0.035 * L + 0.016 * L * np.cos(2 * (ph - 2 * np.pi * 20.5 / F))
    c.h[:, 0] += 0.022 * L * np.cos(ph - 2 * np.pi * 20 / F)
    turn(c, 'Hips', deg(np.stack([np.full(F, 3.0), 5 * np.sin(ph - 2 * np.pi * 6 / F), 2.5 * np.cos(ph - 2 * np.pi * 20 / F)], 1)))
    gait(c, v, w, fade=4, heel=(-14, 0, 38), drag=0.17, fold=78)
    y = np.degrees(yaw_of(c, 'Spine'))
    spine(c, deg(np.stack([9 + 1.5 * np.cos(2 * ph - 1.0), -y * 0.75 - 5 * np.sin(ph - 2 * np.pi * 8 / F), -2.0 * np.cos(ph - 2 * np.pi * 22 / F)], 1)))
    look(c, (0, 1.30 * L, 3.0), 0.75)
    turn(c, 'Head', deg(np.stack([6 + 1.5 * np.cos(2 * ph - 2.0), 0 * ph, 0 * ph], 1)))
    P = c.fk()[0]
    s1 = np.sin(ph - 2 * np.pi * 15 / F)
    b2 = np.cos(2 * ph - 2.4)
    pos = P[:, J['RightArm']] + (np.array([-0.15, -0.44, 0.02]) + np.outer(s1, [0.0, 0.01, 0.055]) + np.outer(b2, [0, 0.008, 0])) * L
    d = np.stack([np.full(F, -0.42), -0.62 + 0.05 * b2, 0.66 + 0.07 * s1], 1)
    hand_to(c, 'Right', pos, 1.0, np.array([-0.55, 0.0, -0.85]))
    set_rot(c, 'RightHand', qmul(frame_q(d, np.array([-0.86, 0.10, -0.50])), qinv(grip_of(sk)[1])))
    untwist(c, 'Right')
    s2 = -s1
    point(c, 'LeftArm', np.stack([np.full(F, 0.24), np.full(F, -0.93), 0.02 + 0.26 * s2], 1))
    point(c, 'LeftForeArm', np.stack([np.full(F, 0.06), np.full(F, -0.86), 0.42 + 0.24 * np.sin(ph - 2 * np.pi * 15 / F - 0.35 + np.pi)], 1))
    point(c, 'LeftHand', np.stack([np.full(F, 0.02), np.full(F, -0.90), 0.38 + 0.2 * np.sin(ph - 2 * np.pi * 15 / F - 0.8 + np.pi)], 1))
    return out(c, loop=True, speed=v, windows=w)


def hero_roll(sk):
    """over the left shoulder: the head goes down between the hands, the sword stays flat on his right and turns with him, he comes up on
    the front foot, still low. Made on the curve that the game gives to a dodge: 3 m in 0.36 s"""
    F, D, d = 22, 0.36, 3.0
    p = hero_stance(sk)
    st = feet(p)
    r = mirror(src('roll', sk))
    c = track(r, [(0, 16), (0.034, 20.5), (0.067, 24.2), (0.10, 27.0), (0.134, 29.6), (0.167, 32.0), (0.20, 34.5), (0.234, 37.0), (0.267, 40), (0.30, 42), (0.334, 44), (0.367, 45.5), (0.40, 47), (0.434, 48.5), (0.467, 50), (0.55, 52.5), (0.70, 54)])
    t = c.t
    travel = d * (1 - np.clip(1 - t / D, 0, 1) ** 1.6)
    c.h[:, 0] = lowpass(c.h[:, 0] - c.h[0, 0], 2) * 0.4
    c.h[:, 2] = curve(c, [(0, 0), (0.034, -0.04), (0.067, -0.10), (0.10, -0.12), (0.134, -0.07), (0.167, 0), (0.20, 0.0), (0.234, -0.08), (0.267, -0.18), (0.30, -0.26), (0.334, -0.28), (0.367, -0.26), (0.40, -0.20), (0.434, -0.13), (0.467, -0.07), (0.63, 0)])
    # the whole body lies on the ground, not only the feet
    low = skin_low(c)
    c.h[:, 1] -= lowpass(low, 0.7)
    c.h[:, 1] += np.maximum(0, -skin_low(c))
    # the arm that carries the sword is held by the chest
    P, W = c.fk()
    R = qmul(W[:, J['Spine']], qinv(sk.rw[J['Spine']]))
    pos = P[:, J['RightArm']] + qrot(R, np.array([-0.20, -0.30, 0.24]))
    pos[:, 1] = np.maximum(pos[:, 1], 0.13)
    v = norm(0.35 * qrot(R, np.array([-1.0, 0, 0])) + 0.65 * np.array([-0.97, 0.04, -0.22]))
    v = norm(np.stack([v[:, 0], np.maximum(v[:, 1], (0.07 - pos[:, 1]) / 0.95), v[:, 2]], 1))      # the point never goes into the ground
    q = frame_q(v, qrot(R, np.array([-0.05, -0.85, -0.45])))
    carry(c, 'Right', pos, q, 1.0, elbow=qrot(R, np.array([-0.70, -0.60, -0.20])))
    out_ = smooth01((t - 0.40) / 0.24)
    c = blend(c, hold(p, 0, F), np.maximum(1 - smooth01(t / 0.06), out_))
    c.h[:, 2] += travel
    # the legs follow the source over the head; each one is then drawn to the place where its foot lands
    for s, land, pitch in (('Right', 0.30, 30), ('Left', 0.345, 0)):
        x, z, yaw = st[s]
        rest = np.interp(t, [land, 0.42, 0.58], [pitch, pitch, 0]) * D2R
        solve_foot(c, s, np.array([x, 0, z + d]), yaw * D2R, rest, weight=smooth01((t - land + 0.10) / 0.10))
    look(c, (0, 1.3, 6.0), smooth01((t - 0.28) / 0.12) * 0.8 * (1 - 0.5 * out_))
    return out(extract(c, travel), marks=dict(go=0.03, land=0.30, end=0.46))


def lunge(sk, d, w, h, e, keys_, F, feet_, body, marks, **k):
    return strike(hero_stance(sk), keys_, F, feet_, body, marks, edge=(w, w + h), **k)




def hero_light3(sk):
    """third blow: the hilt goes back to the hip, then the whole body behind the point, right foot forward"""
    d, w, h, e = 0.90, 0.28, 0.12, 0.46
    body = dict(
        Hips=[(0, (0, 0, 0)), (0.17, (-3, -14, 0)), (w, (2, 26, 0)), (w + h, (8, 44, 0)), (0.62, (8, 40, 0)), (1.05, (0, 0, 0))],
        torso=[(0, (0, 0, 0)), (0.17, (-2, -34, 4)), (w - 0.02, (4, -10, 2)), (w + h, (17, 30, -2)), (0.60, (16, 26, 0)), (1.05, (0, 0, 0))],
        move=[(0, (0, 0, 0)), (0.17, (-0.02, -0.03, -0.10)), (w, (0.0, -0.07, 0.03)), (w + h, (0.02, -0.19, 0.18)), (0.60, (0.02, -0.16, 0.13)), (1.05, (0, 0, 0))],
        LeftArm=[(0, (0, 0, 0)), (0.17, (-46, 10, 0)), (w + h, (46, 10, 26)), (0.62, (36, 0, 20)), (1.05, (0, 0, 0))],
        elbow=[(0, (-0.55, -0.1, -0.85)), (0.17, (-0.7, 0.0, -0.7)), (w + h, (-0.6, -0.8, 0)), (0.7, (-0.6, -0.8, -0.1)), (1.1, (-0.55, -0.1, -0.85))],
        travel=[(0, 0), (0.12, 0.0), (w, 0.44), (w + 0.08, 0.76), (w + h, 0.85), (0.55, d), (1.1, d)])
    k = [(0.09, (-0.40, 0.94, -0.16), dirs(-30, -8), NT), (0.17, (-0.35, 1.00, -0.34), dirs(-14, 2), NT), (0.21, (-0.34, 1.02, -0.35), dirs(-10, 3), NT),
         (w, (-0.30, 0.98, -0.04), dirs(-6, 7), NT), (w + 0.04, (-0.24, 1.03, 0.38), dirs(-3, 8), NT), (w + 0.075, (-0.12, 1.18, 0.78), dirs(0, 5), NT), (w + h, (-0.04, 1.27, 0.95), dirs(1, 3), NT), (0.50, (-0.04, 1.25, 0.93), dirs(2, 1), NT),
         (0.62, (-0.12, 1.06, 0.72), dirs(-4, -10), NT), (0.74, (-0.30, 0.88, 0.42), dirs(-16, -24), NT), (0.88, (-0.37, 0.88, 0.10), dirs(-28, -36), (-0.9, 0, -0.4))]
    f = dict(Left=[(0, 0.53, 0, 0, 0), (0.76, 9, 0, d, 0)], Right=[(0, 0.09, 0, 0, 0), (w + 0.01, 0.77, 0.10, d + 0.62, 18), (1.02, 9, 0, d, 0)], lift=0.08)
    return lunge(sk, d, w, h, e, k, 34, f, body, dict(wind=0.21, hit0=w, hit1=w + h, end=w + h + e))


def hero_thrust(sk):
    """a spear held in both hands, the right one leading: the shoulders turn away, then the whole right side goes in behind the point"""
    d, w, h, e = 0.90, 0.24, 0.12, 0.42
    n = (-0.90, -0.42, -0.05)
    body = dict(
        Hips=[(0, (0, 0, 0)), (0.15, (-2, 14, 0)), (w, (6, 40, 0)), (w + h, (10, 54, 0)), (0.55, (8, 48, 0)), (0.98, (0, 0, 0))],
        torso=[(0, (0, 0, 0)), (0.15, (2, 26, 4)), (w, (7, 26, 0)), (w + h, (17, 30, -4)), (0.52, (15, 26, 0)), (0.98, (0, 0, 0))],
        move=[(0, (0, 0, 0)), (0.15, (-0.02, -0.04, -0.12)), (w, (0, -0.08, 0.04)), (w + h, (0.02, -0.19, 0.19)), (0.52, (0.02, -0.16, 0.14)), (0.98, (0, 0, 0))],
        elbow=[(0, (-0.55, -0.1, -0.85)), (0.15, (-0.85, -0.5, 0.0)), (w + h, (-0.7, -0.75, 0.1)), (0.65, (-0.7, -0.6, -0.2)), (1.0, (-0.55, -0.1, -0.85))],
        travel=[(0, 0), (0.11, 0.0), (w, 0.46), (w + 0.08, 0.77), (w + h, 0.86), (0.48, d), (1.0, d)])
    k = [(0.07, (-0.34, 0.94, 0.18), dirs(-20, -16), n), (0.15, (-0.24, 0.96, 0.26), dirs(-11, 3), n), (0.18, (-0.24, 0.96, 0.24), dirs(-10, 4), n),
         (w, (-0.22, 0.95, 0.46), dirs(-7, 5), n), (w + 0.04, (-0.16, 1.05, 0.73), dirs(-4, 4), n), (w + 0.075, (-0.08, 1.17, 0.93), dirs(-1, 3), n), (w + h, (-0.03, 1.21, 0.98), dirs(1, 2), n), (0.45, (-0.04, 1.19, 0.95), dirs(1, 1), n),
         (0.57, (-0.16, 1.00, 0.70), dirs(-6, -8), n), (0.70, (-0.30, 0.87, 0.40), dirs(-16, -20), n), (0.85, (-0.37, 0.89, 0.08), dirs(-26, -36), (-0.9, 0, -0.4))]
    f = dict(Left=[(0, 0.48, 0, 0, 0), (0.70, 9, 0, d, 0)], Right=[(0, 0.10, 0, 0, 0), (w + 0.01, 0.71, 0.08, d + 0.62, 26), (0.94, 9, 0, d, 0)], lift=0.07)
    return lunge(sk, d, w, h, e, k, 31, f, body, dict(wind=0.17, hit0=w, hit1=w + h, end=w + h + e),
                 two=([(0, -0.45), (1.0, -0.45)], [(0, 0), (0.10, 1), (0.60, 1), (0.82, 0)]))


def hero_chop(sk):
    """one hand high above the head, a short step, straight down: the axe does the rest"""
    d, w, h, e = 0.50, 0.34, 0.12, 0.46
    n = (-0.97, -0.16, 0.05)
    body = dict(
        Hips=[(0, (0, 0, 0)), (0.24, (-6, -8, 0)), (w + 0.02, (4, 14, 0)), (w + h, (14, 30, 0)), (0.68, (14, 30, 0)), (1.15, (0, 0, 0))],
        torso=[(0, (0, 0, 0)), (0.24, (-18, -14, 8)), (0.29, (-20, -14, 8)), (w + 0.02, (2, 4, 0)), (w + h, (28, 16, -4)), (0.66, (30, 16, -4)), (1.15, (0, 0, 0))],
        move=[(0, (0, 0, 0)), (0.24, (-0.02, 0.05, -0.07)), (w, (0, -0.02, 0.05)), (w + h, (0.02, -0.16, 0.12)), (0.60, (0.02, -0.18, 0.10)), (0.68, (0.02, -0.155, 0.10)), (1.15, (0, 0, 0))],
        LeftArm=[(0, (0, 0, 0)), (0.24, (-50, 0, 26)), (w + h, (30, 0, 30)), (0.7, (24, 0, 24)), (1.15, (0, 0, 0))],
        LeftForeArm=[(0, (0, 0, 0)), (0.24, (-20, 0, 0)), (w + h, (10, 0, 0)), (1.15, (0, 0, 0))],
        elbow=[(0, (-0.55, -0.1, -0.85)), (0.24, (-0.95, 0.0, 0.3)), (w, (-0.9, -0.2, 0.3)), (w + h, (-0.8, -0.6, 0)), (0.8, (-0.7, -0.5, -0.4)), (1.2, (-0.55, -0.1, -0.85))],
        look=[(0, (0, 1.3, 2.2)), (0.3, (0, 1.4, 2.0)), (w + h, (0, 0.9, 1.5)), (0.75, (0, 0.9, 1.5)), (1.2, (0, 1.3, 2.2))],
        travel=[(0, 0), (0.16, 0.0), (w - 0.02, 0.38), (w + h, 0.48), (0.55, d), (1.2, d)])
    k = [(0.10, (-0.47, 1.16, 0.14), dirs(-40, 40), n), (0.20, (-0.40, 1.58, 0.08), dirs(-170, 62), n), (0.26, (-0.28, 1.74, -0.04), dirs(178, 44), n), (0.30, (-0.27, 1.76, -0.06), dirs(178, 38), n),
         (w, (-0.22, 1.78, 0.32), dirs(4, 80), n), (w + 0.045, (-0.15, 1.56, 0.74), dirs(3, 38), n), (w + 0.085, (-0.09, 1.22, 0.90), dirs(3, 2), n), (w + h, (-0.04, 0.92, 0.87), dirs(4, -26), n),
         (0.52, (-0.01, 0.76, 0.76), dirs(6, -38), n), (0.70, (-0.02, 0.76, 0.74), dirs(6, -36), n), (0.92, (-0.28, 0.85, 0.40), dirs(-20, -34), (-0.9, 0, -0.3))]
    f = dict(Left=[(0, 0.18, 0, 0, 0), (w - 0.01, 0.80, 0.02, d + 0.12, 4), (0.98, 9, 0, d, 0)], Right=[(0, 0.56, 0, 0, 0), (0.80, 9, 0, d, 0)], lift=0.11)
    return lunge(sk, d, w, h, e, k, 37, f, body, dict(wind=0.29, hit0=w, hit1=w + h, end=w + h + e))


def hero_stab1(sk):
    """a dagger from the hip, very short, the shoulder closes behind it"""
    d, w, h, e = 0.70, 0.12, 0.09, 0.20
    body = dict(
        Hips=[(0, (4, 0, 0)), (0.07, (4, -16, 0)), (w + h, (10, 26, 0)), (0.36, (8, 20, 0)), (0.62, (0, 0, 0))],
        torso=[(0, (6, 0, 0)), (0.07, (8, -26, 0)), (w, (14, 0, 0)), (w + h, (20, 32, 0)), (0.34, (18, 24, 0)), (0.62, (0, 0, 0))],
        move=[(0, (0, -0.04, 0)), (0.07, (-0.01, -0.09, -0.05)), (w + h, (0.02, -0.17, 0.13)), (0.36, (0.01, -0.13, 0.08)), (0.62, (0, 0, 0))],
        LeftArm=[(0, (0, 0, 0)), (0.08, (-30, 0, 0)), (w + h, (34, 0, 10)), (0.62, (0, 0, 0))],
        elbow=[(0, (-0.55, -0.1, -0.85)), (0.07, (-0.6, -0.1, -0.8)), (w + h, (-0.6, -0.8, 0)), (0.62, (-0.55, -0.1, -0.85))],
        travel=[(0, 0), (0.03, 0.03), (w - 0.01, 0.44), (w + h, 0.66), (0.30, d), (0.63, d)])
    k = [(0.065, (-0.40, 0.97, -0.24), dirs(-14, 4), NT), (0.085, (-0.39, 0.97, -0.20), dirs(-10, 6), NT), (w, (-0.36, 0.92, 0.16), dirs(-2, 12), NT), (w + 0.05, (-0.20, 1.12, 0.68), dirs(4, 10), NT),
         (w + h, (-0.05, 1.25, 0.92), dirs(8, 7), NT), (0.26, (-0.05, 1.23, 0.89), dirs(10, 4), NT), (0.38, (-0.29, 0.93, 0.50), dirs(0, -8), NT)]
    f = dict(Left=[(0, 0.01, 0, 0, 0), (w, 0.42, 0.02, d + 0.10, 0), (0.54, 9, 0, d, 0)], Right=[(0, 0.21, 0, 0, 0), (0.42, 9, 0, d, 0)], lift=0.05, roll=24)
    return lunge(sk, d, w, h, e, k, 20, f, body, dict(wind=0.085, hit0=w, hit1=w + h, end=w + h + e))


def hero_stab2(sk):
    """the same hand comes back from the outside, palm down, into the ribs"""
    d, w, h, e = 0.60, 0.11, 0.09, 0.24
    nb = (-0.25, 0.95, 0.1)
    body = dict(
        Hips=[(0, (8, 14, 0)), (0.06, (8, 24, 0)), (w + h, (10, -14, 0)), (0.38, (8, -10, 0)), (0.68, (0, 0, 0))],
        torso=[(0, (16, 18, 0)), (0.06, (16, 28, 0)), (w, (16, 10, 0)), (w + h, (20, -26, 4)), (0.36, (18, -20, 2)), (0.68, (0, 0, 0))],
        move=[(0, (0, -0.12, 0.02)), (0.06, (0.02, -0.12, -0.03)), (w + h, (-0.02, -0.18, 0.13)), (0.40, (0, -0.12, 0.06)), (0.68, (0, 0, 0))],
        LeftArm=[(0, (0, 0, 0)), (0.08, (20, 0, 0)), (w + h, (-44, 0, 8)), (0.68, (0, 0, 0))],
        elbow=[(0, (-0.6, -0.6, -0.4)), (0.06, (-0.8, -0.2, 0.3)), (w + h, (-0.9, 0.1, 0.0)), (0.68, (-0.55, -0.1, -0.85))],
        travel=[(0, 0), (0.03, 0.03), (w - 0.01, 0.38), (w + h, 0.56), (0.30, d), (0.70, d)])
    k = [(0.05, (0.20, 1.07, 0.48), dirs(64, 6), nb), (0.07, (0.21, 1.08, 0.48), dirs(66, 8), nb), (w, (0.06, 1.16, 0.70), dirs(26, 6), nb), (w + 0.05, (-0.26, 1.25, 0.80), dirs(-2, 4), nb),
         (w + h, (-0.47, 1.27, 0.70), dirs(-26, 2), nb), (0.27, (-0.51, 1.24, 0.57), dirs(-36, 0), nb), (0.42, (-0.47, 1.00, 0.22), dirs(-34, -18), (-0.7, 0.5, -0.4))]
    f = dict(Left=[(0, 0.01, 0, 0, 0), (w, 0.44, 0.0, d + 0.12, 0), (0.58, 9, 0, d, 0)], Right=[(0, 0.20, 0, 0, 0), (0.42, 9, 0, d, 0)], lift=0.05, roll=24)
    return lunge(sk, d, w, h, e, k, 22, f, body, dict(wind=0.07, hit0=w, hit1=w + h, end=w + h + e), start=((0.16, 1.10, 0.54), dirs(48, 4), nb))


def hero_kneel(sk, sword=0.97):
    """one knee on the ground, both weight and head on the planted sword; breathes"""
    F = 121
    c = hold(src('kneel', sk), 34, F)
    L = sk.leg / 0.98
    k = 0.0 if not sword else sword
    c.h[:, 1] -= 0.01
    wield(c, [(0, (-0.23 * L, k * 0.92 - 0.05, 0.54 * L), (0.04, -1, 0.06), (0.95, 0.03, 0.30))], elbow=np.array([-0.9, -0.35, -0.1])) if k else None
    a = 2 * np.pi * c.t / ((F - 1) / FPS)
    br = 0.5 - 0.5 * np.cos(2 * a)
    st = feet(c)
    spine(c, deg(np.stack([-2.4 * br, 0.8 * np.sin(a), 0.6 * np.sin(a)], 1)))
    turn(c, 'Head', deg(np.stack([6 + 1.6 * np.roll(br, 7), 1.5 * np.sin(a - 0.8), 0 * a], 1)))
    for s, k in (('Left', 1), ('Right', -1)):
        turn(c, s + 'Shoulder', deg(np.stack([0 * a, 0 * a, 1.8 * k * np.roll(br, 3)], 1)))
    return out(cut(c, 0, F - 2), loop=True)


HERO = dict(idle=hero_idle, walk=hero_walk, run=hero_run, dodge=hero_dodge, roll=hero_roll, light1=hero_light1, light2=hero_light2, light3=hero_light3, heavy=hero_heavy,
            thrust=hero_thrust, chop=hero_chop, stab1=hero_stab1, stab2=hero_stab2, hurt=hero_hurt, kneel=hero_kneel)
