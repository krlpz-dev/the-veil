"""The voices of those who have been flayed, from recordings of people: public/assets/audio/throats.mp3 and throats.json.

    python3 tools/throats.py <folder of the recordings>

Where each of them comes from, and its licence: tools/throats.sources.tsv. The two that weep are CC BY: their authors are named in public/assets/audio/LICENSE-voices.txt.
Each take is cut, cleaned under what a phone can say, brought to the loudness of the cry it replaces in the sprite. Who says what, and how low: src/audio/throats.js.
Needs numpy, scipy, ffmpeg and node, as tools/matter.py.
"""
import json, os, subprocess, sys
import numpy as np
from scipy.signal import butter, sosfilt, sosfiltfilt
from matter import OUT, SR, TRIM, faded, find, held, loud, read, trimmed, turned

RATE = 24000
S1, S2, HELP, ME, NO = 'woman-sobbing.mp3', 'woman-sobbing-2.mp3', 'please_help_somebody.ogg', 'helpme_1.wav', 'female_distressed_no_no_no.ogg'
HURT, DIES, OLD = 'female_hurt_grunts_groans_1.ogg', 'death pain grunts.wav', 'darsycho__zombie-moans_0.ogg'
LAUGH, CHOKE, YELL, SCREAM = 'maniacal_laughter_pack_1.ogg', 'demon-choking-dying.mp3', 'man-screaming-2.mp3', 'blood-curdling-scream.mp3'
def one(f, a=0, b=None, r=1.0): return [(f, a, b, r, 0.0)]
# Words of the same mouth, or of two, one after the other: each with the silence before it, in seconds.
def says(*words):
    return [(f, a, b, r, gap) for f, a, b, r, gap in words]
me = lambda gap=0.0, r=0.76: (ME, 0.0, 0.7, r, gap)
help1, help2, help3 = (lambda g=0.0: (HELP, 1.55, 2.08, 0.8, g)), (lambda g=0.0: (HELP, 2.35, 3.08, 0.8, g)), (lambda g=0.0: (HELP, 8.24, 9.0, 0.8, g))
please1, please2 = (lambda g=0.0: (HELP, 3.3, 3.95, 0.78, g)), (lambda g=0.0: (HELP, 9.12, 9.85, 0.78, g))
some1, some2, god = (lambda g=0.0: (HELP, 4.12, 5.1, 0.82, g)), (lambda g=0.0: (HELP, 10.05, 11.25, 0.82, g)), (lambda g=0.0: (HELP, 6.38, 7.42, 0.8, g))

