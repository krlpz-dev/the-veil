#!/usr/bin/env python3
"""The hundred things that came after all the others: thirty weapons, thirty-three garments, thirty-seven things worn on the brow, the throat, the hands and the belt.

    python3 tools/ui_hundred.py FOLDER_WITH_THE_ORIGINALS EFFIGY_B [worn|things|arms]

The garments were painted on the slab itself, like those of tools/ui_worn.py, two on one picture where one was a cape and the other legs. They have a sheet of their own, dress_b.webp: a seventh number in tomb.json says that a cut-out is there.
The weapons were painted over the models of tools/weapons_hundred.py. Things and weapons go after those which are already in things.webp and arms.webp: to be run once, on the pictures of the repository, after every other ui_*.py.
Nothing here is a render. The originals are not in the repository."""
import json, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd

import ui_worn
from ui_dress import BOOTS, HOSE, RAGS, SHIRT, falls, inside
from ui_tomb import put
from ui_worn import LEGS, OUT, SMALL, blur, changed, grey, levels, light, plate, sharpen, shrink, silhouette, things, trim

# what each picture shows: a top, legs, a short cape, or a long one that hangs behind him
PAINTED = {'toile': ['toile'], 'peau': ['peau'], 'tablier': ['tablier'], 'bouilli': ['bouilli'], 'brigandine': ['brigandine'], 'haubert': ['haubert'], 'plastron': ['plastron'], 'velours': ['velours'], 'livree': ['livree'], 'demi': ['demi'], 'guet': ['guet'], 'noye': ['noye'], 'mille': ['mille'],
           'paille+bandes': ['paille', 'bandes'], 'laine+guetres': ['laine', 'guetres'], 'capuchon+cavalier': ['capuchon', 'cavalier'], 'mouton+genoux': ['mouton', 'genoux'], 'pelerin+cuissots': ['pelerin', 'cuissots'], 'ours+feutre': ['ours', 'feutre'], 'veneur+acier': ['veneur', 'acier'],
           'zibeline+passeur': ['zibeline', 'passeur'], 'deuil+braises': ['deuil', 'braises'], 'linceul': ['linceul'], 'corbeau': ['corbeau']}
LEG = {'bandes', 'guetres', 'cavalier', 'genoux', 'cuissots', 'feutre', 'acier', 'passeur', 'braises'}
SHORT, LONG = {'paille', 'capuchon', 'mouton', 'zibeline'}, {'laine', 'pelerin', 'ours', 'veneur', 'deuil', 'linceul', 'corbeau'}
WIDE = {'cavalier', 'passeur', 'guetres'}                               # boots whose cuffs stand out from the leg
PALE = {'laine', 'linceul', 'corbeau'}                                 # lighter than the stone: what is dark beside them is their shade

SHEETS = [('wearA', 5, 4, ['toile', 'peau', 'tablier', 'bouilli', 'brigandine', 'haubert', 'plastron', 'velours', 'livree', 'demi', 'guet', 'noye', 'mille', 'bandes', 'guetres', 'cavalier', 'genoux', 'cuissots', 'feutre', 'acier']),
          ('wearB', 5, 3, ['passeur', 'braises', 'paille', 'laine', 'capuchon', 'mouton', 'pelerin', 'ours', 'veneur', 'zibeline', 'deuil', 'linceul', 'corbeau', 'calotte', 'cerveliere']),
          ('rel1', 4, 4, ['barbute', 'salade', 'armet', 'lin', 'resille', 'creole', 'plomb', 'dents', 'sifflet', 'gorgerin', 'grenats', 'perle', 'reliquaire', 'saphir', 'osselets', 'fer']),
          ('rel2', 4, 4, ['gants', 'gantelet', 'emeraude', 'rubis', 'jais', 'argentier', 'bourse', 'besace', 'patte', 'ceinturon', 'chatelaine', 'affiloir', 'glacial', 'masque', 'braise', 'profondeurs']),
          ('rel3', 3, 1, ['clef', 'sablier', 'doigt'])]
