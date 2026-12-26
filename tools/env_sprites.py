#!/usr/bin/env python3
"""Cuts the painted sheets, brings every prop to one scale, computes its relief, packs the two atlases, writes env.json.
   python3 -I tools/env_sprites.py RAW_DIR OUT_DIR [--width 2048]
Every width below is in metres, measured in the picture. a: where the object stands (fraction of the cut picture)."""
import argparse
import json
import math
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cv2
import numpy as np
from scipy import ndimage as ndi

from env_lib import (bands, bleed, blur, encode_normal, half_normal, load, lum, normal_from, pack, save_webp, shrink, slope, smooth,
                     split_sheet, tone, trim_edge)
from env_mark import mark

PPM = 90
HERE = os.path.dirname(os.path.abspath(__file__))

# sheet: (columns, rows, ids in reading order)
SHEETS = {
    'tree_oak_a': (1, 1, ['tree_oak_a']),
    'tree_oak_b': (1, 1, ['tree_oak_b']),
    'tree_yew': (1, 1, ['tree_yew']),
    'tree_dead': (2, 1, ['tree_dead_a', 'tree_dead_b']),
    'tree_red': (2, 1, ['tree_red', 'tree_red_2']),
    'canopy': (2, 2, ['canopy_a', 'canopy_b', 'canopy_a_2', 'canopy_b_2']),
    'props_a': (4, 3, ['fern_green', 'fern_bronze', 'bush_dark', 'bush_red', 'boulders_a', 'slab', 'fence', 'log', 'grave_a',
                       'bones', 'mushrooms', 'thorn_dead']),
    'plants': (4, 3, ['grass_a', 'grass_a_2', 'grass_a_3', 'grass_b', 'grass_b_2', 'fern_green_2', 'fern_bronze_2', 'bush_dark_2',
                      'bush_red_2', 'ivy_wall', 'ivy', 'roots']),
    'stone': (4, 3, ['boulders_b', 'boulders_b_2', 'boulders_a_2', 'rubble_a', 'rubble_b', 'ruin_corner', 'grave_b', 'grave_b_2',
                     'sarcophagus', 'well', 'altar', 'column_fallen']),
    'wood': (4, 3, ['stakes', 'cart', 'barrel', 'crates', 'weapon_rack', 'brazier', 'candles', 'campfire', 'lectern', 'stump',
                    'lantern_post', 'table']),
    'wood2': (4, 3, ['stakes_2', 'cart_2', 'barrel_2', 'crates_2', None, None, 'candles_2', None, None, 'stump_2', None, None]),
    'tall': (4, 2, [None, 'statue_headless', 'stele_eye', 'column', 'column_broken', 'cage', 'banner', 'iron_fence']),
    'dead': (4, 2, ['bones_2', 'bones_3', 'skulls', 'corpse_lying', 'corpse_lying_2', 'corpse_seated', 'corpse_seated_2', 'corpse_pile']),
    'story': (4, 3, ['chair', 'shoes', 'doll', 'cradle', 'bowls', 'bundle', 'clothesline', 'bench', 'bucket', 'mirror', 'grave_open', 'cairn']),
    'statues': (2, 1, ['statue_veiled', 'statue_veiled_2']),
    'lady': (1, 1, ['lady']),
    'lady_wake': (1, 1, ['lady_wake']),
    'landmarks': (4, 2, ['head_fallen', 'bell', 'tree_shoes', 'bed', 'door_alone', 'boat', 'clothes_folded', 'hand_stone']),
    'court': (4, 3, ['loom', 'stairs_down', 'collapse', 'chandelier', 'chair_covered', 'helmets', 'block', 'anvil', 'coffins', 'trough', 'scaffold', 'firewood']),
    'people': (4, 3, ['kneel_a', 'kneel_b', 'kneel_c', 'kneel_d', 'stand_a', 'stand_b', 'stand_c', 'stand_d', 'sit_a', 'grave_man', 'grave_burst', 'table_long']),
    'start': (4, 3, ['chest', 'chest_open', 'barrel_open', 'bag', 'beams', 'hearth', 'trapdoor', 'wall_burnt', 'cave', 'blankets', 'mule', 'ash_heap']),
    'trader': (3, 1, ['trader_pack', 'trader_wares', 'trader_sign']),
    'dealer': (1, 1, ['dealer_wares']),                                        # the cloth of the old man, singed, and the bones of the bag (env_dealer.py)
    'hands': (3, 1, ['hand_ring', 'hand_open', 'hand_shut']),
    'cellar': (1, 1, ['cellar']),
    'cellar_open': (1, 1, ['cellar_open']),
    'wake': (1, 1, ['wake']),
    'wake_bare': (1, 1, ['wake_bare']),
    'gaming': (1, 1, ['gaming']), 'gaming_bare': (1, 1, ['gaming_bare']),
    'trunk': (1, 1, ['trunk']), 'coach': (1, 1, ['coach']), 'horse_a': (1, 1, ['horse_a']), 'horse_b': (1, 1, ['horse_b']),
    'glass_sheet': (1, 1, ['glass_sheet']), 'glass_fallen': (1, 1, ['glass_fallen']), 'glass': (1, 1, ['glass']),
    'walled': (1, 1, ['walled']), 'walled_open': (1, 1, ['walled_open']),
    'stool': (1, 1, ['stool']), 'nursery': (1, 1, ['cradle_stones']),
    'laid_wood': (1, 1, ['laid_wood']),
    'hole': (1, 1, ['hole']), 'mound': (1, 1, ['mound']), 'mound_b': (1, 1, ['mound_b']), 'peg': (1, 1, ['peg']), 'peg_b': (1, 1, ['peg_b']),
    'cairn_teeth': (1, 1, ['cairn_teeth']), 'cairn_teeth_b': (1, 1, ['cairn_teeth_b']), 'cairn_teeth_down': (1, 1, ['cairn_teeth_down']),
    'rounds': (1, 1, ['rounds']), 'round_one': (1, 1, ['round_one']),
    'portrait': (1, 1, ['portrait']), 'bollard': (1, 1, ['bollard']), 'bollard_b': (1, 1, ['bollard_b']),
    'belongings': (1, 1, ['belongings']), 'bag_label': (1, 1, ['bag_label']),
    'slates': (5, 3, [f'slate_{i}' for i in range(13)] + [None, None]), 'tallies': (3, 1, ['tally_a', 'tally_b', 'tally_c']),
    'walls': (4, 3, ['banner', 'banner_2', 'sconce', 'chains', 'window_bars', 'coats', 'plaque_eye', 'ivy_hang', 'roots_hang', 'door', 'portcullis', 'cloth_nailed']),
}

