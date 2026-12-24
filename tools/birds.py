"""The birds of the cliffs: black shapes, stopped in the middle of what they were doing. Nothing in them is painted but their outline.
   python3 -I tools/birds.py public/assets/env src/data/flock.js [--look SHEET.jpg]
Each one is built in the round (bones, then every feather from where it is planted) and laid flat the way the camera of the game sees it, then roughened like ink on paper.
Writes birds.webp (white on black: how much bird there is) and src/data/flock.js (where each one is in it)."""
import sys, json, math
import numpy as np, cv2

PPM, SS = 300, 3                  # pixels of the sheet for a metre; how much bigger it is drawn first
UPS, DEEP = 0.743, 0.669          # what a metre up and a metre of depth measure on the screen (src/gfx/camera.js)
rad = math.radians


def unit(v): return v / (np.linalg.norm(v) or 1)
def turn(axis, a):
    x, y, z = unit(np.asarray(axis, float)); c, s = math.cos(a), math.sin(a); C = 1 - c
    return np.array([[c + x * x * C, x * y * C - z * s, x * z * C + y * s], [y * x * C + z * s, c + y * y * C, y * z * C - x * s], [z * x * C - y * s, z * y * C + x * s, c + z * z * C]])


class Bird:
    """x to its right, y up, z in front, metres. yaw: which way it goes, 0 to the north, 90 to the east. pitch: beak up. roll: right wing down."""
    def __init__(self, seed, yaw=0, pitch=0, roll=0, left=None, right=None, neck=(0, 0), head=0, beak=0.12, tail=0.5, tail_up=0, legs='back', bare=0.4, worn=0.45, wild=0.6, size=1.0, bones=0):
        self.r = np.random.default_rng(seed); self.out = []; self.seen = []; self.worn, self.bare, self.wild, self.size = worn, bare, wild, size          # how much flesh has gone, how torn the feathers are, how much of it stands on end
        self.M = turn((0, 1, 0), rad(180 - yaw)) @ turn((1, 0, 0), rad(-pitch)) @ turn((0, 0, 1), rad(-roll))          # its front is +z: the south, for a yaw of 180
        self.spine(neck, head, beak, bones); self.tail(tail, tail_up); self.legs(legs)
        for k, w in ((-1, left), (1, right)): self.wing(k, **{**dict(up=8, hand=None, fold=0.05, sweep=0, twist=0, bend=0.10, spread=1.0), **(w or {})})

    # ---- on paper
    def flat(self, p):
        q = (np.atleast_2d(p) * self.size) @ self.M.T; return np.stack([q[:, 0], -(q[:, 1] * UPS - q[:, 2] * DEEP)], 1)     # x to the right, y down
    def poly(self, pts): self.out.append(('p', np.asarray(pts, float)))
    def limb(self, pts, radii):
        a = self.flat(np.asarray(pts, float)); s = self.size
        for i in range(len(a) - 1): self.out.append(('l', a[i], a[i + 1], radii[i] * s, radii[i + 1] * s))

    # ---- one feather: where it is planted, where it points, the side it turns to the sky, how long, how wide; it bends towards n and sweeps in its own plane
    def feather(self, root, d, n, L, w, bend=0.0, curl=0.0, finger=0.0, whole=False):
        r = self.r; d, n = unit(d), unit(n); e = np.cross(d, n); cut = 1.0
        if not whole and r.random() < 0.10 + 0.22 * self.worn: cut = r.uniform(0.45, 0.85)
        def at(t, k): return root + d * L * t + n * bend * L * t * t + e * (curl * L * t * t + k)
        def wide(t):
            u = np.clip(t, 0, 1); a = 0.22 + 0.78 * np.clip(u / 0.30, 0, 1) ** 0.8; a *= np.sqrt(np.clip(1 - np.clip((u - 0.74) / 0.27, 0, 1) ** 2, 0, 1)) * 0.94 + 0.06
            return a * (1 - finger * np.clip((u - 0.38) / 0.16, 0, 1))
        n1, n2 = r.normal(0, 1, 9), r.normal(0, 1, 9); wob = lambda z, t: 1 + 0.10 * np.interp(t, np.linspace(0, 1, 9), z)
        fr = lambda t: w * 0.42 * wide(t) * wob(n1, t); bk = lambda t: -w * 1.15 * wide(t) * wob(n2, t)
        pts = [at(t, fr(t)) for t in np.linspace(0, cut * 0.94, 13)]
        m = r.integers(3, 6) if cut == 1 else r.integers(4, 7); ends = np.linspace(0.85, -0.95, m)                        # the end of it: threads that no longer hold together
        for i, k in enumerate(ends):
            tip = cut * (1 - (0.02 + 0.08 * abs(k)) * (1 if cut == 1 else 0.2)) - r.uniform(0, 0.05 + 0.05 * self.worn + (0.10 if cut < 1 else 0)); half = fr(tip * 0.97) if k > 0 else -bk(tip * 0.97)
            pts.append(at(tip, k * half * 0.9))
            if i < m - 1 and r.random() < 0.55 + 0.3 * self.worn: g = (k + ends[i + 1]) / 2; deep = tip - r.uniform(0.04, 0.10 + 0.16 * self.worn); pts.append(at(deep, g * (fr(deep) if g > 0 else -bk(deep))))
        slits = sorted((r.uniform(0.28, cut * 0.92) for _ in range(r.poisson(0.7 + 1.9 * self.worn))), reverse=True); t = cut * 0.94                     # where the barbs have come apart: a slit runs back towards the root
        for s in [*slits, 0.0]:
            for u in np.linspace(t, s, max(2, int((t - s) * 12) + 1))[:-1]: pts.append(at(u, bk(u)))
            if s: g = r.uniform(0.012, 0.03 + 0.05 * self.worn); pts += [at(min(s + g, t), bk(min(s + g, t))), at(s - r.uniform(0.05, 0.11), bk(s) * r.uniform(0.05, 0.45)), at(s - 0.01, bk(s) * r.uniform(0.92, 1.08))]; s -= 0.012
            t = max(s, 0)
        pts.append(at(0, bk(0))); self.poly(self.flat(np.array(pts)))

    def spine(self, neck, head, beak, bones):
        r, b = self.r, self.bare; side, up = rad(neck[0]), rad(neck[1])
        back = [(-0.0, 0.004, -0.135), (0, 0.012, -0.09), (0, 0.022, -0.04), (0, 0.028, 0.015), (0, 0.024, 0.062)]; rad_ = [0.013, 0.021 - 0.006 * b, 0.026 - 0.008 * b, 0.031 - 0.006 * b, 0.030 - 0.004 * b]
        p = np.array(back[-1]); d = np.array([0, 0, 1.0]); q = [p]; R = [0.026]
        for i in range(5): d = turn((0, 1, 0), side / 5) @ turn((1, 0, 0), -up / 5) @ d; p = p + d * 0.0235; q.append(p); R.append([0.021, 0.0165, 0.0145, 0.0145, 0.017][i])
        self.limb(back, rad_); self.limb(q, R); d = turn((1, 0, 0), rad(-head)) @ d; skull = p + d * 0.014
        self.limb([p, skull, skull + d * 0.018], [0.0185, 0.0235, 0.0165]); down = unit(np.cross(np.cross(d, (0, 1, 0)), d)) if abs(d[1]) < 0.97 else np.array([0, 0, 1.0]); down = -down if down[1] > 0 else down
        base = skull + d * 0.024
        for k, open_, long in ((-1, 0.10, 0.066), (1, beak, 0.056)):                    # the beak: the upper half has a hook
            c = unit(d + down * open_ * k); tip = base + c * long; self.limb([base - down * -0.003 * k, base + c * long * 0.55, tip], [0.0125 if k < 0 else 0.0095, 0.0085 if k < 0 else 0.0058, 0.0016])
            if k < 0: self.limb([tip - c * 0.012, tip + down * 0.011], [0.0045, 0.0012])
        self.neck = q; self.dir = d
        # the cage: a keel under the back, and ribs one sees through when the flesh has gone
        keel = [(0, -0.030, -0.028), (0, -0.046, 0.018), (0, -0.040, 0.058), (0, -0.012, 0.078)]; self.limb(keel, [0.0045, 0.0065, 0.0065, 0.008])
        if bones:
            for i, z in enumerate(np.linspace(-0.052, 0.052, 7)):
                for s in (-1, 1):
                    if r.random() < 0.10: continue
                    w = 0.043 * math.sqrt(max(1 - ((z - 0.01) / 0.10) ** 2, 0.1)); self.limb([(0, 0.02, z - 0.012), (s * w, 0.004, z), (s * w * 0.82, -0.022, z + 0.010), (0, -0.041, z + 0.016)], [0.0042, 0.0038, 0.0032, 0.0032])
        else: self.limb([(0, 0.004, -0.09), (0, -0.010, -0.03), (0, -0.012, 0.03), (0, 0.0, 0.065)], [0.018, 0.030 - 0.008 * b, 0.036 - 0.006 * b, 0.026])
        self.hair(back, 0.024, 26, 0.022, 0.060); self.hair([tuple(v) for v in q], 0.016, 30, 0.018, 0.052); self.hair([(0, -0.03, -0.05), (0, -0.04, 0.05)], 0.012, 12, 0.02, 0.055)

    # What stands on end along the back, the neck, the breast.
    def hair(self, line, rad_, n, a, b):
        line = np.array(line, float); r = self.r
        for _ in range(int(n * (0.35 + 0.55 * self.wild))):                            # by tufts, each going its own way
            i = r.uniform(0, len(line) - 1.001); k = int(i); p = line[k] + (line[k + 1] - line[k]) * (i - k); fwd = unit(line[k + 1] - line[k]); o = unit(np.cross(fwd, r.normal(0, 1, 3)))
            g = unit(-fwd * r.uniform(0.25, 1.1) + o * r.uniform(0.35, 1.0 + 0.4 * self.wild)); long = r.uniform(a, b) * (0.65 + 0.65 * self.wild)
            for _ in range(r.integers(1, 5)):
                d = unit(g + r.normal(0, 0.16, 3)); L = long * r.uniform(0.55, 1.1); w = r.uniform(0.0026, 0.0060); e = unit(np.cross(d, r.normal(0, 1, 3))); c = r.uniform(-0.35, 0.35)
                root = p + o * rad_ * 0.6 + r.normal(0, 0.004, 3); f = lambda t, s: root + d * L * t + e * (c * L * t * t + s * w * (1 - t) ** 0.7); self.poly(self.flat(np.array([f(0, 1), f(0.35, 1), f(0.7, 1), f(1, 0), f(0.7, -1), f(0.35, -1), f(0, -1)])))

    def tail(self, spread, up):
        r, n = self.r, 11; root = np.array([0, 0.006, -0.125]); M = turn((1, 0, 0), rad(up))
        for i in range(n):
            k = (i / (n - 1) - 0.5) * 2; gone = r.random()
            if gone < 0.10 + 0.20 * self.worn: continue
            a = k * rad(6 + 40 * spread); d = M @ np.array([math.sin(a), 0, -math.cos(a)]); self.feather(root + np.array([k * 0.012, 0, 0.0]), d, M @ np.array([0, 1.0, 0]), (0.205 - 0.022 * abs(k)) * r.uniform(0.92, 1.04), 0.0155, bend=r.uniform(-0.05, 0.10), curl=-0.05 * k)

    def legs(self, how):
        r = self.r
        if not how: return
        for s in (-1, 1):
            hip = np.array([s * 0.018, -0.022, -0.045]); j = r.uniform(-1, 1, 3)
            if how == 'back': knee = hip + (0, -0.018, 0.018); heel = knee + np.array([s * 0.004, -0.020 + 0.008 * j[0], -0.052]); toe = heel + np.array([0, -0.010 + 0.012 * j[1], -0.048]); fwd = np.array([0, -0.35, -1.0])
            elif how == 'down': knee = hip + (s * 0.006, -0.022, 0.026); heel = knee + np.array([s * 0.008, -0.050, -0.022 + 0.02 * j[0]]); toe = heel + np.array([s * 0.004 + 0.012 * j[1], -0.050, 0.012 * j[2]]); fwd = np.array([0.3 * j[0], -0.8, 0.45])
            else: knee = hip + (s * 0.010, -0.014, 0.040); heel = knee + np.array([s * 0.010, -0.042, 0.012]); toe = heel + np.array([s * 0.008, -0.026 + 0.012 * j[1], 0.050]); fwd = np.array([0.2 * j[0], -0.25, 1.0])     # claws in front
            self.limb([hip, knee], [0.013, 0.0085]); self.limb([knee, heel, toe], [0.0058, 0.0036, 0.0036]); fwd = unit(fwd); o = unit(np.cross(fwd, (0, 1, 0.2)))
            for a, L in ((-0.65, 0.040), (0.02, 0.048), (0.62, 0.040), (math.pi, 0.030)):
                a += r.uniform(-0.18, 0.18); d = unit(fwd * math.cos(a) + o * math.sin(a)); mid = toe + d * L * 0.6; end = toe + d * L + np.array([0, -0.010, 0]); self.limb([toe, mid, end, end + d * 0.006 + np.array([0, -0.012, 0])], [0.0030, 0.0028, 0.0024, 0.0008])
            self.hair([tuple(hip), tuple(knee)], 0.010, 7, 0.016, 0.036)

    # up: how high the arm goes, hand: how high what comes after the wrist does (degrees), fold: 0 open .. 1 shut, sweep: the whole wing towards the front, twist: the front edge down, spread: how far apart the feathers of the hand are
    def wing(self, s, up, hand, fold, sweep, twist, bend, spread):
        r = self.r; hand = up if hand is None else hand; mix = lambda a, b: a + (b - a) * fold
        def frame(el):                                                                  # out along the wing, towards the front, and the side that looks at the sky
            M = turn((0, 0, 1), s * rad(el)); o, f = M @ np.array([s, 0, 0.0]), np.array([0, 0, 1.0]); T = turn(o, -s * rad(twist)); f = T @ f; S = turn(np.cross(f, o) * s, -rad(sweep)); return S @ o, S @ f, np.cross(f, o) * s
        A, B = frame(up), frame(hand); self.seen.append([abs(float((self.M @ F[2]) @ (0, DEEP, UPS))) for F in (A, B)]); way = lambda F, a: F[0] * math.cos(rad(a)) + F[1] * math.sin(rad(a))
        S = np.array([s * 0.026, 0.020, 0.044]); E = S + way(A, mix(-34, -72)) * 0.088; W = E + way(A, mix(24, 58)) * 0.112; H = W + way(B, mix(-6, -72)) * 0.052; F = H + way(B, mix(-16, -84)) * 0.040
        self.limb([S, E], [0.0125, 0.0075]); self.limb([E, W], [0.0068, 0.0070]); self.limb([W, H, F], [0.0072, 0.0056, 0.0030]); self.limb([W, W + way(B, mix(30, -40)) * 0.026], [0.0045, 0.0014])          # and the thumb
        lose = 0.04 + 0.12 * self.worn; n = B[2]; hole = set()
        for _ in range(r.poisson(0.35 + 0.9 * self.worn)): k = r.integers(3, 20); hole |= set(range(k, k + r.integers(2, 4)))           # and where several are missing side by side
        off = lambda: r.normal(0, 1) * (r.uniform(18, 46) if r.random() < 0.03 + 0.09 * self.wild else 0)                                    # one that hangs any old way
        for i in range(10):                                                             # the ten of the hand, the first at the end of the wing
            u = i / 9; root = H + (F - H) * (1 - u / 0.45) if u < 0.45 else H + (W - H) * ((u - 0.45) / 0.55); a = mix(4 - 72 * u ** 0.92 * (0.62 + 0.38 * spread) + 5 * (spread - 1), -84 - 14 * u) + r.normal(0, 2.4 + 3 * self.worn) + off()
            if i in hole or r.random() < lose * (0.7 if i < 4 else 1.2): continue
            L = [0.262, 0.318, 0.345, 0.350, 0.336, 0.312, 0.286, 0.264, 0.248, 0.236][i] * r.uniform(0.95, 1.04); self.feather(root, way(B, a), n, L, 0.0178 + 0.0035 * u, bend=bend * r.uniform(0.8, 1.35), curl=r.uniform(-0.02, 0.05) * -s * 1, finger=0.42 if i < 5 else 0.12)
        for i in range(11):                                                             # those of the arm
            u = (i + 0.4) / 11; root = W + (E - W) * u; a = mix(-70 - 24 * u, -98 - 10 * u) + r.normal(0, 3 + 3 * self.worn) + off(); k = min(1, i / 4)
            if i + 10 in hole or r.random() < lose * 1.25: continue
            m = unit(B[2] * (1 - k) + A[2] * k); d = unit(way(B, a) * (1 - k) * 0.5 + way(A, a) * (0.5 + 0.5 * k)); self.feather(root, d, m, (0.226 - 0.034 * u) * r.uniform(0.92, 1.04), 0.0195, bend=bend * 0.6)
        for i in range(5):                                                              # and those of the shoulder
            u = (i + 0.5) / 5; root = E + (S - E) * u
            if r.random() < lose * 1.6 + 0.12 * self.bare: continue
            self.feather(root, way(A, mix(-96, -104) - 6 * u + r.normal(0, 5)), A[2], (0.165 - 0.035 * u) * r.uniform(0.85, 1.05), 0.019, bend=bend * 0.4)
        for row, (long, gone) in enumerate(((0.105, 0.16), (0.062, 0.22))):             # two rows that cover the roots of the others: he has lost some, and one sees through
            for i in range(17):
                u = i / 16; seg = u * 3; root = F + (W - F) * seg if seg < 1 else W + (E - W) * (seg - 1) if seg < 2 else E + (S - E) * (seg - 2)
                if r.random() < gone + 0.30 * self.bare: continue
                k = min(1, max(0, seg - 0.6)); a = mix(-12 - 66 * min(1, seg) - 8 * max(0, seg - 1), -88 - 6 * seg) + r.normal(0, 6 + 5 * self.worn); d = unit(way(B, a) * (1 - k) + way(A, a) * k); self.feather(root, d, unit(B[2] * (1 - k) + A[2] * k), long * r.uniform(0.8, 1.15), 0.0125, bend=0.05, whole=True)
        self.hair([tuple(S), tuple(E), tuple(W), tuple(H)], 0.006, 16, 0.014, 0.034)

    # ---- ink
    def ink(self, rough=1.0):
        r = self.r; al = np.concatenate([o[1] if o[0] == 'p' else np.stack([o[1], o[2]]) for o in self.out]); lo, hi = al.min(0) - 0.03, al.max(0) + 0.03; k = PPM * SS; w, h = (np.ceil((hi - lo) * PPM).astype(int) + 1); im = np.zeros((h * SS, w * SS), np.uint8); q = lambda p: np.round((p - lo) * k * 16).astype(np.int32)
        for o in self.out:
            if o[0] == 'p': cv2.fillPoly(im, [q(o[1])], 255, cv2.LINE_AA, 4)
            else:
                a, b, ra, rb = o[1:]; n = max(2, int(np.linalg.norm(b - a) * k / 3) + 1)
                for t in np.linspace(0, 1, n): cv2.circle(im, tuple(int(v) for v in q(a + (b - a) * t)), int((ra + (rb - ra) * t) * k * 16), 255, -1, cv2.LINE_AA, 4)
        H, W = im.shape
        def noise(cell): g = r.normal(0, 1, (int(H / cell) + 3, int(W / cell) + 3)).astype(np.float32); return cv2.resize(g, (W, H), interpolation=cv2.INTER_CUBIC)
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); wx, wy = (noise(46) * 2.2 + noise(13) * 1.1) * rough, (noise(46) * 2.2 + noise(13) * 1.1) * rough; m = cv2.remap(im, xx + wx, yy + wy, cv2.INTER_LINEAR).astype(np.float32) / 255
        m = cv2.GaussianBlur(m, (0, 0), 1.5); m = np.clip((m - (0.46 + (noise(5) * 0.10 + noise(2.2) * 0.05) * rough)) / 0.16 + 0.5, 0, 1)
        return cv2.resize(m, (w, h), interpolation=cv2.INTER_AREA), -lo * PPM           # and where its breast is


