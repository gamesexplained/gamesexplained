'use strict';
// The rows the Play page's pacing is fitted on (scripts/fit-cost.js): the whole port beside the
// game (test/lockstep.js), from the loader's hand-over through the joystick menu into play
// ("menu1" to "menu4"), from the title ("boot"), and from the moments of play in work/states, one
// row for each stretch between two checkpoints (or a checkpoint and a HALT's exit). A row holds the
// game's T-states for the stretch less its interrupts, less the T-states it spent halted and less
// those the port gives itself ({ tstates }, the busy waits, which the page's clock runs as they
// say); and
// the port's calls in the stretch and its counts of the work inside them (P.N, src/core.js) as
// '#count'. The last line holds what the page needs beside the fit: the interrupt's own T-states,
// as their median.
//   node time-stretches.js out.jsonl [passes] [state filter, "boot" or "menuN"] [seed]
const fs = require('fs');
const { run } = require('../test/lockstep.js');
const lib = require('../test/lib.js');

const out = process.argv[2], passes = +(process.argv[3] || 300), filter = process.argv[4] || 'boot', seed = +(process.argv[5] || 1);
if (!out) { console.log('usage: node time-stretches.js out.jsonl [passes] [state filter, "boot" or "menuN"] [seed]'); process.exit(2); }
const menu = /^menu[1-4]$/.test(filter) ? +filter[4] : 0;
const rows = [], irqs = [];
let port = null;
for (const state of filter === 'boot' || menu ? [null] : lib.states(filter)) {
  let halted = 0;
  const r = run({ state, passes, seed, menu, onPort: (P, m) => {
    port = P;
    // the T-states the game spends halted (this machine's only: the lockstep's copy of it, run on
    // ahead for the interrupt's bytes, is another)
    const step = m.step.bind(m);
    m.step = () => { const h = m.cpu.halted, t = m.cpu.tstates, ok = step(); if (h) halted += m.cpu.tstates - t; return ok; };
  }, timing: s => {
    const calls = Object.assign({}, s.calls);
    for (const [k, v] of Object.entries(port.N)) { if (v) calls['#' + k] = v; port.N[k] = 0; }
    const own = s.estimate || 0;
    rows.push({ pass: s.pass, from: s.from, to: s.to, halt: s.halt, cycles: s.tstates - halted - own, halted, own, calls, polls: s.polls });
    if (s.irqs) irqs.push(s.irqTstates / s.irqs);
    halted = 0;
  } });
  console.log((state || filter) + ': ' + r.res.passes + ' passes' + (r.res.ok ? '' : ', not in step: ' + JSON.stringify(r.res.diverged || r.res.diffs[0]).slice(0, 200)));
}
const median = a => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
fs.writeFileSync(out, rows.map(r => JSON.stringify(r)).join('\n') + '\n' +
  JSON.stringify({ summary: true, irq: Math.round(median(irqs)) }) + '\n');
console.log('wrote ' + out + ': ' + rows.length + ' stretches; the interrupt ' + Math.round(median(irqs)) + ' T-states');
