"""Contact sheets of skinned characters without a GPU: a small C rasteriser driven from numpy.

sheet('out.jpg', cells, cols) where a cell is a dict: clip, f (frame), az, el (degrees), and optionally
blade=(y0, y1), trail=(first, last), dummy=[(skel, x, z, yaw)], label, tint.
"""
import ctypes
import hashlib
import os
import subprocess
import tempfile
import numpy as np
import cv2
from anims_lib import J, X, Y, Z, qmat, qrot, qinv, qaxis, qmul, blade, norm

SRC = r"""
#include <math.h>
void tri(int n, const int *f, const float *v, const float *c, int W, int H, float *zb, unsigned char *im, float lx, float ly, float lz){
  for(int i=0;i<n;i++){ const float *a=v+3*f[3*i],*b=v+3*f[3*i+1],*d=v+3*f[3*i+2];
    float ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],wx=d[0]-a[0],wy=d[1]-a[1],wz=d[2]-a[2];
    float nx=uy*wz-uz*wy,ny=uz*wx-ux*wz,nz=ux*wy-uy*wx,L=sqrtf(nx*nx+ny*ny+nz*nz); if(L<1e-9f) continue;
    nx/=L;ny/=L;nz/=L; if(nz<0){nx=-nx;ny=-ny;nz=-nz;}
    float s=nx*lx+ny*ly+nz*lz; s=0.42f+0.75f*(s>0?s:0)+0.12f*ny;
    float ar=ux*wy-uy*wx; if(fabsf(ar)<1e-9f) continue;
    int x0=(int)floorf(fminf(a[0],fminf(b[0],d[0]))),x1=(int)ceilf(fmaxf(a[0],fmaxf(b[0],d[0])));
    int y0=(int)floorf(fminf(a[1],fminf(b[1],d[1]))),y1=(int)ceilf(fmaxf(a[1],fmaxf(b[1],d[1])));
    if(x0<0)x0=0; if(y0<0)y0=0; if(x1>=W)x1=W-1; if(y1>=H)y1=H-1;
    const float *ca=c+3*f[3*i],*cb=c+3*f[3*i+1],*cd=c+3*f[3*i+2];
    float col[3]; for(int k=0;k<3;k++){ float q=(ca[k]+cb[k]+cd[k])/3.0f*s*255.0f; col[k]=q>255?255:q; }
    for(int y=y0;y<=y1;y++) for(int x=x0;x<=x1;x++){ float px=x+0.5f-a[0],py=y+0.5f-a[1];
      float t=(px*wy-py*wx)/ar,r=(ux*py-uy*px)/ar; if(t<-1e-4f||r<-1e-4f||t+r>1.0001f) continue;
      float z=a[2]+t*uz+r*wz; int o=y*W+x; if(z>zb[o]){ zb[o]=z; im[3*o]=(unsigned char)col[0]; im[3*o+1]=(unsigned char)col[1]; im[3*o+2]=(unsigned char)col[2]; } } } }
"""
_lib = None


def lib():
    global _lib
    if _lib is None:
        so = os.path.join(tempfile.gettempdir(), 'anims_%s.so' % hashlib.md5(SRC.encode()).hexdigest()[:10])
        if not os.path.exists(so):
            c = so[:-3] + '_%d.c' % os.getpid()
            open(c, 'w').write(SRC)
            subprocess.check_call(['gcc', '-O3', '-ffast-math', '-shared', '-fPIC', '-o', so + '.tmp', c, '-lm'])
            os.replace(so + '.tmp', so)
        _lib = ctypes.CDLL(so)
    return _lib


def _tri(f, v, c, W, H, zb, im, light=(-0.45, 0.62, 0.64)):
    P = lambda a, t: a.ctypes.data_as(ctypes.POINTER(t))
    f, v, c = np.ascontiguousarray(f, np.int32), np.ascontiguousarray(v, np.float32), np.ascontiguousarray(c, np.float32)
    lib().tri(len(f), P(f, ctypes.c_int), P(v, ctypes.c_float), P(c, ctypes.c_float), W, H, P(zb, ctypes.c_float), P(im, ctypes.c_ubyte), *[ctypes.c_float(x) for x in light])


