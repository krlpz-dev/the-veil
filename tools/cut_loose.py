#!/usr/bin/env python3
"""Sheets whose things do not stand on a grid: each thing is found by itself, what is left of its shadow is taken away, and it is saved under its own name.
   python3 -I tools/cut_loose.py KEYED_DIR OUT_DIR [sheet ...]          KEYED_DIR: what tools/key_grey.py has written"""
import os
import sys

import cv2
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

# in reading order; None: not kept
NAMES = {
    'v_houses': ['house_shut', 'house_lit', 'house_gallery', 'house_steps', 'house_shop'],
    'v_props': ['barricade', 'market_stall', 'street_steps', 'street_lamp', 'sign_boot', 'sacks', 'handcart', 'fountain', 'straw_box', 'gibbet', 'strongbox', 'pillory', 'shutters_down'],
    'v_scaffold': ['block_high'],
    'v_fronts': ['gate_town', 'door_treasury', 'door_pawn', 'door_street'],
    'f_big': ['furnace_lit', 'furnace_cold', 'furnace_dead', 'bellows', 'mill_wheel', None],
    'f_props': ['anvil_forge', 'charcoal', 'ingots', 'quench', 'coal_bin', 'hearth_lit', 'hearth_out', 'tool_rack', 'chain_hook', 'slag', 'crucible', 'coal_heap', 'coal_cart', 'valve'],
    'f_giant': ['forge_giant'],
    'a_windows': ['glass_blue', 'glass_red', 'glass_broken', 'glass_boarded'],
    'a_props': ['herb_bed', 'font', 'monk_bed', 'altar_stone', 'prayer_bench', 'book_desk', 'binder_table', 'apothecary', 'mortar_great', 'candelabra', 'well_cross', 'books_burnt'],
    'a_arch': ['cloister', 'cloister_broken', 'bell_tower', 'cell_door'],
}
# taken out of a piece, in fractions of it: left, top, right, bottom
LESS = {'candelabra': [(.27, .47, 1, .88), (.40, .3, 1, 1), (0, .47, .20, .60)], 'forge_giant': [(.86, .86, 1, 1), (0, .9, .06, 1)], 'bell_tower': [(.8, .9, 1, 1)], 'cell_door': [(.9, .9, 1, 1)]}


def shade(q):
    """What the shadow under a thing has left: grey, flat, and open to the outside."""
    y = q[..., :3].mean(-1)
    grey = q[..., :3].max(-1) - q[..., :3].min(-1) < 13
    rough = np.sqrt(np.maximum(cv2.blur(y * y, (7, 7)) - cv2.blur(y, (7, 7)) ** 2, 0))
    m = grey & (y > 95) & (y < 205) & (rough < 11) & (q[..., 3] > 0)
    m = ndi.binary_opening(m, iterations=2)
    lab, n = ndi.label(m)
    if not n:
        return m
    out = ndi.binary_dilation(q[..., 3] < 100, iterations=7)
    near = np.bincount(lab[out], minlength=n + 1)
    size = np.bincount(lab.ravel(), minlength=n + 1)
    low = ndi.center_of_mass(np.ones_like(lab), lab, np.arange(1, n + 1))
    keep = [i for i in range(1, n + 1) if size[i] > 60 and near[i] > 25 and low[i - 1][0] > q.shape[0] * .45]
    return ndi.binary_dilation(np.isin(lab, keep), iterations=4) & grey & (y > 80)


if __name__ == '__main__':
    src, out, only = sys.argv[1], sys.argv[2], sys.argv[3:]
    for sheet in only or NAMES:
        a = np.asarray(Image.open(os.path.join(src, sheet + '.png')))
        m = a[..., 3] > 120
        lab, n = ndi.label(ndi.binary_dilation(m, iterations=max(3, a.shape[1] // 220)))
        size, box = np.bincount(lab[m], minlength=n + 1), ndi.find_objects(lab)
        ids = [i for i in range(1, n + 1) if size[i] > 6000]
        ids.sort(key=lambda i: (round((box[i - 1][0].start + box[i - 1][0].stop) / 2 / (a.shape[0] / 4)), box[i - 1][1].start))
        assert len(ids) == len(NAMES[sheet]), (sheet, len(ids))
        for name, i in zip(NAMES[sheet], ids):
            if not name:
                continue
            q = a[box[i - 1]].copy()
            q[..., 3] = np.where(lab[box[i - 1]] == i, q[..., 3], 0)
            q[..., 3][shade(q.astype(np.float32))] = 0
            h, w = q.shape[:2]
            for x0, y0, x1, y1 in LESS.get(name, []):
                q[int(y0 * h):int(y1 * h), int(x0 * w):int(x1 * w), 3] = 0
            keep, k = ndi.label(q[..., 3] > 100)
            s = np.bincount(keep.ravel())
            q[..., 3] = np.where(ndi.binary_dilation((keep > 0) & (s[keep] > 220), iterations=2), q[..., 3], 0)
            Image.fromarray(q).save(os.path.join(out, name + '.png'))
        print(sheet, len(ids))
