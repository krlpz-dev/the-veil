"""The first screen: its music, what is heard once it is over, and the iron under each of its lines. public/assets/audio/title.mp3, pad_title.mp3, metal.mp3 and metal.json.

    python3 tools/title.py <folder of the recordings>

The music was written for the game (« Dans la galerie »): forty seconds heard twice, a few notes of a harp the second time, then what still rings goes out by itself.
Under its last seconds comes a pad, twenty-four seconds that join their own beginning, which holds until the music is back (src/ui/title.js, src/audio/audio.js).
The iron is recorded, CC0: OpenGameArt and Kenney as in tools/matter.sources.tsv, the anvil and the gong from VCSL. Its echo and the stone round it are made here, because no other sound of the game has them.
Needs numpy, scipy and ffmpeg.
"""
import json, os, subprocess, sys
import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt
from matter import OUT, find, faded, loud, read, trimmed, turned

SR, PAD = 44100, 0.25                                      # seconds of the pad before and after itself, so that no player falls beside it
# family: (how long the stone answers, how much of it, the echo [seconds], as loud as, takes). A take is a list of layers: (file, rate, gain, at)
FAMILIES = {
    'small': (2.2, 0.5, (0.23, 0.46), 0.085, [
        [('bfh1_metal_falling_04.ogg', 0.62, 1.0, 0), ('metalLatch.mp3', 0.75, 0.35, 0)],
        [('bfh1_metal_hit_03.ogg', 0.72, 1.0, 0), ('metalClick.mp3', 0.8, 0.25, 0)],
        [('bfh1_metal_falling_05.ogg', 0.60, 1.0, 0), ('bfh1_metal_falling_04.ogg', 0.52, 0.5, 0.01)]]),
    'great': (4.2, 0.4, (0.41, 0.82, 1.23), 0.2, [
        [('metal_slam_01.ogg', 0.72, 1.0, 0), ('enclume1.wav', 0.6, 0.8, 0.004), ('gong.wav', 0.75, 0.1, 0), ('bfh1_metal_falling_01.ogg', 0.7, 0.3, 0.05)],
        [('metal_slam_01.ogg', 0.62, 1.0, 0), ('enclume1.wav', 0.53, 0.8, 0.004), ('gong.wav', 0.7, 0.1, 0), ('metalPot1.mp3', 0.6, 0.3, 0.03)]]),
}


# The stone: nothing at first, then all of it at once, the high notes gone before the low ones.
def stone(long, side):
    r, t = np.random.default_rng(7 + side), np.arange(int(long * SR)) / SR; y = np.zeros(len(t))
    for lo, hi, k, g in ((110, 400, 1, 0.8), (400, 1200, 0.85, 1), (1200, 3000, 0.6, 0.7), (3000, 7000, 0.35, 0.35)): y += sosfilt(butter(2, (lo, hi), 'band', fs=SR, output='sos'), r.normal(size=len(t))) * np.exp(-6.9 * t / (long * k)) * g
    y *= np.clip((t - 0.018) / 0.03, 0, 1); return y / np.sqrt((y ** 2).sum())


def struck(get, take, long, wet, echo, level):
    layers = []
    for f, rate, gain, at in take: x = trimmed(turned(read(get(f), SR), rate), -40); x = faded(x[:int(3 * SR)], 0.001, 0.06); layers.append((x / loud(x, SR) * gain, int(at * SR)))
    dry = np.zeros(max(len(x) + at for x, at in layers))
    for x, at in layers: dry[at:at + len(x)] += x
    dry = sosfilt(butter(1, 5200, 'low', fs=SR, output='sos'), sosfilt(butter(2, 95, 'high', fs=SR, output='sos'), dry)); n = int((long + echo[-1] + 0.2) * SR) + len(dry); out = np.zeros((2, n))
    for c in range(2):
        send = np.zeros(int(echo[-1] * SR) + len(dry)); send[:len(dry)] = dry; far = dry
        for k, s in enumerate(echo):           # each time further away, once on the left, once on the right
            far = sosfilt(butter(1, 2400, 'low', fs=SR, output='sos'), far); at = int(s * SR); g = 0.42 ** (k + 1) * (1.25 if (k + c) % 2 else 0.6); out[c, at:at + len(dry)] += far * g; send[at:at + len(dry)] += far * g
        out[c, :len(dry)] += dry; tail = fftconvolve(send, stone(long, c)) * wet * 1.6; m = min(n, len(tail)); out[c, :m] += tail[:m]
    out *= level / loud(out.mean(0), SR); e = np.abs(out).max(0); end = np.nonzero(e > e.max() * 10 ** (-56 / 20))[0][-1]; out = out[:, :end]; k = int(0.25 * SR); out[:, -k:] *= np.linspace(1, 0, k) ** 2; return out


def writes(name, x, rate): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-b:a', rate, os.path.join(OUT, name)], input=x.T.astype(np.float32).tobytes(), check=True)


def main():
    get = find(sys.argv[1]); gap = np.zeros((2, int(0.1 * SR))); mark = np.zeros((2, int(0.3 * SR))); mark[:, int(0.01 * SR):int(0.01 * SR) + 3] = [0.9, -0.9, 0.5]; out, at, book = [mark], mark.shape[1], {'_sync': [0.01, 0.0]}
    for name, (long, wet, echo, level, takes) in FAMILIES.items():
        book[name] = []
        for take in takes:
            y = struck(get, take, long, wet, echo, level); top = float(np.abs(y).max()); book[name].append([round(at / SR, 4), round(y.shape[1] / SR, 4), round(top / 0.9, 3)]); out += [y * 0.9 / top, gap]; at += y.shape[1] + gap.shape[1]; print(name, take[0][0], f'{y.shape[1] / SR:.2f} s, peak {top:.2f}')
    writes('metal.mp3', np.concatenate(out, 1), '128k'); json.dump(book, open(os.path.join(OUT, 'metal.json'), 'w'), separators=(',', ':'))
    both = lambda name: np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', get(name), '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2).T
    x = both('galerie-entiere.wav'); writes('title.mp3', x, '128k'); print(f'title {x.shape[1] / SR:.1f} s')
    y = both('nappe.wav'); p = int(PAD * SR); writes('pad_title.mp3', np.concatenate([y[:, -p:], y, y[:, :p]], 1), '96k'); book = os.path.join(OUT, 'loops.json'); table = json.load(open(book))
    table['pad_title'] = {'file': 'pad_title.mp3', 'loopStart': PAD, 'loopEnd': PAD + y.shape[1] / SR, 'gain': 0.8}; json.dump(table, open(book, 'w'), separators=(',', ':'))


if __name__ == '__main__': main()
