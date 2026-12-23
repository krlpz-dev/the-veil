"""What he does with one hand while the other one keeps hold of whatever it holds: he drinks, he eats, he binds a wound.
marks: take = the thing is in his hand, done = it has done its work, gone = his hand is empty again, end."""
from anims_src import *
from anims_wake import home, still

DOWN = (0.95, 0.1, 0.3)


def low(c, L, hang=None):
    """the right hand, and the weapon that waits in it, point towards the ground"""
    wield(c, hang or [(0, (-0.31 * L, 0.84 * L, 0.10 * L), dirs(-16, -42), (0.6, 0, 0.8))], elbow=np.array([-0.75, -0.3, -0.6]))


def lips(c, L):
    """where his mouth is (F,3)"""
    P, W = c.fk()
    return P[:, J['Head']] + qrot(W[:, J['Head']], np.array([0, 0.035, 0.115]) * L)


def at(c, t, x):
    return np.array([np.interp(t, c.t, x[:, i]) for i in range(3)])


def meets(c, ks, M, tip, w, elbow):
    """the left hand goes through its keys; while w is 1 the end of what it holds (tip: metres along it, from the palm) is at M, whatever the wrist has to do for it"""
    t = c.t
    pos, q = path(t, [(k[0], k[1]) for k in ks]), spline_q(t, [(k[0], frame_q(np.array(k[2], float), np.array(k[3], float))) for k in ks])
    for n in range(4):
        d = c.copy()
        carry(d, 'Left', pos, q, elbow=path(t, elbow))
        if n < 3:
            pos = pos + (M - blade(d, tip, 0, 'L')[0]) * w[:, None]
    c.q, c.h = d.q, d.h
    far = np.linalg.norm(M - blade(c, tip, 0, 'L')[0], axis=1)[w > 0.99]
    print('    at his lips to within %.1f cm' % (100 * far.max()))
    return c


def stand(c, p):
    for s, f in feet(p).items():
        steps(c, s, [(0, 9, *f)])


def use_drink(sk):
    """the flask comes from the belt; his head goes back, and for three swallows he sees nothing but the sky"""
    L = sk.leg / 0.98
    T = 2.1
    F = round(T * FPS) + 1
    p = home(sk)
    c = still(p, F)
    t = c.t
    gulp = sum(bump(t, a, a + 0.07, a + 0.09, a + 0.19) for a in (0.94, 1.17, 1.40))
    up = bump(t, 0.62, 0.92, 1.5, 1.8)
    c.h += np.stack([0.012 * up, -0.012 * bump(t, 0.1, 0.4, 0.5, 0.8), -0.02 * up], 1) * L
    rot(c, 'Hips', [(0, (0, 0, 0)), (0.36, (2, 8, 0)), (0.8, (-2, -4, 0)), (1.5, (-3, -4, 0)), (T, (0, 0, 0))])
    rot(c, 'torso', [(0, (0, 0, 0)), (0.36, (7, 12, -3)), (0.75, (-3, -6, 0)), (1.0, (-9, -8, 1)), (1.5, (-10, -8, 1)), (1.85, (4, -2, 0)), (T, (0, 0, 0))])
    look(c, [(0, (0, 1.4, 4)), (0.3, (0.7, 0.8, 1.2)), (0.62, (0.3, 1.2, 1.6)), (0.95, (0.35, 2.7, 1.7)), (1.5, (0.35, 3.0, 1.5)), (1.8, (0, 0.9, 2.2)), (T, (0, 1.4, 4))], share=0.25)
    turn(c, 'Head', np.outer(gulp, [5, 0, 0]) * D2R)
    low(c, L)
    M = lips(c, L)
    g = hand_key(p, 'Left')[0]
    k = lambda q, d, n: (q, at(c, q, M) + np.array(d) * L, n, (0.2, 0, -1))
    meets(c, [(0, g, (0.1, 0.5, 0.85), (1, 0, 0)), (0.28, (0.235 * L, 1.02 * L, -0.03 * L), (0.15, 0.95, 0.25), (1, 0, 0)), (0.40, (0.235 * L, 1.03 * L, -0.02 * L), (0.12, 0.98, 0.15), (1, 0, 0)),
              (0.60, (0.27 * L, 1.22 * L, 0.24 * L), (-0.1, 0.98, 0.1), (0.8, 0, -0.6)), k(0.82, (0.115, -0.075, 0.155), (-0.35, 0.42, -0.84)), k(1.0, (0.115, 0.03, 0.175), (-0.35, -0.18, -0.92)), k(1.48, (0.115, 0.075, 0.165), (-0.35, -0.42, -0.84)),
              (1.72, (0.31 * L, 1.12 * L, 0.28 * L), (-0.1, 0.95, 0.2), (0.8, 0, -0.6)), (1.9, (0.27 * L, 0.98 * L, 0.05 * L), (0.1, 0.8, 0.5), (1, 0, 0)), (T, g, (0.1, 0.5, 0.85), (1, 0, 0))],
          M, 0.112, bump(t, 0.60, 0.82, 1.48, 1.68), [(0, (0.5, -0.2, -0.8)), (0.3, (0.6, 0.1, -0.8)), (0.7, (0.9, -0.5, 0.0)), (1.0, (0.95, 0.05, 0.1)), (1.5, (0.95, 0.12, 0.1)), (1.8, (0.7, -0.3, -0.5)), (T, (0.5, -0.2, -0.8))])
    stand(c, p)
    return out(c, marks=dict(take=0.40, done=1.55, gone=1.80, end=T))


