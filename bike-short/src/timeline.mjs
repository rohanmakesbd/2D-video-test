// Places the voice lines on the video timeline and derives every cue,
// caption and sound effect from the spoken words.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FPS } from './kit.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const timing = JSON.parse(readFileSync(path.join(ROOT, 'audio', 'voice', 'timing.json'), 'utf8'));
export const DRAFT = Boolean(timing.draft);

const LEAD = 0.05;
const GAPS = [0.16, 0.16, 0.32, 0.18, 0.14]; // silence between script lines
const TAIL = 0.55; // room for the loop back to the first frame

let clock = LEAD;
export const lines = timing.lines.map((line, i) => {
  const start = clock;
  clock += line.duration + (timing.gaps?.[i] ?? GAPS[i] ?? 0);
  return {
    file: line.file,
    start,
    end: start + line.duration,
    words: line.words.map((w) => ({ text: w.text, start: start + w.start, end: start + w.end })),
  };
});
export const DURATION = Math.round((lines.at(-1).end + TAIL) * FPS) / FPS;

const w = (l, i) => lines[l].words[i];
export const cue = {
  // 1: hook
  two: w(0, 3).start,
  set: w(0, 4).start,
  handle: w(0, 5).start,
  // 2: what the store says
  claim: lines[1].start - 0.12,
  photo: w(1, 4).start,
  changed: w(1, 5).start,
  meta: w(1, 6).start,
  // 3: boosting a post
  boost: lines[2].start - 0.12,
  adv: w(2, 1).start,
  on: w(2, 4).start,
  ai: w(2, 6).start,
  img: w(2, 7).start,
  change: w(2, 8).start,
  // 4: who is responsible
  blame: lines[3].start - 0.14,
  wrong: w(3, 0).start,
  duty: w(3, 2).start,
  yours: w(3, 4).start,
  // 5: what to do
  fix: lines[4].start - 0.1,
  unwanted: w(4, 1).start,
  off: w(4, 4).start,
  preview: w(4, 6).start,
  ok: w(4, 8).start,
  // 6: the question
  ask: lines[5].start - 0.1,
  these: w(5, 1).start,
  options: w(5, 2).start,
  ever: w(5, 3).start,
  noticed: w(5, 5).start,
  // back to the first frame
  loop: DURATION - 0.34,
};

/** Toggle switch-off times in scene 5. */
export const offAt = [0, 1, 2].map((i) => cue.off + i * 0.14);

// Captions: 2–3 words at a time, the spoken word highlighted. Lines 1 and 6
// are shown as headlines, so they have none.
const GROUPS = {
  1: [[0, 1], [2, 3], [4, 5], [6, 7]],
  2: [[0, 1], [2, 3], [4, 5], [6, 7], [8, 9]],
  3: [[0, 1], [2, 3, 4]],
  4: [[0, 1, 2, 3], [4, 5], [6, 7, 8]],
};
const display = (s) => s.replace(/এআই/g, 'AI').replace(/[,।]$/, '').replace(/\.\.\.$/, '…');

export const captions = Object.entries(GROUPS).flatMap(([l, groups]) => groups.map((group, g) => {
  const words = group.map((i) => ({ ...w(+l, i), text: display(w(+l, i).text) }));
  const next = groups[g + 1];
  return {
    from: words[0].start - 0.06,
    to: next ? w(+l, next[0]).start - 0.06 : lines[+l].end + 0.1,
    words,
  };
}));

// Sound effects, in the order they happen.
export const sfx = [];
const add = (t, name, gain = 1) => sfx.push({ t: +t.toFixed(3), name, gain });
add(0, 'thud', 0.55);
add(0.04, 'pop', 0.5);
add(cue.two - 0.02, 'blip', 0.9);
add(cue.set - 0.02, 'blip', 1);
add(cue.handle - 0.1, 'zoom', 0.8);
add(cue.claim - 0.12, 'whoosh', 0.9);
add(cue.photo - 0.04, 'pop', 0.6);
add(cue.changed, 'scan', 1);
add(cue.changed + 0.5, 'glitch', 0.55);
add(cue.meta - 0.02, 'pop', 0.8);
add(cue.boost - 0.12, 'whoosh', 0.9);
add(cue.adv, 'tick', 0.9);
add(cue.on, 'click', 1);
add(cue.ai, 'sparkle', 0.9);
add(cue.img, 'scan', 0.7);
add(cue.img + 0.34, 'glitch', 0.5);
add(cue.change, 'pop', 0.8);
add(cue.blame - 0.06, 'whoosh', 0.7);
add(cue.yours - 0.55, 'riser', 0.8);
add(cue.yours, 'boom', 0.8);
add(cue.yours + 0.02, 'thud', 0.7);
add(cue.fix - 0.12, 'whoosh', 0.9);
offAt.forEach((t, i) => add(t, 'click', 1 - i * 0.1));
add(cue.preview - 0.02, 'pop', 0.8);
add(cue.ok, 'chime', 0.9);
add(cue.ask - 0.12, 'whoosh', 0.9);
add(cue.these - 0.02, 'blip', 0.7);
add(cue.options - 0.02, 'blip', 0.8);
add(cue.ever - 0.02, 'blip', 0.9);
add(cue.noticed + 0.12, 'question', 0.9);
add(cue.loop - 0.06, 'suck', 0.8);

// Music: one arrangement per part of the story.
export const music = [
  { from: 0, to: cue.claim, mood: 'hook' },
  { from: cue.claim, to: cue.boost, mood: 'story' },
  { from: cue.boost, to: cue.blame, mood: 'build' },
  { from: cue.blame, to: cue.yours, mood: 'hush' },
  { from: cue.yours, to: cue.fix, mood: 'weight' },
  { from: cue.fix, to: cue.ask, mood: 'bright' },
  { from: cue.ask, to: DURATION, mood: 'hook' },
];
