"""Takes the outfit of the first hero apart: his hood, his coat and his boots become three pieces that somebody can find.

    python3 tools/wear_split.py HERO.glb OUT_DIR

Same faces, same painting: worn together they are the man he was. Two patches fill what each piece used to hide in the other:
the shoulders of the coat (the mantle, dyed like it) and the strap that crosses the mantle (undyed wool)."""
import io
import os
import sys
import numpy as np
from PIL import Image
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import chars_bake as bk
from chars_glb import Glb, norm
from chars_mesh import face_normals
from chars_paint import to_lab, to_rgb
from chars_unwrap import pack
from wear_build import export

PAGE = 512
HOOD, COAT, BOOTS, HOSE = 0, 1, 2, 3


def read(path):
    g = Glb(path)
    p = g.j['meshes'][0]['primitives'][0]
    a = {k: g.acc(v) for k, v in p['attributes'].items()}
    W = np.zeros((len(a['POSITION']), 24))
    np.put_along_axis(W, a['JOINTS_0'].astype(int), 0, 1)
    np.add.at(W, (np.arange(len(W))[:, None], a['JOINTS_0'].astype(int)), a['WEIGHTS_0'].astype(float))
    pages = [np.asarray(Image.open(io.BytesIO(bytes(g.image(k)))).convert('RGB')).astype(np.float64) for k in range(3)]
    return dict(V=a['POSITION'].astype(float), N=norm(a['NORMAL'].astype(float)), U=a['TEXCOORD_0'].astype(float), W=W, seg=a['_SEG'].reshape(-1).round().astype(int),
                cap=a['_CAP'].reshape(-1).round().astype(int), F=g.acc(p['indices']).reshape(-1, 3).astype(int), pages=pages)


def labels(h):
    """Which garment every face belongs to: by the colour of the cloth, then by who is around."""
    V, F, U = h['V'], h['F'], h['U']
    skin_ = h['cap'][F[:, 0]] == 0
    S = F[skin_]
    P, f, b = bk.scatter(V[S], 400_000)
    L = to_lab(bk.sample(h['pages'][0], (U[S][f] * b[..., None]).sum(1)) / 255)
    n, _ = face_normals(V, S)
    y, blue = P[:, 1], L[:, 2]
    lab = np.where((y > 1.22) & (blue > -.0125) & (blue < .012) & (L[:, 0] > .28) | (y > 1.40), HOOD, np.where(y < .56, np.where((blue > .012) & (y < .50), BOOTS, HOSE), COAT))
    q = np.c_[P, n[f] * .03]
    _, j = cKDTree(q).query(q, 24, workers=-1)
    for _ in range(4):
        lab = np.stack([(lab[j] == k).mean(1) for k in range(4)], 1).argmax(1)
    vote = np.stack([np.bincount(f, lab == k, len(S)) for k in range(4)], 1)
    own = vote.argmax(1)
    c = V[S].mean(1)
    none = vote.sum(1) == 0
    own[none] = lab[cKDTree(P).query(c[none])[1]]
    # a hem or a patch of the coat is pale too: the hood is all in one piece
    _, w = np.unique(np.round(V / 2e-4).astype(int), axis=0, return_inverse=True)
    whole = lambda k: islands(w.reshape(-1)[S[own == k]], w.max() + 1)
    i = whole(HOOD)
    own[np.nonzero(own == HOOD)[0][i != np.bincount(i).argmax()]] = COAT
    # below the hem the legs are the two pieces that go down into the boots
    own[c[:, 1] < .455] = BOOTS
    own[(own == BOOTS) & (c[:, 1] > .50)] = HOSE
    low = np.nonzero((own == HOSE) | (own == COAT) & (c[:, 1] < .80))[0]
    for side in (1, -1):                        # each leg is a tube: measured where it is bare, followed up under the hem
        k = V[S].reshape(-1, 3)
        k = k[(k[:, 1] > .455) & (k[:, 1] < .500) & (k[:, 0] * side > 0)]
        mid, half = (k.min(0) + k.max(0)) / 2, (k.max(0) - k.min(0)) / 2
        i = low[c[low, 0] * side > 0]
        q = V[S[i]]                             # one corner on the bare leg is enough: these faces are long
        up = (q[..., 1] - .48)[..., None] * [-.16 * side, .07]
        r = np.linalg.norm((q[..., [0, 2]] - mid[[0, 2]] - up) / (half[[0, 2]] * 1.15), axis=2)
        own[i] = np.where(((r < 1) & (q[..., 1] < .64)).any(1) | (c[i, 1] < .505), HOSE, COAT)
    out = np.full(len(F), -1)
    out[skin_] = own
    return out


