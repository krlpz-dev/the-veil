"""The small prints of black magic: a torn leaf for each spell, a bone for each spell that somebody else had in him.

    python3 tools/ui_magic.py [public/assets/ui]

Nothing is painted here: the signs are the strokes of src/data/glyphs.json, the leaves are cut and the bones are modelled by calculation, then lit from the upper left like all that can be carried (tools/ui_things.py calls this one).
Adds its cells after those of things.webp (tone on top, silhouette under it) and their names to things.json. Run again, it replaces its own.
"""
import json, os, sys
import cv2
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__)); OUT = sys.argv[1] if len(sys.argv) > 1 and __name__ == '__main__' else os.path.join(HERE, '../public/assets/ui'); GLYPHS = json.load(open(os.path.join(HERE, '../src/data/glyphs.json')))
CELL, S = 112, 448                                      # a cell, and what it is worked at


def curve(p, n=14):
    """The points of a stroke, joined without corners."""
    p = np.array(p, float)
    if len(p) < 3: return np.linspace(p[0], p[-1], n)
    q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); out = []
    for i in range(1, len(q) - 2):
        a, b, c, d = q[i - 1:i + 3]; t = np.linspace(0, 1, n, endpoint=i == len(q) - 3)[:, None]
        out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
    return np.vstack(out)


def sign(id, size, cx, cy, r, wide):
    """The sign, as a hand draws it: heavy where it begins, dry where it ends."""
    m = np.zeros((size, size), np.uint8); rng = np.random.default_rng(len(id) * 7 + ord(id[0]))
    for s in GLYPHS[id]:
        p = curve(s); n = len(p); p = p + np.stack([np.interp(np.arange(n), np.linspace(0, n, 6), rng.normal(0, .012, 6)) for _ in 'xy'], 1)
        for i in range(n - 1):
            u = i / max(n - 1, 1); a, b = p[i], p[i + 1]; w = wide * (.52 + .74 * abs(np.sin(np.arctan2(b[1] - a[1], b[0] - a[0]) + .6))) * (1.2 - .5 * u) * (.9 + .2 * rng.random())
            cv2.line(m, (int((cx + a[0] * r) * 16), int((cy + a[1] * r) * 16)), (int((cx + b[0] * r) * 16), int((cy + b[1] * r) * 16)), 255, max(1, int(round(w))), cv2.LINE_AA, 4)
    return m.astype(np.float32) / 255


def field(size, cells, seed):
    """Soft noise, -1..1."""
    r = np.random.default_rng(seed).normal(0, 1, (cells + 3, cells + 3)).astype(np.float32); return cv2.resize(r, (size, size), interpolation=cv2.INTER_CUBIC) * .5


def leaf(id, seed):
    """A page nobody should have kept: black, torn on three sides, dog-eared. The sign is what is left of the paper."""
    y, x = np.mgrid[0:S, 0:S].astype(np.float32) / S * 2 - 1; rng = np.random.default_rng(seed); a = np.radians(rng.uniform(-9, 9)); u = x * np.cos(a) + y * np.sin(a); v = -x * np.sin(a) + y * np.cos(a)
    tear = lambda k, s: field(S, 7, s) * .05 + field(S, 26, s + 1) * .022 + field(S, 90, s + 2) * .010
    d = np.minimum.reduce([u + .66 + tear(0, seed), .64 - u + tear(1, seed + 5) * 1.4, v + .88 + tear(2, seed + 9) * .5, .86 - v + tear(3, seed + 13) * 1.6]); d = np.minimum(d, (1.30 - u + v) / 1.41 + field(S, 9, seed + 20) * .02)
    m = np.clip(d * S * .5 + .5, 0, 1); relief = field(S, 5, seed + 30) * .5 + field(S, 13, seed + 31) * .20; gx = cv2.Sobel(relief, cv2.CV_32F, 1, 0, ksize=5) * .16; gy = cv2.Sobel(relief, cv2.CV_32F, 0, 1, ksize=5) * .16
    t = 40 + 34 * np.clip(-(gx + gy) * 2.2, -1, 1.6) + 9 * field(S, 120, seed + 40); t += 30 * np.clip(-(x + y) * .5, -1, 1)
    rim = np.clip(1 - d / .045, 0, 1); t = t * (1 - rim) + (150 + 60 * field(S, 60, seed + 50)) * rim                       # where it was torn the paper is still pale
    g = sign(id, S, S * .5, S * .5, S * .335, S * .040); halo = cv2.GaussianBlur(g, (0, 0), S * .012); t = t * (1 - .75 * np.clip(halo * 1.6, 0, 1)); t = t * (1 - g) + 246 * g
    return np.clip(t, 0, 255), m


# ---- bones: rounded pieces melted together, seen from above, a little from the front ----------------------------------------
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def rod(P, a, b, ra, rb):
    a, b = np.array(a, np.float32), np.array(b, np.float32); ab = b - a; t = np.clip(((P - a) @ ab) / (ab @ ab), 0, 1); return np.linalg.norm(P - a - t[..., None] * ab, axis=-1) - (ra + (rb - ra) * t)
