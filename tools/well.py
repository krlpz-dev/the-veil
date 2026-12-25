"""The wall of the shaft one goes down to get out of the caverns (src/gfx/fx/post.js): python3 tools/well.py public/assets/env

The rock of the caverns (cave.webp, made by tools/env_grounds.py), unrolled: across the picture is once round a third of the shaft, down the picture is down the shaft. It repeats itself both ways, as the rock does.
Red: what it is painted with. Green: what a light that comes from the top of the shaft finds on it: the ledges, and nothing under them. Blue: how far it stands out.
"""
import sys

import cv2
import numpy as np

SIZE = 512


def soft(a, s):
    """Blurred, still without a seam."""
    p = int(3 * s) + 1
    b = cv2.GaussianBlur(np.pad(a, p, mode='wrap'), (0, 0), s)
    return b[p:-p, p:-p]


def main(out):
    paint = cv2.imread(out + '/cave.webp').astype(np.float32) / 255
    nh = cv2.imread(out + '/cave_n.webp').astype(np.float32)[..., ::-1] / 255
    paint, nh = (cv2.resize(a, (SIZE, SIZE), interpolation=cv2.INTER_AREA) for a in (paint, nh))
    grey = paint @ np.float32([.15, .55, .30])
    high = nh[..., 2]
    # Large slopes come from the height, small ones from the normals.
    big = soft(high, 7)
    up = nh[..., 1] * 2 - 1
    slope = np.roll(big, -4, 0) - np.roll(big, 4, 0)                  # what stands out more below than above looks up
    lit = np.clip(.30 + .62 * up + slope / (slope.std() * 2.6 + 1e-6) * .26, 0, 1)
    grey = grey / soft(grey, 60)
    red = np.clip((grey - np.percentile(grey, 1)) / (np.percentile(grey, 99.5) - np.percentile(grey, 1)), 0, 1)
    blue = np.clip((high - np.percentile(high, 1)) / (np.percentile(high, 99) - np.percentile(high, 1)), 0, 1)
    img = (np.dstack([blue, lit, red]) * 255 + .5).astype(np.uint8)
    cv2.imwrite(out + '/well.webp', img, [cv2.IMWRITE_WEBP_QUALITY, 62])


if __name__ == '__main__':
    main(sys.argv[1])
