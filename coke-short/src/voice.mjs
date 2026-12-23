// Cuts the recorded voice-over take into the six script lines.
// In:  audio/source/gemini-voice.wav (one take: Gemini text-to-speech in Google AI Studio)
// Out: audio/voice/line{1..6}.wav and audio/voice/timing.json
// Cut points and word times are seconds in that take. A new take needs new numbers.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const AUDIO = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'audio');
const TAKE = path.join(AUDIO, 'source', 'gemini-voice.wav');
const OUT = path.join(AUDIO, 'voice');

// Each line is a list of phrases. cut: the slice of the take; gain: level change in dB
// (the two punch lines came out quiet); pause: silence added before the next phrase.
const LINES = [
  [
    { cut: [0.00, 2.02], gain: -0.5, pause: 0.09, words: [['সত্তর', 0.00, 0.55], ['হাজার', 0.55, 0.93], ['এআই', 0.93, 1.27], ['ক্লিপ', 1.27, 1.53], ['বানিয়েও…', 1.53, 1.98]] },
    { cut: [2.11, 3.50], gain: 0.9, words: [['কোকা-কোলার', 2.12, 2.63], ['বিজ্ঞাপন', 2.63, 3.11], ['ট্রল!', 3.11, 3.45]] },
  ],
  [
    { cut: [4.10, 5.92], gain: 0.5, pause: 0.08, words: [['ষাট', 4.12, 4.43], ['সেকেন্ডে', 4.43, 4.91], ['ট্রাকের', 4.91, 5.16], ['চাকা', 5.16, 5.38], ['বদলেছে…', 5.38, 5.88]] },
    { cut: [6.18, 7.20], gain: 1.2, words: [['দশ', 6.38, 6.79], ['বার!', 6.79, 7.16]] },
  ],
  [
    { cut: [7.65, 8.67], gain: -0.1, pause: 0.15, words: [['আর', 7.66, 7.81], ['এবার', 7.81, 8.09], ['আমেরিকায়?', 8.09, 8.63]] },
    { cut: [9.15, 10.24], gain: -2.0, pause: 0.13, words: [['এআই-এর', 9.18, 9.62], ['বানানো', 9.62, 9.96], ['নয়…', 9.96, 10.21]] },
    { cut: [10.65, 11.78], gain: 4.6, words: [['আসল', 10.67, 11.05], ['মানুষ!', 11.05, 11.73]] },
  ],
  [
    { cut: [12.19, 12.96], gain: 1.6, pause: 0.15, words: [['এআই-কে', 12.22, 12.60], ['বিদায়?', 12.60, 12.92]] },
    { cut: [13.53, 14.23], gain: 0.7, pause: 0.36, words: [['কোম্পানি', 13.56, 13.86], ['বলছে…', 13.86, 14.19]] },
    { cut: [14.54, 14.86], gain: 5.2, words: [['না!', 14.56, 14.81]] },
  ],
  [
    { cut: [15.92, 16.84], gain: -0.6, pause: 0.16, words: [['আপনার', 15.95, 16.32], ['দোকানে?', 16.32, 16.80]] },
    { cut: [17.73, 18.94], gain: -0.9, pause: 0.09, words: [['পণ্যের', 17.75, 18.15], ['ছবি', 18.15, 18.39], ['নিজে', 18.39, 18.62], ['তুলুন,', 18.62, 18.90]] },
    { cut: [19.09, 20.14], gain: 0.2, words: [['ক্যাপশন', 19.11, 19.48], ['লিখুক', 19.48, 19.77], ['এআই।', 19.77, 20.08]] },
  ],
  [
    { cut: [20.82, 22.76], gain: 0, words: [['এআই', 20.85, 21.23], ['ছবি', 21.23, 21.52], ['দেখে', 21.52, 21.90], ['ঠকেছেন', 22.02, 22.43], ['কখনো?', 22.43, 22.73]] },
  ],
];

function readWav(file) {
  const b = readFileSync(file);
  let rate = 0;
  for (let at = 12; at + 8 <= b.length;) {
    const id = b.toString('ascii', at, at + 4);
    const size = b.readUInt32LE(at + 4);
    if (id === 'fmt ') {
      if (b.readUInt16LE(at + 8) !== 1 || b.readUInt16LE(at + 10) !== 1 || b.readUInt16LE(at + 22) !== 16) {
        throw new Error('expected 16-bit mono PCM');
      }
      rate = b.readUInt32LE(at + 12);
    }
    if (id === 'data') {
      const n = Math.floor(Math.min(size, b.length - at - 8) / 2);
      return { rate, samples: Float32Array.from({ length: n }, (_, i) => b.readInt16LE(at + 8 + i * 2) / 32768) };
    }
    at += 8 + size + (size % 2);
  }
  throw new Error(`no audio data in ${file}`);
}

function writeWav(file, samples, rate) {
  const b = Buffer.alloc(44 + samples.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + samples.length * 2, 4); b.write('WAVE', 8);
  b.write('fmt ', 12); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((v, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2));
  writeFileSync(file, b);
}

const take = readWav(TAKE);

function slice([from, to], gainDb) {
  const clip = take.samples.slice(Math.round(from * take.rate), Math.round(to * take.rate));
  const gain = 10 ** (gainDb / 20);
  const fadeIn = 0.005 * take.rate;
  const fadeOut = 0.02 * take.rate;
  for (let i = 0; i < clip.length; i++) clip[i] *= gain * Math.min(1, i / fadeIn, (clip.length - 1 - i) / fadeOut);
  return clip;
}

mkdirSync(OUT, { recursive: true });
const timing = { voice: 'Gemini TTS', sampleRate: take.rate, lines: [] };

LINES.forEach((phrases, n) => {
  const pieces = [];
  const words = [];
  let length = 0;
  for (const { cut, gain, pause = 0, words: spoken } of phrases) {
    const at = length / take.rate;
    for (const [text, start, end] of spoken) {
      words.push({ text, start: +(at + start - cut[0]).toFixed(3), end: +(at + end - cut[0]).toFixed(3) });
    }
    const clip = slice(cut, gain);
    const silence = new Float32Array(Math.round(pause * take.rate));
    pieces.push(clip, silence);
    length += clip.length + silence.length;
  }
  const line = new Float32Array(length);
  let at = 0;
  for (const piece of pieces) { line.set(piece, at); at += piece.length; }
  writeWav(path.join(OUT, `line${n + 1}.wav`), line, take.rate);
  timing.lines.push({ file: `line${n + 1}.wav`, duration: +(length / take.rate).toFixed(3), words });
});

writeFileSync(path.join(OUT, 'timing.json'), JSON.stringify(timing, null, 1));
console.log(timing.lines.map((l) => `${l.file} ${l.duration}s  ${l.words.map((w) => `${w.text}@${w.start}`).join(' ')}`).join('\n'));
