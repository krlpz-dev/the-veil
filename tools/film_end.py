"""The end of the two films of the first screen: on the blow of the blade (tools/film_music.py) the title bursts into light, then small stars leave it, twinkle and go out, and it is alone in the dark: the title of the game, dot for dot.

    python3 tools/film_end.py <upright, large.mp4> <lying, large.mp4> <title.png> <folder>  ->  <folder>/tall.mp4, wide.mp4, to be given to tools/film.sh

title.png: the title as src/ui/word.js draws it (« The Veil », big, worn .6, tone 255, seed 29), one pixel a dot. The stars are those of the cards (src/ui/ascent.js).
Needs numpy, scipy, pillow and ffmpeg.
"""
import math, os, subprocess, sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

FPS, FIRST, LONG = 24, 710, 2.5                            # the picture of the blow (29.6 s), and how long the end lasts from there, the last instant being the title alone
BACK = np.array([11, 11, 11], np.uint8); WHITE = np.array([246, 253, 255], np.uint8); COLD = np.array([[11, 11, 11], [31, 52, 51], [97, 124, 113], [207, 198, 174], WHITE], np.uint8)
B4 = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16 + 1 / 32
STARS = 38
smooth = lambda v: (lambda u: u * u * (3 - 2 * u))(np.clip(v, 0, 1))


