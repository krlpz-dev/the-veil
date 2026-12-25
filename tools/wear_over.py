#!/usr/bin/env python3
"""New cloth on shapes that exist already: mail, scales, quilted linen, fur. Only pages, no meshes: the game dresses the same cut with another page (src/data/wear.js, `page`).

    python3 tools/wear_over.py [public/assets/wear] [look.png] [names…]

Every dot of a page knows where it is on the man, so that a row of rings goes round him whatever the cut of the page. Nothing private goes in: only the garments of the game."""
import io, json, os, struct, sys
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter

HERE = os.path.dirname(os.path.abspath(__file__)); OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '..', 'public', 'assets', 'wear'); S = 1024
TYPES = {5120: 'i1', 5121: 'u1', 5122: '<i2', 5123: '<u2', 5125: '<u4', 5126: '<f4'}; SIZE = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}


def garment(name):
    b = open(os.path.join(OUT, name + '.glb'), 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; g = json.loads(b[20:20 + n]); data = b[28 + n:]

    def acc(i):
        a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; k = SIZE[a['type']]; T = np.dtype(TYPES[a['componentType']]); step = v.get('byteStride') or k * T.itemsize; at = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        return np.stack([np.frombuffer(data, T, a['count'], 0) if False else np.ndarray((a['count'],), T, data, at + c * T.itemsize, (step,)) for c in range(k)], 1).copy()
    ms = {}
    for m in g['meshes']:
        p = m['primitives'][0]; a = p['attributes']; uv = acc(a['TEXCOORD_0']).astype(float)
        if g['accessors'][a['TEXCOORD_0']]['componentType'] == 5123: uv /= 65535
        ms[m['name']] = dict(P=acc(a['POSITION']).astype(float), uv=uv, seg=acc(a['_SEG'])[:, 0], F=acc(p['indices']).reshape(-1, 3))
    pics = {i['name']: Image.open(io.BytesIO(data[(v := g['bufferViews'][i['bufferView']]).get('byteOffset', 0):][:v['byteLength']])).convert('RGB') for i in g['images']}
    return ms, pics


def spread(m):
    """Where every dot is: metres, and the part of him."""
    P = np.zeros((S, S, 3)); G = np.full((S, S), -1)
    for f in m['F']:
        t = m['uv'][f] * S; lo = np.maximum(np.floor(t.min(0)).astype(int) - 1, 0); hi = np.minimum(np.ceil(t.max(0)).astype(int) + 2, S)
        d = (t[1, 0] - t[0, 0]) * (t[2, 1] - t[0, 1]) - (t[2, 0] - t[0, 0]) * (t[1, 1] - t[0, 1])
        if abs(d) < 1e-9 or (hi <= lo).any(): continue
        x, y = np.meshgrid(np.arange(lo[0], hi[0]) + .5, np.arange(lo[1], hi[1]) + .5)
        b = ((x - t[0, 0]) * (t[2, 1] - t[0, 1]) - (t[2, 0] - t[0, 0]) * (y - t[0, 1])) / d; c = ((t[1, 0] - t[0, 0]) * (y - t[0, 1]) - (x - t[0, 0]) * (t[1, 1] - t[0, 1])) / d; a = 1 - b - c
        on = (a > -.02) & (b > -.02) & (c > -.02); q = a[..., None] * m['P'][f[0]] + b[..., None] * m['P'][f[1]] + c[..., None] * m['P'][f[2]]
        P[lo[1]:hi[1], lo[0]:hi[0]][on] = q[on]; G[lo[1]:hi[1], lo[0]:hi[0]][on] = m['seg'][f[0]]
    near = distance_transform_edt(G < 0, return_distances=False, return_indices=True); return P[tuple(near)], G[tuple(near)]


def round_him(P, G):
    """a: metres round the part of him that is there. b: metres along it, downwards."""
    a = np.zeros((S, S)); b = np.zeros((S, S))
    for s in np.unique(G):
        m = G == s; q = P[m]; c = q.mean(0)
        if 3 <= s <= 6: ax = np.linalg.svd((q - c)[::max(1, len(q) // 4000)], full_matrices=False)[2][0]; ax = ax * np.sign(ax[0] * (1 if c[0] > 0 else -1) or 1)
        else: ax = np.array([0, -1., 0]); c = np.array([c[0] if s >= 7 else 0, 0, c[2]])
        z = np.array([0, 0, 1.]) - ax * ax[2]; z /= np.linalg.norm(z); x = np.cross(ax, z); d = q - c; u, v = d @ x, d @ z; r = np.median(np.hypot(u, v)); a[m] = np.arctan2(u, v) * r; b[m] = d @ ax
    return a, b


rng = np.random.default_rng(4)
def fog(r): n = gaussian_filter(rng.normal(size=(S, S)), r, mode='wrap'); return n / n.std()
def lin(*c): return np.array(c, float)
def cells(a, b, w, h):
    """Rows of things, every other one moved by half: where one is in it, -1..1, and which one."""
    j = np.floor(b / h); x = a / w + .5 * (j % 2); i = np.floor(x); r = np.sin(i * 127.1 + j * 311.7) * 43758.5453; return (x - i) * 2 - 1, (b / h - j) * 2 - 1, r - np.floor(r)


def mail(a, b, P):
    x, y, r = cells(a, b, .0135, .0105); d = np.hypot(x * .95, y * .85); ring = np.exp(-((d - .68) / .22) ** 2); low = np.clip(fog(40) * .5 + .3, 0, 1)
    c = lin(.012, .012, .012) + ring[..., None] * lin(.20, .205, .20) * (.65 + .6 * r)[..., None]; c = c * (1 - .5 * low[..., None]) + lin(.10, .055, .03) * (.45 * low * ring)[..., None]
    return c, ring * .0016, .72 - .34 * ring, .75 * ring


def scale(a, b, P):
    x, y, r = cells(a, b, .034, .027); edge = y - (1 - .75 * x * x); on = edge < 0; d = np.where(on, -edge, .9 - edge); rim = np.exp(-(d / .16) ** 2); lift = np.where(on, .55 + .45 * y, .1)
    c = (lin(.15, .148, .14) * (.6 + .65 * r)[..., None]) * (.35 + .75 * np.clip(lift, 0, 1))[..., None] + lin(.16, .16, .15) * (rim * on)[..., None]; old = np.clip(fog(26) * .5, 0, 1)[..., None]
    return c * (1 - .55 * old) + lin(.075, .042, .025) * .55 * old, lift * .0042, .5 + .2 * old[..., 0] - .12 * rim, .7 * np.ones((S, S))


def quilt(a, b, P):
    u, v = (a + b) / .052, (a - b) / .052; d = np.minimum(np.abs(u - np.round(u)), np.abs(v - np.round(v))) * 2; puff = np.clip(d, 0, 1) ** .55; fine = fog(1.1); dirt = np.clip(fog(50) * .45 + .4, 0, 1)
    c = lin(.30, .265, .205) * (.35 + .75 * puff)[..., None] * (1 + .07 * fine)[..., None] * (1 - .45 * dirt)[..., None]; c[d < .07] *= .45; return c, puff * .0065 + fine * .0001, .92 - .05 * puff, 0 * d


def fur(a, b, P):
    n = np.zeros((S, S)); lock = np.zeros((S, S))
    for k, (w, h) in enumerate(((.022, .034), (.013, .024), (.007, .017))):
        x, y, r = cells(a + .004 * np.sin(b * 90 + k * 2), b + k * .007, w, h); t = np.clip(1 - np.abs(x) * (1.0 + .8 * (y + 1) / 2), 0, 1) * (.45 + .55 * r); n += t * (.55 ** k); lock += (.5 + .5 * y) * t * .4
    hair = np.sin(a * 5200 + 5 * fog(5)) * .5 + .5; n = np.clip(n / 1.3, 0, 1); c = lin(.055, .045, .038) + lin(.25, .215, .175) * (n * (.55 + .45 * hair))[..., None] * (.8 + .5 * np.clip(lock, 0, 1))[..., None]
    return c * (1 - .25 * np.clip(fog(40) * .5, 0, 1)[..., None]), n * .008 + hair * .0006, .95 - .1 * n, 0 * n


# ---- what poor people have on, and what the rich had made for themselves
def sack(a, b, P):
    u, v = a / .0042, b / .0042; x, y = np.sin(np.pi * u) ** 2, np.sin(np.pi * v) ** 2; over = np.where((np.floor(u) + np.floor(v)) % 2 > 0, x, y); slub = np.clip(1 + .22 * fog(3) + .15 * fog(12), .4, 1.6); dirt = np.clip(fog(44) * .5 + .35, 0, 1); hole = np.clip(fog(16) * 1.4 - 2.6, 0, 1)
    c = lin(.25, .20, .135) * ((.30 + .75 * over) * slub)[..., None] * (1 - .5 * dirt)[..., None] * (1 - .8 * hole)[..., None]; return c, over * .0011 - hole * .002, .95 - .04 * over, 0 * a


def hide(a, b, P):
    skin = fog(34) * .5 + fog(9) * .25; fold = np.exp(-(np.abs(fog(20)) / .07) ** 2); seam = np.abs((a / .16) - np.round(a / .16)) * .16; stitch = np.exp(-(seam / .0022) ** 2); knot = stitch * (np.sin(b * 420) > .2); hair = np.clip(fog(2) * .5 + .5, 0, 1) * (np.abs(fog(60)) > 1.2)
    c = lin(.155, .108, .072) * np.clip(1 + .35 * skin, .3, 1.8)[..., None] * (1 - .35 * fold)[..., None] * (1 - .75 * stitch)[..., None] + lin(.16, .13, .09) * (knot * .6)[..., None] + lin(.08, .066, .05) * hair[..., None]; return c, skin * .0012 - stitch * .002 + knot * .0016 + hair * .001, .82 + .1 * hair, 0 * a


def bands(a, b, P):
    y = (b / .062) % 1; edge = np.exp(-((y - .97) / .03) ** 2); shade = np.exp(-(y / .07) ** 2); r = np.hypot(((a / .055) % 1 - .5) * .055, (y - .86) * .062); nail = np.clip(1 - r / .0052, 0, 1) ** .5; grain = fog(2.2) * .10 + fog(18) * .2; cut = np.clip(fog(5) * fog(26) - 1.5, 0, 1)
    c = lin(.105, .062, .042) * np.clip(1 + grain, .3, 1.7)[..., None] * (1 - .8 * shade)[..., None] * (1 - .4 * cut)[..., None] + lin(.10, .066, .045) * edge[..., None] * .6; c = c * (1 - (nail > 0))[..., None] + lin(.19, .185, .17) * nail[..., None]
    return c, (1 - (1 - y) ** 2 * .6) * .005 + nail * .003 - cut * .001, .6 - .15 * edge, .7 * (nail > 0)


def rivets(a, b, P):
    x, y, r = cells(a, b, .036, .036); d = np.hypot(x, y) * .018; nail = np.clip(1 - d / .0050, 0, 1) ** .5; w = fog(1.0) * .12 + fog(24) * .2; line = np.exp(-(((b / .036) % 1 - .02) / .05) ** 2)
    c = lin(.062, .060, .060) * np.clip(1 + w, .3, 1.7)[..., None] * (1 - .35 * line)[..., None] * (1 - .5 * np.exp(-((d - .006) / .002) ** 2))[..., None]; c = c * (1 - (nail > 0))[..., None] + lin(.22, .215, .20) * nail[..., None]; return c, nail * .0034 - line * .0012, .9 - .5 * (nail > 0), .75 * (nail > 0)


def damask(a, b, P):
    u, v = a / .085, b / .115; j = np.floor(u) % 2; x = ((u % 1) - .5) * 2; y = (((v + .5 * j) % 1) - .5) * 2; r = np.hypot(x * 1.25, y); t = np.arctan2(y, np.abs(x) * 1.25); bud = r < .52 + .20 * np.cos(5 * t) + .08 * np.cos(11 * t); core = r < .22 + .07 * np.cos(4 * t); stem = np.abs(np.abs(x) - .82 - .12 * np.cos(y * np.pi)) < .055; on = gaussian_filter(((bud & ~core) | stem).astype(float), .8); pile = fog(1.2) * .1 + fog(30) * .16
    c = lin(.032, .030, .036) * np.clip(1 + pile, .4, 1.6)[..., None] + lin(.075, .070, .078) * (on * (1 + .3 * fog(1.5)))[..., None]; return c, on * -.0009 + fog(1.) * .0001, .9 - .42 * on, 0 * a


def straw(a, b, P):
    y = (b / .085) % 1; j = np.floor(b / .085); n = np.zeros((S, S)); top = np.zeros((S, S))
    for k, w in enumerate((.0058, .0044, .0033)): x, _, r = cells(a + .010 * np.sin(b * (14 + 9 * k) + k * 2 + j * 1.7), b * 0 + j * .01 + k, w, .01); t = np.clip(1 - np.abs(x), 0, 1) * (.4 + .6 * r) * (y < .70 + .30 * r); n = np.maximum(n, t); top = np.where(t >= n, r, top)
    shade = np.exp(-(y / .10) ** 2); tie = np.exp(-((y - .13) / .035) ** 2); c = lin(.020, .015, .009) + lin(.42, .325, .17) * (n * (.5 + .6 * top))[..., None]; c = c * (1 - .65 * shade)[..., None] * (1 - .55 * tie)[..., None]; return c, n * .004 + (1 - y) * -.004, .88 - .1 * n, 0 * a


def sheep(a, b, P):
    n = np.zeros((S, S)); fold = np.zeros((S, S))
    for k, w in enumerate((.026, .017, .011)):
        x, y, r = cells(a + .006 * np.sin(b * 70 + 3 * k), b + .005 * np.sin(a * 80 + k), w, w * .9); d = np.hypot(x, y); curl = .5 + .5 * np.cos(d * 9 + np.arctan2(y, x) * 2 + r * 6); t = np.clip(1.1 - d, 0, 1) * (.55 + .45 * curl) * (.6 + .4 * r); n = np.maximum(n, t); fold += t / 3
    dirt = np.clip(fog(38) * .5 + .3, 0, 1); c = lin(.10, .085, .065) + lin(.42, .375, .30) * (n ** 1.2)[..., None]; return c * (1 - .4 * dirt)[..., None], n * .010, .96 - .05 * n, 0 * a


def down(a, b, P):
    """white feathers, one over the other"""
    x, y, r = cells(a, b, .050, .040); edge = y - (1 - .9 * x * x); on = edge < 0; d = np.where(on, -edge, .9 - edge); q = np.exp(-(x / .06) ** 2) * on; barb = .5 + .5 * np.sin((y * 1.4 + np.abs(x) * 2.4) * 26); rim = np.exp(-(d / .12) ** 2); lift = np.where(on, .5 + .5 * y, .05)
    c = lin(.40, .395, .385) * ((.30 + .70 * np.clip(lift, 0, 1)) * (.82 + .18 * barb) * (.85 + .3 * r))[..., None] + lin(.10, .10, .10) * (q + rim * on * .6)[..., None]; return c * (1 - .3 * np.clip(fog(34) * .5, 0, 1))[..., None], lift * .005 + barb * .0004, .85 - .1 * rim, 0 * a


def singed(P, G, c):
    """A robe that has been too near a fire: its hem and the ends of its sleeves are charred, and the cloth has turned brown above that."""
    big, small = fog(26), fog(7); up = P[..., 1] - (.13 + .085 * big + .018 * small); arm = (G >= 3) & (G <= 6); up = np.where(arm, .355 + .012 * big + .006 * small - np.abs(P[..., 0]), up)
    for x, y, z, r in ((.07, .62, .2, .075), (-.14, .47, .2, .05), (.12, 1.0, .16, .035)): up = np.where(arm, up, np.minimum(up, np.linalg.norm(P - lin(x, y, z), axis=2) - r * (1 + .25 * small)))      # where sparks have fallen on it
    brown = np.exp(-np.clip(up, 0, None) / .05)[..., None]; char = 1 / (1 + np.exp(np.clip(up / .006, -30, 30)))[..., None]; ash = np.exp(-((up + .004) / .005) ** 2)[..., None] * np.clip(small * .5 + .4, 0, 1)[..., None]
    c = c * (1 - brown + brown * lin(.52, .33, .19)); return c * (1 - char) + lin(.0075, .0068, .0064) * char + lin(.05, .047, .043) * ash * .7, char[..., 0]


MAKE = {'mail': ('shirt', 'shirt', mail), 'mail_legs': ('hose', 'hose', mail), 'mail_hood': ('hood', 'hood', mail), 'scales': ('jerkin', 'jerkin', scale), 'quilt': ('jerkin', 'jerkin', quilt), 'fur': ('mantle', 'mantle', fur), 'singed': ('gown', 'gown', singed),
        'sack': ('shirt', 'shirt', sack), 'sack_hood': ('hood', 'hood', sack), 'hide': ('jerkin', 'jerkin', hide), 'bands': ('jerkin', 'jerkin', bands), 'rivets': ('jerkin', 'jerkin', rivets), 'damask': ('jerkin', 'jerkin', damask), 'straw': ('mantle', 'mantle', straw), 'sheep': ('mantle', 'mantle', sheep), 'down': ('mantle', 'mantle', down)}


def page(name, src, mesh, paint):
    if paint is singed: return bind(name, *again(src, mesh, paint))
    ms, old = garment(src); m = ms[mesh]; P, G = spread(m); a, b = round_him(P, G); c, h, rough, metal = paint(a, b, P)
    was = np.asarray(old['orm'].resize((S, S), Image.BICUBIC)).astype(float) / 255; ao = was[..., 0]; cloth = np.asarray(old['normal'].resize((S, S), Image.BICUBIC)).astype(float) / 127.5 - 1
    c = c * (.35 + .65 * ao)[..., None]                                                                       # the folds of the cut stay where they were
    per = np.linalg.norm(np.diff(P, axis=1, append=P[:, -1:]), axis=2); per = np.median(per[per > 1e-6]); gy, gx = np.gradient(h / per); n = np.dstack([cloth[..., 0] * .8 - gx, cloth[..., 1] * .8 - gy, np.maximum(cloth[..., 2], .3)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    other = {k: v for k, v in ms.items() if k != mesh}                                                        # the strap and the cut flesh of the same file keep their own page
    if other:
        q = np.asarray(old['color'].resize((S, S), Image.BICUBIC)).astype(float) / 255; keep = np.zeros((S, S), bool)
        for o in other.values():
            for f in o['F']: t = o['uv'][f] * S; lo, hi = np.floor(t.min(0)).astype(int) - 1, np.ceil(t.max(0)).astype(int) + 2; keep[max(lo[1], 0):hi[1], max(lo[0], 0):hi[0]] = True
    srgb = np.where(np.clip(c, 0, 1) <= .0031308, c * 12.92, 1.055 * np.clip(c, 1e-6, 1) ** (1 / 2.4) - .055)
    if other: own = np.zeros((S, S), bool); [own.__setitem__(np.s_[max(int(t[:, 1].min()), 0):int(t[:, 1].max()) + 2, max(int(t[:, 0].min()), 0):int(t[:, 0].max()) + 2], True) for t in (m['uv'][f] * S for f in m['F'])]; keep &= ~own; srgb[keep] = q[keep]
    return bind(name, srgb, n * .5 + .5, np.dstack([ao, np.clip(rough, 0, 1), np.clip(metal, 0, 1)]))


def again(src, mesh, paint):
    """The same cloth, to which something has happened since."""
    ms, old = garment(src); P, G = spread(ms[mesh]); p = {k: np.asarray(v.resize((S, S), Image.BICUBIC)).astype(float) / 255 for k, v in old.items()}
    q = p['color']; c, char = paint(P, G, np.where(q <= .04045, q / 12.92, ((q + .055) / 1.055) ** 2.4)); c = np.clip(c, 0, 1); p['orm'][..., 1] += (.96 - p['orm'][..., 1]) * char
    return np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 1e-6, 1) ** (1 / 2.4) - .055), p['normal'], p['orm']


def bind(name, srgb, n, orm):
    img = lambda v, s, ql: (lambda o: (Image.fromarray((np.clip(v, 0, 1) * 255 + .5).astype(np.uint8)).resize((s, s), Image.LANCZOS).save(o, 'WEBP', quality=ql, method=6), o.getvalue())[1])(io.BytesIO())
    pages = [('color', img(srgb, 512, 80)), ('normal', img(n, 256, 84)), ('orm', img(orm, 256, 78))]
    data = b''; views = []
    for _, p in pages: views.append(dict(buffer=0, byteOffset=len(data), byteLength=len(p))); data += p + b'\0' * (-len(p) % 4)
    j = json.dumps(dict(asset=dict(version='2.0', generator='the-veil wear_over'), meshes=[], bufferViews=views, buffers=[dict(byteLength=len(data))], images=[dict(name=k, mimeType='image/webp', bufferView=i) for i, (k, _) in enumerate(pages)]), separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
    open(os.path.join(OUT, name + '.glb'), 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(data)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(data), b'BIN\0') + data)
    print(name, len(data)); return Image.open(io.BytesIO(pages[0][1])), Image.open(io.BytesIO(pages[1][1])).resize((512, 512))


if __name__ == '__main__':
    pics = [page(k, *v) for k, v in MAKE.items() if len(sys.argv) < 4 or k in sys.argv[3:]]
    if len(sys.argv) > 2: W = Image.new('RGB', (512 * len(pics), 1024)); [(W.paste(a, (512 * i, 0)), W.paste(b, (512 * i, 512))) for i, (a, b) in enumerate(pics)]; W.resize((W.width // 2, 512)).save(sys.argv[2])