def ball(P, c, r): q = (P - np.array(c, np.float32)) / np.array(r, np.float32); n = np.linalg.norm(q, axis=-1); return (n - 1) * float(min(r) if hasattr(r, '__len__') else r)
def melt(parts, k): d = parts[0]; [d := smin(d, p, k) for p in parts[1:]]; return d
def path(P, pts, rs, k=.05): return melt([rod(P, pts[i], pts[i + 1], rs[i], rs[i + 1]) for i in range(len(pts) - 1)], k)


def rib(P):
    a = np.linspace(-1.35, 1.45, 26); Q = P * np.array((1, 1, 1.5), np.float32); pts = [(.90 * np.sin(t) - .02, .86 * np.cos(t) - .42, .12 * np.cos(t * 1.2)) for t in a]; rs = [.125 + .05 * np.sin(i / 25 * 3.1) for i in range(26)]
    return melt([path(Q, pts, rs, .02), ball(Q, pts[0], (.17, .15, .16)), ball(Q, (pts[3][0] + .02, pts[3][1] + .16, .1), (.10, .10, .10))], .07)
def finger(P): return np.minimum.reduce([melt([rod(P, (-.72, .62, 0), (-.24, .14, .05), .115, .10), ball(P, (-.74, .64, 0), .20), ball(P, (-.20, .10, .05), .17)], .10), melt([rod(P, (.02, -.10, .05), (.32, -.40, .04), .095, .085), ball(P, (.0, -.08, .05), .155), ball(P, (.36, -.44, .04), .135)], .09), melt([rod(P, (.53, -.60, .03), (.72, -.82, 0), .08, .06), ball(P, (.52, -.60, .03), .125), ball(P, (.74, -.84, 0), .095)], .07)])
def vertebra(P):
    q = P - np.array((0, .02, 0), np.float32); ring = np.sqrt((np.linalg.norm(q[..., :2] * np.array((1, 1.12), np.float32), axis=-1) - .36) ** 2 + q[..., 2] ** 2) - .125
    return melt([ring, ball(P, (0, .44, .02), (.40, .27, .22)), rod(P, (0, -.38, .05), (0, -.90, .16), .11, .065), rod(P, (-.34, -.12, .05), (-.86, -.30, .10), .11, .075), rod(P, (.34, -.12, .05), (.86, -.30, .10), .11, .075), rod(P, (-.30, -.26, .14), (-.40, -.50, .24), .09, .07), rod(P, (.30, -.26, .14), (.40, -.50, .24), .09, .07)], .09)
def jaw(P):
    a = np.linspace(-1.95, 1.95, 15); pts = [(.62 * np.sin(t) * (1 + .10 * abs(np.sin(t))), .80 * np.cos(t) * (1. if np.cos(t) > 0 else 1.35) - .10, 0) for t in a]; body = path(P, pts, [.115 + .02 * np.cos(t) for t in a], .05)
    ends = [rod(P, pts[0], (pts[0][0] - .02, pts[0][1] - .20, .26), .12, .08), rod(P, pts[-1], (pts[-1][0] + .02, pts[-1][1] - .20, .26), .12, .08)]
    teeth = [rod(P, (.55 * np.sin(t), .70 * np.cos(t) - .10, .10), (.53 * np.sin(t), .68 * np.cos(t) - .10, .27), .062, .045) for i, t in enumerate(np.linspace(-1.15, 1.15, 9)) if i not in (2, 7)]
    return np.minimum(melt([body, *ends], .08), np.minimum.reduce(teeth))
def blade(P):                                           # of a shoulder: a thin triangle, a ridge across it, and the cup the arm turned in
    k = np.array([(-.62, -.62), (.66, -.50), (-.10, .92)], np.float32); d = np.full(P.shape[:-1], -9., np.float32)
    for i in range(3): e = k[(i + 1) % 3] - k[i]; d = np.maximum(d, ((P[..., 0] - k[i][0]) * e[1] - (P[..., 1] - k[i][1]) * e[0]) / np.hypot(*e))
    r = d - .05 + .05 * np.sin(P[..., 1] * 5); z = np.abs(P[..., 2] + .10 * np.cos(P[..., 0] * 3 + 1)) - .045; plate = np.minimum(np.maximum(r, z), 0) + np.hypot(np.maximum(r, 0), np.maximum(z, 0)) - .03
    return melt([plate, path(P, [(-.56, -.34, .10), (.0, -.44, .20), (.56, -.62, .26), (.84, -.74, .22)], [.05, .075, .09, .11], .05), ball(P, (.70, -.40, .04), (.19, .24, .17)), rod(P, (-.62, -.62, 0), (-.12, .88, 0), .055, .07)], .07)
def stirrup(P):
    a = np.linspace(-2.05, 2.05, 25); pts = [(.52 * np.sin(t), -.66 * np.cos(t) + .12, 0) for t in a]; return melt([path(P, pts, [.10 + .02 * abs(np.sin(t)) for t in a], .02), ball(P, (0, .54, 0), (.72, .17, .26)), ball(P, (0, -.62, .02), (.21, .20, .18)), rod(P, (0, -.72, 0), (.05, -.92, .02), .10, .08)], .10)
