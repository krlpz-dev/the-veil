#!/usr/bin/env python3
"""A flight of steps that goes on under white water, painted in one piece and cut in two: what is dry stands on the ground like any other painted thing, what is
under the water is shown by the water itself (MILK in src/gfx/lake.js), so that one light falls on both and nobody sees where they meet.
   python3 -I tools/env_steps.py RAW_DIR ENV_DIR
RAW_DIR/steps.png -> RAW_DIR/steps_dry.png, for env_lands.py, and ENV_DIR/under.webp. Prints where the second lies in the first."""
import os
import sys

import cv2
import numpy as np

# the line of the water in the painting, from the left corner, up the stairs, to the right one
WATER = np.array([(96, 838), (122, 862), (146, 881), (166, 889), (184, 893), (198, 882), (219, 862), (221, 842), (255, 830), (268, 810), (266, 782), (277, 768), (273, 750), (281, 735), (289, 709), (325, 708), (370, 707),
                  (410, 712), (450, 716), (490, 710), (520, 706), (577, 706), (585, 725), (591, 745), (594, 767), (605, 787), (600, 807), (612, 825), (630, 840), (654, 847), (652, 865), (672, 880), (681, 892), (700, 888), (722, 876), (744, 856), (764, 834)], float)
FOOT, SIDE = 893, 512                                                            # where the dry part ends; the width of the picture of the other


def main(raw, env):
    img = cv2.imread(os.path.join(raw, 'steps.png'))
    h, w = img.shape[:2]
    big = 4
    wet = np.zeros((h * big, w * big), np.uint8)
    line = np.vstack([WATER, [(w, 800), (w, h), (0, h), (0, 800)]])
    cv2.fillPoly(wet, [np.round(line * big).astype(np.int32)], 255)
    wet = cv2.resize(wet, (w, h), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
    lum = cv2.GaussianBlur(img.max(2), (0, 0), 1.2).astype(np.float32)
    # the paper is black: what is painted is what is not, and all that it encloses, the mouth of the passage with it
    ink = (lum > 15).astype(np.uint8)
    ink = cv2.morphologyEx(ink, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
    n, lab, stats, _ = cv2.connectedComponentsWithStats(ink)
    ink = (lab == 1 + np.argmax(stats[1:, 4])).astype(np.uint8)
    shapes, _ = cv2.findContours(ink, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    ink = cv2.GaussianBlur(cv2.drawContours(np.zeros_like(ink), shapes, -1, 255, -1), (0, 0), 1.0).astype(np.float32) / 255
    dry = np.clip(ink * (1 - wet), 0, 1)
    dry[FOOT:] = 0
    ys, xs = np.where(dry > .5)
    x0, x1, y0 = xs.min(), xs.max() + 1, ys.min()
    cv2.imwrite(os.path.join(raw, 'steps_dry.png'), np.dstack([img, (dry * 255).astype(np.uint8)]))
    # under the water: its own colours, carried on under the rock so that no dark line shows, and less and less of them
    keep = (wet > .98) & (lum > 60)
    keep = cv2.erode(keep.astype(np.uint8), np.ones((3, 3), np.uint8))
    top, bottom, left, right = 696, 1000, x0, x1
    cut = img[top:bottom, left:right].copy()
    hole = 1 - keep[top:bottom, left:right]
    _, near = cv2.distanceTransformWithLabels(hole, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    at = np.argwhere(hole == 0)
    index = np.zeros(near.max() + 1, int)
    index[near[hole == 0]] = np.arange(len(at))
    src = at[index[near]]
    cut = cut[src[..., 0], src[..., 1]]
    v = np.linspace(0, 1, bottom - top, dtype=np.float32)[:, None]
    white = cv2.GaussianBlur(img, (0, 0), 9)[930:980, 380:480].reshape(-1, 3).mean(0)
    cut = np.clip(white + (cut - white) * (1 + 1.5 * np.clip((v - .15) / .3, 0, 1))[..., None], 0, 255)                                 # the deeper ones are hardly painted: a little more of them
    fade = 1 - np.clip((v - .44) / .36, 0, 1)
    fade = np.repeat(fade * fade * (3 - 2 * fade), right - left, 1)
    out = cv2.distanceTransform((wet < .5).astype(np.uint8), cv2.DIST_L2, 5)[top:bottom, left:right]      # nothing of it on the other side of the rocks
    fade *= 1 - np.clip((out - 12) / 16, 0, 1)
    high = round(SIDE * (bottom - top) / (right - left))
    out = cv2.resize(np.dstack([cut, (fade * 255).astype(np.uint8)]), (SIDE, high), interpolation=cv2.INTER_AREA)
    cv2.imwrite(os.path.join(env, 'under.webp'), out, [cv2.IMWRITE_WEBP_QUALITY, 88])
    print(f'dry: {x1 - x0} x {FOOT - y0}; under: from {(FOOT - top) / (x1 - x0):.4f} above the foot to {(bottom - FOOT) / (x1 - x0):.4f} below it, in widths; white {white[::-1].round(1)}')


if __name__ == '__main__':
    main(*sys.argv[1:3])
