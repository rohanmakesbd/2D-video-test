# bike-short: AI বিজ্ঞাপনের ছবি বদলে দিল (Bengali Short)

2D, 1080×1920, 60 fps. Script: `../voice-script.md`.

    npm ci && pip install -r requirements.txt
    npm run voice      # the recorded take → audio/voice/line*.wav + timing.json
    npm run build      # → output/bike-short.mp4 (bike-short-draft.mp4 while the timing is a draft)

- `src/scenes.mjs`, `src/art.mjs`: drawings, motion, transitions, captions
- `src/timeline.mjs`: every cue comes from the word times in `audio/voice/timing.json`
- `src/voice.py`: finds the six lines in the take, cuts them, and places the words
  from the syllable onsets it hears (`--auto` re-detects the line spans)
- `src/mix.py`: voice chain, synthesized music and effects, -14 LUFS master
- `scripts/draft-timing.mjs`: guessed word times, used until the recorded voice exists
- `npm run view`: player at http://0.0.0.0:4173 — sync inspector, chapters,
  timeline strip, safe-area overlay, copy-ready upload text
- `SAFE=1 node src/render.mjs --sheet 0,5,10` shows the Shorts safe area
- `upload.txt`: title, description, pinned comment
