#!/usr/bin/env python3
"""The three weapons of the last camp and of the park, and what one carries there for somebody: their cells and their pages. Once only, after ui_hundred.py and ui_found.py.

    python3 tools/ui_lands.py <folder of arms.png, things.png and flask.png>
"""
import json, os, shutil, sys, tempfile
import numpy as np
from PIL import Image
from scipy import ndimage as nd

import ui_hundred
from ui_worn import OUT, WEAR, things

ARMS = {'arms': {'scie': 560, 'capitaine': 880, 'chasse': 690}}
SMALL = ['voile_dame', 'hanap', 'ordre', 'trousse']                    # things.png, three to a row; the last two are not used
WEAR += SMALL + ['outre']
LIKE = {'capitaine_cuirasse': 'demi', 'cle_pavillon': 'cle'}            # they look like something that is already painted


def straight(src, d):
    """on black, and the saw, which was painted askew, hangs like the others"""
    p = Image.open(f'{src}/arms.png').convert('L'); W, H = p.size; s = Image.new('L', p.size); s.paste(p.crop((W * 270 // 865, 0, W, H)), (W * 270 // 865, 0))
    s.paste(p.crop((0, 0, W * 220 // 865, H)).rotate(-11.5, Image.BICUBIC, expand=False, fillcolor=0), (0, 0)); a = np.asarray(s, np.float32); Image.fromarray(np.uint8(np.clip((a - 20) * 255 / 235, 0, 255))).save(f'{d}/arms.png')
    Image.fromarray(np.uint8(np.clip((np.asarray(Image.open(f'{src}/things.png').convert('L'), np.float32) - 14) * 255 / 241, 0, 255))).save(f'{d}/things.png')
    c = Image.open(f'{src}/flask.png').convert('RGB'); a = np.asarray(c, np.float32); warm = a[..., 0] - a[..., 2]; g = a.mean(2); m = nd.binary_opening((warm > 14) | (g > 96), iterations=3); lab, n = nd.label(nd.binary_closing(m, iterations=14)); m = nd.binary_fill_holes(lab == np.bincount(lab[lab > 0]).argmax()); g = g * nd.gaussian_filter(m.astype(np.float32), 2) * 1.25
    p = Image.fromarray(np.uint8(np.clip(g, 0, 255))); p.thumbnail((1080, 1080)); s = Image.new('L', (1200, 1200)); s.paste(p, (60, 60)); s.save(f'{d}/flask.png')


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as d:
        straight(sys.argv[1], d)
        ui_hundred.ARMS = ARMS; ui_hundred.arms(d); things(d, [('things', 3, 2, [SMALL[0], SMALL[1], SMALL[2], SMALL[3], None, None]), ('flask', 1, 1, ['outre'])])
    J, tomb = (json.load(open(f'{OUT}/{n}.json')) for n in ('things', 'tomb')); n = J['cell']; cols = J['cols']; T = Image.open(f'{OUT}/things.webp').convert('RGB'); half = T.height // 2; ids = J['things'] + [i for i in LIKE if i not in J['things']]; R = -(-len(ids) // cols); N = Image.new('RGB', (cols * n, 2 * R * n)); N.paste(T.crop((0, 0, T.width, half)), (0, 0)); N.paste(T.crop((0, half, T.width, half * 2)), (0, R * n))
    cell = lambda i, y: (i % cols * n, i // cols * n + y)
    for id, k in LIKE.items():
        i, j = ids.index(id), ids.index(k)
        for y in (0, R * n): x0, y0 = cell(j, y); N.paste(N.crop((x0, y0, x0 + n, y0 + n)), cell(i, y))
        for f in ('large/{}.webp', 'plate_{}.webp'):
            if os.path.exists(f'{OUT}/' + f.format(k)): shutil.copy(f'{OUT}/' + f.format(k), f'{OUT}/' + f.format(id))
        if k in tomb['dress']: tomb['dress'][id] = tomb['dress'][k]
    N.save(f'{OUT}/things.webp', quality=78, method=6); J['things'] = ids
    for f, o in (('things', J), ('tomb', tomb)): json.dump(o, open(f'{OUT}/{f}.json', 'w'), separators=(',', ':'))
