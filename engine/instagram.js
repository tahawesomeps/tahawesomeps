// Official Instagram API only: upload a reel, publish it, read its numbers.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, readJson, writeJson } from './common.js';

const POSTS = path.join(ROOT, 'data/posts.json'), STATS = path.join(ROOT, 'data/stats.json');
export const loadPosts = () => fs.existsSync(POSTS) ? readJson(POSTS) : {};
const sleep = ms => new Promise(r => setTimeout(r, ms));

export function config() {
  const f = path.join(ROOT, '.env');
  if (fs.existsSync(f)) process.loadEnvFile(f);
  const { IG_USER_ID: id, IG_ACCESS_TOKEN: token } = process.env;
  if (!id || !token) throw new Error('Instagram is not connected. Copy .env.example to .env and fill in IG_USER_ID and IG_ACCESS_TOKEN.');
  const host = process.env.IG_GRAPH_HOST || 'graph.instagram.com', ver = process.env.IG_API_VERSION || 'v25.0';
  return { id, token, api: `https://${host}/${ver}`, upload: `https://rupload.facebook.com/ig-api-upload/${ver}` };
}

async function call(cfg, method, url, params, extra = {}) {
  const u = new URL(url), opt = { method, headers: { Authorization: `Bearer ${cfg.token}` }, signal: AbortSignal.timeout(300000), ...extra };
  if (method === 'GET') for (const [k, v] of Object.entries(params || {})) u.searchParams.set(k, v);
  else if (params) opt.body = new URLSearchParams(params);
  const r = await fetch(u, opt), text = await r.text();
  let j; try { j = JSON.parse(text); } catch { j = {}; }
  if (!r.ok || j.error) {
    const e = new Error(`Instagram said no (${r.status}): ${j.error?.error_user_msg || j.error?.message || text.slice(0, 200)}`);
    e.status = r.status; e.code = j.error?.code; throw e;
  }
  return j;
}

export async function post(cfg, { slug, file, caption, trial }, { log = () => {}, pollMs = 5000, save = p => writeJson(POSTS, p), posts = loadPosts() } = {}) {
  if (posts[slug]) throw new Error(posts[slug].mediaId ? `${slug} was already posted: ${posts[slug].permalink || posts[slug].mediaId}`
    : `An earlier post of ${slug} stopped partway and may be live. Check Instagram, then remove "${slug}" from data/posts.json to retry.`);
  const params = { media_type: 'REELS', upload_type: 'resumable', caption, is_ai_generated: 'true' };
  if (trial) params.trial_params = JSON.stringify({ graduation_strategy: 'MANUAL' });
  const { id } = await call(cfg, 'POST', `${cfg.api}/${cfg.id}/media`, params);
  log('Uploading...');
  const body = fs.readFileSync(file);
  await call(cfg, 'POST', `${cfg.upload}/${id}`, null, { body, headers: { Authorization: `OAuth ${cfg.token}`, offset: '0', file_size: String(body.length) } });
  log('Instagram is processing the video...');
  for (let i = 0; ; i++) {
    const s = await call(cfg, 'GET', `${cfg.api}/${id}`, { fields: 'status_code,status' });
    if (s.status_code === 'FINISHED') break;
    if (s.status_code === 'ERROR' || s.status_code === 'EXPIRED') throw new Error(`Instagram rejected the video: ${s.status || s.status_code}`);
    if (i >= 60) throw new Error('Instagram did not finish processing. Nothing was posted.');
    await sleep(pollMs);
  }
  // Saved first, so a dropped connection here can never cause a double post.
  posts[slug] = { container: id, trial: !!trial, startedAt: new Date().toISOString() }; save(posts);
  let done;
  try { done = await call(cfg, 'POST', `${cfg.api}/${cfg.id}/media_publish`, { creation_id: id }); }
  catch (e) { if (e.status >= 400 && e.status < 500) { delete posts[slug]; save(posts); } throw e; }
  Object.assign(posts[slug], { mediaId: done.id, postedAt: new Date().toISOString() }); save(posts);
  try { posts[slug].permalink = (await call(cfg, 'GET', `${cfg.api}/${done.id}`, { fields: 'permalink' })).permalink; save(posts); } catch { /* it is live; the link is a nicety */ }
  return posts[slug];
}

const METRICS = ['views', 'reach', 'saved', 'shares', 'ig_reels_avg_watch_time', 'reels_skip_rate'];

export async function stats(cfg, { limit = 25, posts = loadPosts(), save = s => writeJson(STATS, s) } = {}) {
  const { data = [] } = await call(cfg, 'GET', `${cfg.api}/${cfg.id}/media`, { fields: 'id,caption,media_product_type,timestamp,permalink,like_count,comments_count', limit });
  const bySlug = Object.fromEntries(Object.entries(posts).map(([s, p]) => [p.mediaId, s]));
  const rows = [], unavailable = new Set();
  for (const m of data.filter(m => m.media_product_type === 'REELS')) {
    const row = { id: m.id, reel: bySlug[m.id] || null, title: (m.caption || '').split('\n')[0].slice(0, 70), posted: m.timestamp, permalink: m.permalink, likes: m.like_count, comments: m.comments_count };
    const read = async metric => { for (const x of (await call(cfg, 'GET', `${cfg.api}/${m.id}/insights`, { metric })).data) row[x.name] = x.values?.[0]?.value ?? x.total_value?.value; };
    try { await read(METRICS.join(',')); }
    catch (e) {
      if (e.status !== 400) throw e;
      // One unsupported metric fails the whole request, so ask one by one.
      for (const x of METRICS) try { await read(x); } catch (e2) { if (e2.status !== 400) throw e2; unavailable.add(x); }
    }
    rows.push(row);
  }
  rows.sort((a, b) => (b.views ?? 0) - (a.views ?? 0));
  const res = { readAt: new Date().toISOString(), unavailable: [...unavailable], reels: rows };
  save(res);
  return res;
}