def skin(sk, p, w):
    """vertices of a character from world joint positions (24,3) and rotations (24,4)"""
    m = sk.mesh()
    if not hasattr(sk, '_loc'):
        sk._loc = np.stack([qrot(qinv(sk.rw[m['j'][:, k]]), m['v'] - sk.rp[m['j'][:, k]]) for k in range(m['j'].shape[1])], 1)
    R = qmat(w)
    return (np.einsum('vkab,vkb->vka', R[m['j']], sk._loc) + p[m['j']]).transpose(0, 2, 1) @ m['w'][..., None]


def box(a, b, e, w, t):
    """a thin bar from a to b, w wide along e"""
    d = norm(b - a)
    n = np.cross(d, e)
    q = []
    for p, k in ((a, 1.0), (b, 0.45)):
        for su, sv in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            q.append(p + e * su * w * k + n * sv * t)
    f = [[0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5], [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7], [4, 5, 6], [4, 6, 7], [0, 2, 1], [0, 3, 2]]
    return np.array(q), np.array(f)


class Cam:
    def __init__(s, az, el, ppm, w, h, c):
        a, e = np.radians(az), np.radians(el)
        s.r = np.array([np.cos(a), 0, -np.sin(a)])                       # screen right
        s.f = np.array([np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)])  # towards the camera
        s.u = np.cross(s.f, s.r)
        s.ppm, s.w, s.h, s.c = ppm, w, h, np.array(c, float)

    def __call__(s, v):
        d = np.asarray(v, float) - s.c
        return np.stack([s.w / 2 + (d @ s.r) * s.ppm, s.h / 2 - (d @ s.u) * s.ppm, (d @ s.f) * s.ppm], -1)