def use_eat(sk):
    """a handful, pushed in with the palm; he chews with his chin down and his eyes up"""
    L = sk.leg / 0.98
    T = 1.5
    F = round(T * FPS) + 1
    p = home(sk)
    c = still(p, F)
    t = c.t
    chew = np.sin((t - 0.62) * 2 * np.pi * 3.6) * bump(t, 0.6, 0.7, 1.05, 1.25)
    rot(c, 'Hips', [(0, (0, 0, 0)), (0.28, (3, 8, 0)), (0.6, (2, -3, 0)), (T, (0, 0, 0))])
    rot(c, 'torso', [(0, (0, 0, 0)), (0.28, (8, 12, -3)), (0.55, (9, -6, 0)), (1.0, (10, -4, 0)), (T, (0, 0, 0))])
    c.h[:, 1] -= 0.018 * bump(t, 0.1, 0.4, 1.0, 1.4) * L
    look(c, [(0, (0, 1.4, 4)), (0.26, (0.6, 0.8, 1.3)), (0.5, (0.1, 1.1, 2.0)), (0.8, (-0.7, 1.2, 2.6)), (1.05, (0.6, 1.25, 2.6)), (T, (0, 1.4, 4))], share=0.25)
    turn(c, 'Head', np.outer(chew, [3.2, 0.8, 0]) * D2R)
    low(c, L)
    M = lips(c, L)
    g = hand_key(p, 'Left')[0]
    k = lambda q, d, n: (q, at(c, q, M) + np.array(d) * L, n, (0.2, 0, -1))
    meets(c, [(0, g, (0.1, 0.5, 0.85), (1, 0, 0)), (0.24, (0.235 * L, 1.02 * L, -0.03 * L), (0.15, 0.95, 0.25), (1, 0, 0)), (0.34, (0.235 * L, 1.03 * L, -0.02 * L), (0.12, 0.98, 0.15), (1, 0, 0)),
              k(0.56, (0.105, -0.09, 0.13), (-0.45, 0.80, -0.40)), k(0.68, (0.085, -0.055, 0.085), (-0.60, 0.55, -0.58)), k(0.80, (0.10, -0.10, 0.12), (-0.5, 0.75, -0.42)), (1.06, (0.27 * L, 1.10 * L, 0.24 * L), (-0.1, 0.9, 0.3), (0.8, 0, -0.6)), (T, g, (0.1, 0.5, 0.85), (1, 0, 0))],
          M, 0.05, bump(t, 0.40, 0.56, 0.78, 0.94), [(0, (0.5, -0.2, -0.8)), (0.26, (0.6, 0.1, -0.8)), (0.58, (0.9, -0.55, 0.1)), (0.85, (0.9, -0.55, 0.1)), (T, (0.5, -0.2, -0.8))])
    stand(c, p)
    return out(c, marks=dict(take=0.34, done=1.1, gone=0.84, end=T))


