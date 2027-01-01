"""The few seconds before a life, when the White Lady comes to where he is hidden (src/ui/dawn.js): public/assets/dawn/<name>.mp4.

    python3 tools/dawn.py <she comes down.mp4> <her hand.png> <the same without it.png> <name>

In greys: the game prints them itself, in the inks and the dots of the film of the first screen. She does not walk and hardly moves: she comes down out of the black, and only her veils are alive. They pass in front of everything, and behind them one is close: her hand is on the thing he hides in. That one is a painting. Its cloth floats, a light grows in the stone, and she goes thread by thread; a ray stays there, with dust in it, the rest being black.
Small: the game has fewer dots than that. Needs numpy, scipy, opencv and ffmpeg.
"""
import os, subprocess, sys
import cv2
import numpy as np

W, H, FPS = 432, 768, 24
COMES, HAND = (0.35, 4.85, 4.10), 2.75                     # from, to, in seconds of the shot, and how long it lasts here; how long the other one does
MELTS = 0.95                                               # seconds from one to the other
AT, LEANS = (0.43, 0.60), 0.52                             # where she touches it, in parts of the picture; how far the ray leans to the left as it goes up
ROOT = os.path.join(os.path.dirname(__file__), '..', 'public', 'assets', 'dawn')
HER = np.float32([(235, 650), (240, 780), (300, 825), (375, 815), (450, 790), (490, 680), (570, 500), (535, 430), (450, 425), (330, 560)]) * (W / 720)      # her hand: it is cloth that floats, not that

ease = lambda a, b, x: (lambda k: k * k * (3 - 2 * k))(np.clip((x - a) / (b - a), 0, 1))
soft = lambda x, s: cv2.GaussianBlur(x, (0, 0), s)
over = lambda a, b: 1 - (1 - np.clip(a, 0, 1)) * (1 - np.clip(b, 0, 1))
grey = lambda p: cv2.resize(cv2.imread(p, 0), (W, H), interpolation=cv2.INTER_AREA).astype(np.float32) / 255


def noise(seed, cells):
    r = np.random.default_rng(seed); o = np.zeros((H, W), np.float32)
    for n, g in cells: o += cv2.resize(r.normal(size=(round(n * H / W) + 2, n + 2)).astype(np.float32), (W, H), interpolation=cv2.INTER_CUBIC) * g
    return o / o.std()


