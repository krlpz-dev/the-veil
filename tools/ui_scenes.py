"""The paintings that move: the merchant, and whoever one meets.
python3 tools/ui_scenes.py <folder of the paintings> public/assets/ui [name ...]

Where things are in a painting is written once, in src/data/scenes.json, in parts of its width and of its height. The game reads the same file (src/ui/scene.js).
  lamp     [x, y, size]        the flame that lights it all
  cold                         no flame: the light comes from the sky, and a little mist goes past. night: how much of it is left far from where one looks
  swings   by, of, most, beat  what hangs or grows: from where, its outline, how far it swings (degrees), how long that takes (seconds). Three at most. soft: how gently its outline ends
           shakes              it trembles instead.  taps: it goes down and up again, over and over, a finger that counts.  rocks: it goes to and fro and never misses, somebody who puts a child to sleep
           away                somebody who walks: how much smaller he is in the end.  pulls: it leans that far when a hand has it, and not before
  eyes     [x, y, rx, ry]      they shut now and then
  breath   by, of, head        what rises when he breathes, and what is only carried by it. still: he does not breathe any more, but his head can still move
  near     [v, outline]        how close things are, 0 far to 1 near, one laid over the other. ground: [y0, y1, v0, v1]
  fold     by, of, first, second  something that closes, a hand: along which line, where, how much shorter it is when it has closed, how much longer the closed one is before. Closed: a second painting of the same place
  grips    outline             what is in front of whatever it has closed on
  thing    name, at            what lies there and can be taken, [x, y, rx, ry]: it is cut out, and the place under it is painted over
  mouth    [x, y, r, far]      it opens a little when he speaks. far: how far, 1 by default, less for a mouth that was painted open
  tilt     how far his face leans to one side, radians: his eyes and his mouth with it
  dies     [x, y]              where the wick is of a flame that can go out, or be taken from there
  covers                       somebody who holds his cloak open: it can come over whoever looks
  lies     y                   from there down it gets darker while something is laid in front of it
  pool     by, of, flat, wide  black water in place of what swings: its middle, its shore, how flat one sees it, half its width

held_hand.webp          his left hand and its sleeve, as he sees them himself: tones above, shape below. It reaches into all of them (hand, on the command line)
scene_<name>.webp       the painting, in grey
scene_<name>_map.webp   two cells. Left, R G B: the three that swing, or R: the black water. B, with grips: what is in front. Right, R: his breath, G: how near, B: what is only carried, or what closes
scene_<name>_2.webp     the same, closed      held_<thing>.webp   what lay there: tones above, shape below"""
import json, sys
from pathlib import Path

import cv2
import numpy as np

W, H, CW, CH = 576, 1024, 162, 288
HERE = Path(__file__).resolve().parent.parent
# What is done to each of them before it is printed. fix: what the painter has put there and nobody had then: a spot to paint over. over: the same for something large, a piece of ground is laid over it: from, to, half its size, in dots of W x H
# moved: a piece of it is laid somewhere else: from, to, half its size, how large it is then, how far it is turned (degrees); 'light': only where it is brighter than what is there.  cap: outline, v: no large part of what is in there is brighter than v
# less: the whole of it is made smaller, and stands that far from the top: the night goes on round it.  tone: gamma, how far the lines stand out, white
ALL, SHIRT = [[0, 0], [1, 0], [1, 1], [0, 1]], [[0, .40], [.14, .39], [.32, .35], [.36, .345], [.40, .42], [.50, .56], [.58, .46], [.64, .345], [.68, .345], [.84, .39], [1, .42], [1, .72], [.80, .70], [.68, .76], [.56, .80], [.40, .78], [.24, .70], [0, .74]]
RAW = {'pedlar': dict(src='pedlar_3.png', fix=[(.5525, .4415, .010, .0125)], tone=(.74, .85, .92)),
       'pool': dict(src='pool_2.png', over=[((330, 720), (460, 158), (62, 78)), ((300, 900), (440, 782), (74, 66))], tone=(.80, .9, .84)),
       'mud': dict(src='hand_4.png', closed='hand_4b.png', bare=[((286, 409), (295, 349), (42, 38))], hole=(.5165, .3385, .0290, .0135), tone=(.92, .95, .84)),
       'gift': dict(src='gift_1.png', tone=(.74, .9, .84)), 'gone': dict(src='gift_1b.png', tone=(.80, .9, .74)),
       'count': dict(src='count_1.png', fix=[(.4925, .4515, .037, .031)], tone=(.86, .9, .86)), 'door': dict(src='door_2.png', tone=(.90, .9, .88)),
       'blind': dict(src='blind_1.png', tone=(.92, .9, .92)), 'coat': dict(src='coat_2.png', tone=(1.10, .9, .98)),
       'guard': dict(src='guard_2.png', moved=[((.5365, .4665), (.768, .668), (.0195, .0215), 1.55, 9)], cap=[(ALL, .72)], tone=(.96, .9, .92)), 'fallen': dict(src='guard_2b.png', cap=[(ALL, .64)], tone=(.96, .9, .92)),
       'noble': dict(src='noble_2.png', cap=[(ALL, .40)], tone=(.84, .9, .86)),
       'flame': dict(src='flame_1.png', over=[((362, 432), (279, 436), (52, 76))], fix=[(.4885, .518, .042, .034)], moved=[((.4845, .408), (.4865, .4765), (.088, .066), 1, 0, 'light')], tone=(.84, .9, .94)),
       'sewn': dict(src='sewn_2.png', cap=[(SHIRT, .50)], less=(.73, .02), tone=(.98, .9, .92)), 'scream': dict(src='sewn_2b.png', cap=[(SHIRT, .50)], less=(.73, .02), tone=(.98, .9, .92))}
