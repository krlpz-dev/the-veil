"""The skin of the bodies: transfer of the source painting to the new charts, then the repaint for a very dark night."""
import numpy as np
import cv2
import chars_bake as bk
from chars_glb import JI, SI, norm
from chars_config import CHARS
from chars_mesh import Rays, face_normals, openness
from scipy.spatial import cKDTree

S, SIZE, HALF = 2048, 1024, 512


def transfer(cid, m, s, chart, log):
    """Everything the painter needs, on the pages of the new body. chart: chart of every visible face."""
    F = m.F[m.vis]
    P0, uv, n0 = m.V[F], m.C['uv'][m.vis], m.C['n'][m.vis]
    at, f, b = bk.raster(uv, S)
    P, N = bk.lerp(P0, f, b), norm(bk.lerp(n0, f, b))
    SP = s['V'][s['F']]
    rays, (fn, _) = Rays(s['V'], s['F']), face_normals(s['V'], s['F'])
    sf, sb, miss = bk.project(rays, fn, P, N, SP)
    Q, suv, sn = bk.lerp(SP, sf, sb), bk.lerp(s['uv'], sf, sb), norm(bk.lerp(s['n'], sf, sb))
    off = np.linalg.norm(Q - P, axis=1)
    log(f'{len(at)} texels, {miss} without a ray, distance to the source p50 {np.percentile(off, 50) * 1e3:.1f} mm, p99 {np.percentile(off, 99) * 1e3:.1f} mm')
    color, mr = bk.sample(s['color'], suv), bk.sample(s['mr'], suv)[:, 1:]
    t = bk.sample(s['normal'], suv) / 127.5 - 1
    T, B = bk.gradients(SP, s['uv'], sf, sn)
    obj = norm(T * t[:, :1] - B * t[:, 1:2] + sn * t[:, 2:])
    hair = m.hair[m.vis][f]
    obj = np.where(hair[:, None], norm(obj + 3 * N), obj)           # tangled hair takes the light as one mass
    out = dict(at=at, chart=chart[f].astype(np.int16), hair=hair, color=color.astype(np.float16), mr=mr.astype(np.uint8))
    # shape of the surroundings, on the small page
    k = S // HALF
    key = at // S // k * HALF + at % S // k
    w = np.bincount(key, minlength=HALF * HALF)
    cell = np.nonzero(w)[0]
    mean = lambda a: np.stack([np.bincount(key, a[:, q], HALF * HALF)[cell] for q in range(a.shape[1])], 1) / w[cell, None]
    q, qn = mean(Q), norm(mean(obj))
    first = np.zeros(HALF * HALF, int)
    first[key] = np.arange(len(at))
    face = f[first[cell]]
    out.update(cell=cell, P=q.astype(np.float32), N=qn.astype(np.float32), seg=m.lab[m.vis][face].astype(np.uint8),
               bone=m.W[F].mean(1).argmax(1)[face].astype(np.uint8))
    geo = norm(mean(sn))
    out['wide'] = openness(rays, q, geo, 96, .30).astype(np.float32)
    out['near'] = openness(rays, q, geo, 48, .06).astype(np.float32)
    out['fold'] = bk.folds(q, geo, SP, fn).astype(np.float32)
    # what is under a skirt or in a pocket takes the colour of the open cloth nearest to it: when he moves and it shows, it is not a hole
    def borrow(c, cells, much, open_, reach, count, up=None):
        d, i = cKDTree(q[open_]).query(q[cells], count, distance_upper_bound=reach, workers=2)
        i = np.minimum(i, len(open_) - 1)
        w = np.where(np.isfinite(d), 1 / np.maximum(d, .002) ** 3, 0)
        if up is not None:                          # only from what hangs at its height or higher
            w *= q[open_][:, 1][i] > q[cells, 1:2] - up
        ok = w.sum(1) > 0
        w, i, g = w[ok], i[ok], cell[cells[ok]]
        fill, k = np.zeros((HALF * HALF, 3)), np.zeros(HALF * HALF)
        fill[g], k[g] = np.einsum('ij,ijk->ik', w / w.sum(1, keepdims=True), mean(c.astype(np.float64))[open_[i]]), much[ok]
        return (c * (1 - k[key, None]) + fill[key] * k[key, None]).astype(np.float16)
    if 'skirt' in CHARS[cid]:
        reach, waist = CHARS[cid]['skirt']
        low = (q[:, 1] < waist) & np.isin(out['seg'], [SI[x] for x in ('pelvis', 'thighL', 'thighR', 'shinL', 'shinR')])
        legs = np.nonzero(low & (out['wide'] < .62))[0]
        k = 1 - step(.42, .62, out['wide'][legs])
        cloth = np.nonzero(low & (out['wide'] > .66))[0]
        out['color'] = borrow(out['color'], legs, k, cloth, reach, 200, .01)
        obj = norm(borrow(obj, legs, k, cloth, reach, 200, .01).astype(np.float64))
        out['wide'][legs] += k * (.8 - out['wide'][legs])
        out['near'][legs] += k * (.95 - out['near'][legs])
        out['fold'][legs] *= 1 - k[:, None]
    shut = 1 - step(.15, .45, out['near'])
    hid = np.nonzero(shut > 0)[0]
    out['open'] = borrow(out['color'], hid, shut[hid], np.nonzero(out['near'] > .6)[0], .05, 12)
    T, B = bk.gradients(P0, uv, f, N)
    # inverse of the frame the shader builds: n = T x - B y + N z
    M = np.stack([T, -B, N], 2)
    tan = np.linalg.solve(M, obj[..., None])[..., 0]
    tan = norm(tan)
    tan[:, 2] = np.maximum(tan[:, 2], .05)
    out['normal'] = norm(tan).astype(np.float16)
    log('occlusion and folds done')
    return out


