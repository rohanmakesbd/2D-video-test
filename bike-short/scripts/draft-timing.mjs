// Writes a placeholder audio/voice/timing.json from the script alone, so the
// visuals can be built and reviewed before the recorded voice arrives.
// src/voice.mjs replaces it with timings measured on the real take.
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SCRIPT } from '../src/script.mjs';

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'audio', 'voice', 'timing.json');
const seg = new Intl.Segmenter('bn', { granularity: 'grapheme' });
const LENGTHS = [2.6, 3.2, 4.4, 2.3, 3.4, 2.5]; // guessed seconds per line

const lines = SCRIPT.map((line, l) => {
  const words = line.split(' ');
  const weight = words.map((w) => 1.6 + [...seg.segment(w.replace(/[^\p{L}\p{M}+]/gu, ''))].length);
  const pause = words.map((w) => (/(\.\.\.|…)$/.test(w) ? 0.34 : /[,।.]$/.test(w) ? 0.2 : 0));
  const spoken = LENGTHS[l] - pause.slice(0, -1).reduce((a, b) => a + b, 0);
  const unit = spoken / weight.reduce((a, b) => a + b, 0);
  let t = 0;
  return {
    file: null,
    duration: LENGTHS[l],
    words: words.map((text, i) => {
      const start = t;
      const end = start + weight[i] * unit;
      t = end + pause[i];
      return { text, start: +start.toFixed(3), end: +end.toFixed(3) };
    }),
  };
});

mkdirSync(path.dirname(OUT), { recursive: true });
writeFileSync(OUT, `${JSON.stringify({ draft: true, lines }, null, 1)}\n`);
console.log('draft timing written');