def moved(f, zoom, cx, cy, dx=0, dy=0): return cv2.warpAffine(f, np.float32([[zoom, 0, cx * W * (1 - zoom) + dx], [0, zoom, cy * H * (1 - zoom) + dy]]), (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)


# The whitest cloth keeps its folds: four inks would make one flat shape of it. k: how much of its relief is added; most: how white it may be
def folds(f, k=0.55, most=0.86):
    f = np.clip(f, 0, 3); wide = soft(f, 7); f = np.clip(f + (f - wide) * k * ease(0.3, 0.7, wide), 0, 3); knee = most - 0.30; return np.where(f > knee, knee + 0.30 * (1 - np.exp(-(f - knee) / 0.42)), f)


def main():
    come, hand, bare, name = sys.argv[1:5]; y, x = np.mgrid[0:H, 0:W].astype(np.float32)
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', come, '-vf', 'scale=720:1280,format=gray', '-f', 'rawvideo', '-'], stdout=subprocess.PIPE, check=True).stdout; big = np.frombuffer(raw, np.uint8).reshape(-1, 1280, 720)
    small = [cv2.resize(f, (W, H), interpolation=cv2.INTER_AREA).astype(np.float32) / 255 for f in big]; last = len(big) - 1.001
    def at(t, l=small): u = float(np.clip(t * 24, 0, last)); i = int(u); return l[i] * (1 - (u - i)) + l[i + 1] * (u - i)
    # Her veils, taken where there is only night behind them, and brought close: they pass in front of us.
    edge = np.minimum(np.linspace(0, 1, 330) * 5, 1)[None, :] * np.minimum(np.linspace(1, 0, 460) * 4, 1)[:, None]; cloth = [np.clip(f[0:460, 390:720].astype(np.float32) / 255 - 0.07, 0, 1) * 1.25 * edge for f in big]
    def veil(t, scale, px, py, turn, flip):
        c = at(t, cloth); c = c[:, ::-1] if flip else c; M = cv2.getRotationMatrix2D((165, 230), turn, scale * W / 330); M[:, 2] += (px * W - 165, py * H - 230); return soft(cv2.warpAffine(c.astype(np.float32), M, (W, H), flags=cv2.INTER_CUBIC), 0.8 * scale)
    n, m, k_ = round(COMES[2] * FPS), round(HAND * FPS), round(MELTS * FPS); a, b = [], []
    for i in range(n):
        k = i / (n - 1); f = moved(at(COMES[0] + (COMES[1] - COMES[0]) * k), 1.05 + 0.13 * ease(-0.3, 1.25, k), 0.5, 0.60); cy = H * (0.30 + 0.27 * ease(0.1, 1.05, k)); far = np.hypot((x - W / 2) / W, (y - cy) / H * 1.15)
        cloth_ = ease(0.10, 0.42, soft(f, 5)) * (y < cy + 0.34 * H); lit = np.exp(-(far / (0.26 + 0.34 * k)) ** 2) * (0.74 + 0.40 * k) + 0.16 + 0.18 * k; f = np.clip(f - 0.035, 0, 1) * np.maximum(lit, cloth_ * (1.02 + 0.10 * k)) * 1.26
        f = folds(f); f += 0.07 * ease(0.1, 1, k) * (1 - f) * np.exp(-(far / 0.34) ** 2)                      # the air round her is white too
        u = ease(0.62, 1.0, k); f = over(f, veil(0.4 + 3.4 * k, 1.9, -0.06 + 0.10 * k, 0.86 - 0.05 * k, 150, False) * (0.50 + 0.3 * u)); f = over(f, veil(1.0 + 3.4 * k, 2.1, 1.05 - 0.12 * k - 0.15 * u, 0.80 - 0.1 * u, 205, True) * (0.42 + 0.42 * u))
        a.append(np.clip(f * ease(0, 0.22, k), 0, 1))
    H0, P = grey(hand), grey(bare); ok = soft((cv2.erode((P > 0.004).astype(np.uint8), np.ones((3, 3))) * np.where((x > W * .09) & (x < W * .94) & (y > H * .08) & (y < H * .92), 1, 0)).astype(np.float32), 7); ok = ease(0.45, 1, ok); P = P * ok + np.minimum(H0, 0.10) * (1 - ok); glow = np.exp(-(((x / W - AT[0]) / 0.17) ** 2 + ((y / H - AT[1]) / 0.05) ** 2)); P *= 1 - 0.35 * glow
    H0 = folds(soft(H0, 0.9) * 0.93, 0, 0.84); body = np.zeros((H, W), np.uint8); cv2.fillPoly(body, [HER.astype(np.int32)], 1); away = cv2.distanceTransform(1 - body, cv2.DIST_L2, 5); floats = ease(6, 70, away) * ease(0.02, 0.10, soft(np.abs(H0 - P), 7)); w1, w2, thread = noise(2, [(3, 1), (6, .4)]), noise(3, [(3, 1), (6, .4)]), cv2.GaussianBlur(noise(5, [(7, 1), (16, .6), (34, .25)]), (0, 0), 2, None, 16)
    r = np.random.default_rng(4); motes = [(r.uniform(-1, 1), r.uniform(0, 1.0), r.uniform(0.01, 0.05), r.uniform(0, 6)) for _ in range(30)]
    for i in range(m):
        t = i / FPS; k = i / (m - 1); dx = floats * (5.5 * np.sin(t * 1.15 + w1 * 1.3 + y / 95) + 2 * np.sin(t * 1.9 + w2 * 2)); dy = floats * (4.5 * np.sin(t * 0.95 + w2 * 1.3 + x / 80) - 5 * t); f = cv2.remap(H0, x + dx, y - dy, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
        gone = ease(0.42, 0.96, k); cut = gone * 7.2 - 3.6; here = 1 - ease(-1.5, 1.5, cut - thread / thread.std() * 0.75 + (0.45 - y / H) * 1.2); f = P + (f * (1 + 0.15 * gone) - P) * here; shine = ease(0.10, 0.62, k); f = f + glow * (0.05 + 0.28 * shine) * (0.35 + f)
        q = np.hypot(x / W - AT[0], (y - H * AT[1]) / W); f = f * (1 - 0.86 * ease(0.52, 1, k) * ease(0.20, 0.62, q)) * 1.12; f = moved(f, 1.02 + 0.05 * k, *AT)
        # Where her hand was, a ray falls, and there is dust in it.
        up = (H * AT[1] - y) / W; off = (x / W - AT[0] + up * LEANS) / (0.17 + 0.05 * up); f = f + np.exp(-off ** 2 * 1.6) * ease(-0.14, 0.05, up) * (1 - 0.45 * np.clip(up, 0, 1)) * (0.86 + 0.14 * np.sin(off * 5 + 1)) * ease(0.44, 0.95, k) * 0.40
        for px, py, v, z in motes: u = py + t * v; mx, my = W * (AT[0] - u * LEANS + px * 0.15 + 0.012 * np.sin(t * 1.7 + z)), H * AT[1] - u * W; f += np.exp(-((x - mx) ** 2 + (y - my) ** 2) / 1.9) * 0.6 * ease(0.5, 0.95, k) * (0.6 + 0.4 * np.sin(t * 2.3 + z * 3))
        u = 1 - ease(0, 0.55, k); f = over(f, veil(2.6 + 1.8 * k, 2.2, 0.92 + 0.28 * k, 0.62 - 0.1 * k, 205, True) * 0.60 * u); f = over(f, veil(2.2 + 1.8 * k, 2.0, 0.06 - 0.25 * k, 0.80, 150, False) * 0.5 * u); b.append(np.clip(f, 0, 1))
    mix = [over(a[n - k_ + i] * (1 - ease(0.15, 1, i / (k_ - 1))), b[i] * ease(0, 0.85, i / (k_ - 1))) for i in range(k_)]; out = a[:n - k_] + mix + b[k_:]
    os.makedirs(ROOT, exist_ok=True); to = os.path.join(ROOT, name + '.mp4')
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'gray', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-vf', 'format=yuv420p', '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'veryslow', '-crf', '22', '-tune', 'film', '-movflags', '+faststart', to], stdin=subprocess.PIPE)
    for f in out: p.stdin.write((f * 255 + 0.5).astype(np.uint8).tobytes())
    p.stdin.close(); p.wait(); print(to, len(out) / FPS, 's,', os.path.getsize(to) // 1024, 'kB')


if __name__ == '__main__': main()
