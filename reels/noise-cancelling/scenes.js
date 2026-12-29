const TAU = Math.PI * 2, CY = 1000, HY = 1120;

function headphones(s, x, y, k, spread = 0) {
  const { ctx, c, kit } = s;
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(0, -20, 250, Math.PI * 1.02, Math.PI * 1.98); ctx.lineWidth = 46; ctx.strokeStyle = '#2a3354'; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, -20, 262, Math.PI * 1.08, Math.PI * 1.92); ctx.lineWidth = 8; ctx.strokeStyle = '#5a6796'; ctx.stroke();
  for (const m of [-1, 1]) {
    ctx.save(); ctx.scale(m, 1); ctx.translate(250 + spread, 60);
    const g = ctx.createLinearGradient(-50, 0, 80, 0); g.addColorStop(0, '#1b2340'); g.addColorStop(1, '#46527f');
    kit.box(ctx, -76, -112, 60, 224, 30, '#11172b');
    kit.box(ctx, -34, -130, 108, 260, 52, g);
    kit.box(ctx, 52, -46, 10, 92, 5, c.accent);
    ctx.restore();
  }
  ctx.restore();
}

// Cutaway of one ear cup: outside on the left, ear on the right.
function cup(s, { mic = 0, chip = 0, speaker = 0 } = {}) {
  const { ctx, c, kit } = s;
  kit.box(ctx, 470, 690, 350, 620, 150, '#161e38', '#46527f', 8);
  kit.box(ctx, 790, 730, 90, 540, 45, '#2a3354');
  const part = (x, y, w, h, r, on, col) => {
    if (on) kit.glow(ctx, x + w / 2, y + h / 2, 170, col, 0.5 * on);
    kit.box(ctx, x, y, w, h, r, on > 0.5 ? col : '#303b61', on > 0.5 ? '#fff' : '#5a6796', 4);
  };
  part(452, 955, 50, 90, 22, mic, c.accent2);
  ctx.strokeStyle = '#5a6796'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(502, CY); ctx.lineTo(580, CY); ctx.moveTo(670, CY); ctx.lineTo(720, CY); ctx.stroke();
  for (let i = 0; i < 4; i++) { kit.box(ctx, 588 + i * 20, 938, 8, 124, 3, '#5a6796'); }
  part(575, 955, 95, 90, 14, chip, c.accent);
  ctx.beginPath(); ctx.moveTo(715, 955); ctx.lineTo(715, 1045); ctx.lineTo(775, 1120); ctx.lineTo(775, 880); ctx.closePath();
  if (speaker) kit.glow(ctx, 760, CY, 220, c.accent, 0.5 * speaker);
  ctx.fillStyle = speaker > 0.5 ? c.accent : '#303b61'; ctx.fill();
  ctx.strokeStyle = speaker > 0.5 ? '#fff' : '#5a6796'; ctx.lineWidth = 4; ctx.stroke();
}

const tag = (s, text, x, y, color, p) => {
  if (p <= 0) return;
  s.ctx.save(); s.ctx.globalAlpha *= s.kit.clamp(p); s.ctx.translate(x, y + (1 - s.kit.out(p)) * 20);
  s.kit.label(s.ctx, text, 0, 0, { size: 50, color }); s.ctx.restore();
};
const wave = (t, x, amp, len = 230) => Math.sin((x / len - t * 1.3) * TAU) * amp;

