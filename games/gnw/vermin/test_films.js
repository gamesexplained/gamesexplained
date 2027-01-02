'use strict';
// Holds the films on the pages (each page's `const FILMS = {...};`) to the game: every film is made again
// here, on the kit's SM5A with the program rebuilt from listing.json, by the same presses of the same
// buttons at the same moments, and must come out the same, frame for frame and sound for sound. The
// games are played from power on by button presses alone; the program's memory is never written.
//   node test_films.js            compare
//   require('./test_films.js')    { record() } for the script that writes the pages
// A film: { ms, lits: [segments lit, a hex number, bit i the i-th of SEGS], f: [[ms, index in lits]],
//           s: [[ms, 'step' | 'hit' | 'escape']], k: [[ms, buttons held]], t: [[ms, tick]] };
//           k and t only where a page shows them
const path = require('path');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const { romFromListing, physical } = require(path.resolve(__dirname, '../../../kit/gnw/lockstep.js'));
const SM5A = require(path.resolve(__dirname, '../../../kit/gnw/sm5a.js'));
const g = game(__dirname), rom = romFromListing(g.listing().ram), HZ = 16384;
const SEGS = [];
for (let o = 0; o < 9; o++) for (let b = 0; b < 4; b++) for (let h = 0; h < 2; h++) SEGS.push(o + '.' + b + '.' + h);
const SOUND = { 0x013: 'step', 0x003: 'hit', 0x100: 'escape' };
const MOLES = [0, 0x48, 0x49, 0x4c, 0x4a, 0x4b];
const REACHED_FROM = [[], [0], [1], [0, 2], [1], [2]];
const score = r => r[0] * 100 + r[1] * 10 + r[2];