def draw(cell, w, h, ppm, center, bg=(38, 40, 46), ss=2):
    clip, f = cell['clip'], int(cell.get('f', 0))
    W, H = w * ss, h * ss
    im, zb = np.empty((H, W, 3), np.uint8), np.full((H, W), -1e9, np.float32)
    im[:] = bg
    if not hasattr(clip, '_fk'):
        clip._fk = clip.fk()
    P, R = clip._fk
    c = np.array(center, float)
    adv = clip.travel[min(f, clip.F - 1)] if cell.get('advance') else 0.0
    if cell.get('follow'):
        c = c + [P[f, 0, 0], 0, P[f, 0, 2] + adv]
    cam = Cam(cell.get('az', 0), cell.get('el', 42), cell.get('ppm', ppm) * ss, W, H, c)
    # ground grid, one line every half metre
    g0 = np.round(c[[0, 2]] * 2) / 2
    for k in np.arange(-3, 3.01, 0.5):
        for a, b in (((g0[0] + k, 0, g0[1] - 3), (g0[0] + k, 0, g0[1] + 3)), ((g0[0] - 3, 0, g0[1] + k), (g0[0] + 3, 0, g0[1] + k))):
            q = cam(np.array([a, b]))
            v = 70 if abs((a[0] if a[0] == b[0] else a[2])) < 1e-6 else 54
            cv2.line(im, tuple(int(x) for x in q[0, :2]), tuple(int(x) for x in q[1, :2]), (v, v, v + 4), ss)
    for d in cell.get('dummy', ()):
        sk, x, z, yaw = d
        qy = qaxis(Y, np.array(yaw))
        v = qrot(qy, sk.mesh()['v']) + [x, 0, z]
        _tri(sk.mesh()['f'], cam(v), np.full_like(v, 0.36) * [1.15, 0.9, 0.85], W, H, zb, im)
    v = skin(clip.sk, P[f] + [0, 0, adv], R[f])[..., 0]
    col = np.clip(clip.sk.mesh()['c'] * cell.get('gain', 2.6) + 0.10, 0, 1) * np.array(cell.get('tint', (1, 1, 1)))
    _tri(clip.sk.mesh()['f'], cam(v), col, W, H, zb, im)
    bl = cell.get('blade')
    if bl:
        for hand in cell.get('hands', 'R'):
            a, b, e = clip._blade[hand] if hasattr(clip, '_blade') and hand in clip._blade else blade(clip, bl[0], bl[1], hand)
            w_ = cell.get('weapon')
            low = w_['y'][0] if w_ else -0.08
            hilt = a[f] + (a[f] - b[f]) * (bl[0] - low) / (bl[1] - bl[0])
            q, fa = box(a[f] + [0, 0, adv], b[f] + [0, 0, adv], e[f], 0.03, 0.007)
            _tri(fa, cam(q), np.full_like(q, 1.0) * [0.92, 0.95, 1.0], W, H, zb, im)
            q, fa = box(hilt + [0, 0, adv], a[f] + [0, 0, adv], e[f], 0.018, 0.018)
            _tri(fa, cam(q), np.full_like(q, 0.5) * [1.0, 0.8, 0.5], W, H, zb, im)
    im = cv2.resize(im, (w, h), interpolation=cv2.INTER_AREA)
    cam = Cam(cell.get('az', 0), cell.get('el', 42), cell.get('ppm', ppm), w, h, c)
    if (cell.get('trail') or cell.get('tail')) and bl:
        a, b, e = blade(clip, bl[0], bl[1], cell.get('hands', 'R')[0])
        i0, i1 = cell['trail'][:2] if cell.get('trail') else (f - cell['tail'], f)
        off = np.zeros((clip.F, 3))
        if cell.get('advance'):
            off[:, 2] = clip.travel
        for pts, co in ((b + off, (120, 230, 255)), ((a + b) / 2 + off, (90, 130, 190))):
            q = cam(pts)[:, :2]
            for k in range(max(i0, 0), min(i1, clip.F - 1)):
                hot = cell.get('hot') and cell['hot'][0] <= k < cell['hot'][1]
                cv2.line(im, tuple(np.int32(q[k] * 16)), tuple(np.int32(q[k + 1] * 16)), (255, 90, 60) if hot else co, 2 if hot else 1, cv2.LINE_AA, 4)
    if cell.get('marks'):
        for (x, y, z) in cell['marks']:
            q = cam(np.array([x, y, z]))
            cv2.circle(im, (int(q[0]), int(q[1])), 3, (255, 210, 60), 1, cv2.LINE_AA)
    if cell.get('label'):
        cv2.putText(im, str(cell['label']), (5, 14), cv2.FONT_HERSHEY_SIMPLEX, 0.42, (0, 0, 0), 3, cv2.LINE_AA)
        cv2.putText(im, str(cell['label']), (5, 14), cv2.FONT_HERSHEY_SIMPLEX, 0.42, (235, 235, 210), 1, cv2.LINE_AA)
    return im


def sheet(out, cells, cols=8, size=(150, 180), ppm=75, center=(0, 0.85, 0.2), quality=88):
    """draws the cells in a grid and saves a JPEG at most 1200 px wide"""
    w, h = size
    ims = [draw(c, w, h, ppm, c.get('center', center)) if c else np.full((h, w, 3), 24, np.uint8) for c in cells]
    while len(ims) % cols:
        ims.append(np.full((h, w, 3), 24, np.uint8))
    rows = [np.concatenate(ims[i:i + cols], 1) for i in range(0, len(ims), cols)]
    im = np.concatenate(rows, 0)
    if im.shape[1] > 1200:
        k = 1200 / im.shape[1]
        im = cv2.resize(im, (1200, int(im.shape[0] * k)), interpolation=cv2.INTER_AREA)
    cv2.imwrite(out, im[..., ::-1], [cv2.IMWRITE_JPEG_QUALITY, quality])
    return im.shape


def strip(clip, frames, views=((0, 42), (90, 5)), **k):
    """rows of the same frames seen from several sides"""
    lab = k.pop('label', '')
    return [dict(clip=clip, f=f, az=a, el=e, label='%s%d' % (lab if n == 0 else '', f), **k) for a, e in views for n, f in enumerate(frames)]
