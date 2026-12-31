#!/usr/bin/env python3
"""Puts the large paintings in the game (public/assets/env/hd), and writes beside them which small ones they were made from.
   python3 pc/tools/hd_keep.py DIR [DIR ...]        DIR: what hd_props.py and hd_grounds.py have written
Once a small one changes, the build leaves the large one aside until it is made again (vite.config.js)."""
import glob, hashlib, json, os, shutil, sys
ENV = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'assets', 'env'); HD = os.path.join(ENV, 'hd'); os.makedirs(HD, exist_ok=True)
book = os.path.join(HD, 'made.json'); made = json.load(open(book)) if os.path.exists(book) else {}
for d in sys.argv[1:]:
    for f in sorted(glob.glob(os.path.join(d, '*.webp'))):
        n = os.path.basename(f)[:-5]; made[n] = hashlib.sha1(open(os.path.join(ENV, n + '.webp'), 'rb').read()).hexdigest(); shutil.copyfile(f, os.path.join(HD, n + '.webp'))
json.dump(dict(sorted(made.items())), open(book, 'w'), indent=1); print(len(made), 'large paintings,', sum(os.path.getsize(f) for f in glob.glob(HD + '/*.webp')) // 1024, 'KB')
