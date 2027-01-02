"""The few seconds before a life, when the White Lady comes to where he is hidden (src/ui/dawn.js): public/assets/dawn/<name>.mp4 for a phone that stands, <name>-large.mp4 for one that lies on its side.

    python3 tools/dawn.py <folder> [name ...]     the folder has the shots and the paintings that STORY names

In greys: the game prints them itself, in the inks and the dots of the film of the first screen. She does not walk and hardly moves, only her veils are alive, and nothing is ever lit by a beam. Each place tells it its own way, in one shot, and at the end it is the thing he hides in that is lit:
  puits      close: her hand comes down on the rim
  maison     her veils only, over the black hole in the floor
  cage       close: her hand comes in between the bars, over somebody who is huddled there
  grotte     nobody: her light round the edge of the rock, and the end of a veil
  barque     she is hardly more than a point on the sea
  fosse      close: her arm goes down in the grave
  charrette  close: her finger, that is nothing but light, slides along the wheel
  armoire    from inside, between the two doors
  camp       close to the ground: her feet, that are nothing but light, float over the mud, a dead man and a dead fire
A painting never bends: where nothing was filmed there are two of them, with her and without her, and only what is cloth moves over the one that is empty.
Everything is painted wide. The tall one is the middle of it, and its light is made for it. Small: the game has fewer dots than that. Needs numpy, scipy, opencv and ffmpeg.
"""
import os, subprocess, sys
import cv2
import numpy as np

FPS, SHAPES = 24, (('', 432, 768), ('-large', 896, 504))
LASTS = 5.88                                               # seconds: all of them (tools/dawn_sound.py)
MOST = 600e3                                               # bytes: none of them is heavier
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


