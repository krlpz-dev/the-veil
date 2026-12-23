"""Builds what a survivor is made of: his body, his hair and every piece of clothing, one small file each.

    python3 tools/wear_build.py BODY.npz OUT_DIR WORK_DIR [id ...] [--bake | --paint]

BODY.npz comes from wear_body.py. Pieces are described in wear_pieces.py: a pattern to sew (or a mass of hair) and the way it is painted.
Each one is cut along the same planes as the body, so whatever takes an arm takes the sleeve with it. No piece has a stump of its own:
the flesh is in the body. The cloth itself takes time to fall: it is kept in WORK_DIR. --bake starts again from the finished shapes,
--paint from what was read on them."""
import json
import os
import sys
import time
import numpy as np
import cv2
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import chars_bake as bk
import chars_build as cb
from chars_cut import Mesh, border_loops, cap_faces
from chars_glb import JI, SEGS, SI, Writer, norm, skin
from chars_mesh import Rays, away, corner_normals, decimate, face_normals, openness
from chars_paint import step, to_rgb
from chars_unwrap import unwrap

CID = 'hero'                                    # every cut is his


# ---- weights ----

def hang(P, body, own=None, k=14, soft=.030, rounds=6, F=None):
    """Cloth follows the skin under it: a soft mean of the nearest skin, then evened along the cloth. own: which skin counts."""
    V, W = body['V'], body['W']
    i = np.nonzero(own)[0] if own is not None else np.arange(len(V))
    d, j = cKDTree(V[i]).query(P, k)
    w = np.exp(-((d - d[:, :1]) / soft) ** 2)
    out = np.einsum('ij,ijk->ik', w / w.sum(1, keepdims=True), W[i[j]])
    if F is not None:
        e = np.unique(np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1), axis=0)
        from scipy.sparse import coo_matrix
        n = len(P)
        A = coo_matrix((np.ones(2 * len(e)), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (n, n)).tocsr()
        c = np.maximum(np.asarray(A.sum(1)), 1)
        for _ in range(rounds):
            out = .5 * out + .5 * (A @ out) / c
    return out / out.sum(1, keepdims=True)


# ---- noise ----

def noise(P, f, seed=0):
    """Smooth value noise of points in space, -1..1."""
    q = np.asarray(P, float) * f + 37.7 * (seed + 1)
    i = np.floor(q).astype(np.int64)
    t = q - i
    t = t * t * (3 - 2 * t)

    def h(a, b, c):
        n = (a * 374761393 + b * 668265263 + c * 2147483647 + seed * 1274126177) & 0xffffffff
        n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff
        return ((n ^ (n >> 16)) & 0xffff) / 32767.5 - 1
    out = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                w = (t[..., 0] if a else 1 - t[..., 0]) * (t[..., 1] if b else 1 - t[..., 1]) * (t[..., 2] if c else 1 - t[..., 2])
                out = out + w * h(i[..., 0] + a, i[..., 1] + b, i[..., 2] + c)
    return out


def fbm(P, f, seed=0, n=4):
    out, a = 0, .5
    for k in range(n):
        out = out + a * noise(P, f * 2.03 ** k, seed + k * 7)
        a *= .5
    return out


# ---- shape ----

def light(s, around, n=40):
    """How open every face is, at best, over the poses, with the body and the other clothes in the way."""
    out = np.zeros(len(s['F']))
    for p in s['frames']:
        V = skin(s['V'], s['W'], s['rot'], s['pos'], *p)
        VV, FF, k = [V], [s['F']], len(V)
        for a in around:
            VV.append(skin(a['V'], a['W'], s['rot'], s['pos'], *p))
            FF.append(a['F'] + k)
            k += len(a['V'])
        rays, (fn, _), c = Rays(np.vstack(VV), np.vstack(FF)), face_normals(V, s['F']), V[s['F']]
        for b in ((1 / 3, 1 / 3, 1 / 3), (.7, .15, .15), (.15, .7, .15), (.15, .15, .7)):
            out = np.maximum(out, openness(rays, np.einsum('ijk,j->ik', c, np.array(b)), fn, n, far=1.0, power=8))
    return out


def ready(s, around, covered, weight):
    V, F = s['V'], s['F']
    o = light(s, around)
    if covered is not None:
        o[covered[F].all(1)] = 0
    open_ = np.zeros(len(V))
    np.maximum.at(open_, F.ravel(), np.repeat(o, 3))
    dark = np.minimum(away(V, F, np.nonzero(open_ > .012)[0], .02), .02) / .02
    imp = np.clip(open_ / .2, .3, 1) ** 1.5 * (weight if weight is not None else 1)
    return imp * (1 - dark) + .01 * dark, dark[F].min(1) > .5


def shape(s, spec, around, log):
    """Source to cut, skinned, unwrapped small mesh."""
    budget = spec['tris']
    imp, lost = ready(s, around, s.get('covered'), s.get('weight'))
    log(f'{len(s["F"])} faces, {lost.mean():.0%} never seen')
    A = s.get('A') or {}                        # the lining, the ropes and the cloth are drawn on separate charts
    of = lambda k: (A[k][s['F']].mean(1) > .5) if k in A else np.zeros(len(s['F']), bool)
    tone = np.stack([.75 - .40 * of('in') - .25 * of('rope'), 0 * lost, .20 * of('rope')], 1)
    m0 = Mesh(s['V'], s['F'], np.concatenate([s['W'], imp[:, None]], 1), {'lost': np.tile(lost[:, None, None], (1, 3, 1)), 'tone': np.repeat(tone[:, None], 3, 1)})
    planes = cb.cut_all(CID, m0, s['pos'], True)
    if spec.get('solid'):                       # what belongs to one bone is not cut
        m0.lab[:] = SI[spec['solid'][0]]
    lo, hi, want = 0, len(m0.F), int(budget * 1.25)
    for _ in range(6):
        V, F, W, old = decimate(m0.V, m0.F, m0.W, m0.lab, want, m0.W[:, 24], spec.get('bend', .06))
        m = Mesh(V, F, W[:, :24], lab=m0.lab[old])
        if spec.get('solid'):
            m.W = np.tile(np.eye(24)[JI[spec['solid'][1]]], (len(m.V), 1))
        else:
            cb.clean_weights(m, .06, sleeves=spec.get('sleeves', True))
            if spec.get('closed') is not True:
                cb.sheets(m)
            m.W = cb.four(m.W)
        vis = m0.C['lost'][old, 0, 0] < .5
        n = vis.sum()
        if budget * .94 <= n <= budget:
            break
        lo, hi = (want, hi) if n < budget else (lo, want)
        want = int(np.clip(want + (budget * .97 - n) * 1.15, lo + 2, hi - 2))
    m.vis = vis
    fn, area = face_normals(m.V, m.F)
    dens = np.ones(len(m.F))
    if s.get('fine') is not None:               # where the painting must be sharper
        dens = 1 + s['fine'](m.V[m.F].mean(1))
    uv, chart = np.zeros((len(m.F), 3, 2)), np.full(len(m.F), -1)
    uv[vis], chart[vis], ppm = unwrap(m.V, m.F[vis], dens[vis], m0.C['tone'][old[vis], 0], size=spec['page'], gap=4)
    m.C = {'uv': uv, 'n': corner_normals(m.V, m.F, spec.get('sharp', 70))}
    m.chart = chart
    log(f'{len(s["F"])} -> {vis.sum()} triangles, {chart.max() + 1} charts, {ppm:.0f} px/m')
    return m, planes


def clear(m, skin_, gap=.0025, rounds=8):
    """A mesh with few faces sinks here and there into the skin it wraps: pushes it back out."""
    B = np.array([[1, 0, 0], [0, 1, 0], [0, 0, 1], [.5, .5, 0], [0, .5, .5], [.5, 0, .5], [1 / 3, 1 / 3, 1 / 3], [.6, .2, .2], [.2, .6, .2], [.2, .2, .6]])
    n = corner_normals(skin_['V'], skin_['F'], 180)
    N = np.zeros_like(skin_['V'])
    np.add.at(N, skin_['F'].ravel(), n.reshape(-1, 3))
    N, tree, F, V0 = norm(N), cKDTree(skin_['V']), m.F[m.vis], m.V.copy()
    for _ in range(rounds):
        P = np.einsum('kj,ijc->ikc', B, m.V[F]).reshape(-1, 3)
        d, j = tree.query(P)
        deep = np.minimum(gap - ((P - skin_['V'][j]) * N[j]).sum(1), .004)
        out = (np.repeat(face_normals(m.V, F)[0], len(B), 0) * N[j]).sum(1) > .3          # the side one sees, not the lining
        bad = np.nonzero((deep > 0) & (d < .02) & out)[0]
        if not len(bad):
            break
        f, w = bad // len(B), B[bad % len(B)]
        push, much = np.zeros_like(m.V), np.zeros(len(m.V))
        for c in range(3):
            v, k = F[f, c], w[:, c] * deep[bad]
            np.add.at(push, v, N[j[bad]] * k[:, None])
            np.maximum.at(much, v, k)
        m.V = m.V + norm(push) * much[:, None]
        far = m.V - V0
        r = np.linalg.norm(far, axis=1, keepdims=True)
        m.V = V0 + far * np.minimum(1, .010 / np.maximum(r, 1e-9))


# ---- bake ----

class Q:
    pass


def bake(m, s, spec, around, log):
    """What the painter needs to know, texel by texel: place, folds, openness, and whatever the pattern has written on its points."""
    S, half = spec['page'] * 2, spec['page'] // 2
    F = m.F[m.vis]
    P0, uv, n0 = m.V[F], m.C['uv'][m.vis], m.C['n'][m.vis]
    at, f, b = bk.raster(uv, S)
    P, N = bk.lerp(P0, f, b), norm(bk.lerp(n0, f, b))
    SP, (fn, _) = s['V'][s['F']], face_normals(s['V'], s['F'])
    sf, sb, miss = bk.project(Rays(s['V'], s['F']), fn, P, N, SP, spec.get('reach', .03), spec.get('skin', 0))
    nv = corner_normals(s['V'], s['F'])
    q, sn = bk.lerp(SP, sf, sb), norm(bk.lerp(nv, sf, sb))
    T, B = bk.gradients(P0, uv, f, N)
    tan = norm(np.linalg.solve(np.stack([T, -B, N], 2), sn[..., None])[..., 0])
    tan[:, 2] = np.maximum(tan[:, 2], .05)
    k = S // half
    key = at // S // k * half + at % S // k
    w = np.bincount(key, minlength=half * half)
    cell = np.nonzero(w)[0]
    # one texel speaks for its cell, the most central: a mean of two folds would lie buried between them
    mid = np.stack([np.bincount(key, q[:, c], half * half) for c in range(3)], 1) / np.maximum(w, 1)[:, None]
    o = np.lexsort((((q - mid[key]) ** 2).sum(1), key))
    o = o[np.r_[True, key[o][1:] != key[o][:-1]]]
    qm, nm = q[o], sn[o]
    VV, FF, z = [s['V']], [s['F']], len(s['V'])
    for a in around:
        VV.append(a['V'])
        FF.append(a['F'] + z)
        z += len(a['V'])
    rays = Rays(np.vstack(VV), np.vstack(FF))
    d = dict(at=at, chart=m.chart[m.vis][f].astype(np.int16), P=q.astype(np.float32), N=sn.astype(np.float32), normal=norm(tan).astype(np.float16), cell=cell,
             wide=openness(rays, qm, nm, 80, .30).astype(np.float32), near=openness(rays, qm, nm, 48, .05).astype(np.float32),
             fold=bk.folds(qm, nm, SP, fn, spec.get('radii', (.010, .025, .06)), count=200_000).astype(np.float32))
    for name, v in (s.get('A') or {}).items():
        d['A_' + name] = (v[s['F'][sf]] * sb).sum(1).astype(np.float32)
    log(f'{len(at)} texels, {miss} without a ray')
    return d


# ---- paint ----

def paint(d, spec, log):
    """Tones, relief and wear. The piece says what is where (what) and how it looks (look); extra() draws what is particular to it."""
    size = spec['page']
    S, half = size * 2, size // 2
    q = Q()
    im = lambda v: bk.image(d['at'], v.reshape(len(d['at']), -1).astype(np.float64), S, size)
    pos, cov = im(d['P'])
    q.P, q.cov = pos, cov
    q.x, q.y, q.z = np.moveaxis(pos, 2, 0)
    q.N = norm(im(d['N'])[0])
    grow = lambda v: cv2.resize(v, (size, size), interpolation=cv2.INTER_LINEAR)
    small, _ = bk.image(d['cell'], np.concatenate([d['wide'][:, None], d['near'][:, None], d['fold']], 1).astype(np.float64), half, half)
    q.wide, q.near, q.f1, q.f2, q.f3 = np.moveaxis(grow(small), 2, 0)
    q.A = {k[2:]: im(v)[0][..., 0] for k, v in d.items() if k.startswith('A_')}
    left, W = np.ones((size, size)), {}
    for name, w in reversed(spec['what'](q).items()):
        W[name] = left * np.clip(w, 0, 1)
        left = left - W[name]
    ridge = step(.05, .24, .55 * q.f1 + .45 * q.f2)
    crease = step(.015, .15, -(.3 * q.f1 + .4 * q.f2 + .3 * q.f3))
    form = np.clip(.5 * q.f2 + .5 * q.f3, -.15, .15)
    shut = 1 - (.5 * q.near + .5 * q.wide)
    out, R, M = np.zeros((size, size, 3)), np.zeros((size, size)), np.zeros((size, size))
    for name, w in W.items():
        K = spec['look'][name]
        L = K['L'] + K.get('mottle', .05) * fbm(pos, K.get('grain', 14), 3) * 2 + K.get('thread', .015) * noise(pos * K.get('way', [1, .07, 1]), 260, 5)
        L = L * (1 + K.get('form', .9) * form) * (1 - K.get('crease', .45) * crease) * (1 - .34 * shut ** 1.3)
        e, ea, eb = K.get('edge', (0, 0, 0))
        L = L + e * ridge * (1.4 - L)
        a, b = K['hue']
        k = .7 * ridge * (e > 0)
        out += w[..., None] * np.stack([L, a * (1 - k) + ea * k, b * (1 - k) + eb * k], 2)
        R += w * K.get('rough', .9)
        M += w * K.get('metal', 0)
    q.W, q.ridge, q.crease, q.form, q.shut, q.rough, q.metal = W, ridge, crease, form, shut, R, M
    q.lift = np.zeros((size, size))                 # drawn relief, metres: seams, quilting, rings
    if 'extra' in spec:
        out = spec['extra'](q, out)
    out[..., 0] = np.clip(out[..., 0], .06, .95)
    own1, own2 = bk.labels(d['at'], d['chart'], S, size), bk.labels(d['at'], d['chart'], S, half)
    c = to_rgb(bk.bleed(out, own1, 4).astype(np.float64))
    n, _ = bk.page(d['at'], d['normal'].astype(np.float64), S, half)
    if q.lift.any():
        h = cv2.resize(q.lift, (half, half), interpolation=cv2.INTER_AREA) * spec['ppm'] * .5
        gx, gy = cv2.Sobel(h, cv2.CV_64F, 1, 0, ksize=3) / 8, cv2.Sobel(h, cv2.CV_64F, 0, 1, ksize=3) / 8
        edge = cv2.erode((own2 >= 0).astype(np.uint8), np.ones((3, 3))) > 0
        n = n + np.stack([-gx, gy, np.zeros_like(gx)], 2) * edge[..., None]
    n = norm(bk.bleed(norm(n), own2, 2).astype(np.float64))
    ao = np.clip(.15 + .85 * small[..., 0] ** .9, 0, 1) * np.clip(.35 + .65 * small[..., 1], 0, 1)
    down = lambda v: cv2.resize(v, (half, half), interpolation=cv2.INTER_AREA)
    orm = bk.bleed(np.stack([ao, np.clip(down(q.rough), .3, .95), down(q.metal)], 2), own2, 2)
    L = out[..., 0][cov]
    log('lightness p5 p50 p95', np.percentile(L, [5, 50, 95]).round(2))
    return [('color', c, 84), ('normal', n * .5 + .5, 88), ('orm', orm, 78)]


# ---- file ----

def soup(m, planes=None, caps=False, vis=None):
    """Vertex and index arrays of the visible faces (corners that agree are shared), then the sections if asked."""
    vis = m.vis if vis is None else vis
    lab, F, uv, nrm = np.repeat(m.lab[vis], 3), m.F[vis].reshape(-1), m.C['uv'][vis].reshape(-1, 2), m.C['n'][vis].reshape(-1, 3)
    key = np.concatenate([F[:, None], lab[:, None], np.round(uv * 65536).astype(int), np.round(nrm * 200).astype(int)], 1)
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    v = F[first]
    r = dict(pos=[m.V[v]], nrm=[nrm[first]], uv=[uv[first]], W=[m.W[v]], seg=[lab[first]], cap=[np.zeros(len(v))], idx=[inv.reshape(-1, 3)])
    base = len(v)
    for (a, b), (n, ax) in (planes.items() if caps else ()):
        for x, y, nn in ((SI[a], SI[b], n), (SI[b], SI[a], -n)):
            c = cap_faces(m, border_loops(m, x, y), nn, ax, False)
            if c is None:
                continue
            k = c['src'] >= 0
            W = np.zeros((len(k), 24))
            W[k] = m.W[c['src'][k]]
            W[~k] = W[k].mean(0)
            for name, val in (('pos', c['pos']), ('nrm', np.tile(c['n'], (len(k), 1))), ('uv', c['uv']), ('W', W), ('seg', np.full(len(k), x)), ('cap', np.full(len(k), 1 + y)), ('idx', c['tri'] + base)):
                r[name].append(val)
            base += len(k)
    return {k: np.concatenate(v) for k, v in r.items()}


def export(path, parts, pages):
    """parts: name -> soup. One material for all."""
    w = Writer('the-veil wear')
    f = lambda a: a.astype(np.float32)
    w.j['meshes'], w.j['nodes'] = [], []
    for name, r in parts.items():
        o = np.argsort(-r['W'], axis=1)[:, :4]
        q = np.take_along_axis(r['W'], o, 1)
        q = np.round(q / q.sum(1, keepdims=True) * 255).astype(int)
        q[:, 0] += 255 - q.sum(1)
        o[q == 0] = 0
        A = {'POSITION': w.acc(f(r['pos']), 'VEC3', 34962, True), 'NORMAL': w.acc(np.round(norm(r['nrm']) * 127).astype(np.int8), 'VEC3', 34962, normalized=True),
             'TEXCOORD_0': w.acc(np.round(np.clip(r['uv'], 0, 1) * 65535).astype(np.uint16), 'VEC2', 34962, normalized=True), 'JOINTS_0': w.acc(o.astype(np.uint8), 'VEC4', 34962),
             'WEIGHTS_0': w.acc(q.astype(np.uint8), 'VEC4', 34962, normalized=True), '_SEG': w.acc(f(r['seg']), 'SCALAR', 34962), '_CAP': w.acc(f(r['cap']), 'SCALAR', 34962)}
        I = w.acc(r['idx'].reshape(-1).astype(np.uint16), 'SCALAR', 34963)
        w.j['meshes'].append({'name': name, 'primitives': [{'attributes': A, 'indices': I, 'material': 0}]})
        w.j['nodes'].append({'name': name, 'mesh': len(w.j['meshes']) - 1})
    im = [w.image(cb.webp(a, k), 'image/webp', n) for n, a, k in pages]
    w.j['samplers'] = [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 33071, 'wrapT': 33071}]
    w.j['textures'] = [{'sampler': 0, 'extensions': {'EXT_texture_webp': {'source': i}}} for i in im]
    w.j['materials'] = [{'name': 'wear', 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicRoughnessTexture': {'index': 2}}, 'normalTexture': {'index': 1}, 'occlusionTexture': {'index': 2}}]
    w.j['extensionsUsed'] = w.j['extensionsRequired'] = ['EXT_texture_webp', 'KHR_mesh_quantization']
    w.j['scenes'] = [{'name': 'Scene', 'nodes': list(range(len(parts)))}]
    w.write(path + '.tmp')
    os.replace(path + '.tmp', path)


def build(pid, spec, body, out, work, start):
    t0 = time.time()
    log = lambda *a: print(f'{pid} {time.time() - t0:5.1f}s', *a, flush=True)
    keep = os.path.join(work, spec.get('shape', pid) + '_shape.npz')                      # some only have a page of their own, on somebody else's shape
    if start and os.path.exists(keep):
        z = np.load(keep, allow_pickle=True)
        m = Mesh(z['V'], z['F'], z['W'], {'uv': z['uv'], 'n': z['n']}, z['lab'])
        m.vis, m.chart = z['vis'], z['chart']
        planes, baked = z['planes'].item(), z['baked'].item()
    else:
        start = ''
    if start != 'paint':
        s = spec['make'](body, work, log)
        s['rot'], s['pos'] = body['rot'], body['pos']
        around = spec['around'](body, work) if 'around' in spec else []
        if not start:
            s['frames'] = cb.frames(CID, s, spec.get('poses', 7))
            m, planes = shape(s, spec, around, log)
            if spec.get('off'):
                clear(m, body, spec['off'])
        baked = bake(m, s, spec, around, log)
        np.savez_compressed(keep + '.tmp.npz', V=m.V, F=m.F, W=m.W, uv=m.C['uv'], n=m.C['n'], lab=m.lab, vis=m.vis, chart=m.chart, planes=np.array(planes, object), baked=np.array(baked, object))
        os.replace(keep + '.tmp.npz', keep)
    a = m.V[m.F[m.vis]]
    u = m.C['uv'][m.vis] * spec['page']
    x = lambda p, q: p[..., 0] * q[..., 1] - p[..., 1] * q[..., 0]
    spec['ppm'] = np.sqrt(np.abs(x(u[:, 1] - u[:, 0], u[:, 2] - u[:, 0])).sum() / np.linalg.norm(np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]), axis=1).sum())
    pages = paint(baked, spec, log)
    parts = {} if 'shape' in spec else spec['parts'](m, planes) if 'parts' in spec else {pid: soup(m)}
    export(os.path.join(out, pid + '.glb'), parts, pages)
    log({k: (len(r['idx']), len(r['pos'])) for k, r in parts.items()}, f'{os.path.getsize(os.path.join(out, pid + ".glb")) / 1e3:.0f} KB')


if __name__ == '__main__':
    from wear_pieces import PIECES, load_body
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    out, work = args[1], args[2]
    os.makedirs(out, exist_ok=True)
    os.makedirs(work, exist_ok=True)
    B = load_body(args[0])
    B['out'], B['work'] = out, work
    for p in args[3:] or list(PIECES):
        build(p, PIECES[p], B, out, work, 'paint' if '--paint' in sys.argv else 'bake' if '--bake' in sys.argv else '')