# People at the point of death. fall: how much lower and slower the end is than the beginning; shiver: how much the voice shakes; fry: how much of it breaks up in the throat; rattle: how loud the breath is that goes through it all.
DYING = {'weep': (0.06, 0.02, 0.12, 0.14), 'mutter': (0.12, 0.02, 0.3, 0.3), 'help': (0.2, 0.035, 0.45, 0.32), 'beg': (0.18, 0.04, 0.4, 0.3), 'mad': (0.1, 0.03, 0.3, 0.2), 'moan': (0.1, 0.015, 0.2, 0.0)}
def dying(x, fall, shiver, fry, rattle, air, rnd):
    slow = np.interp(np.arange(0, len(x) * 2, SR / 7), np.arange(0, len(x) * 2, SR / 7), rnd.normal(0, 1, len(np.arange(0, len(x) * 2, SR / 7)))); n = np.arange(len(x)); shake = np.interp(n, np.arange(len(slow)) * SR / 7, slow)
    at = np.cumsum(1 - fall * (n / len(x)) + shiver * shake); at = at[at < len(x) - 1]; y = np.interp(at, n, x)
    if at[-1] < len(x) * 0.97: more = np.arange(at[-1], len(x) - 1, 1 - fall); y = np.concatenate([y, np.interp(more, n, x)])
    pulse = np.cumsum((34 + 9 * np.interp(np.arange(len(y)), np.arange(len(slow)) * SR / 7, slow)) / SR); y = y * (1 - fry * (0.5 + 0.5 * np.cos(2 * np.pi * pulse)) ** 2)
    if rattle:
        e = np.sqrt(np.convolve(y ** 2, np.ones(SR // 8) / (SR // 8), 'same')); e = np.maximum(e, 0.35 * e.max()); start = rnd.integers(0, len(air) // 2); a = np.resize(np.roll(air, -start), len(y) + SR // 3); e = np.interp(np.arange(len(a)), np.arange(len(e)), e); e[len(y):] *= np.linspace(1, 0, len(a) - len(y))
        a = a / np.sqrt((air ** 2).mean()) * e * rattle; a[:len(y)] += y; y = a
    return y


# family: (whose loudness in the sprite, how much of it, highest tone kept, takes)
FAMILIES = {
    'weep': ('flayed_alert_1', 0.6, 9000, [one(S1, 2.5, 4.66), one(S1, 5.08, 6.9), one(S1, 7.28, 9.24), one(S1, 9.64, 10.82), one(S1, 11.22, 12.56), one(S2, 3.9, 6.26), one(S2, 7.2, 8.74), one(S2, 11.5, 13.42)]),
    'mutter': ('flayed_alert_1', 0.5, 4500, [one('a2-scared.wav', 0.0, 2.6), one('a2-scared.wav', 9.0, 11.4), one('a2-scared.wav', 24.0, 26.8), one('a4-scared.wav', 3.0, 5.6), one('a4-scared.wav', 18.0, 20.3), one('b4-scared.wav', 6.0, 8.7), one('b4-scared.wav', 30.0, 32.4), one('a1-normal.wav', 12.0, 14.6), one('b2-large.wav', 20.0, 22.6)]),
    'moan': ('flayed_alert_1', 0.6, 9000, [one('undead-1.ogg'), one('undead-2.ogg'), one('undead-3.ogg'), one('undead-4.ogg'), one(OLD, 0.2, 2.8), one(OLD, 3.6, 6.25), one(DIES, 3.9, 6.1), one(DIES, 14.4, 16.1), one(DIES, 23.8, 25.7), one('zombie-16.wav'), one('zombie-17.wav')]),
    'breath': ('flayed_alert_1', 0.45, 5000, [one(OLD, 10.4, 12.7), one(OLD, 12.3, 14.3), one(CHOKE, 0.45, 2.6), one(CHOKE, 3.65, 6.35), one('zombienoise1.ogg')]),
    # He laughs, and it is not a laugh any more.
    'mad': ('flayed_alert_1', 0.55, 6000, [says((LAUGH, 4.24, 6.0, 0.86, 0), (S2, 7.2, 8.4, 0.9, 0.1)), says((LAUGH, 12.86, 14.4, 0.84, 0), (S1, 5.08, 6.3, 0.92, 0.12)), says((S1, 7.28, 8.6, 0.92, 0), (LAUGH, 18.64, 20.4, 0.84, 0.08)), says((LAUGH, 29.8, 31.6, 0.84, 0), me(0.5, 0.7))]),
    'help': ('flayed_alert_1', 0.6, 3800, [says(me(0, 0.7)), says(help1(), me(0.7, 0.68)), says(me(0, 0.72), me(0.8, 0.66)), says(god(), help2(0.6))]),
    'beg': ('flayed_alert_1', 0.6, 3800, [says(please1(), please2(0.5), me(0.25, 0.7)), says(please2(), me(0.6, 0.68)), says((S2, 11.5, 12.4, 0.92, 0), please1(0.15), some1(0.5)), says((NO, 1.32, 1.98, 0.84, 0), (NO, 2.62, 3.24, 0.82, 0.45), (NO, 5.04, 5.96, 0.8, 0.5), please1(0.4)), says((S1, 9.64, 10.82, 0.95, 0), please2(0.1), me(0.35, 0.7))]),
    'alert': ('flayed_alert_1', 1, 11000, [one(S2, 9.12, 9.94), one(DIES, 6.86, 7.44), one(DIES, 38.74, 39.5), one('zombie-18.wav'), one('zombie-20.wav'), one('zombie-21.wav'), one('exewin-5.ogg')]),
    'attack': ('flayed_attack_1', 1, 11000, [one('zombie-%d.wav' % k) for k in (1, 2, 3, 4, 6, 7, 8, 10, 14, 15, 22, 23)] + [one(YELL, 0.1, 0.95), one(YELL, 1.2, 2.1)]),
    'shriek': ('flayed_attack_1', 1, 11000, [one(HURT, 0.42, 1.16), one(HURT, 2.02, 2.74), one(HURT, 3.64, 4.16), one(HURT, 11.62, 12.58), one(SCREAM, 0.1, 1.0), one(SCREAM, 1.5, 2.5)]),
    'death': ('flayed_death_1', 1, 11000, [one(DIES, 0.42, 1.9), one(DIES, 8.28, 9.14), one(DIES, 20.28, 21.8), one(DIES, 27.5, 28.5), one(DIES, 31.46, 32.56), one(DIES, 35.9, 37.3), one(DIES, 47.3, 48.9), one(CHOKE, 3.65, 5.8), one('exewin-6.ogg'), one('exewin-9.ogg')]),
}


def main():
    get = find(sys.argv[1]); sprite, table = read(os.path.join(OUT, 'sfx.mp3')), json.load(open(os.path.join(OUT, 'sfx.json')))
    rnd = np.random.default_rng(7); a = read(get(OLD)); air = a[int(10.5 * SR):int(14.2 * SR)]
    def ref(k): a, n = table[k]; return loud(sprite[int(a * SR):int((a + n) * SR)]) * TRIM.get(k, 1)
    GAP = int(0.08 * SR); out = [np.zeros(int(0.01 * SR)), np.array([0.9, -0.9, 0.5]), np.zeros(int(0.3 * SR))]; at = sum(map(len, out)); book = {'_sync': [0.01, 0.0]}; hi = butter(3, 90, 'high', fs=SR, output='sos')
    for name, (like, part, top, takes) in FAMILIES.items():
        book[name] = []; soft = butter(2, top, 'low', fs=SR, output='sos'); want = ref(like) * part
        for take in takes:
            words = []
            for f, a, b, rate, gap in take:
                x = read(get(f)); x = x[int(a * SR):None if b is None else int(b * SR)]; x = trimmed(sosfiltfilt(hi, turned(x, rate)), -34); x = faded(x, 0.004 if name in ('attack', 'shriek', 'alert') else 0.03, 0.09)
                words += [np.zeros(int(gap * SR)), x / max(1e-6, loud(x))]
            y = np.concatenate(words); y = dying(y, *DYING[name], air, rnd) if name in DYING else y; y = faded(sosfilt(soft, y)); y *= want / loud(y); y = held(y, 2.2); peak = float(np.abs(y).max()); y *= 0.9 / peak
            book[name].append([round(at / SR, 4), round(len(y) / SR, 4), round(peak / 0.9, 3)]); out += [y, np.zeros(GAP)]; at += len(y) + GAP
        print(f'{name:7}', ' '.join(f'{n:.1f}s x{l:.2f}' for _, n, l in book[name]))
    x = np.concatenate(out).astype(np.float32); print(f'{len(x) / SR:.1f} s')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-ar', str(RATE), '-c:a', 'libmp3lame', '-b:a', '64k', os.path.join(OUT, 'throats.mp3')], input=x.tobytes(), check=True)
    json.dump(book, open(os.path.join(OUT, 'throats.json'), 'w'), separators=(',', ':'))


if __name__ == '__main__': main()
