"""The few seconds before a life, when the White Lady comes to where he is hidden (src/ui/dawn.js): public/assets/dawn/<name>.mp4 for a phone that stands, <name>-large.mp4 for one that lies on its side.

    python3 tools/dawn.py <folder> [name ...]     the folder has the shots and the paintings that STORY names

In greys: the game prints them itself, in the inks and the dots of the film of the first screen. She does not walk and hardly moves, only her veils are alive, and nothing is ever lit by a beam. Each place tells it its own way, in one shot, and at the end it is the thing he hides in that is lit:
  puits      she comes down out of the black and lands behind the well
  maison     a black hole in the floor; one goes back from it, and she is standing behind it
  cage       somebody is huddled behind the bars; she comes, and the shadows turn
  grotte     from the bottom of the cave: she is black against the night, and her veils come first
  barque     she is hardly more than a point on the sea; when she is gone it is the boat that is lit
  fosse      she kneels behind the grave and puts her arm down in it
  charrette  one goes along the wagon and she goes the other way: she does not stop
  armoire    from inside, between the two doors
  camp       one never sees her: her veils, and a hand on the blanket
Everything is painted wide. The tall one is the middle of it, and its light is made for it. Small: the game has fewer dots than that. Needs numpy, scipy, opencv and ffmpeg.
"""
import os, subprocess, sys
import cv2
import numpy as np

FPS, SHAPES = 24, (('', 432, 768), ('-large', 896, 504))
LASTS = 5.88                                               # seconds: all of them (tools/dawn_sound.py)
# What stands in front of her and the shot has put behind: it is laid over her again. Its corners, in the shot.
BEFORE = {'maison': [(684, 482), (808, 513), (747, 616), (628, 590)]}
ROOT = os.path.join(os.path.dirname(__file__), '..', 'public', 'assets', 'dawn')

ease = lambda a, b, x: (lambda k: k * k * (3 - 2 * k))(np.clip((x - a) / (b - a), 0, 1))
soft = lambda x, s: cv2.GaussianBlur(x, (0, 0), s)
over = lambda a, b: 1 - (1 - np.clip(a, 0, 1)) * (1 - np.clip(b, 0, 1))


def noise(seed, cells):
    r = np.random.default_rng(seed); o = np.zeros((H, W), np.float32)
    for n, g in cells: o += cv2.resize(r.normal(size=(round(n * H / W) + 2, n + 2)).astype(np.float32), (W, H), interpolation=cv2.INTER_CUBIC) * g
    return o / o.std()