BONE = {'tear': (rib, -.35, .55), 'thread': (finger, 0, .45), 'noon': (vertebra, .22, .55), 'rubbed': (jaw, .12, .62), 'cloth': (blade, -.12, .35), 'hush': (stirrup, .3, .5)}

AXIS = {'tear': (1, .1, .7), 'thread': (.7, -.7, .6), 'noon': (.25, 1, .8), 'rubbed': (.9, .2, .8), 'cloth': (.9, .35, .2), 'hush': (.3, 1, .7)}    # the way each of them is cut


def bone(id, seed, N=224):
    """Seen by walking along each ray until something is touched."""
    f, turn, tilt = BONE[id]; y, x = np.mgrid[0:N, 0:N].astype(np.float32) / N * 2.1 - 1.05; c, s, C, Z = np.cos(turn), np.sin(turn), np.cos(tilt), np.sin(tilt)
    def world(X, Y, D): Y2 = Y * C + D * Z; D2 = -Y * Z + D * C; return np.stack([X * c + Y2 * s, -X * s + Y2 * c, D2], -1)
    d = np.full_like(x, 1.4); hit = np.zeros_like(x, bool)
    for _ in range(46): e = f(world(x, y, d)); hit = e < .004; d = np.where(hit, d, d - e * .85); d = np.maximum(d, -1.6)
    hit &= d > -1.5; h = .006; g = np.stack([f(world(x + h, y, d)) - f(world(x - h, y, d)), f(world(x, y + h, d)) - f(world(x, y - h, d)), f(world(x, y, d + h)) - f(world(x, y, d - h))], -1); n = g / (np.linalg.norm(g, axis=-1, keepdims=True) + 1e-6)
    # Cut in black: a line for each slice of the bone, as wide as the light is strong there, and the light along its edge.
    n = n + np.stack([field(N, 9, seed + 2), field(N, 9, seed + 3), field(N, 9, seed + 4)], -1) * .16; n /= np.linalg.norm(n, axis=-1, keepdims=True); L = np.array((-.62, -.66, .42), np.float32); L /= np.linalg.norm(L); lit = np.clip(n @ L, 0, 1)
    P = world(x, y, d); a = np.array(AXIS[id], np.float32); a /= np.linalg.norm(a); w = np.abs(((P @ a) / .088 + field(N, 24, seed + 5) * .22) % 1 - .5) * 2; line = np.clip((lit * .86 - .16 - w) * 6 + .5, 0, 1) * (.72 + .28 * lit); edge = np.clip((.40 - n[..., 2]) * 4, 0, 1) * np.clip(n @ np.array((-.7, -.7, 0), np.float32) + .75, 0, 1)
    t = 24 + 24 * lit + 196 * line + 90 * edge * (1 - line)
    t = cv2.resize(t.astype(np.float32), (S, S), interpolation=cv2.INTER_CUBIC); m = cv2.resize(hit.astype(np.float32), (S, S), interpolation=cv2.INTER_CUBIC); m = np.clip((cv2.GaussianBlur(m, (0, 0), 1.6) - .5) * 3 + .5, 0, 1)
    return np.clip(t, 0, 255), m


def small(v): return cv2.resize(v.astype(np.float32), (CELL, CELL), interpolation=cv2.INTER_AREA)


def main():
    meta = json.load(open(f'{OUT}/things.json')); old = np.array(Image.open(f'{OUT}/things.webp').convert('L')); cols = meta['cols']; rows = old.shape[0] // CELL // 2
    kept = [i for i in meta['things'] if i not in GLYPHS and not i.startswith('bone_')]; ids = kept + [k for g in GLYPHS for k in (g, 'bone_' + g)]; R = -(-len(ids) // cols); T = np.zeros((R * CELL, cols * CELL), np.uint8); M = np.zeros_like(T)
    cell = lambda i: np.s_[i // cols * CELL:(i // cols + 1) * CELL, i % cols * CELL:(i % cols + 1) * CELL]
    for i, id in enumerate(kept): j = meta['things'].index(id); T[cell(i)] = old[cell(j)]; M[cell(i)] = old[rows * CELL:][cell(j)]
    for k, g in enumerate(GLYPHS):
        for id, (t, m) in ((g, leaf(g, 100 + k * 37)), ('bone_' + g, bone(g, 300 + k * 11))): i = ids.index(id); a = small(m); T[cell(i)] = np.clip(small(t * m) / np.maximum(a, .02), 0, 255) * (a > .02); M[cell(i)] = a * 255
    Image.fromarray(np.vstack([T, M])).convert('RGB').save(f'{OUT}/things.webp', quality=80, method=6); meta['things'] = ids; json.dump(meta, open(f'{OUT}/things.json', 'w'), separators=(',', ':')); print(len(ids), 'things', T.shape, os.path.getsize(f'{OUT}/things.webp'))


if __name__ == '__main__': main()
