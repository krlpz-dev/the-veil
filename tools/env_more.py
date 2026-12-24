#!/usr/bin/env python3
"""Adds sprites to the sheet of the game without touching the others: some of those were painted there by tools of their own (env_hung, env_fresco), and a sheet made anew would lose them.
   python3 -I tools/env_sprites.py RAW_DIR MADE_DIR && python3 -I tools/env_more.py MADE_DIR public/assets/env name [name ...]
A name that is there already is replaced where it was if it has the same size. When the sheet is full it grows by a band at the bottom."""
import json
import os
import re
import sys

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from env_lib import save_webp

BAND = 128


def room(used, w, h, step=4):
    """The highest free place for w x h."""
    H, W = used.shape
    t = np.zeros((H + 1, W + 1), np.int64)
    t[1:, 1:] = used.cumsum(0).cumsum(1)
    y, x = np.mgrid[0:H - h:step, 0:W - w:step]
    i = np.flatnonzero((t[y + h, x + w] - t[y, x + w] - t[y + h, x] + t[y, x] == 0).ravel())
    return (int(x.ravel()[i[0]]), int(y.ravel()[i[0]])) if len(i) else None


if __name__ == '__main__':
    made, env, *names = sys.argv[1:]
    at = lambda n: os.path.join(env, n)
    new = json.load(open(os.path.join(made, 'props.part.json')))['props']
    image = lambda p, how: np.asarray(Image.open(p).convert(how), np.float32) / 255
    sheet, normal = image(at('props.webp'), 'RGBA').copy(), image(at('props_n.webp'), 'RGB').copy()
    S, N = image(os.path.join(made, 'props.webp'), 'RGBA'), image(os.path.join(made, 'props_n.webp'), 'RGB')
    k = sheet.shape[0] // normal.shape[0]
    text = open(at('env.json')).read()
    for n in names:
        text = re.sub(r'"%s":\{[^{}]*?\},\n' % re.escape(n), '', text, count=1)
    old = json.load(open(at('env.json')))['props']
    used = np.zeros(sheet.shape[:2], bool)
    for n, p in json.loads(text)['props'].items():
        used[max(0, p['y'] - 4):p['y'] + p['h'] + 4, max(0, p['x'] - 4):p['x'] + p['w'] + 4] = True
    lines = []
    for n in sorted(names, key=lambda n: -new[n]['h']):
        p = dict(new[n])
        w, h, was = p['w'], p['h'], old.get(n)
        if was and (was['w'], was['h']) == (w, h):
            x, y = was['x'], was['y']
        else:
            while not (at_ := room(used, w + 8, h + 8, k * 2)):
                grow = lambda a, n: np.concatenate([a, np.zeros((n, *a.shape[1:]), a.dtype)])
                sheet, used, normal = grow(sheet, BAND), grow(used, BAND), np.concatenate([normal, np.tile(np.float32([.5, .5, 1]), (BAND // k, normal.shape[1], 1))])
            x, y = at_
            x, y = (x + 4 + k - 1) // k * k, (y + 4 + k - 1) // k * k
        used[y - 4:y + h + 4, x - 4:x + w + 4] = True
        sheet[max(0, y - 3):y + h + 3, max(0, x - 3):x + w + 3, 3] = 0
        sheet[y:y + h, x:x + w] = S[p['y']:p['y'] + h, p['x']:p['x'] + w]
        a, b = -(-h // k), -(-w // k)
        normal[y // k:y // k + a, x // k:x // k + b] = N[p['y'] // k:p['y'] // k + a, p['x'] // k:p['x'] // k + b]
        lines.append(f'"{n}":' + json.dumps({**p, 'x': x, 'y': y}, separators=(',', ':')))
        print(n, x, y, w, h)
    save_webp(at('props.webp'), sheet, 88, alpha_quality=90)
    save_webp(at('props_n.webp'), normal, 86)
    i = text.index('"props":{') + len('"props":{')
    text = text[:i] + ',\n'.join(lines) + ',\n' + text[i:]
    json.loads(text)
    open(at('env.json'), 'w').write(text)
    print([os.path.getsize(at(f)) // 1024 for f in ('props.webp', 'props_n.webp')], 'KB')