def moved(f, zoom, cx, cy, dx=0, dy=0): return cv2.warpAffine(f, np.float32([[zoom, 0, cx * W * (1 - zoom) + dx], [0, zoom, cy * H * (1 - zoom) + dy]]), (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)


# The whitest cloth keeps its folds: four inks would make one flat shape of it. k: how much of its relief is added; most: how white it may be
def folds(f, k=0.55, most=0.86):
    f = np.clip(f, 0, 3); wide = soft(f, 7); f = np.clip(f + (f - wide) * k * ease(0.3, 0.7, wide), 0, 3); knee = most - 0.30; return np.where(f > knee, knee + 0.30 * (1 - np.exp(-(f - knee) / 0.42)), f)


def read(path): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-vf', 'scale=1280:720,format=gray', '-f', 'rawvideo', '-'], stdout=subprocess.PIPE, check=True).stdout, np.uint8).reshape(-1, 720, 1280)


# A picture of the wide painting, as much of it as this shape shows: all of it, or a tall piece whose middle is there.
def part(f, mid=0.5):
    h, w = f.shape[:2]; n = min(w, round(h * W / H)); a = int(np.clip(mid * w - n / 2, 0, w - n)); return cv2.resize(f[:, a:a + n], (W, H), interpolation=cv2.INTER_AREA if h > H else cv2.INTER_CUBIC).astype(np.float32) / 255, a / w, n / w


# What every place needs: the size of the picture, her veils when they are close to us, the dust.
class Glass:
    def __init__(self, folder, w, h, cloths):
        global W, H; W, H = w, h; self.folder = folder; self.M, self.S, self.tall, self.cloths = H * 9 / 16, H / 768, W < H, cloths; self.y, self.x = np.mgrid[0:H, 0:W].astype(np.float32); self.n = round(LASTS * FPS)
        r = np.random.default_rng(4); self.grains = [(r.uniform(), r.uniform(), r.uniform(0.3, 1), r.uniform(0, 6)) for _ in range(26 if self.tall else 44)]
    def film(self, name): return read(os.path.join(self.folder, name + '.mp4'))
    def paint(self, name): return cv2.imread(os.path.join(self.folder, name + '.png'), 0)
    def at(self, l, t): u = float(np.clip(t * 24, 0, len(l) - 1.001)); i = int(u); return l[i] * (1 - (u - i)) + l[i + 1] * (u - i)
    # As much of a wide picture as one sees from there: its middle and its height, in parts of it. 0 to 1.
    def sees(self, f, cx, cy, high):
        h, w = f.shape[:2]; k = high * h / H; cx = np.clip(cx, W * k / 2 / w, 1 - W * k / 2 / w) if W * k < w else 0.5; cy = np.clip(cy, high / 2, 1 - high / 2)
        f = soft(f.astype(np.float32), max(0.01, 0.42 * k)) if k > 1.2 else f.astype(np.float32); return np.clip(cv2.warpAffine(f, np.float32([[k, 0, cx * w - W * k / 2], [0, k, cy * h - H * k / 2]]), (W, H), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE) / 255, 0, 1)
    # Her veils, taken where there is only night behind them, and brought close: they pass in front of us. px: from the middle, in widths of a tall picture.
    def veil(self, t, scale, px, py, turn, flip):
        c = self.at(self.cloths, t); c = c[:, ::-1] if flip else c; h, w = c.shape; M_ = cv2.getRotationMatrix2D((w / 2, h / 2), turn, scale * self.M / w); M_[:, 2] += (W / 2 + (px - 0.5) * (self.M if self.tall else self.M * 2.3) - w / 2, py * H - h / 2); return soft(cv2.warpAffine(c, M_, (W, H), flags=cv2.INTER_CUBIC), 0.8 * scale * self.S)
    def dust(self, f, t, where):
        for a, b, c, z in self.grains:
            X, Y = int(W * ((a + 0.02 * np.sin(t * 1.3 + z)) % 1)), int(H * ((b + t * 0.015 * c) % 1))
            if 2 < X < W - 3 and 2 < Y < H - 3: f[Y - 1:Y + 2, X - 1:X + 2] += where[Y, X] * (0.5 + 0.5 * np.sin(t * 2 + z * 3))
        return f


def behind(g, name):
    big = g.film(name)
    if name not in BEFORE: return big
    one = np.zeros((720, 1280), np.uint8); cv2.fillPoly(one, [np.int32(BEFORE[name])], 255); one = soft(one.astype(np.float32) / 255, 1.2); return np.stack([(f * (1 - one) + big[0] * one).astype(np.uint8) for f in big])


def threads(q): v = cv2.GaussianBlur(noise(5, [(7 * q, 1), (16 * q, .6), (34 * q, .25)]), (0, 0), 2, None, 16); return v / v.std()


# She is gone, thread by thread, and it is the thing that is lit. on: how much of each point belongs to it, 0 to 1; k: how far it has come; bare: the same picture without her, if she was in front of it
def leaves(f, on, thread, k, bare=None, much=0.35): here = 1 - ease(-1.5, 1.5, ease(0, 1, k) * 7.2 - 3.6 - thread * much); return f * here + (1 - here) * (f if bare is None else bare) * np.clip(0.05 + on, 0, 1)


def puits(g):
    M, S, x, y = g.M, g.S, g.x, g.y; (t0, t1), small, out, wide, thread = (0.0, 3.2), [part(f)[0] for f in g.film('puits')], [], 1 if g.tall else 1.9, threads(1 if g.tall else 3)
    for i in range(g.n):
        q = i / (g.n - 1); k = min(1, q / 0.68); zoom = 1.04 + 0.14 * ease(-0.3, 1.25, q); f = moved(g.at(small, t0 + (t1 - t0) * (1 - (1 - k) ** 1.5) + 0.25 * max(0, q - 0.68)), zoom, 0.5, 0.62); bare = folds(np.clip(moved(small[0], zoom, 0.5, 0.62) - 0.03, 0, 1) * 2.5); cy = H * (0.34 + 0.20 * ease(0.1, 0.9, k)); far = np.hypot((x - W / 2) / M / wide, (y - cy) / H * 1.15)
        X, Y = ((x / W - 0.5) / zoom) * W / H * 9 / 16 + 0.5, (y / H - 0.62) / zoom + 0.62; well = (1 - ease(0.55, 1.55, np.hypot((X - 0.5) / 0.115, (Y - 0.79) / 0.17))) * ease(0.60, 0.72, Y)
        cloth_ = ease(0.10, 0.42, soft(f, 5 * S)) * (1 - ease(0.26, 0.46, (y - cy) / H)); lit = np.exp(-(far / (0.28 + 0.34 * k)) ** 2) * (0.80 + 0.40 * k) + 0.16 + 0.20 * k + 1.1 * well * ease(0.55, 0.85, q); f = np.clip(f - 0.03, 0, 1) * np.maximum(lit, cloth_ * (1.02 + 0.10 * k)) * 1.34
        f = folds(f); f += 0.07 * ease(0.1, 1, k) * (1 - f) * np.exp(-(far / 0.34) ** 2); f = leaves(f, well, thread, (q - 0.68) / 0.28, bare)                      # the air round her is white too
        u = ease(0.62, 1.0, k) * (1 - ease(0.74, 0.94, q)); f = over(f, g.veil(0.4 + 3.4 * k, 1.9, -0.06 + 0.10 * k, 0.90 - 0.05 * k, 150, False) * (0.40 + 0.4 * u) * (1 - ease(0.74, 0.94, q))); f = over(f, g.veil(1.0 + 3.4 * k, 2.1, 1.05 - 0.12 * k - 0.15 * u, 0.86 - 0.14 * u, 205, True) * (0.34 + 0.5 * u) * (1 - ease(0.70, 0.92, q)))
        out.append(np.clip(f * ease(0, 0.16, q), 0, 1))
    return out


def maison(g):
    big, out, thread = behind(g, 'maison'), [], threads(1 if g.tall else 3)
    for i in range(g.n):
        k = i / (g.n - 1); u = ease(0.10, 0.70, k); cx, cy, high = 0.478 + 0.016 * u, 0.83 - 0.31 * u, 0.33 + 0.58 * u; f = g.sees(g.at(big, 1.25 + 0.8 * min(1, k / 0.9)), cx, cy, high); X, Y = (g.x / W - 0.5) * W / H * high * 9 / 16 + cx, (g.y / H - 0.5) * high + cy          # X, Y: where that is in the shot
        her = np.exp(-((X - 0.494) / 0.17) ** 2 - ((Y - 0.56) / 0.34) ** 2); hole = np.exp(-((X - 0.487) / 0.15) ** 2 - ((Y - 0.84) / 0.11) ** 2) * ease(0.64, 0.76, Y + 0.9 * np.clip(X - 0.52, 0, 0.1)); f = np.clip(f - 0.03, 0, 1) * (0.10 + 0.30 * u + 0.95 * her * ease(0.14, 0.56, k) + (0.75 + 0.9 * ease(0.66, 0.92, k)) * hole) * 1.45; f = folds(f)
        f = leaves(f, 1.3 * hole, thread, (k - 0.70) / 0.26); v = ease(0.50, 0.72, k) * (1 - ease(0.78, 0.96, k)); f = over(f, g.veil(1.0 + 3.4 * k, 2.1, 1.35 - 0.55 * ease(0.45, 1, k), 0.80, 205, True) * 0.6 * v); out.append(np.clip(f * ease(0, 0.12, k), 0, 1))
    return out


def cage(g):
    v, out, thread = g.film('cage_2'), [], threads(1 if g.tall else 3); y, x = g.y / H, (g.x - W / 2) / g.M
    for i in range(g.n):
        k = i / (g.n - 1); high = 0.95 - 0.17 * ease(0, 1, k); cy = 0.52 + 0.05 * k; f = g.sees(g.at(v, 0.1 + 4.8 * ease(-0.15, 0.92, k)), 0.487, cy, high); Y = (y - 0.5) * high + cy; X = x * high * 9 / 16 * 9 / 16 + 0.487
        him = np.exp(-((X - 0.485) / 0.125) ** 2 - ((Y - 0.66) / 0.20) ** 2) * ease(0.40, 0.56, Y + 0.25 * np.abs(X - 0.49)); f = np.clip(f - 0.035, 0, 1) * ((1.0 + 0.45 * k) * (0.35 + 0.75 * np.exp(-(x / 0.75) ** 2)) + 1.5 * him * ease(0.35, 0.85, k)) * 1.35; f = leaves(folds(f), 1.4 * him, thread, (k - 0.70) / 0.26); out.append(np.clip(g.dust(f * ease(0, 0.18, k), i / FPS, him * 0.35 * ease(0.6, 0.9, k)), 0, 1))
    return out


def grotte(g):
    v, out, thread = g.film('grotte_2'), [], threads(1 if g.tall else 3); y, x = g.y / H, (g.x - W / 2) / g.M
    for i in range(g.n):
        k = i / (g.n - 1); f = g.sees(g.at(v, 0.1 + 4.8 * ease(-0.25, 1.05, k)), 0.495, 0.50 + 0.02 * k, 0.94 - 0.20 * ease(0, 1, k)); far = np.hypot(x / 0.9, (y - 0.48) / 0.75); f = np.clip(f - 0.03, 0, 1) * (0.50 + 0.80 * np.exp(-far ** 2 * 1.6)) * 1.36; f = folds(f)
        foot = 0.755 + 0.115 * ease(0.1, 1, k); low = np.exp(-((y - foot) / 0.055) ** 2 - (x / 0.24) ** 2); f = f * (1 - low * 0.9) + low * 0.9 * (soft(f, 26 * g.S) * 0.9 + 0.10)                      # she has no feet: a mist of her own light
        u = ease(0.50, 0.80, k) * (1 - ease(0.86, 1, k)); f = over(f, g.veil(0.6 + 3.2 * k, 2.3, 1.35 - 0.75 * ease(0.45, 1, k), 0.70, 205, True) * 0.75 * u); f = over(f, g.veil(1.2 + 3 * k, 2.1, -0.35 + 0.70 * ease(0.5, 1, k), 0.80 - 0.15 * k, 150, False) * 0.7 * u)
        f = leaves(f, 0.9 * np.exp(-(x / 0.40) ** 2 - ((y - 0.90) / 0.10) ** 2), thread, (k - 0.74) / 0.24); out.append(np.clip(g.dust(f * ease(0, 0.18, k), i / FPS, np.exp(-far ** 2 * 2) * 0.30), 0, 1))
    return out


def barque(g):
    v, out = g.film('barque_2'), []; y, x = g.y / H, (g.x - W / 2) / g.M
    Y, X = np.mgrid[0:720, 0:1280].astype(np.float32); near = 1 - ease(0.75, 1.0, np.hypot((X - 622) / 420, (Y - 262) / 128)); track = (1 - ease(50, 120, np.abs(X - 622))) * ease(340, 365, Y) * (1 - ease(470, 490, Y)); her = np.maximum(near, track)
    for i in range(g.n):
        k = i / (g.n - 1); f = g.at(v, 4.95 * ease(-0.15, 0.95, k)).astype(np.float32); there = np.roll(f, 560, 1); gone = ease(0.72, 0.93, k); f = f + (soft(there, 2) - f) * her * gone
        f = g.sees(f, 0.486, 0.60, 0.94 - 0.16 * ease(0, 1, k)); boat = np.exp(-(x / 0.52) ** 2 - ((y - 0.80) / 0.16) ** 2); sky = 0.85 + 0.65 * np.exp(-(x / 0.55) ** 2); lit = ease(0.45, 0.86, k)
        f = np.clip(f - 0.035, 0, 1) * (sky * (1 - 0.62 * ease(0.74, 1, k)) + boat * (0.25 + 2.1 * lit)) * 1.25; f = folds(f); out.append(np.clip(f * ease(0, 0.20, k), 0, 1))
    return out


def fosse(g):
    v, out, thread = g.film('fosse_2'), [], threads(1 if g.tall else 3); y, x = g.y / H, (g.x - W / 2) / g.M
    bare = v[0].copy(); to = np.arange(556, 872); there = (to - 556) % 260; there = 428 + np.where(there < 130, 130 - there, there - 130); bare[503:690, to] = v[0][503:690, there]; bare = np.where(np.arange(720)[:, None] < 500, 0, bare).astype(np.uint8)          # its wall without her arm and her cloth: what one sees of it on the left, again and again
    for i in range(g.n):
        k = i / (g.n - 1); high = 0.95 - 0.13 * ease(0, 1, k); cy = 0.52 + 0.05 * k; f = g.sees(g.at(v, 0.1 + 4.8 * ease(-0.1, 0.84, k)), 0.505, cy, high); Y = (y - 0.5) * high + cy; X = x * high * 9 / 16 * 9 / 16 + 0.505
        hole = np.exp(-(np.abs(X - 0.50) / 0.20) ** 4 - (np.abs(Y - 0.84) / 0.13) ** 4) * ease(0.68, 0.74, Y); f = np.clip(f - 0.04, 0, 1) * (0.30 + 0.85 * np.exp(-(x / 0.72) ** 2 - ((y - 0.50) / 0.55) ** 2) + 0.9 * hole * ease(0.5, 0.88, k)) * 1.2; f = leaves(folds(f), hole, thread, (k - 0.70) / 0.26, folds(np.clip(g.sees(bare, 0.505, cy, high) - 0.04, 0, 1) * 2.3)); out.append(np.clip(g.dust(f * ease(0, 0.18, k), i / FPS, hole * 0.4 * ease(0.6, 0.9, k)), 0, 1))
    return out


def charrette(g):
    v, out = g.film('charrette_2'), []; y, x = g.y / H, (g.x - W / 2) / g.M
    for i in range(g.n):
        k = i / (g.n - 1); u = 0.5 * k + 0.5 * ease(-0.1, 1.1, k); high = 0.86 if g.tall else 0.60; cx = (0.27 + 0.50 * u) if g.tall else (0.31 + 0.39 * u); f = g.sees(g.at(v, 0.1 + 4.8 * k), cx, 0.50 if g.tall else 0.44, high); X = x * high * 9 / 16 * 9 / 16 + cx
        her = 0.515 - 0.05 * k; light = np.exp(-((X - her) / 0.16) ** 2); end = ease(0.66, 1, k); f = np.clip(f - 0.03, 0, 1) * (0.22 + 1.15 * light * (1 - 0.9 * end) + 2.4 * end * np.exp(-((X - 0.74) / 0.15) ** 2 - ((y - 0.48) / 0.40) ** 2)) * 1.35; f = folds(f)
        w = ease(0.40, 0.62, k) * (1 - ease(0.78, 0.95, k)); f = over(f, g.veil(0.5 + 3.2 * k, 2.0, 1.5 - 1.9 * ease(0.30, 1, k), 0.56, 205, True) * 0.45 * w); out.append(np.clip(f * ease(0, 0.14, k), 0, 1))
    return out


def armoire(g):
    v, wood, out = g.film('camp'), g.paint('armoire_P').astype(np.float32) / 255, []; L = cv2.rotate(wood[330:480, 60:1300], cv2.ROTATE_90_CLOCKWISE); L = np.hstack([L, L[:, ::-1]] * 2) if not g.tall else L; L = np.clip(cv2.resize(L, (W, H), interpolation=cv2.INTER_AREA) * 1.7, 0, 1); y, x = g.y / H, (g.x - W / 2) / g.M + 0.5; r = W / g.M
    for i in range(g.n):
        k = i / (g.n - 1); gap = 0.030 + 0.05 * ease(0, 0.5, k) + 0.13 * ease(0.40, 0.80, k); c = 0.52 - 0.02 * k; lo, hi = c - gap / 2 + 0.012 * (y - 0.5), c + gap / 2 + 0.02 * (y - 0.5)
        s = g.sees(g.at(v, 0.3 + 4.4 * k), 0.489, 0.40 - 0.06 * ease(0.2, 0.9, k), 0.80 - 0.50 * ease(0, 0.80, k)); s = folds(np.clip(s * 1.25 - 0.02, 0, 1)); s = over(s, np.full_like(s, ease(0.66, 0.84, k) * 0.34)); into = soft(((x > lo) & (x < hi)).astype(np.float32), 1.0); b = 0.25 + 0.75 * ease(0.05, 0.7, k)
        d = np.clip(np.where(x < lo, lo - x, x - hi), 0, 9); rim = np.exp(-d / 0.012) * 0.75 + np.exp(-d / 0.10) * 0.30 + np.exp(-d / 0.35) * 0.10; f = L * rim * b * (0.35 + 0.65 * np.exp(-((y - 0.42) / 0.42) ** 2)) * 1.3 + np.exp(-d / 0.05) * 0.05 * b
        f = f * (1 - into) + s * into * (0.5 + 0.5 * ease(0, 0.25, k)) * (1 - 0.94 * ease(0.82, 0.97, k)); f = g.dust(f, i / FPS, np.exp(-d / 0.12) * 0.5 * b); out.append(np.clip(f * ease(0, 0.12, k) * (1 - 0.30 * ease(0.86, 1, k)), 0, 1))
    return out


def camp(g):
    (P, a_, n_), (B, _, _) = part(g.paint('camp_P'), 0.50), part(g.paint('camp_B'), 0.50); B = folds(soft(B, 0.9 * g.S) * 0.95, 0, 0.84); out = []; ax, ay = (0.481 - a_) / n_ * W, 0.715 * H; y, x = g.y / H, (g.x - W / 2) / g.M; r = W / g.M; glow = np.exp(-(((g.x - ax) / g.M / 0.20) ** 2 + ((g.y - ay) / H / 0.055) ** 2)); S = g.S
    for i in range(g.n):
        t = i / FPS; k = i / (g.n - 1); near = ease(0.05, 0.45, k) * (1 - 0.55 * ease(0.80, 1, k)); cx = 0.75 - 0.75 * ease(0, 0.5, k); f = P * (0.10 + 0.80 * near * np.exp(-((x - cx) / 0.75) ** 2) + 0.25 * near) * 1.35
        h = ease(0.44, 0.60, k) * (1 - ease(0.76, 0.92, k)); dy = (-26 * (1 - ease(0.42, 0.62, k)) - 34 * ease(0.74, 0.94, k)) * S; b = moved(B, 1, 0.5, 0.5, -dy * 0.7, dy); m = moved(soft((np.abs(B - P) > 0.05).astype(np.float32), 4 * S), 1, 0.5, 0.5, -dy * 0.7, dy); f = f * (1 - m * h) + b * 1.05 * m * h
        f += glow * 0.5 * ease(0.57, 0.72, k) * (0.3 + f) * (1 - 0.2 * ease(0.9, 1, k))
        for a, (s, x0, x1, yy, tu, fl, much, d) in enumerate(((2.3, 1.9, -0.55, 0.30, 205, True, 0.85, 0), (2.0, 1.7, -0.7, 0.62, 160, False, 0.6, 0.08), (2.8, 2.2, -0.6, 0.10, 190, True, 0.7, 0.16), (1.7, 1.6, -0.4, 0.86, 150, False, 0.55, 0.2))):
            f = over(f, g.veil(0.3 + 3.5 * k, s, x0 + (x1 - x0) * ease(d, d + 0.66, k), yy + 0.05 * np.sin(t * 1.3 + a), tu + 14 * np.sin(t * 0.7 + a), fl) * much)
        out.append(np.clip(moved(f, 1.02 + 0.05 * k, ax / W, 0.7) * ease(0, 0.10, k), 0, 1))
    return out


STORY = {f.__name__: f for f in (puits, maison, cage, grotte, barque, fosse, charrette, armoire, camp)}


def makes(folder, name, tail, w, h, cloths):
    out = STORY[name](Glass(folder, w, h, cloths)); os.makedirs(ROOT, exist_ok=True); to = os.path.join(ROOT, name + tail + '.mp4')
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'gray', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-vf', 'format=yuv420p', '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'veryslow', '-crf', '22', '-tune', 'film', '-movflags', '+faststart', to], stdin=subprocess.PIPE)
    for f in out: p.stdin.write((f * 255 + 0.5).astype(np.uint8).tobytes())
    p.stdin.close(); p.wait(); print(to, len(out) / FPS, 's,', os.path.getsize(to) // 1024, 'kB')


def main():
    folder, names = sys.argv[1], sys.argv[2:] or list(STORY); fade = lambda n: np.minimum(1, np.minimum(np.linspace(0, 1, n), np.linspace(1, 0, n)) * 2.6) ** 1.5
    cloths = [np.clip(f[0:330, 200:530].astype(np.float32) / 255 - 0.07, 0, 1) * 1.25 * fade(330)[:, None] * fade(330)[None, :] for f in read(os.path.join(folder, 'barque.mp4'))[:100]]
    for name in names:
        for shape in SHAPES: makes(folder, name, *shape, cloths)


if __name__ == '__main__': main()
