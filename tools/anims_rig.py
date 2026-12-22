"""Hand correction on top of motion data: planted feet and steps, blade steering, hands on a shaft, root motion, marks.

Character space: +Z forward, +X its left, +Y up. Rotation vectors in degrees through deg():
  x > 0 bends forward, y > 0 turns to its left, z > 0 leans to its right.
"""
import numpy as np
from anims_lib import *

D2R = np.pi / 180


def deg(*v):
    return np.array(v if len(v) > 1 else v[0], float) * D2R


def curve(clip, ks, kind='pchip'):
    """keys [(t, value)] over the clip; vectors in degrees become radians through rot()"""
    return keys(clip.t, ks, kind)


def rot(clip, joint, ks, kind='pchip'):
    """adds keyed rotations (degrees, character space) to a joint; joint 'torso' spreads over the spine"""
    r = curve(clip, ks, kind) * D2R
    return spine(clip, r) if joint == 'torso' else turn(clip, joint, r)


def move(clip, ks, kind='pchip'):
    """adds keyed offsets (metres) to the hips"""
    clip.h = clip.h + curve(clip, ks, kind)
    return clip


# ---------------------------------------------------------------- feet
def foot_geo(sk, side):
    A, T = sk.rp[J[side + 'Foot']], sk.rp[J[side + 'ToeBase']]
    d = (T - A) * [1, 0, 1]
    d = d / np.linalg.norm(d)
    pts = np.concatenate([sk.rp[j] + qrot(sk.rw[j], p) for j, p in sk.soles()[side]])
    along = (pts - A) @ d
    B = np.array([T[0], 0, T[2]])
    H = A * [1, 0, 1] + d * max(along.min() * 0.8, -0.09)
    return dict(A=A, B=B, H=H, d=d, yaw=np.arctan2(d[0], d[2]), n=np.cross(Y, d), toe=max(float(along.max() - (B - A) @ d), 0.03))


def solve_foot(clip, side, ball, yaw, pitch, knee=None, reach=0.988, weight=1.0, auto=True):
    """ball (F,3): point under the toes' joint, y = height of the sole; yaw, pitch in radians (heel up > 0).
    The heel leaves the ground by itself when the leg is too short."""
    sk, g = clip.sk, foot_geo(clip.sk, side)
    F = clip.F
    ball, yaw, pitch = np.broadcast_to(np.asarray(ball, float), (F, 3)), np.broadcast_to(np.asarray(yaw, float), (F,)), np.broadcast_to(np.asarray(pitch, float), (F,)).copy()
    R = qaxis(Y, yaw - g['yaw'])
    n = qrot(R, g['n'])

    def ankle(th):
        Q = qexp(n * th[:, None])
        up = ball + qrot(qmul(Q, R), g['A'] - g['B'])
        hp = ball + qrot(R, g['H'] - g['B'])
        dn = hp + qrot(qmul(Q, R), g['A'] - g['H'])
        return np.where(th[:, None] >= 0, up, dn)
    P, W = clip.fk()
    hip = P[:, J[side + 'UpLeg']]
    Lm = (sk.thigh[side] + sk.shin[side]) * reach
    if auto:
        lo, hi = pitch.copy(), np.maximum(pitch, 75 * D2R)
        fw = np.stack([np.sin(yaw), 0 * yaw, np.cos(yaw)], 1)
        behind = ((ball - hip) * fw).sum(1) < 0.10
        bad = (np.linalg.norm(ankle(lo) - hip, axis=1) > Lm) & (behind | (ball[:, 1] > 0.02))
        for _ in range(14):
            m = (lo + hi) / 2
            far = np.linalg.norm(ankle(m) - hip, axis=1) > Lm
            lo, hi = np.where(far, m, lo), np.where(far, hi, m)
        pitch = np.where(bad, np.maximum(pitch, hi), pitch)
        if bad.any():
            pitch = np.maximum(pitch, lowpass(pitch, 1.0))
    a = ankle(pitch)
    hy = yaw_of(clip)
    if knee is None:
        ky = hy + wrap(yaw - hy) * 0.7
    else:
        ky = np.broadcast_to(np.asarray(knee, float), (F,))
    # sitting or crouching with the foot in front: the knee goes up, not only forward
    ahead = ((a - hip) * np.stack([np.sin(ky), np.zeros(F), np.cos(ky)], 1)).sum(1) / Lm
    pole = np.stack([np.sin(ky), np.clip(ahead * 2, 0, 1), np.cos(ky)], 1)
    ik_leg(clip, side, a, pole=pole, weight=weight)
    Q = qexp(n * pitch[:, None])
    set_rot(clip, side + 'Foot', qmul(qmul(Q, R), sk.rw[J[side + 'Foot']]), weight)
    # toes stay flat under a raised heel while the ball is on the ground, and trail in the air
    air = smooth01(ball[:, 1] / 0.06)
    k = np.where(pitch > 0, 0.02 + 0.63 * air, 1.0)
    tip = np.arcsin(np.clip((ball[:, 1] + 0.012) / g['toe'], 0, 1))              # and never go through it
    Qt = qexp(n * np.minimum(pitch * k, tip)[:, None])
    set_rot(clip, side + 'ToeBase', qmul(qmul(Qt, R), sk.rw[J[side + 'ToeBase']]), weight)
    return clip


def in_reach(clip, side, ball, yaw, pitch, air, k=0.975):
    """a foot in the air (mask) does not go further in front of the hip than the leg can follow"""
    g, sk = foot_geo(clip.sk, side), clip.sk
    R = qaxis(Y, yaw - g['yaw'])
    d = ball + qrot(qmul(qexp(qrot(R, g['n']) * pitch[:, None]), R), g['A'] - g['B']) - clip.fk()[0][:, J[side + 'UpLeg']]
    far = np.sqrt(np.maximum(((sk.thigh[side] + sk.shin[side]) * k) ** 2 - d[:, 1] ** 2, 0.01))
    h = np.linalg.norm(d[:, [0, 2]], axis=1)
    s = np.where(air & (d[:, 2] > 0) & (h > far), far / np.maximum(h, 1e-6), 1.0)
    ball = ball.copy()
    ball[:, [0, 2]] += d[:, [0, 2]] * (s - 1)[:, None]
    return ball


def wrap(a):
    return (np.asarray(a) + np.pi) % (2 * np.pi) - np.pi


def yaw_of(clip, joint='Hips'):
    """heading of a joint (radians)"""
    j = J[joint]
    W = clip.fk()[1][:, j]
    f = qrot(qmul(W, qinv(clip.sk.rw[j])), Z)
    return np.unwrap(np.arctan2(f[:, 0], f[:, 2]))


