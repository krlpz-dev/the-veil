#!/usr/bin/env python3
"""The one in white, in plain tones, for the press of the game (src/ui/white.js).

    python3 -I tools/ui_lady.py FOLDER_WITH_THE_ORIGINALS

She walks towards us, her hand, and her standing there, looking. The first and the last are cut out: she hides what is behind her. Of the hand, black is nothing.
    public/assets/ui/lady.webp   one above the other, WIDE dots wide.   The originals are not in the repository.
Prints, for each of them, its rectangle in the sheet and where her weight is (parts of its width): both belong in src/ui/white.js.
"""
import os, sys
import numpy as np
from PIL import Image, ImageOps
from scipy import ndimage as nd

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'assets', 'ui')
WIDE = 384
SETS = [('walk_m.png', 700, (.055, .9), False), ('hand_a.png', 480, (.055, .9), False), ('stand_m.png', 260, (.12, .80), True)]    # name, height in dots, what is black and what is white, turned round


def cut(path, tall, tone, turned):
    im = Image.open(path)
    im = ImageOps.mirror(im) if turned else im
    v = np.asarray(im.convert('RGB').convert('L')).astype(np.float32) / 255
    a = np.asarray(im.getchannel('A')).astype(np.float32) / 255 if im.mode == 'RGBA' else None
    seen = nd.gaussian_filter(v, 3) > .12 if a is None else a > .4
    lab, n = nd.label(seen)
    big = np.argmax(nd.sum(seen, lab, range(1, n + 1))) + 1
    ys, xs = np.where(nd.binary_dilation(lab == big, iterations=6 if a is None else 1))
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    v = np.clip((v[y0:y1, x0:x1] - tone[0]) / (tone[1] - tone[0]), 0, 1)
    k = min((tall - 8) / v.shape[0], (WIDE - 8) / v.shape[1])
    size = (round(v.shape[1] * k), round(v.shape[0] * k))
    fit = lambda p: Image.fromarray((np.clip(p, 0, 1) * 255).astype(np.uint8)).resize(size, Image.LANCZOS)
    o = Image.new('LA', (WIDE, tall), (0, 0 if a is not None else 255))
    at = ((WIDE - size[0]) // 2, tall - 4 - size[1] if a is not None else 4)
    axis = .5
    if a is not None:
        a = a[y0:y1, x0:x1]
        v = v * (a > .5)                                                    # the paper she was painted on is not hers
        o.paste(Image.merge('LA', (fit(v), fit(np.clip((a - .35) / .3, 0, 1)))), at)
        head = np.where(a[: a.shape[0] // 7] > .5)[1]
        feet = np.where(a[int(a.shape[0] * .55): int(a.shape[0] * .8)] > .5)[1]
        axis = (at[0] + (head.mean() * .4 + feet.mean() * .6) * k) / WIDE
    else:
        o.paste(fit(v), at)
    return o, axis, size


def main():
    src = sys.argv[1]
    o = Image.new('LA', (WIDE, sum(s[1] for s in SETS)))
    y = 0
    for name, tall, tone, turned in SETS:
        p, axis, size = cut(os.path.join(src, name), tall, tone, turned)
        o.paste(p, (0, y))
        print(f'{name:12} [0, {y}, {WIDE}, {tall}]  weight {axis:.3f}  {size}')
        y += tall
    o.convert('RGBA').save(os.path.join(OUT, 'lady.webp'), quality=74, method=6, alpha_quality=100)
    print(o.size, os.path.getsize(os.path.join(OUT, 'lady.webp')))


if __name__ == '__main__':
    main()
