#!/usr/bin/env python3
"""What he has on his head, on the tomb: cuts it out of the paintings made on his own head and lays it on a third sheet.

    python3 tools/ui_helms.py FOLDER_WITH_THE_ORIGINALS

Each one was painted on the head of effigy_b.png, seen from the front, in the same light: 240 dots of the lid square, from (161, 0), in a picture 2048 wide. The stone and the face around it are not taken: any face can wear it.
To be run last (it writes public/assets/ui/helms.webp and its lines in tomb.json). The originals are not in the repository."""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from ui_things import OUT, grey, levels, sharpen, shrink

X0, SPAN, PX, AT = 161, 240, 2048, (524, 80)                            # the outlines are measured from AT
# id: its outline, its straps (a line and how wide), and down to where the bare stone is taken round it, over hair that would stick out
HELMS = {
    'chapel': ([(25, 545), (40, 512), (85, 480), (130, 440), (178, 402), (166, 385), (185, 355), (195, 300), (215, 240), (260, 167), (320, 117), (380, 87), (440, 64), (497, 38), (553, 64), (610, 87), (680, 122), (740, 177), (780, 242), (800, 300), (808, 350), (828, 385), (820, 402), (880, 445), (935, 490), (962, 525), (966, 550), (950, 580), (905, 605), (850, 620), (803, 628), (803, 540), (775, 474), (750, 466), (650, 447), (497, 436), (350, 447), (250, 464), (210, 474), (187, 540), (190, 628), (130, 612), (80, 590), (45, 570)],
               [[(212, 470), (235, 580), (265, 740), (290, 830), (340, 920), (400, 970), (497, 992), (595, 970), (650, 920), (700, 830), (725, 740), (755, 600), (780, 470)]], 26, 400),
    'salade': ([(130, 760), (165, 715), (180, 690), (185, 600), (180, 500), (165, 440), (168, 395), (192, 370), (200, 310), (235, 230), (300, 160), (380, 115), (455, 100), (495, 77), (535, 100), (610, 115), (700, 165), (760, 235), (798, 310), (805, 370), (825, 395), (828, 440), (815, 500), (812, 600), (815, 690), (840, 715), (862, 755), (850, 785), (800, 805), (715, 822), (722, 706), (700, 694), (600, 670), (497, 652), (400, 666), (290, 694), (262, 706), (285, 822), (200, 808), (150, 790)], [], 0, 640),
}

STONE = lambda v: sharpen(levels(v, .035, .62, .62), 1.0, .55)            # as ui_tomb.py lights the lid


def helms(src):
    cut = []
    for id, (edge, straps, wide, low) in HELMS.items():
        t = grey(os.path.join(src, id + '.png')); assert t.shape == (PX, PX), id
        im = Image.new('L', (PX, PX)); d = ImageDraw.Draw(im); at = lambda l: [(x + AT[0], y + AT[1]) for x, y in l]; d.polygon(at(edge), fill=255)
        for l in straps: d.line(at(l), fill=255, width=wide, joint='curve')
        m = nd.gaussian_filter(np.asarray(im).astype(np.float32) / 255, 3); under = nd.shift(nd.gaussian_filter(np.asarray(im).astype(np.float32) / 255, 14), (26, 6), order=1) * .5 * (1 - m)      # the shade it throws on whoever wears it
        q, s = shrink(m, SPAN, SPAN), shrink(under, SPAN, SPAN); a = np.clip(q + s, 0, 1); T = sharpen(levels(shrink(t, SPAN, SPAN), .04, .74, .82), 1.1, .9) * q / np.maximum(a, .01)
        near = nd.distance_transform_edt(shrink(np.asarray(im).astype(np.float32) / 255, SPAN, SPAN) < .5); y = np.mgrid[0:SPAN, 0:SPAN][0]; r = np.clip((16 - near) / 5, 0, 1) * np.clip(((low + AT[1]) * SPAN / PX - y) / 5, 0, 1); T, a = (T * a + STONE(shrink(t, SPAN, SPAN)) * r * (1 - a)) / np.maximum(a + r * (1 - a), .01), a + r * (1 - a)
        ys, xs = np.nonzero(a > .02); o = np.s_[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; cut.append((id, T[o], a[o], X0 + int(xs.min()), int(ys.min())))
    W, X, Y, tall, lay = 512, 0, 0, 0, []
    for id, t, a, x, y in cut:
        h, w = a.shape
        if X + w > W: X, Y, tall = 0, Y + tall + 2, 0
        lay.append((id, X, Y, w, h, x, y, t, a)); X += w + 2; tall = max(tall, h)
    big = Image.new('RGBA', (W, Y + tall)); tomb = json.load(open(f'{OUT}/tomb.json')); tomb['dress'] = {i: q for i, q in tomb['dress'].items() if len(q) < 7 or q[6] != 2}
    for id, X, Y, w, h, x, y, t, a in lay: big.paste(Image.fromarray(np.uint8(np.dstack([t, t, t, a]) * 255 + .5)), (X, Y)); tomb['dress'][id] = [X, Y, w, h, x, y, 2]
    big.save(f'{OUT}/helms.webp', quality=78, alpha_quality=80, method=6); json.dump(tomb, open(f'{OUT}/tomb.json', 'w'), separators=(',', ':')); print('helms.webp', big.size, os.path.getsize(f'{OUT}/helms.webp'), 'bytes')


if __name__ == '__main__': helms(sys.argv[1])