# w: width in metres. a: anchor. m: material (relief and light through). cut: drawn outline removed, in source pixels.
# lum: median value. like: entry of src/data/props.js that gives the missing numbers of an extra id.
# hang: painted from the front, to be hung on a wall; its anchor is on its bottom edge.
# worn: a line of the picture along which an inscription is rubbed away (no letters anywhere in the game).
ITEMS = {
    'tree_oak_a': dict(w=7.3, a=(.50, .835), m='tree', lum=.2, sat=.58, cut=2, h=8.3),
    'tree_oak_b': dict(w=7.2, a=(.60, .82), m='tree', lum=.21, sat=.65, cut=2, h=7.6),
    'tree_yew': dict(w=6.2, a=(.50, .86), m='tree', lum=.185, sat=.58, cut=2),
    'tree_dead_a': dict(w=4.6, a=(.50, .87), m='bark', lum=.25, sat=.7, cut=1),
    'tree_dead_b': dict(w=3.7, a=(.50, .87), m='bark', lum=.23, sat=.7, cut=1),
    'tree_red': dict(w=2.2, a=(.50, .92), m='tree', lum=.21, sat=.85, cut=1, h=4.6),
    'tree_red_2': dict(w=2.1, a=(.50, .92), m='tree', lum=.21, sat=.8, cut=1, like='tree_red', h=4.6),
    'canopy_a': dict(w=5.2, a=(.5, .62), m='leaf', lum=.12, sat=.45, cut=1),
    'canopy_b': dict(w=5.0, a=(.5, .62), m='leaf', lum=.12, sat=.8, cut=1),
    'canopy_a_2': dict(w=5.2, a=(.5, .62), m='leaf', lum=.13, sat=.65, cut=1, like='canopy_a'),
    'canopy_b_2': dict(w=4.8, a=(.5, .62), m='bark', lum=.12, sat=.7, cut=0, like='canopy_b'),

    'fern_green': dict(w=1.45, a=(.5, .60), m='leaf', lum=.23, sat=.75, cut=1),
    'fern_green_2': dict(w=1.3, a=(.5, .64), m='leaf', lum=.23, sat=.75, cut=1, like='fern_green'),
    'fern_bronze': dict(w=1.2, a=(.5, .68), m='leaf', lum=.24, sat=.8, cut=1),
    'fern_bronze_2': dict(w=1.3, a=(.46, .72), m='leaf', lum=.24, sat=.8, cut=1, like='fern_bronze'),
    'bush_dark': dict(w=1.6, a=(.5, .82), m='leaf', lum=.2, sat=.75, cut=2),
    'bush_dark_2': dict(w=2.0, a=(.5, .82), m='leaf', lum=.2, sat=.75, cut=1, like='bush_dark'),
    'bush_red': dict(w=1.5, a=(.5, .84), m='leaf', lum=.2, sat=.85, cut=1),
    'bush_red_2': dict(w=1.25, a=(.5, .88), m='leaf', lum=.2, sat=.85, cut=1, like='bush_red'),
    'thorn_dead': dict(w=1.5, a=(.5, .86), m='bark', lum=.22, sat=.7, cut=0),
    'mushrooms': dict(w=.55, a=(.5, .82), m='bone', lum=.36, sat=.7, cut=1),
    'grass_a': dict(w=0.65, a=(.5, .84), m='leaf', lum=.25, sat=.75, cut=0),
    'grass_a_2': dict(w=0.72, a=(.45, .86), m='leaf', lum=.27, sat=.75, cut=0, like='grass_a'),
    'grass_a_3': dict(w=0.82, a=(.5, .68), m='leaf', lum=.25, sat=.75, cut=0, like='grass_a'),
    'grass_b': dict(w=1.1, a=(.5, .68), m='leaf', lum=.23, sat=.75, cut=0),
    'grass_b_2': dict(w=1.25, a=(.5, .66), m='leaf', lum=.23, sat=.75, cut=0, like='grass_b'),
    'ivy': dict(w=2.2, a=(.5, .62), m='leaf', lum=.21, sat=.75, cut=1),
    'ivy_wall': dict(w=1.25, a=(.5, .95), m='leaf', lum=.2, sat=.75, cut=1, like='ivy', h=2.6),
    'roots': dict(w=2.6, a=(.5, .52), m='bark', lum=.24, sat=.75, cut=1),
    'log': dict(w=2.4, a=(.5, .66), m='wood', lum=.24, sat=.7, cut=3),
    'stump': dict(w=1.5, a=(.5, .62), m='wood', lum=.25, sat=.65, cut=4),

    'boulders_a': dict(w=2.5, a=(.5, .70), m='stone', lum=.27, sat=.65, cut=4),
    'boulders_a_2': dict(w=2.7, a=(.5, .72), m='stone', lum=.25, sat=.65, cut=4, like='boulders_a'),
    'boulders_b': dict(w=1.9, a=(.5, .66), m='stone', lum=.26, sat=.65, cut=4),
    'boulders_b_2': dict(w=1.7, a=(.5, .68), m='stone', lum=.27, sat=.65, cut=4, like='boulders_b'),
    'slab': dict(w=1.9, a=(.5, .5), m='stone', lum=.28, sat=.65, cut=4, flat=True),
    'rubble_a': dict(w=1.9, a=(.5, .68), m='stone', lum=.28, sat=.6, cut=4),
    'rubble_b': dict(w=1.5, a=(.5, .62), m='stone', lum=.28, sat=.6, cut=4),
    'ruin_corner': dict(w=2.7, a=(.5, .70), m='stone', lum=.27, sat=.6, cut=4, like='rubble_a', solid=.95, cast=.7, h=1.3),
    'grave_a': dict(w=.85, a=(.5, .88), m='stone', lum=.3, sat=.6, cut=4),
    'grave_b': dict(w=.95, a=(.6, .86), m='stone', lum=.3, sat=.65, cut=4),
    'grave_b_2': dict(w=.75, a=(.5, .88), m='wood', lum=.28, sat=.65, cut=4, like='grave_b'),
    'stele_eye': dict(w=.98, a=(.5, .90), m='stone', lum=.3, sat=.65, cut=4),
    'column': dict(w=1.1, a=(.5, .90), m='stone', lum=.3, sat=.65, cut=4),
    'column_broken': dict(w=.98, a=(.5, .86), m='stone', lum=.3, sat=.65, cut=4),
    'column_fallen': dict(w=2.7, a=(.5, .62), m='stone', lum=.3, sat=.6, cut=4),
    'statue_headless': dict(w=1.16, a=(.5, .87), m='stone', lum=.3, sat=.6, cut=4),
    'statue_veiled': dict(w=1.5, a=(.5, .86), m='stone', lum=.31, sat=.6, cut=4),
    'statue_veiled_2': dict(w=1.5, a=(.5, .80), m='stone', lum=.31, sat=.6, cut=4, like='statue_veiled', h=2.0),
    'sarcophagus': dict(w=2.3, a=(.5, .64), m='stone', lum=.29, sat=.6, cut=4),
    'well': dict(w=1.85, a=(.42, .72), m='stone', lum=.27, sat=.65, cut=4),
    'altar': dict(w=2.1, a=(.5, .70), m='stone', lum=.29, sat=.65, cut=4),

    'fence': dict(w=1.55, a=(.5, .76), m='wood', lum=.24, sat=.65, cut=3),
    'stakes': dict(w=1.9, a=(.5, .78), m='wood', lum=.25, sat=.62, cut=4),
    'cage': dict(w=1.25, a=(.80, .955), m='iron', lum=.23, sat=.65, cut=2),
    'cart': dict(w=2.4, a=(.52, .72), m='wood', lum=.25, sat=.62, cut=4),
    'barrel': dict(w=.8, a=(.5, .88), m='wood', lum=.25, sat=.62, cut=5),
    'crates': dict(w=1.15, a=(.5, .79), m='wood', lum=.25, sat=.62, cut=5),
    'weapon_rack': dict(w=1.65, a=(.51, .80), m='wood', lum=.25, sat=.62, cut=3),
    'banner': dict(w=1.5, a=(.5, 1), m='cloth', lum=.2, sat=1.0, cut=2, h=2.1, hang=True),
    'iron_fence': dict(w=1.5, a=(.5, .80), m='iron', lum=.22, sat=.6, cut=1, like='fence', h=2.2, set=['cour', 'ruines']),
    'brazier': dict(w=.88, a=(.5, .855), m='iron', lum=.2, sat=.6, cut=4, fire=[[0, .72]]),
    'candles': dict(w=.55, a=(.5, .82), m='wax', lum=.42, sat=.6, cut=3, fire=[[0, .54], [-.14, .35], [.13, .33], [0, .15]]),
    'lantern_post': dict(w=.72, a=(.12, .975), m='wood', lum=.24, sat=.62, cut=3, fire=[[.45, 1.16]], erase=[(0, 0, .13, .2)]),
    'campfire': dict(w=1.25, a=(.5, .55), m='stone', lum=.2, sat=.6, cut=4, fire=[[0, .12]]),
    'lectern': dict(w=.78, a=(.5, .87), m='wood', lum=.26, sat=.62, cut=4),
    'stakes_2': dict(w=1.9, a=(.5, .78), m='wood', lum=.25, sat=.62, cut=4, like='stakes'),
    'cart_2': dict(w=2.5, a=(.5, .7), m='wood', lum=.25, sat=.62, cut=4, like='cart'),
    'barrel_2': dict(w=.8, a=(.5, .88), m='wood', lum=.24, sat=.6, cut=5, like='barrel'),
    'crates_2': dict(w=1.6, a=(.45, .74), m='wood', lum=.25, sat=.62, cut=5, like='crates', solid=.7),
    'candles_2': dict(w=.58, a=(.5, .82), m='wax', lum=.42, sat=.6, cut=3, like='candles', fire=[[-.01, .53], [-.145, .36], [.14, .35], [.08, .23], [-.045, .165]]),
    'stump_2': dict(w=1.5, a=(.5, .6), m='wood', lum=.25, sat=.65, cut=4, like='stump'),
    'table': dict(w=1.45, a=(.49, .75), m='wood', lum=.26, sat=.62, cut=4, like='crates', h=.8, solid=.6, cast=.4, set=['foret', 'ruines']),

    'lady': dict(w=1.16, a=(.40, .93), m='cloth', lum=.47, sat=1, cut=1),
    'lady_wake': dict(w=1.13, a=(.38, .92), m='cloth', lum=.47, sat=1, cut=1),
    'bones': dict(w=0.88, a=(.5, .55), m='bone', lum=.36, sat=.6, cut=2, flat=True),
    'bones_2': dict(w=0.95, a=(.5, .60), m='bone', lum=.36, sat=.6, cut=2, flat=True, like='bones'),
    'bones_3': dict(w=0.72, a=(.5, .60), m='bone', lum=.36, sat=.6, cut=2, flat=True, like='bones'),
    'skulls': dict(w=0.85, a=(.5, .78), m='bone', lum=.35, sat=.6, cut=2),
    'corpse_lying': dict(w=1.4, a=(.5, .60), m='cloth', lum=.27, sat=.6, cut=2, flat=True),
    'corpse_lying_2': dict(w=1.75, a=(.5, .60), m='cloth', lum=.24, sat=.65, cut=2, flat=True, like='corpse_lying'),
    'corpse_seated': dict(w=1.02, a=(.6, .74), m='cloth', lum=.25, sat=.65, cut=2),
    'corpse_seated_2': dict(w=1.3, a=(.52, .80), m='cloth', lum=.26, sat=.65, cut=2, like='corpse_seated', solid=.5),
    'corpse_pile': dict(w=2.0, a=(.5, .64), m='cloth', lum=.27, sat=.6, cut=2),

    'chair': dict(w=.85, a=(.5, .72), m='wood', lum=.25, sat=.65, cut=3, like='crates', h=.5, solid=.3, cast=.1, set=['foret', 'ruines', 'cour']),
    'shoes': dict(w=0.9, a=(.5, .6), m='cloth', lum=.22, sat=.65, cut=2, like='bones', h=.15, flat=True),
    'doll': dict(w=.45, a=(.5, .6), m='cloth', lum=.32, sat=.65, cut=2, like='bones', h=.1, flat=True),
    'cradle': dict(w=.95, a=(.5, .74), m='wood', lum=.26, sat=.65, cut=3, like='crates', h=.6, solid=.4, cast=.25, set=['foret', 'ruines']),
    'bowls': dict(w=.6, a=(.5, .6), m='wood', lum=.28, sat=.65, cut=2, like='bones', h=.1, flat=True),
    'bundle': dict(w=.95, a=(.5, .66), m='cloth', lum=.25, sat=.65, cut=2, like='bones', h=.3),
    'clothesline': dict(w=1.8, a=(.5, .9), m='cloth', lum=.27, sat=.6, cut=2, like='fence', h=1.7, solid=0, cast=.1, sway=.3, set=['foret', 'ruines']),
    'bench': dict(w=1.4, a=(.5, .72), m='wood', lum=.25, sat=.65, cut=3, like='crates', h=.45, solid=.5, cast=.2, set=['cour', 'ruines']),
    'bucket': dict(w=0.62, a=(.5, .7), m='wood', lum=.25, sat=.65, cut=3, like='bones', h=.3),
    'mirror': dict(w=.85, a=(.5, .9), m='cloth', lum=.3, sat=.6, cut=3, like='lectern', h=1.8, solid=.35, cast=.3, set=['foret', 'ruines', 'cour']),
    'grave_open': dict(w=2.3, a=(.5, .6), m='stone', lum=.2, sat=.65, cut=2, like='bones', h=.3, solid=.7, flat=True),
    'cairn': dict(w=.8, a=(.5, .82), m='stone', lum=.28, sat=.65, cut=3, like='grave_b', h=.7),

    'head_fallen': dict(w=2.6, a=(.5, .68), m='stone', lum=.29, sat=.6, cut=4, like='boulders_a', h=1.6, solid=1.05, cast=.9, set=['foret', 'ruines', 'cour']),
    'hand_stone': dict(w=2.0, a=(.5, .67), m='stone', lum=.29, sat=.6, cut=4, like='boulders_b', h=.7, solid=.75, cast=.35, set=['foret', 'ruines']),
    'bell': dict(w=1.3, a=(.48, .74), m='iron', lum=.25, sat=.65, cut=4,
                 worn=[(.52, .187), (.56, .183), (.62, .19), (.68, .207), (.74, .232), (.80, .265), (.86, .307), (.91, .35), (.94, .383)], like='boulders_b', h=1.2, solid=.6, cast=.5, set=['ruines', 'cour']),
    'tree_shoes': dict(w=3.6, a=(.5, .93), m='bark', lum=.24, sat=.75, cut=0, keep=.3, like='tree_dead_a', h=4.6, solid=.5, cast=.4),
    'bed': dict(w=2.0, a=(.5, .73), m='cloth', lum=.28, sat=.6, cut=3, like='crates', h=.9, solid=.75, cast=.3, set=['foret', 'ruines']),
    'door_alone': dict(w=1.05, a=(.48, .9), m='wood', lum=.25, sat=.65, cut=3, like='column', h=2.3, solid=.45, cast=.4, set=['foret', 'ruines']),
    'boat': dict(w=3.0, a=(.5, .62), m='wood', lum=.26, sat=.6, cut=4, like='cart', h=.8, solid=.85, cast=.4, set=['foret', 'ruines']),
    'clothes_folded': dict(w=.62, a=(.45, .73), m='cloth', lum=.27, sat=.65, cut=2, like='bones', h=.2, set=['foret', 'ruines', 'cour']),

    # people on their knees, seen from behind: the fresco is made of them (env_fresco.py). The others of this sheet were alive, and nobody alive is part of the scenery
    'kneel_a': dict(w=.60, a=(.5, .80), m='cloth', lum=.27, sat=.55, cut=3, like='grave_a', h=1.2, solid=.28, cast=.2, set=['foret', 'ruines', 'cour']),
    'kneel_c': dict(w=.74, a=(.5, .86), m='cloth', lum=.27, sat=.55, cut=3, like='grave_a', h=1.35, solid=.28, cast=.2, set=['foret', 'ruines', 'cour']),
    'kneel_d': dict(w=.66, a=(.5, .82), m='cloth', lum=.26, sat=.55, cut=3, like='grave_a', h=1.15, solid=.28, cast=.2, set=['foret', 'ruines', 'cour']),
    'grave_man': dict(w=1.75, a=(.52, .62), m='cloth', lum=.23, sat=.6, cut=3, like='grave_a', h=1.0, solid=.62, cast=.2, set=['foret', 'ruines']),
    'grave_burst': dict(w=2.05, a=(.5, .6), m='stone', lum=.24, sat=.6, cut=3, like='grave_a', h=.5, solid=.7, cast=0, set=['foret', 'ruines']),
    'table_long': dict(w=2.5, a=(.5, .66), m='wood', lum=.28, sat=.62, cut=4, like='crates', h=.8, solid=.62, cast=.35, set=['foret', 'ruines', 'cour']),

    # what stands in the courts of the castle
    'loom': dict(w=2.0, a=(.55, .80), m='wood', lum=.27, sat=.6, cut=3, like='crates', h=1.7, solid=.7, cast=.4, set=['ruines', 'cour']),
    'stairs_down': dict(w=2.7, a=(.5, .56), m='stone', lum=.28, sat=.55, cut=2, like='sarcophagus', h=.1, solid=1.0, cast=0, flat=True, set=['ruines', 'cour']),
    'collapse': dict(w=3.2, a=(.5, .68), m='stone', lum=.27, sat=.6, cut=2, like='rubble_a', h=1.5, solid=1.1, cast=.8, set=['ruines', 'cour']),
    'chandelier': dict(w=1.9, a=(.5, .68), m='iron', lum=.24, sat=.7, cut=1, keep=.3, like='crates', h=.9, solid=.7, cast=.2, set=['ruines', 'cour']),
    'chair_covered': dict(w=1.15, a=(.5, .82), m='cloth', lum=.28, sat=.6, cut=3, like='crates', h=1.6, solid=.42, cast=.35, set=['ruines', 'cour']),
    'helmets': dict(w=1.35, a=(.5, .62), m='iron', lum=.25, sat=.6, cut=2, like='bones', h=.3, set=['ruines', 'cour']),
    'block': dict(w=.95, a=(.47, .78), m='wood', lum=.26, sat=.62, cut=3, like='barrel', h=.9, solid=.38, cast=.25, set=['ruines', 'cour']),
    'anvil': dict(w=.95, a=(.5, .78), m='iron', lum=.24, sat=.62, cut=3, like='barrel', h=.9, solid=.36, cast=.25, set=['ruines', 'cour']),
    'coffins': dict(w=2.3, a=(.5, .70), m='wood', lum=.26, sat=.6, cut=3, like='crates', h=1.2, solid=.85, cast=.55, set=['ruines', 'cour']),
    'trough': dict(w=1.9, a=(.45, .68), m='stone', lum=.27, sat=.6, cut=3, like='sarcophagus', h=.7, solid=.65, cast=.35, set=['ruines', 'cour']),
    'scaffold': dict(w=2.0, a=(.52, .80), m='wood', lum=.26, sat=.62, cut=2, like='crates', h=2.0, solid=.6, cast=.3, set=['ruines', 'cour']),
    'firewood': dict(w=1.25, a=(.5, .70), m='wood', lum=.27, sat=.65, cut=2, like='barrel', h=.6, solid=.42, cast=.25, set=['foret', 'ruines', 'cour']),

    # where a life begins: what was left of a house, of a camp, of a journey
    'chest': dict(w=.98, a=(.5, .70), m='wood', lum=.27, sat=.65, cut=3, like='crates', h=.7, solid=.42, cast=.3, set=['foret', 'ruines', 'cour']),
    'chest_open': dict(w=1.08, a=(.5, .76), m='wood', lum=.27, sat=.65, cut=3, like='crates', h=1.0, solid=.42, cast=.3, set=['foret', 'ruines', 'cour']),
    'barrel_open': dict(w=.92, a=(.42, .86), m='wood', lum=.26, sat=.62, cut=3, like='barrel', h=.95, solid=.34, cast=.3, set=['foret', 'ruines', 'cour']),
    'bag': dict(w=.8, a=(.5, .66), m='cloth', lum=.29, sat=.65, cut=2, like='bones', h=.35, set=['foret', 'ruines', 'cour']),
    'beams': dict(w=2.5, a=(.5, .60), m='wood', lum=.17, sat=.7, cut=2, like='log', h=.6, solid=.5, cast=.2, set=['foret', 'ruines']),
    'hearth': dict(w=2.7, a=(.56, .82), m='stone', lum=.28, sat=.6, cut=2, like='rubble_a', h=2.3, solid=.72, cast=.6, set=['foret', 'ruines']),
    'trapdoor': dict(w=2.4, a=(.5, .66), m='wood', lum=.25, sat=.65, cut=1, like='bones', h=.3, flat=True, set=['foret', 'ruines']),
    'wall_burnt': dict(w=3.0, a=(.5, .74), m='wood', lum=.24, sat=.65, cut=2, like='fence', h=2.4, solid=.3, cast=.3, set=['foret', 'ruines']),
    'cave': dict(w=4.6, a=(.52, .70), m='stone', lum=.21, sat=.6, cut=1, like='boulders_a', h=2.6, solid=0, cast=0, set=['foret', 'ruines']),
    'blankets': dict(w=1.55, a=(.5, .60), m='cloth', lum=.27, sat=.6, cut=2, like='bones', h=.2, flat=True, set=['foret', 'ruines']),
    'mule': dict(w=2.3, a=(.52, .66), m='cloth', lum=.24, sat=.65, cut=2, like='corpse_lying', h=.6, solid=.55, cast=.2, set=['foret', 'ruines']),
    'ash_heap': dict(w=1.7, a=(.5, .60), m='stone', lum=.24, sat=.6, cut=1, like='bones', h=.3, set=['foret', 'ruines']),

    # who follows behind, and sells what he finds there: what he bears, what he has laid down, and what he hangs where he has passed
    'trader_pack': dict(w=1.0, a=(.5, .93), m='wood', lum=.24, sat=.6, cut=1, like='lectern', h=1.9, solid=.34, cast=.3, set=['foret', 'ruines', 'cour']),
    'trader_wares': dict(w=1.75, a=(.5, .52), m='cloth', lum=.36, sat=.85, cut=1, like='bones', h=.2, flat=True, set=['foret', 'ruines', 'cour']),
    'dealer_wares': dict(w=1.75, a=(.5, .52), m='cloth', lum=.36, sat=.7, cut=1, like='bones', h=.2, flat=True, set=['foret', 'ruines', 'cour']),
    'trader_sign': dict(w=.88, a=(.52, .95), m='wood', lum=.25, sat=.6, cut=1, keep=.3, like='lantern_post', h=1.9, solid=.1, cast=.08, set=['foret', 'ruines', 'cour']),

    # those one meets beside the way (src/data/meets.js): a hand that comes out of the mud, a cellar that somebody holds shut. The hands are cut twice as large as they stand there: one has to see what they hold
    'hand_ring': dict(w=.66, a=(.5, .885), m='bone', lum=.39, sat=.5, cut=3, like='bones', h=1.2, set=['foret', 'ruines']),
    'hand_open': dict(w=.66, a=(.5, .885), m='bone', lum=.39, sat=.5, cut=3, like='bones', h=1.2, set=['foret', 'ruines']),
    'hand_shut': dict(w=.66, a=(.5, .875), m='bone', lum=.36, sat=.5, cut=3, like='bones', h=1.0, set=['foret', 'ruines']),
    'cellar': dict(w=4.5, a=(.5, .885), m='stone', lum=.24, sat=.65, cut=1, like='boulders_a', h=2.5, solid=.9, cast=.7, set=['foret', 'ruines', 'cour']),
    'cellar_open': dict(w=4.5, a=(.5, .885), m='stone', lum=.24, sat=.65, cut=1, like='boulders_a', h=2.5, solid=.9, cast=.7, set=['foret', 'ruines', 'cour']),
    # a stone with somebody on it, under a cloth, then with the cloth only: the same stone, at the same place. The flat stone two of them have played on
    'wake': dict(w=2.35, a=(.5008, .656), m='cloth', tint=(.56, .56, .57), sat=.75, cut=1, like='bones', h=.6, set=['foret', 'ruines', 'cour']),
    'wake_bare': dict(w=2.341, a=(.5016, .5958), m='cloth', tint=(.56, .56, .57), sat=.75, cut=1, like='bones', h=.6, set=['foret', 'ruines', 'cour']),
    'gaming': dict(w=.8, a=(.495, .625), m='stone', tint=(.5, .5, .5), sat=.9, cut=1, like='bones', h=.2, set=['foret', 'ruines']),
    'gaming_bare': dict(w=.8, a=(.495, .625), m='stone', tint=(.5, .5, .5), sat=.9, cut=1, like='bones', h=.2, set=['foret', 'ruines']),
    # a tree that holds somebody; a carriage and what drew it; a mirror under a sheet, with the sheet at its foot, without it; an arch somebody has walled up, and the same with its stones on the ground
    'trunk': dict(w=2.462, a=(.5884, .7699), m='bark', lum=.23, sat=.7, cut=1, keep=.3, like='tree_dead_a', h=2.8, sway=0, solid=.5, cast=.42, set=['foret']),
    'coach': dict(w=3.865, a=(.4388, .9783), m='wood', lum=.19, sat=.7, cut=1, keep=.3, like='cart', h=2.2, solid=.9, cast=.6, set=['foret']),
    'horse_a': dict(w=2.103, a=(.4997, .8728), m='bone', lum=.33, sat=.6, cut=2, keep=.35, like='bones', h=.47, set=['foret']),
    'horse_b': dict(w=2.131, a=(.4997, .8705), m='bone', lum=.3, sat=.6, cut=2, keep=.35, like='bones', h=.46, set=['foret']),
    'glass_sheet': dict(w=.988, a=(.6022, .9408), m='cloth', lum=.15, sat=.5, cut=2, like='lectern', h=1.87, solid=.35, cast=.3, set=['cour']),
    'glass_fallen': dict(w=.837, a=(.4762, .947), m='wood', tint=(.72, .72, .74), sat=.6, cut=2, keep=.3, like='lectern', h=1.86, solid=.35, cast=.3, set=['cour']),
    'glass': dict(w=.812, a=(.501, .9547), m='wood', tint=(.72, .72, .74), sat=.6, cut=2, keep=.3, like='lectern', h=1.87, solid=.35, cast=.3, set=['cour']),
    'walled': dict(w=3.005, a=(.4294, .957), m='stone', tint=(.62, .62, .63), sat=.7, cut=1, keep=.3, like='boulders_a', h=2.57, solid=.9, cast=.7, set=['ruines', 'cour']),
    'walled_open': dict(w=3.005, a=(.4294, .8981), m='stone', tint=(.62, .62, .63), sat=.7, cut=1, keep=.3, like='boulders_a', h=2.57, solid=.9, cast=.7, set=['ruines', 'cour']),
    # a stool for whoever sits down beside one of them; a cradle full of stones, that rocks about its foot
    'stool': dict(w=.434, a=(.5155, .8158), m='wood', lum=.24, sat=.6, cut=2, keep=.3, like='crates', h=.5, solid=.2, cast=.1, set=['foret', 'ruines', 'cour']),
    'cradle_stones': dict(w=1.08, a=(.4545, .8368), m='wood', lum=.27, sat=.6, cut=2, keep=.3, like='crates', h=.9, solid=.4, cast=.25, set=['foret', 'ruines']),
    # the wood of the fire he lays down himself, as it was in his bag
    'laid_wood': dict(w=.98, a=(.5, .74), m='wood', lum=.21, sat=.75, cut=1, keep=.4, like='crates', h=.45, solid=.4, cast=0, set=['foret', 'ruines', 'cour']),
    # a grave somebody is digging, those he has filled, and the rod at the head of each of them
    'hole': dict(w=2.1, a=(.5, .6), m='stone', lum=.24, sat=.65, cut=2, like='bones', h=.3, solid=.5, flat=True, set=['foret']),
    'mound': dict(w=2.0, a=(.5, .56), m='stone', lum=.3, sat=.65, cut=1, like='bones', h=.3, flat=True, set=['foret', 'ruines', 'cour']),
    'mound_b': dict(w=1.83, a=(.5, .56), m='stone', lum=.29, sat=.65, cut=1, like='bones', h=.2, flat=True, set=['foret', 'ruines', 'cour']),
    'peg': dict(w=.102, a=(.4, .985), m='wood', lum=.25, sat=.6, cut=0, keep=.4, like='lantern_post', h=.86, solid=0, cast=.05, set=['foret', 'ruines', 'cour']),
    'peg_b': dict(w=.134, a=(.72, .985), m='wood', lum=.24, sat=.6, cut=0, keep=.4, like='lantern_post', h=.6, solid=0, cast=.05, set=['foret', 'ruines', 'cour']),
    # a small cairn that is not made of stones, with the gold one on top, without it, and when somebody has walked into it
    'cairn_teeth': dict(w=.6, a=(.505, .693), m='bone', lum=.6, sat=.8, cut=0, keep=.4, like='bones', h=.45, solid=0, cast=0, set=['falaises']),
    'cairn_teeth_b': dict(w=.608, a=(.498, .665), m='bone', lum=.6, sat=.8, cut=0, keep=.4, like='bones', h=.42, solid=0, cast=0, set=['falaises']),
    'cairn_teeth_down': dict(w=1.46, a=(.492, .483), m='bone', lum=.52, sat=.8, cut=0, keep=.35, like='bones', h=.12, solid=0, cast=0, flat=True, set=['falaises']),
    # the things of those who were in the cage, with their labels, and the one whose label has been scratched
    'belongings': dict(w=1.6, a=(.5, .70), m='cloth', lum=.27, sat=.62, cut=1, like='crates', h=.7, solid=.55, cast=.3, set=['foret']),
    'bag_label': dict(w=.66, a=(.5, .84), m='cloth', lum=.27, sat=.65, cut=1, like='bones', h=.45, set=['foret']),
    # what the man who counts leaves at the ways out: a flat stone, with as many strokes of chalk on it as there are who wait there; and what he has written on the ground round him
    **{f'slate_{i}': dict(w=1.16, a=(.5, .5), m='stone', lum=.33, sat=.55, cut=0, like='bones', h=.1, solid=0, flat=True, set=['foret', 'ruines', 'cour']) for i in range(13)},
    **{f'tally_{k}': dict(w=w, a=(.5, .5), m='stone', lum=.8, sat=.4, cut=0, keep=.2, like='bones', h=.02, solid=0, flat=True, set=['foret', 'ruines', 'cour']) for k, w in [('a', 1.27), ('b', .87), ('c', 1.12)]},

    'banner_2': dict(w=1.5, a=(.5, 1), m='cloth', lum=.2, sat=1.0, cut=2, like='banner', h=2.1, hang=True),
    'sconce': dict(w=.3, a=(.22, 1), m='iron', lum=.22, sat=.7, cut=2, like='banner', h=.66, sway=0, hang=True, fire=[[0, .55]]),
    'chains': dict(w=.9, a=(.5, 1), m='iron', lum=.24, sat=.65, cut=2, like='banner', h=1.6, sway=0, hang=True),
    # strokes cut in a wall, one for each night's round, and the one that he adds
    'rounds': dict(w=2.35, a=(.5, 1), m='stone', lum=.09, sat=.7, cut=0, keep=.3, like='banner', h=1.13, sway=0, hang=True, solid=0, cast=0, set=['ruines']),
    'round_one': dict(w=.095, a=(.5, 1), m='stone', lum=.42, sat=.7, cut=0, keep=.3, like='banner', h=.28, sway=0, hang=True, solid=0, cast=0, set=['ruines']),
    # the stone a man was making his own face out of; the posts of a bridge whose parapet was only a rope
    'portrait': dict(w=1.489, a=(.4888, .7298), m='stone', lum=.33, sat=.7, cut=0, keep=.35, like='boulders_a', h=1.72, solid=.4, cast=.4, set=['ruines']),
    'bollard': dict(w=.441, a=(.4958, .8557), m='stone', lum=.33, sat=.7, cut=0, keep=.35, like='grave_b', h=1.05, solid=.16, cast=.14, set=['ruines']),
    'bollard_b': dict(w=.441, a=(.5042, .78), m='stone', lum=.33, sat=.7, cut=0, keep=.35, like='grave_b', h=.6, solid=.16, cast=.14, set=['ruines']),
    'window_bars': dict(w=.95, a=(.5, 1), m='stone', lum=.27, sat=.65, cut=3, like='banner', h=1.3, sway=0, hang=True),
    'coats': dict(w=1.6, a=(.5, 1), m='cloth', lum=.24, sat=.7, cut=2, like='banner', h=1.3, sway=0, hang=True),
    'plaque_eye': dict(w=.8, a=(.5, 1), m='stone', lum=.3, sat=.6, cut=3, like='banner', h=.8, sway=0, hang=True),
    'ivy_hang': dict(w=1.85, a=(.5, 1), m='leaf', lum=.2, sat=.8, cut=0, keep=.32, like='banner', h=1.8, sway=.15, hang=True, set=['cour', 'ruines']),
    'roots_hang': dict(w=1.65, a=(.5, 1), m='bark', lum=.22, sat=.7, cut=0, keep=.3, like='banner', h=1.6, sway=0, hang=True, set=['ruines']),
    'door': dict(w=1.65, a=(.5, 1), m='wood', lum=.25, sat=.65, cut=3, like='banner', h=2.2, sway=0, hang=True, set=['cour', 'ruines']),
    'portcullis': dict(w=2.0, a=(.5, 1), m='iron', lum=.23, sat=.65, cut=2, like='banner', h=2.6, sway=0, hang=True),
    'cloth_nailed': dict(w=1.4, a=(.5, 1), m='cloth', lum=.26, sat=.6, cut=2, like='banner', h=1.15, sway=.4, hang=True, set=['cour', 'ruines']),
}

