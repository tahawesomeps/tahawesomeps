import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const W = 1080, H = 1920, FPS = 30;
export const MODEL_DIR = path.join(ROOT, '.cache/kokoro-int8-en-v0_19');
export const VOICES = ['af', 'af_bella', 'af_nicole', 'af_sarah', 'af_sky', 'am_adam', 'am_michael',
  'bf_emma', 'bf_isabella', 'bm_george', 'bm_lewis'];

export const readJson = f => JSON.parse(fs.readFileSync(f, 'utf8'));
export function writeJson(f, v) {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f + '.tmp', JSON.stringify(v, null, 2) + '\n');
  fs.renameSync(f + '.tmp', f);
}

export function loadReel(slug) {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(slug || '')) throw new Error('Give a reel name using a-z, 0-9 and dashes.');
  const dir = path.join(ROOT, 'reels', slug), out = path.join(ROOT, 'out', slug);
  if (!fs.existsSync(path.join(dir, 'reel.json'))) throw new Error(`No reels/${slug}/reel.json`);
  const reel = readJson(path.join(dir, 'reel.json'));
  if (!Array.isArray(reel.scenes) || !reel.scenes.length) throw new Error('reel.json needs a non-empty "scenes" list');
  const seen = new Set();
  for (const s of reel.scenes) {
    if (!s.id || !s.say?.trim()) throw new Error('Every scene needs "id" and "say"');
    if (seen.has(s.id)) throw new Error(`Scene id "${s.id}" is used twice`);
    seen.add(s.id);
  }
  const brand = readJson(path.join(ROOT, 'brand.json'));
  return { slug, dir, out, reel, brand };
}

export function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 1 << 26, ...opts });
  if (r.error) throw new Error(`${cmd}: ${r.error.code === 'ENOENT' ? 'not installed' : r.error.message}`);
  if (r.status !== 0) throw new Error(`${cmd} failed: ${(r.stderr || '').slice(-800)}`);
  return r;
}
