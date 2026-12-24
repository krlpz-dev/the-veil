"""The small print of the flame of the scholars: two hands and what burns in them, cut out of the painting.

    python3 -I tools/ui_light.py <folder of the paintings> [public/assets/ui]

Its cell comes after all the others in things.webp (tone on top, silhouette under it) and its name in things.json. Run again, it replaces its own. ui_magic.py keeps it.
"""
import json, sys
from pathlib import Path
import cv2
import numpy as np

ID, CELL = 'lueur', 112
src = Path(sys.argv[1]); out = Path(sys.argv[2]) if len(sys.argv) > 2 else Path(__file__).resolve().parent.parent / 'public/assets/ui'
a = cv2.cvtColor(cv2.imread(str(src / 'erudits/view_hands.png')), cv2.COLOR_BGR2GRAY).astype(np.float32) / 255; h, w = a.shape
# the hands, without the sleeves
E = [(.17, .325), (.26, .30), (.36, .325), (.44, .345), (.468, .40), (.48, .38), (.50, .40), (.535, .345), (.62, .325), (.74, .30), (.82, .33), (.85, .40), (.87, .47), (.83, .56), (.78, .57), (.72, .625), (.62, .655), (.50, .672), (.38, .655), (.25, .60), (.20, .565), (.13, .50), (.13, .41)]
m = np.zeros((h, w), np.uint8); cv2.fillPoly(m, [np.int32([[x * w, y * h] for x, y in E])], 255, cv2.LINE_AA); x0, x1, cy = int(.11 * w), int(.89 * w), int(.49 * h); r = (x1 - x0) // 2 + 20; cx = (x0 + x1) // 2
cut = lambda v: cv2.resize(v[cy - r:cy + r, cx - r:cx + r].astype(np.float32), (CELL, CELL), interpolation=cv2.INTER_AREA); t, m = cut(a), cut(m) / 255
t = np.clip(t / .8, 0, 1) ** .95; t = np.clip(t + (t - cv2.GaussianBlur(t, (0, 0), 1.2)) * .9, 0, 1) * 255
meta = json.loads((out / 'things.json').read_text()); old = cv2.imread(str(out / 'things.webp'), cv2.IMREAD_GRAYSCALE); cols = meta['cols']; half = old.shape[0] // 2; T, M = old[:half], old[half:]
if ID not in meta['things']: meta['things'].append(ID)
i = meta['things'].index(ID); more = (i // cols + 1) * CELL - T.shape[0]
if more > 0: T, M = (np.vstack([v, np.zeros((more, v.shape[1]), np.uint8)]) for v in (T, M))
T, M = T.copy(), M.copy(); at = np.s_[i // cols * CELL:(i // cols + 1) * CELL, i % cols * CELL:(i % cols + 1) * CELL]; T[at], M[at] = t * (m > .02), m * 255
cv2.imwrite(str(out / 'things.webp'), np.vstack([T, M]), [cv2.IMWRITE_WEBP_QUALITY, 78]); (out / 'things.json').write_text(json.dumps(meta, separators=(',', ':'))); print(len(meta['things']), 'things')
cv2.imwrite('/tmp/cell.png', cv2.resize(np.hstack([T[at], M[at]]), None, fx=4, fy=4)) if '--look' in sys.argv else None
