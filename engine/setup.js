// Downloads the free offline voice (Kokoro, Apache-2.0, ~100 MB) and checks the tools it needs.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { ROOT, MODEL_DIR, run } from './common.js';

const URL_ = 'https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/kokoro-int8-en-v0_19.tar.bz2';
const SHA = 'c9f0dd393615805b0bab050c340834d5e684e732aec91c0e860cd30e982c08bd';

run('ffmpeg', ['-version']); run('ffprobe', ['-version']);
if (!fs.existsSync(path.join(MODEL_DIR, 'model.int8.onnx'))) {
  const cache = path.join(ROOT, '.cache'), tar = path.join(cache, 'voice.tar.bz2');
  fs.mkdirSync(cache, { recursive: true });
  console.log('Downloading voice (~100 MB)...');
  run('curl', ['-fsSL', '--retry', '3', '-o', tar, URL_]);
  const got = createHash('sha256').update(fs.readFileSync(tar)).digest('hex');
  if (got !== SHA) { fs.rmSync(tar); throw new Error(`Voice download does not match its checksum (${got})`); }
  run('tar', ['xjf', tar, '-C', cache]);
  fs.rmSync(tar);
}
const { chromium } = await import('playwright');
try { await (await chromium.launch()).close(); }
catch { throw new Error('No browser found. Run: npx playwright install chromium'); }
console.log('Ready.');
