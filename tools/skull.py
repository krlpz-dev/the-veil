"""The skull of the dead knight: tools/skull.npz, which tools/gear.py puts under his helmet.
python3 tools/skull.py ScatteringSkull.glb [PREVIEW.png]      needs fast-simplification
It starts from the one Vladimir Petkovic has given to everybody (CC0, github.com/KhronosGroup/glTF-Sample-Assets, Models/ScatteringSkull). His face is made longer, his eyes and his nose larger, his chin narrower and his mouth comes open; then most faces go, fewer where one looks. V: one is his width; l: how light it is there."""
import io
import json
import os
import struct
import sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, grey_closing
from scipy.spatial import cKDTree

FACES, N = 8200, 420
step = lambda a, b, v: np.clip((v - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((v - a) / (b - a), 0, 1))


def read(path):
    b = open(path, 'rb').read()
    n = struct.unpack('<I', b[12:16])[0]
    j, raw = json.loads(b[20:20 + n]), b[28 + n:]
    def acc(i):
        a = j['accessors'][i]
        v = j['bufferViews'][a['bufferView']]
        k, t = dict(VEC3=3, VEC2=2, SCALAR=1)[a['type']], {5126: np.float32, 5125: np.uint32, 5123: np.uint16}[a['componentType']]
        return np.frombuffer(raw, t, a['count'] * k, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, k)
    p = j['meshes'][0]['primitives'][0]
    V, U, F = acc(p['attributes']['POSITION']).astype(float), acc(p['attributes']['TEXCOORD_0']), acc(p['indices']).reshape(-1, 3).astype(int)
    v = j['bufferViews'][j['images'][0]['bufferView']]
    A = np.asarray(Image.open(io.BytesIO(raw[v.get('byteOffset', 0):][:v['byteLength']])).convert('L')) / 255.
    h, w = A.shape
    a = A[(U[:, 1] % 1 * h).astype(int).clip(0, h - 1), (U[:, 0] % 1 * w).astype(int).clip(0, w - 1)]
    K, i = np.unique(np.round(V, 5), axis=0, return_inverse=True)
    i = i.ravel()
    F = i[F]
    return K, F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])], np.bincount(i, a) / np.bincount(i)


def shaped(V):
    """x across, y up, z in front of him; one is his width, and he looks straight ahead"""
    s, k = np.sin(np.radians(17)), np.cos(np.radians(17))                              # it was lying on its jaw
    V = np.stack([V[:, 0], V[:, 1] * k - V[:, 2] * s, V[:, 1] * s + V[:, 2] * k], 1)
    lo, hi = V.min(0), V.max(0)
    V = (V - (lo + hi) / 2) / (hi[0] - lo[0])
    tall = np.ptp(V[:, 1])
    d = .5 - V[:, 1] / tall                                                            # 0 at the top of his head, 1 under his chin
    front = step(-.1, .25, V[:, 2])
    #        top  brow  eyes   nose         teeth  bite   under  chin
    was = [0, .33, .55, .49 + .175, .74, .784, .802, .85, 1]
    now = [0, .37, .575, .715, .775, .826, .872, .915, 1.04]
    e = np.interp(d, was, now)
    e = d * 1.02 + (e - d * 1.02) * step(-.45, .1, V[:, 2])
    x = np.abs(V[:, 0])
    y = .5 - e
    V[:, 1] = y * 1.60
    V[:, 0] *= 1 - (.13 * step(.62, .80, e) + .20 * step(.80, 1.04, e)) * step(-.35, .1, V[:, 2])      # the jaw, then the chin
    eye = np.exp(-(((x - .24) / .20) ** 2 + ((e - .475) / .10) ** 2) ** 2) * front
    V[:, 1] += eye * (.014 * step(.47, .42, e) - .034 * step(.49, .54, e) * step(.10, .30, x))      # they hang towards the outside
    V[:, 0] *= 1 + .05 * eye
    nose = np.exp(-((x / .11) ** 2 + ((e - .63) / .09) ** 2) ** 2) * front
    V[:, 0] *= 1 + .16 * nose
    return V