def step(a, b, x):
    x = np.clip((x - a) / (b - a), 0, 1)
    return x * x * (3 - 2 * x)


# What a body is made of, told by colour, place and metal map: later ones cover earlier ones.
# q: L a b (OKLab) x y z (metres, rest pose) roof (how much covers it from above) metal wide (openness at 30 cm) f1 f2 f3 (relief at 1, 3 and 7 cm) seg bone hair
def hero(q):
    hem = 1.338 + .095 * np.minimum(np.abs(q.x) / .25, 1.2) ** 2.2
    head = q.seg == SI['head']
    return {
        'wool': 1,
        'hood': step(-.6, .6, (q.y - hem) / .015 + 8 * q.f2) * (np.abs(q.x) < .29) * np.where(head, step(.34, .55, q.wide), 1),
        'navy': step(.016, .026, -q.b),
        'leather': step(.004, .010, q.a) * step(.010, .002, -q.b),
        'void': head * step(.55, .80, q.roof) * step(-.05, .0, q.z)}       # nobody has ever seen the face


def frais(q):
    return {'skin': 1, 'cloth': step(.0115, .0095, q.a) * step(1.52, 1.47, q.y) * step(.50, .54, q.y), 'apron': step(.48, .56, q.L) * step(1.54, 1.52, q.y) * step(.012, .010, q.a)}


def frais_f(q):
    return {'skin': 1, 'dress': step(.40, .47, q.L) * step(.001, .004, q.b) * step(1.42, 1.40, q.y) * step(.40, .45, q.y),
            'bodice': step(.34, .28, q.L) * step(.97, .99, q.y) * step(1.42, 1.38, q.y), 'hair': q.hair}


def ancien(q):
    iron = np.maximum(np.isin(q.bone, [JI['LeftShoulder'], JI['LeftArm']]) * step(1.325, 1.335, q.y) * step(.11, .125, q.x), (q.seg == SI['torso']) * step(1.445, 1.455, q.y))
    iron = np.maximum(iron, np.isin(q.bone, [JI['RightShoulder'], JI['RightArm']]) * step(1.345, 1.355, q.y) * step(-.13, -.145, q.x))
    return {'bone': 1, 'skull': (q.seg == SI['head']) * step(1.585, 1.60, q.y), 'iron': iron, 'rags': step(.007, .012, q.a), 'red': step(.020, .026, q.a)}