def trail(clip, side, at, yaw, y=0.0, stay=False, up=62, reach=0.985, pivot=0.6):
    """a foot left behind by the body: it turns on its ball towards the front, the heel comes up, then it is dragged, so that its toes
    stay on the ground. at: where it wants to be (x, z); stay: once turned or dragged it remains so.
    Returns the path (x, z), the heading and how high the heel must be (radians)"""
    sk, g = clip.sk, foot_geo(clip.sk, side)
    F = clip.F
    at, yaw, y = np.broadcast_to(np.asarray(at, float), (F, 2)), np.broadcast_to(np.asarray(yaw, float), (F,)), np.broadcast_to(np.asarray(y, float), (F,))
    hip, L = clip.fk()[0][:, J[side + 'UpLeg']], (sk.thigh[side] + sk.shin[side]) * reach
    grid = np.linspace(0, up, 12)

    def leg(k):
        """ankle from the ball (heel, frame, 2) and how far it may be from the hip, for a foot turned by k"""
        r = qaxis(Y, yaw * (1 - pivot * k) - g['yaw'])
        a = np.array([qrot(qmul(qexp(qrot(r, g['n']) * (h * D2R)), r), g['A'] - g['B']) for h in grid]) - hip
        return a[..., [0, 2]], np.sqrt(np.maximum(L ** 2 - (y + a[..., 1]) ** 2, 0.003))

    def over(c, a, far):
        d = c + a
        n = np.hypot(d[..., 0], d[..., 1])
        return np.where(d[..., 1] < 0, n - far, -1.0), d, n
    k = np.zeros(F)
    if stay:
        a, far = leg(k)
        k = np.clip((over(at, a, far)[0][:3].min(0) + 0.03) / 0.10, 0, 1)      # it starts to turn just before the leg is too short
        k = np.clip(lowpass(np.maximum.accumulate(k), 1.2), 0, 1)
    a, far = leg(k)
    o, h, c = np.zeros((F, 2)), np.zeros(F), at[0]
    for f in range(F):
        c = c if stay else at[f]
        e, d, n = over(c, a[:, f], far[:, f])
        if e.min() > 0:
            i = e.argmin()
            c, h[f] = c - d[i] * (1 - far[i, f] / n[i]), grid[i]
        else:
            i = int(np.argmax(e <= 0))
            h[f] = grid[i] if i == 0 else grid[i - 1] + (grid[i] - grid[i - 1]) * e[i - 1] / (e[i - 1] - e[i])
        o[f] = c
    return o, yaw * (1 - pivot * k), np.maximum(h, lowpass(h, 1.0)) * D2R


def steps(clip, side, plants, lift=0.07, roll=32, heel=-14, pre=0.09, knee=None, weight=1.0, reach=0.988):
    """plants: [(t0, t1, x, z, yaw degrees[, pitch degrees])] where the ball of the foot rests (metres from the root);
    between two plants the foot travels: heel off first, highest early, lands on the heel when it goes forward.
    When the body goes too far ahead of a planted foot, the foot turns on its ball, then is
    dragged on its toes, and stays where it was left."""
    t = clip.t
    F = clip.F
    b, yw, pt, air = np.zeros((F, 3)), np.zeros(F), np.zeros(F), np.zeros(F, bool)
    pl = [tuple(p) + (0,) * (6 - len(p)) for p in plants]
    left = []
    for i, p in enumerate(pl):
        m = (t >= p[0] - 1e-9) & (t <= p[1] + 1e-9)
        if i == 0:
            m |= t < p[0]
        if i == len(pl) - 1:
            m |= t > p[1]
        b[m], yw[m], pt[m] = [p[2], 0, p[3]], p[4] * D2R, p[5] * D2R
        if i < len(pl) - 1 and m.any():
            k = np.where(m)[0]
            o, yw[m], h = trail(cut(clip, k[0], k[-1]), side, (p[2], p[3]), p[4] * D2R, stay=True)
            pt[m] = np.maximum(pt[m], h)
            b[m] = o[:, [0, 0, 1]] * [1, 0, 1]
        left.append((b[m][-1], yw[m][-1]) if m.any() else (np.array([p[2], 0, p[3]]), p[4] * D2R))
    for i, (p, n) in enumerate(zip(pl[:-1], pl[1:])):
        a, c = p[1], n[0]
        m = (t > a) & (t < c)
        air |= m
        s = (t[m] - a) / (c - a)
        e = s * s * s * (s * (6 * s - 15) + 10) * 0.6 + smooth01(s) * 0.4
        d = np.array([n[2], 0, n[3]]) - left[i][0]
        b[m] = left[i][0] + d * e[:, None]
        dist = np.linalg.norm(d)
        b[m, 1] = lift * min(1, 0.45 + dist * 0.9) * np.sin(np.pi * s ** 0.8) ** 1.2
        yw[m] = left[i][1] + (n[4] * D2R - left[i][1]) * smooth01(s)
        b[m] = np.insert(trail(clip, side, b[:, [0, 2]], yw, b[:, 1])[0][m], 1, b[m, 1], 1)
        fw = np.sign(d @ np.array([np.sin(n[4] * D2R), 0, np.cos(n[4] * D2R)])) if dist > 0.12 else 0
        up, dn = (roll, heel) if fw >= 0 else (roll * 0.5, 8)
        up, dn = up * min(1, 0.3 + dist), dn * min(1, dist * 1.6)
        pt[m] = np.interp(s, [0, 0.25, 0.75, 1], [p[5] + up * 0.8, up, dn, n[5] + dn * 0.6]) * D2R
        q = (t > a - pre) & (t <= a)
        pt[q] = np.maximum(pt[q], up * 0.8 * D2R * smooth01((t[q] - a + pre) / pre))
        q = (t >= c) & (t < c + 0.07)
        pt[q] += dn * 0.6 * D2R * (1 - smooth01((t[q] - c) / 0.07))
    b = in_reach(clip, side, b, yw, pt, air)
    return solve_foot(clip, side, b, yw, pt, knee=None if knee is None else keys(t, knee) * D2R, weight=weight, reach=reach)


# ---------------------------------------------------------------- blade
def shoulder(clip, hand='R'):
    return clip.fk()[0][:, J['RightArm' if hand == 'R' else 'LeftArm']]


def steer(clip, target, weight, hand='R', y1=0.92, joint=None):
    """turns the arm at the shoulder so that the tip points at `target` (F,3) (seen from the shoulder)"""
    joint = joint or ('RightArm' if hand == 'R' else 'LeftArm')
    a, b, _ = blade(clip, 0.0, y1, hand)
    s = clip.fk()[0][:, J[joint]]
    r = qlog(qbetween(b - s, np.asarray(target, float) - s))
    return turn(clip, joint, r * np.broadcast_to(np.asarray(weight, float), (clip.F,))[:, None])


