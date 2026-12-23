"""What one garment hides of another: those faces go last in the file, and the game leaves them out when that garment is worn.

    python3 tools/wear_cover.py DIR

Every mesh gets extras.ranges = [[mask, how many indices], ...]: a range is drawn when nothing that is worn has a bit of its mask."""
import json
import os
import struct
import sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from chars_glb import Glb, norm
from chars_mesh import Rays, face_normals

TOP, MANTLE, JERKIN, COAT, HOOD = 1, 2, 4, 8, 16
# bit -> the ways it can be worn; a face is hidden when every one of them hides it
# (the head closes the collars; it cannot hide itself, so nobody looks down his own neck)
HEAD = 'body/head'
WAYS = {TOP: (['shirt/shirt', HEAD], ['coat/coat', 'mantle/mantle', HEAD]), MANTLE: (['mantle/mantle', HEAD],), HOOD: (['hood/hood', 'hood/strap'],), JERKIN: (['jerkin/jerkin', HEAD],), COAT: (['coat/coat', 'mantle/mantle'],)}
STEEP = {COAT: 50}
WAIST = .79                                     # no top is shorter than that: whatever the hips are, nothing of the legs shows above
COLLAR = 1.46                                   # and the coat is closed up to there
UNDER = {'body/head': (COAT,), 'shirt/shirt': (MANTLE, JERKIN, HOOD), 'jerkin/jerkin': (MANTLE, HOOD), 'gown/gown': (MANTLE, HOOD), 'coat/coat': (MANTLE,), 'rags/rags': (TOP,), 'breeches/breeches': (TOP,), 'hose/hose': (TOP,)}
DEEP = {TOP: .07, MANTLE: .035, HOOD: .035, JERKIN: .055, COAT: .05}          # cloth that sticks out by less than that is hidden too


def mesh(d, name):
    f, m = name.split('/')
    g = Glb(os.path.join(d, f + '.glb'))
    p = next(q for q in g.j['meshes'] if q['name'] == m)['primitives'][0]
    return g.acc(p['attributes']['POSITION']).astype(float), g.acc(p['indices']).reshape(-1, 3).astype(int)


def looks(steep=90):
    """Where one may look from: all round, from the level of the eyes to straight above."""
    out = []
    for pitch, n in ((2, 16), (25, 14), (45, 12), (68, 8), (90, 1)):
        if pitch > steep:
            break
        a, p = np.arange(n) * 2 * np.pi / n, np.radians(pitch)
        out += [np.array([np.sin(k) * np.cos(p), np.sin(p), np.cos(k) * np.cos(p)]) for k in a]
    return np.array(out)


def hidden(V, F, parts, deep, steep=90):
    """Faces nobody can see once these parts are worn."""
    k = np.cumsum([0] + [len(p[0]) for p in parts])
    R = Rays(np.vstack([p[0] for p in parts]), np.vstack([p[1] + k[i] for i, p in enumerate(parts)]))
    n, _ = face_normals(V, F)
    a = V[F]
    c = a.mean(1)
    P = np.concatenate([c[:, None], a * .9 + c[:, None] * .1], 1)
    seen = np.zeros(len(F), bool)
    for d in looks(steep):
        q = np.nonzero((n @ d > -.2) & ~seen)[0]
        if not len(q):
            break
        o = (P[q] - n[q, None] * deep).reshape(-1, 3)
        free = np.asarray(R.free(o, np.tile(d, (len(o), 1)), 3.)).reshape(len(q), 4) > .5
        seen[q[free.any(1)]] = True
    return ~seen


def tucked(V, F, parts, over=.06, poke=.035, margin=.015):
    """Faces that lie just under these parts, or stick out through them by a little: the two move apart when he lifts an arm.
    The last `margin` metres under the hem stay."""
    from scipy.spatial import cKDTree
    k = np.cumsum([0] + [len(p[0]) for p in parts])
    R = Rays(np.vstack([p[0] for p in parts]), np.vstack([p[1] + k[i] for i, p in enumerate(parts)]))
    n, _ = face_normals(V, F)
    a = V[F]
    c = a.mean(1)
    P, N = np.concatenate([c[:, None], a], 1).reshape(-1, 3), np.repeat(n, 4, 0)
    hit = lambda d, l: np.asarray(R.free(P, d, l)).reshape(-1, 4) < .5
    in_ = (hit(N, over) | hit(-N, poke)).sum(1) >= 3
    if in_.all() or not in_.any():
        return in_
    return in_ & (cKDTree(c[~in_]).query(c)[0] > margin)


def write(path, order):
    """order: mesh name -> (faces order, ranges). Same file, indices in another order."""
    b = open(path, 'rb').read()
    n = struct.unpack('<I', b[12:16])[0]
    j, bin_ = json.loads(b[20:20 + n]), bytearray(b[28 + n:])
    for m in j['meshes']:
        if m['name'] not in order:
            m.pop('extras', None)
            continue
        o, ranges = order[m['name']]
        a = j['accessors'][m['primitives'][0]['indices']]
        v = j['bufferViews'][a['bufferView']]
        at = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        t = {5123: np.uint16, 5125: np.uint32}[a['componentType']]
        f = np.frombuffer(bytes(bin_[at:at + a['count'] * t().itemsize]), t).reshape(-1, 3)
        bin_[at:at + a['count'] * t().itemsize] = f[o].astype(t).tobytes()
        m['extras'] = {'ranges': ranges}
    s = json.dumps(j, separators=(',', ':')).encode()
    s += b' ' * (-len(s) % 4)
    out = struct.pack('<III', 0x46546C67, 2, 28 + len(s) + len(bin_)) + struct.pack('<II', len(s), 0x4E4F534A) + s + struct.pack('<II', len(bin_), 0x004E4942) + bytes(bin_)
    open(path + '.tmp', 'wb').write(out)
    os.replace(path + '.tmp', path)


def main(d):
    know = {k: [[mesh(d, n) for n in way] for way in ways] for k, ways in WAYS.items()}
    files = {}
    for name, bits in UNDER.items():
        V, F = mesh(d, name)
        mask = np.zeros(len(F), int)
        for b in bits:
            mask |= b * np.all([hidden(V, F, way, DEEP[b], STEEP.get(b, 90)) for way in know[b]], 0)
        for b in {MANTLE, HOOD} & set(bits):
            mask |= b * tucked(V, F, [p for p, n in zip(know[b][0], WAYS[b][0]) if n != HEAD])
        if TOP in bits:
            mask |= TOP * (V[F][..., 1].min(1) > WAIST)
        if COAT in bits:
            mask |= COAT * (V[F][..., 1].max(1) < COLLAR)
        o = np.argsort(mask, kind='stable')
        u, c = np.unique(mask, return_counts=True)
        f, m = name.split('/')
        files.setdefault(f, {})[m] = (o, [[int(a), int(n) * 3] for a, n in zip(u, c)])
        print(name, dict(zip(u.tolist(), c.tolist())))
    for f, order in files.items():
        write(os.path.join(d, f + '.glb'), order)


if __name__ == '__main__':
    main(sys.argv[1])
