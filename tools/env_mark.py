"""The mark, in the matter of each place: threads, furrows or chisel lines that part round a hole.
   stream   the flow round a stone: one line wherever its value is a multiple of the pitch
   carve    chisel lines and a drilled hole in a painted stone, over whatever was carved there before
   weave    a cloth whose weft threads were pulled aside, with nothing behind
The floor of the courtyard is in env_decals.py. Pictures are RGBA float, sizes in source pixels."""
import cv2
import numpy as np
from scipy import ndimage as ndi

from env_lib import blur, lum, normal_from, slope, smooth


def stream(x, y, R):
    """A flow round a stone of radius R: its value and how tight the lines are."""
    r2 = np.maximum(x * x + y * y, R * R * .9)
    q = R * R / r2
    return y * (1 - q), np.hypot(2 * q * x * y / r2, 1 - q * (x * x - y * y) / r2)


def soft(shape, s, rng):
    v = cv2.GaussianBlur(rng.standard_normal(shape).astype(np.float32), (0, 0), s)
    return v / v.std()


def over(s, mask, reach=7, grow=5):
    """Paints over a mask with what is beside it, then gives it back the grain of the rest."""
    m = cv2.dilate(mask.astype(np.uint8), np.ones((grow, grow), np.uint8))
    p = (np.clip(s[..., :3], 0, 1) * 255).astype(np.uint8)
    q = cv2.inpaint(p, m, reach, cv2.INPAINT_TELEA).astype(np.float32) / 255
    k = blur(m.astype(np.float32), 1.2)[..., None].clip(0, 1)
    out = s.copy()
    out[..., :3] = s[..., :3] * (1 - k) + blur(q, 2.0) * k
    return out, k[..., 0]