def aim(clip, direction, weight, hand='R', edge=None):
    """turns the hand so that the blade points along `direction` (F,3); optional edge direction (rolls the forearm)"""
    j = 'RightHand' if hand == 'R' else 'LeftHand'
    a, b, e = blade(clip, 0.0, 1.0, hand)
    w = np.broadcast_to(np.asarray(weight, float), (clip.F,))[:, None]
    r = qbetween(b - a, np.broadcast_to(np.asarray(direction, float), (clip.F, 3)))
    turn(clip, j, qlog(r) * w)
    if edge is not None:
        a, b, e = blade(clip, 0.0, 1.0, hand)
        d = norm(b - a)
        v = np.broadcast_to(np.asarray(edge, float), (clip.F, 3))
        v = norm(v - (v * d).sum(1, keepdims=True) * d)
        ang = np.arctan2((np.cross(e, v) * d).sum(1), (e * v).sum(1))
        ang = np.where(ang > np.pi / 2, ang - np.pi, np.where(ang < -np.pi / 2, ang + np.pi, ang))       # both edges cut
        turn(clip, j, d * (np.unwrap(ang * 2) / 2)[:, None] * w)
    return clip


def hand_to(clip, side, pos, weight=1.0, elbow=None):
    """puts a wrist at pos (F,3); elbow: direction it points to"""
    return ik_arm(clip, side, pos, weight=weight, pole=elbow, stretch=0.985)


def second_hand(clip, along, weight=1.0, lead='R', elbow=None, loop=False):
    """the other hand holds the shaft `along` metres from the main grip (negative: towards the pommel), palm on the wood"""
    o = 'L' if lead == 'R' else 'R'
    side = 'Left' if o == 'L' else 'Right'
    a, b, e = blade(clip, 0.0, 1.0, lead)
    d = norm(b - a)
    gp, gq = grip_of(clip.sk, o)
    w = np.broadcast_to(np.asarray(weight, float), (clip.F,))
    grip = a + d * np.broadcast_to(np.asarray(along, float), (clip.F,))[:, None]
    base = frame_q(d, e)
    if elbow is None:
        elbow = np.array([0.75 if side == 'Left' else -0.75, -0.55, -0.35])
    elif isinstance(elbow, list):
        elbow = path(clip.t, elbow)

    def hand(r):
        wr = qmul(qmul(qaxis(d, np.broadcast_to(np.asarray(r, float) * D2R, (clip.F,))), base), qinv(gq))
        return grip - qrot(wr, gp), wr
    old = clip.fk()[1][:, J[side + 'Hand']]
    r, pole = settle(clip, side, hand, elbow, w, np.arange(-180, 180, 15), lambda r: 0.0, loop, swivels=(-60, -30, 0, 30, 60))
    pos, wr = hand(r)
    hand_to(clip, side, pos, w, pole(pos))
    set_rot(clip, side + 'Hand', qslerp(old, wr, w))
    return untwist(clip, side)


# ---------------------------------------------------------------- root and marks
def extract(clip, travel=None, sigma=2.5):
    """takes the forward motion out of the hips and keeps it as `travel` (metres per frame, starts at 0)"""
    if travel is None:
        travel = lowpass(clip.h[:, 2], sigma)
        travel = np.maximum.accumulate(travel - travel[0])
    clip.travel = np.asarray(travel, float) - travel[0]
    clip.h = clip.h - np.outer(clip.travel, Z)
    return clip


def arc(clip, y0=0.12, y1=0.92, hand='R'):
    """path of the blade in the body's space plus travel: heights, reach, yaw and speed per frame"""
    a, b, e = blade(clip, y0, y1, hand)
    off = np.outer(clip.travel, Z)
    m = (a + b) / 2
    v = np.linalg.norm(np.gradient(b + off, axis=0), axis=1) * FPS
    c = np.array([0, 0, 0.0])
    yaw = np.degrees(np.unwrap(np.arctan2(b[:, 0] - c[0], b[:, 2] - c[2])))
    dirn = norm(b - a)
    vel = norm(np.gradient(m + off, axis=0))
    flat = np.degrees(np.arcsin(np.clip(np.abs((np.cross(dirn, vel) * np.cross(dirn, e)).sum(1)), 0, 1)))
    return dict(tip=b, mid=m, guard=a, tip_y=b[:, 1], mid_y=m[:, 1], reach=np.hypot(b[:, 0], b[:, 2]), speed=v, yaw=yaw, edge=flat)


def describe(clip, i0, i1, y0=0.12, y1=0.92, hand='R'):
    r = arc(clip, y0, y1, hand)
    s = slice(i0, i1 + 1)
    return 'tip y %.2f..%.2f mid y %.2f..%.2f reach %.2f..%.2f yaw %.0f..%.0f peak %.1f m/s edge %.0f' % (
        r['tip_y'][s].min(), r['tip_y'][s].max(), r['mid_y'][s].min(), r['mid_y'][s].max(), r['reach'][s].min(), r['reach'][s].max(),
        r['yaw'][i0], r['yaw'][i1], r['speed'].max(), r['edge'][s].mean())


# ---------------------------------------------------------------- life
def noise(F, seed, hz, loop=False, dims=3):
    """smooth random curve, unit deviation, fixed seed; hz: how fast it wanders"""
    g = np.random.default_rng(seed)
    x = g.standard_normal((F, dims))
    s = FPS / (2 * np.pi * max(hz, 1e-3)) * 1.4
    x = lowpass(x, s, loop)
    x = x - x.mean(0)
    return x / np.maximum(x.std(0), 1e-9)


def delay(clip, joint, frames, loop=False):
    """a joint lives `frames` later than the rest of the body"""
    j = J[joint]
    f = np.arange(clip.F) - frames
    if loop:
        i = np.floor(f).astype(int)
        clip.q[:, j] = qslerp(clip.q[i % clip.F, j], clip.q[(i + 1) % clip.F, j], f - i)
    else:
        f = np.clip(f, 0, clip.F - 1)
        i = np.minimum(f.astype(int), clip.F - 2)
        clip.q[:, j] = qslerp(clip.q[i, j], clip.q[i + 1, j], f - i)
    clip.q[:, j] = qcont(clip.q[:, j])
    return clip


def calm(clip, joint, k, loop=False):
    """scales the movement of a joint round its own mean (k < 1 stills it, k > 1 exaggerates)"""
    j = J[joint]
    q = qcont(clip.q[:, j])
    m = norm(q.mean(0))
    clip.q[:, j] = qcont(qmul(m, qexp(qlog(qmul(qinv(m), q)) * np.broadcast_to(np.asarray(k, float), (clip.F,))[:, None])))
    return clip


def ratchet(clip, joints, step, window=None, rest=0.55):
    """rusted joints: a turning joint holds, then catches up with the movement in small jerks of `step` degrees (weight by window)"""
    t = clip.t
    w = np.ones(clip.F) if window is None else bump(t, window[0], window[0] + 0.08, window[1] - 0.08, window[1])
    for n in joints:
        j = J[n]
        q = qcont(clip.q[:, j])
        a = np.concatenate([[0], np.cumsum(np.degrees(np.linalg.norm(qlog(qmul(qinv(q[:-1]), q[1:])), axis=1)))])
        if a[-1] < step:
            continue
        a = a + np.arange(clip.F) * 1e-4
        k = np.floor(a / step)
        late = (k + smooth01((a / step - k - rest) / (1 - rest))) * step
        f = np.interp(late, a, np.arange(clip.F))
        i = np.minimum(f.astype(int), clip.F - 2)
        clip.q[:, j] = qslerp(q, qslerp(q[i], q[i + 1], f - i), w)
    return clip


