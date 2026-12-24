// Writes the Bengali subtitle track (SRT) straight from the word timing, so the
// uploaded captions match the voice exactly instead of YouTube's guesses.
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { lines } from '../src/timeline.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const show = (s) => s.replace(/এআই/g, 'AI');
const stamp = (t) => {
  const ms = Math.round(t * 1000);
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const r = ms % 1000;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(r).padStart(3, '0')}`;
};

// two to three words at a time, never breaking a line
const groups = [];
for (const line of lines) {
  for (let i = 0; i < line.words.length; i += 3) {
    const chunk = line.words.slice(i, i + 3);
    groups.push({ from: chunk[0].start, to: chunk[chunk.length - 1].end, text: chunk.map((w) => show(w.text)).join(' ') });
  }
}

const srt = groups
  .map((g, i) => `${i + 1}\n${stamp(g.from)} --> ${stamp(Math.max(g.from + 0.35, g.to))}\n${g.text.replace(/[!?]+$/, (m) => m)}\n`)
  .join('\n');
const out = path.join(ROOT, 'output', 'bike-short.bn.srt');
writeFileSync(out, srt);
console.log(`subtitles: ${out}  (${groups.length} cues)`);
