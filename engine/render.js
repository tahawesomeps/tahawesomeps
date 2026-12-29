import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { chromium } from 'playwright';
import { ROOT, W, H, FPS, run } from './common.js';

const HOST = 'http://reel.local';
const TYPES = { '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };

async function openPages(job, timing, n) {
  const browser = await chromium.launch();
  try {
    const font = job.brand.fontFile ? path.join(ROOT, job.brand.fontFile)
      : path.join(ROOT, 'node_modules/@fontsource-variable/figtree/files/figtree-latin-wght-normal.woff2');
    const ctx = await browser.newContext({ viewport: { width: W, height: H } });
    // Scenes only see this project's engine and the reel's own folder. Nothing goes to the internet.
    await ctx.route('**/*', route => {
      const u = new URL(route.request().url());
      if (u.origin !== HOST) return route.abort();
      const p = decodeURIComponent(u.pathname);
      if (p === '/') return route.fulfill({ contentType: 'text/html', body: `<body style="margin:0"><canvas width=${W} height=${H}></canvas><script type="module" src="/engine/player.js"></script>` });
      if (p === '/job.json') return route.fulfill({ json: { timing, brand: job.brand, reel: job.reel, slug: job.slug } });
      if (p === '/font') return route.fulfill({ body: fs.readFileSync(font), contentType: 'font/woff2' });
      const file = path.resolve(ROOT, '.' + p);
      const ok = ['/engine/kit.js', '/engine/player.js'].includes(p) || file.startsWith(job.dir + path.sep);
      if (!ok || !fs.existsSync(file)) return route.fulfill({ status: 404, body: '' });
      return route.fulfill({ body: fs.readFileSync(file), contentType: TYPES[path.extname(file)] || 'application/octet-stream' });
    });
    const pages = await Promise.all(Array.from({ length: n }, async () => {
      const page = await ctx.newPage();
      let fail; const failed = new Promise((_, rej) => { fail = rej; });
      failed.catch(() => {});
      page.on('pageerror', e => fail(new Error(`Scene error: ${e.message}`)));
      await page.goto(HOST + '/');
      await Promise.race([page.waitForFunction('window.ready', null, { timeout: 15000 }), failed]);
      return page;
    }));
    return { browser, pages };
  } catch (e) { await browser.close(); throw e; }
}

const shot = async (page, t, q = 0.95) => Buffer.from(await page.evaluate(([t, q]) => window.frame(t, q), [t, q]), 'base64');

function tile(files, out) {
  const cols = 4;
  const args = files.flatMap(f => ['-i', f]);
  const s = files.map((_, i) => `[${i}]scale=360:-1[s${i}]`).join(';');
  const lay = files.map((_, i) => `${(i % cols) * 368}_${Math.floor(i / cols) * 648}`).join('|');
  run('ffmpeg', ['-v', 'error', '-y', ...args, '-filter_complex',
    `${s};${files.map((_, i) => `[s${i}]`).join('')}xstack=inputs=${files.length}:layout=${lay}:fill=gray`, '-frames:v', '1', out]);
}

// Contact sheet: early, middle and late frame of every scene (or exact times).
export async function preview(job, timing, times) {
  times ||= timing.scenes.flatMap(s => [0.15, 0.55, 0.92].map(p => s.start + (s.end - s.start) * p));
  const { browser, pages: [page] } = await openPages(job, timing, 1);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'reel-'));
  try {
    const files = [];
    for (const t of times) {
      const f = path.join(tmp, `${files.length}.jpg`);
      fs.writeFileSync(f, await shot(page, t)); files.push(f);
    }
    const out = path.join(job.out, 'preview.jpg');
    if (files.length === 1) fs.copyFileSync(files[0], out); else tile(files, out);
    return out;
  } finally { await browser.close(); fs.rmSync(tmp, { recursive: true }); }
}

export async function render(job, timing, onProgress = () => {}) {
  const total = Math.ceil(timing.duration * FPS), n = Math.max(1, Math.min(6, os.availableParallelism() - 1));
  const { browser, pages } = await openPages(job, timing, n);
  const file = path.join(job.out, 'reel.mp4'), part = path.join(job.out, 'part.mp4');
  const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-',
    '-i', path.join(job.out, 'voice.wav'), '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000',
    '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-maxrate', '16M', '-bufsize', '24M', '-g', '60',
    '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', part], { stdio: ['pipe', 'ignore', 'pipe'] });
  let err = ''; ff.stderr.on('data', d => { err += d; }); ff.stdin.on('error', () => {});
  const closed = new Promise((res, rej) => { ff.on('error', rej); ff.on('close', res); });
  closed.catch(() => {});
  try {
    for (let i = 0; i < total; i += n) {
      const imgs = await Promise.all(pages.slice(0, total - i).map((p, k) => shot(p, (i + k) / FPS)));
      for (const b of imgs) if (!ff.stdin.write(b)) await Promise.race([once(ff.stdin, 'drain'), closed]);
      if (ff.exitCode !== null) break;
      onProgress(Math.min(total, i + n), total);
    }
    ff.stdin.end();
    if (await closed !== 0) throw new Error(`ffmpeg failed: ${err.slice(-800)}`);
  } catch (e) { ff.kill(); throw e; } finally { await browser.close(); }
  fs.renameSync(part, file);
  return file;
}

// Refuses to call a file finished unless Instagram would accept it.
export function check(file, expected) {
  const info = JSON.parse(run('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file]).stdout);
  const v = info.streams.find(s => s.codec_type === 'video'), a = info.streams.find(s => s.codec_type === 'audio');
  const dur = Number(info.format.duration), problems = [];
  if (v?.width !== W || v?.height !== H) problems.push(`size is ${v?.width}x${v?.height}`);
  if (v?.codec_name !== 'h264' || v?.pix_fmt !== 'yuv420p') problems.push(`video is ${v?.codec_name}/${v?.pix_fmt}`);
  if (a?.codec_name !== 'aac') problems.push('no AAC audio');
  if (dur < 3 || dur > 900) problems.push(`length ${dur}s is outside 3s to 15min`);
  if (expected && Math.abs(dur - expected) > 0.25) problems.push(`length ${dur}s, expected ${expected.toFixed(2)}s`);
  if (Number(info.format.size) > 300e6) problems.push('file is over 300 MB');
  const vol = run('ffmpeg', ['-hide_banner', '-i', file, '-vn', '-af', 'volumedetect', '-f', 'null', '-']).stderr.match(/mean_volume: (-?[\d.]+)/);
  if (!vol || Number(vol[1]) < -40) problems.push('audio is nearly silent');
  if (problems.length) throw new Error('Finished video failed its checks: ' + problems.join('; '));
  return { seconds: dur, megabytes: Number(info.format.size) / 1e6 };
}
