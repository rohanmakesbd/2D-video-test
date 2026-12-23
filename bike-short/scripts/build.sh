#!/usr/bin/env bash
# Frames -> soundtrack -> MP4.  A draft timing (no recorded voice yet) produces
# output/bike-short-draft.mp4, otherwise output/bike-short.mp4.
#   npm ci && pip install -r requirements.txt && npm run build
set -euo pipefail
cd "$(dirname "$0")/.."
PYTHON="${PYTHON:-python3}"
export FFMPEG="${FFMPEG:-$("$PYTHON" -c 'import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())')}"
node src/render.mjs
"$PYTHON" src/mix.py
mkdir -p output
name=bike-short
if node -e 'process.exit(require("./audio/voice/timing.json").draft ? 0 : 1)'; then name=bike-short-draft; fi
"$FFMPEG" -y -hide_banner -loglevel error -i build/video.mp4 -i build/audio.wav \
  -map 0:v -map 1:a -c:v copy -c:a aac -b:a 256k -ar 48000 -movflags +faststart -shortest "output/$name.mp4"
echo "done: output/$name.mp4"
