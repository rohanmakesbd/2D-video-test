# Coca-Cola AI ad Short (Bengali)

19.2 s, 1080×1920, 60 fps. Final video: `output/coke-short.mp4`. Title and description to paste: `upload.txt`.

## Build

```sh
npm ci
pip install -r requirements.txt
npm run build                    # frames, soundtrack, final MP4 (about 2 minutes on 2 cores)
npm run view                     # player page with download and copy-ready text, port 4173
```

The voice-over is one recorded take, `audio/source/gemini-voice.wav`. `npm run voice` cuts it into the six lines in `audio/voice/`; then build. The cut points and word times are listed in `src/voice.mjs`, so a new take needs new numbers there.
`node src/render.mjs --still 3,9.2` draws single frames into `build/stills/`.

Scenes are in `src/scenes.mjs`, drawings in `src/art.mjs`, word-synced cues in `src/timeline.mjs`, sound in `src/mix.py`.

## Claims and sources

| On screen or spoken | Source |
| --- | --- |
| 2025 ad: more than 70,000 AI-generated clips | [Today.com](https://www.today.com/food/news/coca-cola-ai-generated-holiday-ad-2025-rcna241799) |
| Truck wheel layout changes 10 times in the 60 s film (a viewer's count, labelled as such) | [Yahoo](https://currently.att.yahoo.com/att/coca-colas-ai-ad-cant-212500373.html) |
| 2026 US ad "Enjoy Joy": real actors, no generative AI; company says this is not a broader shift | [Fast Company](https://www.fastcompany.com/91647554/coca-cola-ditched-the-ai-for-its-new-holiday-ad) |
| 2026 UK truck ad is AI-generated again | [The Drum](https://www.thedrum.com/opinion/coca-cola-wouldn-t-make-a-third-ai-christmas-ad-if-online-backlash-mattered-enough) |

All pictures are original drawings labelled as examples. No Coca-Cola logos, footage or music are used.

## Credits and licences

- **Voice:** AI speech the channel owner generated with Gemini text-to-speech in [Google AI Studio](https://aistudio.google.com/generate-speech). The [terms](https://aistudio.google.com/docs/terms) say Google won't claim ownership of generated content; they contain no explicit commercial-use grant.
- **Font:** Anek Bangla, SIL OFL 1.1 (`assets/fonts/OFL-AnekBangla.txt`).
- **Music and sound effects:** synthesized by `src/mix.py`.
