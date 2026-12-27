"""What closes in front of him between two places, for each country: python3 -I tools/veils.py <folder of the paintings> public/assets/env [country ...]

The paintings are not in this repository. Everything here is cut out of those the game already shows: what frames them on the left and on the right is lifted off what lies behind it.
<country>_veil.webp, 768 x 768. Left half: what comes from the left, its outer edge at 0. Right half: what comes from the right, mirrored, so that its outer edge is on the left too.
Red: how it is painted. Green: where it is. Blue: a heavy sky, or the smoke of what burns, over the whole sheet, without a seam (src/gfx/fx/post.js).
"""
import os
import sys

import cv2
import numpy as np

W, H = 384, 768
# painting, side, (left, top, height) of the part that is taken, in parts of the painting, and the edge of what is kept, from the top down. The part is half as wide as it is high.
# A list of sprites instead of an edge: (sheet, box in parts of it, (middle, foot, height) in parts of the wing, turned over).
VEILS = {
    'foret': [('vues/cordes_2', 0, (0, .22, .78), [(.215, .22), (.22, .4), (.24, .6), (.245, .78), (.28, .88), (.34, 1)]),
              ('vues/dame_foret_1', 1, (0, 0, .78), [(.74, 0), (.80, .15), (.83, .3), (.85, .45), (.84, .6), (.83, .7), (.80, .78)])],
    'village': [('vues/rue_1', 0, (0, .19, .62), [(0, .315), (.095, .315), (.095, .27), (.145, .27), (.145, .31), (.28, .31), (.30, .41), (.40, .41), (.42, .5), (.41, .59), (.36, .66), (.30, .72), (.24, .81)]),
                ('vues/rue_1', 1, (0, .19, .62), [(1, .2), (.88, .205), (.82, .36), (.70, .355), (.68, .42), (.68, .56), (.66, .62), (.62, .72), (.55, .78), (.62, .81)])],
    'falaises': [('vues/corde_1', 0, (0, .20, .80), [(0, .245), (.1, .27), (.15, .295), (.46, .295), (.53, .30), (.50, .42), (.42, .6), (.39, .75), (.40, .85), (.43, 1)]),
                 ('vues/dame_cascade_1', 1, (0, .02, .80), [(1, .07), (.87, .10), (.74, .19), (.70, .25), (.62, .27), (.63, .4), (.70, .55), (.70, .68), (.80, .74), (.80, .82)])],
    'crypte': [('vues/voutes_1', 0, (0, 0, 1), [(.5, .09), (.38, .10), (.28, .15), (.20, .25), (.18, .33), (.20, .37), (.20, .68), (.165, .72), (.165, .80), (.10, .82), (.06, 1)]),
               ('vues/voutes_1', 1, (0, 0, 1), [(.5, .09), (.62, .10), (.72, .15), (.80, .25), (.82, .33), (.79, .37), (.79, .68), (.80, .72), (.83, .78), (.90, .82), (.94, 1)])],
    'cavernes': [('vues/cave_1', 0, (0, 0, 1), [(.5, .09), (.46, .12), (.42, .3), (.35, .45), (.42, .55), (.38, .61), (.25, .65), (.25, .8), (.40, .86), (.55, .93), (.62, 1)]),
                 ('vues/cave_1', 1, (0, 0, .62), [(.5, .09), (.58, .2), (.65, .35), (.72, .47), (.60, .55), (.70, .59), (.84, .61), (1, .62)])],
    'greve': [[('biomes/hulls', (.5, 0, 1, .42), (.10, .80, .62), False), ('biomes/hulls', (0, .42, .5, .8), (.10, 1.04, .40), True)],
              [('biomes/hulls', (0, 0, .5, .42), (.05, .78, .50), True), ('biomes/hulls', (.5, .42, 1, .8), (.16, 1.06, .46), False)]],
    'camp': [[('camp-domaine/tents2', (0, 0, .5, .5), (.12, .80, .50), False), ('camp-domaine/tents2', (.5, .5, 1, 1), (.22, 1.04, .36), False), ('camp-domaine/campbits', (.58, .02, .78, .33), (.42, .66, .60), False)],
             ('camp-domaine/machine', 1, (0, .27, .40), [(1, .31), (.94, .32), (.86, .43), (.74, .50), (.68, .56), (.86, .58), (.84, .67)])],
    'domaine': [('camp-domaine/alley', 0, (0, .05, .82), [(0, .115), (.14, .12), (.19, .19), (.20, .26), (.27, .265), (.35, .44), (.355, .6), (.25, .655), (.16, .69), (.15, .83), (.10, .87)]),
                ('camp-domaine/alley', 1, (0, .05, .82), [(1, .10), (.84, .12), (.81, .19), (.80, .255), (.73, .26), (.61, .42), (.60, .57), (.72, .64), (.83, .69), (.855, .83), (.90, .87)])],
    'ville': [('ville-forges-abbaye/p_ville', 0, (0, 0, .82), [(.13, 0), (.14, .095), (.36, .095), (.40, .265), (.47, .27), (.49, .37), (.48, .58), (.36, .65), (.25, .72), (.15, .77), (.12, .82)]),
              ('ville-forges-abbaye/p_ville', 1, (0, 0, .82), [(.82, 0), (.74, .15), (.74, .24), (.62, .27), (.62, .36), (.76, .36), (.76, .58), (.76, .73), (.86, .78), (.90, .82)])],
    'forges': [('ville-forges-abbaye/p_forges', 0, (.05, .02, .72), [(.05, .34), (.09, .33), (.22, .325), (.33, .30), (.34, .10), (.31, .05), (.46, .05), (.46, .31), (.50, .32), (.585, .47), (.49, .50), (.48, .68), (.38, .74)]),
               [('ville-forges-abbaye/f_giant', (.12, .04, .92, .95), (.02, 1.02, .98), True)]],
    'abbaye': [('ville-forges-abbaye/p_abbaye', 0, (0, .10, .66), [(0, .15), (.18, .15), (.20, .28), (.28, .30), (.31, .38), (.315, .56), (.37, .59), (.36, .70), (.25, .72), (.18, .76)]),
               ('ville-forges-abbaye/p_abbaye', 1, (.06, .13, .62), [(.94, .41), (.87, .41), (.825, .25), (.765, .17), (.74, .235), (.60, .32), (.60, .55), (.60, .68), (.69, .72), (.90, .73), (.92, .75)])],
    'ruines': [('vues/arche_1', 0, (.16, .04, .74), [(.16, .275), (.205, .27), (.21, .145), (.255, .135), (.27, .24), (.345, .25), (.35, .35), (.35, .535), (.42, .545), (.44, .62), (.42, .70), (.38, .78)]),
               ('vues/coffre_1', 1, (0, .14, .50), [(1, .18), (.89, .19), (.80, .25), (.77, .35), (.80, .42), (.85, .48), (.84, .56), (.84, .64)])],
    'cour': [('ville-forges-abbaye/p_office', 0, (0, 0, .49), [(.40, 0), (.33, .04), (.29, .12), (.27, .22), (.235, .30), (.225, .49)]),
             ('ville-forges-abbaye/p_office', 1, (0, 0, .49), [(.60, 0), (.66, .04), (.71, .12), (.73, .22), (.765, .30), (.775, .49)])],
}
SMOKE = {'village', 'forges'}
TILTS = {'greve': .30}                                                          # what is pale in itself is not painted darker by the night alone


