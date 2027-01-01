"""The few seconds before a life, when the White Lady comes to where he is hidden (src/ui/dawn.js): public/assets/dawn/<name>.mp4 for a phone that stands, <name>-large.mp4 for one that lies on its side.

    python3 tools/dawn.py <folder> <name> [name ...]     of the folder: <name>.mp4 (she comes down), <name>_B.png (her hand), <name>_P.png (the same without it), and barque.mp4, whose veils pass in front of all of them

In greys: the game prints them itself, in the inks and the dots of the film of the first screen. She does not walk and hardly moves: she comes down out of the black, lands behind the thing he hides in, and only her veils are alive. They pass in front of everything, and behind them one is close: her hand is on that thing. That one is a painting. Its cloth floats, a light grows where she touches, and she goes thread by thread; a ray stays there, with dust in it, the rest being black.
Everything is painted wide. The tall one is the middle of it, and its light is made for it. Small: the game has fewer dots than that. Needs numpy, scipy, opencv and ffmpeg.
"""
import os, subprocess, sys
import cv2
import numpy as np

FPS, SHAPES = 24, (('', 432, 768), ('-large', 896, 504))
LASTS, HAND = 4.10, 2.75                                   # how long each of the two lasts, in seconds
MELTS = 0.95                                               # seconds from one to the other
LEANS = 0.52                                               # how far the ray leans to the left as it goes up
# from, to: the part of the shot where she comes down, in seconds.  at: where her fingers are on the painting, in parts of it.  mid: the middle of the tall one, on the painting
SHOTS = {
    'barque': (0.0, 2.9, (0.474, 0.745), 0.51), 'armoire': (0.0, 2.5, (0.440, 0.695), 0.49), 'fosse': (0.0, 2.0, (0.453, 0.730), 0.50), 'maison': (0.0, 2.05, (0.447, 0.805), 0.49), 'camp': (0.0, 4.8, (0.481, 0.715), 0.52),
    'grotte': (0.0, 4.8, (0.468, 0.630), 0.51), 'cage': (0.0, 4.8, (0.447, 0.670), 0.49), 'charrette': (0.0, 4.8, (0.439, 0.705), 0.49), 'puits': (0.0, 3.2, (0.456, 0.740), 0.50),
}
# What stands in front of her and the shot has put behind: it is laid over her again. Its corners, in the shot.
BEFORE = {'maison': [(684, 482), (808, 513), (747, 616), (628, 590)]}
ROOT = os.path.join(os.path.dirname(__file__), '..', 'public', 'assets', 'dawn')
HER = np.float32([(-64, -107), (-62, -27), (-29, 3), (11, 3), (51, -14), (86, -72), (161, -192), (116, -262), (56, -222), (-4, -172)]) / 492      # her hand, from her fingers, in heights of the painting: it is cloth that floats, not that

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


