// Drawing helpers for scenes. Everything must depend only on time, never on earlier frames.
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, p) => a + (b - a) * p;
export const ease = p => { p = clamp(p); return p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2; };
export const out = p => 1 - (1 - clamp(p)) ** 4;
export const pop = p => { p = clamp(p); return p === 0 ? 0 : p === 1 ? 1 : 2 ** (-9 * p) * Math.sin((p * 9 - 0.75) * (2 * Math.PI / 3)) + 1; };
// 0 to 1 between two times
export const ramp = (t, from, dur = 0.5) => clamp((t - from) / dur);
// repeatable "random" number for an index
export const rand = i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
export const alpha = (hex, a) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
};
export function glow(ctx, x, y, r, color, a = 0.35) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, alpha(color, a)); g.addColorStop(1, alpha(color, 0));
  ctx.fillStyle = g; ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
}
export function curve(ctx, f, x0, x1, { color, width = 10, blur = 24, step = 4 } = {}) {
  if (x1 <= x0) return;
  ctx.save();
  ctx.beginPath();
  for (let x = x0; x < x1; x += step) ctx.lineTo(x, f(x));
  ctx.lineTo(x1, f(x1));
  ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = width; ctx.strokeStyle = color;
  ctx.shadowColor = color; ctx.shadowBlur = blur; ctx.stroke();
  ctx.restore();
}
export function box(ctx, x, y, w, h, r, fill, stroke, lw = 4) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}
// Text that shrinks to fit maxWidth
export function label(ctx, text, x, y, { size = 48, weight = 700, color = '#fff', align = 'center', font = 'Brand', maxWidth = 920 } = {}) {
  ctx.font = `${weight} ${size}px ${font}`;
  const w = ctx.measureText(text).width;
  if (w > maxWidth) ctx.font = `${weight} ${size * maxWidth / w}px ${font}`;
  ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}