# relief per material: rim (m) and depth of the inflated outline, weight of each luminance band, how much a light face looks up, light through
MATERIALS = {
    'tree':  dict(body=.2, rim=.22, puff=.5, w=(.10, .30, .55, .95, .9), up=.35, thick=None),
    'leaf':  dict(body=.25, rim=.16, puff=.55, w=(.12, .35, .60, .75, .5), up=.35, thick=.75),
    'bark':  dict(rim=.09, puff=.9, w=(.15, .35, .5, .4, .2), up=.25, thick=.05),
    'wood':  dict(rim=.07, puff=.7, w=(.12, .28, .4, .35, .2), up=.55, thick=.03),
    'stone': dict(rim=.13, puff=.75, w=(.10, .26, .45, .55, .35), up=.6, thick=0),
    'iron':  dict(rim=.035, puff=1.0, w=(.15, .3, .3, .2, .1), up=.3, thick=0),
    'bone':  dict(rim=.05, puff=.9, w=(.12, .3, .4, .35, .2), up=.4, thick=.25),
    'cloth': dict(rim=.10, puff=.8, w=(.10, .28, .5, .6, .35), up=.4, thick=.3),
    'wax':   dict(rim=.04, puff=1.0, w=(.1, .25, .3, .3, .2), up=.4, thick=.6),
    'wet':   dict(rim=.1, puff=.85, w=(.12, .3, .45, .6, .5), up=.5, thick=.1),       # stone that water has laid: light goes a little way into it
}


