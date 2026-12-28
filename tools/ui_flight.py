# What flies behind the scholar on the first screen (src/ui/moonlit.js, src/data/flight.js): pages torn out of black books, and the crows they turn into. Drawn frame by frame, like the sprites of an old game: nothing is bent or stretched on the screen.
#   python3 tools/ui_flight.py public/assets [see.png]      writes ui/title_flight.webp
# Cells of 128 dots, 8 across. Rows 0 to 3: four crows, the eight frames of one beat of their wings. Rows 4 to 7: four pages, the eight frames of one turn in the wind.
# red: how much of it is there. green: its light (a crow: the edge the moon is on; a page: the paper and what is written on it). blue, for a crow: the paper it was a moment ago.
import os, sys, math, numpy as np, cv2
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import birds
from birds import Bird, W, turn
OUT, N, S = sys.argv[1], 128, 4
birds.UPS, birds.DEEP = .88, .47                                             # seen from a little above, not from as high as in the game
# One beat. The arm goes first and the hand follows: open and stretched on the way down, bent and half shut on the way up
BEAT = [(56, 66, .05), (36, 52, .03), (10, 28, .02), (-16, 0, .03), (-34, -32, .08), (-14, -56, .34), (16, -34, .48), (42, 14, .30)]
LIFT = [-.03, -.045, -.02, .015, .04, .035, .01, -.012]                      # and the body rises when the wings go down
CROWS = [(4101, dict(yaw=78, pitch=10, roll=-6, neck=(4, -6), tail=.45, bare=.45, worn=.42, wild=.6)), (4102, dict(yaw=58, pitch=14, roll=-12, neck=(8, -8), tail=.6, bare=.6, worn=.55, wild=.75)),
         (4103, dict(yaw=104, pitch=8, roll=6, neck=(-6, -8), beak=.3, tail=.5, bare=.5, worn=.5, wild=.7)), (4104, dict(yaw=128, pitch=6, roll=10, neck=(-10, -10), tail=.6, bare=.55, worn=.45, wild=.65))]
