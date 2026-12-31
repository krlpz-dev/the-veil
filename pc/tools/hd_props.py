#!/usr/bin/env python3
"""The painted things of the game, twice as large, for the desktop version only.
   python3 pc/tools/hd_props.py SOURCES OUT_DIR sheet [sheet ...]        sheet: props, or a land of env.json
Every thing is cut again from its painting with the tools of the game, at 180 pixels per metre instead of 90, and laid exactly where it is in the small sheet:
env.json, the reliefs and the places on the ground do not change. What the large picture gives once reduced is then brought back to the small one,
so that no colour and no outline moves: only finer strokes are added. A thing whose painting is not found (or is not the same any more) is enlarged from the small sheet."""
import json, os, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..', '..')
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import cv2
import numpy as np
from PIL import Image

import env_sprites as E
from env_lands import LANDS
from env_lib import blur, lum, save_webp

ENV = os.path.join(ROOT, 'public', 'assets', 'env')
SAME = .86                                           # how alike the two must be for the painting to be taken


def up(a, w, h, how=cv2.INTER_CUBIC):
    return cv2.resize(a, (w, h), interpolation=how)


def back(big, small, times=3):
    """Adds to the large picture what its reduction lacks."""
    h, w = small.shape[:2]
    for _ in range(times):
        big = big + up(small - cv2.resize(big, (w, h), interpolation=cv2.INTER_AREA), big.shape[1], big.shape[0], cv2.INTER_LINEAR)
    return np.clip(big, 0, 1)


def alike(big, small):
    h, w = small.shape[:2]
    d = cv2.resize(big, (w, h), interpolation=cv2.INTER_AREA)
    m = (small[..., 3] > .5) | (d[..., 3] > .5)
    a, b = small[..., 3] > .5, d[..., 3] > .5
    cover = (a & b).sum() / max(m.sum(), 1)
    x, y = lum(d[..., :3])[a & b], lum(small[..., :3])[a & b]
    if len(x) < 30:
        return 0
    return float(min(np.corrcoef(x, y)[0, 1], cover + .06))


def enlarged(small):
    """No painting: smooth, then a little of its edge given back."""
    h, w = small.shape[:2]
    b = np.clip(up(small, w * 2, h * 2, cv2.INTER_LANCZOS4), 0, 1)
    b[..., :3] = np.clip(b[..., :3] + (b[..., :3] - blur(b[..., :3], 1.6)) * .45, 0, 1)
    return edge(back(b, small, 1))


def edge(b):
    b[..., 3] = np.clip(.5 + (b[..., 3] - .5) * 1.8, 0, 1)
    return b


