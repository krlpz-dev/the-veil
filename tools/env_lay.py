"""Takes painted stones and leaves out of a painting, one by one, and lays them again. Grows grass.
  rows_of    finds every stone of a painting laid in straight rows and measures its outline around its centre
  pave       fits them into the cells of a new paving: tight joints, no repetition, even values
  tighten    narrows the joints of a painted paving
  weather    makes stones rough and pitted
  leaves     single dead leaves of a sheet; drop lays them on a ground or on an empty decal
  tufts      groups a carpet of leaves in tufts with dark ground between them, and adds blades of grass
Grounds stay periodic."""
import cv2
import numpy as np
from scipy import ndimage as ndi

from env_lib import blur, lum, smooth

A = 96                                                                 # angles of an outline
TH = np.arange(A) / A * 2 * np.pi


def noise(n, s, rng):
    """Periodic soft noise, mean 0, deviation 1. s: size of the spots in texels."""
    v = blur(rng.standard_normal((n, n)).astype(np.float32), s, True)
    return (v - v.mean()) / v.std()


def _rays(inside, cx, cy, far):
    """Length of the outline of a mask along every angle, from its centre. The mask is periodic."""
    h, w = inside.shape
    r = np.arange(1, far, .5)
    x, y = cx + np.cos(TH)[:, None] * r, cy + np.sin(TH)[:, None] * r
    m = inside[np.floor(y).astype(int) % h, np.floor(x).astype(int) % w]
    out = np.where(m.all(1), far, r[np.argmin(m, 1)])
    k = np.array([.25, .5, .25])
    return ndi.correlate1d(out, k, mode='wrap').astype(np.float32)


