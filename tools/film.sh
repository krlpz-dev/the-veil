#!/bin/sh
# The two films of the first screen and their music: tools/film.sh <upright.mp4> <lying.mp4> <noises.wav> <music>  ->  public/assets/film.mp4, film_wide.mp4, audio/film.mp3
# The pictures are not touched. In them, only the noises, under the music: that one is a file of its own, so that it can come, go and be as loud as he wants the music.
set -e
OUT="$(dirname "$0")/../public/assets"
one() { ffmpeg -v error -y -i "$1" -i "$2" -map 0:v -map 1:a -c:v copy -af "volume=-6dB,afade=t=in:d=0.04,afade=t=out:st=29.7:d=0.9" -c:a aac -b:a 128k -map_metadata -1 -movflags +faststart "$3"; }
one "$1" "$3" "$OUT/film.mp4"
one "$2" "$3" "$OUT/film_wide.mp4"
ffmpeg -v error -y -t 38 -i "$4" -map 0:a -c:a copy -map_metadata -1 "$OUT/audio/film.mp3"
