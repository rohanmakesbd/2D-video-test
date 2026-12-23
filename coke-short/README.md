# Coca-Cola AI ad Short (Bengali)

18.8 s, 1080×1920, 60 fps. Final video: `output/coke-short.mp4`. Title and description to paste: `upload.txt`.

## Build

```sh
npm ci --ignore-scripts          # without the flag, onnxruntime's install script tries an extra download
pip install -r requirements.txt
npm run build                    # frames, soundtrack, final MP4 (about 2 minutes on 2 cores)
npm run view                     # player page with download and copy-ready text, port 4173
```

To regenerate the voice-over (the lines are in `src/voice.mjs`): `bash scripts/fetch-model.sh && npm run voice`, then build.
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

- **Voice:** [Tiny Swara](https://github.com/Xeven777/tiny-swara-gh), Apache-2.0. Its README says it is "intended for research and personal projects".
- **Voice training data:** [AI4Bharat Rasa](https://huggingface.co/datasets/ai4bharat/Rasa), CC BY 4.0 (Varadhan et al., INTERSPEECH 2024). Credit it when you publish.
- **Phonemizer:** `espeak-phonemizer` (eSpeak NG), GPL-3.0-only. Used only to generate the voice files.
- **Font:** Anek Bangla, SIL OFL 1.1 (`assets/fonts/OFL-AnekBangla.txt`).
- **Music and sound effects:** synthesized by `src/mix.py`.
