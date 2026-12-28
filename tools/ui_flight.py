# The pages that fly behind the scholar on the first screen (src/ui/moonlit.js) and turn into crows.
#   python3 tools/ui_flight.py public/assets      reads env/birds.webp and src/data/flock.js, writes ui/title_flight.webp
# Sixteen of them, in three blocks of 4 x 4 one under the other, in grey: how far one is from the edge of the page | from the edge of the crow (127 is the edge, for both) | the paper, its folds and what is written on it. Between the first two one finds every shape in between.
import re, sys, numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt as edt, gaussian_filter as soft, map_coordinates as pick
OUT = sys.argv[1]; N, S = 160, 480; REACH = 26                                 # a cell, what it is drawn in, and how many dots of a cell the distance goes over
rng = np.random.default_rng(100)
flock = [[int(n) for n in b.split(',')] for b in re.findall(r'\[(\d[^\[\]]*)\]', open('src/data/flock.js').read().split('birds:')[1].split('plumes:')[0])]
sheet = Image.open(f'{OUT}/env/birds.webp').convert('L'); yy, xx = np.mgrid[0:S, 0:S].astype(np.float32); U, V = (xx - S / 2) / S * 2, (yy - S / 2) / S * 2
def far(m):                                                                     # inside: above 127
    d = edt(m) - edt(~m); return np.clip(127 + d / (S / N) / REACH * 127, 0, 255)
def noise(k): n = soft(rng.standard_normal((S, S)), k, mode='wrap'); return n / n.std()
def page(i):
    a = rng.uniform(-.5, .5); c, s = np.cos(a), np.sin(a); u, v = c * U + s * V, c * V - s * U
    w, h = rng.uniform(.46, .58), rng.uniform(.58, .70); bend = rng.uniform(.10, .22) * rng.choice([-1, 1]); ph = rng.uniform(0, 6.28); lean = rng.uniform(-.35, .35)
    wave = np.sin(u / w * 2.3 + ph + v * 1.2); v2 = v - bend * wave - lean * u; u2 = u + .10 * np.sin(v / h * 2.6 + ph)          # a sheet in the wind is never flat
    torn = noise(4) * .008 + noise(12) * .016; m = (np.abs(u2) < w + torn) & (np.abs(v2) < h + torn[::-1])
    cut = (u2 * rng.choice([-1, 1]) + v2 * rng.choice([-1, 1])) > (w + h) * rng.uniform(.72, .92); m &= ~cut                      # a corner is missing
    slope = np.cos(u / w * 2.3 + ph + v * 1.2) * np.sign(bend); shade = .66 + .30 * slope + .05 * noise(9) + .03 * noise(2)
    ink = np.zeros((S, S), np.float32); k = 0
    words = noise(7)
    for row in np.arange(-h + .15, h - .12, .066):                              # nobody can read it: words, holes between them, a line that stops short now and then
        k += 1; ends = rng.uniform(.35, .9) if k % 4 == 0 else 1; line = (np.abs(v2 - row - .008 * np.sin(u2 * 88 + k * 9 + words)) < .0085) & (np.abs(u2) < (w - .11)) & (u2 < (w - .11) * (2 * ends - 1)); ink = np.maximum(ink, line * (np.roll(words, k * 37, 1) > -.55))
    return m, np.clip(shade - .60 * soft(ink, .9), .04, 1)
def crow(i):
    x, y, w, h = flock[i][:4]; b = np.asarray(sheet.crop((x, y, x + w, y + h)), np.float32) / 255; k = max(w, h) / (S * .93)
    return pick(b, [(yy - S / 2) * k + h / 2, (xx - S / 2) * k + w / 2], order=1, cval=0) > .5
WHICH = [0, 1, 3, 4, 5, 6, 9, 10, 11, 13, 19, 21, 22, 23, 24, 29]
G = np.zeros((N * 12, N * 4), np.uint8); small = lambda a: np.asarray(Image.fromarray(np.clip(a, 0, 255).astype('uint8')).resize((N, N), 1))
for n, i in enumerate(WHICH):
    m, tone = page(n); x, y = n % 4 * N, n // 4 * N
    for b, a in enumerate((far(m), far(crow(i % len(flock))), tone * 255)): G[y + b * 4 * N:y + b * 4 * N + N, x:x + N] = small(a)
Image.fromarray(G).save(f'{OUT}/ui/title_flight.webp', quality=88, method=6)
if len(sys.argv) > 2:                                                          # to look at them: from page to crow
    o = np.zeros((N * 5, N * 8), np.float32)
    for n in range(8):
        a, b, c = [G[n // 4 * N + k * 4 * N:n // 4 * N + k * 4 * N + N, n % 4 * N:n % 4 * N + N].astype(float) for k in range(3)]
        for r in range(5): d = a + (b - a) * r / 4; o[r * N:r * N + N, n * N:n * N + N] = np.clip((d - 123) / 8, 0, 1) * c
    Image.fromarray(o.astype('uint8')).save(sys.argv[2])