def islands(F, n):
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]]])
    _, lab = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)), directed=False)
    return np.unique(lab[F[:, 0]], return_inverse=True)[1].reshape(-1)


def garment(h, faces, dyes=None):
    """Lays the charts of some faces on a page of their own and copies the painting there. dyes: (faces, function of the Lab colour)."""
    F, U = h['F'][faces], h['U']
    fc = islands(F, len(U))
    P = h['V'][F]
    area = np.linalg.norm(np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]), axis=1) / 2
    old = U[F] * h['pages'][0].shape[0]
    x = lambda a, b: a[..., 0] * b[..., 1] - a[..., 1] * b[..., 0]
    ppm = np.sqrt(np.abs(x(old[:, 1] - old[:, 0], old[:, 2] - old[:, 0])).sum() / 2 / area.sum())
    q = old / ppm
    flat = np.abs(x(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0])) / 2
    tone = to_lab(bk.sample(h['pages'][0], U[F].mean(1)) / 255)
    T = np.stack([np.bincount(fc, area * tone[:, k]) for k in range(3)], 1) / np.bincount(fc, area)[:, None]
    uv, t = pack(q, fc, flat, T, PAGE, 4)
    S = PAGE * 2
    at, f, b = bk.raster(uv, S)
    src = bk.lerp(U[F], f, b)
    # a chart may have been turned: what is written along its axes turns with it
    d0, d1 = np.stack([q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]], 2), np.stack([uv[:, 1] - uv[:, 0], uv[:, 2] - uv[:, 0]], 2)
    M = np.stack([(d1 @ np.linalg.pinv(d0))[fc == c].mean(0) for c in range(fc.max() + 1)])
    ang = np.arctan2(M[:, 1, 0] - M[:, 0, 1], M[:, 0, 0] + M[:, 1, 1])[fc][f]
    color = to_lab(bk.sample(h['pages'][0], src) / 255)
    if dyes is not None:
        k = dyes[0][f]
        color[k] = dyes[1](color[k])
    n = bk.sample(h['pages'][1], src) / 127.5 - 1
    u, v = n[:, 0], -n[:, 1]
    n = np.stack([np.cos(ang) * u - np.sin(ang) * v, -(np.sin(ang) * u + np.cos(ang) * v), n[:, 2]], 1)
    orm = bk.sample(h['pages'][2], src) / 255
    half = PAGE // 2
    big, small = bk.labels(at, fc[f].astype(np.int16), S, PAGE), bk.labels(at, fc[f].astype(np.int16), S, half)
    page = lambda v_, size, lab: bk.bleed(bk.image(at, v_, S, size)[0], lab, 4 if size == PAGE else 2).astype(np.float64)
    pages = [('color', to_rgb(page(color, PAGE, big)), 84), ('normal', norm(page(norm(n), half, small)) * .5 + .5, 88), ('orm', page(orm, half, small), 78)]
    return uv, pages, t


def part(h, F, uv):
    """Arrays of some faces, uv per corner."""
    v = F.reshape(-1)
    key = np.concatenate([v[:, None], np.round(uv.reshape(-1, 2) * 65536).astype(int)], 1)
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    k = v[first]
    return dict(pos=h['V'][k], nrm=h['N'][k], uv=uv.reshape(-1, 2)[first], W=h['W'][k], seg=h['seg'][k], cap=h['cap'][k], idx=inv.reshape(-1, 3))