class Finder:
    """Looks for a thing in the paintings themselves, whatever their name: the same points, then one turn, one scale, one place."""
    def __init__(self, files):
        self.sift, self.pool, self.files = cv2.SIFT_create(6000, contrastThreshold=.012), None, files

    def look(self):
        self.pool = []
        for p in self.files:
            im = cv2.imread(p, cv2.IMREAD_UNCHANGED)
            if im is None or im.ndim < 3 or min(im.shape[:2]) < 200:
                continue
            im = cv2.cvtColor(im, cv2.COLOR_BGRA2RGBA if im.shape[2] == 4 else cv2.COLOR_BGR2RGBA)
            if max(im.shape[:2]) > 2600:
                k = 2600 / max(im.shape[:2]); im = cv2.resize(im, None, fx=k, fy=k, interpolation=cv2.INTER_AREA)
            pts, d = self.sift.detectAndCompute(cv2.createCLAHE(3).apply(cv2.cvtColor(im[..., :3], cv2.COLOR_RGB2GRAY)), None)
            if d is not None and len(pts) > 20:
                top = np.argsort([-q.response for q in pts])[:2500]; quick = cv2.FlannBasedMatcher(dict(algorithm=1, trees=4), dict(checks=24)); quick.add([d[top]]); quick.train()
                self.pool.append((im, np.float32([q.pt for q in pts]), d, quick))

    def find(self, small):
        if self.pool is None:
            self.look()
        h, w = small.shape[:2]; best = (0, None); clahe = cv2.createCLAHE(3)
        for flip in (False, True):
            s = small[:, ::-1] if flip else small
            g = clahe.apply(np.uint8(np.clip(cv2.resize(lum(s[..., :3]) , (w * 3, h * 3), interpolation=cv2.INTER_CUBIC), 0, 1) * 255))
            pts, d = self.sift.detectAndCompute(g, np.uint8(cv2.resize(s[..., 3], (w * 3, h * 3)) > .5) * 255)
            if d is None or len(pts) < 6:
                continue
            q = np.float32([v.pt for v in pts]); few = d[np.argsort([-v.response for v in pts])[:700]]               # a quick look at all of them, then the likely ones only
            seen = [sum(1 for a in v.knnMatch(few, k=2) if len(a) == 2 and a[0].distance < .72 * a[1].distance) for *_, v in self.pool]
            for im, at, e, _ in [self.pool[i] for i in np.argsort(seen)[::-1][:3]]:
                m = [a for a, b in cv2.BFMatcher().knnMatch(d, e, k=2) if a.distance < .8 * b.distance]
                if len(m) < 6:
                    continue
                M, ok = cv2.estimateAffine2D(at[[v.trainIdx for v in m]], q[[v.queryIdx for v in m]], ransacReprojThreshold=5, maxIters=4000)
                if M is None or ok.sum() < 6:
                    continue
                k = np.sqrt(abs(np.linalg.det(M[:, :2]))) * 2 / 3
                if not .02 < k < 4:
                    continue
                src = im.astype(np.float32) / 255
                if k < 1:
                    src = cv2.GaussianBlur(src, (0, 0), max(.42 / k - .3, .01))
                v = cv2.warpAffine(src, M * 2 / 3, (w * 2, h * 2), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
                if flip:
                    v = v[:, ::-1]
                v = np.clip(v, 0, 1); soft = enlarged(small)
                v = np.dstack([v[..., :3], soft[..., 3]]); a = alike(v, small)
                if a > best[0]:
                    lo = cv2.resize(v, (w, h), interpolation=cv2.INTER_AREA); on = small[..., 3] > .5                 # its tones, as the game has them
                    for c in range(3):
                        A = np.stack([lo[on][:, c], np.ones(on.sum())], 1); f = np.linalg.lstsq(A, small[on][:, c], rcond=None)[0]; v[..., c] = np.clip(v[..., c] * f[0] + f[1], 0, 1)
                    best = (a, v)
            if best[0] > .95:
                break
        return best


def paths(src):
    have = {}
    for l in subprocess.run(['find', src, '-name', '*.png'], capture_output=True, text=True).stdout.splitlines():
        have.setdefault(os.path.basename(l)[:-4], []).append(l)
    return have


def build(name, have, out):
    env = json.load(open(os.path.join(ENV, 'env.json')))
    rects = env['props'] if name == 'props' else env['lands'][name]['props']
    if name != 'props':
        land = LANDS.get(name, dict(sheets={}, items={})); E.SHEETS, E.ITEMS = land['sheets'], land['items']
    sheet = np.asarray(Image.open(os.path.join(ENV, name + '.webp')).convert('RGBA'), np.float32) / 255
    H, W = sheet.shape[:2]
    big = up(sheet, W * 2, H * 2)
    E.PPM = 180
    best = {}
    tmp = f'/tmp/hd/work_{name}'; os.makedirs(tmp, exist_ok=True)
    small = lambda r: sheet[r['y']:r['y'] + r['h'], r['x']:r['x'] + r['w']]
    every = dict(E.SHEETS)
    for s, (c, rw, ids) in every.items():
        want = [k for k in ids if k in rects]
        if not want:
            continue
        for p in have.get(s, []):
            link = os.path.join(tmp, s + '.png')
            if os.path.lexists(link):
                os.remove(link)
            os.symlink(p, link)
            E.SHEETS = {s: (c, rw, ids)}
            try:
                got = E.cut(tmp, want)
            except Exception as e:
                print('  !', name, p, repr(e)[:90]); continue
            for k, v in got.items():
                r = rects[k]; v = cv2.resize(v, (r['w'] * 2, r['h'] * 2), interpolation=cv2.INTER_AREA if v.shape[1] >= r['w'] * 2 else cv2.INTER_CUBIC)
                a = alike(v, small(r))
                if a > best.get(k, (0,))[0]:
                    best[k] = (a, v)
            if want and all(best.get(k, (0,))[0] > .97 for k in want):
                break
    left, seen = [], []
    pool = [p for l in have.values() for p in l if name in ('camp', 'domaine') and 'camp-domaine' in p or name in ('ville', 'forges', 'abbaye') and 'ville-forges' in p]
    finder = Finder(pool) if pool else None
    for k, r in rects.items():
        if r.get('standin'):
            continue
        a, v = best.get(k, (0, None)); s = small(r)
        if a < SAME and finder:
            a, v = finder.find(s); seen.append((k, round(a, 2)))
        if a < SAME:
            left.append((k, round(a, 2)))
        v = edge(back(v, s)) if a >= SAME else enlarged(s)
        y, x = r['y'] * 2, r['x'] * 2
        big[y:y + r['h'] * 2, x:x + r['w'] * 2] = v
    np.save(f'{out}/{name}.npy', np.round(np.clip(big, 0, 1) * 255).astype(np.uint8))
    save_webp(os.path.join(out, name + '.webp'), big, 84, alpha_quality=90)
    print(f"{name}: {W * 2}x{H * 2}, {len(rects)} things, {os.path.getsize(os.path.join(out, name + '.webp')) // 1024} KB, found: {len(seen)}, enlarged only: {left}", flush=True)


if __name__ == '__main__':
    have = paths(sys.argv[1])
    for n in sys.argv[3:]:
        build(n, have, sys.argv[2])