def props_js():
    """Numbers of src/data/props.js, the source of truth."""
    out = {}
    for line in open(os.path.join(HERE, '..', 'src', 'data', 'props.js'), encoding='utf8'):
        m = re.match(r"\s*(\w+): \{ h: ([\d.]+), solid: ([\d.]+), cast: ([\d.]+), sway: ([\d.]+), set: \[(.*?)\]", line)
        if m:
            out[m[1]] = dict(h=float(m[2]), solid=float(m[3]), cast=float(m[4]), sway=float(m[5]), set=re.findall(r"'(\w+)'", m[6]))
    return out


def foliage(rgb):
    """1 on leaves, 0 on bark: cold greens and saturated reds against browns."""
    y = lum(rgb) + 1e-3
    g = (rgb[..., 1] - np.maximum(rgb[..., 0], rgb[..., 2] * .9)) / y
    r = (rgb[..., 0] - np.maximum(rgb[..., 1], rgb[..., 2])) / y
    return smooth(.35, .6, blur(np.maximum(smooth(-.05, .09, g), smooth(.55, .95, r)), 2.2))


def sprite_relief(s, mat):
    """Normals of a sprite: rounded outline for the volume, luminance bands for the detail, light faces looking up."""
    rgb, a = s[..., :3], s[..., 3]
    y = lum(rgb)
    solid = a > .5
    p = 8
    d = ndi.distance_transform_edt(np.pad(solid, p))[p:-p, p:-p]
    R = mat['rim'] * PPM
    t = np.clip(d / R, 0, 1)
    puff = np.sqrt(np.clip(1 - (1 - t) ** 2, 0, 1)) * R * mat['puff']
    # and the slow turn of the whole body
    B = min(max(d.max(), R), .55 * PPM)
    t = np.clip(d / B, 0, 1)
    body = np.sqrt(np.clip(1 - (1 - t) ** 2, 0, 1)) * B * mat.get('body', .4)
    h = blur(puff, 1.2) + blur(body, 3)
    b = bands(y, (.8, 1.8, 4, 9, 20))
    for w, k in zip(mat['w'], b):
        h = h + blur(k * w * 2.1, .35)
    gx, gy = slope(h)
    # painted under an overcast sky: what is lighter than its surroundings looks up
    m = solid.astype(np.float32)
    ref = blur(y * m, 22) / np.maximum(blur(m, 22), .05)
    face = np.clip(blur(y, 1.6) / np.maximum(ref, .02) - 1, -.8, .9)
    gy = gy + face * mat['up']
    lim = 1 / np.maximum(np.hypot(gx, gy) / 1.9, 1)                      # never grazing: the light must be able to catch it
    return normal_from(gx * lim, gy * lim)