# ---- the ones that were kept. W: how high the arm goes, how high the hand goes, how shut it is
W = lambda up, hand, fold=0.05, **k: dict(up=up, hand=hand, fold=fold, **k)
B = lambda seed, **k: (seed, k)
KEPT = [
    # wings open, from behind and from above; pushing down; on their way up; as high as they go; braking, claws in front; on one wing; falling on something; turning over; hanging from nothing; taking off, going back
    B(1001, yaw=8, roll=-10, left=W(8, 16, 0.05, spread=1.15), right=W(12, 20, 0.05, spread=1.15), neck=(12, -6), tail=0.7, bare=0.54, worn=0.68, wild=0.92),
    B(1010, yaw=-28, pitch=6, roll=16, left=W(16, 28, 0.05, sweep=8), right=W(10, 24, 0.05, sweep=6), neck=(-30, -12), tail=0.8, bare=0.7, worn=0.37, wild=0.9),
    B(1013, yaw=-28, pitch=6, roll=16, left=W(16, 28, 0.05, sweep=8), right=W(10, 24, 0.05, sweep=6), neck=(-30, -12), tail=0.8, bare=0.7, worn=0.6, wild=0.78),
    B(1022, yaw=62, pitch=-4, roll=-20, left=W(12, 24, 0.05, sweep=10, spread=1.2), right=W(8, 14, 0.05, sweep=10, spread=1.2), neck=(16, -4), tail=0.9, bare=0.71, worn=0.54, wild=0.76),
    B(1030, yaw=164, pitch=4, roll=8, left=W(14, 26, 0.05, sweep=6), right=W(19, 31, 0.05, sweep=8), neck=(-18, -14), tail=0.7, legs='down', bones=1, bare=0.9, worn=0.48, wild=0.78),
    B(1043, yaw=35, pitch=4, left=W(-26, -40, 0.05, sweep=16, bend=0.24), right=W(-22, -34, 0.05, sweep=16, bend=0.24), neck=(0, -8), bare=0.63, worn=0.5, wild=0.84),
    B(1052, yaw=100, pitch=1, roll=-15, left=W(-30, -40, 0.05, sweep=18, bend=0.24), right=W(-21, -35, 0.05, sweep=18, bend=0.24), neck=(6, -8), bones=1, bare=0.8, worn=0.51, wild=0.82),
    B(1063, yaw=143, pitch=4, roll=-5, left=W(-22, -34, 0.05, sweep=14, bend=0.22), right=W(-17, -29, 0.05, sweep=16, bend=0.22), neck=(-10, -14), beak=0.35, bare=0.44, worn=0.57, wild=0.85),
    B(1071, yaw=58, pitch=7, roll=-11, left=W(48, 16, 0.3), right=W(44, 10, 0.34), neck=(-12, -10), beak=0.3, bare=0.57, worn=0.39, wild=0.8),
    B(1081, yaw=102, pitch=12, roll=-15, left=W(45, 15, 0.36), right=W(56, 26, 0.3), neck=(10, -14), legs='down', bare=0.76, worn=0.52, wild=0.82),
    B(1083, yaw=102, pitch=12, roll=-15, left=W(45, 15, 0.36), right=W(56, 26, 0.3), neck=(10, -14), legs='down', bare=0.59, worn=0.61, wild=0.88),
    B(1090, yaw=15, pitch=12, left=W(46, 8, 0.34), right=W(52, 14, 0.3), neck=(25, -16), bare=0.7, worn=0.69, wild=0.78),
    B(1101, yaw=84, pitch=14, left=W(66, 78, 0.05, sweep=-6), right=W(58, 72, 0.05, sweep=-6), neck=(0, -22), beak=0.4, legs='down', bones=1, bare=0.8, worn=0.58, wild=0.73),
    B(1112, yaw=129, pitch=1, roll=6, left=W(63, 77, 0.05), right=W(50, 64, 0.05), neck=(20, -24), beak=0.3, legs='front', bare=0.53, worn=0.48, wild=0.8),
    B(1122, yaw=38, pitch=16, roll=10, left=W(70, 84, 0.05), right=W(62, 74, 0.05), neck=(-20, -16), legs='down', bare=0.62, worn=0.41, wild=0.71),
    B(1131, yaw=111, pitch=46, roll=21, left=W(43, 55, 0.05, sweep=26, twist=-20, spread=1.3), right=W(28, 40, 0.05, sweep=24, twist=-20, spread=1.3), neck=(0, -40), beak=0.45, tail=1, tail_up=30, legs='front', bare=0.75, worn=0.46, wild=0.89),
    B(1142, yaw=75, pitch=56, roll=-11, left=W(23, 35, 0.05, sweep=30, twist=-24, spread=1.35), right=W(32, 46, 0.05, sweep=28, twist=-24, spread=1.35), neck=(8, -46), beak=0.5, tail=1, tail_up=34, legs='front', bones=1, bare=0.9, worn=0.56, wild=0.86),
    B(1151, yaw=-180, pitch=33, roll=-8, left=W(46, 60, 0.05, sweep=22, twist=-16, spread=1.3), right=W(27, 39, 0.05, sweep=26, twist=-16, spread=1.3), neck=(-24, -30), tail=1, tail_up=24, legs='front', bare=0.52, worn=0.56, wild=0.8),
    B(1162, yaw=60, pitch=3, roll=51, left=W(23, 31, 0.05, spread=1.15), right=W(28, 36, 0.05, spread=1.15), neck=(-16, -4), tail=0.7, bare=0.76, worn=0.55, wild=0.83),
    B(1172, yaw=115, pitch=6, roll=-54, left=W(10, 20, 0.05, spread=1.2), right=W(6, 14, 0.05, spread=1.2), neck=(24, -8), tail=0.8, bones=1, bare=0.8, worn=0.38, wild=0.81),
    B(1170, yaw=115, pitch=6, roll=-54, left=W(10, 20, 0.05, spread=1.2), right=W(6, 14, 0.05, spread=1.2), neck=(24, -8), tail=0.8, bones=1, bare=0.8, worn=0.49, wild=0.77),
    B(1181, yaw=213, pitch=4, roll=67, left=W(15, 27, 0.05), right=W(5, 11, 0.05), neck=(-20, -10), legs='down', bare=0.63, worn=0.55, wild=0.71),
    B(1192, yaw=114, pitch=-41, left=W(23, 9, 0.62), right=W(22, 10, 0.68), neck=(0, 10), tail=0.12, bare=0.72, worn=0.48, wild=0.8),
    B(1202, yaw=155, pitch=-36, roll=-14, left=W(36, 24, 0.5), right=W(26, 18, 0.58), neck=(8, 8), beak=0.3, tail=0.2, legs='front', bare=0.63, worn=0.48, wild=0.81),
    B(1222, yaw=75, pitch=10, roll=158, left=W(30, 44, 0.1), right=W(-20, 6, 0.45), neck=(40, 30), beak=0.4, legs='down', bones=1, bare=0.58, worn=0.39, wild=0.98),
    B(1230, yaw=20, pitch=-20, roll=118, left=W(46, 60, 0.05, spread=1.2), right=W(10, -20, 0.5), neck=(-40, 20), legs='down', bare=0.7, worn=0.54, wild=0.88),
    B(1233, yaw=20, pitch=-20, roll=118, left=W(46, 60, 0.05, spread=1.2), right=W(10, -20, 0.5), neck=(-40, 20), legs='down', bare=0.7, worn=0.5, wild=0.78),
    B(1240, yaw=118, pitch=29, roll=-119, left=W(15, -7, 0.4), right=W(49, 67, 0.05, spread=1.2), neck=(30, 24), beak=0.4, legs='front', bare=0.47, worn=0.62, wild=0.94),
    B(1253, yaw=98, pitch=39, roll=4, left=W(-45, -65, 0.12, bend=0.02), right=W(-46, -68, 0.16, bend=0.02), neck=(16, -86), tail=0.3, tail_up=-14, legs='down', bones=1, bare=1, worn=0.7, wild=0.97),
    B(1262, yaw=154, pitch=68, roll=13, left=W(24, -28, 0.2, bend=0.02), right=W(-42, -70, 0.2, bend=0.02), neck=(-30, -90), tail=0.3, legs='down', bones=1, bare=1, worn=0.75, wild=0.95),
    B(1272, yaw=34, pitch=36, roll=-9, left=W(39, 57, 0.05, sweep=12, spread=1.2), right=W(35, 51, 0.05, sweep=10, spread=1.2), neck=(0, -18), tail=0.9, tail_up=-10, legs='down', bare=0.61, worn=0.4, wild=0.72),
    B(1282, yaw=107, pitch=26, roll=47, left=W(59, 71, 0.05), right=W(-13, -27, 0.3), neck=(-60, -14), beak=0.3, tail=0.8, legs='back', bare=0.77, worn=0.48, wild=0.86),
    B(1291, yaw=-17, pitch=32, roll=-41, left=W(0, -16, 0.25), right=W(61, 75, 0.05), neck=(62, -10), tail=0.9, legs='down', bones=1, bare=0.66, worn=0.35, wild=0.72),
]


