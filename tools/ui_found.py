#!/usr/bin/env python3
"""What somebody beside the way leaves behind him, and what the dead had in their pockets, each painted alone on black: its cell in things.webp and its page.

    python3 tools/ui_found.py <sources-jeu> [names…]        after ui_worn.py, ui_dame.py, ui_heap.py and ui_oath.py, which do not know them
"""
import os, sys, tempfile
from PIL import Image

from ui_worn import HOLLOW, WEAR, things

FOUND = ['lunettes']                                                  # objets/<name>.png
POCKET = ['dent_or', 'morceau_corde', 'mortier_sec', 'brique_mot', 'sel', 'plume_blanche', 'fleur_sechee', 'osselet', 'ficelle', 'semelles', 'coquillage', 'sac_dents',
          'bouton_corne', 'liste', 'lettre_ouverte', 'portrait', 'bocal', 'jeton_peage', 'fer_cheval', 'carte', 'carnet_bal', 'eventail', 'invitation', 'eclat_pierre']      # the same: their page is in large/
WEAR += POCKET; HOLLOW.add('ficelle')


def found(src, names):                                                 # all of them at once: the sheet is written only one time
    with tempfile.TemporaryDirectory() as d:
        for n in names: p = Image.open(os.path.join(src, 'objets', n + '.png')).convert('L'); p.thumbnail((1080, 1080), Image.LANCZOS); s = Image.new('L', (1200, 1200)); s.paste(p, ((1200 - p.width) // 2, (1200 - p.height) // 2)); s.save(f'{d}/{n}.png')
        things(d, [(n, 1, 1, [n]) for n in names])


if __name__ == '__main__': found(sys.argv[1], [n for n in FOUND + POCKET if len(sys.argv) < 3 or n in sys.argv[2:]])
