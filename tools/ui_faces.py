"""The faces of those who sleep in the tomb: public/assets/ui/faces.webp and faces.json.

Each of them was painted on the engraving of the lid (tomb.webp, with his shirt on), its middle, 300 dots from (131, 0), and only the head is taken from it.
The one the lid already has is the vagabond's, and he needs none.

    python3 tools/ui_faces.py <folder with <id>.png>
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

UI = Path(__file__).resolve().parent.parent / 'public/assets/ui'
FROM, SPAN = (131, 0), 300                      # what was painted on, in dots of the lid
X, Y, W, H = 216, 0, 130, 156                   # what is kept of it
WHO = ['chasseur', 'soldat', 'erudit', 'noble', 'forgeron', 'fossoyeur', 'chevalier', 'revenant', 'masque', 'maitre', 'nonne', 'guerisseuse', 'assassine']

lid = np.asarray(Image.open(UI / 'tomb.webp').convert('L'), dtype=np.float32)[Y:Y + H, X:X + W]
v, u = np.mgrid[0:H, 0:W]
far = np.hypot((u + X - 281) / 58, (v + Y - 82) / 74)
soft = np.clip((1.0 - far) / 0.12, 0, 1)
soft *= np.where(v < 116, 1, np.clip((34 - np.abs(u + X - 281)) / 6, 0, 1) * np.clip((146 - v) / 10, 0, 1))   # under the chin, no wider than his neck: the rest is under his clothes
t = np.clip(((u + X - 156) * 106 + (v + Y - 190) * -52) / (106 ** 2 + 52 ** 2), 0, 1)                         # the line that leads from his throat to its niche stays
soft *= np.clip((np.hypot(u + X - 156 - 106 * t, v + Y - 190 + 52 * t) - 4) / 2, 0, 1)
ring = (far > 0.9) & (far < 1.1) & (v < 90)
had = json.loads((UI / 'faces.json').read_text())['who']; old = Image.open(UI / 'faces.webp').convert('RGBA')                    # whoever is not in the folder keeps the face he has
sheet = Image.new('RGBA', (W * len(WHO), H))
for i, who in enumerate(WHO):
    if not (Path(sys.argv[1]) / f'{who}.png').exists():
        k = had.index(who); sheet.paste(old.crop((W * k, 0, W * k + W, H)), (W * i, 0)); continue
    a = Image.open(Path(sys.argv[1]) / f'{who}.png').convert('L').resize((SPAN, SPAN), Image.LANCZOS)
    a = np.asarray(a, dtype=np.float32)[Y - FROM[1]:Y - FROM[1] + H, X - FROM[0]:X - FROM[0] + W]
    a = a * (lid[ring].mean() / a[ring].mean())  # as light as the stone round it
    p = np.stack([np.clip(a, 0, 255), soft * 255], -1).astype(np.uint8)
    sheet.paste(Image.fromarray(p, 'LA').convert('RGBA'), (W * i, 0))
sheet.save(UI / 'faces.webp', quality=88, method=6)
(UI / 'faces.json').write_text(json.dumps({'who': WHO, 'at': [X, Y, W, H]}))
