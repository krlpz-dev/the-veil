"""Small GLB reader and writer (numpy only) and the skeleton conventions shared by the character tools."""
import json
import struct
import numpy as np

# The 24 joints, in the order every file of the game uses (skin.joints, anim.json, physics).
JOINTS = ['Hips', 'Spine02', 'Spine01', 'Spine', 'neck', 'Head', 'head_end', 'headfront',
          'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand',
          'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand',
          'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase',
          'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase']
PARENT = {'Hips': None, 'Spine02': 'Hips', 'Spine01': 'Spine02', 'Spine': 'Spine01', 'neck': 'Spine', 'Head': 'neck',
          'head_end': 'Head', 'headfront': 'Head',
          'LeftShoulder': 'Spine', 'LeftArm': 'LeftShoulder', 'LeftForeArm': 'LeftArm', 'LeftHand': 'LeftForeArm',
          'RightShoulder': 'Spine', 'RightArm': 'RightShoulder', 'RightForeArm': 'RightArm', 'RightHand': 'RightForeArm',
          'LeftUpLeg': 'Hips', 'LeftLeg': 'LeftUpLeg', 'LeftFoot': 'LeftLeg', 'LeftToeBase': 'LeftFoot',
          'RightUpLeg': 'Hips', 'RightLeg': 'RightUpLeg', 'RightFoot': 'RightLeg', 'RightToeBase': 'RightFoot'}
JI = {n: i for i, n in enumerate(JOINTS)}
PARENT_I = [JI[PARENT[n]] if PARENT[n] else -1 for n in JOINTS]

SEGS = ['pelvis', 'torso', 'head', 'armL', 'foreL', 'armR', 'foreR', 'thighL', 'shinL', 'thighR', 'shinR', 'extra']
SI = {n: i for i, n in enumerate(SEGS)}
SEG_PARENT = [-1, 0, 1, 1, 3, 1, 5, 0, 7, 0, 9, 0]

COMP = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
CODE = {np.dtype(v): k for k, v in COMP.items()}
SIZE = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


class Glb:
    def __init__(self, path):
        b = open(path, 'rb').read()
        n = struct.unpack('<I', b[12:16])[0]
        self.j = json.loads(b[20:20 + n])
        self.b = b[20 + n + 8:]

    def acc(self, i):
        a = self.j['accessors'][i]
        bv = self.j['bufferViews'][a['bufferView']]
        n, dt = SIZE[a['type']], np.dtype(COMP[a['componentType']])
        off = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
        stride = bv.get('byteStride') or n * dt.itemsize
        raw = np.frombuffer(self.b, np.uint8, stride * (a['count'] - 1) + n * dt.itemsize, off)
        if stride == n * dt.itemsize:
            out = np.frombuffer(raw.tobytes(), dt).reshape(a['count'], n)
        else:
            idx = np.arange(a['count'])[:, None] * stride + np.arange(n * dt.itemsize)[None]
            out = np.frombuffer(raw[idx].tobytes(), dt).reshape(a['count'], n)
        if a.get('normalized'):
            out = out.astype(np.float32) / np.iinfo(dt).max
        return out

    def image(self, i):
        bv = self.j['bufferViews'][self.j['images'][i]['bufferView']]
        o = bv.get('byteOffset', 0)
        return self.b[o:o + bv['byteLength']]


