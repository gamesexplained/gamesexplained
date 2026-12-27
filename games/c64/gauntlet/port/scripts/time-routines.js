'use strict';
// The page's pacing, measured on the disk's own two programs: the tests' players (test/lockstep.js,
// with its forced sessions, and test/front.js) on the kit's C64, each instruction's cycles put down
// to the port's routine it belongs to. A routine's own cycles are those from its label to its RTS,
// the routines it calls left out: a JSR to a label of the port's begins one, a jump or a branch to
// another at the same depth of the stack moves on to that one, and the stack climbing above where
// one began ends it. The cycles the video chip takes are left out, and so are the turns of the loops
// that wait, since the page's clock adds both as they come. OWN count their own (P.tick), so they
// have no row.
// Writes cost.json: for the game and the title program (front), each routine's mean cycles a call
// (call), the main program's own between two checkpoints (seg), and the work the port counts
// (COUNTS), fitted by least squares: '#tile' and so on. A routine whose longest call is far over its
// mean is named.
//   node time-routines.js [out.json] [frames a session, default 3000]
const fs = require('fs');
const game = require('../test/lockstep.js'), front = require('../test/front.js');
const { loadPort } = require('../test/port.js');
loadPort();
const frames = +(process.argv[3] || 3000), r1 = v => Math.round(v * 10) / 10;
const PROGRAMS = {
  game: {
    F: globalThis.GauntletPort, listing: '../../parts/game/listing.json',
    own: ['irq_entry', 'raster_masks', 'raster_frame', 'maze_draw', 'maze_colours'],
    counts: { generators_run: { tile: [0xB1AA] } }, polls: [0x85FD, 0x8600, 0x862A, 0x862D, 0x8BE0, 0x8BE3, 0x8BEB, 0x8BEE, 0x8BF0, 0x8BF3, 0x8BF5, 0x8BF8, 0xAF4A, 0xAF4D,
      0xAFA5, 0xAFA8, 0xAFAA, 0xCE9F, 0xCEA2, 0xCEAA, 0xCEAD, 0xCEB0, 0xCEB3, 0xCEB5, 0xA526, 0xA528, 0xA52B, 0xA52D, 0xA52F, 0xA530, 0xA532],
    sessions: watch => {
      for (const [kind, seed] of [['one', 5], ['two', 5], ['two', 6], ['shy', 5], ['things', 5], ['powers', 5], ['magic', 5], ['fight', 5], ['dying', 5], ['idle', 5], ['levels', 5], ['levels', 9], ['rooms', 5], ['wraps', 5]]) {
        const out = game.run({ kind, seed, frames, watch });
        if (!out.res.ok) throw new Error(kind + ' is out of step');
      }
    },
  },
  front: {
    F: globalThis.GauntletFront, listing: '../../parts/front/listing.json',
    own: ['title_irq', 'text_page', 'copy_up', 'copy_down'],
    counts: {}, polls: [0x3154, 0x3157, 0x3158, 0x315D, 0x3160, 0x3163, 0x3185, 0x3188, 0x318B, 0x31C4, 0x31C7, 0x31C9, 0x3212, 0x3215, 0x3217, 0x3219, 0x321C, 0x321E,
      0x3243, 0x3246, 0x3248, 0x324A, 0x324D, 0x324F, 0x3826, 0x3829, 0x382B, 0x382E, 0x3830, 0x3832, 0x3835],
    sessions: watch => {
      for (let seed = 0; seed < 8; seed++) if (!front.run({ seed, want: front.wants(seed), watch }).res.ok) throw new Error('front ' + seed + ' is out of step');
    },
  },
};
function fit(rows, keys) {
  const n = keys.length + 1, G = Array.from({ length: n }, () => new Float64Array(n)), h = new Float64Array(n);
  for (const [c, cnt] of rows) { const v = [1].concat(keys.map(k => cnt[k] || 0)); for (let i = 0; i < n; i++) { h[i] += v[i] * c; for (let j = 0; j < n; j++) G[i][j] += v[i] * v[j]; } }
  for (let c = 0; c < n; c++) for (let r = 0; r < n; r++) if (r !== c && G[c][c]) { const f = G[r][c] / G[c][c]; for (let k = 0; k < n; k++) G[r][k] -= f * G[c][k]; h[r] -= f * h[c]; }
  return Array.from(h, (v, i) => (G[i][i] ? v / G[i][i] : 0));
}

