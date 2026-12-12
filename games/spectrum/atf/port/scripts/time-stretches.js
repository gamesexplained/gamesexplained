'use strict';
// The rows the Play page's pacing is fitted on (scripts/fit-cost.js): the whole port beside the
// game (test/lockstep.js), from the security check through the title, the reports and the arming
// screen into flight, and from the moments of play in work/states, one row for each stretch
// between two checkpoints (or a checkpoint and a HALT's exit). A row holds the game's T-states for
// the stretch less its interrupts, less the T-states it spent halted, and less the two copies that
// run with the interrupts off (copy_view, $BF36 to its EI at $BF87, and clear_view_buffer, $C029
// to $C04C), which the page times by itself; the port's own T-states for the stretch, from its
// yields of time (estimate); and the port's calls in it and its counts of the work inside them
// (P.N, src/core.js) as '#count'. The last line holds what the page needs beside the fit, each a
// median: the interrupt's own T-states less the beeper's loops inside it (which the port counts,
// P.NI.beep), and each copy's.
//   node time-stretches.js out.jsonl [passes] [state filter, "boot" or "security"] [seed]
const fs = require('fs');
const { run } = require('../test/lockstep.js');
const lib = require('../test/lib.js');

const out = process.argv[2], passes = +(process.argv[3] || 300), filter = process.argv[4] || 'boot', seed = +(process.argv[5] || 1);
if (!out) { console.log('usage: node time-stretches.js out.jsonl [passes] [state filter, "boot" or "security"] [seed]'); process.exit(2); }
const DI = { copy: [0xBF36, 0xBF87], clear: [0xC029, 0xC04C] };
const rows = [], irqs = [], spans = { copy: [], clear: [] };
let port = null;
const start = filter === 'boot' || filter === 'security' ? [null] : lib.states(filter).filter(f => lib.restore(lib.readState(f)).cpu.pc === lib.PASS_AT);
for (const state of start) {
  let halted = 0, beep = 0;
  const off = { copy: 0, clear: 0 }, at = { copy: -1, clear: -1 };
  const r = run({ state, passes, seed, security: filter === 'security', onPort: (P, m) => {
    port = P;
    const step = m.step.bind(m);
    m.step = () => { const h = m.cpu.halted, t = m.cpu.tstates, ok = step(); if (h) halted += m.cpu.tstates - t; return ok; };
    for (const k of Object.keys(DI)) {
      const [a, b] = DI[k], prev = [m.hooks[a], m.hooks[b]];
      m.hooks[a] = mm => { if (mm === m) at[k] = m.cpu.tstates; return prev[0] ? prev[0](mm) : false; };
      m.hooks[b] = mm => {
        if (mm === m && at[k] >= 0) { const t = m.cpu.tstates - at[k]; off[k] += t; spans[k].push(t); at[k] = -1; }
        return prev[1] ? prev[1](mm) : false;
      };
    }
  }, timing: s => {
    const calls = Object.assign({}, s.calls);
    for (const [k, v] of Object.entries(port.N)) { if (v) calls['#' + k] = v; port.N[k] = 0; }
    const nb = port.NI.beep || 0;
    beep = nb - beep;
    rows.push({ pass: s.pass, from: s.from, to: s.to, halt: s.halt, cycles: s.tstates - halted - off.copy - off.clear, halted,
      copy: off.copy, clear: off.clear, estimate: s.estimate, calls, polls: s.polls });
    if (s.irqs) irqs.push((s.irqTstates - beep) / s.irqs);
    beep = nb; halted = 0; off.copy = 0; off.clear = 0;
  } });
  console.log((state || filter) + ': ' + r.res.passes + ' passes' + (r.res.ok ? '' : ', not in step: ' + JSON.stringify(r.res.diverged || r.res.diffs[0]).slice(0, 200)));
}
const median = a => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
const sum = { summary: true, irq: Math.round(median(irqs)), copy: Math.round(median(spans.copy)), clear: Math.round(median(spans.clear)),
  copies: spans.copy.length, clears: spans.clear.length, copyRange: [Math.min(...spans.copy), Math.max(...spans.copy)],
  clearRange: [Math.min(...spans.clear), Math.max(...spans.clear)] };
fs.writeFileSync(out, rows.map(r => JSON.stringify(r)).join('\n') + '\n' + JSON.stringify(sum) + '\n');
console.log('wrote ' + out + ': ' + rows.length + ' stretches; ' + JSON.stringify(sum));