def main(src, out):
    h = read(src)
    own, F, V = labels(h), h['F'], h['V']
    c = V[F].mean(1)
    capped = own < 0
    pair = np.sort(np.c_[h['seg'][F[:, 0]], h['cap'][F[:, 0]] - 1], 1)
    of = {(1, 2): HOOD, (0, 1): COAT, (1, 3): COAT, (3, 4): COAT, (1, 5): COAT, (5, 6): COAT, (0, 7): COAT, (0, 9): COAT, (7, 9): COAT, (7, 8): BOOTS, (9, 10): BOOTS}
    who = np.array([of[tuple(p)] if k else -1 for p, k in zip(pair, capped)])
    mantle = (own == HOOD) & (c[:, 1] < 1.45 - .5 * c[:, 2] + .01)
    print({n: int((own == k).sum()) for n, k in (('hood', HOOD), ('coat', COAT), ('boots', BOOTS), ('hose', HOSE))}, 'mantle', mantle.sum())
    # the strap over the mantle: what is not wool above its lower edge
    turn = lambda p: np.degrees(np.arctan2(p[:, 0], p[:, 2] + .02)) % 360
    bins = np.arange(0, 360, 10)
    a, M = turn(c), c[mantle]
    edge = np.array([np.percentile(M[np.abs((turn(M) - k + 180) % 360 - 180) < 9, 1], 6) for k in bins])
    strap = (own == COAT) & (c[:, 1] > np.interp(a, np.r_[bins, 360], np.r_[edge, edge[0]]) + .012) & (c[:, 2] > .05) & (np.abs(c[:, 0]) < .16)
    near = cKDTree(V[F[(own == HOOD) & ~mantle | mantle]].reshape(-1, 3))

    def caps(k):
        f = F[who == k]
        return part(h, f, h['U'][f])
    blue = lambda L: np.stack([L[:, 0] * .62, L[:, 1] * .3 - .002, L[:, 2] * .3 - .0155], 1)
    # hood
    f = np.nonzero(own == HOOD)[0]
    uv, pages, t = garment(h, f)
    m = {'hood': part(h, F[f], uv)}
    corner = uv.reshape(-1, 2)[near.query(V[F[strap]].reshape(-1, 3))[1]].reshape(-1, 3, 2)
    m['strap'] = part(h, F[strap], corner)
    m['cuts'] = caps(HOOD)
    export(os.path.join(out, 'hood.glb'), m, pages)
    print('hood', {k: len(v['idx']) for k, v in m.items()}, f'{t:.0f} px/m')
    # coat
    f = np.nonzero((own == COAT) | mantle)[0]
    uv, pages, t = garment(h, f, (own[f] == HOOD, blue))
    y = own[f] == HOOD
    m = {'coat': part(h, F[f[~y]], uv[~y]), 'yoke': part(h, F[f[y]], uv[y]), 'cuts': caps(COAT)}
    export(os.path.join(out, 'coat.glb'), m, pages)
    print('coat', {k: len(v['idx']) for k, v in m.items()}, f'{t:.0f} px/m')
    # boots, and the hose as it was, seen below the coat
    f = np.nonzero((own == BOOTS) | (own == HOSE))[0]
    uv, pages, t = garment(h, f)
    y = own[f] == HOSE
    m = {'boots': part(h, F[f[~y]], uv[~y]), 'hose': part(h, F[f[y]], uv[y]), 'cuts': caps(BOOTS)}
    export(os.path.join(out, 'boots.glb'), m, pages)
    print('boots', {k: len(v['idx']) for k, v in m.items()}, f'{t:.0f} px/m')


if __name__ == '__main__':
    main(*sys.argv[1:3])
