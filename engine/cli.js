import fs from 'node:fs';
import path from 'node:path';
import { loadReel, readJson } from './common.js';

const [cmd, ...rest] = process.argv.slice(2);
const flags = rest.filter(a => a.startsWith('--')), [slug, ...times] = rest.filter(a => !a.startsWith('--'));
const HELP = `node engine/cli.js <command> <reel>
  voice <reel>              record the narration and word timings
  preview <reel> [secs...]  contact sheet of every scene, or exact seconds
  render <reel>             make out/<reel>/reel.mp4 and check it
  post <reel> [--trial]     show what would be posted; add --yes to post it
  stats                     read your reels' numbers into data/stats.json`;

try {
  for (const f of flags) if (!(cmd === 'post' && ['--yes', '--trial'].includes(f))) throw new Error(`Unknown option ${f}`);
  if (cmd === 'voice' || cmd === 'preview' || cmd === 'render') {
    const job = loadReel(slug), { makeVoice } = await import('./voice.js');
    const timing = makeVoice(job);
    console.log(`Voice: ${timing.duration.toFixed(1)}s`);
    for (const s of timing.scenes) console.log(`  ${s.start.toFixed(2).padStart(6)} to ${s.end.toFixed(2).padStart(6)}  ${s.id}`);
    if (cmd !== 'voice') {
      const r = await import('./render.js');
      if (cmd === 'preview') {
        const at = times.map(Number);
        if (at.some(x => !(x >= 0))) throw new Error('Times must be seconds, like 3.5');
        console.log('Preview:', await r.preview(job, timing, at.length ? at : undefined));
      } else {
        let last = 0;
        const file = await r.render(job, timing, (n, all) => { const p = Math.floor(n / all * 4); if (p > last) { last = p; console.log(`  ${p * 25}%`); } });
        const c = r.check(file, timing.duration);
        console.log(`Done: ${file} (${c.seconds.toFixed(1)}s, ${c.megabytes.toFixed(1)} MB, checks passed)`);
      }
    }
  } else if (cmd === 'post') {
    const job = loadReel(slug), file = path.join(job.out, 'reel.mp4');
    if (!fs.existsSync(file)) throw new Error('Render it first');
    const newest = Math.max(...fs.readdirSync(job.dir).map(f => fs.statSync(path.join(job.dir, f)).mtimeMs));
    if (newest > fs.statSync(file).mtimeMs) throw new Error('The reel changed after it was rendered. Render again first.');
    (await import('./render.js')).check(file, readJson(path.join(job.out, 'timing.json')).duration);
    const caption = job.reel.caption?.trim(), trial = flags.includes('--trial');
    if (!caption) throw new Error('reel.json needs a "caption"');
    if (caption.length > 2200) throw new Error('Caption is over 2,200 characters');
    console.log(`${trial ? 'Trial reel (non-followers only)' : 'Public reel'}, labelled as AI-made\nVideo: ${file}\nCaption:\n${caption}\n`);
    if (!flags.includes('--yes')) console.log('Nothing posted. Add --yes to post.');
    else {
      const ig = await import('./instagram.js');
      const p = await ig.post(ig.config(), { slug, file, caption, trial }, { log: console.log });
      console.log('Posted:', p.permalink || p.mediaId);
    }
  } else if (cmd === 'stats') {
    const ig = await import('./instagram.js'), s = await ig.stats(ig.config());
    console.table(s.reels.map(r => ({ title: r.title.slice(0, 40), views: r.views, 'skip %': r.reels_skip_rate, 'avg watch s': r.ig_reels_avg_watch_time && (r.ig_reels_avg_watch_time / 1000).toFixed(1), saved: r.saved, shares: r.shares, comments: r.comments })));
    if (s.unavailable.length) console.log('Not available for this account:', s.unavailable.join(', '));
  } else { console.log(HELP); if (cmd && cmd !== 'help') process.exitCode = 1; }
} catch (e) { console.error('Error:', e.message); process.exitCode = 1; }