export default {
  hook(s) {
    const { ctx, c, t, d, kit } = s, quiet = kit.ease(kit.ramp(t, s.at('silence') - 0.15, 0.5));
    kit.glow(ctx, 540, CY, 700, c.accent2, 0.22 * (1 - quiet) + 0.05);
    for (const m of [-1, 1]) for (let i = 0; i < 7; i++) {
      const p = (i / 7 + t * 0.55) % 1, r = kit.lerp(780, 215, p);
      ctx.beginPath(); ctx.arc(540, HY + 60, r, m > 0 ? -0.5 : Math.PI - 0.5, m > 0 ? 0.5 : Math.PI + 0.5);
      ctx.strokeStyle = kit.alpha(c.accent2, Math.sin(p * Math.PI) * (1 - quiet)); ctx.lineWidth = 12; ctx.lineCap = 'round'; ctx.stroke();
      const q = (i / 7 + t * 0.55) % 1, r2 = kit.lerp(215, 780, q), on = kit.ramp(t, s.at('extra'), 0.3);
      ctx.beginPath(); ctx.arc(540, HY + 60, r2, m > 0 ? -0.36 : Math.PI - 0.36, m > 0 ? 0.36 : Math.PI + 0.36);
      ctx.strokeStyle = kit.alpha(c.accent, Math.sin(q * Math.PI) * on * (1 - quiet)); ctx.stroke();
    }
    headphones(s, 540, HY, 1.12 + 0.05 * Math.sin(t * 30) * 0.12 * (1 - quiet) + 0.05 * (t / d));
    s.kit.label(ctx, 'Silence is made', 540, 560, { size: 116, weight: 900, color: c.text });
    s.kit.label(ctx, 'of sound', 540, 675, { size: 116, weight: 900, color: c.accent });
  },
  air(s) {
    const { ctx, c, t, kit } = s, push = kit.ramp(t, 0.1, 0.7);
    kit.box(ctx, 90, 690, 900, 620, 48, '#10172c', '#2a3354', 4);
    ctx.save(); ctx.beginPath(); ctx.roundRect(94, 694, 892, 612, 46); ctx.clip();
    for (let i = 0; i < 1100; i++) {
      const x0 = 70 + (i % 44) * 22 + kit.rand(i) * 16, y = 705 + Math.floor(i / 44) * 24 + kit.rand(i + 5000) * 16;
      const ph = (x0 / 420 - t * 0.9) * TAU, x = x0 + Math.sin(ph) * 46 * push, dense = (1 - Math.cos(ph)) / 2 * push;
      ctx.beginPath(); ctx.arc(x, y, 5 + dense * 2.5, 0, TAU);
      ctx.fillStyle = dense > 0.55 ? c.accent2 : kit.alpha(c.accent2, 0.3 + dense * 0.5); ctx.fill();
    }
    ctx.restore();
    const row = (w, x, dir, col) => {
      const p = kit.ramp(t, s.at(w), 0.3); if (!p) return;
      tag(s, w.toUpperCase(), x, 1395, col, p);
      ctx.save(); ctx.globalAlpha = p; ctx.translate(x, 625); ctx.scale(dir, 1); ctx.strokeStyle = col; ctx.lineWidth = 12; ctx.lineCap = ctx.lineJoin = 'round';
      const n = kit.out(p) * 80; ctx.beginPath(); ctx.moveTo(-n, 0); ctx.lineTo(n, 0); ctx.moveTo(n - 30, -28); ctx.lineTo(n, 0); ctx.lineTo(n - 30, 28); ctx.stroke(); ctx.restore();
    };
    row('pushing', 320, 1, c.accent2); row('pulling', 760, -1, c.accent);
  },
  mic(s) {
    const { ctx, c, t, d, kit } = s, z = kit.ease(kit.ramp(t, 0.1, d));
    ctx.translate(540, CY); ctx.scale(1 + z * 0.12, 1 + z * 0.12); ctx.translate(-540 + 30 * z, -CY);
    const on = kit.ramp(t, s.at('mic'), 0.25);
    cup(s, { mic: on * (0.75 + 0.25 * Math.sin(t * 14)) });
    const head = kit.lerp(-20, 445, kit.ease(kit.ramp(t, 0, 0.8)));
    kit.curve(ctx, x => CY + wave(t, x, 120), -20, head, { color: c.accent2, width: 13 });
    tag(s, 'mic', 565, 860, c.accent2, on);
    tag(s, 'noise', 210, 790, c.accent2, kit.ramp(t, s.at('noise'), 0.3));
  },
  flip(s) {
    const { ctx, c, t, kit } = s, f = kit.ease(kit.ramp(t, s.at('flips'), 0.75)), sp = kit.ramp(t, s.at('speaker'), 0.3);
    const up = kit.ramp(t, s.at('speaker') - 0.4, 0.4);
    if (up < 0.5) {
      ctx.save(); ctx.globalAlpha = 1 - up * 2;
      kit.box(ctx, 90, 690, 900, 620, 48, '#10172c', '#2a3354', 4);
      ctx.setLineDash([14, 16]); ctx.strokeStyle = '#46527f'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(120, CY); ctx.lineTo(960, CY); ctx.stroke(); ctx.setLineDash([]);
      kit.curve(ctx, x => CY + wave(0.3, x, 190, 420), 130, 950, { color: kit.alpha(c.accent2, 0.35), width: 10, blur: 0 });
      kit.curve(ctx, x => CY + wave(0.3, x, 190, 420) * (1 - 2 * f), 130, 950, { color: f > 0.5 ? c.accent : c.accent2, width: 16 });
      tag(s, 'the noise', 300, 640, c.accent2, kit.ramp(t, 0.1, 0.3) - 0.4 * f);
      tag(s, 'its opposite', 780, 1360, c.accent, kit.ramp(t, s.at('upside'), 0.3));
      ctx.restore();
    }
    if (up >= 0.5) {
      ctx.save(); ctx.globalAlpha = up * 2 - 1; ctx.translate(-150, 0);
      cup(s, { mic: 1, chip: 1, speaker: sp });
      kit.curve(ctx, x => CY + wave(t, x, 100), 100, 445, { color: c.accent2, width: 13 });
      const go = kit.lerp(890, 1260, kit.ease(kit.ramp(t, s.at('speaker'), 0.6)));
      kit.curve(ctx, x => CY - wave(t, x, 100), 890, go, { color: c.accent, width: 13 });
      tag(s, 'speaker', 745, 830, c.accent, sp);
      ctx.restore();
    }
  },
  cancel(s) {
    const { ctx, c, t, kit } = s, m = kit.ease(kit.ramp(t, s.at('add') - 0.1, 1.1)), a = 125;
    const y1 = kit.lerp(800, CY, m), y2 = kit.lerp(1200, CY, m), fade = 1 - kit.ramp(m, 0.75, 0.25);
    kit.box(ctx, 90, 620, 900, 760, 48, '#10172c', '#2a3354', 4);
    ctx.save(); ctx.beginPath(); ctx.roundRect(94, 624, 892, 752, 46); ctx.clip();
    if (m < 0.35) for (let k = -1; k < 5; k++) {
      const x = ((k + 0.25 + t * 1.3 * 0.35) * 300) % 1500, h = Math.abs(wave(t * 0.35, x, 1, 300));
      ctx.strokeStyle = kit.alpha(c.text, 0.35 * h * (1 - m / 0.35)); ctx.lineWidth = 5; ctx.setLineDash([8, 14]);
      ctx.beginPath(); ctx.moveTo(x, y1 + wave(t * 0.35, x, a, 300)); ctx.lineTo(x, y2 - wave(t * 0.35, x, a, 300)); ctx.stroke(); ctx.setLineDash([]);
    }
    if (fade > 0) {
      kit.curve(ctx, x => y1 + wave(t * 0.35, x, a, 300) * (0.3 + 0.7 * fade), 94, 986, { color: kit.alpha(c.accent2, fade), width: 15 });
      kit.curve(ctx, x => y2 - wave(t * 0.35, x, a, 300) * (0.3 + 0.7 * fade), 94, 986, { color: kit.alpha(c.accent, fade), width: 15 });
    }
    if (fade < 1) kit.curve(ctx, x => CY + wave(t, x, 5, 130), 94, 986, { color: kit.alpha(c.text, 1 - fade), width: 13, blur: 40 });
    ctx.restore();
    tag(s, 'noise', 540, 565, c.accent2, 1 - m * 3); tag(s, 'opposite', 540, 1435, c.accent, 1 - m * 3);
    const p = kit.ramp(t, s.at('nothing'), 0.45);
    if (p) { ctx.save(); ctx.translate(540, 850); ctx.scale(kit.pop(p), kit.pop(p)); kit.label(ctx, '≈ 0', 0, 0, { size: 150, weight: 900, color: c.text }); ctx.restore(); }
  },
  limits(s) {
    const { ctx, c, t, kit } = s, two = kit.ease(kit.ramp(t, s.at('but') - 0.1, 0.45));
    const row = (y, name, col, verdict, p, vp, f) => {
      if (p <= 0) return;
      ctx.save(); ctx.globalAlpha = p; ctx.translate(0, (1 - p) * 40);
      kit.box(ctx, 90, y, 900, 380, 44, '#10172c', '#2a3354', 4);
      kit.label(ctx, name, 140, y + 62, { size: 50, align: 'left', color: c.text });
      kit.curve(ctx, x => y + 225 + f(x), 140, 940, { color: col, width: 11, step: 2 });
      if (vp > 0) kit.label(ctx, verdict, 940, y + 62, { size: 50, align: 'right', color: kit.alpha(col, vp) });
      ctx.restore();
    };
    const calm = kit.ease(kit.ramp(t, s.at('plane') - 0.1, 0.9)), sh = s.at('shout');
    row(kit.lerp(790, 580, two), 'Steady hum', c.accent2, 'gone', kit.out(kit.ramp(t, 0, 0.35)), kit.ramp(calm, 0.8, 0.2), x => wave(t * 0.6, x, kit.lerp(95, 5, calm), 200));
    const burst = kit.ramp(t, sh, 0.25);
    row(1000, 'Sudden shout', c.bad, 'gets through', two, kit.ramp(t, s.at('slips'), 0.25), x => {
      const env = Math.exp(-(((x - 540) / 150) ** 2)) * burst;
      return Math.sin(x * 0.19 + t * 26) * 125 * env * (0.7 + 0.3 * Math.sin(x * 0.053));
    });
  },
  end(s) {
    const { ctx, c, t, d, kit } = s, two = kit.ease(kit.ramp(t, s.at('two') - 0.1, 0.5)), out = kit.ease(kit.ramp(t, s.at('cancelling'), 0.8));
    kit.glow(ctx, 540, CY, 620, c.accent, 0.12);
    const amp = 85 * two * (1 - out) + 3;
    for (const m of [-1, 1]) {
      const f = k => x => HY + 60 + k * wave(t * 0.6, x, amp, 170), x0 = m < 0 ? 40 : 850, x1 = m < 0 ? 230 : 1040;
      kit.curve(ctx, f(1), x0, x1, { color: kit.alpha(c.accent2, 0.3 + 0.7 * two), width: 12 });
      kit.curve(ctx, f(-1), x0, x1, { color: kit.alpha(c.accent, 0.3 + 0.7 * two), width: 12 });
    }
    headphones(s, 540, HY, 1.12 + 0.05 * (1 - t / d));
    kit.label(ctx, 'Silence is made', 540, 560, { size: 116, weight: 900, color: kit.alpha(c.text, kit.ramp(t, s.at('cancelling'), 0.4)) });
    kit.label(ctx, 'of sound', 540, 675, { size: 116, weight: 900, color: kit.alpha(c.accent, kit.ramp(t, s.at('cancelling'), 0.4)) });
  },
};