soft = lambda a, s: cv2.GaussianBlur(np.asarray(a, np.float32), (0, 0), s)


def area(outline, blur, w=CW, h=CH, k=4):
    m = np.zeros((h * k, w * k), np.uint8)
    if not outline: return np.ones((h, w), np.float32)
    cv2.fillPoly(m, [np.int32([[x * w * k, y * h * k] for x, y in outline])], 255, cv2.LINE_AA)
    return cv2.resize(soft(m, blur * k), (w, h), interpolation=cv2.INTER_AREA) / 255


# What is laid somewhere else is taken from the painting as it was before anything was painted over.
def was(o, name, src, i):
    if 'moved' not in o: return []
    p = cv2.imread(str(src / o['src']), cv2.IMREAD_GRAYSCALE); return [(*m, p) for m in o['moved']]


# closed: the second painting of it. bare: without what lies there
def picture(name, src, closed=False, bare=False):
    o = RAW[name]
    i = cv2.imread(str(src / o['closed' if closed else 'src']), cv2.IMREAD_GRAYSCALE); h, w = i.shape
    if closed: i = cv2.resize(i, (1152, 2048), interpolation=cv2.INTER_CUBIC); h, w = i.shape
    for (sx, sy), (dx, dy), (rx, ry) in o.get('over', []) + (o.get('bare', []) if bare else []):
        k = w // W; c = cv2.cvtColor(i, cv2.COLOR_GRAY2BGR); p = c[(sy - ry) * k:(sy + ry) * k, (sx - rx) * k:(sx + rx) * k]; m = np.zeros(p.shape[:2], np.uint8)
        cv2.ellipse(m, (rx * k, ry * k), (int(rx * k * .93), int(ry * k * .93)), 0, 0, 360, 255, -1); i = cv2.seamlessClone(p, c, m, (dx * k, dy * k), cv2.NORMAL_CLONE)[..., 0]
    for x, y, rx, ry in o.get('fix', []):
        m = np.zeros_like(i); cv2.ellipse(m, (int(x * w), int(y * h)), (int(rx * w), int(ry * h)), 0, 0, 360, 255, -1); i = cv2.inpaint(i, m, 7, cv2.INPAINT_TELEA)
    for (sx, sy), (dx, dy), (rx, ry), k, turn, *light in was(o, name, src, i):
        p = light.pop() if light and not isinstance(light[-1], str) else i; M = cv2.getRotationMatrix2D((sx * w, sy * h), -turn, k); M[0, 2] += (dx - sx) * w; M[1, 2] += (dy - sy) * h; m = np.zeros((h, w), np.float32)
        cv2.ellipse(m, (int(sx * w), int(sy * h)), (int(rx * w * .86), int(ry * h * .86)), 0, 0, 360, 1, -1) if light else cv2.rectangle(m, (int((sx - rx) * w), int((sy - ry) * h)), (int((sx + rx) * w), int((sy + ry) * h)), 1, -1)
        m = soft(m, rx * w * .12 if light else 2); p, m = cv2.warpAffine(p, M, (w, h), flags=cv2.INTER_CUBIC).astype(np.float32), cv2.warpAffine(m, M, (w, h)); i = (i + (np.maximum(p - i, 0) if light else p - i) * m).clip(0, 255).astype(np.uint8)
    for outline, v in o.get('cap', []):
        m = cv2.resize(area(outline, 1.2), (w, h), interpolation=cv2.INTER_LINEAR); u = i.astype(np.float32) / 255; q = cv2.resize(u, (w // 4, h // 4), interpolation=cv2.INTER_AREA)
        for _ in range(3): q = cv2.bilateralFilter(q, 0, .16, 9)
        q = cv2.resize(q, (w, h), interpolation=cv2.INTER_LINEAR); low = np.where(q > v * .6, v * .6 + v * .4 * np.tanh((q - v * .6) / (v * .4) * .55), q); i = (u * (1 + (low / np.maximum(q, .02) - 1) * m) * 255).clip(0, 255).astype(np.uint8)
    a = cv2.resize(i, (W, H), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
    if 'less' in o:
        k, top = o['less']; b = cv2.resize(i, (round(W * k), round(H * k)), interpolation=cv2.INTER_AREA).astype(np.float32) / 255; bh, bw = b.shape; t, x = round(H * top), (W - bw) // 2; a = cv2.copyMakeBorder(b, t, max(0, H - bh - t), x, W - bw - x, cv2.BORDER_REFLECT_101)[:H]
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); far = np.hypot(np.maximum(0, np.abs(xx - W / 2) - bw * .37) / (W * .16), np.maximum(0, yy - t - bh * .80) / (H * .17)); far = np.clip(far, 0, 1); a = a * (1 - far) ** 1.2 + far * .02
    g, lines, white = o['tone']
    a = np.clip(a / white, 0, 1) ** g
    return np.clip(a + (a - soft(a, 1.6)) * lines + (a - soft(a, 14)) * .18, 0, 1)


# What lies there, cut out as it is painted: the outline of it, without the hole in its middle.
def taken(name, src, d):
    x, y, rx, ry = d['thing']['at']; a = picture(name, src); k = 4; m = np.zeros((H * k, W * k), np.uint8); at = lambda x, y, rx, ry, v: cv2.ellipse(m, (int(x * W * k), int(y * H * k)), (int(rx * W * k), int(ry * H * k)), 0, 0, 360, v, -1, cv2.LINE_AA)
    at(x, y, rx, ry, 255); hole = RAW[name].get('hole')
    if hole: at(*hole, 0)
    m = cv2.resize(m, (W, H), interpolation=cv2.INTER_AREA).astype(np.float32) / 255; r = np.s_[round((y - ry) * H) - 4:round((y + ry) * H) + 4, round((x - rx) * W) - 4:round((x + rx) * W) + 4]
    return np.vstack([a[r], m[r]])


def parts(d):
    m = np.zeros((CH, CW * 2, 3), np.float32)
    for k, s in enumerate(d.get('swings', [])[:3]): m[:, :CW, k] = area(s['of'], s.get('soft', 1.3))
    if 'grips' in d: m[:, :CW, 2] = area(d['grips'], .5)
    if 'fold' in d: m[:, CW:, 2] = area(d['fold']['of'], 2.2)
    if 'pool' in d: m[:, :CW, 0] = area(d['pool']['of'], .7)
    b = d.get('breath')
    if b: m[:, CW:, 0] = area(b['of'], 7); m[:, CW:, 2] = area(b['head'], 3.2)
    near = np.zeros((CH, CW), np.float32)
    for v, outline in d.get('near', []): a = area(outline, 3); near = near * (1 - a) + v * a
    if 'ground' in d:
        y0, y1, v0, v1 = d['ground']; y = np.linspace(0, 1, CH)[:, None]; near = np.maximum(near, np.where(y > y0, np.interp(y, [y0, y1], [v0, v1]), 0))
    if 'pool' in d: near = near - .28 * area(d['pool']['of'], 1.5)                # the water lies lower than its shore
    m[:, CW:, 1] = np.clip(soft(near, 2), 0, 1)
    return m


# His left hand, painted on white paper and cut out of it (tools/ui_scenes.py does not do that part). It is turned until its arm hangs straight down, and its sleeve, which the painter has cut off, is engraved here: strokes across the arm, thicker where the light lies on a fold.
ARM, REST = (320, 960), dict(src='lefthand_1_cut.png', turn=-24, size=.335, at=(300, 370))
def arm(src):
    w, h = ARM; a = cv2.imread(str(src / REST['src']), cv2.IMREAD_UNCHANGED)[::-1]; c = a.shape[0] / 2
    M = cv2.getRotationMatrix2D((c, c), REST['turn'], REST['size']); M[0, 2] += REST['at'][0] - c; M[1, 2] += REST['at'][1] - c
    turned = lambda v: cv2.resize(cv2.warpAffine(v.astype(np.float32), M, (w * 2, h * 2), flags=cv2.INTER_AREA), (w, h), interpolation=cv2.INTER_AREA)
    g, m, there = turned(cv2.cvtColor(a[..., :3], cv2.COLOR_BGR2GRAY) / 255), turned(a[..., 3] / 255), turned(np.ones(a.shape[:2]))
    v = np.clip((g - .04) / .80, 0, 1) ** 2.3; v = np.clip(v + (v - soft(v, 1.3)) * 1.7 + (v - soft(v, 9)) * .45, 0, 1)
    y, x = np.mgrid[0:h, 0:w].astype(np.float32); k = np.clip((y - 330) / (h - 330), 0, 1); left, right = 57 - 35 * k - 6 * np.sin(y * .021 + 1) * k, 184 + 52 * k + 5 * np.sin(y * .017) * k
    noise = lambda r, c, seed: cv2.resize(np.random.default_rng(seed).random((r, c)).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC); u = np.clip((x - left) / (right - left), 0, 1) * 2 - 1
    slant, bent = y + u * 34 * np.sin(y * .012 + .7) + 26 * u * u, (noise(26, 6, 1) - .5) * 60; fold = np.sin((slant + bent) * .055) * .5 + np.sin((slant * 1.7 - bent * 1.3) * .047 + 2) * .5; z = np.sqrt(np.clip(1 - u * u, 0, 1))
    tone = (.03 + .62 * np.clip(z * .62 - u * .60 + fold * .34 * z, 0, 1) ** 1.8) * (1 - .45 * k); stroke = .5 + .5 * np.cos((slant + bent * .25 + (noise(240, 40, 3) - .5) * 3) * 2 * np.pi / 5.2)
    cloth = np.maximum(np.clip(tone * .35 + np.clip((stroke - (1 - tone * 1.25)) * 2.6, 0, 1) * (.26 + .56 * tone), 0, 1), np.clip(1 - np.abs(u + .965) / .03, 0, 1) * .5 * (noise(200, 3, 5) > .35))
    under = ((x > left) & (x < right) & (y > 293 + (x - 56) * .33)).astype(np.float32); own = np.clip((soft(m, .8) - .35) / .4, 0, 1) * (there > .97); seam = np.where(under > 0, np.clip((soft(there, 5) - .80) / .18, 0, 1), 1)
    return np.vstack([np.where(own > .5, v * seam + cloth * (1 - seam), cloth * under), np.maximum(own, under)])


def main():
    src, out, names = Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3:]
    places = json.loads((HERE / 'src/data/scenes.json').read_text())
    if not names or 'hand' in names: a = arm(src); f = out / 'held_hand.webp'; cv2.imwrite(str(f), np.clip(a * 255 + .5, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 72]); print('hand', f.stat().st_size)
    for name, d in places.items():
        if names and name not in names: continue
        a, m = picture(name, src, bare=True), parts(d); save = lambda f, i, q: cv2.imwrite(str(out / f), np.clip(i * 255 + .5, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, q])
        save(f'scene_{name}.webp', a, 66); save(f'scene_{name}_map.webp', m[..., ::-1], 92)
        if 'fold' in d: save(f'scene_{name}_2.webp', picture(name, src, closed=True), 66)
        if 'thing' in d: save(f"held_{d['thing']['name']}.webp", taken(name, src, d), 84)
        print(name, [(out / f).stat().st_size for f in (f'scene_{name}.webp', f'scene_{name}_map.webp', f'scene_{name}_2.webp') if (out / f).exists()], 'median', round(float(np.median(a)), 3))


if __name__ == '__main__': main()
