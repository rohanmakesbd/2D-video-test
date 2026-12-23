#!/usr/bin/env bash
# Downloads the Tiny Swara Bengali TTS model (Apache-2.0) into .cache/, pinned to
# one commit and checksum, so the voice-over can be regenerated.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DIR="$ROOT/.cache/tiny-swara"
COMMIT=fa27ce78258a2ed69385cf4d715f0708a3c3fd27
SHA=cef829cff4b6cb38554e32d8f96b9b51f96a4c0e9cb2e406b53ac79d5923d630

if [ ! -f "$DIR/onnx/tiny-swara.onnx" ]; then
  rm -rf "$DIR"
  git init -q "$DIR"
  git -C "$DIR" fetch -q --depth 1 https://github.com/Xeven777/tiny-swara-gh.git "$COMMIT"
  git -C "$DIR" checkout -q FETCH_HEAD
fi
echo "$SHA  $DIR/onnx/tiny-swara.onnx" | sha256sum -c - >/dev/null
echo "model ready: $DIR"
