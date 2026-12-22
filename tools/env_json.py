#!/usr/bin/env python3
"""Joins the parts written by env_sprites, env_decals and env_grounds into env.json and moves the kit in place.
   python3 -I tools/env_json.py OUT_DIR public/assets/env"""
import json
import os
import shutil
import sys

src, dst = sys.argv[1], sys.argv[2]
part = lambda n: json.load(open(os.path.join(src, n + '.part.json')))
props, decals, grounds = part('props'), part('decals'), part('grounds')
env = dict(ppm=props['ppm'], props=props['props'], decals=decals, ground=grounds['ground'], walls=grounds['walls'],
           notes=dict(normals='R: right in the image, G: up in the image, 0.5 = flat, z rebuilt from xy',
                      ground_n='B: height, A: roughness', props_n='B: light through (thickness). No alpha channel.',
                      decals_n='B: roughness', fire='[[x, height]]: where flames sit, metres from the anchor',
                      like='extra id: behaves like this entry of src/data/props.js'))
os.makedirs(dst, exist_ok=True)
total = 0
for f in sorted(os.listdir(src)):
    if f.endswith('.webp'):
        shutil.copyfile(os.path.join(src, f), os.path.join(dst, f + '.part'))
        os.replace(os.path.join(dst, f + '.part'), os.path.join(dst, f))
        total += os.path.getsize(os.path.join(dst, f))
tmp = os.path.join(dst, 'env.json.part')
with open(tmp, 'w') as f:
    f.write(json.dumps(env, separators=(',', ':')).replace('},"', '},\n"'))
os.replace(tmp, os.path.join(dst, 'env.json'))
print(len(env['props']), 'props,', len(decals), 'decals,', list(env['ground']), list(env['walls']), total // 1024, 'KB')
