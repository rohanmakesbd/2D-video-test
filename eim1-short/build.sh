#!/usr/bin/env bash
# Rebuilds every output. Needs Node 18+, Python 3.10+ (requirements.txt) and ffmpeg.
# Optional: PYTHON=/path/to/python FFMPEG=/path/to/ffmpeg ./build.sh
set -euo pipefail
cd "$(dirname "$0")"
PY="${PYTHON:-python3}"
export FFMPEG="${FFMPEG:-ffmpeg}"
[ -d node_modules ] || npm ci
"$PY" src/make_timeline.py
"$PY" src/make_audio.py
node src/render.js video build/video_silent.mp4
"$FFMPEG" -y -v error -i build/video_silent.mp4 -i build/mix.wav -map 0:v -map 1:a \
  -c:v copy -c:a aac -b:a 192k -ar 48000 -movflags +faststart -shortest output/eim1_storytelling_short_v2.mp4
node src/render.js covers output
node src/render.js assets assets/visuals
echo "done: output/eim1_storytelling_short_v2.mp4"
