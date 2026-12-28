#!/usr/bin/env python3
"""What the nun, the healer and the noble assassin wear: on the lid, in the niches and on the pages.

    python3 tools/ui_women.py FOLDER_WITH_THE_ORIGINALS EFFIGY_B

Each garment was painted on the slab itself, like those of tools/ui_hundred.py, and six.png has the same six alone on black. They go after what is already in dress_b.webp and things.webp: to be run once, on the pictures of the repository, after every other ui_*.py. Their faces: tools/ui_faces.py.
Nothing here is a render. The originals are not in the repository."""
import json, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd

from ui_dress import BOOTS, RAGS, SHIRT, falls, inside
from ui_tomb import put
from ui_worn import DYED, HOLLOW, OUT, SMALL, WEAR, changed, grey, levels, sharpen, shrink, things

SIX = ['habit', 'jupes', 'ombre', 'ombre_jambes', 'guimpe', 'crepe']
DRESSES, HEM = {'habit': 'statue_nonne', 'jupes': 'statue_guerisseuse'}, lambda x: 751 - 30 * ((x - 488) / 142) ** 2                                               # the lower edge of the mail, on a picture 975 wide, like what follows
FACE = [(444, 153), (470, 143), (500, 139), (532, 141), (537, 175), (536, 207), (527, 232), (508, 250), (489, 257), (468, 248), (450, 230), (440, 207), (441, 175)]                      # what the linen leaves of her
BIB = [(383, 302), (390, 320), (409, 338), (437, 352), (465, 358), (493, 360), (526, 353), (559, 338), (583, 320), (592, 305), (564, 280), (545, 263), (545, 200), (430, 200), (428, 263), (409, 282)]


def slim(p, m, k, s=.87, room=16, shade=0):
    """The same painting, its figure narrower: every row is drawn towards the axis of the slab, and the shade beside it is stretched over what she leaves. shade: how much darker it gets there, like under any body. m: how wide the man of the stone is, whom she has to hide"""
    H, W = p.shape; mid = 488 * k; yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); d = xx - mid; how = np.clip((yy / k - 236) / 34, 0, 1) * np.clip((1160 - yy / k) / 60, 0, 1); a = 1 - (1 - s) * how
    ends = [(lambda v: nd.gaussian_filter1d(nd.maximum_filter1d((v * np.arange(1, v.shape[1] + 1)).max(1), 9), 16))(q) for q in (m[:, :int(mid)][:, ::-1], m[:, int(mid):])]
    R = np.where(d < 0, ends[0][:, None], ends[1][:, None]) + 4 * k; far = room * k; n = np.abs(d); near = R * a; src = np.where(n <= near, n / a, np.where(n < R + far, R + (n - near) * far / np.maximum(R + far - near, 1), n))
    dark = np.clip((n - near + 7 * k) / (7 * k), 0, 1) * np.clip((R + far - n) / (far * 1.6), 0, 1) * how; return nd.map_coordinates(p, [yy, mid + np.sign(d) * src], order=1, mode='nearest') * (1 - shade * dark)


def cuts(src, stone):
    b = grey(stone); S = b.shape; k = S[1] / 975; yy, xx = np.mgrid[0:S[0], 0:S[1]] / k; soft = lambda m, s=1.3: np.clip(nd.gaussian_filter(m.astype(np.float32), s), 0, 1); poly = lambda q: inside(S, q, k, 0) > .5; shirt, rags = poly(SHIRT), poly(RAGS); out = {}
    big = lambda m: (lambda lab, n: lab == 1 + np.argmax(nd.sum(m, lab, range(1, n + 1))))(*nd.label(m)); pic = lambda f: grey(os.path.join(src, f + '.png')); him = nd.binary_dilation(shirt | rags & (yy < 1150), iterations=6)
    thin = lambda f: (lambda p: slim(p, him | big(nd.binary_closing(changed(p, b, k) & (yy > 640) & (yy < 1150), iterations=8)), k, shade=.6))(pic(f))
    past = nd.binary_dilation(him, iterations=round(3 * k))          # the stone beyond him is that of the lid
    for id, f in DRESSES.items():
        p = thin(f); m = changed(p, b, k) & (yy > 250) & (yy < 1150); m = nd.binary_fill_holes(big(nd.binary_closing(m | shirt | rags & (yy < 1120), iterations=8))) & (past | (yy > 640)); w = soft(nd.binary_erosion(m, iterations=2)); out[id] = (p, w, falls(w, k) * np.clip((yy - 554) / 12, 0, 1) * .6)
    p = thin('statue_assassine'); m = nd.binary_closing((changed(p, b, k) | shirt | rags | poly(BOOTS)) & (yy > 236) & (yy < 1243), iterations=6)
    top = nd.binary_fill_holes(big(m & past & (yy < HEM(xx)))); w = soft(nd.binary_erosion(top, iterations=2)); out['ombre'] = (p, w, falls(w, k) * np.clip((yy - 554) / 12, 0, 1))
    leg = m & (yy > 690) & (nd.distance_transform_edt(~(rags | poly(BOOTS))) / k < 12); out['ombre_jambes'] = (p, soft(leg), 0 * p)
    man = nd.binary_dilation(shirt | rags, iterations=5)
    p = pic('guimpe'); m = changed(p, b, k) & (yy > 60) & (yy < 1000); head = (yy < 262) & (np.abs(xx - 497) < 125)
    m = nd.binary_closing(m, iterations=6); veil = m & ~man; w = soft((big(m & head | poly(BIB) | veil & (yy < 470) | m & shirt & (yy < 470) & (nd.gaussian_filter(p, 2) < .2) & (np.abs(xx - 497) > 80))) & ~poly(FACE)); out['guimpe'] = (p, w, falls(w, k, 3, 9, 5, .7) * soft(shirt) * (1 - w)); hole = soft(man, 2); out['guimpe_fall'] = (p * (1 - hole), soft(m & (yy > 330) & ~man | man & (yy > 420) & (yy < 760)), 0 * p)
    # the sheer veil: beside her as it was painted, stone and all; over her, only as much shade as it has
    p = pic('crepe'); m = nd.binary_closing(changed(p, b, k), iterations=10) & (yy > 60) & (yy < 1235); head = nd.binary_fill_holes(big(m & (yy < 262))); neck = head & (np.abs(xx - 497) < 125); side = nd.binary_opening(m & ~man & ~neck, iterations=3); gauze = m & shirt & ~neck
    w = np.clip(soft(neck, 2) + soft(side & (yy < 560)) + .5 * soft(gauze, 4), 0, 1); t = np.where(gauze & ~neck, np.clip(nd.gaussian_filter(p, .8) - nd.gaussian_filter(p, 9), 0, 1) * 1.2 + .06, p); out['crepe'] = (t, w, 0 * p); out['crepe_fall'] = (p * (1 - soft(man, 2)), soft(side & (yy > 300)), 0 * p)
    # what hangs beside him comes closer to her
    wide = np.abs(xx - 488) < 236
    for id in ('guimpe', 'guimpe_fall', 'crepe', 'crepe_fall'): out[id] = tuple(slim(v, wide, k, .9, 60) for v in out[id])
    return b, out


