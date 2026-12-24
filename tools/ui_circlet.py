"""The gold circle of the empty throne, until it has a painting of its own: the engraving of the plain silver band, taller, turned round and with more light on it.

    python3 -I tools/ui_circlet.py [public/assets/ui] [--ring]

It makes plate_cercle_or.webp (tone on top, red under it) and its cell in things.webp, after all the others. Run again, it replaces its own.
"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image

ID, OF, CELL, TALL = 'cercle_or', 'diademe', 112, 1.45
if '--ring' in sys.argv: sys.argv.remove('--ring'); ID, OF, TALL = 'noces', 'alliance', 1                      # the ring of the gravedigger, from the engraving of the other one
out = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parent.parent / 'public/assets/ui'
def bolder(t, x0, y0, x1, y1, tall, light):
    """the band alone, inside its box: stretched round its middle"""
    a = np.asarray(t.crop((x0, y0, x1, y1)).transpose(Image.Transpose.FLIP_LEFT_RIGHT).resize((x1 - x0, round((y1 - y0) * tall)), Image.Resampling.LANCZOS), np.float32) / 255
    return Image.fromarray(np.uint8(np.clip(a ** .8 * light, 0, 1) * 255))
def box(t, least=24): ys, xs = np.nonzero(np.asarray(t) > least); return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
def onto(size, piece, cy): c = Image.new('L', size); c.paste(piece, ((size[0] - piece.width) // 2, round(cy - piece.height / 2))); return c

p = Image.open(out / f'plate_{OF}.webp').convert('L'); W, H = p.size; tone = p.crop((0, 0, W, H // 2)); b = tuple(map(int, box(tone))); plate = Image.new('L', (W, H)); plate.paste(onto((W, H // 2), bolder(tone, *b, TALL, 1.12), (b[1] + b[3]) / 2), (0, 0))
plate.save(out / f'plate_{ID}.webp', quality=80)
meta = json.loads((out / 'things.json').read_text()); old = np.asarray(Image.open(out / 'things.webp').convert('L')); cols = meta['cols']; half = old.shape[0] // 2; T, M = old[:half], old[half:]
if ID not in meta['things']: meta['things'].append(ID)
cell = lambda i: np.s_[i // cols * CELL:(i // cols + 1) * CELL, i % cols * CELL:(i % cols + 1) * CELL]; i = meta['things'].index(ID); more = (i // cols + 1) * CELL - T.shape[0]
if more > 0: T, M = (np.vstack([v, np.zeros((more, v.shape[1]), np.uint8)]) for v in (T, M))
T, M = T.copy(), M.copy(); was = cell(meta['things'].index(OF)); t, m = Image.fromarray(T[was]), Image.fromarray(M[was]); b = tuple(map(int, box(m, 60))); mid = (b[1] + b[3]) / 2; tall = min(1.45, 100 / (b[3] - b[1]))
T[cell(i)] = np.asarray(onto((CELL, CELL), bolder(t, *b, tall, 1.12), mid)); M[cell(i)] = np.asarray(onto((CELL, CELL), bolder(m, *b, tall, 1), mid))
Image.fromarray(np.vstack([T, M])).save(out / 'things.webp', quality=78); (out / 'things.json').write_text(json.dumps(meta, separators=(',', ':'))); print(len(meta['things']), 'things')
if '--look' in sys.argv: Image.fromarray(np.hstack([T[cell(i)], M[cell(i)], T[was], M[was]])).resize((1344, 336)).save('/tmp/cell.png')
