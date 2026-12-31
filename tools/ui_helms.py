#!/usr/bin/env python3
"""What he has on his head, on the lid of the tomb: helms.webp, and where each of them lies (`dress` in tomb.json, on the third sheet).

    python3 tools/ui_helms.py          from the pages of these things (plate_<id>.webp, painted) and the face of the knight (faces.webp). After every other tool that writes tomb.json

Nothing is a render. They were painted a little from the side, and he looks straight ahead: each row is stretched on both sides of the ridge until the ridge is in the middle of him.
One sees his face where the helm is open, with the shadow of the iron on it."""
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

UI = Path(__file__).resolve().parent.parent / 'public/assets/ui'
AXIS, S = 281, 4                                 # dots of the lid: the middle of his face. And how much finer one works
W, H = 150, 140                                  # dots: what is kept round it, from the top of the lid
# In pixels of the page. axis: (y, x) of the ridge, from top to bottom. none: it was painted from the front. holes: where one sees through it.
# box: dots of the lid. top, foot, and how wide it is where it is widest. shade: how much light there is behind the holes. foot: what one sees of its inside, under its edge: left out. level: see helm().
HELMS = {
    'chapel': dict(box=(3, 118, 116), holes=[[(82, 198), (100, 192), (144, 188), (190, 192), (212, 200), (206, 232), (196, 252), (176, 304), (120, 304), (104, 250), (84, 240)]], keep=[[(76, 196), (118, 196), (116, 215), (102, 250), (108, 304), (84, 304), (88, 250), (78, 225)], [(178, 192), (214, 200), (206, 226), (190, 246), (192, 262), (176, 280), (166, 304), (152, 304), (160, 280), (176, 258), (182, 240)]], shade=.55, under=(188, 60)),
    'casque': dict(box=(8, 128, 86), axis=[(35, 150), (60, 118), (110, 86), (150, 77), (245, 70), (334, 70)], holes=[[(33, 184), (45, 178), (60, 184), (62, 240), (70, 246), (84, 234), (84, 196), (92, 182), (120, 174), (160, 178), (178, 192), (165, 220), (134, 234), (131, 334), (50, 334), (48, 235), (34, 212)]], shade=.5),
    'bassinet': dict(box=(4, 132, 88), twin=-1, axis=[(29, 122), (60, 158), (100, 192), (165, 214), (250, 262), (270, 236), (331, 190)]),
    'heaume': dict(box=(6, 130, 80)),
    'calotte': dict(box=(10, 118, 86), holes=[[(48, 152), (90, 146), (140, 150), (190, 164), (194, 200), (150, 194), (110, 206), (92, 238), (76, 272), (56, 250), (48, 200)]], keep=[], shade=.6),
    'cerveliere': dict(box=(6, 62, 86), holes=[[(23, 260), (60, 266), (144, 268), (230, 266), (266, 258), (266, 290), (23, 290)]], shade=1),
    'barbute': dict(box=(6, 130, 84), twin=1, axis=[(27, 148), (60, 112), (110, 82), (150, 76), (240, 75), (333, 75)], holes=[[(34, 172), (50, 168), (62, 178), (64, 232), (75, 242), (90, 228), (90, 184), (100, 172), (140, 166), (178, 172), (166, 194), (114, 206), (110, 333), (62, 333), (62, 214), (40, 198)]], shade=.5),
    'salade': dict(box=(8, 112, 100), twin=1, foot=[(18, 246), (45, 247), (100, 254), (174, 263), (267, 288), (267, 360), (18, 360)], level=((150, 246), [(45, 0), (100, 7), (174, 16), (262, 39)]), axis=[(68, 140), (100, 88), (120, 78), (180, 62), (240, 56), (290, 60)]),
    'masque': dict(box=(36, 128, 68), holes='eyes', shade=.4), 'masque_noir': dict(box=(36, 128, 68), holes='eyes', shade=.4),
    'diademe': dict(box=(45, 59, 73), ring=True), 'cercle_or': dict(box=(45, 60, 73), ring=True),
}


def poly(shape, pts):
    im = Image.new('L', (shape[1], shape[0]), 0); ImageDraw.Draw(im).polygon([tuple(p) for p in pts], fill=255); return np.asarray(im) > 0


def solid(t):
    """what was painted, without the black round it"""
    m = nd.binary_closing(np.pad(t > .07, 12), iterations=6)[12:-12, 12:-12]; m = nd.binary_fill_holes(m); lab, n = nd.label(m); return lab == 1 + np.argmax(nd.sum(m, lab, range(1, n + 1)))


def page(id): return np.asarray(Image.open(UI / f'plate_{id}.webp').convert('L').crop((0, 0, 288, 360)), np.float32) / 255


def straight(layers, m, axis, twin=0):
    """each row, so that the ridge is in the middle and both sides are as wide. twin: the side one saw well (1: that on our right) stands for the other one too"""
    out = [np.zeros((m.shape[0], 288), np.float32) for _ in layers]; ys, xs = zip(*axis); rows = np.nonzero(m.any(1))[0]; ends = np.array([np.nonzero(m[y])[0][[0, -1]] for y in rows], np.float32); ends = nd.gaussian_filter1d(ends, 2, axis=0, mode='nearest')
    for y, (a, b) in zip(rows, ends):
        c = min(max(np.interp(y, ys, xs), a + 1), b - 1); half = (b - a) / 2; u = (np.arange(288) - 143.5) / half; x = np.where(u < 0, c + u * (c - a), c + u * (b - c)); inside = np.abs(u) <= 1
        if twin: x = c + np.abs(u) * ((b - c) if twin > 0 else (a - c))
        for o, l in zip(out, layers): o[y] = np.interp(x, np.arange(l.shape[1]), l[y]) * inside
    return out


