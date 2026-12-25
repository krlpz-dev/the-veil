#!/usr/bin/env python3
"""The painted things that only one land shows, each land in its own picture: public/assets/env/<land>.webp, <land>_n.webp, and `lands` in env.json.
   python3 -I tools/env_lands.py RAW_DIR ENV_DIR [land ...]
ENV_DIR holds env.json, which is completed. Same fields as in env_sprites.py (solid, cast, h: always given here), and:
base: the line on which a long thing stands, as fractions of the cut picture, from left to right. It is then drawn in upright strips, each at its own place on
the ground, so that one can walk along it. strip: their width in metres.
tiles: what a land shows under it (the sea), of: the painting, period: its own in pixels, on which it is cut and joined."""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np

import env_sprites as E
from env_lib import half_normal, load, save_webp, tile, tone

MILE = (.163, .115, .163, .152, .163, .152, .152, .163, .167, .148)               # how wide a knife cuts each of the ten figures

LANDS = {
    # Their paintings are put together from those there already were (planks, irons, bark, earth, an oak turned on its side): no new painting was needed.
    'foret': dict(
        sheets={**{n: (1, 1, [n]) for n in ('blind', 'climb_0', 'climb_1', 'climb_2', 'climb_3', 'oak_down', 'steps_oak', 'trap_set', 'trap_shut', 'trap_boot', 'pail')}, **{f'bark_{i}': (1, 1, [f'bark_{i}']) for i in range(9)}, **{n: (1, 1, [n]) for n in ('mile', 'num_cut', *(f'num_{i}' for i in range(10)), 'footing', 'footing_b', 'footing_v', 'footing_w', 'plinth', 'sill', 'sill_v')}},
        items={
            # a milestone, and what a knife has cut in it: ten figures and the two strokes that cross them out
            'mile': dict(w=.826, a=(.504, .9718), m='stone', lum=.265, sat=.55, cut=1, solid=.36, cast=.36, h=1.7),
            'num_cut': dict(w=.648, a=(.5, 1), m='stone', lum=.42, sat=.6, cut=0, keep=.3, like='banner', h=.2, sway=0, hang=True, solid=0, cast=0),
            **{f'num_{i}': dict(w=w, a=(.5, 1), m='stone', lum=.45, sat=.6, cut=0, keep=.3, like='banner', h=.3, sway=0, hang=True, solid=0, cast=0) for i, w in enumerate(MILE)},
            # the feet of walls that are not there any more, across and along, the bed of a column, the threshold
            'footing': dict(w=1.63, a=(.4955, .5683), m='stone', lum=.235, sat=.5, cut=1, solid=0, cast=0, h=.1, flat=True),
            'footing_b': dict(w=1.567, a=(.5106, .5615), m='stone', lum=.225, sat=.5, cut=1, solid=0, cast=0, h=.1, flat=True),
            'footing_v': dict(w=.6, a=(.5123, .5239), m='stone', lum=.23, sat=.5, cut=1, solid=0, cast=0, h=.1, flat=True),
            'footing_w': dict(w=.585, a=(.5127, .5442), m='stone', lum=.225, sat=.5, cut=1, solid=0, cast=0, h=.1, flat=True),
            'plinth': dict(w=.981, a=(.5019, .5447), m='stone', lum=.25, sat=.5, cut=1, solid=0, cast=0, h=.15, flat=True),
            'sill': dict(w=2.159, a=(.5009, .5694), m='stone', lum=.29, sat=.5, cut=1, solid=0, cast=0, h=.1, flat=True),
            'sill_v': dict(w=.62, a=(.5, .54), m='stone', lum=.29, sat=.5, cut=1, solid=0, cast=0, h=.1, flat=True),
            'blind': dict(w=2.863, a=(.42, .992), m='wood', lum=.205, sat=.6, cut=2, solid=0, cast=.2, h=5.4),
            # a dead tree without a top, in four lengths, one on the other
            'climb_0': dict(w=4.125, a=(.5782, .7227), m='bark', lum=.25, sat=.7, cut=1, solid=.55, cast=.45, h=5.8),
            'climb_1': dict(w=1.194, a=(.5058, .9905), m='bark', lum=.2229, sat=.7, cut=0, solid=0, cast=0, h=5.8),
            'climb_2': dict(w=1.219, a=(.5108, .9905), m='bark', lum=.1214, sat=.7, cut=0, solid=0, cast=0, h=5.8),
            'climb_3': dict(w=1.125, a=(.5644, .9905), m='bark', lum=.026, sat=.7, cut=0, solid=0, cast=0, h=5.8),
            'oak_down': dict(w=6.0, a=(.34, .665), m='tree', lum=.2, sat=.58, cut=2, solid=.5, cast=.5, h=2.6),
            'steps_oak': dict(w=3.767, a=(.5, .5), m='stone', lum=.225, sat=.62, cut=0, solid=0, cast=0, h=.05, flat=True),
            'trap_set': dict(w=1.6185, a=(.3625, .5422), m='wood', lum=.235, sat=.5, cut=0, solid=0, cast=0, h=.05, flat=True, keep=.2),
            'trap_shut': dict(w=1.6148, a=(.3564, .504), m='iron', lum=.155, sat=.6, cut=0, solid=0, cast=0, h=.35, keep=.2),
            'trap_boot': dict(w=1.6148, a=(.3564, .6568), m='iron', lum=.18, sat=.6, cut=0, solid=0, cast=0, h=.6, keep=.2),
            'pail': dict(w=0.52, a=(.4977, .8408), m='wood', lum=.3, sat=.62, cut=0, keep=.4, solid=0, cast=0, h=.6),
            'bark_0': dict(w=0.633, a=(.5, .5), m='wood', lum=0.340, sat=0.50, cut=0, keep=.34, solid=0, cast=.62, h=.3),
            'bark_1': dict(w=0.644, a=(.5, .5), m='wood', lum=0.345, sat=0.50, cut=0, keep=.34, solid=0, cast=.62, h=.3),
            'bark_2': dict(w=0.581, a=(.5, .5), m='wood', lum=0.355, sat=0.52, cut=0, keep=.34, solid=0, cast=.62, h=.3),
            'bark_3': dict(w=0.641, a=(.5, .5), m='wood', lum=0.365, sat=0.54, cut=0, keep=.34, solid=0, cast=.62, h=.3),
            'bark_4': dict(w=0.481, a=(.5, .5), m='wood', lum=0.375, sat=0.56, cut=0, keep=.34, solid=0, cast=.62, h=.3),
            'bark_5': dict(w=0.544, a=(.5, .5), m='wood', lum=0.390, sat=0.60, cut=0, keep=.34, solid=0, cast=.62, h=.3),
            'bark_6': dict(w=0.581, a=(.5, .5), m='wood', lum=0.410, sat=0.64, cut=0, keep=.34, solid=0, cast=.62, h=.3),
            'bark_7': dict(w=0.422, a=(.5, .5), m='wood', lum=0.425, sat=0.66, cut=0, keep=.34, solid=0, cast=.62, h=.3),
            'bark_8': dict(w=0.485, a=(.5, .5), m='wood', lum=0.440, sat=0.68, cut=0, keep=.34, solid=0, cast=.62, h=.3),
        }),
    # A row of stalls against a wall that looks south, each with its left post, and the names of the horses. Seen from the front: none of it is ever turned round.
    'cour': dict(
        sheets={n: (1, 1, [n]) for n in ('stall_shut', 'stall_kicked', 'stall_open', 'stall_end', 'stall_door', 'horse_0', 'horse_1', 'horse_2', 'horse_3', 'horse_4', 'horse_5', 'pew', 'pew_worn', 'altar_cloth')},
        items={
            'stall_shut': dict(w=1.8111, a=(.0458, .9536), m='wood', lum=.20, sat=.62, cut=0, solid=0, cast=.3, h=2.3, keep=.4),
            'stall_kicked': dict(w=1.8111, a=(.0499, .9487), m='wood', lum=.2118, sat=.62, cut=0, solid=0, cast=.3, h=2.3, keep=.4),
            'stall_open': dict(w=1.8556, a=(.0487, .8686), m='wood', lum=.2293, sat=.62, cut=0, solid=0, cast=.3, h=2.3, keep=.4),
            'stall_end': dict(w=.1667, a=(.4978, .9860), m='wood', lum=.25, sat=.62, cut=0, solid=0, cast=.3, h=2.3),
            'stall_door': dict(w=1.6963, a=(.5142, .5526), m='wood', lum=.28, sat=.6, cut=0, solid=0, cast=0, h=.05, flat=True),
            'pew': dict(w=2.2037, a=(.5, .9519), m='wood', lum=.215, sat=.62, cut=0, solid=0, cast=.2, h=.95),
            'pew_worn': dict(w=2.2, a=(.5008, .9521), m='wood', lum=.2247, sat=.62, cut=0, solid=0, cast=.2, h=.95),
            'altar_cloth': dict(w=2.9185, a=(.5, .7780), m='stone', lum=.27, sat=.55, cut=0, solid=0, cast=.3, h=1.25),
            'horse_0': dict(w=1.1185, a=(.5017, .5062), m='wood', lum=.46, sat=.6, cut=0, solid=0, cast=.3, h=.3),
            'horse_1': dict(w=1.1222, a=(.5, .5221), m='wood', lum=.46, sat=.6, cut=0, solid=0, cast=.3, h=.3),
            'horse_2': dict(w=1.1259, a=(.5016, .5056), m='wood', lum=.46, sat=.6, cut=0, solid=0, cast=.3, h=.3),
            'horse_3': dict(w=1.1222, a=(.5, .5134), m='wood', lum=.46, sat=.6, cut=0, solid=0, cast=.3, h=.3),
            'horse_4': dict(w=1.1185, a=(.5017, .4979), m='wood', lum=.46, sat=.6, cut=0, solid=0, cast=.3, h=.3),
            'horse_5': dict(w=1.1222, a=(.5033, .5060), m='wood', lum=.46, sat=.6, cut=0, solid=0, cast=.3, h=.3),
        }),
    'village': dict(
        sheets={
            'burnt': (4, 3, ['timbers', 'beam', 'cart_burnt', 'door_down', 'slates', 'thatch', 'pot', 'ladder', 'barrel_burnt', 'shutter', 'tree_burnt', 'buckets']),
            'houses': (2, 2, ['cottage', 'cottage_burnt', 'roof_down', 'chimney']),
            'doors': (1, 1, ['door_barred']),
            'well': (2, 1, ['well_deep', 'well_front']),              # the well of env_sprites.py, and its near side alone: somebody can stand between the two
            'window_front': (1, 1, ['window_front']), 'window_room': (1, 1, ['window_room']),      # a small house seen from the front, the panes of its window cut out, and the wall one sees through them
            **{n: (1, 1, [n]) for n in ('plough', 'yoke', 'furrow', 'furrow_b', 'crock', 'crock_empty', 'cart_over', 'loft', 'fire_tub')},      # the furrow is laid end to end, one step of (1.559, .9) metres after the other: scenes.village.js
        },
        items={
            'timbers': dict(w=2.5, a=(.5, .66), m='wood', lum=.2, sat=.6, cut=4, solid=.75, cast=.35, h=.9),
            'beam': dict(w=2.8, a=(.5, .60), m='wood', lum=.21, sat=.6, cut=4, solid=0, cast=0, h=.35, base=[(.02, .97), (.98, .24)]),
            'cart_burnt': dict(w=2.6, a=(.55, .78), m='wood', lum=.23, sat=.6, cut=4, solid=.9, cast=.5, h=1.4),
            'door_down': dict(w=2.1, a=(.5, .5), m='wood', lum=.25, sat=.6, cut=4, solid=0, cast=0, h=.1, flat=True),
            'slates': dict(w=2.5, a=(.5, .62), m='stone', lum=.27, sat=.6, cut=4, solid=.7, cast=.35, h=.8),
            'thatch': dict(w=2.5, a=(.5, .60), m='leaf', lum=.2, sat=.6, cut=2, solid=0, cast=0, h=.5),
            'pot': dict(w=1.05, a=(.5, .90), m='iron', lum=.22, sat=.6, cut=3, solid=.36, cast=.2, h=1.2),
            'ladder': dict(w=2.3, a=(.5, .5), m='wood', lum=.24, sat=.6, cut=4, solid=0, cast=0, h=.1, flat=True),
            'barrel_burnt': dict(w=1.05, a=(.48, .78), m='wood', lum=.23, sat=.6, cut=4, solid=.42, cast=.3, h=.8),
            'shutter': dict(w=1.5, a=(.5, .5), m='wood', lum=.25, sat=.6, cut=4, solid=0, cast=0, h=.1, flat=True),
            'tree_burnt': dict(w=3.4, a=(.33, .72), m='bark', lum=.17, sat=.5, cut=3, solid=.3, cast=.2, h=1.5, base=[(.02, .92), (.22, .98), (.98, .52)]),
            'buckets': dict(w=1.7, a=(.42, .80), m='wood', lum=.25, sat=.6, cut=4, solid=0, cast=0, h=.35, base=[(.02, .97), (.14, .97), (.4, .8), (.65, .64), (.98, .48)]),
            'cottage': dict(w=4.9, a=(.474, .995), m='wood', lum=.3, sat=.6, cut=4, solid=.15, cast=.25, h=3.0, base=[(.01, .695), (.474, .995), (.965, .695)]),
            'cottage_burnt': dict(w=5.1, a=(.513, .995), m='wood', lum=.21, sat=.6, cut=4, solid=.15, cast=.25, h=3.0, base=[(.035, .775), (.513, .995), (.97, .77)]),
            'roof_down': dict(w=5.2, a=(.56, .985), m='leaf', lum=.22, sat=.6, cut=2, solid=.15, cast=.25, h=2.2, base=[(.0, .59), (.56, .985), (1.0, .67)]),
            'chimney': dict(w=2.5, a=(.56, .94), m='stone', lum=.27, sat=.6, cut=4, solid=.7, cast=.6, h=4.3),
            'door_barred': dict(w=1.85, a=(.5, 1), m='wood', lum=.25, sat=.6, cut=3, solid=0, cast=0, h=2.2, hang=True),
            'well_deep': dict(w=1.85, a=(.42, .5054), m='stone', lum=.27, sat=.65, cut=4, solid=0, cast=0, h=.6),
            'well_front': dict(w=1.8306, a=(.4192, .8667), m='stone', lum=.2904, sat=.65, cut=4, solid=0, cast=0, h=.6),
            'window_front': dict(w=4.085, a=(.59, .985), m='wood', lum=.22, sat=.6, cut=0, solid=0, cast=.2, h=3.0),
            'window_room': dict(w=1.68, a=(.5, 1), m='stone', lum=.13, sat=.5, cut=0, solid=0, cast=0, h=1.1, hang=True),
            'plough': dict(w=3.037, a=(.4896, .6989), m='wood', lum=.215, sat=.62, cut=0, solid=.3, cast=.1, h=.9, base=[(.0, .46), (.284, .60), (.746, .87), (1, .998)]),
            'yoke': dict(w=1.4222, a=(.5013, .4793), m='wood', lum=.26, sat=.6, cut=0, solid=0, cast=0, h=.15, flat=True),
            'furrow': dict(w=1.9148, a=(.5019, .4816), m='stone', lum=.235, sat=.62, cut=0, solid=0, cast=0, h=.05, flat=True),
            'furrow_b': dict(w=1.9148, a=(.5019, .4816), m='stone', lum=.235, sat=.62, cut=0, solid=0, cast=0, h=.05, flat=True),
            'crock': dict(w=.8481, a=(.5022, .56), m='stone', lum=.24, sat=.72, cut=0, solid=0, cast=0, h=.25),
            'crock_empty': dict(w=.8333, a=(.5111, .56), m='stone', lum=.225, sat=.72, cut=0, solid=0, cast=0, h=.25),
            'cart_over': dict(w=2.8556, a=(.4319, .7949), m='wood', lum=.215, sat=.62, cut=0, solid=.6, cast=.4, h=1.45, base=[(.0, .82), (.08, .975), (.68, .77), (1, .56)]),
            'loft': dict(w=3.7222, a=(.4512, .7244), m='wood', lum=.265, sat=.66, cut=0, solid=.8, cast=.3, h=3.1, base=[(.0, .67), (.04, .70), (.215, .915), (.863, .756), (1, .72)]),
            'fire_tub': dict(w=.9148, a=(.5, .7424), m='iron', lum=.17, sat=.8, cut=0, solid=.42, cast=0, h=.4),
        }),
    'falaises': dict(
        tiles={'sea': dict(of='sea', period=512, lum=.34, sat=.4, contrast=1.25)},
        sheets={'cliffs': (4, 3, ['drywall', 'hawthorn', 'ropeposts', 'firebasket', 'spyglass', None, None, None, 'shelter', 'rock_steps', 'menhir', 'heather']),
                'stake': (1, 1, ['rope_stake']), 'rope': (1, 1, ['rope_down']),              # the end that goes over the edge, and what hangs from it
                'chapel': (3, 1, ['plaques', 'plaques_b', 'plaques_new']), 'coats': (2, 2, ['coat_stone', 'coat_stone_b', 'coat_stone_c', 'coat_stone_d']),
                'outline': (1, 1, ['man_outline']), 'cairn': (1, 1, ['cairn_high'])},                                            # the small one of the forest, as many hands would have made it
        items={
            'drywall': dict(w=3.2, a=(.5, .74), m='stone', lum=.27, sat=.55, cut=4, solid=.3, cast=.3, h=.9, base=[(.0, .93), (.1, .99), (.98, .46)]),
            'hawthorn': dict(w=3.1, a=(.17, .965), m='bark', lum=.2, sat=.5, cut=2, solid=.2, cast=.2, h=2.9, sway=.35),
            'ropeposts': dict(w=2.9, a=(.48, .73), m='wood', lum=.25, sat=.55, cut=2, solid=.1, cast=.0, h=1, base=[(.0, .44), (.08, .47), (.48, .73), (.9, .99), (1, .99)]),
            'firebasket': dict(w=.8, a=(.5, .95), m='iron', lum=.21, sat=.55, cut=3, solid=.26, cast=.14, h=2.3),
            'spyglass': dict(w=.98, a=(.5, .86), m='iron', lum=.24, sat=.42, cut=3, solid=.26, cast=.1, h=1.8),
            'rope_stake': dict(w=1.29, a=(.64, .96), m='wood', lum=.25, sat=.55, cut=2, solid=.14, cast=.1, h=1.2),
            'rope_down': dict(w=.105, a=(.5, 0), m='cloth', lum=.27, sat=.5, cut=1, solid=0, cast=0, h=.3, hang=True, sway=2.6),
            'plaques': dict(w=1.73, a=(.5, 1), m='wood', lum=.21, sat=.5, cut=3, solid=0, cast=0, h=1.5, hang=True),
            'plaques_b': dict(w=1.71, a=(.5, 1), m='wood', lum=.21, sat=.5, cut=3, solid=0, cast=0, h=1.5, hang=True),
            'plaques_new': dict(w=1.68, a=(.5, 1), m='wood', lum=.33, sat=.55, cut=3, solid=0, cast=0, h=1.6, hang=True),
            'coat_stone': dict(w=.62, a=(.5, .62), m='cloth', lum=.24, sat=.6, cut=2, solid=0, cast=0, h=.25),
            'coat_stone_b': dict(w=.62, a=(.5, .62), m='cloth', lum=.24, sat=.6, cut=2, solid=0, cast=0, h=.25),
            'coat_stone_c': dict(w=.62, a=(.5, .62), m='cloth', lum=.24, sat=.6, cut=2, solid=0, cast=0, h=.25),
            'coat_stone_d': dict(w=.62, a=(.5, .62), m='cloth', lum=.24, sat=.6, cut=2, solid=0, cast=0, h=.25),
            'man_outline': dict(w=1.43, a=(.5, .5), m='cloth', lum=.205, sat=.75, cut=1, solid=0, cast=0, h=.05, flat=True),
            'cairn_high': dict(w=2.25, a=(.48, .8), m='stone', lum=.26, sat=.5, cut=3, solid=.36, cast=.5, h=1.6),
            'shelter': dict(w=4.3, a=(.475, .995), m='stone', lum=.27, sat=.5, cut=4, solid=.15, cast=.25, h=1.7, base=[(.0, .73), (.475, .995), (1, .70)]),
            'rock_steps': dict(w=2.8, a=(.52, .93), m='stone', lum=.2, sat=.45, cut=4, solid=.9, cast=.7, h=2.2, base=[(.0, .70), (.55, .97), (1, .74)]),
            'menhir': dict(w=1.35, a=(.5, .93), m='stone', lum=.24, sat=.5, cut=4, solid=.5, cast=.45, h=2.8),
            'heather': dict(w=1.6, a=(.52, .82), m='leaf', lum=.22, sat=.42, cut=1, solid=0, cast=0, h=.5, sway=.5),
        }),
    # The great hall of the castle of the scholars (src/world/salle.js): a picture of its own, that nobody loads before he goes in. sway below 0: they breathe.
    'erudits': dict(
        sheets={'scholars_sit': (3, 2, ['reader', 'warmer', 'learner', 'writer', 'sleeper', 'drinker']), 'master': (2, 2, ['master', 'master_looks', 'master_gives', 'master_bows']),
                'books': (4, 2, ['bookcase', 'bookcase_b', 'bookshelf', 'books_high', 'books_low', 'scrolls', 'book_stand', 'ladder_up']),
                'furniture': (3, 2, ['table_books', 'bench_oak', 'candle_stand', 'desk', 'mat', 'table_tea']), 'stones': (2, 2, ['hearth_round', 'pillar', 'window_pale', None])},
        items={
            'reader': dict(w=.92, a=(.48, .93), m='cloth', lum=.33, sat=.75, cut=2, solid=.36, cast=.2, h=1.25, sway=-1),
            'warmer': dict(w=1.0, a=(.42, .88), m='cloth', lum=.29, sat=.75, cut=2, solid=.36, cast=.2, h=1.25, sway=-1),
            'learner': dict(w=.88, a=(.46, .86), m='cloth', lum=.33, sat=.75, cut=2, solid=.36, cast=.15, h=.85, sway=-1),
            'writer': dict(w=1.36, a=(.52, .84), m='cloth', lum=.29, sat=.75, cut=2, solid=.5, cast=.2, h=1.2, sway=-1),
            'sleeper': dict(w=1.0, a=(.48, .9), m='cloth', lum=.29, sat=.75, cut=2, solid=.38, cast=.2, h=1.3, sway=-1),
            'drinker': dict(w=.95, a=(.55, .88), m='cloth', lum=.29, sat=.75, cut=2, solid=.36, cast=.15, h=.85, sway=-1),
            **{k: dict(w=1.12, a=(.52, .88), m='cloth', lum=.36, sat=.8, cut=2, solid=.42, cast=.25, h=1.25, sway=-1) for k in ('master', 'master_looks', 'master_gives', 'master_bows')},
            'bookcase': dict(w=1.62, a=(.5, 1), m='wood', lum=.25, sat=.75, cut=3, solid=0, cast=0, h=2.7, hang=True),
            'bookcase_b': dict(w=1.62, a=(.5, 1), m='wood', lum=.25, sat=.75, cut=3, solid=0, cast=0, h=2.7, hang=True),
            'bookshelf': dict(w=1.6, a=(.5, .97), m='wood', lum=.25, sat=.75, cut=3, solid=.3, cast=.2, h=1.1),
            'books_high': dict(w=.66, a=(.5, .88), m='wood', lum=.28, sat=.75, cut=2, solid=.26, cast=.15, h=.9),
            'books_low': dict(w=.6, a=(.5, .82), m='wood', lum=.32, sat=.75, cut=2, solid=0, cast=0, h=.45),
            'scrolls': dict(w=.62, a=(.5, .86), m='wood', lum=.34, sat=.75, cut=2, solid=.22, cast=.12, h=.7),
            'book_stand': dict(w=.98, a=(.5, .9), m='wood', lum=.31, sat=.75, cut=2, solid=.34, cast=.2, h=1.25),
            'ladder_up': dict(w=1.05, a=(.5, .9), m='wood', lum=.26, sat=.7, cut=2, solid=.3, cast=.08, h=2.2),
            'table_books': dict(w=2.3, a=(.5, .7), m='wood', lum=.28, sat=.75, cut=3, solid=.5, cast=.25, h=.85),
            'bench_oak': dict(w=1.85, a=(.5, .72), m='wood', lum=.27, sat=.75, cut=3, solid=.3, cast=.1, h=.5),
            'candle_stand': dict(w=.85, a=(.5, .93), m='iron', lum=.3, sat=.7, cut=2, solid=.2, cast=.08, h=1.75, fire=[[0, 1.86], [-.19, 1.73], [.19, 1.73], [-.33, 1.55], [.34, 1.57], [-.14, 1.49], [.15, 1.49]]),
            'desk': dict(w=1.2, a=(.45, .8), m='wood', lum=.28, sat=.75, cut=3, solid=.45, cast=.2, h=1.0),
            'mat': dict(w=1.75, a=(.5, .6), m='cloth', lum=.29, sat=.65, cut=2, solid=0, cast=0, h=.15),
            'table_tea': dict(w=1.1, a=(.5, .72), m='wood', lum=.28, sat=.75, cut=3, solid=.4, cast=.1, h=.55),
            'hearth_round': dict(w=2.5, a=(.5, .52), m='stone', lum=.33, sat=.6, cut=3, solid=1.2, cast=0, h=.5),
            'pillar': dict(w=.98, a=(.5, .955), m='stone', lum=.36, sat=.6, cut=3, solid=.42, cast=.4, h=3.6),
            'window_pale': dict(w=1.5, a=(.5, 1), m='stone', lum=.42, sat=.6, cut=3, solid=0, cast=0, h=2.6, hang=True),
        }),
    'crypte': dict(
        sheets={'crypt': (4, 3, ['bier', 'coffin_open', 'gisant', 'bone_stack', 'urns', 'shroud_bench', 'grave_gate', 'wax_altar', 'root_mass', 'vault_pillar', 'slab_pushed', 'spade_lantern']),
                'black_bones': (2, 1, ['bones_black', 'skull_black']), 'lid_worn': (1, 1, ['lid_worn']),                       # made out of the others: bone that has turned, a lid seen from below,
                **{n: (1, 1, [n]) for n in ('bricked', 'bricked_open', 'pit', 'pit_full', 'pit_left', 'dug')}},                # a small door walled up, then not; a tomb without its slab, the same full of earth, and once somebody has come out of it; what somebody digs beside him
        items={
            'bier': dict(w=1.95, a=(.42, .92), m='wood', lum=.23, sat=.5, cut=3, solid=.3, cast=.3, h=1.0, base=[(.0, .85), (.35, .995), (1, .72)]),
            'coffin_open': dict(w=2.3, a=(.42, .86), m='wood', lum=.23, sat=.5, cut=3, solid=.34, cast=.2, h=.5, base=[(.0, .64), (.4, 1), (1, .5)]),
            'gisant': dict(w=2.6, a=(.42, .9), m='stone', lum=.27, sat=.45, cut=4, solid=.42, cast=.45, h=1.1, base=[(.0, .77), (.34, .995), (1, .55)]),
            'bone_stack': dict(w=1.35, a=(.48, .88), m='bone', lum=.29, sat=.5, cut=3, solid=.5, cast=.4, h=1.0, base=[(.0, .73), (.42, .99), (1, .67)]),
            'urns': dict(w=1.1, a=(.52, .9), m='stone', lum=.22, sat=.5, cut=3, solid=.4, cast=.3, h=.95),
            'shroud_bench': dict(w=2.1, a=(.42, .88), m='stone', lum=.27, sat=.45, cut=3, solid=.34, cast=.25, h=.8, base=[(.03, .75), (.3, .99), (.95, .56)]),
            'grave_gate': dict(w=2.75, a=(.5, .78), m='iron', lum=.22, sat=.5, cut=3, solid=.14, cast=.06, h=2.1, base=[(.0, .47), (.1, .6), (.72, .9), (1, 1)]),
            'wax_altar': dict(w=1.3, a=(.5, .93), m='wax', lum=.33, sat=.5, cut=3, solid=.48, cast=.4, h=1.2),
            'root_mass': dict(w=2.7, a=(.5, .84), m='bark', lum=.2, sat=.45, cut=2, solid=.62, cast=.4, h=2.0),
            'vault_pillar': dict(w=1.36, a=(.345, .955), m='stone', lum=.27, sat=.45, cut=4, solid=.3, cast=.34, h=2.6),
            'slab_pushed': dict(w=2.55, a=(.46, .74), m='stone', lum=.26, sat=.45, cut=4, solid=.4, cast=.12, h=.45, base=[(.0, .65), (.4, 1), (1, .42)]),
            'spade_lantern': dict(w=1.7, a=(.5, .86), m='iron', lum=.22, sat=.5, cut=2, solid=.3, cast=.0, h=1.0, fire=[[.36, .36]]),
            'bones_black': dict(w=.8, a=(.5, .55), m='bone', lum=.1, sat=.5, cut=2, solid=0, cast=0, h=.1, flat=True),
            'skull_black': dict(w=.68, a=(.5, .6), m='bone', lum=.1, sat=.5, cut=2, solid=0, cast=0, h=.1, flat=True),
            'lid_worn': dict(w=1.85, a=(.5, .55), m='stone', lum=.29, sat=.4, cut=3, solid=0, cast=0, h=.15, flat=True),
            'bricked': dict(w=.9, a=(.5, .985), m='stone', lum=.3, sat=.5, cut=1, solid=0, cast=0, h=2.15),
            'bricked_open': dict(w=.9, a=(.5, .905), m='stone', lum=.13, sat=.5, cut=1, solid=0, cast=0, h=2.15),
            **{n: dict(w=2.64, a=(.5, .49), m='stone', lum=l, sat=.45, cut=3, solid=.46, cast=0, h=.1, flat=True) for n, l in (('pit', .22), ('pit_full', .33), ('pit_left', .22))},
            'dug': dict(w=1.5, a=(.5, .62), m='stone', lum=.19, sat=.6, cut=2, solid=0, cast=0, h=.1, flat=True),
        }),
    'cavernes': dict(
        sheets={'cave': (4, 3, ['stalagmites', None, 'rock_basin', 'pit_prop', 'pit_prop_b', 'ore_cart', 'shaft_winch', 'pickaxes', None, 'wet_rocks', 'planks', None]),
                **{n: (1, 1, [n]) for n in ('limestone_tall', 'cone_a', 'cone_b', 'cone_c', 'stone_woman', 'rock_hole', 'nail_marks', 'panels', 'panel_burnt', 'rails')}, 'steps_dry': (1, 1, ['steps_dry'])},      # made out of the others: a column that goes up into the dark, single stalagmites, somebody whom the stone has covered, a hole broken from behind, what nails leave, the wood of a choir, a track without its cart
        items={
            'stalagmites': dict(w=1.75, a=(.46, .82), m='wet', lum=.27, sat=.55, cut=3, solid=.56, cast=.42, h=2.0, base=[(.0, .82), (.42, .985), (1, .84)]),
            'limestone_tall': dict(w=1.4, a=(.49, .87), m='wet', lum=.26, sat=.55, cut=2, solid=.44, cast=.42, h=3.2),
            'rock_basin': dict(w=2.0, a=(.5, .76), m='wet', lum=.27, sat=.5, cut=3, solid=.72, cast=.34, h=1.5, base=[(.0, .74), (.12, .8), (.2, .94), (.4, .995), (.82, .93), (.9, .78), (1, .73)]),
            'pit_prop': dict(w=2.0, a=(.5, .86), m='wood', lum=.2, sat=.5, cut=3, solid=0, cast=0, h=2.5, base=[(.0, .74), (.24, .75), (.7, .99), (1, 1)]),
            'pit_prop_b': dict(w=2.4, a=(.5, .84), m='wood', lum=.2, sat=.5, cut=3, solid=.5, cast=.3, h=1.9, base=[(.0, .78), (.14, .9), (.4, .95), (1, .9)]),
            'ore_cart': dict(w=2.15, a=(.45, .80), m='iron', lum=.2, sat=.45, cut=3, solid=.62, cast=.5, h=1.35, base=[(.0, .78), (.25, .985), (.5, .9), (1, .62)]),
            'shaft_winch': dict(w=2.05, a=(.5, .74), m='wood', lum=.21, sat=.5, cut=3, solid=.86, cast=.3, h=1.8, base=[(.0, .73), (.4, .93), (.55, .985), (1, .76)]),
            'pickaxes': dict(w=2.3, a=(.5, .80), m='stone', lum=.24, sat=.45, cut=3, solid=.72, cast=.6, h=1.5, base=[(.0, .66), (.3, .87), (.56, .985), (.9, .97), (1, .75)]),
            'wet_rocks': dict(w=2.2, a=(.5, .72), m='wet', lum=.24, sat=.45, cut=3, solid=.78, cast=.55, h=1.3, base=[(.0, .64), (.1, .84), (.4, .985), (.8, .96), (1, .7)]),
            'planks': dict(w=2.7, a=(.5, .56), m='wood', lum=.21, sat=.5, cut=3, solid=0, cast=0, h=.2, flat=True),
            'cone_a': dict(w=.46, a=(.5, .86), m='wet', lum=.27, sat=.55, cut=2, solid=.17, cast=.15, h=.85),
            'cone_b': dict(w=.4, a=(.5, .88), m='wet', lum=.25, sat=.55, cut=2, solid=.15, cast=.13, h=.95),
            'cone_c': dict(w=.62, a=(.5, .84), m='wet', lum=.27, sat=.55, cut=2, solid=.2, cast=.17, h=1.0),
            'stone_woman': dict(w=1.24, a=(.52, .85), m='wet', lum=.31, sat=.5, cut=3, solid=.42, cast=.36, h=1.5),
            'rock_hole': dict(w=1.9, a=(.5, .845), m='stone', lum=.17, sat=.45, cut=2, solid=0, cast=0, h=1.7),
            'steps_dry': dict(w=3.4, a=(.5, .998), m='wet', lum=.27, sat=.5, cut=1, solid=0, cast=0, h=6.2),                                          # env_steps.py; the rest of the flight is under the water
            'nail_marks': dict(w=.72, a=(.5, .985), m='stone', lum=.3, sat=.6, cut=0, solid=0, cast=0, h=1.4),
            'panels': dict(w=1.5, a=(.5, .55), m='wood', lum=.19, sat=.5, cut=2, solid=.5, cast=0, h=.3, flat=True),
            'panel_burnt': dict(w=.8, a=(.5, .6), m='wood', lum=.19, sat=.5, cut=2, solid=0, cast=0, h=.1, flat=True),
            'rails': dict(w=3.0, a=(.5, .52), m='iron', lum=.2, sat=.45, cut=2, solid=0, cast=0, h=.1, flat=True),
        }),
    'greve': dict(
        sheets={'shore_b': (3, 4, ['anchor', 'bell_sunk', 'driftwood', 'nets', 'pots_wicker', 'weed_rocks', 'tide_pool', 'mast_down', 'moorings', None, None, 'rope_coil']),
                'hulls': (2, 2, ['boat_dry', 'ribs', 'boat_down', 'jetty']),
                'shore2_b': (3, 4, ['boat_lamps', 'sea_chest', 'net_heap', 'tide_line', 'anchor_chain', 'shells', None, None, None, 'dune_grass', 'cask_sunk', None]),
                **{n: (1, 1, [n]) for n in ('oar_a', 'oar_b', 'oar_c', 'oar_d', 'oar_e', 'fish_a', 'fish_b', 'fish_bones', 'boat_hollow')}},      # every oar has its own cap; a few fish that lie by themselves; what is under a boat
        items={
            'anchor': dict(w=2.0, a=(.4, .86), m='iron', lum=.17, sat=.5, cut=3, solid=.55, cast=.4, h=1.5, base=[(.0, .74), (.1, .92), (.55, .92), (.75, .985), (1, .72)]),
            'bell_sunk': dict(w=1.45, a=(.52, .86), m='iron', lum=.16, sat=.45, cut=3, solid=.5, cast=.4, h=1.2),
            'driftwood': dict(w=2.3, a=(.5, .82), m='bark', lum=.3, sat=.4, cut=3, solid=.6, cast=.3, h=1.1, base=[(.0, .92), (.12, .95), (.5, .76), (.8, .985), (1, .84)]),
            'nets': dict(w=3.5, a=(.5, .92), m='wood', lum=.2, sat=.5, cut=2, solid=0, cast=0, h=2.1, base=[(.0, .94), (.14, .935), (.42, .8), (.62, .8), (.92, .935), (1, .96)]),
            'pots_wicker': dict(w=1.6, a=(.5, .84), m='wood', lum=.21, sat=.5, cut=3, solid=.62, cast=.45, h=1.1, base=[(.0, .82), (.35, .86), (.6, .985), (1, .8)]),
            'weed_rocks': dict(w=2.4, a=(.5, .8), m='wet', lum=.17, sat=.5, cut=3, solid=.86, cast=.6, h=1.5, base=[(.0, .72), (.12, .86), (.5, .985), (.88, .94), (1, .7)]),
            'tide_pool': dict(w=2.7, a=(.5, .74), m='wet', lum=.18, sat=.5, cut=3, solid=.95, cast=.4, h=.7, base=[(.0, .66), (.15, .86), (.5, .985), (.85, .92), (1, .62)]),
            'mast_down': dict(w=4.2, a=(.45, .62), m='wood', lum=.21, sat=.5, cut=2, solid=0, cast=0, h=.3, flat=True),
            'moorings': dict(w=2.9, a=(.45, .86), m='wood', lum=.2, sat=.5, cut=3, solid=0, cast=0, h=1.6, base=[(.0, .985), (.26, .98), (.36, .81), (.5, .81), (.58, .68), (.78, .68), (.84, .56), (1, .56)]),
            'rope_coil': dict(w=.92, a=(.5, .74), m='cloth', lum=.23, sat=.5, cut=3, solid=0, cast=.2, h=.25, flat=True),
            'boat_dry': dict(w=4.5, a=(.42, .82), m='wood', lum=.19, sat=.45, cut=3, solid=0, cast=0, h=1.7, base=[(.0, .72), (.1, .93), (.22, .985), (.55, .82), (.9, .56), (1, .38)]),
            'ribs': dict(w=5.4, a=(.42, .84), m='wood', lum=.18, sat=.45, cut=3, solid=0, cast=0, h=2.2, base=[(.0, .72), (.1, .93), (.22, .985), (.55, .82), (.9, .5), (1, .34)]),
            'boat_down': dict(w=3.9, a=(.45, .86), m='wood', lum=.19, sat=.45, cut=3, solid=0, cast=0, h=1.25, base=[(.0, .985), (.06, .985), (.3, .92), (.6, .77), (.85, .56), (1, .4)]),
            'boat_hollow': dict(w=3.450, a=(0.3905, 0.9133), m='wood', lum=.035, sat=.4, cut=0, solid=0, cast=0, h=.3, base=[(0.000, 0.936), (0.250, 0.865), (0.550, 0.722), (0.820, 0.508), (1.000, 0.329)]),      # the dark under boat_down, which hides it until somebody lifts it. What is under its line lies on the ground
            'jetty': dict(w=4.9, a=(.38, .97), m='wood', lum=.2, sat=.45, cut=3, solid=0, cast=0, h=3.0, base=[(.0, .82), (.1, .82), (.3, .97), (.44, .985), (.62, .82), (.7, .82), (.9, .66), (1, .62)]),
            'boat_lamps': dict(w=4.1, a=(.42, .82), m='wood', lum=.19, sat=.45, cut=3, solid=0, cast=0, h=1.5, base=[(.0, .72), (.1, .93), (.22, .985), (.55, .82), (.9, .56), (1, .38)]),
            'sea_chest': dict(w=1.02, a=(.5, .82), m='wood', lum=.2, sat=.5, cut=2, solid=.42, cast=.3, h=.95, base=[(.0, .8), (.62, .99), (.9, .92), (1, .62)]),
            'net_heap': dict(w=1.9, a=(.5, .72), m='cloth', lum=.2, sat=.5, cut=2, solid=.6, cast=.25, h=.7, base=[(.0, .66), (.25, .84), (.5, .985), (.8, .9), (1, .62)]),
            'tide_line': dict(w=2.5, a=(.5, .52), m='leaf', lum=.16, sat=.5, cut=2, solid=0, cast=0, h=.1, flat=True),
            'anchor_chain': dict(w=2.3, a=(.5, .52), m='iron', lum=.17, sat=.5, cut=2, solid=0, cast=0, h=.1, flat=True),
            'shells': dict(w=.95, a=(.5, .52), m='bone', lum=.34, sat=.4, cut=2, solid=0, cast=0, h=.05, flat=True),
            'dune_grass': dict(w=1.05, a=(.42, .9), m='leaf', lum=.24, sat=.5, cut=2, solid=0, cast=.1, h=1.0, sway=.5),
            'cask_sunk': dict(w=.86, a=(.5, .88), m='wood', lum=.2, sat=.5, cut=3, solid=.36, cast=.3, h=.8),
            **{f'oar_{k}': dict(w=w, a=(x, .975), m='wood', lum=.22, sat=.55, cut=2, solid=.09, cast=.1, h=2.1) for k, w, x in (('a', .50, .68), ('b', .39, .68), ('c', .35, .3), ('d', .43, .28), ('e', .55, .24))},
            'fish_a': dict(w=.46, a=(.5, .55), m='wet', lum=.36, sat=.5, cut=1, solid=0, cast=0, h=.05, flat=True),
            'fish_b': dict(w=.32, a=(.5, .55), m='wet', lum=.34, sat=.5, cut=1, solid=0, cast=0, h=.05, flat=True),
            'fish_bones': dict(w=.46, a=(.5, .55), m='bone', lum=.32, sat=.5, cut=0, solid=0, cast=0, h=.05, flat=True),
        }),
    # The last camp: an army that has lost. The canvas was painted torn, and is brought down to what the night leaves of white.
    'camp': dict(
        sheets={'camp_bits': (4, 3, ['spears', 'arrows', 'mantlet', 'banner_tall', 'cot', 'table_tools', 'wheel_off', 'arrow_rack', 'shields', 'drum', 'arrow_barrel', 'bandage_post']),
                'tents': (2, 2, ['tent_square', 'tent_round', 'tent_shut', 'tent_long']), 'tents2': (2, 2, ['tent_small', 'tent_torn', 'spiked_log', 'stake_row']),
                'trebuchet': (1, 1, ['trebuchet']), 'cart': (1, 1, ['cart_dead']), 'cart_flap': (1, 1, ['cart_flap'])},
        items={
            'spears': dict(w=1.6, a=(.62, .97), m='wood', lum=.24, sat=.5, keep=.2, cut=0, solid=0, cast=.1, h=2.0),
            'arrows': dict(w=.4, a=(.5, .975), m='wood', lum=.25, sat=.4, keep=.2, cut=0, solid=0, cast=.05, h=.85),
            'mantlet': dict(w=1.65, a=(.45, .93), m='wood', lum=.21, sat=.55, cut=3, solid=.6, cast=.45, h=1.9, base=[(.0, .82), (.28, .985), (.6, .86), (1, .8)]),
            'banner_tall': dict(w=1.25, a=(.47, .99), m='cloth', lum=.17, sat=.62, cut=2, solid=.12, cast=.12, h=2.9, sway=.5),
            'cot': dict(w=2.05, a=(.5, .84), m='cloth', lum=.24, sat=.5, cut=2, solid=.5, cast=.2, h=.6, base=[(.0, .62), (.55, .985), (1, .72)]),
            'table_tools': dict(w=1.6, a=(.5, .86), m='wood', lum=.25, sat=.5, cut=2, solid=.5, cast=.25, h=.95, base=[(.0, .72), (.62, .985), (1, .78)]),
            'wheel_off': dict(w=1.15, a=(.5, .97), m='wood', lum=.21, sat=.55, cut=3, solid=.3, cast=.2, h=1.2),
            'arrow_rack': dict(w=1.05, a=(.5, .97), m='wood', lum=.22, sat=.45, keep=.2, cut=0, solid=0, cast=.12, h=1.1),
            'shields': dict(w=1.35, a=(.5, .86), m='iron', lum=.17, sat=.45, cut=2, solid=.5, cast=.3, h=.7),
            'drum': dict(w=.85, a=(.5, .88), m='wood', lum=.22, sat=.5, cut=2, solid=.4, cast=.3, h=.9),
            'arrow_barrel': dict(w=.78, a=(.5, .92), m='wood', lum=.21, sat=.5, cut=3, solid=.38, cast=.3, h=1.1),
            'bandage_post': dict(w=.36, a=(.62, .985), m='wood', lum=.3, sat=.45, cut=2, solid=.1, cast=.05, h=1.5),
            'tent_square': dict(w=5.0, a=(.44, .985), m='cloth', lum=.215, sat=.42, contrast=.72, cut=3, solid=.15, cast=.25, h=2.6, base=[(.03, .68), (.44, .985), (.89, .7)]),
            'tent_round': dict(w=5.0, a=(.5, .985), m='cloth', lum=.21, sat=.42, contrast=.72, cut=3, solid=.15, cast=.25, h=2.6, base=[(.06, .72), (.28, .93), (.5, .985), (.72, .94), (.92, .72)]),
            'tent_shut': dict(w=4.8, a=(.44, .985), m='cloth', lum=.2, sat=.42, contrast=.72, cut=3, solid=.15, cast=.25, h=2.4, base=[(.05, .7), (.44, .985), (.88, .72)]),
            'tent_long': dict(w=5.0, a=(.41, .985), m='cloth', lum=.2, sat=.42, contrast=.72, cut=3, solid=.15, cast=.25, h=2.2, base=[(.05, .76), (.41, .985), (.9, .72)]),
            'tent_small': dict(w=3.6, a=(.36, .97), m='cloth', lum=.19, sat=.42, contrast=.72, cut=3, solid=.15, cast=.25, h=1.9, base=[(.0, .72), (.36, .97), (1, .72)]),
            'tent_torn': dict(w=4.4, a=(.51, .975), m='cloth', lum=.2, sat=.42, contrast=.72, cut=3, solid=.12, cast=.1, h=2.1, base=[(.0, .62), (.05, .61), (.51, .975), (1, .72)]),
            'spiked_log': dict(w=2.7, a=(.5, .7), m='wood', lum=.2, sat=.5, cut=2, solid=.36, cast=.25, h=.9, base=[(.0, .92), (.15, .92), (.95, .5), (1, .48)]),
            'stake_row': dict(w=3.3, a=(.5, .8), m='wood', lum=.21, sat=.5, keep=.2, cut=0, solid=.3, cast=.1, h=1.7, base=[(.0, .74), (.2, .77), (.8, .93), (1, .9)]),
            'trebuchet': dict(w=5.2, a=(.56, .985), m='wood', lum=.19, sat=.5, cut=3, solid=.5, cast=.4, h=5.2, base=[(.0, .72), (.56, .985), (1, .8)]),
            'cart_dead': dict(w=4.4, a=(.42, .97), m='wood', lum=.2, sat=.5, cut=3, solid=.6, cast=.6, h=2.9, base=[(.0, .72), (.1, .8), (.4, .985), (.8, .76), (.95, .74), (1, .7)]),
            'cart_flap': dict(w=1.33, a=(.5, .985), m='cloth', lum=.17, sat=.45, cut=2, solid=0, cast=0, h=1.2),
        }),
    # The park of the nobles. What is straight there is the hedges, which are walls (data/biomes.js): these are what stands along them.
    'domaine': dict(
        sheets={'park_bits': (4, 3, ['basin', 'statue_hood', 'bench_stone', 'urn_reeds', None, None, 'kennel', 'lamp_iron', 'statue_hound', 'ladder_white', 'spear_rack', 'balustrade']),
                'park_gate': (1, 1, ['gate_park']), 'park_wall': (1, 1, ['wall_park']), 'hourglass': (1, 1, ['hourglass']),
                'hedges': (2, 2, [None, None, 'hedge_block', 'topiary']), 'manor_cut': (1, 1, ['manor']), 'lodge': (1, 1, ['lodge']), 'wardrobe': (3, 1, ['wardrobe_shut', 'wardrobe_ajar', 'wardrobe_open'])},
        items={
            'basin': dict(w=2.9, a=(.5, .8), m='stone', lum=.23, sat=.4, cut=3, solid=.95, cast=.5, h=1.0),
            'statue_hood': dict(w=.98, a=(.52, .955), m='stone', lum=.27, sat=.4, cut=3, solid=.42, cast=.4, h=2.4),
            'bench_stone': dict(w=1.95, a=(.5, .82), m='stone', lum=.25, sat=.4, cut=3, solid=.4, cast=.25, h=1.0, base=[(.0, .72), (.12, .72), (.68, .985), (1, .92)]),
            'urn_reeds': dict(w=.9, a=(.48, .95), m='stone', lum=.24, sat=.4, cut=3, solid=.36, cast=.35, h=1.9),
            'kennel': dict(w=2.1, a=(.58, .97), m='stone', lum=.22, sat=.4, cut=3, solid=.7, cast=.6, h=1.6, base=[(.0, .85), (.6, .985), (1, .74)]),
            'lamp_iron': dict(w=.72, a=(.5, .97), m='iron', lum=.15, sat=.4, cut=3, solid=.2, cast=.15, h=2.7, fire=[[0, 3.0]]),
            'statue_hound': dict(w=1.25, a=(.52, .93), m='stone', lum=.27, sat=.4, cut=3, solid=.5, cast=.4, h=1.8),
            'ladder_white': dict(w=.92, a=(.55, .96), m='wood', lum=.25, sat=.4, keep=.2, cut=0, solid=.3, cast=.1, h=2.2),
            'spear_rack': dict(w=1.5, a=(.5, .93), m='wood', lum=.21, sat=.5, keep=.2, cut=0, solid=.4, cast=.15, h=2.0),
            'balustrade': dict(w=1.15, a=(.52, .93), m='stone', lum=.24, sat=.4, cut=3, solid=.45, cast=.4, h=1.5),
            'gate_park': dict(w=3.7, a=(.5, .92), m='iron', lum=.18, sat=.4, keep=.2, cut=0, solid=.3, cast=.15, h=3.0, base=[(.0, .88), (.2, .9), (.8, .985), (1, .985)]),
            'wall_park': dict(w=2.75, a=(.5, .9), m='stone', lum=.22, sat=.4, cut=3, solid=.3, cast=.3, h=1.9, base=[(.0, .88), (1, .985)]),
            'hourglass': dict(w=.44, a=(.5, .95), m='iron', lum=.3, sat=.55, cut=1, solid=0, cast=0, h=.6),
            'hedge_block': dict(w=2.6, a=(.18, .985), m='leaf', lum=.135, sat=.36, cut=9, solid=.6, cast=.6, h=1.9, base=[(.0, .88), (.18, .985), (1, .78)]),
            'topiary': dict(w=1.5, a=(.52, .93), m='leaf', lum=.13, sat=.36, cut=9, solid=.55, cast=.5, h=2.7),
            'manor': dict(w=13.2, a=(.5, .985), m='stone', lum=.17, sat=.45, cut=3, solid=.3, cast=.3, h=6.4),
            'lodge': dict(w=5.2, a=(.5, .97), m='stone', lum=.17, sat=.45, cut=3, solid=.3, cast=.3, h=4.4),
            'wardrobe_shut': dict(w=1.32, a=(.5, .985), m='wood', lum=.17, sat=.55, cut=3, solid=0, cast=.3, h=2.7),
            'wardrobe_ajar': dict(w=1.42, a=(.5, .985), m='wood', lum=.17, sat=.55, cut=3, solid=0, cast=.3, h=2.7),
            'wardrobe_open': dict(w=1.82, a=(.58, .985), m='wood', lum=.18, sat=.55, cut=3, solid=0, cast=.3, h=2.7),
        }),
    # A town inside its walls. Its houses are higher than the streets are wide (tools/cut_loose.py for the pieces of these three lands).
    'ville': dict(
        sheets={**{n: (1, 1, [n]) for n in ('house_shut', 'house_lit', 'house_gallery', 'house_steps', 'house_shop', 'barricade', 'market_stall', 'street_steps', 'street_lamp', 'sign_boot', 'sacks', 'handcart', 'fountain', 'straw_box', 'gibbet', 'strongbox', 'pillory', 'shutters_down', 'block_high', 'gate_town', 'door_treasury', 'door_pawn', 'door_street')}, 'stack': (1, 1, ['stack']), 'burnt': (4, 3, [None] * 6 + ['pot'] + [None] * 5), **{n: (1, 1, [n]) for n in ('spears', 'wheel_off')}},      # and what these countries borrow from others
        items={
            'house_shut': dict(w=5.0, a=(0.5, 0.985), m='wood', lum=0.215, sat=0.5, cut=3, solid=0.15, cast=0.25, h=5, contrast=0.85, base=[(0.1, 0.86), (0.5, 0.985), (0.9, 0.86)]),
            'house_lit': dict(w=5.4, a=(0.51, 0.985), m='wood', lum=0.215, sat=0.55, cut=3, solid=0.15, cast=0.25, h=5, contrast=0.9, base=[(0.12, 0.87), (0.51, 0.985), (0.9, 0.87)]),
            'house_gallery': dict(w=5.2, a=(0.52, 0.985), m='wood', lum=0.21, sat=0.55, cut=3, solid=0.15, cast=0.25, h=5, contrast=0.9, base=[(0.1, 0.86), (0.52, 0.985), (0.9, 0.86)]),
            'house_steps': dict(w=5.0, a=(0.5, 0.985), m='wood', lum=0.21, sat=0.5, cut=3, solid=0.15, cast=0.25, h=5, contrast=0.85, base=[(0.1, 0.86), (0.5, 0.985), (0.9, 0.86)]),
            'house_shop': dict(w=5.6, a=(0.58, 0.985), m='wood', lum=0.21, sat=0.5, cut=3, solid=0.15, cast=0.25, h=4.4, contrast=0.85, base=[(0.18, 0.88), (0.58, 0.985), (0.9, 0.88)]),
            'barricade': dict(w=3.0, a=(0.5, 0.95), m='wood', lum=0.2, sat=0.5, cut=2, solid=0.5, cast=0.35, h=1.1, base=[(0.0, 0.7), (0.52, 0.97), (1, 0.68)]),
            'market_stall': dict(w=2.7, a=(0.45, 0.97), m='cloth', lum=0.215, sat=0.45, cut=3, solid=0.5, cast=0.3, h=2.3, contrast=0.8, base=[(0.0, 0.82), (0.42, 0.985), (0.95, 0.78)]),
            'street_steps': dict(w=2.2, a=(0.55, 0.93), m='stone', lum=0.24, sat=0.45, cut=3, solid=0.5, cast=0.4, h=1.2, base=[(0.0, 0.62), (0.6, 0.985), (1, 0.86)]),
            'street_lamp': dict(w=0.72, a=(0.45, 0.985), m='iron', lum=0.17, sat=0.5, cut=2, solid=0.18, cast=0.12, h=2.9, fire=[[0, 2.6]]),
            'sign_boot': dict(w=1.45, a=(0.36, 0.955), m='wood', lum=0.2, sat=0.5, cut=2, solid=0.14, cast=0.12, h=2.6),
            'sacks': dict(w=1.7, a=(0.5, 0.92), m='cloth', lum=0.22, sat=0.5, cut=3, solid=0.55, cast=0.4, h=1.1),
            'handcart': dict(w=2.3, a=(0.55, 0.78), m='wood', lum=0.2, sat=0.5, cut=2, solid=0.6, cast=0.35, h=1.2),
            'fountain': dict(w=2.7, a=(0.5, 0.84), m='stone', lum=0.23, sat=0.45, cut=3, solid=1.1, cast=0.45, h=1.5),
            'straw_box': dict(w=2.0, a=(0.52, 0.95), m='wood', lum=0.21, sat=0.5, cut=3, solid=0.5, cast=0.3, h=0.9, base=[(0.0, 0.66), (0.5, 0.985), (1, 0.7)]),
            'gibbet': dict(w=1.75, a=(0.43, 0.945), m='wood', lum=0.19, sat=0.5, cut=2, solid=0.16, cast=0.15, h=3),
            'strongbox': dict(w=1.25, a=(0.5, 0.93), m='iron', lum=0.17, sat=0.5, cut=2, solid=0.5, cast=0.35, h=0.8),
            'pillory': dict(w=1.35, a=(0.52, 0.94), m='wood', lum=0.2, sat=0.5, cut=2, solid=0.26, cast=0.2, h=2),
            'shutters_down': dict(w=2.2, a=(0.5, 0.93), m='wood', lum=0.2, sat=0.5, cut=3, solid=0.5, cast=0.35, h=1.1, base=[(0.0, 0.7), (0.5, 0.97), (1, 0.78)]),
            'block_high': dict(w=4.7, a=(0.5, 0.97), m='wood', lum=0.215, sat=0.5, cut=2, solid=0.4, cast=0.3, h=1.3, base=[(0.0, 0.86), (0.2, 0.97), (0.5, 0.97), (1, 0.76)]),
            'gate_town': dict(w=3.3, a=(0.5, 0.985), m='stone', lum=0.215, sat=0.5, cut=3, solid=0.3, cast=0.3, h=3.4, base=[(0, 0.985), (1, 0.985)]),
            'door_treasury': dict(w=2.3, a=(0.45, 0.985), m='stone', lum=0.2, sat=0.45, cut=3, solid=0, cast=0.3, h=2.7, hang=True),
            'door_pawn': dict(w=2.5, a=(0.5, 0.985), m='wood', lum=0.2, sat=0.5, cut=3, solid=0.3, cast=0.3, h=2.7, base=[(0, 0.985), (1, 0.985)]),
            'door_street': dict(w=1.2, a=(0.45, 0.985), m='wood', lum=0.19, sat=0.5, cut=2, solid=0, cast=0.2, h=2.1, base=[(0, 0.985), (1, 0.985)]),
            'pot': dict(w=1.05, a=(.5, .90), m='iron', lum=.22, sat=.6, cut=3, solid=.36, cast=.2, h=1.2),
            'stack': dict(w=.95, a=(.5, .9), m='stone', lum=.24, sat=.5, cut=2, solid=.42, cast=.3, h=1.5),
            'spears': dict(w=1.6, a=(.62, .97), m='wood', lum=.24, sat=.5, keep=.2, cut=0, solid=0, cast=.1, h=2.0),
            'wheel_off': dict(w=1.15, a=(.5, .97), m='wood', lum=.21, sat=.55, cut=3, solid=.3, cast=.2, h=1.2),
        }),
    # Where the iron of the kingdom was made.
    'forges': dict(
        sheets={n: (1, 1, [n]) for n in ('furnace_lit', 'furnace_cold', 'furnace_dead', 'bellows', 'mill_wheel', 'anvil_forge', 'charcoal', 'ingots', 'quench', 'coal_bin', 'hearth_lit', 'hearth_out', 'tool_rack', 'chain_hook', 'slag', 'crucible', 'coal_heap', 'coal_cart', 'valve', 'forge_giant')},
        items={
            'furnace_lit': dict(w=4.2, a=(0.47, 0.985), m='stone', lum=0.18, sat=0.62, cut=3, solid=0.15, cast=0.4, h=4.4, base=[(0.03, 0.84), (0.47, 0.985), (0.97, 0.85)]),
            'furnace_cold': dict(w=4.2, a=(0.48, 0.985), m='stone', lum=0.165, sat=0.4, cut=3, solid=0.15, cast=0.4, h=4.4, base=[(0.03, 0.84), (0.48, 0.985), (0.97, 0.85)]),
            'furnace_dead': dict(w=4.0, a=(0.5, 0.985), m='stone', lum=0.165, sat=0.4, cut=3, solid=0.15, cast=0.4, h=4.3, base=[(0.03, 0.84), (0.5, 0.985), (0.97, 0.85)]),
            'bellows': dict(w=2.0, a=(0.48, 0.96), m='wood', lum=0.19, sat=0.5, cut=2, solid=0.6, cast=0.35, h=1.9, base=[(0.0, 0.8), (0.48, 0.985), (1, 0.78)]),
            'mill_wheel': dict(w=4.0, a=(0.52, 0.97), m='wood', lum=0.19, sat=0.5, cut=2, solid=0.5, cast=0.3, h=3.8, base=[(0.0, 0.84), (0.52, 0.985), (1, 0.86)]),
            'anvil_forge': dict(w=1.25, a=(0.48, 0.93), m='iron', lum=0.18, sat=0.45, cut=2, solid=0.4, cast=0.3, h=0.95),
            'charcoal': dict(w=1.6, a=(0.55, 0.9), m='stone', lum=0.12, sat=0.4, cut=2, solid=0, cast=0.1, h=0.7),
            'ingots': dict(w=1.35, a=(0.5, 0.9), m='iron', lum=0.15, sat=0.4, cut=2, solid=0.5, cast=0.35, h=0.8),
            'quench': dict(w=1.5, a=(0.5, 0.9), m='stone', lum=0.19, sat=0.4, cut=3, solid=0.6, cast=0.35, h=1),
            'coal_bin': dict(w=1.7, a=(0.53, 0.92), m='stone', lum=0.14, sat=0.4, cut=3, solid=0.6, cast=0.35, h=0.8),
            'hearth_lit': dict(w=1.8, a=(0.48, 0.955), m='stone', lum=0.2, sat=0.7, cut=2, solid=0.15, cast=0.4, h=1.6, base=[(0.03, 0.8), (0.48, 0.985), (0.97, 0.8)], fire=[[0, 0.55]]),
            'hearth_out': dict(w=1.8, a=(0.5, 0.95), m='stone', lum=0.17, sat=0.5, cut=3, solid=0.6, cast=0.4, h=1, base=[(0.05, 0.72), (0.5, 0.985), (0.95, 0.74)]),
            'tool_rack': dict(w=1.7, a=(0.55, 0.9), m='wood', lum=0.19, sat=0.5, cut=1, solid=0.3, cast=0.15, h=1.6, base=[(0.0, 0.78), (0.65, 0.97), (1, 0.84)]),
            'chain_hook': dict(w=1.35, a=(0.72, 0.97), m='wood', lum=0.19, sat=0.5, cut=1, solid=0.16, cast=0.12, h=2.4),
            'slag': dict(w=1.6, a=(0.53, 0.92), m='stone', lum=0.14, sat=0.4, cut=3, solid=0.6, cast=0.4, h=1),
            'crucible': dict(w=1.5, a=(0.52, 0.93), m='iron', lum=0.17, sat=0.45, cut=2, solid=0.5, cast=0.35, h=1.2),
            'coal_heap': dict(w=1.7, a=(0.5, 0.8), m='stone', lum=0.115, sat=0.4, cut=2, solid=0, cast=0.1, h=0.5),
            'coal_cart': dict(w=2.4, a=(0.5, 0.9), m='wood', lum=0.18, sat=0.5, cut=2, solid=0.65, cast=0.4, h=1.2),
            'valve': dict(w=1.7, a=(0.5, 0.94), m='iron', lum=0.19, sat=0.4, cut=2, solid=0.55, cast=0.35, h=1.4),
            'forge_giant': dict(w=7.6, a=(0.5, 0.975), m='stone', lum=0.175, sat=0.5, cut=2, solid=0.3, cast=0.4, h=5.2, base=[(0, 0.95), (1, 0.95)]),
        }),
    # The abbey: what stands in it was made to last, and did.
    'abbaye': dict(
        sheets={**{n: (1, 1, [n]) for n in ('glass_blue', 'glass_red', 'glass_broken', 'glass_boarded', 'herb_bed', 'font', 'monk_bed', 'altar_stone', 'prayer_bench', 'book_desk', 'binder_table', 'apothecary', 'mortar_great', 'candelabra', 'well_cross', 'books_burnt', 'cloister', 'cloister_broken', 'bell_tower', 'cell_door')}, 'burnt': (4, 3, [None] * 6 + ['pot'] + [None] * 5), **{n: (1, 1, [n]) for n in ('panels', 'panel_burnt')}},      # and what these countries borrow from others
        items={
            'glass_blue': dict(w=1.75, a=(0.5, 0.985), m='stone', lum=0.24, sat=0.8, cut=2, solid=0, cast=0.2, h=4, base=[(0, 0.985), (1, 0.985)]),
            'glass_red': dict(w=1.8, a=(0.5, 0.985), m='stone', lum=0.24, sat=0.8, cut=2, solid=0, cast=0.2, h=4, base=[(0, 0.985), (1, 0.985)]),
            'glass_broken': dict(w=1.1, a=(0.5, 0.985), m='stone', lum=0.22, sat=0.6, cut=2, solid=0, cast=0.2, h=4, base=[(0, 0.985), (1, 0.985)]),
            'glass_boarded': dict(w=1.8, a=(0.5, 0.985), m='stone', lum=0.21, sat=0.55, cut=2, solid=0, cast=0.2, h=4, base=[(0, 0.985), (1, 0.985)]),
            'herb_bed': dict(w=2.3, a=(0.53, 0.94), m='leaf', lum=0.215, sat=0.6, cut=3, solid=0.5, cast=0.15, h=0.9, base=[(0.0, 0.66), (0.52, 0.985), (1, 0.74)]),
            'font': dict(w=1.35, a=(0.5, 0.93), m='stone', lum=0.24, sat=0.4, cut=3, solid=0.42, cast=0.35, h=1.3),
            'monk_bed': dict(w=2.3, a=(0.55, 0.9), m='cloth', lum=0.2, sat=0.45, cut=2, solid=0.5, cast=0.2, h=0.9, base=[(0.0, 0.62), (0.58, 0.985), (1, 0.78)]),
            'altar_stone': dict(w=1.8, a=(0.5, 0.94), m='stone', lum=0.23, sat=0.4, cut=3, solid=0.7, cast=0.4, h=1.2),
            'prayer_bench': dict(w=1.9, a=(0.3, 0.96), m='wood', lum=0.2, sat=0.5, cut=3, solid=0.32, cast=0.2, h=1, base=[(0.0, 0.92), (0.25, 0.985), (1, 0.72)]),
            'book_desk': dict(w=1.0, a=(0.47, 0.965), m='wood', lum=0.215, sat=0.5, cut=2, solid=0.3, cast=0.2, h=1.5),
            'binder_table': dict(w=1.5, a=(0.55, 0.95), m='wood', lum=0.21, sat=0.5, cut=3, solid=0.5, cast=0.3, h=1.5, base=[(0.0, 0.8), (0.55, 0.985), (1, 0.8)]),
            'apothecary': dict(w=1.7, a=(0.6, 0.95), m='wood', lum=0.21, sat=0.55, cut=3, solid=0.4, cast=0.35, h=1.7, base=[(0.0, 0.7), (0.6, 0.985), (1, 0.82)]),
            'mortar_great': dict(w=1.5, a=(0.5, 0.93), m='stone', lum=0.21, sat=0.4, cut=3, solid=0.55, cast=0.35, h=1.2),
            'candelabra': dict(w=0.8, a=(0.5, 0.96), m='iron', lum=0.22, sat=0.6, cut=1, solid=0.18, cast=0.08, h=1.9, fire=[[-0.28, 1.55], [0.01, 1.78], [0.3, 1.55]]),
            'well_cross': dict(w=2.1, a=(0.5, 0.9), m='stone', lum=0.215, sat=0.45, cut=3, solid=0.85, cast=0.4, h=1.8),
            'books_burnt': dict(w=1.2, a=(0.5, 0.85), m='cloth', lum=0.2, sat=0.5, cut=2, solid=0, cast=0.1, h=0.4),
            'cloister': dict(w=5.4, a=(0.5, 0.96), m='stone', lum=0.23, sat=0.4, cut=2, solid=0.2, cast=0.2, h=2.5, base=[(0, 0.96), (1, 0.96)]),
            'cloister_broken': dict(w=5.8, a=(0.5, 0.96), m='stone', lum=0.23, sat=0.4, cut=2, solid=0.2, cast=0.2, h=2.5, base=[(0, 0.96), (1, 0.96)]),
            'bell_tower': dict(w=6.0, a=(0.5, 0.97), m='stone', lum=0.21, sat=0.42, cut=2, solid=0.3, cast=0.4, h=6.6, base=[(0, 0.97), (1, 0.97)]),
            'cell_door': dict(w=4.2, a=(0.62, 0.975), m='stone', lum=0.22, sat=0.42, cut=2, solid=0.3, cast=0.3, h=3.2, base=[(0, 0.975), (1, 0.975)]),
            'pot': dict(w=1.05, a=(.5, .90), m='iron', lum=.22, sat=.6, cut=3, solid=.36, cast=.2, h=1.2),
            'panels': dict(w=1.5, a=(.5, .55), m='wood', lum=.19, sat=.5, cut=2, solid=.5, cast=0, h=.3, flat=True),
            'panel_burnt': dict(w=.8, a=(.5, .6), m='wood', lum=.19, sat=.5, cut=2, solid=0, cast=0, h=.1, flat=True),
        }),
}