bent = lambda f, x, y: cv2.remap(np.float32(f), np.float32(x), np.float32(y), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
def read(path, w=1280, h=720): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-vf', f'scale={w}:{h},format=gray', '-f', 'rawvideo', '-'], stdout=subprocess.PIPE, check=True).stdout, np.uint8).reshape(-1, h, w)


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
    # Cloth in a painting, that floats. loose: how free each point is, 0 to 1
    def floats(self, f, loose, t, much=1.0):
        if not hasattr(self, 'w1'): q = 1 if self.tall else 3; self.w1, self.w2 = noise(2, [(3 * q, 1), (6 * q, .4)]), noise(3, [(3 * q, 1), (6 * q, .4)])
        a = loose * self.S * much; sx, sy = self.x / self.S, self.y / self.S; return bent(f, self.x + a * (6 * np.sin(t * 1.15 + self.w1 * 1.3 + sy / 95) + 2 * np.sin(t * 1.9 + self.w2 * 2)), self.y - a * (5 * np.sin(t * 0.95 + self.w2 * 1.3 + sx / 80)))
    # Where each point of the glass is in the wide picture, for one who sees that much of it
    def where(self, cx, cy, high): return (self.x / W - 0.5) * W / H * high * 9 / 16 + cx, (self.y / H - 0.5) * high + cy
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
    v = read(os.path.join(g.folder, 'puits_B1.mp4'), 720, 1280); out = []; bare = v[-1].astype(np.float32); y, x = np.mgrid[0:1280, 0:720] / np.float32([[[1280]], [[720]]]); side = ease(0, 0.34, x) * ease(0, 0.24, 1 - x) if not g.tall else 1
    spot = np.exp(-((x - 0.43) / 0.17) ** 2 - ((y - 0.625) / 0.055) ** 2)
    for i in range(g.n):
        t = i / FPS; k = i / (g.n - 1); back = 2.95 - 2.55 * ease(0.02, 0.50, k) if k < 0.5 else 0.40 - 0.38 * ease(0.5, 1.1, k)          # it was filmed as it goes: turned round, it comes and lays itself down
        f = g.at(v, back).astype(np.float32); gone = ease(0.72, 0.93, k); touch = ease(0.40, 0.66, k); f = f * (1 - gone) + bare * gone; f = f * (1 - 0.62 * spot * (1 - touch)) * side; cx, cy, high = 0.5, (0.50 if g.tall else 0.53) + 0.015 * k, (0.90 if g.tall else 0.56) - 0.05 * k
        f = g.sees(f, cx, cy, high); X, Y = ((g.x - W / 2) / H * high * 1280 / 720 + cx), (g.y / H - 0.5) * high + cy; near = np.exp(-((X - 0.62) / 0.50) ** 2 - ((Y - 0.52) / 0.24) ** 2); stone = np.exp(-((X - 0.46) / 0.34) ** 2 - ((Y - 0.64) / 0.11) ** 2)
        f = np.clip(f - 0.03, 0, 1) * (0.30 + 1.15 * near * (1 - 0.55 * gone) + 1.0 * stone * touch) * 1.35; f = folds(f); tip = np.exp(-((X - 0.43) / 0.15) ** 2 - ((Y - 0.62) / 0.05) ** 2); out.append(np.clip(g.dust(f * ease(0, 0.10, k), t, tip * 0.5 * touch), 0, 1))
    return out


def maison(g):
    P, out = g.paint('maison_A'), []
    for i in range(g.n):
        t = i / FPS; k = i / (g.n - 1); cx, cy, high = 0.49, 0.825 + 0.010 * k, 0.345 + 0.045 * ease(0, 1, k); f = g.sees(P, cx, cy, high); X, Y = g.where(cx, cy, high); at_ = 0.72 - 0.44 * ease(0.02, 0.80, k); near = ease(0.02, 0.30, k) * (1 - ease(0.72, 0.94, k))
        hole = np.exp(-((X - 0.487) / 0.13) ** 2 - ((Y - 0.84) / 0.10) ** 2); f = np.clip(f - 0.03, 0, 1) * (0.12 + near * (0.35 + 1.5 * np.exp(-((X - at_) / 0.13) ** 2)) + 1.5 * hole * ease(0.55, 0.90, k)) * 1.45 * ease(0.645, 0.72, Y); f = folds(f)
        for s_, x0, x1, yy, turn, flip, much, d in ((2.5, 1.5, -0.35, 0.20, 200, True, 2.0, 0.00), (2.2, 1.6, -0.30, 0.44, 168, False, 1.7, 0.10), (2.9, 1.7, -0.10, 0.30, 188, True, 1.5, 0.22), (1.8, 1.4, 0.05, 0.64, 215, True, 1.5, 0.16)):
            u = ease(d - 0.1, d + 0.85, k); f = over(f, np.clip(g.veil(0.3 + 3.5 * k, s_, x0 + (x1 - x0) * u, yy + 0.06 * np.sin(t * 1.2 + d * 20), turn + 15 * np.sin(t * 0.7 + d * 20), flip) * much, 0, 0.92) * ease(d, d + 0.20, k) * (1 - ease(0.66, 0.94, k)))
        out.append(np.clip(g.dust(f * ease(0, 0.12, k), t, hole * 0.4 * ease(0.7, 0.95, k)), 0, 1))
    return out


def cage(g):
    v, out = g.film('cage_3'), []; bare = v[0].astype(np.float32)
    for i in range(g.n):
        t = i / FPS; k = i / (g.n - 1); cx, cy, high = (0.512 if g.tall else 0.52) - 0.012 * k, 0.47, 0.90 - 0.07 * ease(0, 1, k); there = (1.0 if g.tall else 0.5) * (1 - k / 0.76) + 5.0 * k / 0.76 if k < 0.76 else 5.0 - 0.5 * ease(0.76, 1.1, k)          # it comes, and goes back a little as it fades
        f = g.sees(bare, cx, cy, high); hers = g.sees(np.clip(g.at(v, there) - bare - 2, 0, 255), cx, cy, high); X, Y = g.where(cx, cy, high); come = ease(0.05, 0.70, k); here = ease(0, 0.10, k) * (1 - ease(0.74, 0.93, k))
        tip = np.exp(-((X - 0.485) / 0.07) ** 2 - ((Y - 0.50) / 0.10) ** 2); him = np.exp(-((X - 0.45) / 0.15) ** 2 - ((Y - 0.68) / 0.26) ** 2); from_ = np.exp(-((X - (0.74 - 0.22 * come)) / (0.11 + 0.17 * come)) ** 2)
        f = np.clip(f - 0.02, 0, 1) * (0.22 + 0.95 * from_ * here + (0.9 + 0.5 * ease(0.76, 0.96, k)) * him * ease(0.40, 0.80, k)) * 1.5 + hers * here * 1.55; f = folds(f + tip * ease(0.52, 0.74, k) * here * 0.6 * f); out.append(np.clip(g.dust(f * ease(0, 0.10, k), t, tip * 0.5 * ease(0.6, 0.85, k)), 0, 1))
    return out


def grotte(g):
    bare, out = g.paint('grotte_0').astype(np.float32), []; she = np.clip(g.paint('grotte_3').astype(np.float32) - bare - 4, 0, 255); h, w = she.shape; y, x = np.mgrid[0:h, 0:w] / np.float32([[[h]], [[w]]]); she *= ease(0.485, 0.495, x) * (1 - ease(0.72, 0.74, x)) * ease(0.40, 0.44, y) * (1 - ease(0.76, 0.79, y))
    for i in range(g.n):
        t = i / FPS; k = i / (g.n - 1); cx, cy, high = 0.515, 0.52 + 0.02 * k, 0.95 - 0.12 * ease(0, 1, k); f = g.sees(bare, cx, cy, high); X, Y = g.where(cx, cy, high); near = ease(0.05, 0.60, k) * (1 - ease(0.74, 0.98, k)); open_ = ease(0.500, 0.525, X) * (1 - ease(0.62, 0.74, X)) * ease(0.10, 0.25, Y)
        lx, ly = 0.60 - 0.07 * ease(0, 0.7, k), 0.36 + 0.22 * ease(0, 0.7, k); r = np.hypot((X - lx) / 0.16, (Y - ly) / 0.34); hers = g.floats(g.sees(she, cx, cy, high), ease(0.505, 0.60, X), t, 1.6)          # her veil alone: the cave stays still behind it
        ground = np.exp(-((X - 0.52) / 0.12) ** 2 - ((Y - 0.82) / 0.11) ** 2); f = np.clip(f - 0.03, 0, 1) * (0.10 + ((1.3 - 0.65 * open_) * np.exp(-(r / (0.55 + 0.75 * near)) ** 2) + 0.35) * near + 1.7 * ground * ease(0.50, 0.85, k)) * 1.35; f = folds(f)
        v = ease(0.12, 0.42, k) * (1 - ease(0.66, 0.92, k)); out.append(np.clip(over(f, folds(hers * 2.6) * v) * ease(0, 0.14, k), 0, 1))          # one never sees her: what there is of her comes from behind the rock
    return out


def barque(g):
    v, out = g.film('barque_2'), []; sky_, sand = (150, 250) if g.tall else (0, 110); x = (g.x - W / 2) / g.M; all_ = 720 + sky_ + sand
    Y, X = np.mgrid[0:720, 0:1280].astype(np.float32); near = 1 - ease(0.75, 1.0, np.hypot((X - 622) / 420, (Y - 262) / 128)); track = (1 - ease(50, 120, np.abs(X - 622))) * ease(340, 365, Y) * (1 - ease(491, 497, Y)); her = np.maximum(near, track)
    for i in range(g.n):
        k = i / (g.n - 1); f = g.at(v, 3.2 * ease(-0.15, 0.95, k)).astype(np.float32); there = f[:, np.abs(np.arange(1280) - 560)]; gone = ease(0.72, 0.93, k); f = f + (soft(there, 2) - f) * her * gone; high = (1.0 if g.tall else 720 / all_) * (1 - 0.05 * ease(0, 1, k)); cy = 0.5 if g.tall else 1 - high / 2
        low = f[590:715, 940:1280]; low = low * low.mean() / soft(low.mean(0)[None, :], 30); low = np.hstack([low, low[:, ::-1]])[:, :640]; low = np.roll(cv2.resize(low, (1280, 300), interpolation=cv2.INTER_CUBIC), 290, 1); seam = ease(0, 1, np.linspace(0, 1, 50))[:, None]; f = f.copy(); f[-50:] = f[-50:] * (1 - seam) + low[:50] * seam
        f = g.sees(np.vstack([np.full((sky_, 1280), 9, np.float32), f, low[50:50 + sand] * np.linspace(1, 0.15, sand)[:, None]]), 0.486, cy, high); y = (((g.y / H - 0.5) * high + cy) * all_ - sky_) / 720; boat = np.exp(-(x / (0.42 if g.tall else 0.50)) ** 2 - ((y - 0.83) / 0.14) ** 2); sky = 0.85 + 0.65 * np.exp(-(x / 0.55) ** 2); lit = ease(0.45, 0.86, k)          # higher than the painting: more black over her, and she is smaller
        f = np.clip(f - 0.035, 0, 1) * (sky * (1 - 0.62 * ease(0.74, 1, k)) + boat * (0.25 + 2.1 * lit)) * 1.25; f = folds(f); out.append(np.clip(f * ease(0, 0.20, k), 0, 1))
    return out


def fosse(g):
    v, out, thread = g.film('fosse_2'), [], threads(1 if g.tall else 3); y, x = g.y / H, (g.x - W / 2) / g.M
    late = v[112]; bare = late.astype(np.float32); to = np.arange(540, 900); there = (to - 540) % 230; there = 418 + np.where(there < 115, 115 - there, there - 115); bare[512:690, to] = late[512:690, there]; bare *= ease(508, 528, np.arange(720))[:, None]          # its wall without her arm and her cloth: what one sees of it on the left, again and again
    for i in range(g.n):
        k = i / (g.n - 1); u = ease(-0.1, 0.80, k); cx, cy, high = 0.476, 0.69 + 0.10 * u, 0.44 + 0.02 * u; see = lambda a: (lambda q: np.clip(q + 0.5 * (q - soft(q, 3 * g.S)), 0, 1))(g.sees(a, cx, cy, high)); f = see(g.at(v, 0.1 + 4.6 * u)); X, Y = g.where(cx, cy, high)
        hole = np.exp(-(np.abs(X - 0.48) / 0.20) ** 4) * ease(0.68, 0.74, Y); f = np.clip(f - 0.04, 0, 1) * (0.55 + 0.75 * np.exp(-((X - 0.47) / 0.15) ** 2) + 0.4 * hole * ease(0.5, 0.88, k)) * (0.62 + 0.38 * ease(0.50, 0.66, Y)) * 1.12; f = leaves(folds(f), hole, thread, (k - 0.70) / 0.26, folds(np.clip(see(bare) - 0.04, 0, 1) * 2.1) * (0.45 + 0.55 * ease(0.70, 0.76, Y))); out.append(np.clip(g.dust(f * ease(0, 0.18, k), i / FPS, hole * 0.4 * ease(0.6, 0.9, k)), 0, 1))
    return out


def charrette(g):
    v, out = g.film('charrette_4'), []; bare = cv2.warpAffine(cv2.resize(g.paint('charrette_3_0'), (1280, 720)).astype(np.float32), np.float32([[0.9874, -0.0005, -2.5], [-0.0003, 0.9685, 0.27]]), (1280, 720), borderMode=cv2.BORDER_REPLICATE); y, x = np.mgrid[0:720, 0:1280] / np.float32([[[720]], [[1280]]])
    tips = np.array([(lambda w: w[0] + 6 if len(w) else np.nan)(np.where(f[300, :800] > 200)[0]) for f in v]) / 1280; tips = np.convolve(np.pad(tips, 8, 'edge'), np.ones(17) / 17, 'valid')          # where her finger is
    for i in range(g.n):
        t = i / FPS; k = i / (g.n - 1); at = 5.0 * ease(-0.06, 0.96, k); tip = float(np.interp(at * 24, np.arange(len(tips)), tips)); d = np.clip(g.at(v, at).astype(np.float32) - bare - 3, 0, 255); here = ease(0.02, 0.18, k) * (1 - ease(0.76, 0.94, k)); end = ease(0.70, 0.94, k)
        cx, cy, high = (0.520 + 0.022 * k) if g.tall else 0.56, 0.455, (0.80 if g.tall else 0.84) - 0.05 * k; X, Y = g.where(cx, cy, high); rim = (318 + (x * 1280 - 625) ** 2 / 840) / 720; above = 1 - ease(rim + 0.002, rim + 0.014, y)
        lit = ease(0.76, 0.90, soft((d + bare) / 255, 0.8)) * above; f = g.sees(bare, cx, cy, high); hers = g.sees(d * above, cx, cy, high); hand = g.sees(lit * 255, cx, cy, high)
        near = np.exp(-((X - tip) / 0.075) ** 2 - ((Y - 0.49) / 0.085) ** 2); wake = (1 - ease(tip - 0.01, tip + 0.05, X)) * ease(0.38, 0.47, X) * np.exp(-((Y - 0.49) / 0.06) ** 2); all_ = np.exp(-((X - 0.50) / 0.17) ** 2 - ((Y - 0.56) / 0.17) ** 2)          # the wood she has touched keeps a little of it
        f = np.clip(f - 0.03, 0, 1) * (0.55 + 3.2 * near * here + 1.3 * wake * ease(0.1, 0.3, k) + 2.0 * all_ * end) * 1.35; f = folds(f); f = over(f, np.clip(hers * 0.98, 0, 1) * here); f = over(f, np.maximum(hand, (soft(hand, 9 * g.S) * 0.4 + soft(hand, 30 * g.S) * 0.28) * (1 - 0.85 * ease(0.25, 0.55, hers))) * here); out.append(np.clip(f * ease(0, 0.10, k), 0, 1))
    return out


def armoire(g):
    v, wood, out = g.film('camp'), g.paint('armoire_P').astype(np.float32) / 255, []; L = cv2.rotate(wood[330:480, 60:1300], cv2.ROTATE_90_CLOCKWISE); L = np.hstack([L, L[:, ::-1]] * 2) if not g.tall else L; L = np.clip(cv2.resize(L, (W, H), interpolation=cv2.INTER_AREA) * 1.7, 0, 1); y, x = g.y / H, (g.x - W / 2) / g.M + 0.5; r = W / g.M
    for i in range(g.n):
        k = i / (g.n - 1); gap = 0.030 + 0.05 * ease(0, 0.5, k) + 0.13 * ease(0.40, 0.80, k); c = 0.52 - 0.02 * k; lo, hi = c - gap / 2 + 0.012 * (y - 0.5), c + gap / 2 + 0.02 * (y - 0.5)
        s = g.sees(g.at(v, 0.3 + 4.4 * k), 0.489, 0.40 - 0.06 * ease(0.2, 0.9, k), 0.80 - 0.50 * ease(0, 0.80, k)); s = folds(np.clip(s * 1.25 - 0.02, 0, 1)); s = over(s, np.full_like(s, ease(0.66, 0.84, k) * 0.34)); into = soft(((x > lo) & (x < hi)).astype(np.float32), 1.0); b = 0.25 + 0.75 * ease(0.05, 0.7, k)
        d = np.clip(np.where(x < lo, lo - x, x - hi), 0, 9); rim = np.exp(-d / 0.012) * 0.75 + np.exp(-d / 0.10) * 0.30 + np.exp(-d / 0.35) * 0.10; f = L * rim * b * (0.35 + 0.65 * np.exp(-((y - 0.42) / 0.42) ** 2)) * 1.3 + np.exp(-d / 0.05) * 0.05 * b
        f = f * (1 - into) + s * into * (0.5 + 0.5 * ease(0, 0.25, k)) * (1 - 0.94 * ease(0.82, 0.97, k)); f = g.dust(f, i / FPS, np.exp(-d / 0.12) * 0.5 * b); out.append(np.clip(f * ease(0, 0.12, k) * (1 - 0.30 * ease(0.86, 1, k)), 0, 1))
    return out


# The painting without her, laid on the film to the pixel: what is under her when she goes.
def under(v, bare):
    bare = cv2.resize(bare, (1280, 720), interpolation=cv2.INTER_AREA); m = np.zeros((720, 1280), np.uint8); m[500:690, 60:1220] = 255; to = np.float32([[1, 0, -11], [0, 1, -18]])
    to = cv2.findTransformECC(bare, v[0], np.eye(2, 3, dtype=np.float32) + np.float32([[0, 0, 11], [0, 0, 18]]), cv2.MOTION_AFFINE, (3, 200, 1e-6), m, 5)[1]; return cv2.warpAffine(bare, to, (1280, 720), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE).astype(np.float32)


def camp(g):
    v, out = g.film('camp_3'), []; bare = under(v, g.paint('camp_11_0')); y, x = np.mgrid[0:720, 0:1280] / np.float32([[[720]], [[1280]]])
    smoke = np.maximum(ease(0.600, 0.612, x) * ease(0.42, 0.46, y), ease(0.535, 0.55, x) * ease(0.575, 0.59, y)) * (1 - ease(0.70, 0.74, y)); wisp = np.clip(bare - soft(cv2.erode(bare, np.ones((41, 41))), 12), 0, 255) * smoke * (1 - ease(0.62, 0.68, y)); bare = bare - wisp; bare = np.minimum(bare, cv2.medianBlur(np.float32(bare), 5) + 30)
    for i in range(g.n):
        t = i / FPS; k = i / (g.n - 1); cx, cy, high = 0.490, 0.487, 0.965; d = g.at(v, 4.9 * ease(-0.1, 1.05, k)).astype(np.float32) - bare; X, Y = g.where(cx, cy, high); come = ease(-0.1, 0.86, k); here = ease(0.02, 0.26, k) * (1 - ease(0.72, 0.92, k))
        big = 0.84 + 0.22 * come; she = np.clip(d - 3, 0, 255); lit = ease(0.35, 0.65, soft((cv2.morphologyEx(she.astype(np.float32), cv2.MORPH_CLOSE, np.ones((3, 3))) > 208).astype(np.float32), 1.7)) * ease(0.33, 0.40, y) * (1 - ease(0.66, 0.67, y)) * (x < 0.625); she = she * (1 - ease(0.42, 0.55, y)) * (1 - ease(0.58, 0.64, x) * ease(0.40, 0.47, y)) * (1 - lit)          # her feet are nothing but light
        nearer = lambda a: g.sees(cv2.warpAffine(a.astype(np.float32), np.float32([[big, 0, 0.495 * 1280 * (1 - big)], [0, big, 0]]), (1280, 720), flags=cv2.INTER_LINEAR), cx, cy, high); hers, lit = nearer(she), nearer(lit * 255)          # she comes nearer all of a piece, without a step
        f = g.sees(bare, cx, cy, high); air = g.sees(np.clip(d - 14, 0, 255) * soft(smoke.astype(np.float32), 9), cx, cy, high); foot = 0.655 * big; near = np.exp(-((X - 0.48) / 0.15) ** 2 - ((Y - foot - 0.06) / 0.16) ** 2); fire = np.exp(-((X - 0.53) / 0.13) ** 2 - ((Y - 0.80) / 0.15) ** 2)
        f = np.clip(f - 0.03, 0, 1) * (0.35 + 2.1 * near * here + 2.3 * fire * ease(0.45, 0.90, k)) * 1.25; f = folds(f); f = over(f, air * (0.9 + 0.8 * here)); f = over(f, folds(hers * 1.1, 0.7) * here); f = over(f, np.maximum(lit, soft(lit, 9 * g.S) * 0.5 + soft(lit, 30 * g.S) * 0.35) * here); out.append(np.clip(f * ease(0, 0.10, k), 0, 1))
    return out


STORY = {f.__name__: f for f in (puits, maison, cage, grotte, barque, fosse, charrette, armoire, camp)}


def makes(folder, name, tail, w, h, cloths):
    out = STORY[name](Glass(folder, w, h, cloths)); os.makedirs(ROOT, exist_ok=True); to = os.path.join(ROOT, name + tail + '.mp4')
    for crf in (22, 24, 26):                               # smoke costs more than stone
        p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'gray', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-vf', 'format=yuv420p', '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'veryslow', '-crf', str(crf), '-tune', 'film', '-movflags', '+faststart', to], stdin=subprocess.PIPE)
        for f in out: p.stdin.write((f * 255 + 0.5).astype(np.uint8).tobytes())
        p.stdin.close(); p.wait()
        if os.path.getsize(to) < MOST: break
    print(to, len(out) / FPS, 's,', os.path.getsize(to) // 1024, 'kB')


def main():
    folder, names = sys.argv[1], sys.argv[2:] or list(STORY); fade = lambda n: np.minimum(1, np.minimum(np.linspace(0, 1, n), np.linspace(1, 0, n)) * 2.6) ** 1.5
    cloths = [np.clip(f[0:330, 200:530].astype(np.float32) / 255 - 0.07, 0, 1) * 1.25 * fade(330)[:, None] * fade(330)[None, :] for f in read(os.path.join(folder, 'barque.mp4'))[:100]]
    for name in names:
        for shape in SHAPES: makes(folder, name, *shape, cloths)


if __name__ == '__main__': main()