def rows_of(rgb, pitch, wide=(.62, 1.18), gap=.075):
    """Stones of a painting laid in straight rows, one every pitch pixels. The soil of the joints is learnt from the picture itself.
    wide: allowed widths, gap: half a joint, both in shares of the pitch."""
    h, w = rgb.shape[:2]
    y = blur(lum(rgb), 1.5)
    prof = y.mean(1)
    n = int(h // pitch)
    fold = np.array([np.mean([prof[int((k * pitch + o) % h)] for k in range(n)]) for o in range(pitch)])
    fold = ndi.gaussian_filter1d(fold, pitch * .03, mode='wrap')
    o = int(np.argmin(fold))                                           # rows of joints: the darkest lines
    f = np.dstack([blur(rgb, 2.0), blur(np.abs(y - blur(y, 3)), 3)]).reshape(h, w, 4)
    line = [int(o + k * pitch) for k in range(-1, n + 2)]
    j = np.concatenate([f[q - 2:q + 3].reshape(-1, 4) for q in line if 4 < q < h - 4])
    c = np.concatenate([f[q + pitch // 2 - 12:q + pitch // 2 + 12].reshape(-1, 4) for q in line if 0 < q < h - pitch])
    d = np.linalg.solve(np.cov(j.T) + np.cov(c.T) + np.eye(4) * 1e-6, j.mean(0) - c.mean(0))
    v = f @ d
    a, b = c.mean(0) @ d, j.mean(0) @ d
    soil = np.clip((v - a) / (b - a), -.5, 1.5)
    out = []
    lo, hi = int(pitch * wide[0]), int(pitch * wide[1])
    for q in line:
        if q < 0 or q + pitch > h:
            continue
        s = ndi.gaussian_filter1d(soil[q + int(pitch * .2):q + int(pitch * .8)].mean(0), 2.5)
        best, frm = np.full(w, -1e9), np.full(w, -1)                   # best chain of joints, each stone lo..hi wide
        best[:hi] = s[:hi]
        for x in range(lo, w):
            k0, k1 = max(x - hi, 0), x - lo + 1
            i = k0 + int(np.argmax(best[k0:k1]))
            if best[i] + s[x] - .25 > best[x]:
                best[x], frm[x] = best[i] + s[x] - .25, i
        x = int(np.argmax(best[w - hi:])) + w - hi
        chain = [x]
        while frm[x] >= 0:
            x = frm[x]
            chain.append(x)
        chain = chain[::-1]
        g = pitch * gap
        for x0, x1 in zip(chain, chain[1:]):
            cx, cy = (x0 + x1) / 2, q + pitch / 2
            hw, hh = (x1 - x0) / 2 - g, pitch / 2 - g
            box = 1 / np.maximum(np.abs(np.cos(TH)) / hw, np.abs(np.sin(TH)) / hh)
            soft = 1 / ((np.abs(np.cos(TH)) / hw) ** 5 + (np.abs(np.sin(TH)) / hh) ** 5) ** .2                  # rounded corners
            r = np.arange(0, 1.16, .02)[None] * soft[:, None]
            px, py = np.clip(cx + np.cos(TH)[:, None] * r, 0, w - 1).astype(int), np.clip(cy + np.sin(TH)[:, None] * r, 0, h - 1).astype(int)
            t = soil[py, px]
            t[:, :38] = 0                                              # look for the soil near the expected outline only
            hit = np.where((t > .55).any(1), np.argmax(t > .55, 1) * .02, 1.0)
            hit = np.maximum(ndi.gaussian_filter1d(ndi.median_filter(hit, 5, mode='wrap'), 1.0, mode='wrap'), .95)      # a broken corner stays: its soil comes along
            R = np.minimum(hit * soft, box * 1.1).astype(np.float32)
            m = np.s_[int(cy - hh * .7):int(cy + hh * .7), int(cx - hw * .7):int(cx + hw * .7)]
            out.append(dict(x=cx, y=cy, R=R, c=rgb[m].mean((0, 1)), r=float(R.mean())))
    return out


def _ring(R, a):
    """Outline length at any angle (radians)."""
    t = (a / (2 * np.pi) * A) % A
    i = t.astype(int)
    f = t - i
    return R[i % A] * (1 - f) + R[(i + 1) % A] * f


def lattice(nx, ny, size, rng, jitter=.2, wobble=2.0, square=3.0, broken=.14):
    """Cells of an irregular grid of nx by ny stones, a few of them broken in two or three. Returns labels and count."""
    gy, gx = np.mgrid[0:ny, 0:nx].astype(np.float32)
    px, py = size / nx, size / ny
    sx = rng.uniform(-jitter, jitter, gx.shape) + rng.uniform(-.25, .25, (ny, 1))                       # rows slide a little
    X = ((gx + .5 + sx) * px).ravel()
    Y = ((gy + .5 + rng.uniform(-jitter, jitter, gy.shape)) * py).ravel()
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    bend = lambda: noise(size, 5, rng) * wobble * .85 + noise(size, 11, rng) * wobble + noise(size, 28, rng) * wobble * 1.2
    xx, yy = xx + bend(), yy + bend()
    best, lab = np.full((size, size), 1e9, np.float32), np.zeros((size, size), np.int32)
    n, extra = nx * ny, 0
    for i, (x, y) in enumerate(zip(X, Y)):
        x0, x1, y0, y1 = int(x - px * 1.6), int(x + px * 1.6), int(y - py * 1.6), int(y + py * 1.6)
        k = np.ix_(np.arange(y0, y1) % size, np.arange(x0, x1) % size)
        dx = (xx[k] - x + size / 2) % size - size / 2
        dy = (yy[k] - y + size / 2) % size - size / 2
        d = ((np.abs(dx) / px) ** square + (np.abs(dy) / py) ** square) ** (1 / square) / rng.uniform(.94, 1.06)
        me = np.full(d.shape, i, np.int32)
        if rng.random() < broken:
            a, o = rng.uniform(0, np.pi), rng.uniform(-.12, .12) * px
            u, v = dx * np.cos(a) + dy * np.sin(a) + o, dy * np.cos(a) - dx * np.sin(a)
            me[u > 0] = n + extra
            extra += 1
            if rng.random() < .6:
                me[(u > 0) & (v + (rng.uniform(-.1, .1) + .12 * np.sin(u / px * 6)) * px > 0)] = n + extra
                extra += 1
        t = d < best[k]
        b, l = best[k], lab[k]
        b[t], l[t] = d[t], me[t]
        best[k], lab[k] = b, l
    return lab, n + extra


def rounded(lab, joint, soft, size):
    """Shrinks every cell by the joint and rounds its corners. Returns the inner distance (texels, 0 in the joints)."""
    p = 24
    big = np.pad(lab, p, 'wrap')
    e = (ndi.maximum_filter(big, 3) != ndi.minimum_filter(big, 3))
    d = ndi.distance_transform_edt(~e)
    core = d > joint + soft                                            # opening: shrink more, then grow back
    grow = ndi.distance_transform_edt(~core)
    inside = grow < soft
    out = ndi.distance_transform_edt(inside)
    return out[p:p + size, p:p + size].astype(np.float32)


def pave(paint, stones, soil, size, nx, ny, rng, joint=1.5, corner=6, even=.06, chroma=.6, turns=4, edge=.3, **cells):
    """A new paving of nx by ny stones out of the painted ones. soil: (size, size, 3), what is seen in the joints."""
    lab, n = lattice(nx, ny, size, rng, **cells)
    dist = rounded(lab, joint, corner, size)
    dist = np.maximum(dist - np.clip(noise(size, 12, rng) * joint * .5, 0, joint), 0)
    mean = np.mean([s['c'] for s in stones], 0)
    ym = float(lum(mean[None])[0])
    H, W = paint.shape[:2]
    out = soil.copy()
    boxes = ndi.find_objects(np.pad(lab, ((0, 0), (0, 0))) + 1)
    bag, before = [], []
    for i in range(n):
        if boxes[i] is None:
            continue
        ys, xs = np.nonzero((lab[boxes[i]] == i) & (dist[boxes[i]] > 0))
        if len(ys) < 60:
            continue
        ys, xs = ys + boxes[i][0].start, xs + boxes[i][1].start
        ux = np.where(xs < size / 2, xs + size, xs) if np.ptp(xs) > size * .6 else xs
        uy = np.where(ys < size / 2, ys + size, ys) if np.ptp(ys) > size * .6 else ys
        cx, cy = ux.mean(), uy.mean()
        dx, dy = ux - cx, uy - cy
        R = _rays((lab == i) & (dist > 0), cx, cy, size / nx * 1.6)
        if not bag:
            bag = list(rng.permutation(len(stones)))
        k = bag.pop()
        if k in before[-3:] + before[-nx - 2:-nx + 3] and bag:
            bag.insert(0, k)
            k = bag.pop()
        before.append(k)
        s = stones[k]
        a, r = np.arctan2(dy, dx), np.hypot(dx, dy)
        rho = np.clip(r / np.maximum(_ring(R, a), 1), 0, 1.02)
        b = a * rng.choice([-1, 1]) + rng.integers(0, turns) * 2 * np.pi / turns
        q = rho * _ring(s['R'], b)
        u, v = (s['x'] + np.cos(b) * q) % W, (s['y'] + np.sin(b) * q) % H
        c = cv2.remap(paint, u.astype(np.float32)[None], v.astype(np.float32)[None], cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)[0]
        yc = float(lum(s['c'][None])[0])
        c = c * (ym * (1 + np.clip(rng.normal(0, even), -.14, .14)) / yc)
        tint = s['c'] / yc * ym
        out[ys, xs] = c - (tint - lum(tint[None])[0]) * (1 - chroma) * (lum(c)[:, None] / ym)
    worn = np.clip(noise(size, 7, rng) * .5 + .6, 0, 1.4)               # the worn arris catches the light, here and there
    out = out * (1 + edge * worn * np.exp(-((dist - 3.2) / 1.7) ** 2) - .25 * np.exp(-dist / 1.3))[..., None]
    k = smooth(-.3, 1.9, dist)[..., None]
    return np.clip(soil * (1 - k) + out * k, 0, 1).astype(np.float32), lab, dist


def tighten(t, dist, by, reach):
    """Narrows the joints of a paving by letting every stone grow. dist: distance to the middle of the joint, by: texels won on each
    side, reach: how far inside the stone the painting is stretched."""
    n = t.shape[0]
    d = blur(dist, 1.5, True)
    pad = np.pad(d, 1, 'wrap')
    gx, gy = (pad[1:-1, 2:] - pad[1:-1, :-2]) / 2, (pad[2:, 1:-1] - pad[:-2, 1:-1]) / 2
    k = np.maximum(np.hypot(gx, gy), .25)
    far = by * smooth(0, by * .8, dist) * np.exp(-np.maximum(dist - by, 0) / reach)
    dx, dy = blur(gx / k * far, .8, True), blur(gy / k * far, .8, True)
    y, x = np.mgrid[0:n, 0:n].astype(np.float32)
    p = 16
    big = np.pad(t, ((p, p), (p, p), (0, 0)), 'wrap')
    return cv2.remap(big, (x + dx + p).astype(np.float32), (y + dy + p).astype(np.float32), cv2.INTER_CUBIC)


def weather(t, dist, ppm, rng, grain=1.0, pits=1.0, size=.021):
    """Rough, pitted stone that still reads from far: the middle frequencies of the painting are made stronger, small holes are sunk in it.
    dist: distance to the joint (texels), size: radius of the holes in metres. Returns the picture and the depth of the holes (0..1)."""
    n = t.shape[0]
    y = lum(t)
    on = smooth(.012 * ppm, .05 * ppm, dist)
    c = np.zeros_like(y)
    for a, b, k in ((.006, .02, .6), (.013, .045, 1.0)):
        d = blur(y, a * ppm, True) - blur(y, b * ppm, True)
        c += k * np.tanh(d / (1.6 * np.sqrt(blur(d * d, .25 * ppm, True)) + 1e-4))
    c += .5 * noise(n, .012 * ppm, rng) + .35 * noise(n, .03 * ppm, rng)
    r = size * ppm
    v = noise(n, r * .62, rng) + .45 * noise(n, .3 * ppm, rng)
    hole = smooth(1.75, 2.35, v) * on * min(pits, 1)
    lit = np.clip(np.roll(hole, int(round(r * .8)), 0) - hole, 0, 1)     # the light of the paintings comes from the top of the picture
    k = (1 + .13 * grain * c * on) * (1 - .5 * hole) * (1 + .3 * lit * on)
    q = blur(y, .02 * ppm, True) / blur(y, .16 * ppm, True)              # painted white edges would draw a net over the whole ground
    k = k * np.where(q > 1.12, (1.12 + (q - 1.12) * .35) / q, 1)
    return np.clip(t * k[..., None], 0, 1).astype(np.float32), hole.astype(np.float32)


def overgrow(t, dist, plants, rng, share=.25, reach=5.0, spot=26):
    """Weeds in the joints: plants (same size as t) push out of them where a noise allows it."""
    n = t.shape[0]
    y = lum(plants)
    y = (y - blur(y, 12, True)) / y.std()
    where = noise(n, spot, rng) + noise(n, spot * .35, rng) * .5
    lim = np.quantile(where, 1 - share)
    k = smooth(-.12, .5, (where - lim) - np.maximum(dist, 0) / reach + y * .22)[..., None]
    return t * (1 - k) + plants * k, k[..., 0]


def leaves(sheet, lo=200, hi=600):
    """Every leaf that lies alone in a painted pile (RGBA)."""
    n, lab, st, _ = cv2.connectedComponentsWithStats((sheet[..., 3] > .5).astype(np.uint8))
    out = []
    for i in range(1, n):
        x, y, w, h, a = st[i]
        if lo < a < hi:
            c = sheet[max(y - 2, 0):y + h + 2, max(x - 2, 0):x + w + 2].copy()
            c[..., 3] *= cv2.dilate((lab == i).astype(np.uint8), np.ones((3, 3)))[max(y - 2, 0):y + h + 2, max(x - 2, 0):x + w + 2]
            out.append(c)
    return out


def drop(canvas, leaf, x, y, length, rng, value=1.0, wrap=True, shade=.5, bury=0.0):
    """Lays one leaf, length texels long, on canvas (RGB, or RGBA with premultiplied colour). bury: part covered by the soil."""
    h, w = leaf.shape[:2]
    k = length / max(h, w)
    m = int(length * .75) + 3
    t, f = rng.uniform(0, 2 * np.pi), rng.uniform(.6, 1)               # f: a curled leaf is narrower
    M = np.array([[np.cos(t), np.sin(t)], [-np.sin(t) / f, np.cos(t) / f]]) / k
    g = np.mgrid[-m:m + 1, -m:m + 1].astype(np.float32)
    u, v = M[0, 0] * g[1] + M[0, 1] * g[0] + w / 2, M[1, 0] * g[1] + M[1, 1] * g[0] + h / 2
    p = leaf.copy()
    if k < .8:
        p = np.dstack([p[..., :3] * p[..., 3:], p[..., 3]])
        p = blur(p, .42 / k)
        p[..., :3] /= np.maximum(p[..., 3:], 1e-3)
    q = cv2.remap(p.astype(np.float32), u.astype(np.float32), v.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)
    a = np.clip(q[..., 3] * 1.25 - .1, 0, 1)
    if bury:
        a = a * smooth(bury - .5, bury + .3, blur(rng.random(a.shape).astype(np.float32), 1.6) * 3 - 1)
    iy, ix = np.arange(int(y) - m, int(y) + m + 1), np.arange(int(x) - m, int(x) + m + 1)
    H, W = canvas.shape[:2]
    if wrap:
        iy, ix = iy % H, ix % W
    else:
        oy, ox = (iy >= 0) & (iy < H), (ix >= 0) & (ix < W)
        iy, ix, q, a = iy[oy], ix[ox], q[np.ix_(oy, ox)], a[np.ix_(oy, ox)]
    if not a.size:
        return
    b = np.ix_(iy, ix)
    o = canvas[b]
    s = np.clip(blur(a, 1.3) * 1.2 - a, 0, 1)[..., None] * shade       # its small shadow
    c = q[..., :3] * value * (1 - .35 * np.clip(1 - blur(a, 1.0), 0, 1)[..., None])
    a = a[..., None]
    if canvas.shape[2] == 4:
        o[..., :3] = o[..., :3] * (1 - s) * (1 - a) + c * a
        o[..., 3:] = np.maximum(o[..., 3:], s * .8) * (1 - a) + a
    else:
        o = o * (1 - s) * (1 - a) + c * a
    canvas[b] = o


def blades(n, ppm, rng, count, where, lean=.6, tall=(.07, .16), wide=.014):
    """Sprigs of grass as the camera of the game sees them: they point up the screen, and are drawn 1.5 times too long because
    the ground is seen at 42 degrees. where: they grow where this map is high. Returns coverage, brightness (foot to tip), dryness."""
    k = 2                                                              # drawn twice as large
    a, b, c = (np.zeros((n * k, n * k), np.uint8) for _ in range(3))
    q = ppm * k
    lim = np.sort(rng.choice(where.ravel(), 20000))
    done = 0
    while done < count:
        x, y = rng.uniform(0, n, 2)
        rank = np.searchsorted(lim, where[int(y), int(x)]) / len(lim)
        if rng.random() > .25 + rank:
            continue
        done += 1
        m, tone, dry = rng.integers(3, 7), rng.uniform(.55, 1), rng.random() < .14
        size, tilt = rng.uniform(*tall) * (.7 + .45 * rank), rng.normal(0, .18)
        for j in range(m):
            u = (j + .5) / m * 2 - 1
            dx = (u * lean + tilt + rng.normal(0, .1)) * size
            dy = -size * 1.5 * (1 - .45 * abs(u)) * rng.uniform(.8, 1.1)
            x0, y0 = x * k + u * .012 * q, y * k
            t = np.linspace(0, 1, 6)
            px, py = x0 + dx * q * t ** 1.6, y0 + dy * q * (t - .22 * abs(u) * t ** 3)                     # it bends under its weight
            w = wide * q * (1 - t) ** .7 * rng.uniform(.7, 1.1) * .5 + .35
            for i in range(5):
                poly = np.array([[px[i] - w[i], py[i]], [px[i] + w[i], py[i]], [px[i + 1] + w[i + 1], py[i + 1]], [px[i + 1] - w[i + 1], py[i + 1]]])
                v = tone * (.28 + .72 * (i + .5) / 5) * 255
                for ox in (0, -n * k, n * k):
                    for oy in (0, n * k):
                        r = poly + (ox, oy)
                        if r[:, 0].max() < 0 or r[:, 0].min() >= n * k or r[:, 1].max() < 0 or r[:, 1].min() >= n * k:
                            continue
                        r = np.round(r * 16).astype(np.int32)
                        cv2.fillConvexPoly(a, r, 255, cv2.LINE_AA, 4)
                        cv2.fillConvexPoly(b, r, int(v), cv2.LINE_AA, 4)
                        if dry:
                            cv2.fillConvexPoly(c, r, 255, cv2.LINE_AA, 4)
    f = lambda m: cv2.resize(m, (n, n), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
    a, b, c = f(a), f(b), f(c)
    return a, b / np.maximum(a, 1e-3) * (a > .01), c / np.maximum(a, 1e-3) * (a > .01)


def tufts(t, ppm, rng, count=5000, deep=.74, spot=.03, tip=(.52, .56, .28), foot=(.13, .165, .075), straw=(.52, .46, .29)):
    """Returns the picture and how high the grass stands (0..1)."""
    n = t.shape[0]
    v = noise(n, spot * ppm, rng) + noise(n, spot * 2 * ppm, rng) * .8 + noise(n, spot * 7 * ppm, rng) * .22
    up = smooth(-1.5, 1.6, v)
    y = lum(t)
    low = blur(y, 3.0, True)
    calm = t * ((low + (y - low) * (.7 + .4 * up)) / np.maximum(y, 1e-3))[..., None]                        # quiet in the hollows, crisp on the tufts
    out = calm * (deep + (1.15 - deep) * up)[..., None]
    a, b, dry = blades(n, ppm, rng, count, v)
    tip, foot, straw = (np.array(q, np.float32) for q in (tip, foot, straw))
    mean = float(lum(out).mean())
    k = mean / .2
    c = foot + (tip - foot) * b[..., None] ** 1.3
    c = c * (1 - dry[..., None]) + straw * (.25 + .75 * b[..., None]) * dry[..., None]
    shade = np.clip(blur(a, .012 * ppm, True) * 1.5, 0, 1) * (1 - a)    # the ground is dark at the foot of the blades
    out = out * (1 - .38 * shade[..., None])
    out = out * (1 - a[..., None]) + c * k * a[..., None]
    return np.clip(out, 0, 1).astype(np.float32), np.clip(.16 + up * .46 + a * (.12 + .42 * b), 0, 1).astype(np.float32)
