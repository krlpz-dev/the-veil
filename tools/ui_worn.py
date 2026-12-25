#!/usr/bin/env python3
"""Cuts what was painted after the first three engravings of the tomb (tools/ui_tomb.py): armour, furs, veils, and the pictures of them, of the jewels and of the weapons.

    python3 tools/ui_worn.py FOLDER_WITH_THE_ORIGINALS [worn|things|jewels|vial]

Each garment was painted on effigy_b.png itself, whose stone stays the same to the dot: what is not alike any more is the garment. One can lay it on any other.
To be run after ui_tomb.py and ui_things.py, on what they have made: dress.webp and tomb.json, then things.webp, arms.webp, things.json and one plate or large picture for each.
Nothing here is a render: whatever the menu shows of a thing was painted. The originals are not in the repository."""
import json, os, struct, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from ui_dress import BOOTS, HIDE, HOSE, RAGS, SHIRT, falls, inside
from ui_things import CELL, OUT, SMALL, blur, grey, levels, sharpen, shrink, silhouette
from ui_tomb import put

BASE = 649                                                             # the rows of dress.webp that ui_tomb.py has made
# The legs, one after the other, drawn by hand like those of ui_dress.py, in the same measure (a picture 975 wide).
LEGS = {
    'breeches': [[(355, 690), (355, 740), (353, 800), (353, 840), (355, 880), (351, 905), (349, 930), (348, 950), (353, 966), (351, 985), (346, 1010), (347, 1040), (351, 1070), (354, 1095), (347, 1110), (351, 1125), (352, 1145), (349, 1160), (341, 1175), (322, 1195), (312, 1210), (311, 1222), (318, 1231), (345, 1236),
                  (375, 1234), (388, 1224), (396, 1211), (415, 1204), (418, 1190), (416, 1170), (419, 1145), (422, 1112), (419, 1105), (421, 1085), (429, 1050), (438, 1010), (435, 985), (434, 966), (443, 950), (443, 930), (450, 915), (452, 890), (460, 850), (470, 810), (482, 780), (490, 765), (490, 690)],
                 [(490, 690), (490, 765), (500, 780), (506, 810), (515, 850), (522, 890), (524, 910), (531, 930), (532, 950), (542, 968), (540, 1000), (544, 1030), (550, 1060), (556, 1090), (554, 1110), (557, 1150), (556, 1180), (556, 1204), (577, 1211), (586, 1225), (605, 1234), (640, 1237), (655, 1233), (663, 1222), (660, 1205),
                  (650, 1190), (638, 1170), (624, 1150), (629, 1120), (628, 1108), (625, 1095), (625, 1060), (628, 1030), (626, 990), (623, 966), (627, 950), (625, 925), (623, 900), (622, 880), (621, 850), (620, 800), (619, 740), (619, 690)]],
    'chausses': [[(357, 690), (357, 740), (355, 800), (354, 850), (356, 900), (353, 933), (341, 948), (337, 958), (339, 963), (351, 957), (351, 970), (347, 1000), (348, 1040), (353, 1080), (354, 1120), (353, 1145), (348, 1160), (343, 1175), (323, 1195), (313, 1210), (312, 1225), (325, 1234), (350, 1236), (380, 1233),
                  (392, 1223), (402, 1210), (416, 1200), (418, 1175), (419, 1160), (418, 1130), (422, 1090), (430, 1050), (438, 1010), (438, 985), (436, 970), (441, 952), (444, 930), (450, 900), (456, 860), (466, 820), (478, 790), (488, 765), (488, 690)],
                 [(490, 690), (490, 765), (497, 775), (508, 820), (517, 860), (523, 900), (525, 920), (531, 937), (534, 955), (537, 975), (538, 1010), (542, 1040), (549, 1070), (554, 1100), (555, 1130), (554, 1160), (555, 1199), (567, 1208), (582, 1223), (597, 1232), (630, 1236), (650, 1232), (659, 1222), (657, 1205),
                  (648, 1190), (640, 1175), (630, 1162), (621, 1145), (622, 1100), (627, 1060), (628, 1020), (627, 968), (635, 962), (636, 950), (629, 936), (623, 933), (622, 900), (622, 850), (620, 800), (619, 740), (619, 690)]],
    'greaves': [[(358, 690), (358, 745), (356, 800), (355, 850), (353, 885), (350, 905), (350, 930), (348, 948), (349, 965), (347, 985), (346, 1010), (349, 1050), (352, 1090), (351, 1130), (342, 1155), (343, 1162), (335, 1180), (322, 1195), (314, 1210), (314, 1225), (325, 1233), (350, 1234), (375, 1231), (388, 1221),
                 (402, 1209), (414, 1202), (415, 1180), (413, 1166), (419, 1160), (416, 1145), (421, 1125), (421, 1105), (419, 1090), (426, 1065), (427, 1050), (432, 1030), (441, 1005), (442, 990), (440, 965), (444, 945), (448, 930), (446, 915), (456, 900), (461, 860), (470, 820), (480, 790), (490, 768), (490, 690)],
                [(490, 690), (490, 768), (497, 770), (503, 800), (515, 850), (524, 900), (530, 920), (531, 945), (535, 957), (533, 985), (536, 1008), (542, 1030), (550, 1070), (556, 1090), (555, 1105), (559, 1125), (558, 1150), (563, 1166), (562, 1175), (561, 1200), (573, 1207), (581, 1221), (600, 1232), (635, 1234),
                 (653, 1229), (658, 1215), (651, 1200), (641, 1185), (634, 1170), (632, 1158), (627, 1150), (620, 1143), (621, 1130), (621, 1080), (626, 1040), (628, 1000), (627, 965), (625, 945), (623, 925), (623, 905), (620, 880), (619, 830), (619, 745), (619, 690)]],
    'jambieres': [[(346, 690), (345, 720), (341, 757), (352, 770), (356, 772), (356, 800), (353, 850), (349, 857), (352, 880), (345, 930), (344, 944), (349, 945), (351, 955), (349, 970), (352, 985), (349, 1000), (349, 1030), (351, 1060), (353, 1100), (352, 1140), (345, 1155), (347, 1162), (336, 1180), (318, 1199), (314, 1213), (317, 1227),
                   (340, 1234), (372, 1232), (385, 1221), (405, 1208), (416, 1202), (417, 1170), (419, 1163), (417, 1145), (420, 1125), (419, 1106), (425, 1060), (430, 1040), (440, 1010), (440, 995), (441, 965), (444, 940), (447, 905), (456, 870), (459, 845), (468, 810), (469, 789), (480, 786), (490, 770), (490, 690)],
                  [(490, 690), (490, 770), (502, 786), (505, 790), (511, 820), (517, 850), (523, 868), (529, 905), (533, 945), (535, 960), (534, 995), (538, 1010), (543, 1050), (551, 1090), (556, 1110), (558, 1125), (560, 1150), (562, 1165), (562, 1199), (575, 1206), (583, 1221), (600, 1232), (640, 1234), (655, 1227), (657, 1212),
                   (648, 1198), (641, 1185), (633, 1170), (629, 1156), (622, 1145), (624, 1100), (628, 1040), (628, 1000), (628, 970), (633, 948), (633, 938), (628, 905), (625, 860), (622, 850), (621, 800), (621, 774), (627, 769), (637, 758), (632, 720), (631, 690)]]}