def rub(s, line, r=.026, run=16):
    """Averages the painting along a line, r (share of the height) on each side of it: bands and shadows stay, signs go."""
    h, w = s.shape[:2]
    p = np.array(line) * (w, h)
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
    t = np.arange(0, d[-1], .5)
    f = lambda k: ndi.gaussian_filter1d(np.interp(t, d, p[:, k]), 12)
    x, y = f(0), f(1)
    a = np.arctan2(np.gradient(y), np.gradient(x))
    o = np.arange(-r * h, r * h + .5, .5)
    u, v = x[None] - np.sin(a)[None] * o[:, None], y[None] + np.cos(a)[None] * o[:, None]
    strip = cv2.remap(s[..., :3], u.astype(np.float32), v.astype(np.float32), cv2.INTER_LINEAR)
    grain = strip - cv2.GaussianBlur(strip, (0, 0), 2)
    strip = ndi.gaussian_filter1d(strip, run * 2, axis=1) + .35 * grain[:, ::-1]
    yy, xx = np.mgrid[0:h, 0:w]
    near = ((xx[..., None] - x[::6]) ** 2 + (yy[..., None] - y[::6]) ** 2).argmin(-1) * 6
    along = np.clip(near + ((xx - x[near]) * np.cos(a[near]) + (yy - y[near]) * np.sin(a[near])) * 2, 0, len(t) - 1)
    off = -(xx - x[near]) * np.sin(a[near]) + (yy - y[near]) * np.cos(a[near])
    new = cv2.remap(strip, along.astype(np.float32), ((off + r * h) * 2).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    ends = np.minimum(along, len(t) - 1 - along)
    k = (smooth(r * h, r * h * .8, np.abs(off)) * smooth(0, 10, ends))[..., None]
    out = s.copy()
    out[..., :3] = s[..., :3] * (1 - k) + new * k
    return out


def cut(raw, only=None):
    """Every item at its final scale: {id: rgba}."""
    out = {}
    for sheet, (cols, rows, ids) in SHEETS.items():
        path = os.path.join(raw, sheet + '.png')
        if not os.path.exists(path) or (only and not set(ids) & set(only)):
            continue
        img = load(path)
        parts = split_sheet(img, cols, rows)
        for name, s in zip(ids, parts):
            if s is None or name not in ITEMS or (only and name not in only):
                continue
            it = ITEMS[name]
            for x0, y0, x1, y1 in it.get('erase', []):                 # fractions of the painted picture
                h, w = s.shape[:2]
                s[int(y0 * h):int(y1 * h), int(x0 * w):int(x1 * w), 3] = 0
            if it.get('worn'):
                s = rub(s, it['worn'])
            s = mark(name, s)
            s = trim_edge(s, it.get('cut', 0))
            xs = np.where((s[..., 3] > .4).any(0))[0]
            ys = np.where((s[..., 3] > .4).any(1))[0]
            s = s[max(ys[0] - 2, 0):ys[-1] + 3, max(xs[0] - 2, 0):xs[-1] + 3]
            src = s[..., 3]
            s = shrink(s, it['w'] * PPM / s.shape[1], it.get('sharp', .5), it.get('keep', .4))
            if it.get('soft'):                                         # half tones kept: this one can be blended
                full = cv2.resize(src, (s.shape[1], s.shape[0]), interpolation=cv2.INTER_AREA)
                s[..., 3] = np.minimum(np.clip(full * 1.15, 0, 1), np.clip(s[..., 3] * 3, 0, 1))
            m = s[..., 3] > .5
            s[..., :3] = tone(s[..., :3], it.get('lum'), it.get('sat', 1), it.get('tint', (1, 1, 1)), it.get('contrast', 1), m)
            out[name] = s
    return out


def lay(sprites, items, width, heights, data):
    """Packs sprites in one picture and computes its relief: colour, relief, what is said of each of them."""
    sizes = {k: (s.shape[1], s.shape[0]) for k, s in sprites.items()}
    for H in heights:
        spots = pack(sizes, width, H) if sum(w * h for w, h in sizes.values()) < width * H else None
        if spots:
            break
    col = np.zeros((H, width, 4), np.float32)
    nrm = np.zeros((H, width, 3), np.float32)
    nrm[..., :2] = .5
    cover = np.zeros((H, width), bool)
    props = {}
    for k, s in sprites.items():
        it, (x, y) = items[k], spots[k]
        h, w = s.shape[:2]
        mat = MATERIALS[it['m']]
        n = sprite_relief(s, mat)
        thick = np.full((h, w), mat['thick'], np.float32) if mat['thick'] is not None else foliage(s[..., :3]) * .75 + .03
        if it['m'] == 'leaf':
            thick = thick * smooth(.02, .2, lum(s[..., :3]))
        col[y:y + h, x:x + w] = s
        nn = np.dstack([encode_normal(n), thick])
        nn = bleed(np.dstack([nn, s[..., 3]]), .5, 1)[..., :3]
        nrm[y:y + h, x:x + w] = nn
        cover[y:y + h, x:x + w] = s[..., 3] > .5
        base = data.get(k) or data[it['like']]
        ax, ay = it['a'][0] * w, it['a'][1] * h
        p = dict(x=int(x), y=int(y), w=w, h=h, ax=round(ax, 1), ay=round(ay, 1), solid=it.get('solid', base['solid']),
                 h3=it.get('h', base['h']), cast=it.get('cast', base['cast']), sway=it.get('sway', base['sway']), flat=bool(it.get('flat', False)))
        if k not in data:
            p['like'] = it['like']
            p['set'] = it.get('set', base['set'])
        if 'fire' in it:
            p['fire'] = it['fire']
        if it.get('hang'):
            p['hang'] = True
        props[k] = p
    # colour under the transparent texels: nearest painting, so that no dark line appears around the sprites when they shrink
    d, (iy, ix) = ndi.distance_transform_edt(~cover, return_indices=True)
    near = d < 24
    col[..., :3] = np.where(near[..., None], col[iy, ix, :3], .12)
    nrm = np.where(near[..., None], nrm[iy, ix], np.array([.5, .5, 0], np.float32))
    used = sum(w * h for w, h in sizes.values()) / (width * H)
    return col, nrm, props, used


def build(raw, out, width):
    data = props_js()
    sprites = cut(raw)
    col, nrm, props, used = lay(sprites, ITEMS, width, (1024, 1280, 1536, 1792, 2048, 2304, 2560, 2816, 3072, 3584, 4096), data)
    # stand-ins, so that every id of props.js can be drawn before its painting exists
    stand = {'tree': 'tree_oak_a', 'lady': 'statue_veiled'}
    for k, d in data.items():
        if k not in props:
            src = next((v for a, v in stand.items() if k.startswith(a)), 'rubble_a')
            props[k] = dict(props[src], solid=d['solid'], h3=d['h'], cast=d['cast'], sway=d['sway'], standin=True)
    a = save_webp(os.path.join(out, 'props.webp'), col, 76, alpha_quality=60)
    b = save_webp(os.path.join(out, 'props_n.webp'), half_normal(nrm), 76)
    print(f'props: {len(sprites)} sprites in {width}x{col.shape[0]} ({used:.0%} used), {a // 1024} + {b // 1024} KB')
    missing = [k for k, p in props.items() if p.get('standin')]
    if missing:
        print('stand-ins:', ', '.join(missing))
    return props


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('raw')
    ap.add_argument('out')
    ap.add_argument('--width', type=int, default=2048)
    o = ap.parse_args()
    props = build(o.raw, o.out, o.width)
    part = os.path.join(o.out, 'props.part.json')
    json.dump({'ppm': PPM, 'props': props}, open(part, 'w'))
