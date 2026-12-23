"""The paintings that move: the merchant, and whoever one meets.
python3 tools/ui_scenes.py <folder of the paintings> public/assets/ui [name ...]

Where things are in a painting is written once, in src/data/scenes.json, in parts of its width and of its height. The game reads the same file (src/ui/scene.js).
  lamp     [x, y, size]        the flame that lights it all
  swings   by, of, most, beat  what hangs: from where, its outline, how far it swings (degrees), how long that takes (seconds). Three at most
  eyes     [x, y, rx, ry]      they shut now and then
  breath   by, of, head        what rises when he breathes, and what is only carried by it
  near     [v, outline]        how close things are, 0 far to 1 near, one laid over the other. ground: [y0, y1, v0, v1]

scene_<name>.webp       the painting, in grey
scene_<name>_map.webp   two cells. Left, R G B: the three that swing. Right, R: his breath, G: how near, B: what is only carried"""
import json, sys
from pathlib import Path

import cv2
import numpy as np

W, H, CW, CH = 576, 1024, 162, 288
HERE = Path(__file__).resolve().parent.parent
# What is done to each of them before it is printed. fix: what the painter has put there and nobody had then: a spot to paint over. tone: gamma, how far the lines stand out, white
RAW = {'pedlar': dict(src='pedlar_3.png', fix=[(.5525, .4415, .010, .0125)], tone=(.74, .85, .92))}
soft = lambda a, s: cv2.GaussianBlur(np.asarray(a, np.float32), (0, 0), s)


def area(outline, blur, w=CW, h=CH, k=4):
    m = np.zeros((h * k, w * k), np.uint8)
    if not outline: return np.ones((h, w), np.float32)
    cv2.fillPoly(m, [np.int32([[x * w * k, y * h * k] for x, y in outline])], 255, cv2.LINE_AA)
    return cv2.resize(soft(m, blur * k), (w, h), interpolation=cv2.INTER_AREA) / 255


def picture(name, src):
    o = RAW[name]
    i = cv2.imread(str(src / o['src']), cv2.IMREAD_GRAYSCALE); h, w = i.shape
    for x, y, rx, ry in o['fix']:
        m = np.zeros_like(i); cv2.ellipse(m, (int(x * w), int(y * h)), (int(rx * w), int(ry * h)), 0, 0, 360, 255, -1); i = cv2.inpaint(i, m, 7, cv2.INPAINT_TELEA)
    a = cv2.resize(i, (W, H), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
    g, lines, white = o['tone']
    a = np.clip(a / white, 0, 1) ** g
    return np.clip(a + (a - soft(a, 1.6)) * lines + (a - soft(a, 14)) * .18, 0, 1)


def parts(d):
    m = np.zeros((CH, CW * 2, 3), np.float32)
    for k, s in enumerate(d.get('swings', [])[:3]): m[:, :CW, k] = area(s['of'], 1.3)
    b = d.get('breath')
    if b: m[:, CW:, 0] = area(b['of'], 7); m[:, CW:, 2] = area(b['head'], 3.2)
    near = np.zeros((CH, CW), np.float32)
    for v, outline in d.get('near', []): a = area(outline, 3); near = near * (1 - a) + v * a
    if 'ground' in d:
        y0, y1, v0, v1 = d['ground']; y = np.linspace(0, 1, CH)[:, None]; near = np.maximum(near, np.where(y > y0, np.interp(y, [y0, y1], [v0, v1]), 0))
    m[:, CW:, 1] = soft(near, 2)
    return m


def main():
    src, out, names = Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3:]
    places = json.loads((HERE / 'src/data/scenes.json').read_text())
    for name, d in places.items():
        if names and name not in names: continue
        a, m = picture(name, src), parts(d); save = lambda f, i, q: cv2.imwrite(str(out / f), np.clip(i * 255 + .5, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, q])
        save(f'scene_{name}.webp', a, 66); save(f'scene_{name}_map.webp', m[..., ::-1], 92)
        print(name, [(out / f'scene_{name}{e}.webp').stat().st_size for e in ('', '_map')], 'median', round(float(np.median(a)), 3))


if __name__ == '__main__': main()