def shade(V, F, a):
    """the night in what is hollow from where one looks at him: between two edges, the deeper the darker"""
    p = lambda c: ((c + 1.05) / 2.1 * N).astype(int).clip(0, N - 1)
    q = p(V[:, 1]) * N + p(V[:, 0])
    Z = np.full(N * N, -9.)
    np.maximum.at(Z, q, V[:, 2])
    Z = Z.reshape(N, N)
    Z = np.where(Z < -1, -.6, Z)
    Z = grey_closing(Z, (3, 3))
    across = grey_closing(Z, (1, 75)) - Z
    down = grey_closing(Z, (75, 1)) - Z
    hole = gaussian_filter(step(.035, .13, np.minimum(across, down * 1.6 + .02)), .8).ravel()[q]
    x, e = np.abs(V[:, 0]), .5 - V[:, 1] / 1.60
    deep = gaussian_filter(np.minimum(across, down * 1.6 + .02), .6).ravel()[q]
    u, v = (x - .24) / .20, (e - .480 - .10 * (x - .24)) / .108                        # square under the brow, and they hang towards the outside
    r = (np.abs(u) ** 2.7 + np.abs(v) ** 2.7) ** (1 / 2.7)
    eyes = np.maximum(step(1.15, .95, r) * step(.004, .045, deep), step(.98, .84, r))
    nose = step(1.2, .95, np.hypot(x / .12, (e - .63) / .115)) * step(.0, .03, deep)
    mouth = step(.36, .30, x) * step(.745, .775, e) * step(.93, .90, e)
    gap = mouth * step(.828, .836, e) * step(.874, .866, e)
    hole = np.maximum.reduce([hole * (1 - mouth) * np.maximum(step(.34, .40, e), step(.36, .42, x)) * (1 - .55 * step(.34, .42, x)), eyes, nose, gap])
    seen = step(-.05, .10, V[:, 2])
    hidden = step(.02, .06, Z.ravel()[q] - V[:, 2])
    l = np.clip((a - .22) / .66, 0, 1) ** 1.5
    l = l * (1 - mouth) + mouth * np.clip((a - .12) / .42, 0, 1)                       # his teeth are as light as the rest
    n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])                     # a light from above, on his left: what is turned away from it is darker, wherever he goes
    m = np.stack([np.bincount(F.ravel(), np.repeat(n[:, i], 3), len(V)) for i in range(3)], 1)
    m /= np.linalg.norm(m, axis=1, keepdims=True) + 1e-12
    l *= .42 + .58 * step(-.25, .85, m @ np.array([.42, .52, .74]))
    l *= 1 - seen * np.maximum(hole, .9 * hidden * (1 - mouth))
    return l


def worn(V, l):
    """it is old: stains, and a grain"""
    r = np.random.default_rng(3)
    k = r.normal(size=(26, 3)) * 13
    grain = np.sin(V @ k.T + r.random(26) * 6.3).sum(1) / 26 ** .5
    return np.clip(l * (1 + .10 * grain) * (1 - .14 * step(.2, 1.4, np.sin(V @ (k[:9] * .45).T + 1).sum(1) / 3) * step(.3, .0, V[:, 2])), 0, 1)


def fewer(V, F, l):
    import fast_simplification as fs
    c = np.array([0, -.15, .55])                                                       # seen from his mouth, what is far away is small
    d = V - c
    r = np.linalg.norm(d, axis=1, keepdims=True)
    W = c + d / r * r ** .55
    P, T = fs.simplify(W.astype(np.float32), F.astype(np.int32), target_count=FACES, agg=3)
    _, i = cKDTree(W).query(P)
    near = cKDTree(V).query(V[i], k=5)[1]
    return V[i], np.asarray(T, int), l[near].mean(1)


def main():
    V, F, a = read(sys.argv[1])
    V = shaped(V)
    l = worn(V, shade(V, F, a))
    V, F, l = fewer(V, F, l)
    np.savez_compressed(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'skull.npz'), V=np.round(V * 20000).astype(np.int16), F=F.astype(np.uint16), l=np.round(l * 255).astype(np.uint8))
    print(len(V), 'vertices', len(F), 'faces', np.round(np.ptp(V, axis=0), 3))


if __name__ == '__main__':
    main()
