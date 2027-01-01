#!/usr/bin/env python3
"""The women under the lid: the page of the wounds, when it is one of them.

    python3 tools/ui_flesh.py FOLDER_WITH_THE_ORIGINALS

femme_nue.png was painted over the statue of the noble assassin as she stands on the lid (statue_assassine.png, made narrower by slim() of tools/ui_women.py): shoulders, waist, fists and feet are at the same dots on both pages. The heads of the others come from their own statues.

    public/assets/ui/flesh_her.webp   the slab with her on it, as wide and as high as the lid, and under it one head after the other, in the order of HEADS in src/ui/slab.js

The dithering is done by the game. The originals are not in the repository."""
import os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from ui_tomb import LID, OUT, SMALL, WIDE, grey, sharpen, shrink, widen

HEADS = ['nonne', 'guerisseuse']
X, Y, W, H = 216, 0, 130, 156                                            # the same piece of the lid as in tools/ui_faces.py
KNEE, ROOM, LINES, FORMS, SHADE = .5, .42, 1.0, .7, .25
# Its outline, in a picture 1752 wide, half as large again and from (450, 560): round her chest, what one sees of it under her arm, round her hips.
LINEN = [[(385, 185), (450, 158), (550, 143), (660, 145), (750, 150), (840, 165), (895, 205), (895, 300), (880, 370), (860, 485), (760, 485), (725, 450), (690, 435), (690, 265), (640, 243), (575, 262), (500, 345), (395, 385), (375, 260)], [(430, 545), (425, 500), (500, 465), (600, 450), (575, 480), (580, 505)],
         [(365, 690), (430, 745), (540, 790), (630, 815), (680, 800), (745, 790), (765, 800), (850, 760), (910, 690), (940, 760), (965, 900), (980, 1010), (975, 1110), (900, 1040), (830, 970), (760, 1045), (725, 1050), (740, 1145), (700, 1150), (650, 1215), (575, 1165), (585, 1100), (510, 1030), (440, 1065), (295, 1170), (280, 1060), (290, 950), (310, 850), (335, 740)]]


def lit(v, linen=None):
    """As tools/ui_tomb.py lights the man, but her skin has no lines on it: on a phone it would be one pale stain. What is bright is held back, and what little there is to see in it is made stronger. linen: where there is some, it stays darker than she is"""
    v = shrink(v, WIDE, LID); t = np.clip((v - .035) / .705, 0, 2) ** .8; t = np.where(t > KNEE, KNEE + ROOM * (1 - np.exp(-(t - KNEE) / (ROOM * 1.9))), t); pale = np.clip((nd.gaussian_filter(t, 3) - .4) / .2, 0, 1)
    if linen is not None: t = t * (1 - SHADE * linen)
    return sharpen(np.clip(t + pale * (LINES * (t - nd.gaussian_filter(t, 2.2)) + FORMS * (t - nd.gaussian_filter(t, 9))), 0, 1), 1.0, .55)


def cloth(shape):
    """The linen on her, and nothing of her"""
    im = Image.new('L', shape[::-1]); d = ImageDraw.Draw(im)
    for l in LINEN: d.polygon([(450 + x / 1.5, 560 + y / 1.5) for x, y in l], fill=255)
    return nd.gaussian_filter(np.asarray(im).astype(np.float32) / 255, 2.5)


def main(src):
    pic = lambda f: grey(os.path.join(src, f + '.png')); body = pic('femme_nue'); k = body.shape[1] / 975; K = k / SMALL; her = lit(widen(body, K, k), shrink(widen(cloth(body.shape), K, k), WIDE, LID)); sheet = np.zeros((LID + H, WIDE, 4), np.float32); sheet[:LID, :, :3] = her[..., None]; sheet[:LID, :, 3] = 1
    v, u = np.mgrid[0:H, 0:W]; x = u + X - 281; far = np.hypot(x / 58, (v - 82) / 74); soft = np.clip((1 - far) / .12, 0, 1) * np.where(v < 116, 1, np.clip((27 - np.abs(x)) / 6, 0, 1) * np.clip((133 - v) / 12, 0, 1)); skin = (np.abs(x) < 17) & (v > 66) & (v < 100); o = np.s_[Y:Y + H, X:X + W]
    for i, id in enumerate(HEADS):
        t = lit(widen(pic('statue_' + id), K, k))[o]; t = np.clip(t * her[o][skin].mean() / t[skin].mean(), 0, 1); at = np.s_[LID:LID + H, i * W:i * W + W]; sheet[at] = np.dstack([t, t, t, soft])      # her skin is as pale as the rest of her
    f = os.path.join(OUT, 'flesh_her.webp'); Image.fromarray(np.uint8(np.clip(sheet, 0, 1) * 255 + .5)).save(f, 'WEBP', quality=74, alpha_quality=70, method=6); print('flesh_her.webp', os.path.getsize(f), 'bytes')


if __name__ == '__main__': main(sys.argv[1])
