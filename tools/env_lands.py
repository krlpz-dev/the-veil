#!/usr/bin/env python3
"""The painted things that only one land shows, each land in its own picture: public/assets/env/<land>.webp, <land>_n.webp, and `lands` in env.json.
   python3 -I tools/env_lands.py RAW_DIR ENV_DIR [land ...]
ENV_DIR holds env.json, which is completed. Same fields as in env_sprites.py (solid, cast, h: always given here), and:
base: the line on which a long thing stands, as fractions of the cut picture, from left to right. It is then drawn in upright strips, each at its own place on
the ground, so that one can walk along it. strip: their width in metres."""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np

import env_sprites as E
from env_lib import half_normal, save_webp

LANDS = {
    'village': dict(
        sheets={
            'burnt': (4, 3, ['timbers', 'beam', 'cart_burnt', 'door_down', 'slates', 'thatch', 'pot', 'ladder', 'barrel_burnt', 'shutter', 'tree_burnt', 'buckets']),
            'houses': (2, 2, ['cottage', 'cottage_burnt', 'roof_down', 'chimney']),
            'doors': (1, 1, ['door_barred']),
            'well': (2, 1, ['well_deep', 'well_front']),              # the well of env_sprites.py, and its near side alone: somebody can stand between the two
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


def build(name, raw, out):
    land = LANDS[name]
    data = {k: dict(h=it['h'], solid=it['solid'], cast=it['cast'], sway=it.get('sway', 0)) for k, it in land['items'].items()}
    E.SHEETS, E.ITEMS = land['sheets'], land['items']
    sprites = E.cut(raw)
    lost = [k for k in land['items'] if k not in sprites]
    if lost:
        sys.exit(f'{name}: not found in the sheets: {", ".join(lost)}')
    best = None
    for width in (1024, 1280, 1536, 2048):
        got = E.lay(sprites, land['items'], width, range(512, 2049, 64), data)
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