def abomination(q):
    chest = step(.02, .05, q.z) * step(1.62, 1.66, q.y) * step(2.36, 2.30, q.y) * step(.30, .24, np.abs(q.x))
    return {'skin': 1, 'rags': step(.41, .35, q.L), 'bone': chest * step(.009, .012, q.b)}


def noble(q):
    trim = step(.014, .024, q.b) * step(.36, .46, q.L)
    return {'plate': 1, 'cloth': step(.30, .12, q.metal) * step(.5, .4, q.L), 'skin': step(.58, .66, q.L) * step(.30, .12, q.metal), 'trim': cv2.dilate(trim, np.ones((3, 3)), iterations=2)}      # gilt borders, wide enough to be seen from far


WHAT = dict(hero=hero, frais=frais, frais_f=frais_f, ancien=ancien, abomination=abomination, noble=noble)
# For each: cloth (its pockets take the colour of what is open next to them); lightness of the source -> wanted lightness (OKLab), contrast round it; hue (a, b) and how much of it replaces the old one;
# edge: how much worn edges gain, and their hue; crease: how much folds lose; roughness and metal (None: from the source)
LOOK = {
    'hero': dict(
        wool=dict(cloth=True, at=(.205, .40), gain=1.7, floor=.24, hue=(-.002, -.020, .9), edge=(.10, -.002, .002), crease=.45, rough=.92),
        hood=dict(cloth=True, at=(.192, .54), gain=1.9, floor=.38, hue=(-.006, -.008, .9), edge=(.12, .0, .010), crease=.45, rough=.92),
        navy=dict(cloth=True, at=(.180, .36), gain=1.6, hue=(-.002, -.062, 1), edge=(.06, .0, -.045), crease=.45, rough=.92),
        leather=dict(at=(.275, .46), gain=1.35, hue=(.020, .040, .85), edge=(.14, .012, .034), crease=.50, rough=.55),
        void=dict(at=(.19, .10), gain=.5, hue=(0, -.01, 1), edge=(0, 0, 0), crease=0, rough=1)),
    'frais': dict(
        skin=dict(at=(.42, .50), gain=1.25, hue=(0, 0, 0), edge=(.07, .012, .022), crease=.50, rough=None),
        cloth=dict(cloth=True, at=(.42, .42), gain=1.25, floor=.26, hue=(0, 0, 0), edge=(.08, .004, .022), crease=.50, rough=.9),
        apron=dict(cloth=True, at=(.63, .70), gain=1.15, floor=.47, hue=(0, 0, 0), edge=(.05, .003, .022), crease=.45, rough=.9)),
    'frais_f': dict(
        skin=dict(at=(.45, .55), gain=1.2, hue=(0, 0, 0), edge=(.05, .004, .008), crease=.50, rough=None),
        dress=dict(cloth=True, at=(.55, .69), gain=1.35, floor=.42, hue=(0, 0, 0), edge=(.05, .002, .014), crease=.50, rough=.9),
        bodice=dict(cloth=True, at=(.187, .27), gain=1.4, hue=(.006, .006, .5), edge=(.10, .004, .012), crease=.45, rough=.7),
        hair=dict(at=(.231, .26), gain=.9, hue=(.002, .004, 1), edge=(0, 0, 0), crease=.30, rough=.55, top=.36)),
    'ancien': dict(
        bone=dict(at=(.345, .59), gain=1.55, hue=(-.002, .024, .85), edge=(.14, -.002, .022), crease=.60, rough=.75, metal=0),
        skull=dict(at=(.290, .66), gain=1.35, hue=(-.002, .024, .85), edge=(.10, -.002, .022), crease=.55, rough=.70, metal=0),
        iron=dict(at=(.275, .37), gain=1.4, hue=(-.002, -.010, .8), edge=(.22, .0, .006), crease=.45, rough=.42, metal=.6),
        rags=dict(cloth=True, at=(.296, .37), gain=1.3, floor=.24, hue=(.016, .022, .4), edge=(.10, .008, .020), crease=.55, rough=.95, metal=0),
        red=dict(cloth=True, at=(.342, .42), gain=1.35, floor=.28, hue=(.074, .038, .9), edge=(.08, .050, .030), crease=.55, rough=.95, metal=0)),
    'abomination': dict(
        skin=dict(at=(.465, .58), gain=1.3, hue=(0, 0, 0), edge=(.07, .006, .020), crease=.55, rough=None),
        rags=dict(cloth=True, at=(.325, .37), gain=1.35, floor=.24, hue=(.010, .018, .4), edge=(.09, .008, .022), crease=.50, rough=.92),
        bone=dict(at=(.36, .49), gain=1.5, hue=(.010, .032, .4), edge=(.12, .006, .032), crease=.60, rough=.7)),
    'noble': dict(
        plate=dict(at=(.300, .33), gain=1.3, hue=(-.002, -.010, .8), edge=(.12, .004, .012), crease=.50, rough=.36, metal=.34),
        cloth=dict(cloth=True, at=(.206, .30), gain=1.7, hue=(.001, -.008, .8), edge=(.09, .0, -.004), crease=.50, rough=.95, metal=0),
        skin=dict(at=(.716, .74), gain=1.1, hue=(0, 0, 0), edge=(.03, .002, .004), crease=.45, rough=.6, metal=0),
        trim=dict(at=(.605, .66), gain=.9, hue=(.014, .080, .9), edge=(.05, .014, .080), crease=.40, rough=.34, metal=.45)),
}


