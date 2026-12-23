"""Transfers the painting of a source body to the new unwrapping: projection, normals, occlusion, folds and worn edges."""
import numpy as np
import cv2
from scipy.ndimage import distance_transform_edt, find_objects
from scipy.spatial import cKDTree
from chars_glb import norm
from chars_mesh import face_normals, openness


def raster(uv, S):
    """uv: (m, 3, 2) in 0..1, v down. Returns the covered texels (flat numbers), their face and barycentric weights."""
    fid = np.full((S, S), -1, np.int32)
    bar = np.zeros((S, S, 3), np.float32)
    P = uv * S
    lo = np.clip(np.floor(P.min(1) - .5).astype(int), 0, S - 1)
    hi = np.clip(np.ceil(P.max(1) + .5).astype(int), 1, S)
    den = (P[:, 1, 0] - P[:, 0, 0]) * (P[:, 2, 1] - P[:, 0, 1]) - (P[:, 2, 0] - P[:, 0, 0]) * (P[:, 1, 1] - P[:, 0, 1])
    for i in np.nonzero(np.abs(den) > 1e-9)[0]:
        (x0, y0), (x1, y1) = lo[i], hi[i]
        a, b, c = P[i]
        gx = np.arange(x0, x1) + .5
        gy = (np.arange(y0, y1) + .5)[:, None]
        v = ((gx - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (gy - a[1])) / den[i]
        w = ((b[0] - a[0]) * (gy - a[1]) - (gx - a[0]) * (b[1] - a[1])) / den[i]
        u = 1 - v - w
        m = (u >= -1e-6) & (v >= -1e-6) & (w >= -1e-6)
        if m.any():
            s = (slice(y0, y1), slice(x0, x1))
            fid[s][m] = i
            bar[s][m] = np.stack([u, v, w], -1)[m]
    at = np.nonzero(fid.ravel() >= 0)[0]
    return at, fid.ravel()[at], bar.reshape(-1, 3)[at].astype(float)


def lerp(corner, f, b):
    """Interpolates per-corner values (m, 3, k) at (face, barycentric)."""
    c = corner[f]
    return c[:, 0] * b[:, :1] + c[:, 1] * b[:, 1:2] + c[:, 2] * b[:, 2:]


def gradients(P, uv, f, N):
    """Directions of growing u and v on the surface, scaled together: the frame the shader rebuilds from screen derivatives."""
    e1, e2 = (P[:, 1] - P[:, 0])[f], (P[:, 2] - P[:, 0])[f]
    d1, d2 = (uv[:, 1] - uv[:, 0])[f], (uv[:, 2] - uv[:, 0])[f]
    a, b = np.cross(e2, N), np.cross(N, e1)
    T = a * d1[:, :1] + b * d2[:, :1]
    B = a * d1[:, 1:] + b * d2[:, 1:]
    k = 1 / np.sqrt(np.maximum(np.maximum((T * T).sum(1), (B * B).sum(1)), 1e-30))[:, None]
    return T * k, B * k


def sample(img, uv):
    """Bilinear lookup, v down, repeated."""
    h, w = img.shape[:2]
    x, y = uv[:, 0] * w - .5, uv[:, 1] * h - .5
    x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int)
    fx, fy = (x - x0)[:, None], (y - y0)[:, None]
    g = lambda j, i: img[j % h, i % w].astype(np.float64)
    return (g(y0, x0) * (1 - fx) + g(y0, x0 + 1) * fx) * (1 - fy) + (g(y0 + 1, x0) * (1 - fx) + g(y0 + 1, x0 + 1) * fx) * fy


def project(rays, src_fn, P, N, src_P, reach=.03, skin=0):
    """For points of the new surface, the matching source point: face and barycentric weights.
    Along the normal first (both ways, the nearest face that looks the same way), else the nearest similar sample.
    skin: a source that folds over itself (cloth). What lies outermost wins, up to that height."""
    n = len(P)
    f, t, u, v = rays.hit(P, N, reach)
    f2, t2, u2, v2 = rays.hit(P + N * reach, -N, reach * 2)       # from outside: meets the outermost skin first
    f3, t3, u3, v3 = rays.hit(P, -N, reach)
    best = np.full(n, 1e9)
    face, bu, bv = np.full(n, -1), np.zeros(n), np.zeros(n)
    for ff, d, uu, vv in ((f, t, u, v), (f3, t3, u3, v3), (f2, np.where((t2 < reach) & (t2 > reach - skin), 0, np.abs(t2 - reach)), u2, v2)):
        ok = ff >= 0
        ok[ok] = (src_fn[ff[ok]] * N[ok]).sum(1) > .15
        ok &= d < best
        best[ok], face[ok], bu[ok], bv[ok] = d[ok], ff[ok], uu[ok], vv[ok]
    miss = np.nonzero((face < 0) | (best > reach * .8))[0]
    if len(miss):
        S, SF, SB = scatter(src_P, 900_000)
        k = .02
        tree = cKDTree(np.concatenate([S, src_fn[SF] * k], 1))
        _, j = tree.query(np.concatenate([P[miss], N[miss] * k], 1), workers=-1)
        face[miss], bu[miss], bv[miss] = SF[j], SB[j, 1], SB[j, 2]
    return face, np.stack([1 - bu - bv, bu, bv], 1), len(miss)


