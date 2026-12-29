import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { ROOT, MODEL_DIR, VOICES, writeJson } from './common.js';
import { splitSentences, alignWords, captionChunks } from './timing.js';

const RATE = 24000, GAP_SENTENCE = 0.12, GAP_SCENE = 0.22, TAIL = 0.7;
let tts;

function speak(text, voice, speed) {
  const key = createHash('sha256').update(JSON.stringify([text, voice, speed])).digest('hex').slice(0, 24);
  const file = path.join(ROOT, '.cache/speech', key + '.f32');
  if (fs.existsSync(file)) { const b = fs.readFileSync(file); return new Float32Array(new Uint8Array(b).buffer); }
  if (!tts) {
    const m = f => path.join(MODEL_DIR, f);
    if (!fs.existsSync(m('model.int8.onnx'))) throw new Error('Voice not installed. Run: npm run setup');
    const { OfflineTts } = createRequire(import.meta.url)('sherpa-onnx-node');
    tts = new OfflineTts({ model: { kokoro: { model: m('model.int8.onnx'), voices: m('voices.bin'),
      tokens: m('tokens.txt'), dataDir: m('espeak-ng-data') }, numThreads: 4, provider: 'cpu' }, maxNumSentences: 1 });
  }
  const { samples } = tts.generate({ text, sid: VOICES.indexOf(voice), speed, enableExternalBuffer: false });
  if (!samples?.length) throw new Error(`The voice produced no audio for: ${text}`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, Buffer.from(samples.buffer, samples.byteOffset, samples.byteLength));
  return samples;
}

export function wav(samples, rate) {
  const b = Buffer.alloc(44 + samples.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + samples.length * 2, 4); b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(samples.length * 2, 40);
  for (let i = 0; i < samples.length; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767), 44 + i * 2);
  return b;
}

export function makeVoice({ reel, brand, out }) {
  const voice = reel.voice || brand.voice, speed = reel.speed || brand.speed || 1;
  if (!VOICES.includes(voice)) throw new Error(`Unknown voice "${voice}". Pick one of: ${VOICES.join(', ')}`);
  const parts = [], scenes = [], words = [];
  let n = 0, sentence = 0;
  const push = s => { parts.push(s); n += s.length; };
  const pause = sec => push(new Float32Array(Math.round(sec * RATE)));
  for (const sc of reel.scenes) {
    const start = n / RATE;
    splitSentences(sc.say).forEach((line, i) => {
      if (i) pause(GAP_SENTENCE);
      const a = speak(line, voice, speed), at = n / RATE;
      for (const w of alignWords(line, a, RATE))
        words.push({ text: w.text, start: at + w.start, end: at + w.end, scene: sc.id, sentence });
      sentence++;
      push(a);
    });
    pause(sc === reel.scenes.at(-1) ? TAIL : GAP_SCENE + (sc.hold || 0));
    scenes.push({ id: sc.id, start, end: n / RATE });
  }
  const all = new Float32Array(n);
  let o = 0;
  for (const p of parts) { all.set(p, o); o += p.length; }
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'voice.wav'), wav(all, RATE));
  const timing = { duration: n / RATE, scenes, words, captions: captionChunks(words) };
  writeJson(path.join(out, 'timing.json'), timing);
  return timing;
}
