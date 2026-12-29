#!/bin/sh
# The two films of the first screen: tools/film.sh <upright.mp4> <lying.mp4> <noises.wav>  ->  public/assets/film.mp4, film_wide.mp4
# The films come from tools/film_end.py, which makes their last instants. The pictures are not touched here. In them, only the noises, under the music: that one is a file of its own (tools/film_music.py), so that it can come, go and be as loud as he wants the music.
set -e
OUT="$(dirname "$0")/../public/assets"
one() { ffmpeg -v error -y -i "$1" -i "$2" -map 0:v -map 1:a -c:v copy -af "volume=-6dB,afade=t=in:d=0.04,afade=t=out:st=30:d=0.6,apad" -shortest -c:a aac -b:a 128k -map_metadata -1 -movflags +faststart "$3"; }
one "$1" "$3" "$OUT/film.mp4"
one "$2" "$3" "$OUT/film_wide.mp4"
