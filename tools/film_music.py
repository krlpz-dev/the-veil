"""The music of the film of the first screen: public/assets/audio/film.mp3 (tools/film.sh makes the films).

    python3 tools/film_music.py <the piece> <folder of the recordings>

The piece is Karl's, « The Riff That Kills ». The riff ends by itself on the first beat of a bar, just before all of it falls silent for a bar: that beat falls on the instant when the flames leave the title, and nothing of the music is left after it.
To get there from its own beginning, what lies between two first beats (JOIN) is left out. Over the last beat a blade passes, and its steel rings on: recorded, CC0, Kenney and OpenGameArt as in tools/matter.sources.tsv, in the stone of tools/title.py.
Needs numpy, scipy and ffmpeg.
"""
import os, subprocess, sys
import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt
from matter import OUT, find, read, trimmed, turned
from title import stone

SR = 44100
CUT = 29.60                                                # in the film: the flames are gone, the title is bare (src/data/film.js)
END, JOIN = 34.50, (5.918, 10.318)                         # in the piece: the last beat; the two beats that become one
HOLDS, FALLS, WHOLE = 0.07, 0.05, 40                       # the last beat is struck, no more; how long the file is, silence included: it must never come to its end under the film
# (recording, rate, gain, where its loudest instant falls after the cut, from which Hz on, how much of it in the stone)
BLADE = [('knifeSlice.mp3', 0.86, 1.0, 0.0, 300, 0.25), ('drawKnife1.mp3', 0.92, 0.55, 0.02, 1500, 0.4), ('bfh1_metal_falling_05.ogg', 0.62, 0.8, 0.012, 700, 2.4), ('bfh1_metal_falling_04.ogg', 0.5, 0.7, 0.012, 900, 3.0)]
LOUD = 0.93


def both(path): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2).T.astype(float)
def at(t): return int(round(t * SR))


def music(x):
    (a, b), f = JOIN, at(0.008); start = END - (b - a) - CUT; one, two = x[:, at(start):at(a)].copy(), x[:, at(b) - f:at(END + HOLDS + FALLS)].copy(); k = np.linspace(0, np.pi / 2, f)
    one[:, -f:] = one[:, -f:] * np.cos(k) + two[:, :f] * np.sin(k); y = np.concatenate([one, two[:, f:]], 1); y[:, -at(FALLS):] *= np.cos(np.linspace(0, np.pi / 2, at(FALLS))) ** 2
    print(f'begins at {start:.3f} s of the piece, the beat is at {y.shape[1] / SR - HOLDS - FALLS:.3f} s'); return y


def blade(get):
    lead, n = at(0.6), at(5); dry, send = np.zeros(n), np.zeros(n)
    for name, rate, gain, when, low, wet in BLADE:
        x = sosfilt(butter(2, low, 'high', fs=SR, output='sos'), turned(trimmed(read(get(name), SR), -50), rate)); e = np.sqrt(np.convolve(x * x, np.ones(441) / 441, 'same')); top = int(e.argmax()); i = lead + at(when) - top; x = x / e.max() * gain
        if i < 0: x, i = x[-i:], 0
        x[-200:] *= np.linspace(1, 0, 200); dry[i:i + len(x)] += x; send[i:i + len(x)] += x * wet
    out = np.stack([dry + fftconvolve(send, stone(3.4, c))[:n] * 0.9 for c in (0, 1)]); out[:, -at(1):] *= np.linspace(1, 0, at(1)) ** 2; return out, lead


def main():
    y, get = music(both(sys.argv[1])), find(sys.argv[2]); out = np.zeros((2, at(WHOLE))); out[:, :y.shape[1]] = y; b, lead = blade(get); i = at(CUT) - lead
    rms = lambda z: np.sqrt((z ** 2).mean()); b *= 1.6 * rms(y[:, at(20):at(29)]) / max(rms(b[:, lead - at(0.05):lead + at(0.05)]), 1e-9); out[:, i:i + b.shape[1]] += b
    top = np.abs(out).max(0); print('peak', round(top.max(), 2), 'of the piece alone', round(np.abs(y).max(), 2)); g = np.minimum(1, LOUD / np.maximum(top, 1e-9)); w = at(0.004); g = np.lib.stride_tricks.sliding_window_view(np.pad(g, w, mode='edge'), 2 * w + 1).min(1) if top.max() > LOUD else g; g = np.convolve(np.pad(g, w // 2, mode='edge'), np.ones(w) / w, 'same')[w // 2:w // 2 + len(g)]; out = np.clip(out * g, -0.98, 0.98)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '192k', os.path.join(OUT, 'film.mp3')], input=out.T.astype(np.float32).tobytes(), check=True)


if __name__ == '__main__': main()