def folds(it, w, h):
    """The strips of a long thing: [from x, to x, where it stands], in pixels of its picture."""
    line = np.array(it['base'], float) * (w, h)
    step = it.get('strip', .4) * E.PPM
    cuts = {0, w}
    for (x0, _), (x1, _) in zip(line[:-1], line[1:]):
        n = max(1, round((x1 - x0) / step))
        cuts |= {int(round(x0 + (x1 - x0) * i / n)) for i in range(n + 1)}
    cuts = [c for c in sorted(cuts) if c == 0 or c == w or step * .4 < c < w - step * .4]
    return [[a, b, round(float(np.interp((a + b) / 2, line[:, 0], line[:, 1])), 1)] for a, b in zip(cuts[:-1], cuts[1:])]


def tiles(land, raw, out):
    for name, t in land.get('tiles', {}).items():
        n = t['period']
        cut = int(round(n * 1.18))
        img = tile(load(os.path.join(raw, t['of'] + '.png'))[:cut, :cut, :3], over=(cut - n + .5) / cut)[:n, :n]
        print(f"{name}: {save_webp(os.path.join(out, name + '.webp'), tone(img, t['lum'], t['sat'], contrast=t['contrast']), 80) // 1024} KB")


def build(name, raw, out):
    land = LANDS[name]
    tiles(land, raw, out)
    data = {k: dict(h=it['h'], solid=it['solid'], cast=it['cast'], sway=it.get('sway', 0)) for k, it in land['items'].items()}
    E.SHEETS, E.ITEMS = land['sheets'], land['items']
    sprites = E.cut(raw)
    lost = [k for k in land['items'] if k not in sprites]
    if lost:
        sys.exit(f'{name}: not found in the sheets: {", ".join(lost)}')
    best = None
    for width in (1024, 1280, 1536, 2048):
        if width < max(v.shape[1] for v in sprites.values()) + 16:
            continue
        got = E.lay(sprites, land['items'], width, range(512, 3073, 64), data)
        if best is None or got[0].size < best[0].size:
            best = got
    col, nrm, props, used = best
    for k, p in props.items():
        if 'base' in land['items'][k]:
            p['folds'] = folds(land['items'][k], p['w'], p['h'])
    a = save_webp(os.path.join(out, name + '.webp'), col, 78, alpha_quality=60)
    b = save_webp(os.path.join(out, name + '_n.webp'), half_normal(nrm), 74)
    print(f'{name}: {len(sprites)} sprites in {col.shape[1]}x{col.shape[0]} ({used:.0%} used), {a // 1024} + {b // 1024} KB')
    return dict(w=col.shape[1], h=col.shape[0], props=props)


if __name__ == '__main__':
    raw, out, names = sys.argv[1], sys.argv[2], sys.argv[3:]
    path = os.path.join(out, 'env.json')
    env = json.load(open(path))
    for name in names or LANDS:
        env.setdefault('lands', {})[name] = build(name, raw, out)
    text = json.dumps(env, separators=(',', ':')).replace('},"', '},\n"')
    with open(path + '.part', 'w') as f:
        f.write(text)
    os.replace(path + '.part', path)