SKIRT = [(200, 0), (800, 0), (800, 760), (637, 760), (625, 771), (590, 783), (540, 788), (502, 786), (490, 772), (480, 787), (460, 790), (400, 781), (352, 771), (341, 760), (200, 760)]    # down to the lower edge of the mail under the plates
BELOW = [(0, 700), (975, 700), (975, 1300), (0, 1300)]
# picture, then what it is: a top, legs, or a cape. free: how low the shoulders of a cape go; the rest of it hangs behind him, under whatever else he wears. open: one sees his legs through it from there down
WORN = {'gambeson': ('gambeson', 'top'), 'mail': ('mail', 'top'), 'scales': ('scales', 'top'), 'cuirass': ('cuirass', 'top'), 'harnois': ('harnois', 'top'), 'epaule': ('epaule', 'top'), 'blackcoat': ('blackcoat', 'top'),
        'breeches': ('fur', 'legs'), 'chausses': ('coif', 'legs'), 'greaves': ('voile', 'legs'), 'jambieres': ('loup2', 'legs'),
        'fur': ('fur', 'cape'), 'coif': ('coif', 'cape'), 'loup': ('loup2', 'cape', 'jambieres'), 'voile': ('voile', 'cape', 'greaves'), 'plumes': ('plumes', 'cape', None)}


