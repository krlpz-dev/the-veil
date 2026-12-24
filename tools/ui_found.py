#!/usr/bin/env python3
"""What somebody beside the way leaves behind him, each painted alone on black: its cell in things.webp and its page.

    python3 tools/ui_found.py <sources-jeu> [names…]        after ui_worn.py, ui_dame.py, ui_heap.py and ui_oath.py, which do not know them
"""
import os, sys, tempfile
from PIL import Image

from ui_worn import things

FOUND = ['lunettes']                                                  # objets/<name>.png


def one(src, name):
    p = Image.open(os.path.join(src, 'objets', name + '.png')).convert('L'); p.thumbnail((1080, 1080), Image.LANCZOS); s = Image.new('L', (1200, 1200)); s.paste(p, ((1200 - p.width) // 2, (1200 - p.height) // 2))
    with tempfile.TemporaryDirectory() as d: s.save(f'{d}/found.png'); things(d, [('found', 1, 1, [name])])


if __name__ == '__main__': [one(sys.argv[1], n) for n in FOUND if len(sys.argv) < 3 or n in sys.argv[2:]]
