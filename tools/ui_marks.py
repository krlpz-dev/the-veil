#!/usr/bin/env python3
"""The small engraved pictures of the deeds and of the grimoire: each is a piece of an engraving the game already has.

    python3 tools/ui_marks.py [sheet.png]        sheet.png: all of them side by side with their names, to look at

    public/assets/ui/marks.webp   CELL x CELL each, ACROSS to a line, in the order of PICTURES (src/ui/marks.js has the same names)

A line is: name, file under public/assets/ui, and for a part of it only: the middle of the part and its width, in widths of the picture. Without a part, what is drawn there is found and fills the cell.
"""
import os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

UI = os.path.join(os.path.dirname(__file__), '..', 'public', 'assets', 'ui')
CELL, ACROSS = 112, 10
PICTURES = '''
profile cards/hood
skull large/bone_pyre
moon cards/ghost
three cards/harvest
cross cards/riposte
anvil signs:weight
foot cards/s_ankle
shield signs:shield
candle cards/candle
eye cards/oeil
drop cards/bleed
hammer plate_masse
point cards/verdict
bone large/bone_flame
axe cards/headsman
wound cards/s_ribs
bandage large/bandage
sword plate_courte
dagger plate_dague
spear plate_pertuisane
fist cards/grudge
fork plate_pic
black book/person_anneau_oeil .5 .62 .8
broken plate_echarde
rack book/foe_garde .52 .3 .72
helm plate_casque
crown book/foe_courtisan .5 .24 .42
needle plate_aiguille
paw book/foe_loup .36 .55 .62
hulk book/foe_abomination .5 .4 .86
hand cards/ashes
jaw cards/tongue
knight book/foe_chevalier .46 .4 .7
mirror book/foe_precedent .5 .42 .7
veil book/foe_noble .5 .34 .62
stairs signs:level
arrow signs:arm
fan signs:swirl
card signs:skills
grave scene_gisants .42 .9 .84
road book/person_cocher .5 .6 1
castle scene_chateau .52 .44 .92
door book/person_porte_qui_frappe .5 .6 .95
pit scene_puits .48 .8 .95
boot large/boots
glass cards/patience
sun plate_cloche
bird signs:bird
shoe cards/blackstep
tree book/place_foret_chene .55 .5 .95
house scene_rue .5 .6 1
column scene_arche .5 .56 1
tower scene_voutes .5 .66 .9
fire large/campfire
log large/log
chest cards/sac
spade large/cle
purse large/purse
face book/person_aveugle .5 .36 .62
dog scene_dog_up .58 .38 .62
dame book/person_dame .5 .4 .8
water book/person_dame_eau .5 .6 .9
ring plate_chevaliere
coat large/cloak
dice scene_bones .5 .6 .9
coin signs:coins
scales book/person_marchand .5 .62 .8
page plate_page
spark large/noon
flame scene_flame .5 .86 .62
crack cards/remous
bag large/doll
flask large/flask
two cards/trade
help cards/nurse
book book/cover .5 .686 1.4
cliff book/place_falaises_vigie .56 .6 .62
tomb book/place_crypte_gisants .45 .57 .56
cave book/place_cavernes_pioches .46 .6 .56
boat scene_maree .375 .60 .43
teeth large/sac_dents
'''
SIGNS = ['equipment', 'flesh', 'bag', 'arm', 'skills', 'level', 'hand', 'wind', 'shield', 'hood', 'swirl', 'weight', 'coins', 'bird']


def tones(src):
    if src.startswith('signs:'):
        a = np.asarray(Image.open(os.path.join(UI, 'signs.webp')).convert('L')).astype(np.float32); x = SIGNS.index(src[6:]) * 160
        return a[:160, x:x + 160] * (a[160:, x:x + 160] > 100)
    a = np.asarray(Image.open(os.path.join(UI, src + '.webp')).convert('L')).astype(np.float32)
    return a if src.startswith(('book/', 'scene_')) else a[:a.shape[0] // 2]          # under the picture of a thing there is its shape


def cell(src, part):
    a = tones(src); h, w = a.shape
    if part: x, y, s = (v * w for v in part)
    else:
        on = nd.binary_opening(a > 34, iterations=2); ys, xs = np.where(on if on.any() else a > 34)
        x0, x1 = np.percentile(xs, (.3, 99.7)); y0, y1 = np.percentile(ys, (.3, 99.7)); x, y, s = (x0 + x1) / 2, (y0 + y1) / 2, max(x1 - x0, y1 - y0) * 1.14
    im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).transform((CELL * 4, CELL * 4), Image.AFFINE, (s / CELL / 4, 0, x - s / 2, 0, s / CELL / 4, y - s / 2), Image.BICUBIC, fillcolor=0).resize((CELL, CELL), Image.LANCZOS)
    v = np.asarray(im).astype(np.float32); hi = max(90, np.percentile(v, 98.5)); v = np.clip(v / hi, 0, 1) ** .86 * 246
    v += (v - nd.gaussian_filter(v, 1.6)) * .7                              # they are seen small: what is fine in them is made sharper
    return np.clip(v, 0, 255).astype(np.uint8)


def main():
    rows = [l.split() for l in PICTURES.strip().splitlines()]; out = Image.new('L', (ACROSS * CELL, -(-len(rows) // ACROSS) * CELL))
    for i, (_, src, *part) in enumerate(rows): out.paste(Image.fromarray(cell(src, [float(p) for p in part])), (i % ACROSS * CELL, i // ACROSS * CELL))
    out.save(os.path.join(UI, 'marks.webp'), quality=82, method=6)
    if len(sys.argv) > 1:
        big = out.convert('RGB'); d = ImageDraw.Draw(big)
        for i, r in enumerate(rows): d.text((i % ACROSS * CELL + 3, i // ACROSS * CELL + 2), r[0], fill=(255, 220, 80))
        big.save(sys.argv[1])
    print(' '.join(r[0] for r in rows))


if __name__ == '__main__': main()