def close_loop(clip, over=None):
    """makes frame F follow into frame 0: the seam error is spread over the clip, the last frame is not repeated"""
    F = clip.F
    k = np.linspace(0, 1, F)
    k = k * k * (3 - 2 * k) if over is None else smooth01((np.arange(F) - (F - 1 - over)) / over)
    e = qlog(qmul(qinv(clip.q[-1]), clip.q[0]))
    clip.q = qcont(qmul(clip.q, qexp(e[None] * k[:, None, None])))
    dh = clip.h[0] - clip.h[-1]
    clip.h = clip.h + dh * k[:, None]
    return cut(clip, 0, F - 2)


def seam(clip):
    """largest jump of joint rotation and velocity across the loop (degrees, degrees per frame), and of the hips (mm)"""
    a = np.degrees(np.linalg.norm(qlog(qmul(qinv(clip.q[-1]), clip.q[0])), axis=-1))
    v = np.degrees(np.linalg.norm(qlog(qmul(qinv(clip.q[:-1]), clip.q[1:])), axis=-1))
    return float((a - np.median(v, 0)).max()), float(a.max()), float(v.max()), float(np.linalg.norm(clip.h[0] - clip.h[-1]) * 1000)


def wrap_sample(clip, phase):
    """a looped clip (last frame not repeated) at phases in cycles"""
    f = (np.asarray(phase, float) % 1) * clip.F
    i = np.floor(f).astype(int) % clip.F
    k = (i + 1) % clip.F
    u = f - np.floor(f)
    return Clip(clip.sk, qcont(qslerp(clip.q[i], clip.q[k], np.repeat(u[:, None], 24, 1))), clip.h[i] + (clip.h[k] - clip.h[i]) * u[:, None])


def ground_speed(clip, high=0.035):
    """speed at which the planted foot moves back in a locomotion loop played in place (m/s)"""
    v, n = [], []
    for side in ('Left', 'Right'):
        p = sole_points(clip, side)
        y = p[..., 1]
        i = y.argmin(1)
        q = p[np.arange(clip.F), i]
        nx = np.roll(p, -1, 0)[np.arange(clip.F), i]
        ny = np.roll(y, -1, 0)[np.arange(clip.F), i]
        s = (q[:, 2] - nx[:, 2]) * FPS
        ok = (y.min(1) < high) & (ny < high)
        v += list(s[ok])
    v = np.array(v)
    return (float(np.median(v)), float(v.std())) if len(v) else (0.0, 0.0)


# ---------------------------------------------------------------- building blocks for authored moves
def hold(clip, f, F):
    """one pose for F frames"""
    i = np.full(F, f)
    c = Clip(clip.sk, clip.q[i], clip.h[i])
    c.h[:, [0, 2]] -= c.h[0, [0, 2]]
    return c


def track(clip, pairs):
    """re-timed source: pairs (time s, source frame)"""
    return warp(clip, [(t, f / FPS) for t, f in pairs])


def fit(clip, F):
    """same length for blending: cut or hold the last frame"""
    i = np.minimum(np.arange(F), clip.F - 1)
    return Clip(clip.sk, clip.q[i], clip.h[i], clip.travel[i])


def foot_state(clip, f, side):
    """ball position, heading (degrees) of a foot in a given frame"""
    g = foot_geo(clip.sk, side)
    P, W = clip.fk()
    w = W[f, J[side + 'Foot']]
    r = qmul(w, qinv(clip.sk.rw[J[side + 'Foot']]))
    d = qrot(r, g['d'])
    b = P[f, J[side + 'Foot']] + qrot(r, g['B'] - g['A'])
    return float(b[0]), float(b[2]), float(np.degrees(np.arctan2(d[0], d[2])))


def feet(clip, f=0):
    return {s: foot_state(clip, f, s) for s in ('Left', 'Right')}


def grip_key(clip, f=0, hand='R'):
    """(wrist, blade direction, plane normal) of a pose, to start or end a wield() from it"""
    P, W = clip.fk()
    j = J['RightHand' if hand == 'R' else 'LeftHand']
    q = qmul(W[f, j], grip_of(clip.sk, hand)[1])
    return P[f, j], qrot(q, Y), qrot(q, Z)


def hand_key(clip, side, f=0):
    """(wrist, fingers, palm) of a pose, to start or end a claw() from it"""
    P, W = clip.fk()
    j = J[side + 'Hand']
    return P[f, j], qrot(W[f, j], Y), qrot(W[f, j], X) * (-1 if side == 'Right' else 1)


def level(clip, want, window, joints=(('Spine', 0.35), ('RightArm', 0.65)), y=(0.12, 0.92), hand='R', keep=0.15, fade=0.12, verbose=False):
    """turns the arm (and a little the chest) by one constant rotation during `window` (t0, t1) so that the tip passes
    at the wanted heights: want = [(yaw degrees, tip height)]. The gesture itself does not change."""
    from scipy.optimize import least_squares
    t = clip.t
    w = bump(t, window[0] - fade, window[0], window[1], window[1] + fade)
    i = np.where((t >= window[0] - 1e-6) & (t <= window[1] + 1e-6))[0]
    sub = Clip(clip.sk, clip.q[i], clip.h[i])
    wy, wh = np.array(want, float).T

    def apply(c, r, k):
        for n, s in joints:
            turn(c, n, np.outer(k, r) * s)
        return c

    def err(r):
        a, b, _ = blade(apply(sub.copy(), r, np.ones(len(i))), y[0], y[1], hand)
        yaw = np.degrees(np.unwrap(np.arctan2(b[:, 0], b[:, 2])))
        yaw -= 360 * np.round(np.median(yaw) / 360)
        o = np.argsort(wy)
        k = np.exp(-(np.maximum(0, np.abs(yaw - np.clip(yaw, wy.min(), wy.max())) / 25)) ** 2)
        return np.concatenate([(b[:, 1] - np.interp(yaw, wy[o], wh[o])) * k, r * keep * [1, 8, 1]])
    s = least_squares(err, np.zeros(3), method='lm')
    if verbose:
        print('   level: rotation', np.degrees(s.x).round(0), 'rms %.3f' % np.sqrt((err(s.x)[:-3] ** 2).mean()))
    return apply(clip, s.x, w)


def reach_out(clip, ks, hand='R'):
    """extra metres of arm along shoulder -> hand (keys), limited by the arm's length"""
    side = 'Right' if hand == 'R' else 'Left'
    P = clip.fk()[0]
    s, h = P[:, J[side + 'Arm']], P[:, J[side + 'Hand']]
    return hand_to(clip, side, h + norm(h - s) * curve(clip, ks)[:, None])


