#!/usr/bin/env python3
"""The weapons of the walled town and of the forges: the axe of the scaffold, the hammer of the apprentice, the sword nobody finished, and the ten that were broken and forged again.

    python3 tools/ui_later.py FOLDER_WITH_THE_ORIGINALS

The two garments were painted on the slab: the armour of the man who was welded into his, and the robe of a scholar.
The weapons were painted over the models of tools/weapons_hundred.py and are cut like the others (tools/ui_hundred.py). To be run once, on the pictures of the repository, after tools/ui_hundred.py.
Nothing here is a render. The originals are not in the repository."""
import json, os, shutil, sys
import numpy as np
from PIL import Image, ImageDraw
from ui_found import found
from ui_hundred import arms
from ui_dress import falls
from ui_tomb import put
from ui_worn import OUT, SMALL, WEAR, blur, grey, levels, sharpen, shrink

ARMS = {'armsA': {'mere': 880, 'juge': 700, 'langue': 780, 'relevee': 700, 'inachevee': 680, 'supplice': 800},
        'armsB': {'alene': 880, 'heure': 780, 'sans_repos': 660, 'verglas': 680, 'masse_apprenti': 840, 'silence': 440, 'fendu': 400}}

# what covers him, painted on the slab itself (see tools/ui_hundred.py) and outlined by hand on a picture 600 wide
COVERS = {'soudee': [(272, 157), (262, 168), (235, 163), (195, 183), (179, 225), (182, 242), (169, 275), (163, 305), (169, 335), (200, 346), (225, 343), (235, 348), (222, 375), (208, 447), (270, 458), (276, 402), (287, 385), (303, 380), (318, 386), (327, 402), (334, 457), (390, 444), (375, 375), (365, 345), (395, 350), (425, 341), (436, 315), (430, 280), (416, 245), (418, 225), (400, 183), (362, 163), (338, 168), (326, 157), (318, 172), (300, 178), (282, 172)],
          'robe': [(268, 153), (261, 165), (255, 176), (205, 194), (190, 215), (174, 255), (161, 290), (162, 335), (185, 362), (216, 368), (204, 440), (177, 560), (164, 627), (200, 645), (250, 656), (300, 665), (350, 661), (434, 629), (426, 590), (396, 480), (373, 378), (400, 381), (433, 350), (438, 300), (426, 250), (413, 210), (396, 190), (342, 170), (332, 153), (322, 172), (304, 184), (284, 172)]}


def covers(src):
    x0, y0 = put(0, 0); f = f'{OUT}/dress_b.webp'; sheet = Image.open(f).convert('RGBA'); tomb = json.load(open(f'{OUT}/tomb.json')); w = round(975 * SMALL); assert not set(COVERS) & set(tomb['dress']), 'already there: start again from the pictures of git'
    for id, line in COVERS.items():
        p = grey(os.path.join(src, id + '.png')); H, W = p.shape; k = W / 600; m = Image.new('L', (W, H)); ImageDraw.Draw(m).polygon([(x * k, y * k) for x, y in line], fill=255); m = blur(np.asarray(m).astype(np.float32) / 255, 1.6)
        ys, xs = np.nonzero(m > .02); o = np.s_[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        h = round(H * w / W); q = shrink(m, w, h); s = shrink(np.clip(falls(m, W / 975) * (1 - m), 0, 1), w, h); a = np.clip(q + s, 0, 1); ys, xs = np.nonzero(a > .02); o = np.s_[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        t = (sharpen(levels(shrink(p, w, h), .035, .5, .8), 1.0, .55) * q / np.maximum(a, .01))[o]; a = a[o]; old = sheet; Y = old.height + 2; sheet = Image.new('RGBA', (old.width, Y + a.shape[0])); sheet.paste(old, (0, 0)); sheet.paste(Image.fromarray(np.uint8(np.clip(np.dstack([t, t, t, a]), 0, 1) * 255 + .5)), (0, Y))
        tomb['dress'][id] = [0, Y, a.shape[1], a.shape[0], round(xs.min() + x0, 1), round(ys.min() + y0, 1), 1]
    sheet.save(f, quality=70, alpha_quality=70, method=6); json.dump(tomb, open(f'{OUT}/tomb.json', 'w'), separators=(',', ':')); print('dress_b.webp', sheet.size, os.path.getsize(f))


# The four that come out of the same unfinished sword wear its picture.
def same():
    J, tomb = (json.load(open(f'{OUT}/{f}.json')) for f in ('things', 'tomb'))
    for id in ('besogne', 'patience', 'dette', 'depart'): J['arms'][id] = J['arms']['inachevee']; tomb['grips'][id] = tomb['grips']['inachevee']; shutil.copy(f'{OUT}/plate_inachevee.webp', f'{OUT}/plate_{id}.webp')
    os.remove(f'{OUT}/plate_inachevee.webp')
    for f, o in (('things', J), ('tomb', tomb)): json.dump(o, open(f'{OUT}/{f}.json', 'w'), separators=(',', ':'))


# objets/<name>.png: the two garments alone, and what is only carried from one place to another
CARRIED = ['cle_pendu', 'cle_maison', 'cle_marcheur', 'lettre_convoi', 'pommeau_brise', 'garde_brisee', 'lame_haute', 'lame_basse', 'registre', 'cle_cellule', 'etiquette']

if __name__ == '__main__': WEAR.extend(CARRIED + list(COVERS)); arms(sys.argv[1], ARMS, .25); same(); covers(sys.argv[1]); found(sys.argv[1], list(COVERS) + CARRIED)