def fill(s, face):
    """What the surface would be without the carving: the tones of its edge carried across, and the grain of the rest."""
    h, w = s.shape[:2]
    known = (face < .04) & (s[..., 3] > .9)
    v = np.where(known[..., None], s[..., :3], 0).astype(np.float32)
    k = known.astype(np.float32)
    out, seen = np.zeros_like(v), np.zeros((h, w), np.float32)
    for q in (3, 7, 16, 34, 70):                                       # near tones first, far ones only where nothing is near
        a, b = blur(v, q), blur(k, q)
        t = np.clip(b * 6, 0, 1) * (1 - seen)
        out += a / np.maximum(b, 1e-4)[..., None] * t[..., None]
        seen += t
    out = blur(out / np.maximum(seen, 1e-3)[..., None], 5)
    grain = lum(s[..., :3]) - blur(lum(s[..., :3]), 4)
    grain = np.where(known, np.clip(grain, -.06, .06), 0)
    return out * (1 + np.roll(grain, (h // 3, w // 4), (0, 1)) * 1.6 + np.roll(grain[:, ::-1], (-h // 4, w // 5), (0, 1)) * 1.6)[..., None]


def carve(s, cx, cy, R, pitch, face, rng, lines=(-4, 4), long=1e9, tilt=0.0, within=1, line=.085, sun=(-.42, .62)):
    """face: 0..1, where the stone was dressed flat again (what was carved there is gone). lines: the first and the last. long: half length of a line."""
    h, w = s.shape[:2]
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    X, Y = (x - cx) * np.cos(tilt) + (y - cy) * np.sin(tilt), (y - cy) * np.cos(tilt) - (x - cx) * np.sin(tilt)
    r = np.hypot(X, Y)
    out = s.copy()
    flat = fill(s, face) * (1 + soft((h, w), 1.2, rng) * .045 + soft((h, w), pitch * .8, rng) * .045 - .10 * smooth(1.6, 2.6, soft((h, w), 1.7, rng)))[..., None]
    out[..., :3] = s[..., :3] * (1 - face[..., None]) + flat * face[..., None]
    psi, tight = stream(X, Y, R * .74)                                 # the hole is wider than the flow knows: what comes too near is cut
    t = psi / pitch + soft((h, w), pitch * 1.6, rng) * .055 + soft((h, w), 3.5, rng) * .012
    n = np.round(t)
    phase = np.abs(t - n) / np.maximum(tight, .4)
    ends = rng.normal(0, .13, 41)                                      # no two lines have the same length
    left, right = long * (1 + ends[(n + 20).astype(int).clip(0, 40)]), long * (1 + rng.normal(0, .13, 41)[(n + 20).astype(int).clip(0, 40)])
    there = smooth(3, 11, ndi.distance_transform_edt(s[..., 3] > .5)) * smooth(-6, 14, X + left) * smooth(-6, 14, right - X) * (n >= lines[0]) * (n <= lines[1]) * within
    thick = line * (1 + .28 * soft((h, w), pitch * .7, rng))
    press = np.clip(.86 + .24 * soft((h, w), pitch * 1.4, rng), .25, 1.1)                                   # the hand was not even
    v = np.clip(1 - phase / np.maximum(thick, .02), 0, 1) * there
    hole = smooth(R + .8, R - .8, r + soft((h, w), 5, rng) * .7)
    H = -pitch * .30 * v * press - pitch * .5 * smooth(R * 1.14, R * .98, r)
    nx = normal_from(*slope(blur(H, .8)))
    k = np.array([sun[0], sun[1], .66])
    lit = (nx @ (k / np.linalg.norm(k))) / (k[2] / np.linalg.norm(k))
    out[..., :3] *= ((1 - .62 * blur(smooth(.15, .7, v) * press, .5).clip(0, 1)) * np.clip(lit, .45, 1.6) ** .8)[..., None]
    out[..., :3] = out[..., :3] * (1 - hole[..., None]) + .008 * hole[..., None]
    return np.clip(out, 0, 1)


def weave(s, mark, cx, cy, R, pitch, count, span, rng, gold=(.66, .50, .27), lean=0.0):
    """mark: what was embroidered there, unpicked first. count: how many of the weft threads are gilded, on each side of the one that is cut. span: where they begin and end."""
    h, w = s.shape[:2]
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    _, (iy, ix) = ndi.distance_transform_edt(s[..., 3] < .92, return_indices=True)
    s = np.dstack([s[iy, ix, :3], s[..., 3]])                          # its own colours carried outwards: the cloth is about to move
    s, _ = over(s, mark, 6, 7)
    X, Y = x - cx, y - cy - (x - cx) * lean
    r = np.hypot(X, Y)
    sag = 2.2 * np.cos(np.clip(X / (w * .33), -1, 1) * 1.57) + soft((h, w), pitch * 3, rng) * .8 + soft((h, w), pitch * .8, rng) * .35
    psi, tight = stream(X, Y - sag * smooth(R, R * 3, r), R * .74)
    src = s.copy()
    out = cv2.remap(s, x, (cy + (x - cx) * lean + psi).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    near = smooth(R * 3.4, R * 1.5, r)[..., None]                      # the cloth is drawn aside with its threads
    out = src * (1 - near) + out * near
    out[..., 3] = src[..., 3]
    red = smooth(.06, .16, blur(out[..., 0] - np.maximum(out[..., 1], out[..., 2]), 1.2)) * (src[..., 3] > .5)
    fold = blur(lum(out), 3) / max(float(np.median(lum(out)[red > .5])), .02)
    # every thread of the weft, faint; and the gilded ones
    fine = np.cos(2 * np.pi * psi / (pitch / 3)) * .5 + .5
    out[..., :3] *= (1 - .20 * fine * red * smooth(R * 4.2, R, r))[..., None]
    t = psi / pitch
    d = np.abs(t - np.round(t)) * pitch / np.maximum(tight, .3)
    th = 2.5 * (1 + .22 * soft((h, w), pitch, rng)) * np.clip(1.15 / tight, .6, 1.1)
    line = smooth(th + .9, th - .9, d) * (np.abs(np.round(t)) <= count) * red
    inside = ndi.distance_transform_edt(red > .4)
    row = (np.round(t) + 20).astype(int).clip(0, 40)
    a, b = span[0] + 13 * np.abs(rng.standard_normal(41))[row], span[1] - 13 * np.abs(rng.standard_normal(41))[row]
    line = line * smooth(1.5, 6, inside) * smooth(a - 2, a + 5, x) * smooth(b + 2, b - 5, x)
    line = line * smooth(-1.25, -.75, soft((h, w), pitch * .55, rng) + .35 * soft((h, w), 1.4, rng))                                  # worn, here and there gone
    ply = (.84 + .16 * np.cos((x + y * .8) * 1.35)) * (1 + .10 * soft((h, w), pitch * .8, rng))
    g = np.array(gold) * (np.clip(fold, .45, 1.6) * ply)[..., None]
    under = np.roll(blur(line, 1.1), (2, 1), (0, 1)) * red
    out[..., :3] *= (1 - .5 * under * (1 - line))[..., None]
    out[..., :3] = out[..., :3] * (1 - line[..., None]) + g * line[..., None]
    # the hole, and a few ends of warp that cross its edge
    rag = R + soft((h, w), 2.6, rng) * .9
    hole = smooth(rag + .8, rag - .8, r)
    out[..., :3] *= (1 - .55 * smooth(R * 1.45, R * .98, r) * (1 - hole))[..., None]
    for _ in range(9):
        a, l = rng.uniform(0, 6.283), rng.uniform(.12, .34) * R
        px, py = cx + np.cos(a) * R * 1.02, cy + np.sin(a) * R * 1.02
        q = np.array([[px, py], [px - np.cos(a) * l * .5 + rng.normal(0, 1.2), py - np.sin(a) * l * .5 + 1.2], [px - np.cos(a) * l + rng.normal(0, 2), py - np.sin(a) * l + 2.6]])
        m = np.zeros((h, w), np.float32)
        cv2.polylines(m, [np.int32(q * 8)], False, 1., 1, cv2.LINE_AA, 3)
        hole = hole * (1 - .8 * m)
    out[..., :3] = out[..., :3] * (1 - hole[..., None]) + .008 * hole[..., None]
    return np.clip(out, 0, 1)


def gilt(s, box):
    """The gold strokes of an embroidery inside a box (x0, y0, x1, y1)."""
    m = (s[..., 1] / np.maximum(s[..., 0], .02) > .52) & (s[..., 0] - s[..., 2] > .10) & (s[..., 3] > .5)
    b = np.zeros(m.shape, bool)
    b[box[1]:box[3], box[0]:box[2]] = True
    return ndi.binary_opening(m & b) | (ndi.binary_dilation(ndi.binary_opening(m & b), iterations=3) & (lum(s[..., :3]) > 0) & b)


def mark(name, s):
    """What is done to a painted sprite before it is scaled. Its outline never moves: the atlas keeps its layout."""
    h, w = s.shape[:2]
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    rng = np.random.default_rng(sum(map(ord, name)))
    if name in ('banner', 'banner_2'):
        cy = 219 if name == 'banner' else 229
        return weave(s, gilt(s, (96, cy - 62, 250, cy + 76)), 183, cy + 8, 23, 17, 3, (90, 264), rng, lean=-.03)
    if name == 'plaque_eye':
        d = np.hypot((x - 174) / 118, (y - 168) / 74) + .05 * soft((h, w), 12, rng)
        return carve(s, 179, 181, 27, 25, smooth(1.10, .88, d), rng, (-4, 4), 1e9, .04, smooth(127, 121, np.hypot(x - 171, y - 174)))
    if name == 'stele_eye':
        d = np.hypot((x - 152) / 104, (y - 283) / 92) + .05 * soft((h, w), 14, rng)
        front = smooth(240, 222, x + (y - 285) * .10) * smooth(38, 52, x + (y - 285) * .18)
        return carve(s, 148, 292, 24, 24, smooth(1.12, .88, d), rng, (-4, 4), 92, -.09, front)
    return s
