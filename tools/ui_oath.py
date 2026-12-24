#!/usr/bin/env python3
"""Three things that somebody gives him, painted together on one sheet: the gold circle of the empty throne (src/game/crown.js), the ring of the gravedigger (src/game/digger.js) and the sword of the duel (src/game/duel.js).
The circle and the ring: their cell in things.webp and their page. The sword, painted over the knight's, since both came out of the same mould: its small engraving after all the others (arms.webp, things.json), its page, and where the fist is (tomb.json).

    python3 tools/ui_oath.py <sources-jeu>        after ui_worn.py, ui_dame.py and ui_heap.py, which do not know them
"""
import json, os, sys, tempfile
import numpy as np
from PIL import Image
from scipy import ndimage as nd

from ui_worn import OUT, SMALL, blur, grey, levels, light, plate, sharpen, shrink, silhouette, things, trim

SHEET = 'trois-objets/three.png'                                      # 2048 x 2048
CIRCLE, RING, SWORD = (160, 280, 1260, 800), (440, 1280, 980, 1860), (1490, 50, 1980, 1980)
HIGH = 860                                                            # as tall as the knight's sword beside the others (ui_worn.py)


def rings(src):
    """each alone in the middle of its half of a sheet, as ui_worn.py wants them"""
    s = Image.open(os.path.join(src, SHEET)).convert('L'); two = Image.new('L', (2400, 1200))
    for i, b in enumerate((CIRCLE, RING)): two.paste(s.crop(b), (i * 1200 + (1200 - b[2] + b[0]) // 2, (1200 - b[3] + b[1]) // 2))
    with tempfile.TemporaryDirectory() as d: two.save(f'{d}/rings.png'); things(d, [('rings', 2, 1, ['cercle_or', 'noces'])])


def sword(src):
    t = grey(os.path.join(src, SHEET))[SWORD[1]:SWORD[3], SWORD[0]:SWORD[2]]; t, a = trim(t, silhouette(blur(t, 1.2), False, .05)); hi, g = light('serment', t, a); t = t * nd.gaussian_filter(a, 1)
    J, tomb = (json.load(open(f'{OUT}/{f}.json')) for f in ('things', 'tomb')); tall, old = J['tall'], grey(f'{OUT}/arms.webp'); J['arms'].pop('serment', None); X = max(q['x'] + q['w'] for q in J['arms'].values())
    h = round(HIGH * SMALL); w = max(3, round(t.shape[1] * h / t.shape[0])); S = np.zeros((tall * 2, w + 4), np.float32); S[2:h + 2, 2:w + 2] = sharpen(levels(shrink(t, w, h), .035, hi, g), 1.0, .6); S[tall + 2:tall + h + 2, 2:w + 2] = shrink(a, w, h)
    Image.fromarray(np.uint8(np.hstack([old[:, :X], S]) * 255 + .5)).convert('RGB').save(f'{OUT}/arms.webp', quality=84, method=6); J['arms']['serment'] = dict(x=X, w=w + 4, h=h + 4); tomb['grips']['serment'] = [round(2 + w / 2, 1), tomb['grips']['longue'][1]]
    t, a = np.pad(t, 8), np.pad(a, 8); plate('serment', *trim(np.clip(nd.rotate(t, 38, order=1), 0, 1), np.clip(nd.rotate(a, 38, order=1), 0, 1)), hi, g)
    for f, o in (('things', J), ('tomb', tomb)): json.dump(o, open(f'{OUT}/{f}.json', 'w'), separators=(',', ':'))
    print('serment', J['arms']['serment'], tomb['grips']['serment'])


if __name__ == '__main__': rings(sys.argv[1]); sword(sys.argv[1])