def to_lab(c):
    c = np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
    m = c @ np.array([[.4122214708, .2119034982, .0883024619], [.5363325363, .6806995451, .2817188376], [.0514459929, .1073969566, .6299787005]])
    return np.cbrt(m) @ np.array([[.2104542553, 1.9779984951, .0259040371], [.7936177850, -2.4285922050, .7827717662], [-.0040720468, .4505937099, -.8086757660]])


def to_rgb(l):
    m = (l @ np.array([[1, 1, 1], [.3963377774, -.1055613458, -.0894841775], [.2158037573, -.0638541728, -1.2914855480]])) ** 3
    c = np.clip(m @ np.array([[4.0767416621, -1.2684380046, -.0041960863], [-3.3077115913, 2.6097574011, -.7034186147], [.2309699292, -.3413193965, 1.7076147010]]), 0, 1)
    return np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)


def roof(s, P, N, reach=.30):
    """Share of the steep directions of the sky that something covers."""
    rays, out = Rays(s['V'], s['F']), np.zeros(len(P))
    way = [(0, 1, 0)] + [(np.sin(a) * .45, .89, np.cos(a) * .45) for a in np.radians((0, 60, -60, 100, -100))]
    for w in way:
        out += rays.hit(P + N * .004, np.tile(norm(np.array(w, float)), (len(P), 1)), reach)[0] >= 0
    return out / len(way)


class Q:
    pass