def plume(seed):
    """One feather that has come away, and has stopped falling."""
    b = Bird.__new__(Bird); b.r = r = np.random.default_rng(seed); b.out = []; b.seen = []; b.worn, b.size = 0.8, 1.0; b.M = turn(r.normal(0, 1, 3), r.uniform(0, 2 * math.pi))
    while abs(float(b.M[:, 1] @ (0, DEEP, UPS))) < 0.55 or math.hypot(b.M[0, 2], b.M[1, 2] * UPS - b.M[2, 2] * DEEP) < 0.75: b.M = turn(r.normal(0, 1, 3), r.uniform(0, 2 * math.pi))          # not by its edge, nor by its end
    L = r.uniform(0.17, 0.32)
    b.feather(np.zeros(3), np.array([0, 0, 1.0]), np.array([0, 1.0, 0]), L, L * r.uniform(0.085, 0.12), bend=r.uniform(-0.5, 0.5), curl=r.uniform(-0.45, 0.45)); q = b.flat(np.array([[0, 0, 0], [0, 0, -L * 0.13]])); b.out.append(('l', q[0], q[1], 0.0030, 0.0012)); return b


def one(job):
    b = Bird(KEPT[job[1]][0], **KEPT[job[1]][1]) if job[0] == 'bird' else plume(5000 + job[1]); return b.ink(1.0 if job[0] == 'bird' else 0.7)


