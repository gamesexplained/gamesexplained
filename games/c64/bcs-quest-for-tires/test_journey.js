#!/usr/bin/env node
'use strict';
// The journey on the Map tab is a recording of what the game's own code drew: level 1 played from
// the first meadow to Cute Chick on the kit's machine, from listing.json, by the joystick below,
// with check_obstacles returning at once so that no crash sends him back. This makes the recording
// again and compares it with the page's; with --write it prints the page's data.
const { boot, A, ok, g } = require('./test_pages.js');
const { River } = g.run('how-it-works.html', 'qft-river', 'River');
const m = boot(0), T = g.listing().ram; m.ram[0x9861] = 0x60;
const cols = []; let up = 0, last = m.ram[0x4016], plan = null, from = 0;
m.hooks[0x79f5] = () => { up++; return false; }; m.hooks[0x7a61] = () => { up--; return false; };
const U = 1, D = 2, L = 4, R = 8, F = 16;
function stick(r, pass) {
  if (r[A.wait]) return 0;
  const s = r[A.scene], x = r[A.x], base = T[0x697d], bird = r[0x404a] | r[0x4072] << 8;
  const second = s === 10, bank = r[A.progress] === (second ? 0x33 : 0x95) && (second || (s === 7 && r[A.step] === 3));
  if (bank && x >= 0x14 && !r[A.action]) {
    if (!plan && x === 0x14 && r[A.enemy] === 255) { plan = River.quickest(new River(T, 0, second ? 1 : 0)).plan; from = pass; }
    return plan && plan.includes(pass - from) ? R : 0;
  }
  plan = null; let j = 0;
  const want = s === 6 || r[A.step] === 9 ? base - 2 : s === 4 || s === 5 ? r[A.delay] : base + 8;   // speed up on the way down
  if (r[A.delay] > want) j |= F | R; else if (r[A.delay] < want) j |= F | L;
  if (!(j & F) && (s === 4 || s === 5) && r[A.action] !== 6) { const to = bird - 36; if (x < to - 3 && x < 0xea) j |= R; else if (x > to + 3 && x > 0x4a) j |= L; }
  if (!(j & F) && s === 6 && x > 0x60) j |= L;
  if (s === 0 && r[A.progress] === 0x20) j |= U;                                                     // the first jump, which starts $D41B
  if (s === 5 && r[A.lava] && ((bird - 24 - x) & 255) < 24 && r[A.lava] - ((256 - x & 255) >> 3) >= -6) j |= U;
  const step = (r[0x4042] & 1) << 5 | r[0x4041] >> 3; if (r[A.step] === 9 && step >= 0x26 && step < 0x38) j |= U;
  return j;
}
const wheels = m.ram[A.wheels];
m.runUntilPass((q) => {
  const r = q.ram; if (r[A.wheels] !== wheels) throw new Error('a wheel was lost at step ' + r[A.step] + ', progress ' + r[A.progress]);
  if (r[0x4016] === 7 && last !== 7) { const c = []; for (let y = 7; y < 21; y++) c.push(r[0x400 + y * 40 + 39]); cols.push({ s: r[A.step], u: up, c });
    // a rock, a hole or the Fat Broad's club is drawn two or three columns wide, over columns already in
    for (let k = 1; k < 3; k++) { const o = cols[cols.length - 1 - k]; if (o && o.u === up && o.s === r[A.step]) for (let y = 0; y < 14; y++) o.c[y] = r[0x400 + (y + 7) * 40 + 39 - k]; } }
  last = r[0x4016]; q.joy = 0x1f & ~stick(r, q.passes); return r[A.step] === 14 || q.passes > 40000;
});
const wide = new Set([1, 2, 12, 13]), rows = [];
for (let y = 0; y < 14; y++) {
  const at = (k) => y < 4 && !wide.has(cols[k].s) ? 0 : cols[k].c[y]; const out = [];
  for (let i = 0; i < cols.length;) { const v = at(i); let n = 1; while (i + n < cols.length && at(i + n) === v && n < 255) n++; out.push(v, n); i += n; }
  rows.push(Buffer.from(out).toString('base64'));
}
const steps = [], ups = []; cols.forEach((c, i) => { if (!i || c.s !== cols[i - 1].s) steps.push([c.s, i]); const d = c.u - (i ? cols[i - 1].u : 0); if (d) ups.push([i, d]); });
const J = JSON.stringify({ n: cols.length, rows, steps, ups });
if (process.argv.includes('--write')) console.log(J);
else {
  const { JOURNEY } = g.run('levels.html', 'qft-journey', 'JOURNEY');
  ok('the journey, columns', cols.length, JSON.stringify(JOURNEY) === J ? 0 : 1);
  process.exit(process.exitCode);
}
