// Works out when each word is spoken. The voice gives no timestamps, so words are
// spread by length, then pinned to the real pauses found in the audio.
export const splitSentences = s => s.trim().split(/(?<=[.!?])["')]*\s+/).filter(Boolean);

export function silences(samples, rate, { min = 0.07, level = 0.02 } = {}) {
  const hop = Math.round(rate * 0.01), out = [];
  let start = -1;
  const n = Math.floor(samples.length / hop);
  for (let i = 0; i <= n; i++) {
    let peak = 0;
    if (i < n) for (let j = i * hop; j < (i + 1) * hop; j++) peak = Math.max(peak, Math.abs(samples[j]));
    const quiet = i < n && peak < level;
    if (quiet && start < 0) start = i;
    if (!quiet && start >= 0) {
      if ((i - start) * 0.01 >= min) out.push([start * 0.01, i * 0.01]);
      start = -1;
    }
  }
  return out;
}

const weight = w => {
  const letters = w.replace(/[^\p{L}]/gu, '').length, digits = w.replace(/\D/g, '').length;
  return 1.5 + letters + digits * 4;
};

export function alignWords(sentence, samples, rate) {
  const words = sentence.trim().split(/\s+/);
  const total = samples.length / rate;
  let quiet = silences(samples, rate);
  if (quiet.length === 1 && quiet[0][1] - quiet[0][0] > total - 0.05) quiet = []; // nothing but silence
  const lead = quiet[0]?.[0] === 0 ? quiet[0][1] : 0;
  const last = quiet.at(-1);
  const tail = last && last[1] > total - 0.03 && last[0] > lead ? last[0] : total;
  const inner = quiet.filter(q => q[0] > lead && q[1] < tail);
  const ws = words.map(weight), sum = ws.reduce((a, b) => a + b, 0);
  const speech = tail - lead - inner.reduce((a, q) => a + q[1] - q[0], 0);

  // Pin commas etc. to the closest unused pause. Gaps under 0.12s are usually inside a word ("t", "p").
  const pins = [{ i: 0, end: lead, start: lead }];
  let acc = 0;
  words.forEach((w, i) => {
    acc += ws[i];
    if (i === words.length - 1 || !/[,;:\u2013\u2014-]["')]*$/.test(w)) return;
    const prev = pins.at(-1);
    const passed = inner.filter(q => q[1] <= prev.start).reduce((a, q) => a + q[1] - q[0], 0);
    const guess = lead + (acc / sum) * speech + passed;
    const q = inner.filter(q => q[0] > prev.start + 0.05 && q[1] - q[0] >= 0.12)
      .sort((a, b) => Math.abs(a[0] - guess) - Math.abs(b[0] - guess))[0];
    if (q && Math.abs(q[0] - guess) < 0.6) pins.push({ i: i + 1, end: q[0], start: q[1] });
  });
  pins.push({ i: words.length, end: tail, start: tail });

  const res = [];
  for (let k = 0; k < pins.length - 1; k++) {
    const a = pins[k], b = pins[k + 1];
    const seg = ws.slice(a.i, b.i), segSum = seg.reduce((x, y) => x + y, 0);
    let t = a.start;
    seg.forEach((w, j) => {
      const d = (w / segSum) * (b.end - a.start);
      res.push({ text: words[a.i + j], start: t, end: t + d });
      t += d;
    });
  }
  return res;
}

// Groups words into short captions that never cross a sentence.
export function captionChunks(words, max = 18) {
  const out = [];
  let cur = [];
  const flush = () => { if (cur.length) out.push(cur); cur = []; };
  for (const w of words) {
    const len = cur.reduce((a, x) => a + x.text.length + 1, 0) + w.text.length;
    if (cur.length && (len > max || w.sentence !== cur[0].sentence)) flush();
    cur.push(w);
    if (/[,.!?;:]["')]*$/.test(w.text)) flush();
  }
  flush();
  return out.map((ws, i) => ({
    words: ws, start: ws[0].start,
    end: Math.min(out[i + 1]?.[0].start ?? Infinity, ws.at(-1).end + 0.35),
  }));
}