def helm(id):
    o = HELMS[id]; t = page(id); m = solid(t) & ~poly(t.shape, o.get('foot', [(0, 0), (0, 0)])); solidly = m.astype(np.float32); hole = np.zeros(m.shape, bool)
    if o.get('ring'):                            # only the half that is in front of him
        lab, n = nd.label(~nd.binary_closing(t > .07, iterations=2)); size = nd.sum(np.ones_like(t), lab, range(1, n + 1)); inner = [k + 1 for k in np.argsort(-size) if not (lab[[0, -1]] == k + 1).any()][0]; q = lab == inner; ys, xs = np.nonzero(q); mid = (ys.min() + ys.max()) / 2; yy = np.mgrid[0:360, 0:288][0]; under = np.cumsum(q, 0) > 0; out = ~q & (under | (yy > mid)) & (yy > mid - 4); m &= out; solidly = m.astype(np.float32)
    elif o.get('holes') == 'eyes': dark = nd.binary_opening((nd.gaussian_filter(t, 1.5) < .09) & nd.binary_erosion(m, iterations=14), iterations=3); lab, n = nd.label(dark); size = nd.sum(dark, lab, range(1, n + 1)); hole = np.isin(lab, 1 + np.argsort(-size)[:2])
    else:
        for p in o.get('holes', []): hole |= poly(m.shape, p)
        for p in o.get('keep', []): hole &= ~(poly(m.shape, p) & (t > .05))
    if 'level' in o:                             # its lower edge goes down towards the back: not when one stands in front of it
        (y0, y1), run = o['level']; yy, xx = np.mgrid[0:360, 0:288].astype(np.float32); sink = np.interp(xx, *zip(*run)) * np.clip((yy - y0) / (y1 - y0), 0, 1); t, solidly, hole = (nd.map_coordinates(np.float32(v), [yy + sink, xx], order=1) for v in (t, solidly, hole)); m = solidly > .5; hole = hole > .5
    see = nd.gaussian_filter((hole & m).astype(np.float32), .8); layers = [t, solidly, see]
    if o.get('axis'): layers = straight(layers, m, o['axis'], o.get('twin', 0))
    t, a, see = layers; ys, xs = np.nonzero(a > .5); top, foot, wide = o['box']; box = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1); mid = 143.5 if o.get('axis') else (box[0] + box[2]) / 2
    k = wide * S / (box[2] - box[0]); w, h = round(wide * S), round((foot - top) * S); x0 = round(W * S / 2 - (mid - box[0]) * k); y0 = round(top * S)
    def lays(l):
        P = np.zeros((H * S, W * S), np.float32); q = np.asarray(Image.fromarray(l).crop(box).resize((w, h), Image.LANCZOS)); P[y0:y0 + h, x0:x0 + w] = q; return np.clip(P, 0, 1)
    t, a, see = lays(t), lays(a), lays(see); iron = a * (1 - see); behind = a * see * (1 - o.get('shade', 1))
    if 'under' in o: y, deep = o['under']; edge = y0 + (y - box[1]) * h / (box[3] - box[1]); yy = np.mgrid[0:H * S, 0:W * S][0]; behind *= np.clip(1.4 - (yy - edge) / (deep * h / (box[3] - box[1])), 0, 1.6)
    return t, iron, behind


def small(l): return np.asarray(Image.fromarray(l.astype(np.float32)).resize((W, H), Image.BOX))


def layer(id):
    t, iron, behind = helm(id); xx = np.mgrid[0:H * S, 0:W * S][1] / S - W / 2; t = t * np.clip(1.02 - .30 * np.clip((xx + 4) / 40, 0, 1), 0, 1)         # the light comes from his right, as on the rest of him
    fall = nd.shift(nd.gaussian_filter(iron, 3 * S), (2 * S, 3 * S), order=1) * .55 * (1 - iron); black = np.clip(np.maximum(behind, fall), 0, 1); a = np.clip(iron + black * (1 - iron), 0, 1)
    A = small(a); T = small(t * iron) / np.maximum(A, .01); return np.clip(T, 0, 1), A


def knight():
    """the helm of the knight: his face is one already (tools/ui_faces.py)"""
    f = json.loads((UI / 'faces.json').read_text()); x, y, w, h = f['at']; q = np.asarray(Image.open(UI / 'faces.webp').convert('RGBA').crop((f['who'].index('chevalier') * w, 0, (f['who'].index('chevalier') + 1) * w, h)), np.float32) / 255; T, A = np.zeros((H, W), np.float32), np.zeros((H, W), np.float32); dx = x - (AXIS - W // 2); n = min(h, H - y); T[y:y + n, dx:dx + w] = q[:n, :, 0]; A[y:y + n, dx:dx + w] = q[:n, :, 3]
    return T, A


if __name__ == '__main__':
    tomb = json.loads((UI / 'tomb.json').read_text()); all = {**{i: layer(i) for i in HELMS}, 'armet': knight()}; X = 0; rows = []
    for id, (t, a) in all.items():
        ys, xs = np.nonzero(a > .02); o = np.s_[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; t, a = t[o], a[o]; h, w = t.shape; rows.append((X, t, a)); tomb['dress'][id] = [X, 0, w, h, int(xs.min()) + AXIS - W // 2, int(ys.min()), 2]; X += w + 2
    sheet = Image.new('RGBA', (X, H))
    for x, t, a in rows: sheet.paste(Image.fromarray(np.uint8(np.dstack([t, t, t, a]) * 255 + .5)), (x, 0))
    sheet.save(UI / 'helms.webp', quality=84, alpha_quality=80, method=6); (UI / 'tomb.json').write_text(json.dumps(tomb, separators=(',', ':'))); print('helms.webp', sheet.size, (UI / 'helms.webp').stat().st_size, 'bytes')
