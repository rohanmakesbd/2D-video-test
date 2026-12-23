// Places the voice lines on the video timeline and derives every cue,
// caption and sound effect from the spoken words.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FPS } from './kit.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const timing = JSON.parse(readFileSync(path.join(ROOT, 'audio', 'voice', 'timing.json'), 'utf8'));

const LEAD = 0.04;
const GAPS = [0.1, 0.16, 0.14, 0.55, 0.12]; // silence between script lines
const TAIL = 0.45;

let clock = LEAD;
export const lines = timing.lines.map((line, i) => {
  const start = clock;
  clock += line.duration + (GAPS[i] ?? 0);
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
  ai: w(0, 2).start,
  coke: w(0, 5).start,
  troll: w(0, 7).start,
  truck: lines[1].start - 0.06,
  wheels: w(1, 3).start,
  changing: w(1, 4).start,
  ten: w(1, 5).start,
  times: w(1, 6).start,
  year: lines[2].start - 0.06,
  noAI: w(2, 3).start,
  humans: w(2, 6).start,
  people: w(2, 7).start,
  bye: lines[3].start - 0.06,
  company: w(3, 2).start,
  no: w(3, 4).start,
  shop: lines[4].start - 0.06,
  product: w(4, 2).start,
  snap: w(4, 5).end + 0.02,
  caption: w(4, 6).start,
  written: w(4, 8).end,
  quiz: lines[5].start - 0.05,
  fooled: w(5, 3).start,
  outro: DURATION - 0.3,
};

// Ten wheel changes, speeding up so the tenth lands on "বার".
export const wheelChanges = [
  cue.wheels + 0.03, cue.changing, cue.changing + 0.2, cue.changing + 0.37, cue.changing + 0.52,
  cue.ten - 0.13, cue.ten + 0.01, cue.ten + 0.13, cue.ten + 0.25, cue.times,
];

// Captions: 2–3 words each, showing the word being spoken.
const GROUPS = [
  [[0, 1], [2, 3, 4], [5, 6], [7]],
  [[0, 1], [2, 3, 4], [5, 6]],
  [[0, 1, 2], [3, 4, 5], [6, 7]],
  [[0, 1], [2, 3]], // "না!" is shown as giant text instead
  [[0, 1], [2, 3], [4, 5], [6, 7, 8]],
  [[0, 1, 2], [3, 4]],
];
const display = (s) => s.replace(/এআই/g, 'AI').replace(/।$/, '').replace(/,$/, '');
// "line:first word" of phrases already shown as a big headline on screen.
const HEADLINED = new Set(['0:5', '0:7', '1:5', '3:0', '4:0']);

export const captions = GROUPS.flatMap((groups, l) => groups.map((group, g) => {
  const words = group.map((i) => ({ ...w(l, i), text: display(w(l, i).text) }));
  const next = groups[g + 1];
  return { id: `${l}:${group[0]}`, from: words[0].start - 0.05, to: next ? w(l, next[0]).start - 0.05 : lines[l].end + 0.06, words };
})).filter((c) => !HEADLINED.has(c.id));
captions[captions.findIndex((c) => c.words[0].text === 'কোম্পানি')].to = cue.no - 0.04;

// Sound effects, in the order they happen.
export const sfx = [];
const add = (t, name, gain = 1) => sfx.push({ t: +t.toFixed(3), name, gain });
// kept low: the opening words are the hook
add(0, 'thud', 0.45);
for (let t = 0; t < 0.62; t += 0.055) add(t, 'tick', 0.25);
add(0.6, 'ding', 0.25);
add(0.05, 'flutter', 0.3);
add(cue.coke - 0.2, 'suck', 0.8);
add(cue.coke + 0.02, 'pop', 0.9);
add(cue.troll, 'stamp', 1);
for (let i = 0; i < 5; i++) add(cue.troll + 0.07 + i * 0.075, 'blip', 0.45 + 0.05 * i);
add(cue.truck - 0.12, 'whoosh', 1);
add(cue.truck, 'engine', 0.6);
for (let t = cue.truck + 0.15; t < cue.wheels - 0.1; t += 0.12) add(t, 'tick', 0.3);
add(cue.wheels, 'zoom', 0.8);
wheelChanges.forEach((t, i) => { add(t, 'glitch', 0.55 + i * 0.03); add(t + 0.02, `count${i}`, 0.5); });
add(cue.times + 0.02, 'ding', 0.9);
add(cue.year - 0.08, 'wipe', 1);
add(cue.year + 0.12, 'flip', 0.9);
add(cue.year + 0.28, 'chime', 0.6);
add(cue.noAI + 0.02, 'pop', 0.8);
add(cue.noAI + 0.18, 'slash', 0.9);
add(cue.noAI + 0.32, 'slash', 0.9);
add(cue.humans - 0.04, 'sparkle', 0.9);
add(cue.humans + 0.05, 'clap', 0.6);
add(cue.bye - 0.08, 'whoosh', 0.9);
for (let i = 0; i < 4; i++) add(cue.bye + 0.15 + i * 0.22, 'step', 0.6);
add(cue.company - 0.04, 'stop', 0.9);
add(cue.company + 0.55, 'riser', 0.8);
add(cue.no - 0.07, 'boom', 1); // just ahead, so the word stays clear
add(cue.no + 0.02, 'crash', 0.5);
for (let i = 0; i < 3; i++) add(cue.no + 0.14 + i * 0.12, 'step', 0.6);
add(cue.shop - 0.1, 'whoosh', 0.9);
add(cue.shop + 0.2, 'bell', 0.7);
add(cue.product - 0.04, 'pop', 0.8);
add(cue.product + 0.45, 'focus', 0.6);
add(cue.snap, 'shutter', 1);
add(cue.snap + 0.14, 'ding', 0.45);
add(cue.caption - 0.06, 'pop', 0.7);
for (let t = cue.caption + 0.05; t < cue.written - 0.1; t += 0.07) add(t, 'key', 0.45);
add(cue.written - 0.05, 'sparkle', 0.7);
add(cue.quiz - 0.06, 'whoosh', 0.9);
add(cue.quiz + 0.08, 'pop', 0.7);
add(cue.quiz + 0.18, 'pop', 0.7);
add(cue.fooled, 'question', 0.8);
add(cue.outro - 0.05, 'suck', 0.9);

// Music sections: the mixer plays a different arrangement in each.
export const music = [
  { from: 0, to: cue.year - 0.05, mood: 'tense' },
  { from: cue.year - 0.05, to: cue.bye, mood: 'warm' },
  { from: cue.bye, to: cue.company - 0.02, mood: 'sparse' },
  { from: cue.no, to: cue.shop, mood: 'hit' },
  { from: cue.shop, to: cue.quiz, mood: 'bright' },
  { from: cue.quiz, to: DURATION, mood: 'tense' },
];
