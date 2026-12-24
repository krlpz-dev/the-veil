#!/usr/bin/env python3
"""The dagger the White Lady holds out (src/game/lake.js): the painting of the knight's sword, made short. Its small engraving after all the others (arms.webp, things.json), its page (plate_dame.webp), and where the fist is (tomb.json).

    python3 tools/ui_dame.py <sources-jeu/tomb-2>        after ui_worn.py, which does not know it
"""
import json, os, shutil, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd

from ui_worn import OUT, SMALL, blur, grey, levels, light, plate, sharpen, shrink, silhouette, trim

BOX, HILT, GUARD = (2225, 60, 2600, 1475), (150, 335), (335, 500)     # where the sword is in arms_1.png; from its pommel to its guard, and what the guard takes, in pixels of BOX
GRIP, BLADE, NARROW, HIGH = .52, .40, .74, 400                         # how much of the grip and of the blade is left, how broad the guard, and how tall it is beside the others (ui_worn.py)


def dagger(src):
    s = grey(os.path.join(src, 'arms_1.png'))[BOX[1]:BOX[3], BOX[0]:BOX[2]]; w = s.shape[1]
    fits = lambda a, k: np.asarray(Image.fromarray(np.uint8(a * 255 + .5)).resize((w, max(1, round(a.shape[0] * k))), Image.LANCZOS), np.float32) / 255
    t = np.vstack([s[:HILT[0]], fits(s[HILT[0]:HILT[1]], GRIP), s[GUARD[0]:GUARD[1]], fits(s[GUARD[1]:], BLADE)])
    return np.asarray(Image.fromarray(np.uint8(t * 255 + .5)).resize((round(w * NARROW), t.shape[0]), Image.LANCZOS), np.float32) / 255


def cut(src):
    t = dagger(src); m = silhouette(blur(t, 1.2), False, .05); return trim(t, m)


if __name__ == '__main__':
    t, a = cut(sys.argv[1]); hi, g = light('dame', t, a); hi *= .86; t = t * nd.gaussian_filter(a, 1)                       # paler than all the others
    J, tomb = (json.load(open(f'{OUT}/{f}.json')) for f in ('things', 'tomb')); tall, old = J['tall'], grey(f'{OUT}/arms.webp'); J['arms'].pop('dame', None); X = max(q['x'] + q['w'] for q in J['arms'].values())
    h = round(HIGH * SMALL); w = max(3, round(t.shape[1] * h / t.shape[0])); S = np.zeros((tall * 2, w + 4), np.float32); S[2:h + 2, 2:w + 2] = sharpen(levels(shrink(t, w, h), .035, hi, g), 1.0, .6); S[tall + 2:tall + h + 2, 2:w + 2] = shrink(a, w, h)
    Image.fromarray(np.uint8(np.hstack([old[:, :X], S]) * 255 + .5)).convert('RGB').save(f'{OUT}/arms.webp', quality=84, method=6); J['arms']['dame'] = dict(x=X, w=w + 4, h=h + 4); tomb['grips']['dame'] = [round(2 + w / 2, 1), round(2 + h * .20)]
    t, a = np.pad(t, 8), np.pad(a, 8); plate('dame', *trim(np.clip(nd.rotate(t, 38, order=1), 0, 1), np.clip(nd.rotate(a, 38, order=1), 0, 1)), hi, g)
    J['arms']['serment'], tomb['grips']['serment'] = J['arms']['longue'], tomb['grips']['longue']; shutil.copy(f'{OUT}/plate_longue.webp', f'{OUT}/plate_serment.webp')      # the sword of the duel (src/game/duel.js), from the same smith: it waits for a painting of its own
    for f, o in (('things', J), ('tomb', tomb)): json.dump(o, open(f'{OUT}/{f}.json', 'w'), separators=(',', ':'))
    print('dame', J['arms']['dame'], tomb['grips']['dame'])