def paint(cid, d, s, log):
    c, cov = bk.image(d['at'], d['open'].astype(np.float64) / 255, S, SIZE)
    deep = to_lab(bk.image(d['at'], d['color'].astype(np.float64) / 255, S, SIZE)[0])[..., 0]
    r, half = bk.image(d['at'], d['mr'].astype(np.float64) / 255, S, HALF)
    n, _ = bk.page(d['at'], d['normal'].astype(np.float64), S, HALF)
    lab = to_lab(c)
    grow = lambda im: cv2.resize(im, (SIZE, SIZE), interpolation=cv2.INTER_LINEAR)
    cover = roof(s, d['P'].astype(float), d['N'].astype(float)) if cid == 'hero' else np.zeros(len(d['cell']))
    small, _ = bk.image(d['cell'], np.concatenate([d['wide'][:, None], d['near'][:, None], d['fold'], d['P'], cover[:, None]], 1).astype(np.float64), HALF, HALF)
    q = Q()
    q.wide, q.near, q.f1, q.f2, q.f3, q.x, q.y, q.z, q.roof = np.moveaxis(grow(small), 2, 0)
    q.L, q.a, q.b = np.moveaxis(lab, 2, 0)
    q.metal = grow(r[..., 1])
    sharp = lambda v: cv2.resize(bk.image(d['cell'], v[:, None].astype(np.float64), HALF, HALF)[0].reshape(HALF, HALF), (SIZE, SIZE), interpolation=cv2.INTER_NEAREST).round().astype(int)
    q.seg, q.bone = sharp(d['seg']), sharp(d['bone'])
    q.hair = bk.image(d['at'], d['hair'][:, None].astype(np.float64), S, SIZE)[0][..., 0]
    # how much of each material every texel is
    left, W = np.ones((SIZE, SIZE)), {}
    for name, w in reversed(WHAT[cid](q).items()):
        W[name] = left * np.clip(w, 0, 1)
        left = left - W[name]
    fine, mid = deep - bk.blur(deep, cov, 2.5), deep - bk.blur(deep, cov, 9)
    ridge = step(.05, .24, .55 * q.f1 + .45 * q.f2) * (.55 + .9 * np.clip(.5 + fine / .05, 0, 1))
    crease = step(.015, .15, -(.3 * q.f1 + .4 * q.f2 + .3 * q.f3))
    form = np.clip(.5 * q.f2 + .5 * q.f3, -.15, .15)
    shut = 1 - (.5 * q.near + .5 * q.wide)
    out, R, M = np.zeros((SIZE, SIZE, 3)), np.zeros((SIZE, SIZE)), np.zeros((SIZE, SIZE))
    for name, w in W.items():
        K = LOOK[cid][name]
        L = K['at'][1] + ((q.L if K.get('cloth') else deep) - K['at'][0]) * K['gain'] + .25 * fine + .25 * mid
        L = np.minimum(L, K.get('top', .95))
        L = L * (1 + .9 * form) * (1 - K['crease'] * crease) * (1 - .30 * shut ** 1.3)
        if 'floor' in K:                    # what the source keeps in the dark may open when he moves: dark, not a hole
            L = np.logaddexp(L / .03, K['floor'] / .03) * .03
        e, ea, eb = K['edge']
        L = L + e * ridge * (1.4 - L)
        ha, hb, hk = K['hue']
        a, b = q.a * (1 - hk) + ha * hk, q.b * (1 - hk) + hb * hk
        k = .7 * np.clip(ridge, 0, 1) * (e > 0)
        a, b = a * (1 - k) + ea * k, b * (1 - k) + eb * k
        out += w[..., None] * np.stack([np.clip(L, .06, .95), a, b], 2)
        R += w * (grow(r[..., 0]) if K['rough'] is None else K['rough'])
        M += w * (q.metal if K.get('metal') is None else K['metal'])
        if w[cov].mean() > .002:
            m = cov & (w > .6)
            log(f'{name:8s} {m.sum() / cov.sum():4.0%} lightness p5 p50 p95', np.percentile(L[m], [5, 50, 95]).round(2) if m.any() else '')
    own1, own2 = bk.labels(d['at'], d['chart'], S, SIZE), bk.labels(d['at'], d['chart'], S, HALF)
    c = to_rgb(bk.bleed(out, own1, 4).astype(np.float64))
    n = norm(bk.bleed(norm(n), own2, 2).astype(np.float64))
    ao = np.clip(.15 + .85 * small[..., 0] ** .9, 0, 1) * np.clip(.35 + .65 * small[..., 1], 0, 1)
    down = lambda im: cv2.resize(im, (HALF, HALF), interpolation=cv2.INTER_AREA)
    orm = bk.bleed(np.stack([ao, np.clip(down(R), .3, .95), down(M)], 2), own2, 2)
    return [('color', c, 84), ('normal', n * .5 + .5, 90), ('orm', orm, 80)]
