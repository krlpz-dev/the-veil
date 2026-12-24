#!/usr/bin/env python3
"""The hanged of the great oak (src/game/tree.js), out of the picture tools/hung_shots.mjs makes of the dead of the game: five of them at the end of a rope, two on the ground, and the rope they hang from.
They go where nothing is painted in the sheet of everywhere: nothing else of it moves. Run again after env_sprites.py, which does not know them.
   python3 tools/env_hung.py /tmp/hung.png public/assets/env"""
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cv2
import numpy as np
from PIL import Image

from env_lib import encode_normal, save_webp

PPM, SRC, W, H, MID, COS = 90, 180, 360, 400, .75, np.cos(np.radians(42))
NAMES = ['hung_a', 'hung_b', 'hung_c', 'hung_d', 'hung_top', 'laid_a', 'laid_b']
NECK = [1.484, 1.406, 1.484, 1.406, 1.497]                             # metres from the ground, as hung_shots.mjs says them
STUB, LONG, THICK = .42, 3.0, .042                                     # metres of rope on each of them, and of the rope by itself; how thick it is
HEMP = np.array([.52, .43, .31], np.float32)
TONE = dict(hung_top=(.85, .85, .92))                                  # his bones went black


def rope(h, w):
    """Two strands, one round the other."""
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    u = (x + .5) / w * 2 - 1
    lay = .8 + .2 * np.cos((y * .55 + u * 1.6) * 1.9)
    c = HEMP * (lay * (1 - .45 * u ** 2))[..., None]
    return np.dstack([c, np.ones((h, w), np.float32)]), np.dstack([.5 + u * .3, np.full((h, w), .5), np.zeros((h, w))]).astype(np.float32)


def small(p, a):
    k = PPM / SRC
    size = (round(p.shape[1] * k), round(p.shape[0] * k))
    al = cv2.resize(a, size, interpolation=cv2.INTER_AREA)
    return cv2.resize(p * a[..., None], size, interpolation=cv2.INTER_AREA) / np.maximum(al, 1e-3)[..., None], al


def pictures(src):
    im = np.asarray(Image.open(src).convert('RGBA'), np.float32) / 255
    out = {}
    for i, n in enumerate(NAMES):
        c, m = im[:H, i * W:(i + 1) * W], im[H:, i * W:(i + 1) * W]
        ys, xs = np.nonzero(c[..., 3] > .3)
        hung = i < 5
        ay, ax = H / 2 - ((NECK[i] if hung else 0) - MID) * COS * SRC, W / 2
        y0, y1, x0, x1 = ys.min() - 2, ys.max() + 3, xs.min() - 2, xs.max() + 3
        if hung:
            y0 = min(y0, int(ay - STUB * COS * SRC))
        x0, y0 = x0 // 2 * 2, max(y0, 0) // 2 * 2
        a = c[y0:y1, x0:x1, 3]
        rgb, al = small(c[y0:y1, x0:x1, :3], a)
        nn, _ = small(m[y0:y1, x0:x1, :3], a)
        rgb = np.clip(rgb, 0, 1) ** .86 * 1.12 * np.array(TONE.get(n, (1, 1, 1)), np.float32)
        v = nn * 2 - 1
        nor = np.dstack([encode_normal(np.dstack([v[..., 0], v[..., 1], v[..., 2]])), np.zeros(al.shape, np.float32)])
        px, py = (ax - x0) / 2, (ay - y0) / 2
        if hung:                                                       # it comes down behind his head and goes round his neck
            w = max(3, round(THICK * PPM))
            r, rn = rope(round(py), w)
            x = round(px - w / 2)
            on = 1 - al[:len(r), x:x + w, None]
            rgb[:len(r), x:x + w] = rgb[:len(r), x:x + w] * (1 - on) + r[..., :3] * on
            nor[:len(r), x:x + w] = nor[:len(r), x:x + w] * (1 - on) + rn * on
            al[:len(r), x:x + w] = np.maximum(al[:len(r), x:x + w], 1)
        out[n] = (np.dstack([rgb, al]), nor, px, py, hung)
    r, rn = rope(round(LONG * COS * PPM), max(3, round(THICK * PPM)))
    out['hemp'] = (r, rn, r.shape[1] / 2, r.shape[0], True)
    return out


