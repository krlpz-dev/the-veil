#!/usr/bin/env python3
"""Adds painted things to the picture of one land without touching the others there: some of those were put there by tools of their own (env_bell, env_gate), and a picture made anew would lose them.
   python3 -I tools/env_land_more.py RAW_DIR public/assets/env land name [name ...]
The names are in LANDS of env_lands.py. A name that is there already is replaced where it was if it has the same size. When the picture is full it grows by a band at the bottom."""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image

import env_sprites as E
from env_lands import LANDS, folds
from env_lib import half_normal, save_webp
from env_more import BAND, room

if __name__ == '__main__':
    raw, env, land, *names = sys.argv[1:]
    at = lambda n: os.path.join(env, n)
    items = {n: LANDS[land]['items'][n] for n in names}
    E.SHEETS, E.ITEMS = LANDS[land]['sheets'], items
    sprites = E.cut(raw, names)
    if len(sprites) < len(names):
        sys.exit(f'{land}: not found in the sheets: {", ".join(n for n in names if n not in sprites)}')
    S, N, new, _ = E.lay(sprites, items, 1024, range(512, 4097, 64), {n: dict(h=it['h'], solid=it['solid'], cast=it['cast'], sway=it.get('sway', 0)) for n, it in items.items()})
    N = half_normal(N)
    image = lambda n, how: np.asarray(Image.open(at(n)).convert(how), np.float32) / 255
    sheet, normal = image(land + '.webp', 'RGBA').copy(), image(land + '_n.webp', 'RGB').copy()
    data = json.load(open(at('env.json')))
    here = data['lands'][land]
    used = np.zeros(sheet.shape[:2], bool)
    for n, p in here['props'].items():
        if n not in names:
            used[max(0, p['y'] - 4):p['y'] + p['h'] + 4, max(0, p['x'] - 4):p['x'] + p['w'] + 4] = True
    for n in sorted(names, key=lambda n: -new[n]['h']):
        p, was = dict(new[n]), here['props'].get(n)
        w, h = p['w'], p['h']
        if was and (was['w'], was['h']) == (w, h):
            x, y = was['x'], was['y']
        else:
            while not (spot := room(used, w + 8, h + 8)):
                grow = lambda a, n: np.concatenate([a, np.zeros((n, *a.shape[1:]), a.dtype)])
                sheet, used, normal = grow(sheet, BAND), grow(used, BAND), np.concatenate([normal, np.tile(np.float32([.5, .5, 0]), (BAND // 2, normal.shape[1], 1))])
            x, y = ((v + 5) // 2 * 2 for v in spot)
        used[y - 4:y + h + 4, x - 4:x + w + 4] = True
        px, py, a, b = p['x'], p['y'], (h + 1) // 2, (w + 1) // 2
        sheet[y:y + h, x:x + w] = S[py:py + h, px:px + w]
        normal[y // 2:y // 2 + a, x // 2:x // 2 + b] = N[py // 2:py // 2 + a, px // 2:px // 2 + b]
        p.update(x=int(x), y=int(y))
        if 'base' in items[n]:
            p['folds'] = folds(items[n], w, h)
        here['props'][n] = p
        print(n, x, y, w, h)
    here['h'] = sheet.shape[0]
    save_webp(at(land + '.webp'), sheet, 86, alpha_quality=80)
    save_webp(at(land + '_n.webp'), normal, 84)
    text = json.dumps(data, separators=(',', ':')).replace('},"', '},\n"')
    with open(at('env.json.part'), 'w') as f:
        f.write(text)
    os.replace(at('env.json.part'), at('env.json'))
    print(sheet.shape[:2], [os.path.getsize(at(land + f)) // 1024 for f in ('.webp', '_n.webp')], 'KB')
