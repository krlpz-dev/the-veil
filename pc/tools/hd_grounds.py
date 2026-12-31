#!/usr/bin/env python3
"""The grounds and the walls, at the size they were composed (1536 instead of 1024), for the desktop version only.
   python3 pc/tools/hd_grounds.py RAW_DIR OUT_DIR [name ...]
Same method as hd_props.py: composed again by tools/env_grounds.py, then what its reduction lacks beside the small tile is given back. Reliefs do not change.
A tile whose painting is missing, or which does not come out the same, is left out: the game then shows the small one."""
import os, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..', '..')
sys.path.insert(0, os.path.join(ROOT, 'tools')); sys.path.insert(0, HERE)
import cv2
import numpy as np
import env_grounds as G
from env_lib import blur, load, lum, save_webp

ENV = os.path.join(ROOT, 'public', 'assets', 'env')


def wrapped(a, size, how):
    """Resized as a tile: its edges still meet."""
    n = a.shape[0]; p = n // 8; q = p * size // n
    return cv2.resize(np.pad(a, ((p, p), (p, p), (0, 0)), 'wrap'), (size + 2 * q,) * 2, interpolation=how)[q:q + size, q:q + size]


def one(prefix, name, g, raw, out):
    if not all(os.path.exists(os.path.join(raw, o[0] + '.png')) for o in g['of']):
        return print(name, 'painting missing', flush=True)
    small = load(os.path.join(ENV, prefix + name + '.webp'), False)[..., :3]; n = small.shape[0]
    big = np.clip(G.finished(name, raw, 7)[0], 0, 1).astype(np.float32); S = big.shape[0]
    low = cv2.resize(big, (n, n), interpolation=cv2.INTER_AREA)
    hp = lambda a: lum(a) - blur(lum(a), 8, True)
    r = float(np.corrcoef(hp(low).ravel(), hp(small).ravel())[0, 1])
    if r < .8:
        return print(f'{name} not the same ({r:.2f})', flush=True)
    a = lum(low); k = float(np.polyfit(hp(low).ravel(), hp(small).ravel(), 1)[0])              # the contrast that the small one was given
    big = wrapped(small, S, cv2.INTER_CUBIC) + (big - wrapped(low, S, cv2.INTER_CUBIC)) * min(k, 2)
    for _ in range(3):
        big = big + wrapped(small - cv2.resize(big, (n, n), interpolation=cv2.INTER_AREA), S, cv2.INTER_LINEAR)
    big = np.clip(big, 0, 1); kb = save_webp(os.path.join(out, prefix + name + '.webp'), big, 84) // 1024
    e = np.abs(cv2.resize(big, (n, n), interpolation=cv2.INTER_AREA) - small).mean() * 255
    print(f'{name}: {r:.2f}, gain {k:.2f}, {S} px, {kb} KB, off by {e:.2f}/255', flush=True)


if __name__ == '__main__':
    raw, out, names = sys.argv[1], sys.argv[2], sys.argv[3:]; os.makedirs(out, exist_ok=True)
    for table, prefix in ((G.GROUNDS, 'ground_'), (G.WALLS, '')):
        for n, g in table.items():
            if n[0] != '_' and (not names or n in names):
                one(prefix, n, g, raw, out)