class Writer:
    """Collects accessors, images and json, then writes one binary glTF file."""

    def __init__(self, generator='the-veil chars'):
        self.j = {'asset': {'version': '2.0', 'generator': generator}, 'scene': 0, 'scenes': [], 'nodes': [], 'meshes': [],
                  'accessors': [], 'bufferViews': [], 'buffers': []}
        self.b = bytearray()

    def view(self, data, target=None):
        while len(self.b) % 4:
            self.b.append(0)
        v = {'buffer': 0, 'byteOffset': len(self.b), 'byteLength': len(data)}
        if target:
            v['target'] = target
        self.b += data
        self.j['bufferViews'].append(v)
        return len(self.j['bufferViews']) - 1

    def acc(self, arr, typ, target=None, minmax=False, normalized=False):
        arr = np.ascontiguousarray(arr)
        n = SIZE[typ]
        a = {'bufferView': len(self.j['bufferViews']), 'componentType': CODE[arr.dtype], 'count': arr.size // n, 'type': typ}
        gap = -n * arr.itemsize % 4 if target == 34962 else 0
        if gap:                         # vertex attributes start on multiples of 4 bytes
            self.view(np.pad(arr.reshape(-1, n), ((0, 0), (0, gap // arr.itemsize))).tobytes(), target)
            self.j['bufferViews'][-1]['byteStride'] = n * arr.itemsize + gap
        else:
            self.view(arr.tobytes(), target)
        if normalized:
            a['normalized'] = True
        if minmax:
            r = arr.reshape(-1, n)
            a['min'], a['max'] = [float(x) for x in r.min(0)], [float(x) for x in r.max(0)]
        self.j['accessors'].append(a)
        return len(self.j['accessors']) - 1

    def image(self, data, mime, name):
        self.j.setdefault('images', []).append({'bufferView': self.view(data), 'mimeType': mime, 'name': name})
        return len(self.j['images']) - 1

    def write(self, path):
        while len(self.b) % 4:
            self.b.append(0)
        self.j['buffers'] = [{'byteLength': len(self.b)}]
        js = json.dumps(self.j, separators=(',', ':')).encode()
        js += b' ' * (-len(js) % 4)
        with open(path, 'wb') as f:
            f.write(struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(js) + 8 + len(self.b)))
            f.write(struct.pack('<I4s', len(js), b'JSON') + js)
            f.write(struct.pack('<I4s', len(self.b), b'BIN\0') + bytes(self.b))


# ---- maths ----

def norm(v, axis=-1):
    return v / np.maximum(np.linalg.norm(v, axis=axis, keepdims=True), 1e-12)


def mat_quat(m):
    """Rotation matrix to quaternion xyzw."""
    t = np.trace(m)
    if t > 0:
        s = np.sqrt(t + 1) * 2
        q = [(m[2, 1] - m[1, 2]) / s, (m[0, 2] - m[2, 0]) / s, (m[1, 0] - m[0, 1]) / s, s / 4]
    else:
        i = int(np.argmax(np.diag(m)))
        j, k = (i + 1) % 3, (i + 2) % 3
        s = np.sqrt(max(m[i, i] - m[j, j] - m[k, k] + 1, 1e-12)) * 2
        q = [0, 0, 0, (m[k, j] - m[j, k]) / s]
        q[i], q[j], q[k] = s / 4, (m[j, i] + m[i, j]) / s, (m[k, i] + m[i, k]) / s
    q = np.array(q)
    return q / np.linalg.norm(q)


def quat_mat(q):
    x, y, z, w = np.asarray(q, float) / np.linalg.norm(q)
    return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                     [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                     [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])


def axis_rot(axis, a):
    """Rotation matrix about a unit axis."""
    axis = np.asarray(axis, float) / np.linalg.norm(axis)
    x, y, z = axis
    c, s = np.cos(a), np.sin(a)
    k = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]])
    return np.eye(3) * c + s * k + (1 - c) * np.outer(axis, axis)


def ortho(m):
    """Nearest rotation of a 3x3 matrix (drops scale and drift)."""
    u, _, vt = np.linalg.svd(m)
    r = u @ vt
    if np.linalg.det(r) < 0:
        u[:, -1] *= -1
        r = u @ vt
    return r


def rest_world(glb):
    """World rest transforms of the 24 joints from the inverse bind matrices: rotations and positions in metres, in JOINTS order."""
    s = glb.j['skins'][0]
    ib = glb.acc(s['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1).astype(float)
    names = [glb.j['nodes'][n]['name'] for n in s['joints']]
    rot, pos = np.zeros((24, 3, 3)), np.zeros((24, 3))
    for k, n in enumerate(names):
        m = np.linalg.inv(ib[k])
        rot[JI[n]], pos[JI[n]] = ortho(m[:3, :3]), m[:3, 3]
    return rot, pos, names


def local_of(rot, pos):
    """Local transforms (parent space) of world transforms."""
    lr, lp = np.zeros_like(rot), np.zeros_like(pos)
    for i, p in enumerate(PARENT_I):
        if p < 0:
            lr[i], lp[i] = rot[i], pos[i]
        else:
            lr[i], lp[i] = rot[p].T @ rot[i], rot[p].T @ (pos[i] - pos[p])
    return lr, lp


def world_of(lr, lp):
    rot, pos = np.zeros_like(lr), np.zeros_like(lp)
    for i, p in enumerate(PARENT_I):  # JOINTS lists parents before children
        if p < 0:
            rot[i], pos[i] = lr[i], lp[i]
        else:
            rot[i], pos[i] = rot[p] @ lr[i], rot[p] @ lp[i] + pos[p]
    return rot, pos


def skin(v, w, rot0, pos0, rot1, pos1):
    """Linear blend skinning. w: dense (n, 24)."""
    out = np.zeros_like(v)
    for b in range(24):
        m = w[:, b] > 0
        if m.any():
            r = rot1[b] @ rot0[b].T
            out[m] += w[m, b:b + 1] * ((v[m] - pos0[b]) @ r.T + pos1[b])
    return out


def bent(rot, pos, turns):
    """World transforms after turning joints: {name: (x, y, z) radians about the world axes, in this order}, parents first."""
    rot, pos = rot.copy(), pos.copy()
    for i, n in enumerate(JOINTS):
        if n not in turns:
            continue
        r = np.eye(3)
        for a, t in zip(np.eye(3), turns[n]):
            r = axis_rot(a, t) @ r
        below = [i]
        for j in range(i + 1, 24):
            if PARENT_I[j] in below:
                below.append(j)
        for j in below:
            rot[j], pos[j] = r @ rot[j], r @ (pos[j] - pos[i]) + pos[i]
    return rot, pos
