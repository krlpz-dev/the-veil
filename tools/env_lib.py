"""Shared helpers of the painted world kit: cutting, scaling, relief, tiling, packing.
Images are float32, sRGB values 0..1, row 0 at the top. Normals: x right, y up, z towards the viewer."""
import math
import os

import cv2
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

PITCH = math.radians(42)
SIN, COS = math.sin(PITCH), math.cos(PITCH)


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def to_lin(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4).astype(np.float32)


def to_srgb(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055).astype(np.float32)


def lum(rgb):
    return rgb[..., 0] * 0.299 + rgb[..., 1] * 0.587 + rgb[..., 2] * 0.114


def load(path, alpha=True):
    im = Image.open(path).convert('RGBA' if alpha else 'RGB')
    return np.asarray(im, np.float32) / 255


def save_webp(path, arr, quality=86, alpha_quality=100, lossless=False):
    """Writes to a temporary name first: nobody ever reads half a file. RGB under alpha 0 is kept."""
    a = np.clip(np.round(arr * 255), 0, 255).astype(np.uint8)
    im = Image.fromarray(a, 'RGBA' if a.shape[2] == 4 else 'RGB')
    tmp = path + '.part'
    im.save(tmp, 'WEBP', quality=quality, method=6, exact=True, alpha_quality=alpha_quality, lossless=lossless, use_sharp_yuv=True)
    os.replace(tmp, path)
    return os.path.getsize(path)


def blur(a, s, wrap=False):
    if s <= 0:
        return a
    if wrap:
        r = int(math.ceil(s * 3.2))
        w = [(r, r), (r, r)] + [(0, 0)] * (a.ndim - 2)
        r = min(r, a.shape[0] - 1, a.shape[1] - 1)
        w = [(r, r), (r, r)] + [(0, 0)] * (a.ndim - 2)
        b = cv2.GaussianBlur(np.pad(a, w, 'wrap').astype(np.float32), (0, 0), s)
        return b[r:-r, r:-r]
    return cv2.GaussianBlur(a.astype(np.float32), (0, 0), s, borderType=cv2.BORDER_REPLICATE)


# ---------------------------------------------------------------- sheets and sprites

def split_sheet(img, cols, rows, reach=11, floor=0.1):
    """Items of a sheet, in reading order: every connected piece goes to the cell that holds its centre."""
    h, w = img.shape[:2]
    m = (img[..., 3] > floor).astype(np.uint8)
    n, lab, stats, cen = cv2.connectedComponentsWithStats(cv2.dilate(m, np.ones((reach, reach), np.uint8)))
    cells = [[] for _ in range(cols * rows)]
    for i in range(1, n):
        if stats[i, 4] < 260:
            continue
        c = min(int(cen[i][0] / w * cols), cols - 1) + cols * min(int(cen[i][1] / h * rows), rows - 1)
        cells[c].append(i)
    out = []
    for ids in cells:
        if not ids:
            out.append(None)
            continue
        keep = np.isin(lab, ids) & (img[..., 3] > 0.02)
        ys, xs = np.where(keep & (img[..., 3] > floor))
        x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
        p = 6
        x0, y0, x1, y1 = max(x0 - p, 0), max(y0 - p, 0), min(x1 + p, w), min(y1 + p, h)
        s = img[y0:y1, x0:x1].copy()
        s[..., 3] *= keep[y0:y1, x0:x1]
        out.append(s)
    return out


def bleed(rgba, solid=0.5, soften=2.0):
    """Paints the colour of the nearest opaque texel under the transparent ones."""
    a = rgba[..., 3]
    m = a >= solid
    if not m.any():
        return rgba
    d, (iy, ix) = ndi.distance_transform_edt(~m, return_indices=True)
    rgb = rgba[iy, ix, :3]
    far = blur(rgb, soften)
    k = smooth(1, 5, d)[..., None]
    out = rgba.copy()
    out[..., :3] = np.where(m[..., None], rgba[..., :3], rgb * (1 - k) + far * k)
    return out


def trim_edge(rgba, px):
    """Takes px source pixels off the silhouette (drawn outline, halo) and repaints the rim with the inside colour."""
    if px <= 0:
        return bleed(rgba, 0.9)
    a = np.pad(rgba[..., 3], 2)
    d = ndi.distance_transform_edt(a > 0.5)[2:-2, 2:-2]
    out = rgba.copy()
    # thin parts (twigs, blades) keep half of their width
    big = cv2.dilate((d > px * 2.2).astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (int(px * 6) | 1,) * 2)) > 0
    cut = np.where(big, px, np.minimum(px, d.max() * 0.2))
    cut = blur(cut.astype(np.float32), px * 1.5)
    out[..., 3] = np.minimum(rgba[..., 3], np.clip(d - cut + 0.5, 0, 1))
    return bleed(out, 0.95)