def makes(folder, name, tail, w_, h_, cloths):
    global W, H; W, H = w_, h_; M, S, tall = H * 9 / 16, H / 768, W < H; y, x = np.mgrid[0:H, 0:W].astype(np.float32); t0, t1, at_, mid = SHOTS[name]
    big = read(os.path.join(folder, name + '.mp4'))
    if name in BEFORE: one = np.zeros((720, 1280), np.uint8); cv2.fillPoly(one, [np.int32(BEFORE[name])], 255); one = soft(one.astype(np.float32) / 255, 1.2); big = np.stack([(f * (1 - one) + big[0] * one).astype(np.uint8) for f in big])
    small = [part(f)[0] for f in big]; last = len(big) - 1.001
    def at(t, l=small): u = float(np.clip(t * 24, 0, len(l) - 1.001)); i = int(u); return l[i] * (1 - (u - i)) + l[i + 1] * (u - i)
    # Her veils, taken where there is only night behind them, and brought close: they pass in front of us. px: from the middle, in widths of a tall picture.
    def veil(t, scale, px, py, turn, flip):
        c = at(t, cloths); c = c[:, ::-1] if flip else c; h, w = c.shape; M_ = cv2.getRotationMatrix2D((w / 2, h / 2), turn, scale * M / w); M_[:, 2] += (W / 2 + (px - 0.5) * (M if tall else M * 2.3) - w / 2, py * H - h / 2); return soft(cv2.warpAffine(c, M_, (W, H), flags=cv2.INTER_CUBIC), 0.8 * scale * S)
    n, m, k_ = round(LASTS * FPS), round(HAND * FPS), round(MELTS * FPS); a, b = [], []; wide = 1 if tall else 1.9
    for i in range(n):
        k = i / (n - 1); f = moved(at(t0 + (t1 - t0) * (k if t1 > 4 else 1 - (1 - k) ** 1.5)), 1.04 + 0.14 * ease(-0.3, 1.25, k), 0.5, 0.62); cy = H * (0.34 + 0.20 * ease(0.1, 0.9, k)); far = np.hypot((x - W / 2) / M / wide, (y - cy) / H * 1.15)
        cloth_ = ease(0.10, 0.42, soft(f, 5 * S)) * (1 - ease(0.26, 0.46, (y - cy) / H)); lit = np.exp(-(far / (0.28 + 0.34 * k)) ** 2) * (0.80 + 0.40 * k) + 0.16 + 0.20 * k; f = np.clip(f - 0.03, 0, 1) * np.maximum(lit, cloth_ * (1.02 + 0.10 * k)) * 1.34
        f = folds(f); f += 0.07 * ease(0.1, 1, k) * (1 - f) * np.exp(-(far / 0.34) ** 2)                      # the air round her is white too
        u = ease(0.62, 1.0, k); f = over(f, veil(0.4 + 3.4 * k, 1.9, -0.06 + 0.10 * k, 0.90 - 0.05 * k, 150, False) * (0.40 + 0.4 * u)); f = over(f, veil(1.0 + 3.4 * k, 2.1, 1.05 - 0.12 * k - 0.15 * u, 0.86 - 0.14 * u, 205, True) * (0.34 + 0.5 * u))
        a.append(np.clip(f * ease(0, 0.22, k), 0, 1))
    (H0, left, span), (P, _, _) = (part(cv2.imread(os.path.join(folder, name + q), 0), mid) for q in ('_B.png', '_P.png')); AT = ((at_[0] - left) / span, at_[1]); ax, ay = AT[0] * W, AT[1] * H
    glow = np.exp(-(((x - ax) / M / 0.17) ** 2 + ((y - ay) / H / 0.05) ** 2)); P = P * (1 - 0.35 * glow); H0 = folds(soft(H0, 0.9 * S) * 0.95, 0, 0.84)
    body = np.zeros((H, W), np.uint8); cv2.fillPoly(body, [(HER * H + (ax, ay)).astype(np.int32)], 1); away = cv2.distanceTransform(1 - body, cv2.DIST_L2, 5) / S; floats = ease(6, 70, away) * ease(0.02, 0.10, soft(np.abs(H0 - P), 7 * S)) * S
    q_ = 1 if tall else 3; w1, w2, thread = noise(2, [(3 * q_, 1), (6 * q_, .4)]), noise(3, [(3 * q_, 1), (6 * q_, .4)]), cv2.GaussianBlur(noise(5, [(7 * q_, 1), (16 * q_, .6), (34 * q_, .25)]), (0, 0), 2, None, 16); sx, sy = x / S, y / S
    r = np.random.default_rng(4); motes = [(r.uniform(-1, 1), r.uniform(0, 1.0), r.uniform(0.01, 0.05), r.uniform(0, 6)) for _ in range(30)]
    for i in range(m):
        t = i / FPS; k = i / (m - 1); dx = floats * (5.5 * np.sin(t * 1.15 + w1 * 1.3 + sy / 95) + 2 * np.sin(t * 1.9 + w2 * 2)); dy = floats * (4.5 * np.sin(t * 0.95 + w2 * 1.3 + sx / 80) - 5 * t); f = cv2.remap(H0, x + dx, y - dy, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
        gone = ease(0.42, 0.96, k); cut = gone * 7.2 - 3.6; here = 1 - ease(-1.5, 1.5, cut - thread / thread.std() * 0.16 + (0.45 - y / H) * 1.6); f = P + (f * (1 + 0.15 * gone) - P) * here; shine = ease(0.10, 0.62, k); f = f + glow * (0.05 + 0.28 * shine) * (0.35 + f)
        q = np.hypot((x - ax) / M, (y - ay) / M); f = f * (1 - 0.86 * ease(0.52, 1, k) * ease(0.20, 0.62 if tall else 0.9, q)) * 1.12; f = moved(f, 1.02 + 0.05 * k, *AT)
        # Where her hand was, a ray falls, and there is dust in it.
        up = (ay - y) / M; off = ((x - ax) / M + up * LEANS) / (0.17 + 0.05 * up); f = f + np.exp(-off ** 2 * 1.6) * ease(-0.14, 0.05, up) * (1 - 0.45 * np.clip(up, 0, 1)) * (0.86 + 0.14 * np.sin(off * 5 + 1)) * ease(0.44, 0.95, k) * 0.40
        for px, py, v, z in motes: u = py + t * v; mx, my = ax + M * (-u * LEANS + px * 0.15 + 0.012 * np.sin(t * 1.7 + z)), ay - u * M; f += np.exp(-((x - mx) ** 2 + (y - my) ** 2) / 1.9) * 0.6 * ease(0.5, 0.95, k) * (0.6 + 0.4 * np.sin(t * 2.3 + z * 3))
        u = 1 - ease(0, 0.55, k); f = over(f, veil(2.6 + 1.8 * k, 2.2, 0.92 + 0.28 * k, 0.62 - 0.1 * k, 205, True) * 0.60 * u); f = over(f, veil(2.2 + 1.8 * k, 2.0, 0.06 - 0.25 * k, 0.80, 150, False) * 0.5 * u); b.append(np.clip(f, 0, 1))
    mix = [over(a[n - k_ + i] * (1 - ease(0.15, 1, i / (k_ - 1))), b[i] * ease(0, 0.85, i / (k_ - 1))) for i in range(k_)]; out = a[:n - k_] + mix + b[k_:]
    os.makedirs(ROOT, exist_ok=True); to = os.path.join(ROOT, name + tail + '.mp4')
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'gray', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-vf', 'format=yuv420p', '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'veryslow', '-crf', '22', '-tune', 'film', '-movflags', '+faststart', to], stdin=subprocess.PIPE)
    for f in out: p.stdin.write((f * 255 + 0.5).astype(np.uint8).tobytes())
    p.stdin.close(); p.wait(); print(to, len(out) / FPS, 's,', os.path.getsize(to) // 1024, 'kB')


def main():
    folder, names = sys.argv[1], sys.argv[2:]; fade = lambda n: np.minimum(1, np.minimum(np.linspace(0, 1, n), np.linspace(1, 0, n)) * 2.6) ** 1.5
    cloths = [np.clip(f[0:330, 200:530].astype(np.float32) / 255 - 0.07, 0, 1) * 1.25 * fade(330)[:, None] * fade(330)[None, :] for f in read(os.path.join(folder, 'barque.mp4'))[:100]]
    for name in names:
        for shape in SHAPES: makes(folder, name, *shape, cloths)


if __name__ == '__main__': main()
