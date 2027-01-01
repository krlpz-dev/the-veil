#!/usr/bin/env python3
"""Who lies under the lid: the page of the wounds.

    python3 tools/ui_flesh.py FOLDER_WITH_THE_ORIGINALS [her|him]

Each body was painted over the statue that stands on the lid, so that shoulders, waist, fists and feet are at the same dots on both pages. femme_nue.png: over the noble assassin (statue_assassine.png, made narrower by slim() of tools/ui_women.py). homme_nu.png: over the traveller (effigy_b.png). revenant_nu.png: over homme_nu.png.
The heads of the other women come from their own statues, those of the other men from faces.webp (tools/ui_faces.py).

    public/assets/ui/flesh_her.webp, flesh_him.webp   the bodies, each as wide and as high as the lid, one under the other, then the heads, four to a row: BODIES and HEADS in src/ui/slab.js have the same order

The dithering is done by the game. The originals are not in the repository."""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from ui_tomb import LID, OUT, SMALL, WIDE, grey, sharpen, shrink, widen

HEADS = {'her': ['nonne', 'guerisseuse'], 'him': ['chasseur', 'soldat', 'erudit', 'noble', 'forgeron', 'fossoyeur', 'maitre']}
BODIES = {'her': ['femme_nue'], 'him': ['homme_nu', 'revenant_nu']}
X, Y, W, H = 216, 0, 130, 156                                            # the same piece of the lid as in tools/ui_faces.py
KNEE, ROOM, LINES, FORMS, SHADE = .5, .42, 1.0, .7, .25
LIKE = .87                                                               # the lid is lighter than what is under it
# Its outline, in a picture 1752 wide, half as large again and from (450, 560): round her chest, what one sees of it under her arm, round her hips.
HERS = [[(385, 185), (450, 158), (550, 143), (660, 145), (750, 150), (840, 165), (895, 205), (895, 300), (880, 370), (860, 485), (760, 485), (725, 450), (690, 435), (690, 265), (640, 243), (575, 262), (500, 345), (395, 385), (375, 260)], [(430, 545), (425, 500), (500, 465), (600, 450), (575, 480), (580, 505)],
         [(365, 690), (430, 745), (540, 790), (630, 815), (680, 800), (745, 790), (765, 800), (850, 760), (910, 690), (940, 760), (965, 900), (980, 1010), (975, 1110), (900, 1040), (830, 970), (760, 1045), (725, 1050), (740, 1145), (700, 1150), (650, 1215), (575, 1165), (585, 1100), (510, 1030), (440, 1065), (295, 1170), (280, 1060), (290, 950), (310, 850), (335, 740)]]
HIPS = [(365, 190), (345, 200), (325, 280), (315, 350), (290, 470), (275, 620), (290, 755), (440, 655), (465, 640), (555, 725), (560, 775), (600, 780), (610, 825), (660, 832), (700, 800), (705, 770), (745, 750), (825, 650), (980, 765), (990, 760), (980, 570), (960, 430), (940, 280), (920, 195), (765, 300), (740, 285), (690, 287), (660, 305), (500, 280), (420, 240)]
LINEN = {'femme_nue': HERS, 'homme_nu': [[(x, y + 510) for x, y in HIPS]]}; LINEN['revenant_nu'] = LINEN['homme_nu']
SHADES = {'revenant_nu': .1}                                              # his skin is dark already


def lit(v, linen=None, shade=SHADE):
    """As tools/ui_tomb.py lights the man, but her skin has no lines on it: on a phone it would be one pale stain. What is bright is held back, and what little there is to see in it is made stronger. linen: where there is some, it stays darker than she is"""
    return held(np.clip((shrink(v, WIDE, LID) - .035) / .705, 0, 2) ** .8, linen, shade)


def held(t, linen=None, shade=SHADE):
    t = np.where(t > KNEE, KNEE + ROOM * (1 - np.exp(-(t - KNEE) / (ROOM * 1.9))), t); pale = np.clip((nd.gaussian_filter(t, 3) - .4) / .2, 0, 1)
    if linen is not None: t = t * (1 - shade * linen)
    return sharpen(np.clip(t + pale * (LINES * (t - nd.gaussian_filter(t, 2.2)) + FORMS * (t - nd.gaussian_filter(t, 9))), 0, 1), 1.0, .55)


def cloth(shape, lines):
    """The linen, and nothing of whoever has it on"""
    im = Image.new('L', shape[::-1]); d = ImageDraw.Draw(im)
    for l in lines: d.polygon([(450 + x / 1.5, 560 + y / 1.5) for x, y in l], fill=255)
    return nd.gaussian_filter(np.asarray(im).astype(np.float32) / 255, 2.5)


def main(src, *which):
    pic = lambda f: grey(os.path.join(src, f + '.png')); v, u = np.mgrid[0:H, 0:W]; x = u + X - 281; far = np.hypot(x / 58, (v - 82) / 74); skin = (np.abs(x) < 17) & (v > 66) & (v < 100); o = np.s_[Y:Y + H, X:X + W]
    for sex in which or HEADS:
        bodies, heads = BODIES[sex], HEADS[sex]; top = LID * len(bodies); sheet = np.zeros((top + H * -(-len(heads) // 4), WIDE, 4), np.float32); sheet[:top, :, 3] = 1
        for i, f in enumerate(bodies): p = pic(f); k = p.shape[1] / 975; K = k / SMALL; sheet[LID * i:LID * i + LID, :, :3] = lit(widen(p, K, k), shrink(widen(cloth(p.shape, LINEN[f]), K, k), WIDE, LID), SHADES.get(f, SHADE))[..., None]
        soft = np.clip((1 - far) / .12, 0, 1) * np.where(v < 116, 1, np.clip(((27 if sex == 'her' else 30) - np.abs(x)) / 6, 0, 1) * np.clip((133 - v) / 12, 0, 1)); pale = sheet[:LID, :, 0][o]
        if sex == 'him': faces = np.asarray(Image.open(os.path.join(OUT, 'faces.webp')).convert('RGBA')).astype(np.float32) / 255; who = json.load(open(os.path.join(OUT, 'faces.json')))['who']
        for i, id in enumerate(heads):
            if sex == 'her': t = lit(widen(pic('statue_' + id), K, k))[o]; a = soft
            else: q = faces[:, who.index(id) * W:who.index(id) * W + W]; t = held(q[..., 0] * LIKE); a = np.minimum(soft if id != 'maitre' else np.where(v < 116, np.clip((1 - far) / .12, 0, 1), np.clip((30 - .012 * np.maximum(v - 122, 0) ** 2 - np.abs(x)) / 6, 0, 1) * np.clip((153 - v) / 7, 0, 1)), q[..., 3])      # the beard of one of them goes down to his chest
            t = np.clip(t * pale[skin].mean() / t[skin].mean(), 0, 1); y = top + i // 4 * H; sheet[y:y + H, i % 4 * W:i % 4 * W + W] = np.dstack([t, t, t, a])      # their skin is as pale as the rest of them
        f = os.path.join(OUT, f'flesh_{sex}.webp'); Image.fromarray(np.uint8(np.clip(sheet, 0, 1) * 255 + .5)).save(f, 'WEBP', quality=74, alpha_quality=70, method=6); print(f, os.path.getsize(f), 'bytes')


if __name__ == '__main__': main(*sys.argv[1:])
