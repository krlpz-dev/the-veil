"""The flayed villagers. Nothing in them pulls at the right moment: late heads, dead arms, one stiff leg."""
from anims_src import *


def phase_warp(F, k, ph0=0.0):
    """uneven steps: phases of a cycle of F frames, one step longer than the other"""
    u = np.arange(F) / F
    return u + k / (2 * np.pi) * np.sin(2 * np.pi * (u - ph0))


def frais_run(sk, v=4.3, F=18, trail=0.0):
    """a dead man running: chest first, head fallen on one side, arms left behind, one leg stiffer than the other.
    trail = 1: lower, both arms dragged behind like wet cloth"""
    L = sk.leg / 0.98
    c = wrap_sample(src('run', sk), phase_warp(F, 0.16, 0.1))
    c.h[:, 1] -= 0.10 * L
    bounce(c, 2.6 / 15, 0.045, 0.02)
    w = {'Left': (1, 4 if trail else 5), 'Right': (1 + F // 2, 4 + F // 2)}
    ph = 2 * np.pi * np.arange(F) / F
    turn(c, 'Hips', deg(np.stack([np.full(F, 4.0), 5 * np.sin(ph + 0.4), 5 + 4 * np.cos(ph)], 1)))
    gait(c, v, w, fade=4, heel=(-2, 5, 44))
    spine(c, deg(np.stack([15 + 11 * trail + 4 * np.cos(2 * ph - 0.6), -10 + 7 * np.sin(ph - 0.5), -9 + 3 * np.sin(ph)], 1)))
    turn(c, 'RightShoulder', deg(np.stack([np.zeros(F), np.zeros(F), 12 + 3 * np.sin(2 * ph)], 1)))
    # head hangs to its left and lifts late to look
    look(c, (0, 1.25, 2.6), 0.85)
    turn(c, 'neck', deg(np.stack([-6 + 6 * np.cos(2 * ph - 1.6), 6 * np.sin(ph - 1.2), np.full(F, -10.0)], 1)))
    turn(c, 'Head', deg(np.stack([4 * np.cos(2 * ph - 2.2), 5 * np.sin(ph - 1.6), -16 + 5 * np.sin(ph - 1.0)], 1)))
    # arms: no muscle, thrown by the steps
    j = np.cos(2 * ph - 1.2)
    k = np.sin(ph - 0.9)
    point(c, 'LeftArm', np.stack([0.30 + 0.06 * k, -0.80 + 0.12 * j, -0.42 + 0.26 * k], 1))
    point(c, 'LeftForeArm', np.stack([0.16 + 0.10 * np.sin(ph - 1.6), -0.72 + 0.22 * np.cos(2 * ph - 1.9), -0.50 + 0.36 * np.sin(ph - 1.6)], 1))
    point(c, 'LeftHand', np.stack([0.10 + 0.14 * np.sin(ph - 2.3), -0.85 + 0.2 * np.cos(2 * ph - 2.6), -0.35 + 0.42 * np.sin(ph - 2.3)], 1))
    point(c, 'RightArm', np.stack([-0.34 - 0.05 * k, -0.72 + 0.14 * j, 0.42 - 0.20 * k], 1))
    point(c, 'RightForeArm', np.stack([0.02 - 0.12 * np.sin(ph - 1.7), -0.30 + 0.30 * np.cos(2 * ph - 2.0), 0.92 - 0.10 * k], 1))
    point(c, 'RightHand', np.stack([0.10 - 0.16 * np.sin(ph - 2.4), -0.72 + 0.35 * np.cos(2 * ph - 2.7), 0.62 + 0.1 * k], 1))
    if trail:
        point(c, 'RightArm', np.stack([-0.34 + 0.05 * k, -0.70 + 0.12 * j, -0.56 - 0.18 * k], 1), trail)
        point(c, 'RightForeArm', np.stack([-0.10 + 0.14 * np.sin(ph - 1.8), -0.46 + 0.24 * np.cos(2 * ph - 2.0), -0.86 - 0.10 * k], 1), trail)
        point(c, 'RightHand', np.stack([-0.05 + 0.24 * np.sin(ph - 2.5), -0.55 + 0.34 * np.cos(2 * ph - 2.8), -0.80 + 0.1 * k], 1), trail)
        point(c, 'LeftForeArm', np.stack([0.10 + 0.16 * np.sin(ph - 1.6), -0.42 + 0.24 * np.cos(2 * ph - 1.9), -0.88 + 0.12 * np.sin(ph - 1.6)], 1), trail)
    return out(c, loop=True, speed=v, windows=w)


def strokes(t, bursts):
    """to and fro of a scratching hand: bursts = [(t0, t1, strokes per second)] -> position 0..1 along the skin, activity 0..1"""
    u, act = np.zeros_like(t), np.zeros_like(t)
    for a, b, hz in bursts:
        w = bump(t, a - 0.12, a + 0.04, b - 0.04, b + 0.14)
        x = (t - a) * hz
        saw = x % 1
        s = np.where(saw < 0.62, smooth01(saw / 0.62), 1 - smooth01((saw - 0.62) / 0.38))       # rakes slowly, comes back fast
        u, act = u + w * s, act + w
    return u, act


def frais_scratch(sk):
    """scratches his own forearm to the bone, stops, goes for the side of the neck, starts again"""
    F, L = 132, sk.leg / 0.98
    c = close_loop(sample(src('scratch', sk), np.linspace(98, 152, F + 1)))
    t, T = c.t, F / FPS
    u, act = strokes(t, [(0.15, 1.45, 4.2), (1.80, 2.45, 5.2), (3.05, 3.85, 5.4)])
    neck = bump(t, 2.50, 2.90, 3.95, 4.36)
    arm = 1 - neck
    beat = lowpass((u - 0.45) * act, 0.7, loop=True)
    n = noise(F, 11, 1.1, loop=True)
    st = feet(c, 0)
    a = 2 * np.pi * t / T
    c.h += np.stack([0.02 * np.sin(a), -0.05 * L + 0.012 * beat, 0.01 * np.cos(a)], 1)
    spine(c, deg(np.stack([16 + 5 * beat, -4 * arm + 10 * neck + 5.0 * beat, 3 * arm - 10 * neck + 2.0 * beat], 1)) + n * 0.4 * D2R)
    turn(c, 'RightShoulder', deg(np.stack([0 * t, 0 * t, 6 * arm - 10 * neck], 1)))
    P = c.fk()[0]
    sL, sR = P[:, J['LeftArm']], P[:, J['RightArm']]
    # the arm that is being flayed: held out in front, pushed by each stroke
    lw = sL + (np.array([-0.15, -0.31, 0.37]) + np.outer(beat, [0.015, -0.05, 0.01]) + np.outer(neck, [0.10, -0.12, -0.12])) * L + n * 0.004
    hand_to(c, 'Left', lw, 1.0, np.array([0.75, -0.65, -0.1]))
    P, W = c.fk()
    ax = norm(P[:, J['LeftHand']] - P[:, J['LeftForeArm']])
    reach(c, 'Left', lw, hand_q(ax + [0, -0.30, 0.0], np.array([0, 0.9, 0.25]), 'Left'), elbow=np.array([0.75, -0.65, -0.1]), loop=True, stiff=0.03)
    P, W = c.fk()
    e, h = P[:, J['LeftForeArm']], P[:, J['LeftHand']]
    # raking hand: from the elbow to the wrist, claws across the skin; then up and down the other side of the throat
    fg = norm(np.array([0.72, -0.40, 0.57]))
    on = e + (h - e) * (0.12 + 0.88 * u)[:, None] + np.array([0.0, 0.05, 0.02]) + np.outer(1 - act, [-0.05, 0.05, 0.02]) * arm[:, None]
    fn = norm(np.array([0.86, 0.24, -0.38]))
    nk = P[:, J['neck']] + (np.array([0.13, -0.06, 0.13]) + np.outer(u - 0.5, [-0.05, 0.13, 0.02])) * L
    way = np.outer(4 * arm * neck, [-0.10, 0.0, 0.12])                                       # goes round the chest, not through it
    wrist_ = (on - fg * 0.15) * arm[:, None] + (nk - fn * 0.15) * neck[:, None] + way
    q = qslerp(np.broadcast_to(hand_q(fg, np.array([0.1, -0.9, -0.5]), 'Right'), (F, 4)), np.broadcast_to(hand_q(fn, np.array([0.30, -0.35, -0.85]), 'Right'), (F, 4)), neck)
    reach(c, 'Right', wrist_, q, elbow=norm(np.outer(arm, [-0.80, -0.55, -0.1]) + np.outer(neck, [-0.80, -0.55, 0.15])), clav=0.35, loop=True, stiff=0.05)
    # eyes on the wound, then the head gives way to the hand; one sudden jerk
    jerk = np.exp(-((t - 1.62) / 0.05) ** 2) - 0.6 * np.exp(-((t - 1.74) / 0.06) ** 2)
    turn(c, 'neck', deg(np.stack([8 * arm - 4 * neck + 3 * beat, 8 * arm - 14 * neck + 16 * jerk, 2 * arm + 16 * neck], 1)))
    turn(c, 'Head', deg(np.stack([10 * arm - 6 * neck + 4 * np.roll(beat, 1), 10 * arm - 12 * neck + 20 * jerk, 4 * arm + 14 * neck], 1)) + n * 0.8 * D2R)
    for s in st:
        steps(c, s, [(0, 99, st[s][0], st[s][1] + 0.12 * L, st[s][2])])
    return out(c, loop=True)


def frais_claw1(sk):
    """the right arm is thrown like a flail; the body follows it and nearly falls"""
    d, w, h, e = 0.70, 0.46, 0.14, 0.62
    L = sk.leg / 0.98
    a = track(src('slash', sk), [(0, 9), (0.18, 12), (0.36, 14.5), (w, 18.8), (w + h, 25.6), (0.80, 29.5), (1.05, 30.5), (1.45, 31)])
    p = hold(src('drunk', sk), 62, a.F)
    c = blend(p, a, bump(a.t, -0.05, 0.16, 0.78, 1.35))
    t = c.t
    n = noise(c.F, 21, 3.0)
    st = {'Left': (0.13 * L, 0.10, 10), 'Right': (-0.13 * L, -0.12, -16)}
    travel = curve(c, [(0, 0), (0.30, 0.03), (w - 0.02, 0.50), (w + h, 0.66), (0.78, d), (1.45, d)])
    move(c, [(0, (0, 0, 0)), (0.20, (-0.04, -0.02, -0.06)), (0.36, (-0.05, -0.01, -0.09)), (w + 0.02, (0, -0.07, 0.10)), (w + h, (0.05, -0.14, 0.17)), (0.80, (0.06, -0.13, 0.10)), (1.10, (0.02, -0.05, 0.04)), (1.45, (0, 0, 0))])
    rot(c, 'Hips', [(0, (0, 0, 0)), (0.34, (-6, -10, 0)), (w + 0.03, (4, 6, 0)), (w + h, (12, 16, 0)), (0.9, (12, 14, 0)), (1.45, (0, 0, 0))])
    rot(c, 'torso', [(0, (10, 0, 4)), (0.18, (-6, -8, 12)), (0.30, (-20, -16, 14)), (0.38, (-24, -18, 14)), (w + 0.02, (6, 4, 0)), (w + h, (30, 18, -14)), (0.76, (38, 14, -12)), (1.05, (24, 2, -4)), (1.45, (10, 0, 4))])
    # right arm: a dead weight at the end of the shoulder
    claw(c, 'Right', [(0, (-0.30, 0.80, 0.02), (-0.1, -1, 0.15), (1, 0, 0)), (0.16, (-0.52, 1.05, -0.28), (-0.5, -0.6, -0.4), (0.5, -0.4, 0.6)), (0.32, (-0.46, 1.50, -0.42), (-0.35, 0.65, -0.6), (0.2, 0.3, 0.9)),
                       (0.39, (-0.44, 1.56, -0.44), (-0.3, 0.75, -0.5), (0.2, 0.4, 0.9)), (w, (-0.62, 1.42, 0.16), (-0.85, 0.3, -0.35), (0.1, 0.1, 1.0)), (w + 0.05, (-0.38, 1.36, 0.62), (-0.55, 0.05, 0.85), (0.8, -0.1, 0.5)),
                       (w + 0.095, (0.02, 1.27, 0.76), (0.10, -0.05, 1.0), (1.0, -0.1, -0.1)), (w + h, (0.38, 1.14, 0.60), (0.75, -0.15, 0.6), (0.6, -0.1, -0.8)), (0.70, (0.52, 0.98, 0.28), (0.9, -0.4, -0.2), (-0.1, -0.2, -1)),
                       (0.86, (0.30, 0.78, 0.38), (0.4, -0.9, 0.1), (0.2, 0.1, -1)), (1.05, (-0.02, 0.66, 0.46), (-0.1, -1, 0.1), (0.8, 0, -0.5)), (1.25, (-0.24, 0.76, 0.26), (-0.2, -1, 0.0), (1, 0, 0)), (1.45, (-0.30, 0.80, 0.02), (-0.1, -1, 0.15), (1, 0, 0))],
         elbow=[(0, (-0.6, 0.1, -0.8)), (0.3, (-0.7, 0.1, -0.6)), (w, (-0.4, -0.3, -0.85)), (w + h, (-0.75, -0.5, 0.1)), (0.9, (-0.8, 0.2, -0.2)), (1.45, (-0.6, 0.1, -0.8))])
    # left arm hangs and is dragged round late
    y = np.degrees(yaw_of(c, 'Spine'))
    late = spring(np.stack([y, np.gradient(y)], 1), 90, 9)[:, 0] - y
    k = np.clip(-late / 60, -1, 1)
    point(c, 'LeftArm', np.stack([0.42 + 0.25 * np.abs(k), -0.86 + 0.25 * np.abs(k), 0.10 - 0.75 * k], 1), 0.85)
    point(c, 'LeftForeArm', np.stack([0.30 + 0.2 * np.abs(k), -0.9 + 0.3 * np.abs(k), 0.18 - 0.95 * k], 1), 0.85)
    look(c, [(0, (0, 1.3, 2)), (0.4, (0, 1.45, 1.8)), (w + h, (0.1, 1.2, 1.6)), (0.8, (0.2, 0.5, 1.2)), (1.45, (0, 1.2, 2))], 0.8)
    rot(c, 'Head', [(0, (0, 0, -14)), (0.34, (0, -6, -24)), (w, (10, -10, -20)), (w + h, (-14, 6, 6)), (0.8, (12, 8, -10)), (1.45, (0, 0, -14))])
    c.q = qcont(c.q)
    c.h[:, 2] += travel
    (lx, lz, ly), (rx, rz, ry) = st['Left'], st['Right']
    steps(c, 'Left', [(0, 0.26, lx, lz, ly), (w - 0.01, 1.00, lx + 0.02, lz + d + 0.16, ly), (1.18, 9, lx, lz + d, ly)], lift=0.09)
    steps(c, 'Right', [(0, 0.64, rx, rz, ry), (0.88, 9, rx, rz + d, ry)], lift=0.05, roll=26)
    return out(extract(c, travel), marks=dict(wind=0.39, hit0=w, hit1=w + h, end=w + h + e), hands='R')



def dead_stance(sk):
    """weight on the right leg, one shoulder dropped, the head too heavy for the neck, arms hanging in front (she leans the other way)"""
    c = _stance(sk)
    return mirror(c) if sk.name == 'frais_f' else c


def _stance(sk):
    L = sk.leg / 0.98
    c = hold(src('drunk', sk), 62, 1)
    move(c, [(0, (-0.02 * L, -0.03 * L, 0.0))])
    rot(c, 'Hips', [(0, (2, 0, 3))])
    rot(c, 'torso', [(0, (15, -6, 7))])
    rot(c, 'RightShoulder', [(0, (0, 0, 9))])
    rot(c, 'LeftShoulder', [(0, (0, 0, 4))])
    point(c, 'LeftArm', (0.20, -0.96, 0.12))
    point(c, 'LeftForeArm', (0.05, -0.92, 0.38))
    point(c, 'LeftHand', (-0.05, -0.97, 0.22))
    point(c, 'RightArm', (-0.12, -0.97, 0.20))
    point(c, 'RightForeArm', (0.04, -0.95, 0.30))
    point(c, 'RightHand', (0.10, -0.98, 0.10))
    look(c, (0.0, 0.75 * L, 2.4), 0.8)
    rot(c, 'neck', [(0, (4, 0, -8))])
    rot(c, 'Head', [(0, (4, 0, -14))])
    for s, x, z, y in (('Left', 0.12, 0.24, 14), ('Right', -0.14, 0.03, -22)):
        steps(c, s, [(0, 0, x * L, z * L, y)])
    return c


def loose(c, joint, side_lag, loop=False, k=60.0, d=7.0, amount=1.0):
    """a joint that no muscle holds: it swings round the direction it had, late on the movement of what carries it"""
    P, W = c.fk()
    j = J[joint]
    ax = qrot(W[:, j], Y)
    late = spring(ax, k, d, loop)
    v = norm(ax + (late - ax) * amount)
    return point(c, joint, v)


def frais_idle(sk):
    """stands like something hung there: slow sway from the ankles, everything above comes later; one jerk of the head"""
    F, L = 150, sk.leg / 0.98
    p = dead_stance(sk)
    c = hold(p, 0, F)
    st = feet(p)
    a = 2 * np.pi * np.arange(F) / F
    n = noise(F, 41, 0.7, loop=True)
    t = c.t
    c.h += np.stack([0.035 * np.sin(a) + 0.010 * np.sin(2 * a + 1), -0.012 * np.cos(a) - 0.010, 0.022 * np.sin(2 * a + 0.4)], 1) * L
    turn(c, 'Hips', deg(np.stack([2 * np.sin(2 * a - 0.4), 3 * np.sin(a - 0.8), -2.5 * np.sin(a)], 1)))
    spine(c, deg(np.stack([3.5 * np.sin(2 * a - 1.0), 4 * np.sin(a - 1.4), 6 * np.sin(a - 1.0)], 1)) + n * 0.5 * D2R)
    # a nerve still fires: the head snaps away, stays, falls back
    snap = bump(t, 3.02, 3.10, 3.42, 4.1) - 0.22 * bump(t, 3.10, 3.15, 3.16, 3.24)
    turn(c, 'Spine', deg(np.outer(snap, [-3, -5, 0])))
    turn(c, 'neck', deg(np.stack([4 * np.sin(2 * a - 1.7) - 7 * snap, 4 * np.sin(a - 1.9) - 10 * snap, 6 * np.sin(a - 1.6) + 9 * snap], 1)) + n * 0.8 * D2R)
    turn(c, 'Head', deg(np.stack([5 * np.sin(2 * a - 2.2) - 6 * snap, 5 * np.sin(a - 2.3) - 20 * snap, 8 * np.sin(a - 2.0) + 12 * snap], 1)) + n * 1.2 * D2R)
    tw = bump(t, 3.06, 3.12, 3.16, 3.5) + 0.6 * bump(t, 1.40, 1.46, 1.50, 1.8)
    sw, sw2 = np.sin(a - 1.7), np.sin(2 * a - 2.4)
    turn(c, 'RightArm', deg(np.stack([-5 * sw2 - 8 * tw, 0 * a, 5 * sw], 1)))
    turn(c, 'RightForeArm', deg(np.stack([-5 * sw2 - 16 * tw, 4 * sw, 4 * np.sin(a - 2.3)], 1)))
    turn(c, 'RightHand', deg(np.stack([4 * sw2 - 26 * tw, 0 * a, 5 * np.sin(a - 2.8)], 1)))
    turn(c, 'LeftArm', deg(np.stack([-4 * sw2, 0 * a, 5 * sw], 1)))
    turn(c, 'LeftForeArm', deg(np.stack([-5 * np.sin(2 * a - 2.8), -3 * sw, 5 * np.sin(a - 2.4)], 1)))
    turn(c, 'LeftHand', deg(np.stack([4 * sw2, 0 * a, 6 * np.sin(a - 3.0)], 1)))
    for s in st:
        steps(c, s, [(0, 99, *st[s])])
    return out(c, loop=True)


def frais_walk(sk, v=0.8, F=32):
    """drags the right foot; the trunk falls onto the left leg at each step and is pulled back up; arms are ropes"""
    L = sk.leg / 0.98
    ks = [(0, 71), (0.5, 85.5), (1, 100)]
    u = np.arange(F + 1) / F
    c = close_loop(sample(src('drunk', sk), keys(u, ks) / 1.0))
    ph = 2 * np.pi * np.arange(F) / F
    w = {'Left': (0, round(0.60 * F)), 'Right': (F // 2, F // 2 + round(0.64 * F))}
    c.h[:, 1] -= 0.045 * L
    c.h[:, 1] += L * np.where(np.cos(ph - 0.7) > 0, -0.030, -0.006) * np.abs(np.cos(ph - 0.7))
    c.h[:, 0] += 0.020 * L * np.cos(ph - 1.3)
    turn(c, 'Hips', deg(np.stack([3 + 0 * ph, 6 * np.sin(ph - 0.4), -4 * np.cos(ph - 1.0)], 1)))
    gait(c, v, w, fade=4, heel=(-6, 0, 30), drag=dict(Left=0.10 * L, Right=0.022 * L), ahead=0.11 * L, wide=0.03 * L)
    y = np.degrees(yaw_of(c, 'Spine'))
    lean = np.cos(ph - 1.5)
    spine(c, deg(np.stack([17 + 6 * np.cos(ph - 0.9) + 2 * np.cos(2 * ph - 1.0), -0.6 * y - 8 * np.sin(ph - 1.0), 6 - 7 * lean], 1)))
    turn(c, 'RightShoulder', deg(np.stack([0 * ph, 0 * ph, 10 + 3 * np.cos(ph - 2.0)], 1)))
    look(c, (0, 0.95 * L, 2.6), 0.75)
    turn(c, 'neck', deg(np.stack([5 * np.cos(ph - 1.9), 4 * np.sin(ph - 1.8), -8 - 6 * np.cos(ph - 2.2)], 1)))
    turn(c, 'Head', deg(np.stack([4 + 7 * np.cos(ph - 2.4), 6 * np.sin(ph - 2.2), -12 - 8 * np.cos(ph - 2.7)], 1)))
    a, b = np.sin(ph - 1.2), np.sin(ph - 2.0)
    point(c, 'LeftArm', np.stack([0.24 - 0.06 * lean, -0.95 + 0 * ph, 0.10 - 0.22 * a], 1))
    point(c, 'LeftForeArm', np.stack([0.10 - 0.10 * np.cos(ph - 2.1), -0.92 + 0 * ph, 0.28 - 0.34 * b], 1))
    point(c, 'LeftHand', np.stack([0.02 - 0.14 * np.cos(ph - 2.6), -0.95 + 0 * ph, 0.16 - 0.44 * np.sin(ph - 2.7)], 1))
    point(c, 'RightArm', np.stack([-0.10 - 0.06 * lean, -0.96 + 0 * ph, 0.20 + 0.13 * a], 1))
    point(c, 'RightForeArm', np.stack([0.06 - 0.10 * np.cos(ph - 2.2), -0.94 + 0 * ph, 0.24 + 0.22 * b], 1))
    point(c, 'RightHand', np.stack([0.10 - 0.14 * np.cos(ph - 2.8), -0.97 + 0 * ph, 0.08 + 0.30 * np.sin(ph - 2.8)], 1))
    return out(c, loop=True, speed=v, windows=w)



def dead_blow(sk, *a, **k):
    """a blow from the stance of the dead back to it"""
    return bare(dead_stance(sk), *a, **k)


def frais_claw2(sk, w=0.42, h=0.14, e=0.60, d=0.75):
    """the other arm, from above the head down across the body, like something torn off a wall"""
    L = sk.leg / 0.98
    F = round((w + h + e + 0.22) * FPS) + 1
    T = (F - 1) / FPS
    b = w + h
    body = dict(
        Hips=[(0, (0, 0, 0)), (w * 0.72, (-5, 14, -3)), (w, (4, 2, 0)), (b, (12, -22, 4)), (b + 0.20, (12, -24, 4)), (T, (0, 0, 0))],
        torso=[(0, (0, 0, 0)), (w * 0.45, (-14, 14, -10)), (w * 0.74, (-30, 26, -14)), (w * 0.84, (-31, 26, -14)), (w, (-4, 4, 0)), (b, (24, -34, 14)), (b + 0.16, (30, -40, 14)), (b + 0.42, (12, -12, 4)), (T, (0, 0, 0))],
        LeftShoulder=[(0, (0, 0, 0)), (w * 0.8, (0, 0, 16)), (b, (0, -8, -6)), (T, (0, 0, 0))],
        move=[(0, (0, 0, 0)), (w * 0.75, (0.03, 0.02, -0.08)), (w, (0.02, -0.04, 0.08)), (b, (-0.02, -0.15, 0.17)), (b + 0.18, (-0.03, -0.16, 0.12)), (b + 0.45, (0, -0.05, 0.04)), (T, (0, 0, 0))],
        neck=[(0, (0, 0, 0)), (w * 0.7, (6, -8, 6)), (b, (-10, 8, -4)), (b + 0.2, (8, 4, -6)), (T, (0, 0, 0))],
        Head=[(0, (0, 0, -6)), (w * 0.7, (6, -8, 10)), (w, (-12, 0, 4)), (b, (-14, 12, -12)), (b + 0.2, (12, 6, -14)), (T, (0, 0, 0))])
    m = L
    k = [(w * 0.40, (0.46 * m, 1.20 * m, -0.16 * m), (0.4, 0.2, -0.9), (-0.3, -0.5, 0.6)), (w * 0.74, (0.40 * m, 1.66 * m, -0.26 * m), (0.15, 0.85, -0.5), (-0.1, 0.5, 0.85)), (w * 0.86, (0.40 * m, 1.68 * m, -0.26 * m), (0.15, 0.88, -0.45), (-0.1, 0.5, 0.85)),
         (w, (0.40 * m, 1.64 * m, 0.22 * m), (0.15, 0.85, 0.5), (-0.2, -0.45, 0.85)), (w + 0.35 * h, (0.26 * m, 1.42 * m, 0.62 * m), (-0.05, 0.25, 1.0), (-0.25, -0.95, 0.2)), (w + 0.7 * h, (0.02 * m, 1.12 * m, 0.70 * m), (-0.35, -0.45, 0.85), (-0.45, -0.75, -0.5)),
         (b, (-0.22 * m, 0.86 * m, 0.52 * m), (-0.6, -0.75, 0.3), (-0.6, -0.1, -0.8)), (b + 0.10, (-0.36 * m, 0.70 * m, 0.24 * m), (-0.7, -0.7, -0.1), (-0.5, 0.2, -0.85)), (b + 0.28, (-0.18 * m, 0.62 * m, 0.34 * m), (-0.3, -0.95, 0.1), (-0.8, 0.1, -0.6)),
         (b + 0.48, (0.14 * m, 0.70 * m, 0.30 * m), (0.0, -1.0, 0.1), (-1, 0, -0.1))]
    r = [(w * 0.5, (-0.36 * m, 0.86 * m, 0.20 * m), (-0.2, -0.9, 0.4), (0.9, 0, 0.4)), (w, (-0.36 * m, 0.80 * m, 0.10 * m), (-0.2, -0.95, 0.2), (1, 0, 0.2)), (b + 0.05, (-0.46 * m, 0.92 * m, -0.34 * m), (-0.5, -0.6, -0.6), (0.6, -0.3, 0.7)),
         (b + 0.30, (-0.40 * m, 0.76 * m, -0.10 * m), (-0.1, -1.0, -0.1), (0.9, 0, 0.3))]
    f = dict(Left=[(0, w * 0.55, 0, 0, 0), (w - 0.01, b + 0.42, 0.0, d + 0.16, -4), (b + 0.60, 9, 0, d, 0)], Right=[(0, b + 0.10, 0, 0, 0), (b + 0.36, 9, 0, d, 0)], lift=0.09)
    tr = [(0, 0), (w * 0.62, 0.02), (w, 0.66 * d), (b, 0.94 * d), (b + 0.12, d), (T, d)]
    return dead_blow(sk, F, body, {'Left': k, 'Right': r}, f, tr, dict(wind=w * 0.84, hit0=w, hit1=b, end=b + e), side='L', gaze=(0, 1.30 * L, 2.4),
                     elbows=dict(Left=[(0, (0.6, 0.1, -0.8)), (w * 0.7, (0.95, 0.0, 0.0)), (w, (0.9, 0.0, 0.35)), (b, (0.8, -0.5, 0.2)), (T, (0.6, 0.1, -0.8))], Right=np.array([-0.7, -0.1, -0.7])))


def frais_lunge(sk, w=0.55, h=0.30, e=0.95, d=2.3, low=80, lean=26):
    """crouches with the elbows high behind, throws itself with both arms, crashes on its hands and one knee, gets up from the hips"""
    L = m = sk.leg / 0.98
    b = w + h
    T0 = b + e + 0.16
    F = round(T0 * FPS) + 1
    T = (F - 1) / FPS
    body = dict(
        Hips=[(0, (0, 0, 0)), (w * 0.6, (16, 4, 0)), (w * 0.86, (20, 5, 0)), (w, (18, 2, 0)), (w + 0.45 * h, (36, -4, 0)), (b, (44, -6, 3)), (b + 0.14, (36, -8, 4)), (b + 0.42, (38, -6, 2)), (b + 0.66, (24, -2, 0)), (T, (0, 0, 0))],
        torso=[(0, (0, 0, 0)), (w * 0.35, (16, 8, 0)), (w * 0.6, (30, 10, 0)), (w * 0.86, (36, 10, 0)), (w, (16, 4, 0)), (w + 0.4 * h, (12, -4, 0)), (b, (36, -8, 2)), (b + 0.12, (low, 4, lean)), (b + 0.22, (low - 8, 6, lean)), (b + 0.40, (low - 6, 6, lean)), (b + 0.62, (52, 4, 2)), (b + 0.82, (20, 0, 0)), (T, (0, 0, 0))],
        move=[(0, (0, 0, 0)), (w * 0.6, (0, -0.20 * m, -0.12 * m)), (w * 0.88, (0, -0.25 * m, -0.14 * m)), (w + 0.03, (0, -0.10 * m, 0.06 * m)), (w + 0.4 * h, (0, -0.02 * m, 0.10 * m)), (b, (0, -0.26 * m, 0.06 * m)), (b + 0.12, (0, -0.495 * m, 0.0)), (b + 0.20, (0, -0.45 * m, 0.0)),
              (b + 0.40, (0, -0.46 * m, -0.02 * m)), (b + 0.62, (0, -0.22 * m, -0.02 * m)), (b + 0.84, (0, -0.05 * m, 0)), (T, (0, 0, 0))],
        neck=[(0, (0, 0, 0)), (w * 0.8, (-6, 0, -6)), (b, (-6, 0, 4)), (b + 0.12, (22, 0, -6)), (b + 0.3, (4, 6, 4)), (T, (0, 0, 0))],
        Head=[(0, (0, 0, 0)), (w * 0.8, (-10, 4, -12)), (b, (-10, 0, 6)), (b + 0.12, (26, 0, -10)), (b + 0.28, (0, 8, 6)), (b + 0.6, (18, 0, 0)), (T, (0, 0, 0))])

    def side(s):
        x = 1 if s == 'Left' else -1
        q = 0.02 if s == 'Left' else 0.0
        z = 0.06 if s == 'Left' else 0.0
        g = 0.47 + (z if lean > 0 else -1.4 * z)                                # on the ground: under the shoulder that is ahead
        return [(w * 0.55, (0.44 * x * m, 0.98 * m, -0.34 * m), (0.35 * x, -0.55, -0.75), (-0.6 * x, -0.4, 0.7)), (w * 0.86, (0.42 * x * m, 1.06 * m, -0.42 * m), (0.3 * x, -0.35, -0.9), (-0.5 * x, -0.7, 0.5)),
                (w + q, (0.44 * x * m, 1.22 * m, 0.16 * m), (0.35 * x, 0.35, 0.85), (-0.3 * x, -0.9, 0.4)), (w + 0.35 * h + q, (0.34 * x * m, 1.40 * m, (0.72 + z) * m), (0.05 * x, 0.30, 0.95), (-0.25 * x, -0.95, 0.25)),
                (w + 0.7 * h + q, (0.22 * x * m, 1.26 * m, (0.94 + z) * m), (-0.15 * x, 0.05, 1.0), (-0.35 * x, -0.95, 0.0)), (b + q, (0.14 * x * m, 0.90 * m, (0.92 + z) * m), (-0.35 * x, -0.45, 0.85), (-0.6 * x, -0.6, -0.5)),
                (b + 0.13, (0.27 * x * m, 0.08 * m, g * m), (0.15 * x, -0.25, 0.95), (0.0, -1.0, -0.25)), (b + 0.42, (0.27 * x * m, 0.08 * m, g * m), (0.15 * x, -0.25, 0.95), (0.0, -1.0, -0.25)),
                (b + 0.58, (0.22 * x * m, 0.30 * m, (0.46 + z) * m), (0.0, -0.9, 0.4), (-0.4 * x, -0.2, -0.9)), (b + 0.76, (0.24 * x * m, 0.66 * m, 0.34 * m), (0.0, -1.0, 0.1), (-0.8 * x, 0, -0.5))]
    f = dict(Left=[(0, w - 0.03, 0, 0, 0), (b - 0.02, b + 0.60, 0.02, d + 0.30, 0), (b + 0.80, 9, 0, d, 0)], Right=[(0, w + 0.05, 0, 0, 0), (b + 0.10, b + 0.44, -0.02, d - 0.40, 0), (b + 0.70, 9, 0, d, 0)], lift=0.20, roll=62)
    tr = [(0, 0), (w * 0.86, 0.0), (w, 0.13 * d), (b, 0.93 * d), (b + 0.10, d), (T, d)]
    el = lambda x: [(0, (0.6 * x, 0.1, -0.8)), (w * 0.8, (0.75 * x, 0.6, -0.3)), (w, (0.9 * x, 0.1, -0.3)), (b, (0.9 * x, -0.45, 0.0)), (b + 0.13, (0.9 * x, 0.2, -0.4)), (b + 0.45, (0.9 * x, 0.25, -0.35)), (T, (0.6 * x, 0.1, -0.8))]
    gz = [(0, (0, 1.3 * L, 2.4)), (w, (0, 1.3 * L, 2.2)), (b, (0, 0.9 * L, 2.2)), (b + 0.3, (0, 0.5 * L, 2.0)), (T, (0, 1.2 * L, 2.4))]
    return dead_blow(sk, F, body, {s: side(s) for s in ('Left', 'Right')}, f, tr, dict(wind=w * 0.86, hit0=w, hit1=b, end=b + e), side='both', gaze=gz, elbows=dict(Left=el(1), Right=el(-1)))



def frais_scream(sk, T1=1.25):
    """folds over its own belly, then the chest opens like a door: the head goes back, the arms are thrown behind, everything shakes"""
    L = m = sk.leg / 0.98
    k = T1 / 1.25
    F = round((T1 + 0.45) * FPS) + 1
    T = (F - 1) / FPS
    p = dead_stance(sk)
    c = hold(p, 0, F)
    st = feet(p)
    t = c.t
    sh = bump(t, 0.50 * k, 0.60 * k, 0.98 * k, 1.22 * k)
    n = noise(F, 77, 6.5) * sh[:, None]
    move(c, [(0, (0, 0, 0)), (0.34 * k, (0, -0.11 * m, -0.03 * m)), (0.40 * k, (0, -0.12 * m, -0.03 * m)), (0.54 * k, (0, -0.01 * m, 0.09 * m)), (0.95 * k, (0, -0.03 * m, 0.07 * m)), (1.30 * k, (0, -0.07 * m, 0)), (T, (0, 0, 0))])
    rot(c, 'Hips', [(0, (0, 0, 0)), (0.36 * k, (14, 0, 0)), (0.54 * k, (-10, 0, -3)), (0.95 * k, (-8, 0, -3)), (1.32 * k, (6, 0, 0)), (T, (0, 0, 0))])
    rot(c, 'torso', [(0, (0, 0, 0)), (0.30 * k, (34, 6, -4)), (0.40 * k, (38, 6, -4)), (0.55 * k, (-34, -4, -8)), (0.62 * k, (-30, -4, -8)), (0.95 * k, (-27, -4, -8)), (1.30 * k, (12, 0, 2)), (T, (0, 0, 0))])
    turn(c, 'Spine', n * [2.6, 2.2, 1.6] * D2R)
    el = lambda x: [(0, (0.6 * x, 0.1, -0.8)), (0.36 * k, (0.9 * x, -0.3, 0.2)), (0.56 * k, (0.5 * x, 0.5, -0.7)), (1.0 * k, (0.5 * x, 0.5, -0.7)), (T, (0.6 * x, 0.1, -0.8))]
    for s, x in (('Left', 1), ('Right', -1)):
        g = hand_key(p, s)
        up = 0.10 if s == 'Right' else 0.0                                     # never the same on both sides
        claw(c, s, [(0, *g), (0.28 * k, (0.06 * x * m, 0.98 * m, 0.40 * m), (-0.7 * x, 0.2, -0.3), (-0.3 * x, 0.1, -0.9)), (0.40 * k, (0.05 * x * m, 0.92 * m, 0.40 * m), (-0.7 * x, 0.3, -0.3), (-0.3 * x, 0.1, -0.9)),
                    (0.48 * k, (0.44 * x * m, 1.00 * m, 0.24 * m), (0.6 * x, -0.4, 0.6), (-0.2 * x, 0.7, 0.6)), (0.57 * k, (0.60 * x * m, (0.98 + up) * m, -0.22 * m), (0.75 * x, -0.45, -0.35), (0.1 * x, 0.75, 0.6)),
                    (0.96 * k, (0.58 * x * m, (0.94 + up) * m, -0.24 * m), (0.7 * x, -0.55, -0.35), (0.1 * x, 0.7, 0.65)), (1.26 * k, (0.34 * x * m, 0.74 * m, 0.18 * m), (0.1 * x, -1.0, 0.1), (-1.0 * x, 0, 0.1)), (T, *g)], elbow=el(x))
        turn(c, s + 'Arm', np.roll(n, 2, 0) * [3, 2, 3] * D2R)
        turn(c, s + 'ForeArm', np.roll(n, 3, 0) * [6, 3, 6] * D2R)
        turn(c, s + 'Hand', np.roll(n, 4, 0)[:, [1, 2, 0]] * [9, 4, 9] * D2R)
    look(c, [(0, (0, 0.8 * m, 2.4)), (0.36 * k, (0, 0.3 * m, 1.0)), (0.53 * k, (0.2, 2.6 * m, 1.7)), (1.0 * k, (0.25, 2.5 * m, 1.8)), (1.3 * k, (0, 1.0 * m, 2.2)), (T, (0, 0.8 * m, 2.4))], bump(t, 0.05, 0.3 * k, 1.05 * k, T) * 0.9)
    rot(c, 'Head', [(0, (0, 0, 0)), (0.36 * k, (10, 0, 4)), (0.55 * k, (-8, 0, -16)), (1.0 * k, (-4, 0, -14)), (T, (0, 0, 0))])
    turn(c, 'Head', np.roll(n, 1, 0) * [4.5, 5.5, 4] * D2R)
    (lx, lz, ly), (rx, rz, ry) = st['Left'], st['Right']
    steps(c, 'Left', [(0, 0.36 * k, lx, lz, ly), (0.50 * k, 1.28 * k, lx + 0.07 * m, lz + 0.10 * m, ly + 10), (T - 0.03, 9, lx, lz, ly)], lift=0.08)
    steps(c, 'Right', [(0, 9, rx, rz, ry)])
    return out(c, marks=dict(peak=0.56 * k, end=T1))


def frais_hurt(sk, T1=0.55, d=-0.40):
    """nobody inside to feel it: the chest is moved, the rest is dragged behind, the legs catch up by themselves"""
    L = m = sk.leg / 0.98
    F = 27
    T = (F - 1) / FPS
    p = dead_stance(sk)
    c = hold(p, 0, F)
    st = feet(p)
    t = c.t
    tr = curve(c, [(0, 0), (0.05, -0.05), (0.18, -0.28), (0.34, d), (T, d)])
    move(c, [(0, (0, 0, 0)), (0.05, (0.02 * m, 0.01 * m, -0.06 * m)), (0.17, (0.04 * m, -0.07 * m, -0.06 * m)), (0.33, (0.02 * m, -0.17 * m, 0.03 * m)), (0.50, (0, -0.12 * m, 0.03 * m)), (T, (0, 0, 0))])
    rot(c, 'Hips', [(0, (0, 0, 0)), (0.06, (-14, -10, 0)), (0.18, (-10, -20, 6)), (0.36, (10, -10, 4)), (T, (0, 0, 0))])
    rot(c, 'torso', [(0, (0, 0, 0)), (0.05, (-26, -22, 8)), (0.12, (-36, -40, 14)), (0.30, (16, -26, 10)), (0.42, (28, -14, 6)), (T, (0, 0, 0))])
    rot(c, 'neck', [(0, (0, 0, 0)), (0.05, (18, 8, 0)), (0.14, (-24, -10, -8)), (0.32, (8, 4, -4)), (0.5, (4, 0, 0)), (T, (0, 0, 0))])
    rot(c, 'Head', [(0, (0, 0, 0)), (0.05, (16, 10, 4)), (0.15, (-32, -14, -14)), (0.34, (14, 6, -6)), (0.52, (6, 2, 4)), (T, (0, 0, 0))])
    # arms: they were hanging, the shoulders leave without them
    a = bump(t, 0.0, 0.10, 0.12, 0.42)
    b = bump(t, 0.03, 0.17, 0.20, 0.52)
    e = bump(t, 0.24, 0.36, 0.40, 0.72)
    turn(c, 'LeftArm', deg(np.outer(a, [-58, 0, -30]) + np.outer(e, [16, 0, 0])))
    turn(c, 'LeftForeArm', deg(np.outer(b, [-46, 0, -16]) + np.outer(e, [14, 0, 0])))
    turn(c, 'LeftHand', deg(np.outer(b, [38, 0, 0]) + np.outer(e, [-26, 0, 0])))
    turn(c, 'RightArm', deg(np.outer(a, [-30, 0, 38]) + np.outer(e, [22, 0, 0])))
    turn(c, 'RightForeArm', deg(np.outer(b, [-52, 0, 20]) + np.outer(e, [18, 0, 0])))
    turn(c, 'RightHand', deg(np.outer(b, [34, 0, 0]) + np.outer(e, [-30, 0, 0])))
    c.h[:, 2] += tr
    (lx, lz, ly), (rx, rz, ry) = st['Left'], st['Right']
    steps(c, 'Right', [(0, 0.02, rx, rz, ry), (0.15, 0.42, rx - 0.05 * m, rz + d - 0.16 * m, ry - 10), (0.62, 9, rx, rz + d, ry)], lift=0.05, roll=16)
    steps(c, 'Left', [(0, 0.20, lx, lz, ly), (0.38, 9, lx, lz + d, ly)], lift=0.03, roll=12)
    return out(extract(c, tr), marks=dict(end=T1))


def frais_crawl(sk, v=0.5, F=48, up=0.022):
    """no legs to speak of: one arm reaches, digs in, pulls; the trunk comes after it, the legs only follow. marks: the right hand is thrown forward"""
    L = m = sk.leg / 0.98
    p = Clip(sk, np.repeat(sk.rq[None], F, 0), np.repeat(sk.rp[:1], F, 0))
    c = p
    ph = 2 * np.pi * np.arange(F) / F
    u = np.arange(F) / F
    # phases: the right hand swings forward 0.42..0.62, pulls until 0.42; the left one half a cycle later
    s1 = np.sin(ph - 2 * np.pi * 0.27)
    c.h[:] = np.stack([0.05 * s1, 0.150 + 0.018 * np.cos(2 * ph - 0.8), 0.028 * np.sin(2 * ph - 1.2)], 1) * m
    turn(c, 'Hips', np.broadcast_to(deg(86, 0, 0), (F, 3)))
    W = c.fk()[1]
    roll_ = 9 * s1
    turn(c, 'Hips', deg(np.stack([0 * ph, 10 * s1, 0 * ph], 1)) * [1, 1, 1])
    fwd = np.array([0, 0, 1.0])
    turn(c, 'Hips', np.outer(np.radians(roll_), fwd))
    spine(c, deg(np.stack([-26 + 3 * np.cos(2 * ph - 0.6), -20 * s1, 0 * ph], 1)))
    turn(c, 'Spine', np.outer(np.radians(-16 * s1), fwd))
    look(c, (0, 0.62 * m, 2.2), 0.95, share=0.5)
    turn(c, 'Head', deg(np.stack([6 * np.cos(2 * ph - 1.9), 10 * np.sin(ph - 2.6), 12 + 8 * np.sin(ph - 2.2)], 1)))
    for s, x, o in (('Right', -1, 0.0), ('Left', 1, 0.5)):
        q = (u - o) % 1.0
        # planted from q = 0.62 to 1.42: goes back with the ground
        a = (q - 0.62) % 1.0
        on = a < 0.80
        z1 = 0.92 * m
        zg = z1 - v * a * F / FPS
        z2 = z1 - v * 0.80 * F / FPS
        b = np.clip((a - 0.80) / 0.20, 0, 1)
        z = np.where(on, zg, z2 + (z1 - z2) * smooth01(b))
        y = np.where(on, 0.045, 0.045 + 0.26 * np.sin(np.pi * b) ** 1.1) * m
        xx = x * np.where(on, 0.26 + 0.05 * a / 0.8, 0.31 - 0.05 * b + 0.12 * np.sin(np.pi * b)) * m
        pos = np.stack([xx, y, z], 1)
        dig = np.where(on, np.clip(a / 0.06, 0, 1), 0)
        fg = np.stack([0.10 * x * np.ones(F), np.where(on, -0.10 - 0.15 * dig, 0.35 * np.cos(np.pi * b)), np.ones(F)], 1)
        reach(c, s, pos, hand_q(fg, np.broadcast_to(np.array([0, -1.0, -0.2]), (F, 3)), s), elbow=np.array([0.80 * x, 0.45, -0.35]), clav=0.35, loop=True, stiff=0.3)
    # legs: dead weight, sliding on the inside of the knees, each one pulled when its side goes forward
    for s, x, o in (('Left', 1, 0.0), ('Right', -1, np.pi)):
        k = np.sin(ph - 2.2 + o)
        point(c, s + 'UpLeg', np.stack([x * (0.20 + 0.10 * k), -0.14 + 0.0 * ph, -0.95 + 0 * ph], 1))
        P = c.fk()[0]
        ky = np.maximum(0.075 * m, 0)
        point(c, s + 'Leg', np.stack([x * (0.04 - 0.22 * k), 0.03 + 0.0 * ph, -1.0 + 0 * ph], 1))
        point(c, s + 'Foot', np.stack([x * (0.45 + 0.1 * k), -0.20 + 0 * ph, -0.85 + 0 * ph], 1))
    c.h[:, 1] += up * m
    c.q = qcont(c.q)
    T = F / FPS
    return out(c, loop=True, speed=v, marks=dict(wind=0.40 * T, hit0=0.45 * T, hit1=0.62 * T, end=0.98 * T), hands='R')


def frais_rise(sk, T1=1.05):
    """on its back among the others. The head turns first; then it sits up in one go, pulled by the breastbone, arms and head left behind;
    gets its feet under it with one hand on the ground, unrolls, the head last"""
    L = m = sk.leg / 0.98
    k = T1 / 1.05
    F = round(1.42 * k * FPS) + 1
    T = (F - 1) / FPS
    c = track(src('standup', sk), [(0, 46), (0.12 * k, 49), (0.24 * k, 63), (0.33 * k, 78), (0.42 * k, 118), (0.52 * k, 137), (0.64 * k, 150), (0.80 * k, 163), (0.98 * k, 173), (T, 180)])
    t = c.t
    c.h[:, 0] += 0.03 * m * smooth01((t - 0.3 * k) / 0.2) * (1 - smooth01((t - 0.6 * k) / 0.3))
    p = dead_stance(sk)
    st = {s: foot_state(c, c.F - 1, s) for s in ('Left', 'Right')}
    lie = 1 - smooth01((t - 0.10 * k) / (0.20 * k))
    # dead weight on the ground: pelvis twisted, one knee fallen outwards
    turn(c, 'Hips', np.outer(np.radians(10 * lie), [0, 0, 1.0]))
    point(c, 'LeftUpLeg', norm(np.array([0.62, 0.10, 0.80])), lie)
    point(c, 'LeftLeg', norm(np.array([-0.52, -0.10, 0.85])), lie)
    point(c, 'RightUpLeg', norm(np.array([-0.16, -0.03, 1.0])), lie)
    point(c, 'RightLeg', norm(np.array([-0.10, -0.06, 1.0])), lie)
    up = smooth01((t - 0.62 * k) / (0.42 * k))
    q = hold(p, 0, F)
    a = c.copy()
    for n in ('Spine02', 'Spine01', 'Spine', 'neck', 'Head'):
        a.q[:, J[n]] = qslerp(c.q[:, J[n]], q.q[:, J[n]], up)
    c = a
    rot(c, 'torso', [(0, (4, -14, 0)), (0.10 * k, (2, -12, 0)), (0.22 * k, (-12, 0, 0)), (0.34 * k, (10, 4, 0)), (0.42 * k, (22, 4, 4)), (0.64 * k, (14, 0, 6)), (0.9 * k, (14, 0, 2)), (1.12 * k, (0, 0, 0)), (T, (0, 0, 0))])
    W = c.fk()[1]
    # the head: on one side, then looking at the sky, hanging behind the chest, thrown forward, up at last
    f = [(0, (-0.80, 0.55, -0.10)), (0.03 * k, (-0.80, 0.55, -0.10)), (0.09 * k, (0.10, 1.0, 0.10)), (0.22 * k, (0.1, 1.0, -0.25)), (0.31 * k, (0.15, 0.95, 0.35)), (0.42 * k, (0.1, -0.60, 0.80)), (0.62 * k, (0.0, -0.85, 0.5)), (0.86 * k, (0.1, -0.80, 0.6)),
         (1.04 * k, (0.0, 0.0, 1.0)), (T, (0.05, -0.12, 1.0))]
    w = norm(curve(c, f))
    for n, s in (('neck', 0.45), ('Head', 1.0)):
        W = c.fk()[1]
        now = qrot(qmul(W[:, J['Head']], qinv(sk.rw[J['Head']])), Z)
        r = qlog(qbetween(now, w))
        turn(c, n, r * s)
    turn(c, 'Head', deg(np.outer(smooth01((t - 0.8 * k) / 0.3), [0, 0, -14])))
    for s, x in (('Left', 1), ('Right', -1)):
        g = hand_key(p, s)
        gp = (g[0][0], g[0][1], g[0][2])
        if s == 'Right':                                                       # flung out, then the hand that pushes
            ks = [(0, (-0.58 * m, 0.055 * m, -0.86 * m), (-0.75, -0.05, -0.65), (0.0, 1.0, 0.0)), (0.12 * k, (-0.57 * m, 0.055 * m, -0.84 * m), (-0.8, -0.05, -0.6), (0.0, 1.0, 0.1)), (0.24 * k, (-0.46 * m, 0.07 * m, -0.86 * m), (-0.7, -0.4, -0.6), (0.3, 0.5, 0.8)),
                  (0.33 * k, (-0.36 * m, 0.09 * m, -0.80 * m), (-0.4, -0.35, -0.85), (0, -1, 0.2)), (0.50 * k, (-0.34 * m, 0.09 * m, -0.72 * m), (-0.4, -0.3, -0.85), (0, -1, 0.2)), (0.60 * k, (-0.33 * m, 0.24 * m, -0.44 * m), (-0.2, -0.95, -0.3), (0.5, 0, -0.8)),
                  (0.78 * k, (-0.30 * m, 0.34 * m, 0.12 * m), (0.0, -1.0, 0.2), (0.9, 0, 0.2)), (1.0 * k, (gp[0] - 0.02, gp[1] - 0.05, gp[2] + 0.10), (0.1, -1, 0.3), (1, 0, 0.2)), (T, *g)]
        else:                                                                  # across the belly, slides off, hangs
            ks = [(0, (0.10 * m, 0.24 * m, -0.72 * m), (-0.85, -0.05, 0.45), (0.0, -1.0, 0.0)), (0.12 * k, (0.10 * m, 0.25 * m, -0.72 * m), (-0.85, -0.05, 0.45), (0.0, -1.0, 0.0)), (0.24 * k, (0.26 * m, 0.17 * m, -0.66 * m), (0.1, -0.5, 0.6), (-0.6, -0.6, 0)),
                  (0.33 * k, (0.33 * m, 0.13 * m, -0.52 * m), (0.35, -0.6, 0.5), (-0.6, -0.6, 0)), (0.46 * k, (0.31 * m, 0.24 * m, -0.18 * m), (0.1, -0.95, 0.2), (-0.9, 0, 0)), (0.62 * k, (0.22 * m, 0.24 * m, 0.14 * m), (0.05, -1.0, 0.2), (-0.9, 0, -0.2)),
                  (0.80 * k, (0.22 * m, 0.40 * m, 0.26 * m), (0.0, -1.0, 0.1), (-1, 0, 0)), (1.0 * k, (gp[0], gp[1] - 0.05, gp[2] + 0.08), (0, -1, 0.2), (-1, 0, 0)), (T, *g)]
        claw(c, s, ks, elbow=[(0, (0.7 * x, 0.35, -0.55)), (0.3 * k, (0.8 * x, 0.35, -0.5)), (0.6 * k, (0.7 * x, 0.2, -0.6)), (T, (0.6 * x, 0.1, -0.8))])
    # feet: from the moment they carry
    w = smooth01((t - 0.36 * k) / (0.08 * k))
    for s in ('Left', 'Right'):
        x, z, y = st[s]
        steps(c, s, [(0, 9, x * 0.86, z + 0.02, y)], weight=w)
    unsink(c, -0.006)
    return out(c, marks=dict(end=T1))



def woman_idle(sk):
    """rocks on her feet with her face in her hands; one hand slides down with it and goes back up"""
    F, L = 108, sk.leg / 0.98
    p = dead_stance(sk)
    c = hold(p, 0, F)
    st = feet(p)
    a = 2 * np.pi * np.arange(F) / F
    t, T = c.t, F / FPS
    r = np.sin(2 * a)                                                           # two rocks for one gesture of the hand
    n = noise(F, 52, 5.0, loop=True)
    c.h += np.stack([0.018 * np.sin(a), -0.055 - 0.012 * np.cos(4 * a), 0.030 * r], 1) * L
    turn(c, 'Hips', deg(np.stack([5 * r, 4 * np.sin(a), 2 * np.sin(a)], 1)))
    spine(c, deg(np.stack([14 + 9 * np.sin(2 * a - 0.5), 5 * np.sin(a - 0.5), 4 * np.sin(a - 0.4)], 1)) + n * 0.35 * D2R)
    slip = bump(t, 0.9, 1.9, 2.1, 2.6)
    jerk = bump(t, 2.10, 2.16, 2.30, 2.7)
    turn(c, 'neck', deg(np.stack([6 + 5 * np.sin(2 * a - 0.9), 6 * slip - 12 * jerk, -5 * slip + 5 * jerk], 1)))
    turn(c, 'Head', deg(np.stack([8 + 5 * np.sin(2 * a - 1.2) - 5 * jerk, 8 * slip - 20 * jerk, 4 - 9 * slip + 10 * jerk], 1)) + n * 0.9 * D2R)
    P, W = c.fk()
    hq = qmul(W[:, J['Head']], qinv(sk.rw[J['Head']]))
    o = P[:, J['Head']]
    for s, x in (('Left', 1), ('Right', -1)):
        k = slip if s == 'Left' else 0.25 * slip
        fg = norm(np.stack([-0.16 * x + 0 * k, 0.95 - 0.10 * k, -0.24 + 0.22 * k], 1))
        face = np.stack([x * (0.058 + 0.012 * k), 0.075 - 0.10 * k, 0.110 - 0.01 * k], 1) * L
        pos = o + qrot(hq, face - fg * 0.09 * L) + np.roll(n, 5, 0) * 0.0025
        reach(c, s, pos, qmul(hq, hand_q(fg, np.broadcast_to(np.array([-0.35 * x, 0.1, -0.95]), (F, 3)), s)), elbow=norm(np.array([0.55 * x, -0.80, 0.30])), clav=0.35, loop=True, stiff=0.10)
    for s in st:
        steps(c, s, [(0, 99, *st[s])])
    c.q = qcont(c.q)
    return out(c, loop=True)


def dry(o):
    """hands on the ground, not in it (after the mirror: the two hands of a corpse are not the same)"""
    hands_out(o['clip'], -0.008, loop=o['loop'])
    o['clip'].q = qcont(o['clip'].q)
    return o


FRAIS = dict(scratch=frais_scratch, idle=frais_idle, walk=frais_walk, run=frais_run, claw1=frais_claw1, claw2=frais_claw2, lunge=lambda sk: dry(frais_lunge(sk)), scream=frais_scream, hurt=frais_hurt, crawl=lambda sk: dry(frais_crawl(sk)), rise=lambda sk: dry(frais_rise(sk)))
# she is lighter and quicker, everything leans the other way, and her arms stay behind her when she runs
FRAIS_F = dict(scratch=lambda sk: mirrored(frais_scratch(sk)), idle=woman_idle, walk=lambda sk: mirrored(frais_walk(sk, 0.9, 28)), run=lambda sk: mirrored(frais_run(sk, 4.9, 16, 1.0)),
               claw1=lambda sk: retime(frais_claw1(sk), 0.40, 0.13, 0.55), claw2=lambda sk: frais_claw2(sk, 0.38, 0.13, 0.55, 0.80), lunge=lambda sk: dry(mirrored(frais_lunge(sk, 0.50, 0.30, 0.90, 2.7, 84, -14))),
               scream=lambda sk: mirrored(frais_scream(sk)), hurt=lambda sk: mirrored(frais_hurt(sk, 0.50, -0.46)), crawl=lambda sk: dry(mirrored(frais_crawl(sk, 0.56, 42, 0.047))), rise=lambda sk: dry(mirrored(frais_rise(sk))))
