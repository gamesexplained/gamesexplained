'use strict';
// The rows the Play page's pacing is fitted on (scripts/fit-cost.js): the whole port beside the
// game (test/lockstep.js, test/boot.js), from the loader's hand-over through the manual's word and
// the title into play ("boot"), and from the moments of play in work/states. One row for each
// stretch between two checkpoints: the game's T-states for the stretch less its interrupts and
// less the turns of its waiting loops, which the page's clock runs for itself from the port's
// yields: the wait for the frame counter (frame_limit, $AC9E-$ACA3), the wait for the interrupt
// to show the view (wait_frame, $A656-$A657) and the title tune's loop (bank 4's $C000-$C3FF, its
// time yielded as { tstates }); with it the port's calls in the stretch and its counts of the work
// inside them (P.N, src/core.js) as '#count'. And one row for each interrupt (from: 'irq'): the
// game's T-states from taking it to its EI ($8706), with the calls and counts of the port's
// interrupt that stood for it, so that the page can tell, as the 128 does, when an interrupt runs
// on past the next frame's start and that frame's interrupt is lost (a pass of 9 frames, not 8).
//   node time-stretches.js out.jsonl [passes] [state regex, or "boot"] [seed] [every]
const fs = require('fs');
const { run } = require('../test/lockstep.js');
const boot = require('../test/boot.js');
const lib = require('../test/lib.js');
const { player } = require('../test/sessions.js');

const out = process.argv[2], passes = +(process.argv[3] || 100), filter = process.argv[4] || 'boot', seed = +(process.argv[5] || 1);
const every = +(process.argv[6] || 1);
if (!out) { console.log('usage: node time-stretches.js out.jsonl [passes] [state filter, or "boot"] [seed] [every]'); process.exit(2); }
const IRQ_IN = 0x8585, IRQ_OUT = 0x8703, IRQ_EI = 0x8706;
const waiting = (m, pc) => (pc >= 0xAC9E && pc <= 0xACA4) || pc === 0xA656 || pc === 0xA657 ||
  (pc >= 0xC000 && pc < 0xC400 && m.mem && m.mem.paged === 4);
// the T-states from taking the interrupt to reaching $8585 (IM 2's acknowledge)
const ACK = 19;
const rows = [], irqs = [], shows = [];
let port = null, gameIrqs = [], portIrqs = [];
const onPort = (P, m) => {
  port = P;
  // the interrupt's own work is timed with it, so its counts stay out of the stretch's; its own
  // calls and counts are kept for its row
  let calls = null;
  for (const name of Object.keys(P)) {
    const f = P[name];
    if (name === 'interrupt' || typeof f !== 'function' || /^class\b/.test(Function.prototype.toString.call(f))) continue;
    P[name] = f.constructor.name === 'GeneratorFunction'
      ? function* (...a) { if (calls) calls[name] = (calls[name] || 0) + 1; return yield* f.apply(this, a); }
      : function (...a) { if (calls) calls[name] = (calls[name] || 0) + 1; return f.apply(this, a); };
  }
  const irq = P.interrupt;
  P.interrupt = function (r) {
    const n = Object.assign({}, P.N);
    for (const k in P.N) P.N[k] = 0;
    calls = {};
    try { return irq.call(this, r); } finally {
      for (const [k, v] of Object.entries(P.N)) if (v) calls['#' + k] = v;
      portIrqs.push(calls); calls = null;
      Object.assign(P.N, n);
    }
  };
  const step = m.step.bind(m);
  m.step = () => { const pc = m.cpu.pc, t = m.cpu.tstates, w = waiting(m, pc), ok = step(); if (w && m.cpu.pc !== IRQ_IN) wait += m.cpu.tstates - t; return ok; };
  let at = -1, show = false;
  const prev = [m.hooks[IRQ_IN], m.hooks[IRQ_OUT], m.hooks[IRQ_EI]];
  m.hooks[IRQ_IN] = mm => { if (mm === m) { at = m.cpu.tstates; show = m.ram[0xB756] === 1; } return prev[0] ? prev[0](mm) : undefined; };
  m.hooks[IRQ_OUT] = mm => {
    if (mm === m && at >= 0) (show ? shows : irqs).push(m.cpu.tstates - at);
    return prev[1] ? prev[1](mm) : undefined;
  };
  m.hooks[IRQ_EI] = mm => {
    if (mm === m && at >= 0) { gameIrqs.push({ cycles: m.cpu.tstates - at + ACK, show }); at = -1; }
    return prev[2] ? prev[2](mm) : undefined;
  };
};
let wait = 0;
const timing = s => {
  const calls = Object.assign({}, s.calls);
  for (const [k, v] of Object.entries(port.N)) { if (v) calls['#' + k] = v; port.N[k] = 0; }
  rows.push({ pass: s.pass, from: s.from, to: s.to, cycles: s.tstates - wait, wait, polls: s.polls, calls });
  wait = 0;
};
const list = filter === 'boot' ? ['boot'] : lib.states('').filter(f => new RegExp(filter).test(f)).filter((f, i) => i % every === 0 && lib.restore(lib.readState(f)).cpu.pc === lib.PASS_AT);
for (const state of list) {
  const t0 = Date.now(), n0 = rows.length;
  let r;
  wait = 0; gameIrqs = []; portIrqs = [];
  if (state === 'boot') {
    const input = player(lib.makeRnd(seed));
    r = boot.run('play', { passes, timing, onPort, onPass: (n, mm) => input(n, mm) });
  } else r = run({ state, passes, seed, timing, onPort });
  // the interrupts, the game's and the port's in the order they ran; one the run stopped inside
  // has no partner
  const k = Math.min(gameIrqs.length, portIrqs.length);
  for (let i = 0; i < k; i++) rows.push({ from: 'irq', to: 'irq', cycles: gameIrqs[i].cycles, show: gameIrqs[i].show, calls: portIrqs[i] });
  console.log(state + ': ' + r.res.passes + ' passes, ' + (rows.length - n0) + ' stretches, ' + (Date.now() - t0) + ' ms' +
    (r.res.ok ? '' : ', not in step: ' + JSON.stringify(r.res.diverged || (r.res.diffs || [])[0]).slice(0, 200)));
}
const median = a => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
fs.writeFileSync(out, rows.map(r => JSON.stringify(r)).join('\n') + '\n' +
  JSON.stringify({ summary: true, irq: Math.round(median(irqs)), show: Math.round(median(shows)), irqs: irqs.length, shows: shows.length }) + '\n');
console.log('wrote ' + out + ': ' + rows.length + ' stretches; the interrupt ' + Math.round(median(irqs)) + ' T-states (' + irqs.length +
  '), showing a view ' + Math.round(median(shows)) + ' (' + shows.length + ')');