def scatter(P, n, seed=5):
    """n points spread evenly over triangles P (m, 3, 3): positions, faces, barycentric weights."""
    a = np.linalg.norm(np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]), axis=1)
    rng = np.random.default_rng(seed)
    c = np.cumsum(a) / a.sum()
    f = np.minimum(np.searchsorted(c, (np.arange(n) + rng.random(n)) / n), len(P) - 1)
    r, s = np.sqrt(rng.random(n)), rng.random(n)
    b = np.stack([1 - r, r * (1 - s), r * s], 1)
    return (P[f] * b[..., None]).sum(1), f, b


def folds(P, N, src_P, src_fn, radii=(.012, .03, .07), count=260_000, k=48):
    """How far every point stands out of its surroundings (positive: ridges and hems, negative: creases), one value per radius,
    in units of the radius. Only what faces the same way counts, so a sheet does not feel its other side."""
    S, f, _ = scatter(src_P, count)
    n = src_fn[f]
    out = []
    for r in radii:
        step = max(1, int((r / .012) ** 2 * .5))
        tree = cKDTree(S[::step])
        d, j = tree.query(P, k=k, distance_upper_bound=r, workers=-1)
        bad = j >= len(tree.data)
        j = np.where(bad, 0, j)
        q, m = S[::step][j], n[::step][j]
        w = (1 - (np.where(bad, r, d) / r) ** 2) * (np.einsum('ijk,ik->ij', m, N) > -.25) * ~bad
        h = np.einsum('ijk,ik->ij', P[:, None] - q, N)
        out.append((h * w).sum(1) / np.maximum(w.sum(1), 1e-6) / r)
    return np.stack(out, 1)


def spread(img, covered):
    """Fills what no chart covers with the nearest painted texel."""
    j, i = distance_transform_edt(~covered, return_distances=False, return_indices=True)
    return img[j, i]


def page(at, val, S, out):
    """Texel values (flat numbers `at` of an S page) averaged down to an `out` page. Returns (image, coverage)."""
    k = S // out
    c = val.shape[1]
    y, x = at // S // k, at % S // k
    key = y * out + x
    w = np.bincount(key, minlength=out * out).astype(float)
    im = np.stack([np.bincount(key, val[:, q], out * out) for q in range(c)], 1) / np.maximum(w, 1)[:, None]
    return im.reshape(out, out, c), (w > 0).reshape(out, out)


def image(at, val, S, out):
    im, cov = page(at, val, S, out)
    return spread(im, cov), cov


def labels(at, lab, S, out):
    """The chart of every texel of an `out` page, -1 where there is none (charts never share a texel)."""
    k = S // out
    im = np.full(out * out, -1)
    im[at // S // k * out + at % S // k] = lab
    return im.reshape(out, out)


def bleed(img, chart, soft):
    """Fills the room between charts for the small copies of the page: the nearest texel right at the border, further away a
    soft mean of the same chart, so that one odd texel of a border does not grow into a patch."""
    d, (j, i) = distance_transform_edt(chart < 0, return_indices=True)
    out, own = img[j, i].astype(np.float32), chart[j, i]
    for c, b in enumerate(find_objects(own + 1)):
        if b is None:
            continue
        gap = (own[b] == c) & (chart[b] < 0) & (d[b] > 1)
        if not gap.any():
            continue
        w = (chart[b] == c).astype(np.float32)
        v = img[b].astype(np.float32) * w[..., None]
        mean = v.sum((0, 1)) / w.sum()
        W, X = cv2.GaussianBlur(w, (0, 0), soft), cv2.GaussianBlur(v, (0, 0), soft).reshape(v.shape)
        k = np.clip((d[b] - 1) / 2, 0, 1)[..., None]
        out[b] = np.where(gap[..., None], out[b] * (1 - k) + (X + .01 * mean) / (W[..., None] + .01) * k, out[b])
    return out


def lum(c):
    return c @ np.array([.2126, .7152, .0722])


def blur(img, cov, s):
    """Gaussian blur that ignores uncovered texels."""
    w = cv2.GaussianBlur(cov.astype(np.float64), (0, 0), s)
    v = cv2.GaussianBlur(img * (cov[..., None] if img.ndim == 3 else cov), (0, 0), s)
    return v / np.maximum(w[..., None] if img.ndim == 3 else w, 1e-6)
