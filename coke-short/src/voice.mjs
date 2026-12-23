// Generates the voice-over: one WAV per script line plus word timings.
// Output: audio/voice/line{1..6}.wav and audio/voice/timing.json
// To use a different voice, replace the six WAVs and update timing.json.
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { synth, wav, SAMPLE_RATE } from './tts.mjs';

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'audio', 'voice');
const VOICE = 'BM';

// [phrase, silence after it in seconds, synth options]
const LINES = [
  [['সত্তর হাজার এআই ক্লিপ বানিয়েও…', 0.1], ['কোকা-কোলার বিজ্ঞাপন ট্রল!', 0]],
  [['ষাট সেকেন্ডে ট্রাকের চাকা বদলেছে…', 0.1], ['দশ বার!', 0, { speed: 0.95 }]],
  [['আর এবার?', 0.14], ['এআই-এর বানানো নয়…', 0.1], ['আসল মানুষ!', 0, { speed: 0.95 }]],
  [['এআই-কে বিদায়?', 0.14], ['কোম্পানি বলছে…', 0.5], ['না!', 0, { speed: 0.85 }]],
  [['আপনার দোকানে?', 0.14], ['পণ্যের ছবি নিজে তুলুন,', 0.08], ['ক্যাপশন লিখুক এআই।', 0]],
  [['এআই ছবি দেখে ঠকেছেন কখনো?', 0]],
];

const rms = (x) => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / Math.max(1, x.length));

function shape(audio, words) {
  // Trim to the spoken part, even out the loudness, soften the edges.
  const from = Math.max(0, Math.floor((words[0].start - 0.015) * SAMPLE_RATE));
  const to = Math.min(audio.length, Math.ceil((words.at(-1).end + 0.09) * SAMPLE_RATE));
  const clip = audio.slice(from, to);
  const peak = clip.reduce((m, v) => Math.max(m, Math.abs(v)), 1e-6);
  const gain = Math.min(0.11 / Math.max(rms(clip), 1e-6), 0.95 / peak);
  const fadeIn = 0.004 * SAMPLE_RATE;
  const fadeOut = 0.035 * SAMPLE_RATE;
  for (let i = 0; i < clip.length; i++) {
    clip[i] *= gain * Math.min(1, i / fadeIn, (clip.length - 1 - i) / fadeOut);
  }
  return { clip, offset: from / SAMPLE_RATE };
}

mkdirSync(OUT, { recursive: true });
const timing = { voice: `tiny-swara ${VOICE}`, sampleRate: SAMPLE_RATE, lines: [] };

for (let n = 0; n < LINES.length; n++) {
  const pieces = [];
  const words = [];
  let length = 0;
  for (const [text, gap, options = {}] of LINES[n]) {
    const result = await synth(text, { voice: VOICE, ...options });
    const tokens = text.split(/\s+/);
    if (result.words.length !== tokens.length) {
      throw new Error(`word count mismatch for "${text}": ${result.words.length} vs ${tokens.length}`);
    }
    const { clip, offset } = shape(result.audio, result.words);
    const at = length / SAMPLE_RATE;
    tokens.forEach((word, i) => words.push({
      text: word,
      start: +(at + result.words[i].start - offset).toFixed(3),
      end: +(at + result.words[i].end - offset).toFixed(3),
    }));
    const silence = new Float32Array(Math.round(gap * SAMPLE_RATE));
    pieces.push(clip, silence);
    length += clip.length + silence.length;
  }
  const line = new Float32Array(length);
  let at = 0;
  for (const piece of pieces) { line.set(piece, at); at += piece.length; }
  writeFileSync(path.join(OUT, `line${n + 1}.wav`), wav(line));
  timing.lines.push({ file: `line${n + 1}.wav`, duration: +(length / SAMPLE_RATE).toFixed(3), words });
}

writeFileSync(path.join(OUT, 'timing.json'), JSON.stringify(timing, null, 1));
console.log(timing.lines.map((l) => `${l.file} ${l.duration}s  ${l.words.map((w) => `${w.text}@${w.start}`).join(' ')}`).join('\n'));