def printed(l):                                            # light, 0..1, in the five inks
    h, w = l.shape; v = np.clip(l, 0, 1) * 4; return np.minimum(np.floor(v + np.tile(B4, (h // 4 + 1, w // 4 + 1))[:h, :w]), 4).astype(int)


def sprite(kind, r, white=0.2):                            # ascent.js. -> ink of each dot, -1: none
    y, x = np.mgrid[-r:r + 1, -r:r + 1].astype(float); wide = 0.68 if kind == 2 else 1; X, Y, far = abs(x) / wide, abs(y), np.hypot(x, y); v = np.maximum(1 - (np.sqrt(X) + np.sqrt(Y)) / math.sqrt(r), 0)
    if kind == 1 and r > 5: v = np.maximum(v, (1 - (np.sqrt(abs(x + y) * 0.707) + np.sqrt(abs(x - y) * 0.707)) / math.sqrt(r * 0.62)) * 0.9)
    v = np.maximum(v, (1 - far / (r * 0.24 + 0.6)) * 0.9); air = printed(np.clip(1 - far / (r * 0.8), 0, 1) ** 1.6 * 0.3); return np.where(v > white, 4, np.where((v > 0.07) | (((x == 0) | (y == 0)) & (far < r * 0.86)), 3, np.where(v > 0, 2, np.where(air > 0, np.minimum(air, 2), -1))))


def ends(w, h, title):
    ink = np.array(Image.fromarray(title).resize((title.shape[1] * 2, title.shape[0] * 2), 0)); th, tw = ink.shape[:2]; X, Y = (w - tw) // 2, (h - th) // 2; on = np.zeros((h, w), bool); on[Y:Y + th, X:X + tw] = ink[..., 3] > 0; own = np.zeros((h, w, 3), np.uint8); own[Y:Y + th, X:X + tw] = ink[..., :3]
    yy, xx = np.mgrid[0:h, 0:w].astype(float); rows, cols = np.nonzero(on); cx, cy = (cols.min() + cols.max()) / 2, (rows.min() + rows.max()) / 2; mask = on.astype(float); half = (cols.max() - cols.min()) / 2
    # The rays: the letters themselves, drawn out from the middle.
    rays = np.zeros((h, w)); n = 70
    for k in range(n): z = 1 + 2.6 * (k / n) ** 1.3; rays = np.maximum(rays, map_coordinates(mask, [cy + (yy - cy) / z, cx + (xx - cx) / z], order=1) * (1 - k / n) ** 1.1)
    halo = gaussian_filter(mask, 26); halo /= halo.max(); near = gaussian_filter(mask, 5); near /= near.max()
    rnd = np.random.RandomState(12); order = gaussian_filter(rnd.rand(h, w), 5); order = np.argsort(np.argsort(order[on])) / on.sum(); cool = np.ones((h, w)); cool[on] = order
    stars = []
    for i in range(STARS):
        k = rnd.randint(len(rows)) if i % 3 else int(np.argsort(cols)[int((i + 0.5) / STARS * len(cols))]); big = i % 6 == 2; r = 15 + rnd.rand() * 5 if big else 8 + rnd.rand() * 4 if i % 2 else 5 + rnd.rand() * 3
        stars.append(dict(x=cols[k], y=rows[k] + (rnd.rand() - .5) * 34, vx=(cols[k] - cx) / half * 30 + (rnd.rand() - .5) * 36, vy=-8 - rnd.rand() * 26 if rnd.rand() < .68 else 10 + rnd.rand() * 16, up=16 + rnd.rand() * 30, r=r, kind=(1 if i % 4 == 0 else 2) if big else i % 3, at=0.10 + 0.95 * (i / STARS) ** 1.15, life=0.75 + rnd.rand() * 0.4, p=rnd.rand() * 6.28, f=9 + rnd.rand() * 7))
    N = round(LONG * FPS)
    for f in range(N):
        t = f / FPS; hit = (1.0, 0.92, 0.66, 0.42, 0.25, 0.14, 0.07, 0.03)[f] if f < 8 else 0
        l = rays * 0.85 * hit ** 1.2 + halo * 0.2 * hit; lev = np.minimum(printed(np.minimum(l, 0.74 - 0.26 * np.clip(near * 1.6, 0, 1))), 3) if hit else np.zeros((h, w), int)          # never white: the letters alone are, and one reads them
        if hit > 0.05:                                     # one great star, thin as the edge of the blade: across the whole screen, then nothing
            a, b = w * 0.62 * hit ** 0.7, min(w, h) * 0.46 * hit; far = np.hypot(xx - cx, yy - cy); v = 1 - ((abs(xx - cx) / a) ** 0.27 + (abs(yy - cy) / b) ** 0.27); thin = ((abs(yy - cy) < 1) & (abs(xx - cx) < a * 0.8)) | ((abs(xx - cx) < 1) & (abs(yy - cy) < b * 0.8)); edge = v > -0.03; lev = np.where((v > 0) | thin | (far < 7 * hit), 4, np.where(edge, np.maximum(lev, 3), lev))
        o = COLD[lev]; hot = on & (cool > smooth((t - 0.16) / 0.5) * 1.001) if t < 0.7 else np.zeros_like(on); o[on] = own[on]; o[hot] = WHITE
        for s in stars:
            u = t - s['at']; k = u / s['life']
            if not 0 <= k < 1: continue
            x = s['x'] + s['vx'] * (1 - math.exp(-1.2 * u)) / 1.2 + 4 * math.sin(s['p'] + u * 2.4); y = s['y'] + s['vy'] * u - s['up'] * u * u / 2 * (1 if s['vy'] < 0 else 0); open_ = smooth(k / 0.24) * (1 - smooth((k - 0.45) / 0.55)); r = int(round(s['r'] * open_ * (0.78 + 0.22 * math.sin(s['p'] + u * s['f']))))
            if r < 1: continue
            q = sprite(s['kind'], r); x, y = int(round(x)) - r, int(round(y)) - r; x0, y0, x1, y1 = max(x, 0), max(y, 0), min(x + 2 * r + 1, w), min(y + 2 * r + 1, h)
            if x1 > x0 and y1 > y0: c = q[y0 - y:y1 - y, x0 - x:x1 - x]; z = o[y0:y1, x0:x1]; m = (c > 2) | ((c > 0) & ~on[y0:y1, x0:x1]); z[m] = COLD[c[m]]
        yield o


def main():
    title, out = np.array(Image.open(sys.argv[3]).convert('RGBA')), sys.argv[4]
    for name, src, (w, h), rate in (('tall', sys.argv[1], (360, 640), ['-preset', 'slow', '-crf', '31']), ('wide', sys.argv[2], (640, 360), ['-b:v', '2600k', '-maxrate', '5000k', '-bufsize', '7000k'])):
        W, H = w * 2, h * 2; put = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-c:v', 'libx264', *rate, '-pix_fmt', 'yuv420p', os.path.join(out, name + '.mp4')], stdin=subprocess.PIPE)
        if '--end' not in sys.argv:
            got = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', src, '-frames:v', str(FIRST), '-vf', f'scale={W}:{H}', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE); n = 0
            while len(b := got.stdout.read(W * H * 3)) == W * H * 3: put.stdin.write(b); n += 1
            assert n == FIRST, n
        for o in ends(w, h, title): put.stdin.write(o.repeat(2, 0).repeat(2, 1).tobytes())
        put.stdin.close(); assert put.wait() == 0; print(name)


if __name__ == '__main__': main()
