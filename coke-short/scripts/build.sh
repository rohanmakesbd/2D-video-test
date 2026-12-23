#!/usr/bin/env bash
# Full build: frames -> soundtrack -> output/coke-short.mp4
#   npm install --ignore-scripts && pip install -r requirements.txt && npm run build
set -euo pipefail
cd "$(dirname "$0")/.."
PYTHON="${PYTHON:-python3}"
export FFMPEG="${FFMPEG:-$("$PYTHON" -c 'import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())')}"
node src/render.mjs
"$PYTHON" src/mix.py
mkdir -p output
"$FFMPEG" -y -hide_banner -loglevel error -i build/video.mp4 -i build/audio.wav \
  -map 0:v -map 1:a -c:v copy -c:a aac -b:a 256k -ar 48000 -movflags +faststart -shortest output/coke-short.mp4
"$FFMPEG" -y -hide_banner -loglevel error -ss 0.7 -i output/coke-short.mp4 -frames:v 1 -q:v 3 -update 1 output/poster.jpg
echo "done: output/coke-short.mp4"
