#!/usr/bin/env python3
"""The one in white, in plain tones, for the press of the game (src/ui/tale.js).

    python3 -I tools/ui_lady.py FOLDER_WITH_THE_ORIGINALS

Two engravings on black: she walks towards us, and her hand. Black is nothing: the game adds her to whatever is there.
    public/assets/ui/lady.webp   one above the other, WIDE dots wide.   The originals are not in the repository.
"""
import os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'assets', 'ui')
WIDE, SETS = 384, [('walk_a.png', 700, .97), ('hand_a.png', 480, .97)]          # name, height in dots, what may count as paper


def cut(path, tall, quiet):
    v = np.asarray(Image.open(path).convert('L')).astype(np.float32) / 255
    seen = nd.gaussian_filter(v, 3) > .12
    lab, n = nd.label(seen)
    big = np.argmax(nd.sum(seen, lab, range(1, n + 1))) + 1
    ys, xs = np.where(nd.binary_dilation(lab == big, iterations=6))
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    v = v[y0:y1, x0:x1]
    k = min((tall - 8) / v.shape[0], (WIDE - 8) / v.shape[1])
    v = np.clip((v - .055) / (.9 - .055), 0, 1)
    im = Image.fromarray((v * 255).astype(np.uint8)).resize((round(v.shape[1] * k), round(v.shape[0] * k)), Image.LANCZOS)
    o = Image.new('L', (WIDE, tall))
    o.paste(im, ((WIDE - im.width) // 2, tall - 4 - im.height if tall > 600 else 4))
    print(os.path.basename(path), 'box', (x0, y0, x1, y1), 'scale', round(k, 3), im.size)
    return o


def main():
    src = sys.argv[1]
    o = Image.new('L', (WIDE, sum(s[1] for s in SETS)))
    y = 0
    for name, tall, quiet in SETS:
        o.paste(cut(os.path.join(src, name), tall, quiet), (0, y))
        y += tall
    o.save(os.path.join(OUT, 'lady.webp'), quality=74, method=6)
    print(o.size, os.path.getsize(os.path.join(OUT, 'lady.webp')))


if __name__ == '__main__':
    main()