# ---------------------------------------------------------------- hands driven by the weapon
def spline_q(t, ks):
    """rotation keys [(t, quat)] -> smooth quaternions (cubic in the rotation vector between neighbours)"""
    from scipy.spatial.transform import Rotation, RotationSpline
    k = np.array([a for a, _ in ks], float)
    q = qcont(np.array([b for _, b in ks], float))
    tt = np.clip(t, k[0], k[-1])
    if len(k) == 1:
        return np.repeat(q, len(tt), 0)
    if len(k) == 2:
        u = smooth01((tt - k[0]) / (k[1] - k[0]))
        return qslerp(np.repeat(q[:1], len(tt), 0), np.repeat(q[1:], len(tt), 0), u)
    # ease in and out at both ends: repeat the end keys just outside
    kk = np.concatenate([[k[0] - 0.05], k, [k[-1] + 0.05]])
    qq = np.concatenate([q[:1], q, q[-1:]])
    return qcont(RotationSpline(kk, Rotation.from_quat(qq))(tt).as_quat())


def path(t, ks):
    """position keys, C1, no overshoot in time but round in space"""
    return keys(t, ks, 'pchip')


def untwist(clip, side, k=0.55):
    """gives the forearm its share of the wrist's twist"""
    f, h = J[side + 'ForeArm'], J[side + 'Hand']
    q = qmul(clip.q[:, h], qinv(clip.sk.rq[h]))
    y = norm(clip.sk.off[h])
    tw = 2 * np.arctan2(q[:, :3] @ y, q[:, 3])
    tw = np.unwrap((tw + np.pi) % (2 * np.pi) - np.pi)
    r = np.clip(tw, -2.4, 2.4) * k
    clip.q[:, f] = qmul(clip.q[:, f], qaxis(y, r))
    clip.q[:, h] = qmul(qaxis(y, -r), clip.q[:, h])
    return clip


def clavicle(clip, side, k=0.28, weight=1.0):
    """the shoulder girdle follows the upper arm"""
    a = J[side + 'Arm']
    W = clip.fk()[1]
    spine_w = qmul(W[:, J['Spine']], qinv(clip.sk.rw[J['Spine']]))
    now = qrot(W[:, a], norm(clip.sk.off[J[side + 'ForeArm']]))
    rest = qrot(spine_w, norm(qrot(clip.sk.rw[a], clip.sk.off[J[side + 'ForeArm']])))
    r = qlog(qbetween(rest, now))
    # overhead the shortest way is undefined: up and forward are taken apart there
    d = qrot(qinv(spine_w), now) - qrot(qinv(spine_w), rest)
    one = 1 if side == 'Left' else -1
    s = smooth01((np.linalg.norm(r, axis=1, keepdims=True) - 1.8) / 0.7)
    r = r * (1 - s) + qrot(spine_w, np.stack([0 * d[:, 0], -d[:, 2] * one, d[:, 1] * one], 1) * 1.1) * s
    r = r * k * np.broadcast_to(np.asarray(weight, float), (clip.F,))[:, None]
    P = clip.fk()[0][:, J[side + 'Hand']]
    wr = clip.fk()[1][:, J[side + 'Hand']]
    turn(clip, side + 'Shoulder', r)
    hand_to(clip, side, P)
    return set_rot(clip, side + 'Hand', wr)


def wrist(sk, side, fore, hand):
    """how far a wrist is from rest: twist of the forearm, bend of the hand (degrees)"""
    j = J[side + 'Hand']
    y = norm(sk.off[j])
    q = qmul(qmul(qinv(fore), hand), qinv(sk.rq[j]))
    a = 2 * np.arctan2((q[..., :3] * y).sum(-1), q[..., 3])
    a = (a + np.pi) % (2 * np.pi) - np.pi
    return np.degrees(a), np.degrees(np.linalg.norm(qlog(qmul(q, qinv(qexp(y * a[..., None])))), axis=-1))


def settle(clip, side, hand, pole, weight, rolls, wish, loop=False, swivels=(-100, -80, -60, -40, -20, 0, 20, 40, 60, 80, 100)):
    """a hand that has a job to do still belongs to an arm: picks, over the whole clip, the roll of the hand (degrees, around what it
    holds) and the swivel of the elbow that keep forearm and wrist in the range of the motion data.
    hand(roll) -> (wrist position, hand orientation); wish: cost of leaving the asked roll, (roll) -> (F,)"""
    F, sk = clip.F, clip.sk
    pole = np.broadcast_to(np.asarray(pole, float), (F, 3))
    rolls, swivels = np.asarray(rolls, float), np.asarray(swivels, float)
    C = np.zeros((F, len(swivels), len(rolls)))
    S = clip.fk()[0][:, J[side + 'Arm']]
    H = [hand(r) for r in rolls]
    fixed = np.abs(H[0][0] - H[-1][0]).max() < 1e-6

    def swing(pos, a):
        d = norm(pos - S)
        p = norm(pole - (pole * d).sum(1, keepdims=True) * d)
        return qrot(qaxis(d, np.broadcast_to(np.asarray(a, float) * D2R, (F,))), p)

    def forearm(pos, a):
        c = clip.copy()
        ik_arm(c, side, pos, pole=swing(pos, a), stretch=0.985)
        P, W = c.fk()
        return W[:, J[side + 'ForeArm']], np.linalg.norm(P[:, J[side + 'Hand']] - pos, axis=1)
    for i, a in enumerate(swivels):
        for k, r in enumerate(rolls):
            pos, wr = H[k]
            if k == 0 or not fixed:
                fore, miss = forearm(pos, a)
            tw, sw = wrist(sk, side, fore, wr)
            C[:, i, k] = np.maximum(0, np.abs(tw - 5) - 62) ** 2 / 300 + np.maximum(0, sw - 48) ** 2 / 300 + (np.abs(tw) / 200) ** 2 + (sw / 150) ** 2 + (a / 90) ** 2 + wish(r) + (miss / 0.02) ** 2
    # where the elbow really points, frame by frame: that must be continuous, whatever the pole does
    mid = np.mean([h[0] for h in H], 0)
    E = np.stack([swing(mid, a) for a in swivels], 1)
    ns, nr = len(swivels), len(rolls)
    wide = rolls[-1] - rolls[0] > 300
    dr = rolls[:, None] - rolls[None]
    if wide:
        dr = (dr + 180) % 360 - 180
    C = C * np.clip(np.broadcast_to(np.asarray(weight, float), (F,)), 0.02, 1)[:, None, None]
    if loop:
        C, E = np.concatenate([C, C, C]), np.concatenate([E, E, E])
    D, back = C[0], []
    for f in range(1, len(C)):
        an = np.degrees(np.arccos(np.clip(E[f - 1] @ E[f].T, -1, 1)))                      # (from, to)
        q = D[:, None] + ((an / 26) ** 2)[:, :, None]                                       # (swivel from, swivel to, roll)
        b1 = q.argmin(0)
        q = np.take_along_axis(q, b1[None], 0)[0]                                           # (swivel to, roll from)
        r = q[:, :, None] + ((dr / 30) ** 2)[None]
        b2 = r.argmin(1)
        D = np.take_along_axis(r, b2[:, None], 1)[:, 0] + C[f]
        back.append((b1, b2))
    a, r = np.unravel_index(int(D.argmin()), D.shape)
    pa, pr = [a], [r]
    for b1, b2 in back[::-1]:
        r = b2[a, r]
        a = b1[a, r]
        pa.append(a)
        pr.append(r)
    pa, pr = np.array(pa[::-1]), np.array(pr[::-1])
    r = np.degrees(np.unwrap(np.radians(rolls[pr]))) if wide else rolls[pr]
    r = lowpass(r[:, None], 1.3)[:, 0]
    e = norm(lowpass(E[np.arange(len(E)), pa], 1.3))
    if loop:
        r, e = r[F:2 * F], e[F:2 * F]
    return r, lambda pos: e


