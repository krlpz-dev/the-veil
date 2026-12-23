"""Writes <id>.anim.json and <id>.anim.bin for every character.

python3 -I tools/anims_build.py --src RAW_CLIPS --chars RIGGED_GLBS --out public/assets/chars [--only hero,frais]

A clip is {frames, loop, offset (in int16), root, marks, travel?, speed?, feet?, hands?}. Per frame: hips xyz (1/4096 m), then 24
quaternions xyzw (1/32767), local rotations in the order of `joints`. `travel` = metres moved forward since frame 0 (already taken
out of the hips). `feet` = frames where each foot is on the ground (first, last; may wrap).
"""
import argparse
import json
import os
import sys
import time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import anims_src
from anims_rig import *
from anims_hero import HERO
from anims_carry import CARRY, stow_table
from anims_wake import WAKE
from anims_use import USE
from anims_dead import FRAIS, FRAIS_F
from anims_old import ANCIEN
from anims_poor import GUEUX
from anims_giant import ABOMINATION
from anims_noble import NOBLE

CLIPS = {'hero': {**HERO, **CARRY, **WAKE, **USE}, 'frais': FRAIS, 'frais_f': FRAIS_F, 'gueux': GUEUX, 'ancien': ANCIEN, 'abomination': ABOMINATION, 'noble': NOBLE}

BODY = {'gueux': 'hero'}                                                         # the same bones as somebody else, moved otherwise


def write(path, data, mode):
    with open(path + '.tmp', mode) as f:
        f.write(data)
    os.replace(path + '.tmp', path)


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--src', required=True)
    p.add_argument('--chars', required=True)
    p.add_argument('--out', required=True)
    p.add_argument('--only', default='')
    a = p.parse_args()
    anims_src.ARGS.src = a.src
    grips = set_grips(os.path.join(a.out, 'chars.json'))
    for cid in (a.only.split(',') if a.only else CLIPS):
        t0 = time.time()
        who = BODY.get(cid, cid)
        sk = anims_src.rig(os.path.join(a.chars, who + '.glb'), cid, grips.get(who))
        made = {n: f(sk) for n, f in CLIPS[cid].items()}
        data, meta = quantise({n: o['clip'] for n, o in made.items()})
        clips = {}
        for n, o in made.items():
            c, (off, F) = o['clip'], meta[n]
            d = {'frames': F, 'loop': bool(o['loop']), 'offset': off, 'root': 'motion' if abs(c.travel).max() > 1e-4 else 'inplace',
                 'marks': {k: [round(x, 3) for x in v] if isinstance(v, list) else round(v, 3) for k, v in o['marks'].items()}}
            if d['root'] == 'motion':
                d['travel'] = [round(float(x), 3) for x in c.travel]
            if 'speed' in o:
                d['speed'] = round(float(o['speed']), 3)
            if 'hands' in o:
                d['hands'] = o['hands']
            if o.get('deep'):
                d['deep'] = True                                                 # goes under the ground
            w = o.get('windows')
            if w and all(np.isscalar(x[0]) for x in w.values()):
                d['feet'] = {s: [int(x[0]), int(x[1]) + (F if x[1] < x[0] else 0)] for s, x in w.items()}
            clips[n] = d
        own = {'stow': stow_table(sk)} if cid == 'hero' else {}                  # where his weapons sleep
        js = json.dumps({'fps': FPS, 'unit': 'int16', 'joints': JOINTS, 'clips': clips, **own}, separators=(',', ':'))
        write(os.path.join(a.out, cid + '.anim.bin'), data, 'wb')
        write(os.path.join(a.out, cid + '.anim.json'), js, 'w')
        print('%s: %d clips, %.0f KB, %.1f s' % (cid, len(clips), (len(data) + len(js)) / 1024, time.time() - t0))


if __name__ == '__main__':
    main()
