import test from 'node:test';
import assert from 'node:assert/strict';
import { alignWords, captionChunks, silences, splitSentences } from '../engine/timing.js';
import { loadReel } from '../engine/common.js';
import { post, stats } from '../engine/instagram.js';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const RATE = 24000;
const audio = (...parts) => Float32Array.from(parts.flatMap(([sec, on]) => Array.from({ length: sec * RATE }, (_, i) => on ? 0.5 * Math.sin(i / 5) : 0)));

test('finds pauses', () => {
  const q = silences(audio([0.5, 1], [0.2, 0], [0.5, 1]), RATE);
  assert.equal(q.length, 1);
  assert.ok(Math.abs(q[0][0] - 0.5) < 0.02 && Math.abs(q[0][1] - 0.7) < 0.02);
});

test('pins a comma to the real pause', () => {
  const w = alignWords('hello there, big friend', audio([0.1, 0], [0.6, 1], [0.3, 0], [1.0, 1], [0.2, 0]), RATE);
  assert.ok(Math.abs(w[0].start - 0.1) < 0.02);
  assert.ok(Math.abs(w[1].end - 0.7) < 0.02);
  assert.ok(Math.abs(w[2].start - 1.0) < 0.02);
  assert.ok(Math.abs(w[3].end - 2.0) < 0.02);
});

test('ignores a short gap inside a word when a real pause follows', () => {
  const w = alignWords('just air, pushing', audio([0.45, 1], [0.08, 0], [0.35, 1], [0.16, 0], [0.5, 1]), RATE);
  assert.ok(Math.abs(w[2].start - 1.04) < 0.02, String(w[2].start));
});

test('word times always move forward, even in silence', () => {
  for (const a of [audio([1, 1]), audio([1, 0]), audio([0.2, 1], [0.1, 0], [0.2, 1], [0.1, 0], [0.4, 1])]) {
    const w = alignWords('a, b, c, d: e', a, RATE);
    assert.equal(w.length, 5);
    w.forEach((x, i) => assert.ok(x.end > x.start && (!i || x.start >= w[i - 1].start), JSON.stringify(w)));
  }
});

test('captions stay in one sentence and never overlap', () => {
  assert.deepEqual(splitSentences('One two. Three? Four!'), ['One two.', 'Three?', 'Four!']);
  const words = ['One', 'two.', 'Three', 'four'].map((text, i) => ({ text, start: i, end: i + 1, sentence: i < 2 ? 0 : 1 }));
  const c = captionChunks(words);
  assert.deepEqual(c.map(x => x.words.map(w => w.text).join(' ')), ['One two.', 'Three four']);
  assert.ok(c[0].end <= c[1].start);
});

test('reel names cannot escape the folder', () => {
  for (const n of ['../x', '/etc', '', undefined, 'A b']) assert.throws(() => loadReel(n), /reel name/);
});

const cfg = { id: '1', token: 'T', api: 'https://g/v', upload: 'https://r/v' };
function fake(t, reply) {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (u, o) => {
    calls.push({ url: String(u), ...o });
    const [status, body] = reply(new URL(u), o, calls.length);
    return new Response(JSON.stringify(body), { status });
  });
  return calls;
}
const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 't-')), 'v.mp4');
fs.writeFileSync(file, 'video');
const happy = (u, o) => u.pathname.endsWith('/media') ? [200, { id: 'C' }] : u.host === 'r' ? [200, { success: true }]
  : u.pathname.endsWith('/media_publish') ? [200, { id: 'M' }] : u.pathname.endsWith('/C') ? [200, { status_code: 'FINISHED' }] : [200, { permalink: 'P' }];
const opts = posts => ({ posts, save() {}, pollMs: 1 });

test('posts in the right order, AI-labelled, token never in a URL', async t => {
  const calls = fake(t, happy), posts = {};
  const p = await post(cfg, { slug: 'a', file, caption: 'hi', trial: true }, opts(posts));
  assert.equal(p.permalink, 'P'); assert.equal(posts.a.mediaId, 'M');
  assert.equal(calls[0].body.get('is_ai_generated'), 'true');
  assert.deepEqual(JSON.parse(calls[0].body.get('trial_params')), { graduation_strategy: 'MANUAL' });
  assert.equal(calls[1].headers.file_size, '5'); assert.equal(calls[1].headers.Authorization, 'OAuth T');
  assert.ok(calls.every(c => !c.url.includes('T')));
  await assert.rejects(post(cfg, { slug: 'a', file, caption: 'hi' }, opts(posts)), /already posted/);
});

test('a dropped connection while publishing blocks a double post', async t => {
  fake(t, (u, o) => { if (u.pathname.endsWith('/media_publish')) throw new Error('socket'); return happy(u, o); });
  const posts = {};
  await assert.rejects(post(cfg, { slug: 'a', file, caption: '' }, opts(posts)), /socket/);
  await assert.rejects(post(cfg, { slug: 'a', file, caption: '' }, opts(posts)), /may be live/);
});

test('a clear refusal can be retried, a rejected video is never published', async t => {
  let calls = fake(t, (u, o) => u.pathname.endsWith('/media_publish') ? [400, { error: { message: 'no' } }] : happy(u, o));
  const posts = {};
  await assert.rejects(post(cfg, { slug: 'a', file, caption: '' }, opts(posts)), /no/);
  assert.deepEqual(posts, {});
  t.mock.restoreAll();
  calls = fake(t, (u, o) => u.pathname.endsWith('/C') ? [200, { status_code: 'ERROR', status: 'bad' }] : happy(u, o));
  await assert.rejects(post(cfg, { slug: 'a', file, caption: '' }, opts(posts)), /rejected/);
  assert.ok(!calls.some(c => c.url.endsWith('media_publish')));
});

test('stats skip unsupported numbers and sort by views', async t => {
  fake(t, u => {
    if (u.pathname.endsWith('/media')) return [200, { data: [{ id: 'x', media_product_type: 'REELS', caption: 'X' }, { id: 'f', media_product_type: 'FEED' }, { id: 'y', media_product_type: 'REELS' }] }];
    const m = u.searchParams.get('metric');
    if (m.includes('reels_skip_rate')) return [400, { error: { message: 'bad metric' } }];
    return [200, { data: [{ name: m, values: [{ value: u.pathname.includes('/y/') ? 9 : 5 }] }] }];
  });
  const s = await stats(cfg, { posts: { mine: { mediaId: 'x' } }, save() {} });
  assert.deepEqual(s.reels.map(r => r.id), ['y', 'x']);
  assert.equal(s.reels[1].reel, 'mine'); assert.deepEqual(s.unavailable, ['reels_skip_rate']);
});