def noise(rng, n, cell): return cv2.resize(rng.normal(0, 1, (n // cell + 3, n // cell + 3)).astype(np.float32), (n, n), interpolation=cv2.INTER_CUBIC)
def crow(i, f):
    seed, k = CROWS[i]; up, hand, fold = BEAT[f]; w = lambda d: W(up + d, hand + d, fold, sweep=4 - 8 * fold, bend=.16 if 0 < f < 5 else .04)
    m, at = Bird(seed, **k, left=w(3), right=w(-3)).ink(.8); K = N * .92 / .96 / birds.PPM; M = np.float32([[K, 0, N / 2 - at[0] * K], [0, K, N * (.5 + LIFT[f]) - at[1] * K]])
    a = np.clip(cv2.warpAffine(cv2.GaussianBlur(m, (0, 0), .5 / K / 1.6), M, (N, N), flags=cv2.INTER_AREA), 0, 1); a = np.clip((a - .30) / .35, 0, 1)
    s = cv2.GaussianBlur(a, (0, 0), 1.2); rim = np.clip((s - np.roll(s, (2, 2), (0, 1))) * 1.6, 0, 1) * a
    r = np.random.default_rng(seed); p = .70 + .12 * noise(r, N, 24); y = np.mgrid[0:N, 0:N][0]; p = p - .38 * ((y % 5 < 1) & (noise(r, N, 5) > -.3))
    return np.stack([a, rim, np.clip(p, 0, 1) * a], 2)
def sheet(i):                                                                 # one side of a page: words nobody can read, a stain, a corner that is gone
    r = np.random.default_rng(700 + i); h, w = 280, 200; t = np.full((h, w), .86, np.float32); n = noise(r, 280, 40)[:h, :w]; t += .06 * n
    for k, y in enumerate(range(28, h - 26, 13)):
        x = 20; end = w - 20 if k % 5 != 4 else r.integers(70, 140)
        while x < end: l = r.integers(9, 30); t[y:y + 5, x:min(x + l, end)] -= .52; x += l + 6
    m = np.ones((h, w), np.float32); yy, xx = np.mgrid[0:h, 0:w]; torn = 4 + 3 * noise(r, 280, 14)[:h, :w]; m[(xx < torn) | (xx > w - torn) | (yy < torn) | (yy > h - torn)] = 0
    a, b = r.choice([0, 1], 2); m[(np.abs(xx - a * w) / 70 + np.abs(yy - b * h) / 60) < 1 + .1 * n] = 0; return np.clip(t, 0, 1), m
def page(i, f):                                                               # it turns right round in eight frames, and bends as it goes
    t, m = sheet(i); r = np.random.default_rng(40 + i); a = f / 8 * 2 * math.pi; axis = [(.9, .35, .2), (.5, .85, -.1), (.95, -.3, .3), (.7, .6, .4)][i]; R = turn(np.array(axis), a + .3) @ turn(np.array((0, 0, 1.)), r.uniform(-.6, .6))
    n = 26; u, v = np.meshgrid(np.linspace(-1, 1, n), np.linspace(-1, 1, n)); bend = .30 * np.cos(u * 1.9 + a + i) + .16 * np.sin(v * 2.6 - a)
    P = np.stack([u * .30, v * .42, bend * .34], 2) @ R.T; Q = (P[..., :2] * N * .92 + N / 2) * S; o = np.zeros((N * S, N * S, 2), np.float32); h, w = t.shape; back = False; faces = []
    for y in range(n - 1):
        for x in range(n - 1): faces.append((P[y:y + 2, x:x + 2, 2].mean(), y, x))
    for _, y, x in sorted(faces):
        a0 = P[y, x]; nn = np.cross(P[y, x + 1] - a0, P[y + 1, x] - a0); nn /= np.linalg.norm(nn) + 1e-9; face = nn[2] > 0; l = nn if face else -nn; light = np.clip(.42 + .75 * (-l[0] * .55 - l[1] * .60 + l[2] * .45), .16, 1.05)
        y0, y1, x0, x1 = [int(c) for c in (y / (n - 1) * h, (y + 1) / (n - 1) * h, x / (n - 1) * w, (x + 1) / (n - 1) * w)]
        q = np.float32([Q[y, x], Q[y, x + 1], Q[y + 1, x + 1], Q[y + 1, x]]); lo = np.floor(q.min(0)).astype(int) - 1; hi = np.ceil(q.max(0)).astype(int) + 2; lo = np.maximum(lo, 0); hi = np.minimum(hi, N * S); W0, H0 = hi - lo
        if min(W0, H0) < 1: continue
        k = np.zeros((H0, W0), np.uint8); cv2.fillConvexPoly(k, np.round(q - lo).astype(np.int32), 1); X = cv2.getPerspectiveTransform(np.float32([[0, 0], [x1 - x0, 0], [x1 - x0, y1 - y0], [0, y1 - y0]]), q - lo.astype(np.float32))
        T = cv2.warpPerspective(t[y0:y1, x0:x1], X, (int(W0), int(H0)), borderMode=cv2.BORDER_REPLICATE); Z = cv2.warpPerspective(m[y0:y1, x0:x1], X, (int(W0), int(H0)), borderMode=cv2.BORDER_REPLICATE)
        on = (k > 0) & (Z > .5); z = o[lo[1]:hi[1], lo[0]:hi[0]]; z[on, 0] = 1; z[on, 1] = (T if face else .5 + .5 * T)[on] * light
    o = cv2.resize(o, (N, N), interpolation=cv2.INTER_AREA); a = o[..., 0]; return np.stack([np.clip((a - .2) / .5, 0, 1), o[..., 1] / np.maximum(a, .05), a * 0], 2)
G = np.zeros((N * 8, N * 8, 3), np.float32)
for i in range(4):
    for f in range(8):
        for row, a in ((i, crow(i, f)), (4 + i, page(i, f))): G[row * N:row * N + N, f * N:f * N + N] = a
from PIL import Image
Image.fromarray((np.clip(G, 0, 1) * 255).astype('uint8')).save(f'{OUT}/ui/title_flight.webp', quality=90, method=6)
if len(sys.argv) > 2: b = .55; k = np.where(np.arange(N * 8)[:, None] < N * 4, G[..., 1] * .5, G[..., 1]); Image.fromarray((np.clip(b * (1 - G[..., 0]) + k * G[..., 0], 0, 1) * 255).astype('uint8')).save(sys.argv[2])