def shrink(rgba, scale, sharpen=0.55, keep=0.4):
    """Area reduction in linear light, crisp edges ready for an alpha test at 0.5, a little local contrast."""
    h, w = rgba.shape[:2]
    nw, nh = max(1, round(w * scale)), max(1, round(h * scale))
    a = rgba[..., 3:4]
    pm = np.concatenate([to_lin(rgba[..., :3]) * a, a], 2)
    f = cv2.INTER_AREA if scale < 1 else cv2.INTER_CUBIC
    s = cv2.resize(pm, (nw, nh), interpolation=f)
    al = np.clip(s[..., 3:4], 0, 1)
    rgb = to_srgb(s[..., :3] / np.maximum(al, 1e-4))
    out = bleed(np.concatenate([rgb, al], 2), 0.55)
    if sharpen:
        soft = blur(out[..., :3], 0.9)
        lo = ndi.minimum_filter(out[..., :3], (3, 3, 1))
        hi = ndi.maximum_filter(out[..., :3], (3, 3, 1))
        out[..., :3] = np.clip(out[..., :3] + (out[..., :3] - soft) * sharpen, lo * 0.94, hi * 1.05)
    out[..., 3] = np.clip(0.5 + (al[..., 0] - keep) * 1.9, 0, 1)
    out[..., 3][al[..., 0] < 0.06] = 0
    return out


def tone(rgb, median=None, sat=1.0, tint=(1, 1, 1), contrast=1.0, mask=None):
    """Moves the median luminance, the saturation and the hue of a painting without flattening it."""
    c = np.clip(rgb, 0, 1) * np.asarray(tint, np.float32)
    y = lum(c)
    c = y[..., None] + (c - y[..., None]) * sat
    m = float(np.median(y[mask] if mask is not None else y))
    if contrast != 1:
        c = m + (c - m) * contrast
    if median:
        g = math.log(median) / math.log(max(m, 1e-3))
        y = np.maximum(lum(c), 1e-4)
        c = c * (np.clip(y, 1e-4, 1) ** g / y)[..., None]
    return np.clip(c, 0, 1).astype(np.float32)


# ---------------------------------------------------------------- relief

def normal_from(gx, gy):
    """gx, gy: slopes along the image axes (y down)."""
    n = np.stack([-gx, gy, np.ones_like(gx)], -1)
    return (n / np.linalg.norm(n, axis=-1, keepdims=True)).astype(np.float32)


def slope(h, wrap=False):
    m = 'wrap' if wrap else 'nearest'
    s = np.array([0.23, 0.54, 0.23])                                   # smooth derivative, less staircase than a plain difference
    d = np.array([-0.5, 0, 0.5])
    gx = ndi.correlate1d(ndi.correlate1d(h, d, 1, mode=m), s, 0, mode=m)
    gy = ndi.correlate1d(ndi.correlate1d(h, d, 0, mode=m), s, 1, mode=m)
    return gx, gy


def bands(y, scales, wrap=False, weight=None):
    """Luminance split in bands, each brought to unit contrast around every point: bright = raised."""
    out = []
    for s in scales:
        b = blur(y, s, wrap) - blur(y, s * 2.6, wrap)
        e = np.sqrt(blur(b * b, s * 6, wrap) + 1e-6)
        g = np.sqrt(np.mean(b * b) + 1e-6)
        out.append(b / (e * 0.6 + g * 0.4))
    return out


def encode_normal(n):
    return np.clip(n[..., :2] * 0.5 + 0.5, 0, 1)