def pack(ims, W, gap=5):
    """Rows, the tallest first; the small ones go where there is room left."""
    at, rows, end = [None] * len(ims), [], gap                                        # a row: where it starts, how high it is, how full
    for i in sorted(range(len(ims)), key=lambda i: -ims[i].shape[0]):
        h, w = ims[i].shape; row = next((q for q in rows if q[2] + w + gap <= W and h <= q[1]), None)
        if not row: row = [end, h, gap]; rows.append(row); end += h + gap
        at[i] = (row[2], row[0]); row[2] += w + gap
    return at, end


if __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor
    out, table = sys.argv[1], sys.argv[2]
    with ProcessPoolExecutor() as ex: got = list(ex.map(one, [('bird', i) for i in range(len(KEPT))] + [('plume', i) for i in range(10)]))
    ims = [g[0] for g in got]; W_, (at, H) = 2048, pack(ims, 2048); H = int(math.ceil(H / 64) * 64); sheet = np.zeros((H, W_), np.uint8)
    for m, (x, y) in zip(ims, at): sheet[y:y + m.shape[0], x:x + m.shape[1]] = np.round(np.clip(m, 0, 1) * 255)
    cv2.imwrite(f'{out}/birds.webp', cv2.cvtColor(sheet, cv2.COLOR_GRAY2BGR), [cv2.IMWRITE_WEBP_QUALITY, 82])
    row = lambda i, more='': '[' + ', '.join(str(int(round(v))) for v in (*at[i], ims[i].shape[1], ims[i].shape[0], *got[i][1])) + more + ']'
    n = len(KEPT); js = [row(i, ', %d' % (((KEPT[i][1].get('yaw', 0) + 180) % 360) - 180)) for i in range(n)], [row(i) for i in range(n, len(ims))]
    wrap = lambda l: ',\n'.join('    ' + ', '.join(l[i:i + 5]) for i in range(0, len(l), 5))
    open(table, 'w').write(f"""// Written by tools/birds.py. Where each of the black birds is in birds.webp: left, top, width, height, where its breast is, and which way it goes (degrees: 0 away from us, 90 to the right).
export const FLOCK = {{
  ppm: {PPM}, w: {W_}, h: {H},
  birds: [
{wrap(js[0])},
  ],
  plumes: [
{wrap(js[1])},
  ],
}};
""")
    print('birds', (W_, H), n, 'and', len(ims) - n)
    if '--look' in sys.argv: cv2.imwrite(sys.argv[sys.argv.index('--look') + 1], 255 - (sheet * 0.96).astype(np.uint8))
