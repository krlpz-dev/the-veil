"""Makes large tiles that never seem to repeat out of paintings that do.
Image models paint "ground" as a small motif repeated two or four times. Here the motif is isolated, then woven:
  weave   round patches of the motif, turned at any angle, cut along closed paths where nobody can see the cut
  blocks  masonry: the painted stones themselves are taken out one by one and laid again in new courses
Everything stays periodic."""
import cv2
import numpy as np
from scipy import ndimage as ndi

from env_lib import blur, lum, smooth, tile_x

WRAP = cv2.BORDER_WRAP


def motif(img, period, over=56, soft=3.0):
    """One period of a painting that repeats itself, with its small mismatch hidden in a cut."""
    p, h = period, img.shape[0]
    c = max((h - p - over) // 2, 0)
    s = img[c:c + p + over, c:c + p + over]
    a, _ = tile_x(s, over, soft, blur(s, 1.5))
    t = lambda m: np.ascontiguousarray(np.swapaxes(m, 0, 1))
    b, _ = tile_x(t(a), over, soft, t(blur(a, 1.5)), wrap_y=True)
    return t(b)


def match(img, ref, k=1.0):
    """Gives img the mean colour and the contrast of ref."""
    m, s = img.reshape(-1, img.shape[-1]).mean(0), lum(img).std()
    mr, sr = ref.reshape(-1, ref.shape[-1]).mean(0), lum(ref).std()
    out = (img - m) * (sr / s) + mr
    return np.clip(img + (out - img) * k, 0, 1).astype(np.float32)


def scatter(n, size, rng, tries=24):
    pts = []
    for _ in range(n):
        best = None
        for _ in range(tries):
            p = rng.uniform(0, size, 2)
            d = min([np.hypot(*np.minimum(np.abs(p - q), size - np.abs(p - q))) for q in pts] or [1e9])
            if best is None or d > best[0]:
                best = (d, p)
        pts.append(best[1])
    return pts


def ring_path(cost):
    """Closed cheapest path round a ring. cost: angles x radii."""
    A = cost.shape[0]
    c = np.concatenate([cost] * 3, 0)
    acc = c.copy()
    for i in range(1, len(c)):
        q = acc[i - 1]
        acc[i] += np.minimum(np.minimum(np.r_[np.inf, q[:-1]] + .01, q), np.r_[q[1:], np.inf] + .01)
    k = int(np.argmin(acc[-1]))
    path = np.empty(len(c), int)
    path[-1] = k
    for i in range(len(c) - 2, -1, -1):
        a = max(k - 1, 0)
        k = a + int(np.argmin(acc[i, a:k + 2]))
        path[i] = k
    return path[A:2 * A], float(cost[np.arange(A), path[A:2 * A]].mean())


def weave(units, shares, size, cover, radius, rng, angles=None, stone=False, tries=7, inner=.5):
    """units: periodic motifs (h, w, c) already at the scale of the result. shares: how often each is used.
    cover: how many times the tile is covered. angles: None = any."""
    u0 = units[0]
    rep = int(np.ceil(size / u0.shape[0]))
    out = np.tile(u0, (rep, rep, 1))[:size, :size].copy()
    low = [blur(u, 1.6, True) for u in units]
    A = 360
    th = (np.arange(A) / A) * 2 * np.pi
    R = radius
    n = int(round(cover * size * size / (np.pi * (R * .8) ** 2)))
    mean = []
    for cx, cy in scatter(n, size, rng):
        r = R * rng.uniform(.75, 1.1)
        rr = np.arange(r * inner, r, 1.5)
        px, py = np.cos(th)[:, None] * rr, np.sin(th)[:, None] * rr
        x0, y0 = int(cx), int(cy)
        old = cv2.remap(cv2.copyMakeBorder(out, 0, 1, 0, 1, WRAP), ((px + x0) % size).astype(np.float32), ((py + y0) % size).astype(np.float32), cv2.INTER_LINEAR)
        best = None
        for _ in range(tries):
            j = rng.choice(len(units), p=shares)
            u = low[j]
            a = rng.uniform(0, 2 * np.pi) if angles is None else rng.choice(angles)
            f = rng.choice([-1, 1])
            ox, oy = rng.uniform(0, u.shape[1]), rng.uniform(0, u.shape[0])
            c, s = np.cos(a), np.sin(a)
            qx, qy = (px * c - py * s) * f + ox, px * s + py * c + oy
            new = cv2.remap(u, (qx % u.shape[1]).astype(np.float32), (qy % u.shape[0]).astype(np.float32), cv2.INTER_LINEAR, borderMode=WRAP)
            if stone:                                                  # a cut is invisible as soon as one of the two sides is a joint
                cost = np.minimum(old[..., 3], new[..., 3]) ** 1.5 * 3 + np.abs(old[..., :3] - new[..., :3]).sum(-1) * .12 + .004
            else:
                cost = np.abs(old[..., :3] - new[..., :3]).sum(-1) + .01
            path, v = ring_path(cost.astype(np.float64))
            if best is None or v < best[0]:
                best = (v, j, c, s, f, ox, oy, rr[path])
        v, j, c, s, f, ox, oy, edge = best
        mean.append(v)
        m = int(np.ceil(r)) + 4
        gy, gx = np.mgrid[-m:m, -m:m].astype(np.float32)
        rad, ang = np.hypot(gx, gy), (np.arctan2(gy, gx) % (2 * np.pi)) / (2 * np.pi) * A
        e = np.interp(ang.ravel(), np.arange(A + 1), np.r_[edge, edge[0]]).reshape(ang.shape)
        k = np.clip((e - rad) / (1.6 if stone else 2.4) + .5, 0, 1)[..., None]
        u = units[j]
        new = cv2.remap(u, (((gx * c - gy * s) * f + ox) % u.shape[1]).astype(np.float32), ((gx * s + gy * c + oy) % u.shape[0]).astype(np.float32), cv2.INTER_CUBIC, borderMode=WRAP)
        iy, ix = (np.arange(y0 - m, y0 + m) % size), (np.arange(x0 - m, x0 + m) % size)
        o = out[np.ix_(iy, ix)]
        o = o * (1 - k) + new * k
        if stone:                                                      # where a stone was cut, the cut becomes a joint
            line = np.exp(-((rad - e) / 2.2) ** 2) * smooth(.25, .6, np.minimum(o[..., 3], 1))
            line = line[..., None] * np.minimum(k * 4, 1) ** 0
            o = o * (1 - line * np.array([.72, .72, .72, .95], np.float32))
        out[np.ix_(iy, ix)] = np.clip(o, 0, 1)
    return out, float(np.mean(mean))


# ---------------------------------------------------------------- masonry

def _paths(cost, corridor, at):
    """Closed horizontal path through a periodic cost map, kept within corridor of the line y = at."""
    h, w = cost.shape
    ys = (np.arange(at - corridor, at + corridor + 1) % h)
    c = cost[ys].T                                                     # rows: x, columns: offsets
    c = c + (np.abs(np.arange(-corridor, corridor + 1)) / corridor) ** 4 * .25
    path, v = ring_path(c.astype(np.float64))
    return at - corridor + path, v


def courses(stone, corridor=11, worst=.16, gap=30):
    """Horizontal joints that run all the way across a periodic masonry. stone: 0 joint .. 1 stone."""
    h = stone.shape[0]
    found = []
    for y in range(0, h, 3):
        p, v = _paths(stone, corridor, y)
        found.append((v, float(p.mean()), p))
    found.sort(key=lambda f: f[0])
    keep = []
    for v, m, p in found:
        if v > worst:
            break
        if all(min(abs(m - q[1]), h - abs(m - q[1])) > gap for q in keep):
            keep.append((v, m, p))
    keep.sort(key=lambda f: f[1])
    return keep


def cuts(stone, top, bot, worst=.09, gap=34):
    """Vertical joints inside a course, as x positions per row of the straightened course."""
    h, w = stone.shape
    n = int(round((bot - top).mean()))
    t = (np.arange(n) + .5) / n
    yy = top[None] + (bot - top)[None] * t[:, None]
    xx = np.broadcast_to(np.arange(w, dtype=np.float32), yy.shape)
    s = cv2.remap(stone, xx.astype(np.float32), (yy % h).astype(np.float32), cv2.INTER_LINEAR, borderMode=WRAP)
    c = np.pad(s, ((0, 0), (40, 40)), 'wrap') + .015
    acc, frm = c.copy(), np.zeros(c.shape, int)
    for i in range(1, n):
        q = acc[i - 1]
        o = np.stack([np.r_[np.inf, q[:-1]] + .02, q, np.r_[q[1:], np.inf] + .02])
        k = o.argmin(0)
        acc[i] += o[k, np.arange(o.shape[1])]
        frm[i] = np.arange(o.shape[1]) + k - 1
    v = acc[-1] / n
    order, keep = np.argsort(v), []
    for x in order:
        if v[x] > worst:
            break
        p = np.empty(n, int)
        p[-1] = x
        for i in range(n - 1, 0, -1):
            p[i - 1] = frm[i, p[i]]
        m = p.mean() - 40
        if 0 <= m < w and all(min(abs(m - q[0]), w - abs(m - q[0])) > gap for q in keep):
            keep.append((float(m), p - 40))
    keep.sort(key=lambda k: k[0])
    return n, keep


def blocks(rgbs, size, course_px, rng, corridor=11, fit=.2, margin=13, max_h=None, worst=.12, clear=None):
    """rgbs: periodic masonry (h, w, 4), 4th channel 0 joint .. 1 stone. Lays every painted stone again in new courses.
    course_px: mean height of a course in the result. clear: 0 where a joint is dark enough to cut. Returns the new tile."""
    h, w = rgbs.shape[:2]
    st = rgbs[..., 3] if clear is None else clear.astype(np.float32)
    joints = courses(st, corridor)
    stock = []
    for i, (_, m, top) in enumerate(joints):
        _, m2, bot = joints[(i + 1) % len(joints)]
        if m2 <= m:
            bot = bot + h
        n, vs = cuts(st, top.astype(float), bot.astype(float), worst)
        if max_h and n > max_h or len(vs) < 2:
            continue
        for k, (x, p) in enumerate(vs):
            x2, p2 = vs[(k + 1) % len(vs)]
            if x2 <= x:
                p2 = p2 + w
            stock.append(dict(h=n, w=float((p2 - p).mean()), course=i, top=top, bot=bot, l=p, r=p2))
    if not stock:
        raise RuntimeError('no course found')
    hs = np.array([b['h'] for b in stock])
    # heights of the new courses: drawn from the painted ones, then stretched to close the tile
    pick, total = [], 0
    pool = sorted({(b['course'], b['h']) for b in stock})
    k = course_px / np.mean([p[1] for p in pool])                      # scale from painting to result
    last = None
    while total < size - course_px * .5:
        c = pool[rng.integers(0, len(pool))]
        if last is not None and (c[0] == last or abs(c[1] * k - pick[-1]) < 1.5 and rng.random() < .5):
            continue
        last = c[0]
        pick.append(c[1] * k)
        total += c[1] * k
    pick = np.array(pick) * size / total
    canvas = np.zeros((size, size, 4), np.float32)
    zb = np.full((size, size), -1.0, np.float32)
    used = np.zeros(len(stock))
    y0, before = 0.0, []
    M = margin
    for ch in pick:
        x, row, seams, start = 0.0, [], [], rng.uniform(0, size)       # no two courses begin at the same place
        while x < size - 24 * k:
            want = ch / k
            ok = np.where(np.abs(hs / want - 1) < fit)[0]
            if len(ok) == 0:
                ok = np.array([np.argmin(np.abs(hs - want))])
            score = []
            for j in ok:
                bw = stock[j]['w'] * k * (ch / k / hs[j]) ** .5
                e = x + bw
                near = min([abs((e + start - s + size / 2) % size - size / 2) for s in before] or [99])
                left = size - e
                bad = (near < 13 * k + 5) * 3 + (0 < left < 55 * k) * 2 + (e > size + 26) * 6
                score.append(used[j] + bad + rng.uniform(0, .9))
            j = int(ok[int(np.argmin(score))])
            used[j] += 1
            bw = stock[j]['w'] * k * (ch / k / hs[j]) ** .5
            row.append((j, x, bw, rng.random() < .5))
            x += bw
            seams.append(x)
        f = size / x                                                   # close the course exactly
        before = [s * f + start for s in seams]
        for j, bx, bw, flip in row:
            b = stock[j]
            bx, bw = bx * f + start, bw * f
            ix, iy = np.arange(int(np.floor(bx)) - M, int(np.ceil(bx + bw)) + M), np.arange(int(np.floor(y0)) - M, int(np.ceil(y0 + ch)) + M)
            u = (ix + .5 - bx) / bw
            v = (iy + .5 - y0) / ch
            if flip:
                u = 1 - u
            U, V = np.meshgrid(u, v)
            Vc = np.clip(V, 0, 1) * (b['h'] - 1)
            L, Rr = np.interp(Vc, np.arange(b['h']), b['l']), np.interp(Vc, np.arange(b['h']), b['r'])
            X = L + (Rr - L) * U
            xi = np.mod(X, w)
            T, B = np.interp(xi, np.arange(w), b['top'].astype(float)), np.interp(xi, np.arange(w), b['bot'].astype(float))
            Y = T + (B - T) * V
            s = cv2.remap(rgbs, xi.astype(np.float32), np.mod(Y, h).astype(np.float32), cv2.INTER_CUBIC, borderMode=WRAP)
            out = np.maximum(np.maximum(-U * bw, (U - 1) * bw), np.maximum(-V * ch, (V - 1) * ch))     # texels outside the block
            z = np.clip(s[..., 3], 0, 1) - np.clip(out, 0, 99) * .16 - (out > 0) * .12
            z = np.where(out > M - 1, -9, z)
            s[..., :3] *= 1 + rng.uniform(-.065, .065)
            yy, xx = iy % size, ix % size
            old = zb[np.ix_(yy, xx)]
            t = z > old
            o = canvas[np.ix_(yy, xx)]
            o[t] = s[t]
            old[t] = z[t]
            canvas[np.ix_(yy, xx)] = o
            zb[np.ix_(yy, xx)] = old
        y0 += ch
    return np.clip(canvas, 0, 1), dict(courses=len(joints), stones=len(stock), laid=int(used.sum()), most=int(used.max()), rows=len(pick))
