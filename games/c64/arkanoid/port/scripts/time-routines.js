'use strict';
// The page's pacing, measured on the game: the test's players (test/lockstep.js, with its forced
// sessions) on the kit's C64, each instruction's cycles put down to the port's routine it belongs
// to. A routine's own cycles are those from its label to its RTS, the routines it calls left out: a
// JSR to a label of the port's begins one, a jump or a branch to another at the same depth of the
// stack moves on to that one, and the stack climbing above where one began ends it. The cycles the
// video chip takes are left out, and so are the turns of the loops that wait, since the page's clock
// adds both as they come. OWN count their own (P.tick), so they have no row.
// Writes cost.json: each routine's mean cycles a call (call) and the main program's own between two
// checkpoints (seg). A routine whose longest call is far over its mean is named.
//   node time-routines.js [out.json] [frames a session, default 5000]
const fs = require('fs');
const { run } = require('../test/lockstep.js');
const { loadPort } = require('../test/port.js');
const F = loadPort(), P = F.makePort(new Uint8Array(65536), {});
const L = require('../../listing.json');
const at = new Map();
for (const i of L.index) if (typeof P[i.n] === 'function' && !at.has(i.a)) at.set(i.a, i.n);
const OWN = new Set([...Object.values(P.IRQS), ...`mux_first_six mux_sort mux_count_active mux_copy_tables sound_tick filter_tick seq0_tick
  seq1_tick seq2_tick fx0_tick fx1_tick fx2_tick filter_start filter_restart filter_reload sound_reset music_start_tune sound_effect_start
  drum_81 drum_82 drum_sample_83 drum_84 drum_85 drum_sample_86 drum_script_step drum_push drum_call drum_jump drum_repeat drum_return
  drum_reload drum_next silver_shine move_balls`.trim().split(/\s+/)]);
// the loops that wait: for the tick, for the tune's end, for a key on the title and for the stick
const POLL = new Set([0xB472, 0xB475, 0xF70C, 0xF70F, 0xB573, 0xB576, 0xB578, 0xB4E0, 0xB4E3, 0xB4E6, 0xB4E9, 0xB4EB, 0xB4ED, 0xB4F0, 0xFEE0, 0xFEE2, 0xFF39]);
const CP = new Set(F.CHECKPOINTS);
const own = new Map(), times = new Map(), longest = new Map(), seg = new Map();
const add = (m, k, v) => m.set(k, (m.get(k) || 0) + v);

function watch(m) {
  let stack = [], last = m.cpu.cycles, stolen = 0, seen = 0, entry = 0, lastCp = 0x9400, segOwn = 0, prev = -1;
  const inIrq = () => stack.some(f => f.irq);
  const close = f => { add(own, f.name, f.c); if (!(longest.get(f.name) >= f.c)) longest.set(f.name, f.c); };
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
      stack.push({ name, sp, c: 0, irq }); add(times, name, 1);
    }
    if (CP.has(a) && !inIrq()) {
      const k = lastCp.toString(16) + '>' + a.toString(16);
      add(seg, k, segOwn); add(seg, '#' + k, 1);
      lastCp = a; segOwn = 0;
    }
  };
}
const frames = +(process.argv[3] || 5000), t0 = Date.now();
for (const kind of ['idle', 'joy', 'keys', 'paddles', 'two', 'capsules', 'laser', 'breaks', 'three', 'rounds', 'doh', 'shots', 'metal', 'enemies', 'lost', 'lost2']) {
  const out = run({ kind, seed: 5, frames: kind === 'idle' ? 3 * frames : frames, watch });
  if (!out.res.ok) throw new Error(kind + ' is out of step');
}
const model = { call: {}, seg: {} }, r1 = v => Math.round(v * 10) / 10;
for (const [name, c] of own) {
  if (F.GEN.has(name) || OWN.has(name) || name === 'irq') continue;
  const mean = c / times.get(name);
  model.call[name] = r1(mean);
  if (longest.get(name) - mean > 1500) console.log('NOTE: ' + name + ': mean ' + mean.toFixed(0) + ', longest ' + longest.get(name));
}
for (const [k, c] of seg) if (k[0] !== '#') model.seg[k] = r1(c / seg.get('#' + k));
for (const [n, c] of [...own].sort((a, b) => b[1] - a[1]).slice(0, 40)) console.log(n.padEnd(30) + times.get(n) + ' times, mean ' + (c / times.get(n)).toFixed(1) + ', longest ' + longest.get(n));
console.log(JSON.stringify(model.seg), ((Date.now() - t0) / 1000).toFixed(0) + ' s');
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(model) + '\n');