def changed(p, b, k, s=4):
    """where the painting is not the first one any more: neither the same lines nor the same light"""
    G = lambda v: nd.gaussian_filter(v, s); ma, mb = G(p), G(b); like = (G(p * b) - ma * mb) / np.sqrt(np.maximum((G(p * p) - ma * ma) * (G(b * b) - mb * mb), 1e-7)); m = (like < .6) | (np.abs(ma - mb) > .07); m[:, :int(205 * k)] = m[:, int(775 * k):] = 0     # the edge of the slab is never his
    m = nd.binary_opening(nd.binary_closing(m, iterations=6), iterations=5); lab, n = nd.label(m); size = nd.sum(m, lab, range(1, n + 1)); m = np.isin(lab, 1 + np.nonzero(size > 2500)[0]); hole, n = nd.label(~m); size = nd.sum(~m, hole, range(1, n + 1)); return m | np.isin(hole, 1 + np.nonzero(size < 1500)[0])


def worn(src):
    b = grey(os.path.join(src, 'effigy_b.png')); S = b.shape; k = S[1] / 975; K = k / SMALL; yy = np.mgrid[0:S[0], 0:S[1]][0] / k; soft = lambda m, s=1.3: np.clip(nd.gaussian_filter(m.astype(np.float32), s), 0, 1); poly = lambda p, s=0: inside(S, p, k, s) > .5
    pics, masks, out = {}, {}, {}
    for f in {v[0] for v in WORN.values()}: p = grey(os.path.join(src, f + '.png')); pics[f] = np.asarray(Image.fromarray(np.uint8(p * 255)).resize((S[1], S[0]), Image.LANCZOS)).astype(np.float32) / 255 if p.shape != S else p; masks[f] = changed(pics[f], b, k)
    legs = {i: poly(l[0]) | poly(l[1]) for i, l in LEGS.items()}; shirt, rags = poly(SHIRT), poly(RAGS)
    for id, (f, kind, *under) in WORN.items():
        t, m = pics[f], masks[f]
        if kind == 'top':
            m = nd.binary_erosion(m, iterations=2) & (yy > 236)
            if id == 'harnois': m &= poly(SKIRT)
            m = nd.binary_closing(m | shirt, iterations=4)
            if id == 'blackcoat': m &= ~(~masks[f] & rags & (yy > 760))
            w = soft(m); out[id] = (t, w, falls(w, k) * np.clip((yy - 554) / 12, 0, 1))
        elif kind == 'legs': out[id] = (t, soft(legs[id]), 0 * t)
        else:
            low = 560 if under else 470; body = legs[under[0]] if under and under[0] else rags; over = nd.binary_erosion(m, iterations=2) & (yy < low)
            w = soft(over); out[id] = (t, w, falls(w, k, 3, 9, 5, .7) * soft(shirt) * (1 - w))
            if under:
                man = nd.binary_dilation(body | shirt, iterations=5); hang = m & (yy > 330) & (yy < 1130); hole = soft(man, 2); w = soft(nd.binary_erosion(hang, iterations=2) & ~man | man & (yy > 420) & (yy < 1000)); out[id + '_fall'] = (t * (1 - hole), w, falls(w, k, 5, 6, 5, .6))
    # put away, under the first ones
    tomb = json.load(open(f'{OUT}/tomb.json')); old = Image.open(f'{OUT}/dress.webp').convert('RGBA'); old = old.crop((0, 0, old.width, BASE)); x0, y0 = put(0, 0); w, h = round(S[1] / K), round(S[0] / K); X = Y = tall = 0; rows = []; tomb['dress'] = {i: q for i, q in tomb['dress'].items() if q[1] + q[3] <= BASE}
    for id, (t, cover, shade) in out.items():
        q = shrink(cover, w, h); s = shrink(np.clip(shade * (1 - cover), 0, 1), w, h); m = np.clip(q + s, 0, 1); ys, xs = np.nonzero(m > .02); o = np.s_[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; T = (sharpen(levels(shrink(t, w, h), .035, .62, .80), 1.0, .55) * q / np.maximum(m, .01))[o]; m = m[o]; H, W = m.shape
        if X + W > old.width: X, Y, tall = 0, Y + tall + 2, 0
        rows.append((X, BASE + 2 + Y, T, m)); tomb['dress'][id] = [X, BASE + 2 + Y, W, H, round(xs.min() + x0, 1), round(ys.min() + y0, 1)]; X += W + 2; tall = max(tall, H)
    big = Image.new('RGBA', (old.width, BASE + 2 + Y + tall)); big.paste(old, (0, 0))
    for x, y, t, m in rows: big.paste(Image.fromarray(np.uint8(np.dstack([t, t, t, m]) * 255 + .5)), (x, y))
    big.save(f'{OUT}/dress.webp', quality=70, alpha_quality=70, method=6); json.dump(tomb, open(f'{OUT}/tomb.json', 'w'), separators=(',', ':')); print('dress.webp', big.size, os.path.getsize(f'{OUT}/dress.webp'), 'bytes')


# ---- what lies in the niches, in the bag, and on the pages
SHEETS = [('relics', 4, 4, ['chapel', 'bassinet', None, 'diademe', 'croc', None, 'collier', 'torque', 'chevaliere', 'cuivre', 'argent', 'brassard', 'boucle', 'ceinture', None, 'coupe']),
          ('relics2', 3, 1, ['medaille', 'jonc', 'larme']),
          ('wear', 5, 4, ['gambeson', 'mail', 'scales', 'cuirass', 'harnois', 'epaule', None, None, 'chausses', None, 'jambieres', 'fur', 'coif', None, 'plumes', 'voile', 'blackmail', 'blackboots', 'blackhood', None]),
          ('wear2', 3, 2, ['blackcoat', 'breeches', 'greaves', 'loup', 'heaume', None]),
          ('bones', 5, 3, ['bone_' + i if i else None for i in ('tear', 'thread', 'noon', 'rubbed', 'cloth', 'hush', 'flame', 'pyre', 'wave', 'step', 'leech', 'double', 'knot', 'hands', 'split')])]
JEWELS = [('jewels', 4, 3, [None, None, None, None, None, 'pendentif', None, None, 'bracelet', None, None, None]),           # the corrupted ones (src/data/jewels.js), painted after all the others: by themselves
          ('jewels2', 3, 3, ['bandeau', 'pendant', None, 'perles', 'medaillon', None, 'sceau', 'fibule', 'chapelet']), ('jewels3', 2, 1, ['camee', 'epingle'])]
VIAL = [('vial', 1, 1, ['vial'])]                                                                        # made out of the painted flask by tools/ui_vial.py
HOLLOW = {'cercle_or', 'noces', 'bandeau', 'pendant', 'perles', 'medaillon', 'sceau', 'bracelet', 'fibule', 'chapelet', 'diademe', 'collier', 'torque', 'chevaliere', 'cuivre', 'argent', 'jonc', 'boucle', 'greaves', 'jambieres', 'blackboots', 'breeches', 'chausses', 'bone_noon', 'bone_hush', 'bone_double', 'bone_rubbed', 'bone_tear', 'bone_hands', 'bone_wave', 'bone_leech'}      # one sees through them, or between them
WEAR = [i for n, _, _, l in SHEETS if n[:4] in ('wear', 'bone') for i in l if i and i != 'heaume'] + ['vial']            # their page is in large/
# The weapons, point down, from left to right, and how tall each is beside the others, of 975 (ui_things.py). They were painted over the models of the game: what one sees here is what he holds.
ARMS = {'arms_1': {'courte': 500, 'espadon': 880, 'fauchon': 590, 'estoc': 850, 'stylet': 370, 'coutelas': 400, 'longue': 860}, 'arms_2': {'bourreau': 800, 'flamberge': 880, 'crochue': 620, 'obsidienne': 838, 'echarde': 390, 'givre': 860},
        'arms_3': {'masse': 620, 'marteau': 740, 'pic': 580, 'etoile': 720, 'barbue': 780, 'couperet': 790}, 'arms_4': {'epieu': 880, 'hallebarde': 880, 'vouge': 880, 'aiguillon': 880, 'bardiche': 860, 'pertuisane': 880}}
BLACK = {'camee', 'obsidienne', 'echarde', 'aiguillon', 'couperet', 'larme', 'jonc'}                                                                                                      # black stone: its edges are enough
DYED = {'heaume', 'coupe', 'givre', 'blackmail', 'blackboots', 'blackhood', 'blackcoat', 'voile', 'plumes'}                                                                  # black by nature: they are lit, and they stay darker than the others
GONE = {'bois', 'couronne', 'ronces', 'epine', 'moisson'}                                                                                                                     # what the game does not have any more


def light(id, t, m):
    v = float(np.clip(np.percentile(blur(t, 1.5)[m > .5], 95), .3, .9)); return (min(.95, v * 1.75), 1.) if id in DYED or id.startswith('bone_') else (min(.9, v * 1.3), .82) if id in BLACK else (max(.42, v), .8)


def trim(t, m):
    ys, xs = np.nonzero(m > .5); o = np.s_[max(0, ys.min() - 3):ys.max() + 4, max(0, xs.min() - 3):xs.max() + 4]; return t[o], m[o]


def plate(id, t, m, hi, g, wide=262, high=322):
    """the page of one thing: 288 x 360, and as much under it for the blood, of which there is none"""
    k = min(wide / t.shape[1], high / t.shape[0]); w, h = round(t.shape[1] * k), round(t.shape[0] * k); P = np.zeros((720, 288), np.float32); y, x = (360 - h) // 2, (288 - w) // 2; P[y:y + h, x:x + w] = sharpen(levels(shrink(t * m, w, h), .03, hi, g), 1.0, .6)
    f = f'{OUT}/' + (f'large/{id}.webp' if id in WEAR else f'plate_{id}.webp'); Image.fromarray(np.uint8(P * 255 + .5)).convert('RGB').save(f, quality=86, method=6)


def things(src, sheets=SHEETS):
    J = json.load(open(f'{OUT}/things.json')); cols = J['cols']; new, soft = {}, lambda m: nd.gaussian_filter(m, 1)
    for name, n, rows, l in sheets:
        s = grey(os.path.join(src, name + '.png')); H, W = s.shape
        for i, id in enumerate(l):
            if not id: continue
            r, q = divmod(i, n); t = s[r * H // rows:(r + 1) * H // rows, q * W // n:(q + 1) * W // n]; m = silhouette(blur(t, 1.2), id in HOLLOW, .05); t, m = trim(t, m); hi, g = light(id, t, m); plate(id, t, soft(m), hi, g, 250, 312)
            e = round(max(t.shape) * 1.04) + 8; T, M = np.zeros((e, e), np.float32), np.zeros((e, e), np.float32); y, x = (e - t.shape[0]) // 2, (e - t.shape[1]) // 2; T[y:y + t.shape[0], x:x + t.shape[1]] = t * soft(m); M[y:y + t.shape[0], x:x + t.shape[1]] = m
            new[id] = sharpen(levels(shrink(T, CELL, CELL), .03, hi, g), 1.0, .7), shrink(M, CELL, CELL)
    old = grey(f'{OUT}/things.webp'); half = old.shape[0] // 2; had = J['things']; ids = [i for i in had if i not in GONE]; ids += [i for i in new if i not in ids]; R = -(-len(ids) // cols); T, M = np.zeros((R * CELL, cols * CELL), np.float32), np.zeros((R * CELL, cols * CELL), np.float32)
    at = lambda i: np.s_[i // cols * CELL:(i // cols + 1) * CELL, i % cols * CELL:(i % cols + 1) * CELL]
    for i, id in enumerate(ids): T[at(i)], M[at(i)] = new[id] if id in new else (old[:half][at(had.index(id))], old[half:][at(had.index(id))])
    Image.fromarray(np.uint8(np.vstack([T, M]) * 255 + .5)).convert('RGB').save(f'{OUT}/things.webp', quality=78, method=6); J['things'] = ids; print(len(ids), 'things', os.path.getsize(f'{OUT}/things.webp'), 'bytes')
    if sheets is not SHEETS: json.dump(J, open(f'{OUT}/things.json', 'w'), separators=(',', ':')); return

    # the weapons, after those of ui_things.py
    old = grey(f'{OUT}/arms.webp'); tall = J['tall']; mine = {i for l in ARMS.values() for i in l}; keep = {i: a for i, a in J['arms'].items() if i not in mine and i not in GONE}; X = max(a['x'] + a['w'] for a in keep.values()); strips = [old[:, :X]]; tomb = json.load(open(f'{OUT}/tomb.json')); steel = json.load(open(f'{OUT}/../weapons/weapons.json')); zero = hafts()
    for name, l in ARMS.items():
        s = grey(os.path.join(src, name + '.png')); m = silhouette(blur(s, 1.2), False, .05); lab, n = nd.label(nd.binary_dilation(m > .5, iterations=4)); box = sorted((q for q in nd.find_objects(lab) if q[0].stop - q[0].start > s.shape[0] * .5), key=lambda q: q[1].start)
        assert len(box) == len(l), (name, len(box))
        for (id, high), q in zip(l.items(), box):
            t, a = trim(s[q], m[q]); hi, g = light(id, t, a); t = t * soft(a); h = round(high * SMALL); w = max(3, round(t.shape[1] * h / t.shape[0])); S = np.zeros((tall * 2, w + 4), np.float32); S[2:h + 2, 2:w + 2] = sharpen(levels(shrink(t, w, h), .035, hi, g), 1.0, .6); S[tall + 2:tall + h + 2, 2:w + 2] = shrink(a, w, h); strips.append(S); keep[id] = dict(x=X, w=w + 4, h=h + 4); X += w + 4
            lo, up = steel[id]['y']; tomb['grips'][id] = [round(2 + w * zero[id], 1), round(238 - h * -lo / (up - lo))]                                                      # where the fist is: the same height for all of them
            t, a = np.pad(t, 8), np.pad(a, 8); t, a = nd.rotate(t, 38, order=1), nd.rotate(a, 38, order=1); plate(id, *trim(np.clip(t, 0, 1), np.clip(a, 0, 1)), hi, g)
    Image.fromarray(np.uint8(np.hstack(strips) * 255 + .5)).convert('RGB').save(f'{OUT}/arms.webp', quality=80, method=6); J['arms'] = keep; tomb['grips'] = {i: g for i, g in tomb['grips'].items() if i not in GONE}
    json.dump(J, open(f'{OUT}/things.json', 'w'), separators=(',', ':')); json.dump(tomb, open(f'{OUT}/tomb.json', 'w'), separators=(',', ':')); print(len(keep), 'arms', os.path.getsize(f'{OUT}/arms.webp'), 'bytes')


def hafts():
    """how far from the left edge of its picture the middle of each haft is, 0..1 (point down, its edge to the left)"""
    b = open(f'{OUT}/../weapons/arms.glb', 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; g = json.loads(b[20:20 + n]); at = {m['name']: g['accessors'][m['primitives'][0]['attributes']['POSITION']] for m in g['meshes']}; return {i: a['max'][0] / (a['max'][0] - a['min'][0]) for i, a in at.items()}


if __name__ == '__main__':
    what = sys.argv[2:] or ['worn', 'things']
    if 'worn' in what: worn(sys.argv[1])
    if 'things' in what: things(sys.argv[1])
    if 'jewels' in what: things(sys.argv[1], JEWELS)
    if 'vial' in what: things(sys.argv[1], VIAL)
