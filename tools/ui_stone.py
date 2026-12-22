#!/usr/bin/env python3
"""The stone that has an eye: two engravings of it (closed, open) and one of a whirl, made into what the game prints.

    python3 tools/ui_stone.py FOLDER_WITH_THE_ORIGINALS

Both states come from the same block, line for line, so only what differs is kept: the whole closed stone, and a patch of the
open one. The lid is a slab of three pieces, cut along the cracks the engraver gave it; its lines were traced on the originals
(CURVES, SEAMS). The whirl is unrolled round its centre (angle across, logarithm of the distance down) and made to repeat in both
directions: it can turn, and be fallen into, for ever. The dithering is done by the game (src/ui/stone.js).
The originals are not in the repository.
"""
import json, os, sys
import cv2
import numpy as np

OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'assets', 'ui')
WIDTH = 700                                   # of the stone, as shipped
KNOTS = 56

# Lines on the originals, in pixels of the original.
RULER = lambda pts: [(426 + x / 1.25, 877 + y / 1.25) for x, y in pts]          # they were read on an enlargement of the lid
SEAM_DOWN = RULER([(868, 40), (858, 80), (856, 110), (848, 150), (826, 205), (800, 246), (765, 270), (745, 297), (728, 335), (716, 368), (704, 405), (700, 440)])
SEAM_ACROSS = RULER([(20, 262), (85, 262), (110, 282), (132, 294), (180, 278), (255, 271), (300, 295), (342, 310), (430, 298), (470, 315), (570, 327), (626, 312), (735, 312)])
BALL = (905, 1088, 446)                       # centre and radius of the ball of stone behind the lid


def curves(src):
    """The lips of the opening, found on the pictures by tools' author with trace.py and kept here as knots."""
    z = np.load(os.path.join(src, 'curves.npz')); x0, x1 = 404, 1352; xs = np.linspace(x0, x1, KNOTS)
    soft = lambda v, s: cv2.GaussianBlur(v.reshape(1, -1).astype(np.float32), (0, 0), s, borderType=cv2.BORDER_REPLICATE).ravel()
    at = lambda n, s: np.interp(xs, z['xs_' + n], soft(z['y_' + n], s))
    crack, rim, mouth, low = at('c', 3), at('r', 5), at('m', 5), at('l', 4)
    # Towards both corners the four lines meet.
    u = (xs - x0) / (x1 - x0); left, right = np.clip((.10 - u) / .10, 0, 1), np.clip((u - .93) / .07, 0, 1)
    rim = np.minimum(rim, mouth - 1); rim = rim * (1 - left) + (mouth - 2) * left; rim = rim * (1 - right) + (mouth - 2) * right
    crack = np.minimum(crack, rim); low = np.maximum(low, mouth + 1)
    return x0, x1, {'crack': crack, 'rim': rim, 'mouth': mouth, 'low': low}


def levels(v, lo, hi, gamma): return np.clip((v - lo) / (hi - lo), 0, 1) ** gamma


def printable(raw, w):
    """Engraving -> grey at the size of the plate: the lines melt into tones, the cracks and the lit edges stay."""
    v = raw.astype(np.float32) / 255; h = round(raw.shape[0] * w / raw.shape[1])
    s = cv2.resize(v, (w, h), interpolation=cv2.INTER_AREA)
    wide = cv2.GaussianBlur(s, (0, 0), 7); near = cv2.GaussianBlur(s, (0, 0), 1.6)
    s = s + (near - wide) * .55 + (s - near) * .35                               # relief first, then the grain
    return levels(s, .045, .80, .86)


def save(v, name, q):
    p = os.path.join(OUT, name); im = (np.clip(v, 0, 1) * 255 + .5).astype(np.uint8)
    cv2.imwrite(p, im, [cv2.IMWRITE_WEBP_QUALITY, q]); print(f'{name:20s} {im.shape[1]}x{im.shape[0]} {os.path.getsize(p):7d} bytes')


def whirl(src):
    s = cv2.imread(os.path.join(src, 'swirl.png'), 0).astype(np.float32) / 255; cx, cy, r0, r1 = 1024.08, 1019.26, 150, 985
    T = 1024; k = T / (2 * np.pi); U = round(k * np.log(r1 / r0)); over = 72; H = U - over
    a = np.arange(T) / k; u = r0 * np.exp(np.arange(U) / k)
    big = cv2.resize(cv2.remap(s, (cx + u[:, None] * np.cos(a)[None]).astype(np.float32), (cy + u[:, None] * np.sin(a)[None]).astype(np.float32), cv2.INTER_AREA), (T, U))
    # As bright near the centre as far from it: the game puts the dark where it wants it.
    row = cv2.GaussianBlur(big.mean(1).reshape(-1, 1), (0, 0), 26).ravel(); big = np.clip(big * (row.max() * .92 / np.maximum(row, .02))[:, None], 0, 1.2)
    # It repeats downwards with a twist: the arms of the end are laid on the arms of the beginning.
    head, tail = big[:over], big[H:H + over]; blur = lambda v: cv2.GaussianBlur(np.hstack([v, v, v]), (0, 0), 7)[:, T:2 * T]
    A, B = blur(head), blur(tail); A -= A.mean(); B -= B.mean(); score = [(np.roll(A, t, 1) * B).sum() for t in range(T)]; twist = int(np.argmax(score)); print('twist', twist, 'score', max(score) / np.sqrt((A * A).sum() * (B * B).sum()))
    m = (np.arange(over) / over)[:, None]; m = m * m * (3 - 2 * m); out = big[:H].copy()
    out[:over] = np.maximum(np.roll(tail, -twist, 1) * (1 - m), 0) + head * m
    return cv2.resize(out, (T, 240), interpolation=cv2.INTER_AREA if H > 240 else cv2.INTER_CUBIC), twist, H / k


def main(src):
    closed, opened = (cv2.imread(os.path.join(src, n + '.png'), 0) for n in ('closed_b', 'open_ball')); k = WIDTH / closed.shape[1]
    C, O = printable(closed, WIDTH), printable(opened, WIDTH); h, w = C.shape
    x0, x1, lines = curves(src); box = [int(v) for v in ((x0 - 26) * k, (min(lines['crack']) - 24) * k, (x1 + 30) * k, (max(lines['low']) + 60) * k)]
    save(C, 'stone.webp', 62); save(O[box[1]:box[3], box[0]:box[2]], 'stone_open.webp', 66)
    W, twist, turn = whirl(src); save(levels(W, .05, .74, .72), 'whirl.webp', 60)
    r = lambda v: round(float(v) * k, 1)
    d = {'size': [w, h], 'open': box, 'x': [r(x0), r(x1)], **{n: [r(v) for v in c] for n, c in lines.items()},
         'down': [[r(x), r(y)] for x, y in SEAM_DOWN], 'across': [[r(x), r(y)] for x, y in SEAM_ACROSS], 'ball': [r(v) for v in BALL], 'whirl': [W.shape[1], W.shape[0], twist, round(turn, 4)]}
    json.dump(d, open(os.path.join(OUT, 'stone.json'), 'w'), separators=(',', ':'))


if __name__ == '__main__':
    main(sys.argv[1])
