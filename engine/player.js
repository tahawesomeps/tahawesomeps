// Runs in the browser. window.draw(t) paints the exact frame for time t.
import * as kit from '/engine/kit.js';
const { timing, brand, reel, slug } = await (await fetch('/job.json')).json();
const W = 1080, H = 1920, canvas = document.querySelector('canvas'), ctx = canvas.getContext('2d');
await new FontFace('Brand', 'url(/font)', { weight: '100 900' }).load().then(f => document.fonts.add(f));
const banned = n => () => { throw new Error(`${n} is not allowed in scenes: use s.t, or kit.rand(i)`); };
const { default: scenes } = await import(`/reels/${slug}/scenes.js`);
for (const s of timing.scenes) if (typeof scenes[s.id] !== 'function') throw new Error(`scenes.js has no drawing for "${s.id}"`);
Math.random = banned('Math.random()'); Date.now = banned('Date.now()'); performance.now = banned('performance.now()');

const norm = w => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const CAP_Y = 400;

function captions(t) {
  const c = timing.captions.find(c => t >= c.start && t < c.end);
  if (!c) return;
  ctx.save();
  let size = 82;
  ctx.font = `800 ${size}px Brand`;
  const text = c.words.map(w => w.text).join(' ');
  size = Math.min(size, size * 900 / ctx.measureText(text).width);
  ctx.font = `800 ${size}px Brand`;
  const total = ctx.measureText(text).width, sp = ctx.measureText(' ').width, p = kit.out((t - c.start) / 0.16);
  ctx.translate(W / 2, CAP_Y + (1 - p) * 14); ctx.scale(0.94 + 0.06 * p, 0.94 + 0.06 * p);
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.shadowColor = kit.alpha(brand.colors.bg, 0.9); ctx.shadowBlur = 22;
  let x = -total / 2;
  for (const w of c.words) {
    ctx.fillStyle = t >= w.start && t < w.end ? brand.colors.accent : t < w.start ? brand.colors.dim : brand.colors.text;
    ctx.fillText(w.text, x, 0);
    x += ctx.measureText(w.text).width + sp;
  }
  ctx.restore();
}

window.draw = t => {
  const sc = timing.scenes.find(s => t < s.end) || timing.scenes.at(-1);
  const at = word => {
    const hit = timing.words.find(w => w.scene === sc.id && norm(w.text) === norm(word));
    if (!hit) throw new Error(`Scene "${sc.id}" waits for the word "${word}", but it is not in the narration`);
    return hit.start - sc.start;
  };
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = brand.colors.bg; ctx.fillRect(0, 0, W, H);
  ctx.save();
  scenes[sc.id]({ ctx, kit, t: t - sc.start, d: sc.end - sc.start, time: t, W, H, at, c: brand.colors, reel });
  ctx.restore();
  captions(t);
  if (brand.handle) kit.label(ctx, brand.handle, W / 2, 1500, { size: 34, weight: 600, color: brand.colors.dim });
};
window.frame = (t, q) => { window.draw(t); return canvas.toDataURL('image/jpeg', q).slice(23); };
window.ready = true;