def wield(clip, ks, weight=1.0, hand='R', elbow=None, twist=0.55, clav=0.28, edge=None, loop=False):
    """keys [(t, wrist (x,y,z), blade direction, normal of the cutting plane)] in character space.
    Places hand, wrist and elbow; the blade turns in the plane, so the edge leads. edge: (t0, t1) where that matters most,
    elsewhere the blade may roll as the wrist prefers."""
    side = 'Right' if hand == 'R' else 'Left'
    t = clip.t
    pos = path(t, [(k[0], k[1]) for k in ks])
    q = spline_q(t, [(k[0], frame_q(np.array(k[2], float), np.array(k[3], float))) for k in ks])
    if elbow is None:
        elbow = np.array([-0.75 if hand == 'R' else 0.75, -0.55, -0.35])
    elif isinstance(elbow, list):
        elbow = path(t, elbow)
    return carry(clip, side, pos, q, weight, elbow, twist, clav, edge, loop)


def carry(clip, side, pos, q, weight=1.0, elbow=None, twist=0.55, clav=0.28, edge=None, loop=False):
    """the same with the wrist (F,3) and the frame of the blade (F,4: +Y along it, +X its edge) given for every frame"""
    t = clip.t
    w = np.broadcast_to(np.asarray(weight, float), (clip.F,))
    pos, q = np.broadcast_to(pos, (clip.F, 3)), np.broadcast_to(q, (clip.F, 4))
    gp, gq = grip_of(clip.sk, side[0])
    ax = qrot(q, Y)
    held = lambda r: qmul(qmul(qaxis(ax, np.broadcast_to(np.asarray(r, float) * D2R, (clip.F,))), q), qinv(gq))
    j = J[side + 'Hand']
    old = clip.fk()[1][:, j]
    if clav:
        hand_to(clip, side, pos, w, elbow)
        clavicle(clip, side, clav, w)
    keen = 0.10 + (1.2 * bump(t, edge[0] - 0.10, edge[0] - 0.02, edge[1] + 0.02, edge[1] + 0.12) if edge else 0.25)
    r, pole = settle(clip, side, lambda r: (pos, held(r)), elbow, w, np.arange(-180, 180, 12), lambda r: keen * (r / 22) ** 2, loop)
    goal = clip.fk()[0][:, j] * (1 - w[:, None]) + pos * w[:, None] if clav else pos
    hand_to(clip, side, goal, w, pole(goal))
    set_rot(clip, side + 'Hand', qslerp(old, held(r), w))
    return untwist(clip, side, twist)


def dirs(az, el):
    """unit direction: azimuth (0 forward, + to its left), elevation, in degrees"""
    a, e = np.radians(az), np.radians(el)
    return np.array([np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)])


def look(clip, target, weight=1.0, share=0.35, tilt=0.0, limit=70):
    """head and neck turn towards a point or a direction keyed in time [(t, (x,y,z))]"""
    v = path(clip.t, target) if isinstance(target, list) else np.broadcast_to(np.asarray(target, float), (clip.F, 3))
    w = np.broadcast_to(np.asarray(weight, float), (clip.F,))
    for n, s in (('neck', share), ('Head', 1.0)):
        P, W = clip.fk()
        f = qrot(qmul(W[:, J['Head']], qinv(clip.sk.rw[J['Head']])), Z)
        r = qlog(qbetween(f, v - P[:, J['Head']]))
        a = np.linalg.norm(r, axis=1)
        r = r * (np.minimum(a, limit * D2R) / np.maximum(a, 1e-6) * w * s)[:, None]
        turn(clip, n, r)
    if np.any(tilt):
        W = clip.fk()[1]
        f = qrot(qmul(W[:, J['Head']], qinv(clip.sk.rw[J['Head']])), Z)
        turn(clip, 'Head', f * (np.broadcast_to(np.asarray(tilt, float), (clip.F,)) * D2R)[:, None])
    return clip


# ---------------------------------------------------------------- gaits
def foot_track(clip, side):
    """ball position (F,3; y = height of the ball over the ground), heading and pitch (heel up > 0) of a foot"""
    g = foot_geo(clip.sk, side)
    P, W = clip.fk()
    r = qmul(W[:, J[side + 'Foot']], qinv(clip.sk.rw[J[side + 'Foot']]))
    d = qrot(r, g['d'])
    b = P[:, J[side + 'Foot']] + qrot(r, g['B'] - g['A'])
    # heading from the side axis, so that the pitch may pass the vertical when the leg folds back
    h = np.cross(qrot(r, g['n']), Y)
    h = norm(h * [1, 0, 1])
    return b, np.unwrap(np.arctan2(h[:, 0], h[:, 2])), np.arctan2(-d[:, 1], (d * h).sum(1))


def mirrored(o):
    """the same movement seen in a mirror, contacts included; the striking hand changes side"""
    o = dict(o, clip=mirror(o['clip']))
    if o.get('windows'):
        o['windows'] = dict(Left=o['windows']['Right'], Right=o['windows']['Left'])
    if o.get('hands') in ('R', 'L'):
        o['hands'] = 'L' if o['hands'] == 'R' else 'R'
    return o


def retime(o, w, h, e):
    """the same blow with other lengths of wind-up, danger and recovery (seconds)"""
    c, m = o['clip'], o['marks']
    T = (c.F - 1) / FPS
    rest = (T - m['end']) * (e / (m['end'] - m['hit1'])) ** 0.5
    new = [0, w, w + h, w + h + e, w + h + e + rest]
    F = round(new[-1] * FPS) + 1
    new[-1] = max(new[-1], (F - 1) / FPS)
    c = warp(c, list(zip(new, [0, m['hit0'], m['hit1'], m['end'], T])))
    k = np.interp(m['wind'], [0, m['hit0']], [0, w])
    return dict(o, clip=c, marks=dict(wind=k, hit0=w, hit1=w + h, end=w + h + e))


