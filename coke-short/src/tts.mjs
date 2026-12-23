// Bengali TTS with Tiny Swara (Apache-2.0, trained on AI4Bharat Rasa, CC BY 4.0).
// Uses the model repo's own text frontend, espeak-ng (WASM) and onnxruntime.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ort from 'onnxruntime-node';
import { initialize, setVoice, getPhonemes } from 'espeak-phonemizer';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MODEL_DIR = path.join(ROOT, '.cache', 'tiny-swara');
export const SAMPLE_RATE = 24000;
const HOP = 256;

let engine = null;

async function load() {
  if (engine) return engine;
  const asset = async (name) =>
    JSON.parse(await readFile(path.join(MODEL_DIR, 'docs', 'assets', name), 'utf8'));
  const [config, inventory, lexicon] = await Promise.all(
    ['config.json', 'inventory.json', 'lexicon.json'].map(asset),
  );
  const frontend = await import(pathToFileURL(path.join(MODEL_DIR, 'docs', 'js', 'frontend.js')));
  frontend.configure(config, inventory, lexicon);
  await initialize();
  let activeVoice = null;
  const speak = async (piece, voice) => {
    if (voice !== activeVoice) {
      await setVoice(voice);
      activeVoice = voice;
    }
    return getPhonemes(piece.trim())
      .flatMap((entry) => String(entry.phonemes)
        .replace(/\((?:_?[a-z0-9]_?){2,3}(?:-(?:_?[a-z0-9]_?)+)*\)/g, '')
        .trim().split(/\s+/))
      .map(frontend.parseIpaWord)
      .filter((word) => word.length > 0);
  };
  const session = await ort.InferenceSession.create(path.join(MODEL_DIR, 'onnx', 'tiny-swara.onnx'));
  engine = { config, frontend, speak, session };
  return engine;
}

/**
 * Synthesize one phrase.
 * Returns { audio: Float32Array, words: [{start, end}] } with times in seconds,
 * one entry per spoken word group (split at <sp> and punctuation tokens).
 */
export async function synth(text, { voice = 'BM', speed = 1, pitchShift = 0, pitchRange = 1 } = {}) {
  const { config, frontend, speak, session } = await load();
  const { tokens, stress, symbols, unknown } = await frontend.phonemizeWith(text, speak);
  if (unknown.length) console.warn(`unknown phones in "${text}": ${unknown.join(' ')}`);
  const int64 = (values) => new ort.Tensor('int64', BigInt64Array.from(values, BigInt), [1, values.length]);
  const f32 = (value) => new ort.Tensor('float32', Float32Array.of(value), [1]);
  const out = await session.run({
    tokens: int64(tokens),
    stress: int64(stress),
    voice: new ort.Tensor('int64', BigInt64Array.of(BigInt(config.voices.indexOf(voice))), [1]),
    speed: f32(speed),
    pitch_shift: f32(pitchShift),
    pitch_range: f32(pitchRange),
  });
  const audio = Float32Array.from(out.audio.data);
  const durations = Array.from(out.durations.data, Number);

  const breaks = new Set(['<bos>', '<eos>', '<sp>', ',', '.', '?', '!', ';', ':', '"', "'", '(', ')', '—', '…']);
  const words = [];
  let frame = 0;
  let current = null;
  symbols.forEach((symbol, i) => {
    const start = frame;
    frame += durations[i];
    if (breaks.has(symbol)) {
      current = null;
      return;
    }
    if (!current) {
      current = { start: (start * HOP) / SAMPLE_RATE, end: 0 };
      words.push(current);
    }
    current.end = (frame * HOP) / SAMPLE_RATE;
  });
  return { audio, words };
}

export function wav(samples, rate = SAMPLE_RATE) {
  const b = Buffer.alloc(44 + samples.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + samples.length * 2, 4); b.write('WAVE', 8);
  b.write('fmt ', 12); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(samples.length * 2, 40);
  for (let i = 0; i < samples.length; i++) {
    b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767), 44 + i * 2);
  }
  return b;
}