def half_normal(m):
    """Half size version of a normal atlas (R, G: slopes, B: anything): directions are averaged, not their codes."""
    q = m[..., :2] * 2 - 1
    v = np.dstack([q, np.sqrt(np.clip(1 - (q ** 2).sum(-1), 0.01, 1)), m[..., 2]]).astype(np.float32)
    v = cv2.resize(v, (m.shape[1] // 2, m.shape[0] // 2), interpolation=cv2.INTER_AREA)
    v[..., :3] /= np.linalg.norm(v[..., :3], axis=-1, keepdims=True)
    return np.dstack([encode_normal(v), v[..., 3]])


# ---------------------------------------------------------------- tiling

def _seam(cost, wrap):
    """Cheapest path from top to bottom, one column per row. wrap: it ends where it starts."""
    h, w = cost.shape
    c = cost
    if wrap:
        c = np.concatenate([cost, cost, cost], 0)
    acc = c.copy()
    for y in range(1, c.shape[0]):
        p = acc[y - 1]
        l = np.concatenate([[np.inf], p[:-1]])
        r = np.concatenate([p[1:], [np.inf]])
        acc[y] += np.minimum(np.minimum(l, p), r)
    path = np.empty(c.shape[0], int)
    path[-1] = int(np.argmin(acc[-1]))
    for y in range(c.shape[0] - 2, -1, -1):
        x = path[y + 1]
        a, b = max(x - 1, 0), min(x + 2, w)
        path[y] = a + int(np.argmin(acc[y, a:b]))
    if wrap:
        p = path[h:2 * h].astype(float)
        gap = p[0] - p[-1]                                             # close the loop over the last rows
        n = min(24, h)
        p[-n:] += np.linspace(0, gap, n)
        return np.clip(np.round(p), 0, w - 1).astype(int)
    return path


def tile_x(img, over, soft=2.5, guide=None, wrap_y=False, joint=0.0):
    """Makes an image periodic along x: its right margin is laid over its left one, cut along the least visible path."""
    w = img.shape[1] - over
    g = img if guide is None else guide
    a, b = g[:, :over], g[:, w:w + over]
    e = np.abs(a - b)
    e = e.sum(-1) if e.ndim == 3 else e
    ga = np.abs(np.diff(a, axis=1, append=a[:, -1:])) + np.abs(np.diff(b, axis=1, append=b[:, -1:]))
    ga = ga.sum(-1) if ga.ndim == 3 else ga
    cost = blur(e, 1.2) / (0.06 + blur(ga, 1.5)) + e * 2
    edge = np.linspace(-1, 1, over) ** 8 * cost.max()
    p = _seam(cost + edge[None], wrap_y)
    x = np.arange(over)[None]
    k = np.clip((x - p[:, None]) / soft * 0.5 + 0.5, 0, 1).astype(np.float32)    # 0: old right margin, 1: left margin
    if wrap_y:
        k = blur(k, 0.8)
    kk = k[..., None] if img.ndim == 3 else k
    out = img[:, :w].copy()
    out[:, :over] = img[:, w:w + over] * (1 - kk) + img[:, :over] * kk
    line = np.zeros(img.shape[:2], np.float32)[:, :w]
    if joint:
        d = np.abs(x - p[:, None])
        line[:, :over] = np.exp(-(d / joint) ** 2)
    return out, line


def tile(img, over=0.18, soft=2.5, guide=None):
    """Periodic in both directions. Returns the tile and, for paved grounds, the places where the seams run."""
    ox, oy = int(img.shape[1] * over), int(img.shape[0] * over)
    a, _ = tile_x(img, ox, soft, guide)
    g = None
    if guide is not None:
        g, _ = tile_x(guide, ox, soft, guide)
    t = lambda m: np.swapaxes(m, 0, 1)
    b, _ = tile_x(t(a), oy, soft, None if g is None else t(g), wrap_y=True)
    return np.ascontiguousarray(t(b))


def flatten(rgb, sigma, amount=0.85, wrap=True):
    """Removes the large light and dark areas that would betray a tile."""
    y = lum(rgb)
    low = blur(y, sigma, wrap)
    k = (float(y.mean()) / np.maximum(low, 1e-3)) ** amount
    c = rgb * k[..., None]
    chroma = c - lum(c)[..., None]
    lowc = blur(chroma, sigma, wrap)
    return np.clip(c - (lowc - lowc.mean((0, 1))) * amount, 0, 1)


# ---------------------------------------------------------------- packing

class Pack:
    """MaxRects, best short side."""

    def __init__(self, w, h):
        self.w, self.h, self.free, self.used = w, h, [(0, 0, w, h)], []

    def add(self, w, h):
        best = None
        for (x, y, fw, fh) in self.free:
            if w <= fw and h <= fh:
                s = (min(fw - w, fh - h), max(fw - w, fh - h))
                if best is None or s < best[0]:
                    best = (s, x, y)
        if best is None:
            return None
        _, x, y = best
        new = []
        for (fx, fy, fw, fh) in self.free:
            if x >= fx + fw or x + w <= fx or y >= fy + fh or y + h <= fy:
                new.append((fx, fy, fw, fh))
                continue
            if x > fx:
                new.append((fx, fy, x - fx, fh))
            if x + w < fx + fw:
                new.append((x + w, fy, fx + fw - x - w, fh))
            if y > fy:
                new.append((fx, fy, fw, y - fy))
            if y + h < fy + fh:
                new.append((fx, y + h, fw, fy + fh - y - h))
        self.free = [r for i, r in enumerate(new) if not any(
            j != i and r[0] >= o[0] and r[1] >= o[1] and r[0] + r[2] <= o[0] + o[2] and r[1] + r[3] <= o[1] + o[3]
            and (r != o or j < i) for j, o in enumerate(new))]
        self.used.append((x, y, w, h))
        return x, y


def pack(sizes, w, h, pad=4):
    """sizes: {id: (w, h)}. Returns {id: (x, y)} or None when it does not fit."""
    p, out = Pack(w - pad, h - pad), {}
    for k in sorted(sizes, key=lambda k: (-max(sizes[k]), -min(sizes[k]))):
        r = p.add(sizes[k][0] + pad, sizes[k][1] + pad)
        if r is None:
            return None
        out[k] = (r[0] + pad, r[1] + pad)
    return out
