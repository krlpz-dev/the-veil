#!/usr/bin/env python3
"""Cuts the painted sheets of the cards (src/data/cards.js) into the pictures the interface prints.

    python3 tools/ui_cards.py FOLDER_WITH_THE_SHEETS [card ...]

Each sheet holds four engravings on black. The empty rows and columns between them say where to cut; each drawing is then centred
on a card of 288 x 360, tone on top and red ink under it, as in ui_art.py. The sheets are not in the repository.
"""
import os, sys
import numpy as np
from PIL import Image, ImageFilter
from ui_art import PLATE, edge, grey, levels, sharpen, tones

OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'assets', 'ui', 'cards')
SHEETS = {
    's1': ('cry', 'verdict', 'nail', 'second'), 's2': ('bleed', 'stone', 'suture', 'smoke'), 's3': ('cinder', 'blackstep', 'harvest', 'trade'),
    's4': ('ghost', 'riposte', 'throat', 'candle'), 's5': ('nurse', 'grudge', 'headsman', 'ashes'), 's6': ('patience', 'tongue', 'aftermath', 'embers'),
}


def valley(v, a, b):
    """The darkest line between a and b (fractions), nearest to the middle when several are as dark."""
    n = len(v); i = np.arange(int(n * a), int(n * b)); w = v[i] + .002 * np.abs(i / n - .5)
    return int(i[np.argmin(w)])


def cut(im, k):
    lum = np.asarray(im.convert('L').filter(ImageFilter.GaussianBlur(4))).astype(np.float32) / 255; lit = np.clip(lum - .1, 0, 1)
    y = valley(lit.mean(1), .42, .58); half = lit[:y] if k < 2 else lit[y:]; x = valley(half.mean(0), .40, .60); y0, x0 = (0 if k < 2 else y), (x if k & 1 else 0)
    part = half[:, x:] if k & 1 else half[:, :x]; on = part > .06; on[:14] = on[-14:] = False; on[:, :14] = on[:, -14:] = False
    r, c = np.where(on.sum(1) > 6)[0], np.where(on.sum(0) > 6)[0]; t, b, l, q = r[0], r[-1], c[0], c[-1]; w, h = PLATE
    cw = max((q - l) * 1.09, (b - t) * 1.09 * w / h); ch = cw * h / w; cx, cy = x0 + (l + q) / 2, y0 + (t + b) / 2
    # what belongs to the neighbours stays out
    page = Image.new('RGB', im.size); page.paste(im.crop((x0, y0, x0 + part.shape[1], y0 + part.shape[0])), (x0, y0))
    return page.crop(tuple(round(v) for v in (cx - cw / 2, cy - ch / 2, cx + cw / 2, cy + ch / 2)))


def card(im, k, id):
    w, h = PLATE; lum, red = tones(cut(im, k).resize((w * 2, h * 2), Image.LANCZOS)); small = lambda v: np.asarray(grey(v).resize((w, h), Image.LANCZOS)).astype(np.float32) / 255
    v = small(lum); e = edge(w, h, 3, 10); t = sharpen(levels(v, .085, max(.5, float(np.percentile(v, 98.5))), .80), 1.0, .5) * e
    r = np.asarray(grey(small(red)).filter(ImageFilter.GaussianBlur(.7))).astype(np.float32) / 255 * e; p = os.path.join(OUT, id + '.webp')
    grey(np.vstack([t, np.where(r < .06, 0, r)])).convert('RGB').save(p, 'WEBP', quality=80, method=6); print(f'{id:12s} {os.path.getsize(p):6d} bytes')


if __name__ == '__main__':
    src, want = sys.argv[1], sys.argv[2:]
    for s, ids in SHEETS.items():
        path = os.path.join(src, s + '.png')
        if not os.path.exists(path): print(s, 'waits'); continue
        im = Image.open(path).convert('RGB')
        for k, id in enumerate(ids):
            if not want or id in want: card(im, k, id)
