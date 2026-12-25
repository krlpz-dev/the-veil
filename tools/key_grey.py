#!/usr/bin/env python3
"""Things painted on plain grey, with a soft shadow under them: the grey and the shadow go, the thing stays.
   python3 -I tools/key_grey.py OUT_DIR SHEET.png [SHEET.png ...]          names are kept; see SPLIT for the pieces that are cut apart by hand"""
import os
import sys

import cv2
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

WHOLE = {'manor'}                # nothing is seen through these: a flat grey inside them is paint
DEEP = .30                      # how much darker than the grey a shadow can be


def key(path):
    im = np.asarray(Image.open(path).convert('RGB'), np.float32) / 255
    y = im @ np.array([.299, .587, .114], np.float32)
    rim = np.concatenate([im[:12].reshape(-1, 3), im[-12:].reshape(-1, 3), im[:, :12].reshape(-1, 3), im[:, -12:].reshape(-1, 3)])
    bg = np.median(rim, 0)
    by = float(bg @ (.299, .587, .114))
    low = cv2.GaussianBlur(im, (0, 0), 1.2)
    ly = low @ np.array([.299, .587, .114], np.float32)
    hue = np.abs((low - ly[..., None]) - (bg - by)).max(-1)               # as grey as the grey
    rough = np.sqrt(np.maximum(cv2.GaussianBlur(y * y, (0, 0), 2) - cv2.GaussianBlur(y, (0, 0), 2) ** 2, 0))
    plain = (hue < .035) & (ly > by - DEEP) & (ly < by + .07) & (rough < .035)
    lab, n = ndi.label(plain)
    size = np.bincount(lab.ravel())
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    out = np.isin(lab, list(edge))
    # what shows through the thing: smooth, and just as light as the grey
    for i in np.where(size > 160)[0]:
        if i and i not in edge:
            m = lab == i
            if by - float(ly[m].mean()) < .2 and float(ly[m].mean()) - by < .05 and float(rough[m].mean()) < .013:
                out |= m
    # between bars, spokes and shafts there is no room to be smooth: there, what is the grey itself, or a paler or darker flat of it
    bare = (np.abs(im - im.mean(-1, keepdims=True) - (bg - bg.mean())).max(-1) < .03) & (np.abs(cv2.medianBlur((y * 255).astype(np.uint8), 5) / 255. - by) < .075)
    core = ndi.binary_opening(bare, iterations=1)
    lab, n = ndi.label(core)
    size = np.bincount(lab.ravel())
    flat = ndi.standard_deviation(y, lab, np.arange(n + 1)) if n else np.zeros(1)
    good = (size > 90) & (flat < .03) & (os.path.basename(path)[:-4] not in WHOLE)
    good[0] = False
    out = ndi.binary_dilation(out, iterations=2) | ndi.binary_dilation(good[lab], iterations=1)
    a = cv2.GaussianBlur((~out).astype(np.float32), (0, 0), .8)
    keep, n = ndi.label(a > .5)
    size = np.bincount(keep.ravel())
    a *= np.isin(keep, np.where(size > 900)[0]) & (keep > 0) | (a <= .5) & ndi.binary_dilation(np.isin(keep, np.where(size > 900)[0]) & (keep > 0), iterations=3)
    return np.dstack([im, np.clip(a, 0, 1)])


# Two things painted as one, or a sheet whose grid does not fill it: name: (sheet, left, top, right, bottom), in fractions; then what is taken out of it, the same.
SPLIT = {
    'camp_bits': ('campbits', 0, 0, .75, 1), 'park_bits': ('park', 0, 0, .8, 1),
    'park_gate': ('park', .03, .39, .2385, .66), 'park_wall': ('park', .2385, .39, .4, .66, (.352, .39, .386, .5105)), 'manor_cut': ('manor', 0, 0, 1, 1, (.795, .5, 1, 1), (0, .8, .155, 1)), 'hourglass': ('park', .354, .436, .383, .5115),
}


if __name__ == '__main__':
    out = sys.argv[1]
    for path in sys.argv[2:]:
        r = key(path)
        Image.fromarray((r * 255).round().astype(np.uint8), 'RGBA').save(os.path.join(out, os.path.basename(path)))
        for name, (sheet, x0, y0, x1, y1, *less) in SPLIT.items():
            if sheet == os.path.basename(path)[:-4]:
                h, w = r.shape[:2]
                q = r.copy()
                for a, b, c, d in less:
                    q[int(b * h):int(d * h), int(a * w):int(c * w), 3] = 0
                q = q[int(y0 * h):int(y1 * h), int(x0 * w):int(x1 * w)]
                Image.fromarray((q * 255).round().astype(np.uint8), 'RGBA').save(os.path.join(out, name + '.png'))
        print(os.path.basename(path), f'{(r[..., 3] > .5).mean():.0%}')