def faces(src, stone):
    """visages/<id>.png for tools/ui_faces.py: the middle of the lid with each head on it, in the tones of tomb.webp"""
    x0, y0 = put(0, 0); w = round(975 * SMALL); os.makedirs(os.path.join(src, 'visages'), exist_ok=True)
    for id in ('nonne', 'guerisseuse', 'assassine'):
        p = grey(os.path.join(src, f'statue_{id}.png')); t = sharpen(levels(shrink(p, w, round(p.shape[0] * w / p.shape[1])), .035, .62, .80), 1.0, .55); lid = Image.fromarray(np.uint8(np.asarray(Image.open(f'{OUT}/tomb.webp').convert('L')))); lid.paste(Image.fromarray(np.uint8(np.clip(t, 0, 1) * 255 + .5)), (round(x0), round(y0))); lid.crop((131, 0, 431, 300)).resize((1200, 1200), Image.LANCZOS).save(os.path.join(src, 'visages', id + '.png'))


def worn(src, stone):
    b, out = cuts(src, stone); S = b.shape; w, h = round(975 * SMALL), round(S[0] * 975 * SMALL / S[1]); x0, y0 = put(0, 0); f = f'{OUT}/dress_b.webp'; sheet = Image.open(f).convert('RGBA'); wide = sheet.width; tomb = json.load(open(f'{OUT}/tomb.json')); assert not set(out) & set(tomb['dress']), 'already there: start again from the pictures of git'; cut = []
    for id, (t, cover, shade) in out.items():
        q = shrink(cover, w, h); s = shrink(np.clip(shade * (1 - cover), 0, 1), w, h); a = np.clip(q + s, 0, 1); ys, xs = np.nonzero(a > .02); o = np.s_[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; cut.append((id, (sharpen(levels(shrink(t, w, h), .035, .62, .80), 1.0, .55) * q / np.maximum(a, .01))[o], a[o], round(xs.min() + x0, 1), round(ys.min() + y0, 1)))
    X, Y, tall, rows = 0, sheet.height + 2, 0, []
    for id, t, a, x, y in sorted(cut, key=lambda c: -c[2].shape[0]):
        H, W = a.shape
        if X + W > wide: X, Y, tall = 0, Y + tall + 2, 0
        rows.append((X, Y, t, a)); tomb['dress'][id] = [X, Y, W, H, x, y, 1]; X += W + 2; tall = max(tall, H)
    new = Image.new('RGBA', (wide, Y + tall)); new.paste(sheet, (0, 0))
    for x, y, t, a in rows: new.paste(Image.fromarray(np.uint8(np.clip(np.dstack([t, t, t, a]), 0, 1) * 255 + .5)), (x, y))
    new.save(f, quality=70, alpha_quality=70, method=6); json.dump(tomb, open(f'{OUT}/tomb.json', 'w'), separators=(',', ':')); print('dress_b.webp', new.size, os.path.getsize(f), 'bytes')


if __name__ == '__main__': WEAR.extend(SIX); DYED.update({'habit', 'ombre', 'ombre_jambes', 'crepe'}); HOLLOW.add('ombre_jambes'); worn(*sys.argv[1:3]); faces(*sys.argv[1:3]); things(sys.argv[1], [('six', 3, 2, ['habit', 'jupes', 'ombre', 'ombre_jambes', 'guimpe', 'crepe'])])