function measure(name) {
const { F, own: OWN, counts: COUNTS, polls, listing, sessions } = PROGRAMS[name];
const P = F.makePort(new Uint8Array(65536), {}), L = require(listing), at = new Map(), HANDLERS = new Set(OWN);
for (const i of L.index) if (typeof P[i.n] === 'function' && !at.has(i.a)) at.set(i.a, i.n);
const countAt = new Map();
for (const [n, c] of Object.entries(COUNTS)) for (const [k, as] of Object.entries(c)) for (const a of as) countAt.set(a, [n, k]);
const POLL = new Set(polls), CP = new Set(F.CHECKPOINTS);
const own = new Map(), times = new Map(), longest = new Map(), seg = new Map(), samples = new Map();
const add = (m, k, v) => m.set(k, (m.get(k) || 0) + v);

function watch(m) {
  let stack = [], last = m.cpu.cycles, stolen = 0, seen = 0, entry = 0, lastCp = null, segOwn = 0, prev = -1;
  const inIrq = () => stack.some(f => f.irq);
  const close = f => {
    add(own, f.name, f.c);
    if (!(longest.get(f.name) >= f.c)) longest.set(f.name, f.c);
    if (COUNTS[f.name]) { if (!samples.has(f.name)) samples.set(f.name, []); samples.get(f.name).push([f.c, f.n || {}]); }
  };
  const dma = m.dmaCatchUp;
  m.dmaCatchUp = function () { const c = this.cpu.cycles; dma.call(this); stolen += this.cpu.cycles - c; };
  const take = m.take;
  m.take = function (v) { const c = this.cpu.cycles; take.call(this, v); entry += this.cpu.cycles - c; };
  return a => {
    const cpu = m.cpu, sp = cpu.sp;
    let top = stack[stack.length - 1] || null;
    const dt = cpu.cycles - last - (stolen - seen) - entry;
    last = cpu.cycles; seen = stolen;
    if (!POLL.has(prev)) { if (top) { top.c += dt; if (F.GEN.has(top.name) && !inIrq()) segOwn += dt; } else segOwn += dt; }
    prev = a;
    if (entry) {
      while (stack.length && stack[stack.length - 1].sp < sp) close(stack.pop());
      const f = { name: at.get(a) || 'irq', sp, c: entry, irq: true };
      stack.push(f); add(times, f.name, 1); entry = 0;
      return;
    }
    while (stack.length && stack[stack.length - 1].sp < sp) close(stack.pop());
    top = stack[stack.length - 1] || null;
    const name = at.get(a);
    if (name !== undefined && !(top && top.sp === sp && top.name === name)) {
      const irq = top ? top.irq : false;
      if (top && top.sp === sp) close(stack.pop());
      stack.push({ name, sp, c: 0, irq }); add(times, name, 1); top = stack[stack.length - 1];
    }
    const counted = countAt.get(a);
    if (counted && top) { let f = null; for (let i = stack.length - 1; i >= 0 && !f; i--) if (stack[i].name === counted[0]) f = stack[i]; if (f) { f.n = f.n || {}; f.n[counted[1]] = (f.n[counted[1]] || 0) + 1; } }
    if (CP.has(a) && !inIrq()) {
      if (lastCp !== null) { const k = lastCp.toString(16) + '>' + a.toString(16); add(seg, k, segOwn); add(seg, '#' + k, 1); }
      lastCp = a; segOwn = 0;
    }
  };
}
sessions(watch);
const model = { call: {}, seg: {} };
for (const [n, c] of own) {
  if (F.GEN.has(n) || n === 'irq') continue;
  const mean = c / times.get(n);
  if (HANDLERS.has(n)) { console.log('its own: ' + n + ', mean ' + mean.toFixed(0) + ', longest ' + longest.get(n)); continue; }
  model.call[n] = r1(mean);
  if (!COUNTS[n] && longest.get(n) - mean > 1000) console.log('NOTE: ' + n + ': mean ' + mean.toFixed(0) + ', longest ' + longest.get(n) + ', ' + times.get(n) + ' times');
}
for (const [n, rows] of samples) {
  const keys = Object.keys(COUNTS[n]), x = fit(rows, keys);
  model.call[n] = r1(x[0]);
  keys.forEach((k, i) => { model.call['#' + k] = Math.round(x[i + 1] * 100) / 100; });
  console.log(n + ': ' + model.call[n] + ' cycles, ' + keys.map(k => model.call['#' + k] + ' a ' + k).join(', ') + ', over ' + rows.length + ' calls');
}
for (const [k, c] of seg) if (k[0] !== '#') model.seg[k] = r1(c / seg.get('#' + k));
for (const [n, c] of [...own].sort((a, b) => b[1] - a[1]).slice(0, 40)) console.log(n.padEnd(30) + times.get(n) + ' times, mean ' + (c / times.get(n)).toFixed(1) + ', longest ' + longest.get(n));
console.log(JSON.stringify(model.seg));
return model;
}
const only = process.env.ONLY, model = {};
for (const name of Object.keys(PROGRAMS)) if (!only || only === name) model[name] = measure(name);
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(model) + '\n');
