#!/usr/bin/env python3
"""The empty vial: the painted flask of things_b.png once somebody has drunk it. Its cork is out and lies beside it, and it has been put down on its side.

    python3 tools/ui_vial.py FOLDER_WITH_THE_ORIGINALS      ->  vial.png in the same folder, then ui_worn.py FOLDER vial

Every line of it is the painter's: the far side of the lip, which the cork was hiding, is the near side turned over. Only the dark inside is new."""
import os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd

CELL = 512, 1024                                                       # where the flask is on its sheet: how large a cell is, how far to the right
LIP, OUT, IN = (255.8, 113.8), (60.5, 19.5), (46.5, 11.5)               # the middle of its mouth, and half of what its lip measures, outside and inside
CORK = [(210, 71), (222, 64), (238, 59), (262, 59), (282, 62), (302, 70), (301, 80), (298, 107), (290, 114), (275, 118), (255, 120), (237, 118), (222, 113), (216, 104), (212, 84)]
TILT, SIZE = -104, 640                                                 # degrees


def inside(poly, shape):
    from PIL import ImageDraw
    im = Image.new('L', shape[::-1]); ImageDraw.Draw(im).polygon(poly, fill=255); return nd.gaussian_filter(np.asarray(im).astype(np.float32) / 255, .7)


def vial(src):
    n, x0 = CELL; t = np.asarray(Image.open(os.path.join(src, 'things_b.png')).convert('L')).astype(np.float32)[:n, x0:x0 + n]; y, x = np.mgrid[0:n, 0:n].astype(np.float32); (cx, cy), at = LIP, lambda e: np.hypot((x - LIP[0]) / e[0], (y - LIP[1]) / e[1])
    m = inside(CORK, t.shape); cork = t * m
    ring = (at(OUT) < 1) & (at(IN) >= 1) & (y < cy) & (np.abs(x - cx) < 47); over = np.asarray(nd.map_coordinates(t, [2 * cy - y, x], order=1)) * .72; o = t.copy(); o[(y < cy + 3) & (np.abs(x - cx) < 47)] = 0      # the cork and what it hid
    w = nd.gaussian_filter(ring.astype(np.float32), .6); o = o * (1 - w) + over * w; hole = nd.gaussian_filter((at(IN) < 1).astype(np.float32), .8); o = o * (1 - hole) + hole * (9 + 26 * np.clip((cy - y) / IN[1], 0, 1))
    big = np.zeros((SIZE, SIZE), np.float32); k = (SIZE - n) // 2; big[k:k + n, k:k + n] = o; big = nd.rotate(big, TILT, reshape=False, order=1)
    c = cork[50:128, 200:312]; c = nd.rotate(c, 62, order=1); h, w = c.shape; Y, X = 385, 400; big[Y:Y + h, X:X + w] = np.maximum(big[Y:Y + h, X:X + w], c)
    Image.fromarray(np.uint8(np.clip(big, 0, 255))).save(os.path.join(src, 'vial.png'))


if __name__ == '__main__':
    vial(sys.argv[1])