WORN = {i for l in PAINTED.values() for i in l}
THROUGH = {'guetres', 'cavalier', 'genoux', 'cuissots', 'acier', 'passeur', 'braises', 'lin', 'resille', 'creole', 'plomb', 'dents', 'sifflet', 'grenats', 'perle', 'reliquaire', 'saphir', 'osselets', 'fer', 'emeraude', 'rubis', 'jais', 'argentier', 'besace', 'patte', 'chatelaine', 'affiloir', 'glacial', 'braise', 'clef', 'doigt', 'tablier', 'calotte', 'guet'}
DARK = {'velours', 'livree', 'deuil', 'passeur', 'braises', 'jais', 'ours', 'zibeline', 'rubis'}
# point down, from left to right, and how tall beside the others
ARMS = {'arms5': {'pieu': 880, 'massue': 600, 'tisonnier': 620, 'maillet': 760, 'gaffe': 880, 'baton': 880, 'procession': 880, 'cavaliere': 880, 'noyes': 880, 'corbin': 880, 'tranchoir': 430, 'guisarme': 880, 'veuve': 860},
        'arms6': {'couteau': 350, 'misericorde': 380, 'gauche': 430, 'ivoire': 370, 'lansquenet': 580, 'batarde': 760, 'messer': 740, 'guivre': 500, 'tombes': 430}, 'arms7': {'rapiere': 800, 'siege': 880, 'fournaises': 860, 'danoise': 880, 'gravee': 720, 'mailloche': 760, 'hiver': 820, 'fondeur': 780}}


def legs(p, m, id, k):
    """no outline by hand: what changed close to a leg, without the specks of shade round it"""
    S = p.shape; poly = lambda q: inside(S, q, k, 0) > .5; L = [poly(l[0]) | poly(l[1]) for l in LEGS.values()] + [poly(RAGS), poly(HOSE), poly(BOOTS)]; every, some = np.logical_and.reduce(L), np.logical_or.reduce(L); high = np.mgrid[0:S[0], 0:S[1]][0] / k < 840
    m = m & (nd.distance_transform_edt(~some) / k < (16 if id in WIDE else 9)) | every | L[1] & high; near = nd.binary_dilation(nd.binary_opening((nd.gaussian_filter(p, 3) > .135) & m, iterations=4) | every, iterations=5)
    m = nd.gaussian_filter((nd.binary_opening(m & near, iterations=6) | every | L[1] & high).astype(np.float32), 3) > .5; lab, n = nd.label(m); size = nd.sum(m, lab, range(1, n + 1)); return nd.binary_fill_holes(np.isin(lab, 1 + np.nonzero(size > 20000)[0]))