def free(m, w, h):
    s = np.pad(np.cumsum(np.cumsum(m, 0, dtype=np.int32), 1), ((1, 0), (1, 0)))
    y, x = np.nonzero((s[h:, w:] - s[:-h, w:] - s[h:, :-w] + s[:-h, :-w])[::2, ::2] == 0)
    if not len(y):
        raise SystemExit(f'no room for {w} x {h}')
    k = np.lexsort((y, x))[0]
    return int(x[k]) * 2, int(y[k]) * 2


if __name__ == '__main__':
    src, env = sys.argv[1:3]
    at = lambda n: os.path.join(env, n)
    pics = pictures(src)
    text = open(at('env.json')).read()
    text = re.sub(r'"(hung_[a-z]+|laid_[a-z]|hemp)":\{[^}]*\},\n', '', text)
    props = json.loads(text)['props']
    sheet = np.asarray(Image.open(at('props.webp')).convert('RGBA'), np.float32) / 255
    normal = np.asarray(Image.open(at('props_n.webp')).convert('RGB'), np.float32) / 255
    k = sheet.shape[0] // normal.shape[0]
    used = np.zeros(sheet.shape[:2], bool)
    for p in props.values():
        used[max(0, p['y'] - 4):p['y'] + p['h'] + 4, max(0, p['x'] - 4):p['x'] + p['w'] + 4] = True
    lines = []
    for n, (pic, nor, ax, ay, hung) in sorted(pics.items(), key=lambda q: -q[1][0].shape[0]):
        h, w = pic.shape[:2]
        x, y = free(used, w + 4, h + 4)
        x, y = (x + 2 + k - 1) // k * k, (y + 2 + k - 1) // k * k
        used[y - 2:y + h + 3, x - 2:x + w + 3] = True
        sheet[y - 2:y + h + 2, x - 2:x + w + 2, 3] = 0
        sheet[y:y + h, x:x + w] = np.clip(pic, 0, 1)
        q = cv2.resize(nor.astype(np.float32), (-(-w // k), -(-h // k)), interpolation=cv2.INTER_AREA)
        normal[y // k:y // k + q.shape[0], x // k:x // k + q.shape[1]] = q
        lines.append(f'"{n}":' + json.dumps(dict(x=x, y=y, w=w, h=h, ax=round(float(ax), 1), ay=round(float(ay), 1), solid=0, h3=1.7 if hung else .3, cast=0, sway=.5 if n != 'hemp' and hung else 0, flat=not hung), separators=(',', ':')))
        print(n, x, y, w, h)
    save_webp(at('props.webp'), sheet, 88, alpha_quality=90)
    save_webp(at('props_n.webp'), normal, 86)
    i = text.index('"props":{') + len('"props":{')
    text = text[:i] + ',\n'.join(lines) + ',\n' + text[i:]
    json.loads(text)
    open(at('env.json'), 'w').write(text)
    print([os.path.getsize(at(f)) // 1024 for f in ('props.webp', 'props_n.webp')], 'KB')
    s = np.ones((240, 700, 3), np.float32) * .25
    x = 8
    for pic, *_ in pics.values():
        h, w = pic.shape[:2]
        s[8:8 + h, x:x + w] = s[8:8 + h, x:x + w] * (1 - pic[..., 3:]) + pic[..., :3].clip(0, 1) * pic[..., 3:]
        x += w + 10
    Image.fromarray((s * 255).astype(np.uint8)).resize((2100, 720)).save('/tmp/hung_sheet.png')