def use_bind(sk):
    """one knee on the ground, his weight on what he holds; the strip goes three times round his thigh, and he pulls it tight"""
    L = sk.leg / 0.98
    T = 2.85
    F = round(T * FPS) + 1
    p = home(sk)
    q = hold(src('kneel', sk), 34, 1)
    q.h[:, 1] -= 0.01
    a, b = feet(p), feet(q)
    q.h += np.array([a['Left'][0] - b['Left'][0], 0, a['Left'][1] - b['Left'][1]])                       # the front foot does not move
    b = feet(q)
    heel = float(np.degrees(foot_track(q, 'Right')[2][0]))
    c = still(p, F)
    t = c.t
    down = smooth01(t / 0.46) * (1 - smooth01((t - 2.22) / 0.52))
    c = blend(c, still(q, F), down)
    turns = 3
    t0, t1 = 0.78, 1.92
    ph = 2 * np.pi * turns * np.clip((t - t0) / (t1 - t0), 0, 1)
    busy = bump(t, 0.4, 0.75, 2.0, 2.3)
    spine(c, np.stack([(-19 + 2.4 * np.sin(ph)) * busy, 9 * busy + 3.0 * np.cos(ph) * busy, -4 * busy], 1) * D2R)
    P = c.fk()[0]
    hip, knee = P[:, J['LeftUpLeg']], P[:, J['LeftLeg']]
    mid, ax = hip * 0.42 + knee * 0.58, norm(knee - hip)
    look(c, [(0, (0, 1.4, 4)), (0.4, (0.4, 0.6, 1.0)), (0.7, tuple(at(c, 1.2, mid) + [0.1, 0, 0.35])), (1.25, tuple(at(c, 1.2, mid) + [0.1, 0, 0.35])), (1.5, (0.1, 1.0, 2.4)), (1.75, tuple(at(c, 1.6, mid) + [0.1, 0, 0.3])), (2.0, tuple(at(c, 1.9, mid) + [0.1, 0.1, 0.4])), (2.3, (0, 0.9, 2.2)), (T, (0, 1.4, 4))], share=0.3, limit=38)
    plant = (0.02, -1, 0.05)
    low(c, L, [(0, (-0.31 * L, 0.84 * L, 0.10 * L), dirs(-16, -42), (0.6, 0, 0.8)), (0.42, (-0.36 * L, 0.80 * L, 0.36 * L), plant, DOWN), (2.22, (-0.36 * L, 0.80 * L, 0.36 * L), plant, DOWN), (2.72, (-0.31 * L, 0.84 * L, 0.10 * L), dirs(-16, -42), (0.6, 0, 0.8)), (T, (-0.31 * L, 0.84 * L, 0.10 * L), dirs(-16, -42), (0.6, 0, 0.8))])
    # round the thigh: u outwards, v up from it
    u = norm(np.cross(ax, np.array([0, 1.0, 0])) * -1)
    u = np.where((u[:, :1] < 0), -u, u)
    v = norm(np.cross(u, ax) * 1.0)
    v = np.where((v[:, 1:2] < 0), -v, v)
    r = 0.165 * L
    ring = mid + (u * np.cos(ph)[:, None] + v * np.sin(ph)[:, None]) * r + ax * (0.05 * np.cos(ph / turns / 2))[:, None] * L
    g = hand_key(p, 'Left')[0]
    belt = lambda s: at(c, s, c.h) + np.array([0.20, 0.05, 0.02]) * L
    ks = [(0, g), (0.26, belt(0.26)), (0.42, belt(0.42)), (t0, at(c, t0, ring)), (t1, at(c, t1, ring)), (2.08, at(c, 2.08, ring) + np.array([0.13, 0.17, 0.06]) * L), (2.40, belt(2.40) + np.array([0.06, 0.02, 0.12]) * L), (T, g)]
    w = bump(t, t0 - 0.06, t0 + 0.02, t1 - 0.02, t1 + 0.06)[:, None]
    pos = path(t, ks) * (1 - w) + ring * w
    X_ = np.array([1.0, 0, 0])
    turnq = spline_q(t, [(s, frame_q(np.array(d), X_)) for s, d in ((0, (0.1, 0.5, 0.85)), (0.42, (0.12, 0.98, 0.15)), (t0, (0.2, 0.3, 0.93)), (t1, (0.2, 0.3, 0.93)), (T, (0.1, 0.5, 0.85)))])
    carry(c, 'Left', pos, turnq, elbow=np.array([0.85, 0.05, -0.5]))
    steps(c, 'Left', [(0, 9, *a['Left'])])
    steps(c, 'Right', [(0, 0.10, *a['Right']), (0.40, 2.26, *b['Right'], heel), (2.60, 9, *a['Right'])], lift=0.05)
    return out(c, marks=dict(take=0.42, done=2.1, gone=2.06, end=T))


USE = dict(use_drink=use_drink, use_eat=use_eat, use_bind=use_bind)