def spans(w):
    """one window or a list of them"""
    return [w] if np.isscalar(w[0]) else list(w)


def gait(clip, v, windows, fade=3, heel=(-6, 0, 46), knee=None, clear=0.02, drag=None, wide=0.0, ahead=0.0, fold=None, at=None):
    """locomotion loop played in place: during its windows (first, last frame, may wrap; one or several) each foot stays on the
    ground and moves back at v m/s; between them the source's own path is kept. heel: pitch at contact, in the middle, at
    lift-off (degrees). wide: metres added between the feet, ahead: in front of the body. drag: highest the foot is lifted,
    fold: how far (degrees) the foot tips when it leaves the ground. at: {side: (x, z)}, where the middle of each support is, whatever the source did."""
    F = clip.F
    f = np.arange(F)
    todo = []
    for side, wins in windows.items():
        ball, yaw, pitch = foot_track(clip, side)
        ball = ball + [wide / 2 * (1 if side == 'Left' else -1), 0, ahead]
        W = []
        for a, b in spans(wins):
            n = (b - a) % F or F
            k = (f - a) % F
            on = k <= n
            i = f[on]
            zm = np.mean(ball[i, 2] + v / FPS * (k[on] - n / 2))
            xm, ym = ball[i, 0].mean(), np.angle(np.exp(1j * yaw[i]).mean())
            if at:
                xm, zm = at[side]
            s = np.clip(k / n, 0, 1)
            T = np.stack([np.full(F, xm), np.zeros(F), zm - v / FPS * (k - n / 2)], 1)
            ptch = np.interp(s, [0, 0.18, 0.55, 1], [heel[0], heel[1], heel[1] + 4, heel[2]]) * D2R
            W.append((a % F, b % F, n, k, on, T, ym, ptch))
        off, dy, dp, plant = np.zeros((F, 3)), np.zeros(F), np.zeros(F), np.zeros(F, bool)
        for a, b, n, k, on, T, ym, ptch in W:
            off[on], dy[on], dp[on] = (T - ball)[on], wrap(ym - yaw)[on], (ptch - pitch)[on]
            plant |= on
        lowest_y = np.zeros(F)
        for j in f[~plant]:
            p = min(W, key=lambda w: (j - w[1]) % F)                          # support that has just ended
            q = min(W, key=lambda w: (w[0] - j) % F)                          # support that comes next
            da, db = (j - p[1]) % F, (q[0] - j) % F
            fa = min(fade, max(1, (da + db) / 2 - 0.5))
            wa, wb = smooth01(1 - da / (fa + 1)), smooth01(1 - db / (fa + 1))
            ia, ib = p[1], q[0]
            off[j] = (p[5] - ball)[ia] * wa + (q[5] - ball)[ib] * wb
            dy[j] = wrap(p[6] - yaw[ia]) * wa + wrap(q[6] - yaw[ib]) * wb
            dp[j] = (p[7] - pitch)[ia] * wa + (q[7] - pitch)[ib] * wb
            lowest_y[j] = clear * np.sin(np.pi * da / (da + db))
        nb = ball + off
        nb[:, 1] = np.where(plant, 0, np.maximum(nb[:, 1], lowest_y))
        up = drag.get(side) if isinstance(drag, dict) else drag
        if up:
            nb[:, 1] = np.where(plant, 0, up * np.tanh(nb[:, 1] / up))
        pt = pitch + dp
        if fold:
            pt = np.where(plant | (pt < 0), pt, fold * D2R * np.tanh(pt / (fold * D2R)))
        todo.append((side, nb, yaw + dy, pt, plant))
    P = clip.fk()[0]
    drop = np.zeros(F)
    for side, nb, yw, pt, plant in todo:
        g, sk = foot_geo(clip.sk, side), clip.sk
        hip = P[:, J[side + 'UpLeg']]
        a = nb + qrot(qmul(qexp(qrot(qaxis(Y, yw - g['yaw']), g['n']) * pt[:, None]), qaxis(Y, yw - g['yaw'])), g['A'] - g['B'])
        Lm = (sk.thigh[side] + sk.shin[side]) * 0.982
        h = a[:, 1] + np.sqrt(np.maximum(Lm ** 2 - ((a - hip)[:, [0, 2]] ** 2).sum(1), 0.05))
        fwd = nb[:, 2] > hip[:, 2] - 0.05
        drop = np.maximum(drop, np.where(plant & fwd, np.maximum(0, hip[:, 1] - h), 0))
    if drop.max() > 1e-3:
        from scipy.ndimage import maximum_filter1d
        clip.h[:, 1] -= lowpass(maximum_filter1d(drop, 3, mode='wrap'), 1.3, loop=True)
    for side, nb, yw, pt, plant in todo:
        nb = in_reach(clip, side, nb, yw, pt, ~plant)
        solve_foot(clip, side, nb, yw, pt, knee=None if knee is None else knee[side])
    return clip


def tread(clip, v, support, at, contact=-16, off=50, flat=(0.2, 0.52), toes=8.0, clear=0.022, high=0.992, stretch=0.985, first='Left', tip=62):
    """the legs of a walk, made from its geometry: each foot lands heel first, stays where it is while the body goes over it, rolls on its ball and swings to the next place.
    v: m/s; support: share of the cycle on the ground; at: {side: (x, z)} middle of the way of the ball during its support; contact, off, tip: pitch when it lands, when it leaves, just after;
    flat: part of the support with the sole down; toes: degrees outwards; high: tallest the hip joints may be (share of what they are at rest).
    The hips ride as high as the leg that carries them allows: they pass over it like a pendulum. Returns the windows (frames)."""
    from scipy.interpolate import CubicHermiteSpline, PchipInterpolator
    F, sk = clip.F, clip.sk
    T = F / FPS
    P = clip.fk()[0]
    legs, wins, low = [], {}, np.full(F, 9.0)
    for side in ('Left', 'Right'):
        g, k = foot_geo(sk, side), 1 if side == 'Left' else -1
        ph = (np.arange(F) / F - (0 if side == first else 0.5)) % 1.0
        x, z = at[side]
        d = v * T * support
        s, u = np.clip(ph / support, 0, 1), np.clip((ph - support) / (1 - support), 0, 1)
        on = ph <= support + 1e-9
        sw = T * (1 - support)
        zs = CubicHermiteSpline([0, 0.55, 1], [z - d / 2, z + d * 0.20, z + d / 2], [-v * sw * 0.55, 2.0 * d, -v * sw * 0.45])(u)
        ys = PchipInterpolator([0, 0.16, 0.45, 0.62, 0.84, 1], [0, 0.034, clear + 0.012, clear, 0.026, 0])(u)
        ps = PchipInterpolator([0, 0.13, 0.42, 0.68, 0.88, 1], [off, tip, 34, 4, contact - 3, contact])(u)
        ball = np.stack([np.full(F, x) - k * np.where(on, 0, 0.012 * np.sin(np.pi * u)), np.where(on, 0, ys), np.where(on, z + d / 2 - d * s, zs)], 1)
        pitch = np.where(on, PchipInterpolator([0, flat[0], flat[1], 0.78, 1], [contact, 0, 1.5, 17, off])(s), ps) * D2R
        yaw = np.full(F, k * toes * D2R)
        R = qaxis(Y, yaw - g['yaw'])
        Q = qexp(qrot(R, g['n']) * pitch[:, None])
        a = np.where(pitch[:, None] >= 0, ball + qrot(qmul(Q, R), g['A'] - g['B']), ball + qrot(R, g['H'] - g['B']) + qrot(qmul(Q, R), g['A'] - g['H']))
        hip = P[:, J[side + 'UpLeg']]
        far = ((a - hip)[:, [0, 2]] ** 2).sum(1)
        h = a[:, 1] + np.sqrt(np.maximum(((sk.thigh[side] + sk.shin[side]) * stretch) ** 2 - far, 0.05)) - hip[:, 1]      # how much the hips may go up from where they are
        low = np.minimum(low, np.where(on, h, 9.0))
        legs.append((side, ball, yaw, pitch))
        n = int(np.floor(F * support + 1e-6))
        a0 = 0 if side == first else F // 2
        wins[side] = (a0, (a0 + n - 1) % F)
    rest = sk.rp[J['LeftUpLeg']][1] * high - (P[:, J['LeftUpLeg'], 1] + P[:, J['RightUpLeg'], 1]) / 2
    up = np.minimum(low, rest)
    for _ in range(6):                                                           # smooth, and never above what the legs allow by more than a hair
        up = np.minimum(lowpass(up, 1.1, loop=True), low + 0.002)
    clip.h[:, 1] += lowpass(up, 0.8, loop=True)
    for side, ball, yaw, pitch in legs:
        solve_foot(clip, side, ball, yaw, pitch, auto=False, reach=0.995)
    return wins


