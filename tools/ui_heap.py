#!/usr/bin/env python3
"""The sword that the dead hold up over their heap (src/game/heap.js): the one of the painting that announces them. Its hilt is in a fist there, so that its grip and its pommel are those of the knight's sword, painted for the tomb.
Its small engraving after all the others (arms.webp, things.json), its page (plate_levee.webp), and where the fist is (tomb.json).

    python3 tools/ui_heap.py <sources-jeu>        after ui_worn.py, which does not know it
"""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

from ui_worn import OUT, SMALL, blur, grey, levels, light, plate, sharpen, shrink, silhouette, trim

BOX = (396, 110, 704, 1424)                                          # the blade and the guard in acier_1.png, point up; what is under it is in his fist
HILT, KNOT = (2225, 60, 2600, 1475), (0, 352)                         # the knight's sword in arms_1.png, point down; from its pommel to its guard, in pixels of that box
EDGE = [(546, 121), (552, 145), (558, 180), (562, 212), (566, 255), (567.5, 300), (574, 800), (580.5, 1384), (523.5, 1384), (523, 800), (523.5, 300), (525, 255), (528, 215), (531, 180), (538, 145)]      # the blade, drawn by hand: here and there it is as grey as the sky
TALL, HIGH = .215, 880                                                # how much of its length is hilt; how tall it is beside the others (ui_worn.py)


def sword(src):
    s = grey(os.path.join(src, 'vues/acier_1.png'))[BOX[1]:BOX[3], BOX[0]:BOX[2]][::-1]
    sky = np.median(np.hstack([s[:, :24], s[:, -24:]]), axis=1, keepdims=True); off = np.abs(blur(s, 1.2) - nd.gaussian_filter1d(sky, 30, axis=0)); m = nd.binary_closing(off > .055, iterations=4); m = nd.binary_fill_holes(m); lab, n = nd.label(m); m = lab == 1 + np.argmax(nd.sum(m, lab, range(1, n + 1)))
    m = nd.binary_opening(m, iterations=2); low = BOX[3] - 1380; m[low:] = False; e = Image.new('L', ((BOX[2] - BOX[0]) * 4, (BOX[3] - BOX[1]) * 4)); ImageDraw.Draw(e).polygon([((x - BOX[0]) * 4, (y - BOX[1]) * 4) for x, y in EDGE], fill=255); e = np.asarray(e.resize((m.shape[1], m.shape[0]), Image.LANCZOS), np.float32)[::-1] / 255
    t = s.copy(); t[low:] = np.clip((t[low:] - .16) * 1.25, .05, 1); return t, np.maximum(m.astype(np.float32), e)


def whole(src):
    b, mb = sword(src); ys, xs = np.nonzero(mb > .5); wide = [np.ptp(np.nonzero(r > .5)[0]) if (r > .5).any() else 0 for r in mb]; top = int(np.argmax(np.array(wide) > max(wide) * .6)); b, mb = b[top:ys.max() + 6], mb[top:ys.max() + 6]                       # from the guard to the point
    k = grey(os.path.join(src, 'tomb-2/arms_1.png'))[HILT[1]:HILT[3], HILT[0]:HILT[2]]; mk = silhouette(blur(k, 1.2), False, .05); ky = np.nonzero(mk.max(1) > .5)[0].min(); k, mk = k[ky:KNOT[1]], mk[ky:KNOT[1]]
    r = b.shape[0] * TALL / (1 - TALL) / k.shape[0]; size = (round(k.shape[1] * r), round(k.shape[0] * r)); fit = lambda a: np.asarray(Image.fromarray(np.uint8(np.clip(a, 0, 1) * 255 + .5)).resize(size, Image.LANCZOS), np.float32) / 255; k, mk = fit(k), fit(mk)
    W = max(size[0], b.shape[1]) + 40; T, M = np.zeros((size[1] + b.shape[0], W), np.float32), np.zeros((size[1] + b.shape[0], W), np.float32); mid = lambda m: np.average(np.arange(m.shape[1]), weights=m.sum(0) + 1e-6)
    lap = round(10 * r)
    for t, m, y, c in ((k, mk, lap, mid(mk[-40:])), (b, mb, size[1], mid(mb[len(mb) // 2:]))): x = round(W / 2 - c); o = np.s_[y:y + t.shape[0], max(x, 0):max(x, 0) + t.shape[1]]; w = m[:, :T[o].shape[1]]; T[o] = T[o] * (1 - w) + t[:, :w.shape[1]] * w; M[o] = np.maximum(M[o], w)
    return trim(T, M)


if __name__ == '__main__':
    t, a = whole(sys.argv[1]); hi, g = light('levee', t, a); t = t * nd.gaussian_filter(a, 1)
    J, tomb = (json.load(open(f'{OUT}/{f}.json')) for f in ('things', 'tomb')); tall, old = J['tall'], grey(f'{OUT}/arms.webp'); J['arms'].pop('levee', None); X = max(q['x'] + q['w'] for q in J['arms'].values())
    h = round(HIGH * SMALL); w = max(3, round(t.shape[1] * h / t.shape[0])); S = np.zeros((tall * 2, w + 4), np.float32); S[2:h + 2, 2:w + 2] = sharpen(levels(shrink(t, w, h), .035, hi, g), 1.0, .6); S[tall + 2:tall + h + 2, 2:w + 2] = shrink(a, w, h)
    Image.fromarray(np.uint8(np.hstack([old[:, :X], S]) * 255 + .5)).convert('RGB').save(f'{OUT}/arms.webp', quality=84, method=6); J['arms']['levee'] = dict(x=X, w=w + 4, h=h + 4); tomb['grips']['levee'] = [round(2 + w / 2, 1), round(238 - h * .205)]
    t, a = np.pad(t, 8), np.pad(a, 8); plate('levee', *trim(np.clip(nd.rotate(t, 38, order=1), 0, 1), np.clip(nd.rotate(a, 38, order=1), 0, 1)), hi, g)
    for f, o in (('things', J), ('tomb', tomb)): json.dump(o, open(f'{OUT}/{f}.json', 'w'), separators=(',', ':'))
    print('levee', J['arms']['levee'], tomb['grips']['levee'])