def worn(src, stone):
    b = grey(stone); S = b.shape; k = S[1] / 975; K = k / SMALL; yy, xx = np.mgrid[0:S[0], 0:S[1]] / k; body = (yy > 20) & (yy < 1245); soft = lambda m, s=1.3: np.clip(nd.gaussian_filter(m.astype(np.float32), s), 0, 1); shirt, rags = (inside(S, q, k, 0) > .5 for q in (SHIRT, RAGS)); out = {}
    big = lambda m, n: (lambda lab, c: np.isin(lab, 1 + np.nonzero(nd.sum(m, lab, range(1, c + 1)) > n)[0]))(*nd.label(m))
    for f, ids in PAINTED.items():
        p = grey(os.path.join(src, f + '.png')); p = p if p.shape == S else np.asarray(Image.fromarray(np.uint8(p * 255)).resize((S[1], S[0]), Image.LANCZOS)).astype(np.float32) / 255; m = changed(p, b, k) & body; l = next((i for i in ids if i in LEG), None); leg = legs(p, m, l, k) if l else rags
        near = nd.binary_dilation(nd.binary_opening(nd.gaussian_filter(p, 3) > .12, iterations=3), iterations=5)
        for id in ids:
            if id == l: out[id] = (p, soft(leg), 0 * p); continue
            if id in SHORT or id in LONG:
                low = 560 if id in LONG else 520; o = nd.binary_erosion(m, iterations=2) & (yy < low); o = big(o & near if id in PALE | {'mouton', 'paille'} else o, 4000); w = soft(o); out[id] = (p, w, falls(w, k, 3, 9, 5, .7) * soft(shirt) * (1 - w))
                if id in LONG: man = nd.binary_dilation(leg | shirt, iterations=5); hang = m & (yy > 330) & (yy < 1130) & (near | (id not in PALE)); hang = big(nd.binary_opening(hang & ~leg, iterations=3), 6000); hole = soft(man, 2); w = soft(nd.binary_erosion(hang, iterations=2) & ~man | man & (yy > 420) & (yy < 900)); out[id + '_fall'] = (p * (1 - hole), w, falls(w, k, 5, 6, 5, .6))
            else: o = nd.binary_erosion(m, iterations=2) & (yy > 236) & ((yy < 700) | near); o = big(nd.binary_closing(o | shirt, iterations=4), 9000); w = soft(o); out[id] = (p, w, falls(w, k) * np.clip((yy - 554) / 12, 0, 1))
    x0, y0 = put(0, 0); w, h = round(S[1] / K), round(S[0] / K); X = Y = tall = 0; rows = []; wide = 1236; tomb = json.load(open(f'{OUT}/tomb.json')); cut = []
    for id, (t, cover, shade) in out.items():
        q = shrink(cover, w, h); s = shrink(np.clip(shade * (1 - cover), 0, 1), w, h); a = np.clip(q + s, 0, 1); ys, xs = np.nonzero(a > .02); o = np.s_[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; cut.append((id, (sharpen(levels(shrink(t, w, h), .035, .62, .80), 1.0, .55) * q / np.maximum(a, .01))[o], a[o], round(xs.min() + x0, 1), round(ys.min() + y0, 1)))
    for id, t, a, x, y in sorted(cut, key=lambda c: -c[2].shape[0]):
        H, W = a.shape
        if X + W > wide: X, Y, tall = 0, Y + tall + 2, 0
        rows.append((X, Y, t, a)); tomb['dress'][id] = [X, Y, W, H, x, y, 1]; X += W + 2; tall = max(tall, H)
    sheet = Image.new('RGBA', (wide, Y + tall))
    for x, y, t, a in rows: sheet.paste(Image.fromarray(np.uint8(np.dstack([t, t, t, a]) * 255 + .5)), (x, y))
    sheet.save(f'{OUT}/dress_b.webp', quality=70, alpha_quality=70, method=6); json.dump(tomb, open(f'{OUT}/tomb.json', 'w'), separators=(',', ':')); print('dress_b.webp', sheet.size, os.path.getsize(f'{OUT}/dress_b.webp'), 'bytes')


def hafts():
    import struct
    b = open(f'{OUT}/../weapons/armoury.glb', 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; g = json.loads(b[20:20 + n]); at = {m['name']: g['accessors'][m['primitives'][0]['attributes']['POSITION']] for m in g['meshes']}; return {i: a['max'][0] / (a['max'][0] - a['min'][0]) for i, a in at.items()}


def arms(src, ARMS=ARMS, least=.5):
    J, tomb, steel = (json.load(open(f)) for f in (f'{OUT}/things.json', f'{OUT}/tomb.json', f'{OUT}/../weapons/weapons.json')); mine = {i for l in ARMS.values() for i in l}; assert not mine & set(J['arms']), 'already there: start again from the pictures of git'
    old = grey(f'{OUT}/arms.webp'); tall, X, strips, zero = J['tall'], old.shape[1], [old], hafts()
    for name, l in ARMS.items():
        s = grey(os.path.join(src, name + '.png')); m = silhouette(blur(s, 1.2), False, .05); lab, n = nd.label(nd.binary_dilation(m > .5, iterations=4)); box = sorted((q for q in nd.find_objects(lab) if q[0].stop - q[0].start > s.shape[0] * least), key=lambda q: q[1].start); assert len(box) == len(l), (name, len(box))
        for (id, high), q in zip(l.items(), box):
            t, a = trim(s[q], m[q] * (nd.binary_dilation(lab[q] == np.bincount(lab[q][lab[q] > 0]).argmax(), iterations=2))); hi, g = light(id, t, a); t = t * nd.gaussian_filter(a, 1); h = round(high * SMALL); w = max(3, round(t.shape[1] * h / t.shape[0])); S = np.zeros((tall * 2, w + 4), np.float32); S[2:h + 2, 2:w + 2] = sharpen(levels(shrink(t, w, h), .035, hi, g), 1.0, .6); S[tall + 2:tall + h + 2, 2:w + 2] = shrink(a, w, h)
            strips.append(S); J['arms'][id] = dict(x=X, w=w + 4, h=h + 4); X += w + 4; lo, up = steel[id]['y']; tomb['grips'][id] = [round(2 + w * zero[id], 1), round(238 - h * -lo / (up - lo))]
            t, a = np.pad(t, 8), np.pad(a, 8); plate(id, *trim(np.clip(nd.rotate(t, 38, order=1), 0, 1), np.clip(nd.rotate(a, 38, order=1), 0, 1)), hi, g)
    Image.fromarray(np.uint8(np.hstack(strips) * 255 + .5)).convert('RGB').save(f'{OUT}/arms.webp', quality=84, method=6)
    for f, o in (('things', J), ('tomb', tomb)): json.dump(o, open(f'{OUT}/{f}.json', 'w'), separators=(',', ':'))
    print(len(J['arms']), 'arms', X, os.path.getsize(f'{OUT}/arms.webp'), 'bytes')


if __name__ == '__main__':
    src, stone, *what = sys.argv[1:]; what = what or ['worn', 'things', 'arms']; ui_worn.WEAR.extend(WORN); ui_worn.HOLLOW |= THROUGH; ui_worn.DYED |= DARK
    if 'worn' in what: worn(src, stone)
    if 'things' in what: things(src, SHEETS)
    if 'arms' in what: arms(src)