function unit(fresh) {
  const m = new SM5A(rom); m.alpha = m.beta = 1;
  const u = { m, r: m.ram, log: [], keys: [], ticks: [], sounds: [], last: '', lastK: '', lastT: -1 };
  for (const a in SOUND) m.hooks[physical(+a)] = () => u.sounds.push([m.cycles, SOUND[a]]);
  u.run = s => {
    const end = m.cycles + Math.round(s * HZ);
    while (m.cycles < end) {
      m.run(Math.min(16, end - m.cycles));
      let v = 0n; for (const n of m.lit()) v |= 1n << BigInt(SEGS.indexOf(n));
      const h = v.toString(16); if (h !== u.last) { u.log.push([m.cycles, h]); u.last = h; }
      const k = (m.beta ? '' : 'L') + (m.alpha ? '' : 'R') + (m.always & 1 ? 'T' : '') + (m.always & 2 ? 'B' : '') + (m.always & 4 ? 'A' : '');
      if (k !== u.lastK) { u.keys.push([m.cycles, k]); u.lastK = k; }
      const t = m.ram[0x36] * 10 + m.ram[0x37]; if (t !== u.lastT) { u.ticks.push([m.cycles, t]); u.lastT = t; }
    }
  };
  u.key = (k, s) => { m.always = k; u.run(s); m.always = 0; u.run(0.1); };
  u.side = (d, press, gap) => { if (d > 0) m.alpha = 0; else m.beta = 0; u.run(press); m.alpha = m.beta = 1; u.run(gap); };
  if (!fresh) { u.run(1); u.key(1, 0.2); u.run(1); }
  // one look at the garden: a step toward the mole that is out, or the next to come out
  u.play = () => {
    const r = m.ram; let hole = 0, best = 4;
    for (let h = 1; h <= 5; h++) if (r[MOLES[h]] < best) { best = r[MOLES[h]]; hole = h; }
    if (hole && !(r[0x2a] & 2) && !REACHED_FROM[hole].includes(r[0x39])) {
      const to = REACHED_FROM[hole].reduce((a, b) => Math.abs(b - r[0x39]) < Math.abs(a - r[0x39]) ? b : a);
      u.side(to - r[0x39], 0.02, 0.035);
    } else u.run(0.005);
  };
  u.now = () => m.cycles / HZ;
  return u;
}
// the stretch of a unit's log from a to b seconds
function cut(u, a, b, keys, ticks) {
  const A = a * HZ, B = b * HZ, ms = c => Math.round((c - A) / HZ * 1000);
  const track = L => { const before = L.filter(x => x[0] <= A).pop(), out = before ? [[0, before[1]]] : []; for (const x of L) if (x[0] > A && x[0] < B) out.push([ms(x[0]), x[1]]); return out; };
  // a picture goes to the screen in two halves, a few ms apart: the first of two pictures that close is not shown
  const f0 = track(u.log), f = f0.filter((x, i) => !i || !f0[i + 1] || f0[i + 1][0] - x[0] >= 8), lits = [], out = [];
  for (const [t, h] of f) { let i = lits.indexOf(h); if (i < 0) i = lits.push(h) - 1; if (!out.length || out[out.length - 1][1] !== i) out.push([t, i]); }
  const film = { ms: ms(B), lits, f: out, s: u.sounds.filter(x => x[0] >= A && x[0] < B).map(x => [ms(x[0]), x[1]]) };
  if (keys) film.k = track(u.keys);
  if (ticks) film.t = track(u.ticks).filter((x, i, a) => !a[i + 1] || a[i + 1][0] - x[0] >= 4);   // the tens and the units are written one after the other
  return film;
}
function record() {
  const F = {};
  // the two games played from 0 to past 999, a piece at each speed
  for (const [name, key] of [['a', 4], ['b', 2]]) {
    const u = unit(); u.key(key, 0.3);
    const want = [0, 10, 50, 150, 500, 900], cuts = []; let past = 0, at994 = 0;
    while (!past || u.now() < past + 6) {
      const s = score(u.r);
      if (want.length && s >= want[0]) cuts.push([want.shift(), u.now()]);
      if (!at994 && s >= 997) at994 = u.now();
      const before = s; u.play(); if (before === 999 && score(u.r) < 999) past = u.now();
      if (u.now() > 1500 || !u.r[0x29]) throw new Error('the game ended at ' + before);
    }
    for (const [s, t] of cuts) F[name + s] = cut(u, t + 0.05, t + 8.05);
    if (name === 'b') {
      F.past999 = cut(u, at994 + 0.05, past + 5);
            while (u.r[0x29]) u.run(0.1);
      u.run(6); const t = u.now(); u.run(0.5); u.key(2, 2); F.best999 = cut(u, t, u.now() - 0.1, true);
    }
  }
  { // Game A: a mole that gets away, and after the third one the man walking on
    const u = unit(); u.key(4, 0.3); while (score(u.r) < 4) u.play();
    while (!(u.r[0x2a] & 2)) u.run(0.01);
    const t = u.now(); u.run(6); F.miss = cut(u, t - 1.2, t + 5.3);
    while (u.r[0x29]) u.run(0.01);
    u.run(2.6); const e = u.now();
    for (const d of [1, 1, -1, -1, 1]) u.side(d, 0.35, 0.45);
    F.after = cut(u, e - 3.4, u.now(), true);
  }
  { // the clock's show, one round of ten seconds
    const u = unit(); u.run(12.5); const t = u.now(); u.run(10); F.clock = cut(u, t, u.now());
  }
  { // Game B past 150 points: a mole out at one end, the man at the other, and his first step two ticks before the end
    const u = unit(); u.key(2, 0.3);
    const out = () => (u.r[0x4b] === 0 && u.r[0x39] === 0) ? 1 : (u.r[0x48] === 0 && u.r[0x39] === 2) ? -1 : 0;
    let d = 0;
    for (;;) {
      const r = u.r, sc = score(r);
      if (sc >= 200) throw new Error('no last-moment save found');
      if (sc >= 150 && ((r[0x4b] === 1 && r[0x39] === 0) || (r[0x48] === 1 && r[0x39] === 2)) && !(r[0x2a] & 3)) {
        while (!(d = out()) && u.r[0x36] * 10 + u.r[0x37] > 0) u.run(0.002);
        if (d || (d = out())) break;
      }
      u.play();
    }
    const t = u.now(), s0 = score(u.r);
    while (u.r[0x36] * 10 + u.r[0x37] > 30) u.run(0.001);
    while (u.r[0x36] * 10 + u.r[0x37] < 37) u.run(0.001);
    u.side(d, 0.02, 0.03); u.side(d, 0.02, 0.03); u.run(1);
    F.save = cut(u, t - 0.45, t + 0.8, true, true);
    if (score(u.r) <= s0) throw new Error('the last-moment save hit nothing');
  }
  { // from power on: Left twice, Right three times, and Time to start the clock
    const u = unit(true); u.run(1.5); const t = u.now(); u.run(1.5);
    for (const d of [-1, -1, 1, 1, 1]) u.side(d, 0.35, 0.45);
    u.run(0.4); u.key(1, 0.5); u.run(3); F.setting = cut(u, t, u.now(), true);
  }
  { // Game A with the test contact closed: a mole gets home and no miss is marked
    const u = unit(); u.key(4, 0.3); while (score(u.r) < 4) u.play();
    while (!(u.r[0x2a] & 2)) { u.m.always = 8; u.run(0.01); }
    const t = u.now(); u.run(6); F.contact = cut(u, t - 1.2, t + 5.3);
    if (u.r[0x29] !== 3) throw new Error('a miss was counted with the contact closed');
  }
  { // Game B at 150 points: one move at tick 37 that hits nothing, and the count running on to 49
    const u = unit(); u.key(2, 0.3); const T = () => u.r[0x36] * 10 + u.r[0x37], out = () => MOLES.some((a, h) => h && u.r[a] === 0);
    while (score(u.r) < 150) u.play();
    for (let F0 = null; !F0;) {
      while (!(T() === 3 && !out() && !(u.r[0x2a] & 3))) { u.play(); if (score(u.r) >= 200) throw new Error('no quiet step found'); }
      const t = u.now(); while (T() < 37) u.run(0.001);
      u.side(u.r[0x39] < 2 ? 1 : -1, 0.02, 0.03); while (T() > 20) u.run(0.001);
      F0 = F.stretch = cut(u, t - 0.03, u.now() + 0.25, true, true);
    }
  }
  return F;
}
module.exports = { record, SEGS };
if (require.main === module) {
  const F = record(); let bad = 0, seen = 0;
  for (const page of ['index.html', 'how-it-works.html', 'discoveries.html', 'graphics.html', 'sound.html']) {
    const x = g.read(page).match(/^const FILMS = (\{.*\});$/m); if (!x) continue;
    const P = JSON.parse(x[1]);
    for (const n in P) { seen++; const same = JSON.stringify(P[n]) === JSON.stringify(F[n]); if (!same) bad++; console.log((same ? 'ok   ' : 'FAIL ') + page + ' ' + n + ': ' + P[n].f.length + ' pictures, ' + P[n].s.length + ' sounds in ' + P[n].ms / 1000 + ' s'); }
  }
  if (!seen) { console.log('FAIL no films on the pages'); bad++; }
  console.log(bad ? bad + ' FAILED' : 'all ok'); process.exit(bad ? 1 : 0);
}