def read(src, name):
    im = cv2.imread(f'{src}/{name}.png', cv2.IMREAD_UNCHANGED)
    if im is None:
        sys.exit('missing: ' + name)
    return im


def clean(a, least):
    """Without the crumbs."""
    n, lab, st, _ = cv2.connectedComponentsWithStats((a > .5).astype(np.uint8), connectivity=8)
    keep = np.isin(lab, [i for i in range(1, n) if st[i, cv2.CC_STAT_AREA] > least])
    return a * cv2.GaussianBlur(cv2.dilate(keep.astype(np.float32), np.ones((3, 3))), (0, 0), .8)


def cut(src, name, side, part, edge):
    """One side of a painting, along its edge: the eye has drawn it roughly, what differs in the painting draws it finely."""
    im = read(src, name)[..., :3]
    left, top, high = part
    h, w = im.shape[:2]
    ph, pw = high * h, high * h / 2
    if side:                                                                    # seen in a mirror: its outer edge comes first
        im, edge = im[:, ::-1].copy(), [(1 - x, y) for x, y in edge]
    k = H / ph
    M = np.float32([[k, 0, -left * w * k], [0, k, -top * h * k]])
    im = cv2.GaussianBlur(im, (0, 0), max(.01, .45 / k)) if k < 1 else im
    p = cv2.warpAffine(im, M, (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    line = [((x - left) * w * k, (y - top) * h * k) for x, y in edge]
    poly = np.int32([[-20, line[0][1]], *line, [line[-1][0], H + 20], [-20, H + 20]])
    if edge[0][1] <= top + .001 or line[0][0] > W * .4:
        poly = np.int32([[-20, -20], [line[0][0], -20], *line, [line[-1][0], H + 20], [-20, H + 20]])
    m = np.zeros((H, W), np.uint8)
    cv2.fillPoly(m, [poly], 1)
    e = np.ones((3, 3), np.uint8)
    sure, may = cv2.erode(m, e, iterations=11, borderValue=1), cv2.dilate(m, e, iterations=9)
    g = np.where(sure > 0, cv2.GC_FGD, np.where(m > 0, cv2.GC_PR_FGD, np.where(may > 0, cv2.GC_PR_BGD, cv2.GC_BGD))).astype(np.uint8)
    cv2.setRNGSeed(3)
    cv2.grabCut(p, g, None, np.zeros((1, 65)), np.zeros((1, 65)), 4, cv2.GC_INIT_WITH_MASK)
    a = clean(((g == cv2.GC_FGD) | (g == cv2.GC_PR_FGD)).astype(np.float32), 400)
    return cv2.cvtColor(p, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255, cv2.GaussianBlur(a, (0, 0), .7)


def lifts(im):
    """A sprite off its grey paper."""
    if im.shape[2] == 4:
        return cv2.cvtColor(im[..., :3], cv2.COLOR_BGR2GRAY).astype(np.float32) / 255, im[..., 3].astype(np.float32) / 255
    paper = np.median(np.concatenate([im[:6].reshape(-1, 3), im[-6:].reshape(-1, 3)]), 0)
    off = np.abs(cv2.GaussianBlur(im, (0, 0), 1).astype(np.float32) - paper).max(2)
    inv = cv2.morphologyEx((off > 26).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((17, 17)))
    return cv2.cvtColor(im, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255, clean(cv2.GaussianBlur(inv.astype(np.float32), (0, 0), 1), 900)


def stands(src, sprites):
    """Several of them, one in front of the other, the last one nearest."""
    paint, share = np.zeros((H, W), np.float32), np.zeros((H, W), np.float32)
    for name, (x0, y0, x1, y1), (mid, foot, high), turned in sprites:
        im = read(src, name)
        h, w = im.shape[:2]
        g, a = lifts(im[int(y0 * h):int(y1 * h), int(x0 * w):int(x1 * w)])
        ys, xs = np.where(a > .5)
        g, a = (q[ys.min():ys.max() + 1, xs.min():xs.max() + 1] for q in (g, a))
        if turned:
            g, a = g[:, ::-1], a[:, ::-1]
        k = high * H / g.shape[0]
        M = np.float32([[k, 0, mid * W - g.shape[1] * k / 2], [0, k, (foot - high) * H]])
        pre = max(.01, .45 / k) if k < 1 else 0
        g, a = np.ascontiguousarray(g * a), np.ascontiguousarray(a)
        if pre:
            g, a = cv2.GaussianBlur(g, (0, 0), pre), cv2.GaussianBlur(a, (0, 0), pre)
        g, a = cv2.warpAffine(g, M, (W, H), flags=cv2.INTER_LINEAR), cv2.warpAffine(a, M, (W, H), flags=cv2.INTER_LINEAR)
        paint, share = g + paint * .55 * (1 - a), a + share * (1 - a)
    return paint / np.maximum(share, .02), share


def tone(p, a, lift=0.):
    """All of them come out of the same night: dark, few lights, and none that shines."""
    v = p[a > .5]
    lo, hi = np.percentile(v, 4), np.percentile(v, 97)
    t = np.clip((p - lo) / max(hi - lo, .05), 0, 1.15)
    big = cv2.GaussianBlur(t, (0, 0), 2.2)
    t = .55 * t + .45 * big                                                     # masses before detail
    u = np.clip(np.arange(W, dtype=np.float32) / (W * .30), 0, 1)
    return np.clip(t ** (1.15 + lift), 0, 1) * (.12 + .88 * u * u * (3 - 2 * u))  # what is farthest from the middle is already in the dark


def sky(src, name, box):
    """Heavy clouds that can go on for ever: the picture laid over itself, half of it further on."""
    im = cv2.cvtColor(read(src, name)[..., :3], cv2.COLOR_BGR2GRAY).astype(np.float32) / 255
    h, w = im.shape
    x0, y0, x1, y1 = box
    im = cv2.resize(im[int(y0 * h):int(y1 * h), int(x0 * w):int(x1 * w)], (768, 768), interpolation=cv2.INTER_AREA)
    im = cv2.GaussianBlur(im, (0, 0), 5)
    im = im - cv2.GaussianBlur(im, (0, 0), 170) + .5
    u = np.abs(np.linspace(-1, 1, 768, endpoint=False))
    s = np.clip((1 - u) / .45, 0, 1)
    s = s * s * (3 - 2 * s)
    k = np.minimum.outer(s, s)
    other = np.roll(im[::-1], (384, 384), (0, 1))
    # each of them gives way where the other one has its own seam
    k2 = np.roll(k, (384, 384), (0, 1))
    k3 = np.roll(k, 384, 1)
    k4 = np.roll(k, 384, 0)
    all_ = (im * k + other * k2 + np.roll(im[:, ::-1], 384, 1) * k3 + np.roll(im, 384, 0) * k4) / (k + k2 + k3 + k4 + 1e-6)
    r = np.argsort(np.argsort(all_.ravel(), kind='stable'), kind='stable').reshape(all_.shape) / all_.size          # as much of every tone: how much of the picture is covered is then known
    return cv2.GaussianBlur(np.pad(r, 12, mode='wrap').astype(np.float32), (0, 0), 1.5)[12:-12, 12:-12]


def main():
    src, out, only = sys.argv[1], sys.argv[2], sys.argv[3:]
    airs = {False: sky(src, 'vues/seul_1', (0, 0, 1, .50)), True: sky(src, 'vues/rue_1', (0, 0, 1, .30))}
    for land, wings in VEILS.items():
        if only and land not in only:
            continue
        sheet = np.zeros((H, W * 2, 3), np.float32)
        sheet[..., 0] = airs[land in SMOKE]                                     # blue, for OpenCV the first
        for i, q in enumerate(wings):
            p, a = stands(src, q) if isinstance(q, list) else cut(src, *q)
            a[:, :2] = a[:, 2:3]
            sheet[:, i * W:(i + 1) * W, 2], sheet[:, i * W:(i + 1) * W, 1] = tone(p, a, TILTS.get(land, 0)), a
        cv2.imwrite(os.path.join(out, land + '_veil.webp'), (np.clip(sheet, 0, 1) * 255 + .5).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 80])


main()