def bounce(c, low, drop, rise, lag=0.0):
    """vertical life of the hips in a two-step cycle: `low` = phase (cycles) of the lowest point after a contact"""
    ph = np.arange(c.F) / c.F
    y = np.cos(2 * np.pi * (2 * (ph - low)))
    c.h[:, 1] += np.where(y > 0, -drop * y, -rise * y)
    return c


def slide(clip, v, windows):
    """worst drift of the planted ball against the ground moving back at v (mm per frame)"""
    r = 0
    for side, wins in windows.items():
        ball = foot_track(clip, side)[0]
        for a, b in spans(wins):
            for k in range((b - a) % clip.F):
                i, j = (a + k) % clip.F, (a + k + 1) % clip.F
                r = max(r, np.linalg.norm((ball[j] - ball[i] + [0, 0, v / FPS])[[0, 2]]) * 1000)
    return float(r)


# ---------------------------------------------------------------- bare hands and dead limbs
def point(clip, joint, direction, weight=1.0):
    """swings a bone so that it points along a direction (character space); no added twist"""
    W = clip.fk()[1]
    r = qlog(qbetween(qrot(W[:, J[joint]], Y), np.broadcast_to(np.asarray(direction, float), (clip.F, 3))))
    return turn(clip, joint, r * np.broadcast_to(np.asarray(weight, float), (clip.F,))[:, None])


def hand_q(fingers, palm, side):
    """hand orientation from the direction of the fingers and the direction the palm faces"""
    y = norm(np.asarray(fingers, float))
    x = np.asarray(palm, float) * (-1 if side == 'Right' else 1)
    x = norm(x - (x * y).sum(-1, keepdims=True) * y)
    return matq(np.stack([x, y, np.cross(x, y)], -1))


def claw(clip, side, ks, weight=1.0, elbow=None, twist=0.55, clav=0.3, loop=False, base=0.0):
    """keys [(t, wrist, fingers, palm)] in character space (or from base (F,3)); the palm is a wish, the forearm decides"""
    t = clip.t
    pos = path(t, [(k[0], k[1]) for k in ks]) + base
    q = spline_q(t, [(k[0], hand_q(k[2], k[3], side)) for k in ks])
    if isinstance(elbow, list):
        elbow = path(t, elbow)
    return reach(clip, side, pos, q, weight, elbow, twist, clav, loop)


def reach(clip, side, pos, q, weight=1.0, elbow=None, twist=0.55, clav=0.3, loop=False, stiff=0.12):
    """a bare hand at pos (F,3) with orientation q (F,4), rolled round its fingers as far as the forearm needs"""
    w = np.broadcast_to(np.asarray(weight, float), (clip.F,))
    pos, q = np.broadcast_to(pos, (clip.F, 3)), np.broadcast_to(q, (clip.F, 4))
    j = J[side + 'Hand']
    old = clip.fk()[1][:, j]
    if elbow is None:
        elbow = np.array([0.75 * (-1 if side == 'Right' else 1), -0.55, -0.35])
    if clav:
        hand_to(clip, side, pos, w, elbow)
        clavicle(clip, side, clav, w)
    # an elbow does not fold flat: no wrist closer to the shoulder than a third of the arm
    S = clip.fk()[0][:, J[side + 'Arm']]
    low = 0.34 * (clip.sk.arm[side] + clip.sk.fore[side])
    d = pos - S
    n = np.linalg.norm(d, axis=1, keepdims=True)
    pos = S + norm(d + low * 0.12 * np.array([0, -0.4, 0.9])) * np.sqrt(n * n + low * low * np.exp(-1.2 * (n / low) ** 2))
    held = lambda r: qmul(q, qaxis(Y, np.broadcast_to(np.asarray(r, float) * D2R, (clip.F,))))
    r, pole = settle(clip, side, lambda r: (pos, held(r)), elbow, w, np.arange(-180, 180, 15), lambda r: stiff * (r / 30) ** 2, loop)
    goal = clip.fk()[0][:, j] * (1 - w[:, None]) + pos * w[:, None]
    hand_to(clip, side, goal, w, pole(goal))
    set_rot(clip, side + 'Hand', qslerp(old, held(r), w))
    return untwist(clip, side, twist)


def claw_path(clip, side, tip=0.17):
    """wrist and finger tips (F,3)"""
    P, W = clip.fk()
    j = J[side + 'Hand']
    return P[:, j], P[:, j] + qrot(W[:, j], Y) * tip


def spring(x, k=60.0, c=7.0, loop=False, sub=8):
    """a loose thing following x (F,n): mass on a spring; returns the late, swinging copy"""
    x = np.asarray(x, float)
    p, v, o = x[0].copy(), np.zeros_like(x[0]), np.zeros_like(x)
    dt = 1 / FPS / sub
    for turn_ in range(4 if loop else 1):
        for f in range(len(x)):
            a, b = x[f - 1] if (f or loop) else x[0], x[f]
            for s in range(sub):
                tgt = a + (b - a) * (s + 1) / sub
                v = v + (k * (tgt - p) - c * v) * dt
                p = p + v * dt
            o[f] = p
    return o
