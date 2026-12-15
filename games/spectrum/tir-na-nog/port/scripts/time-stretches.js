'use strict';
// The rows the Play page's pacing is fitted on (scripts/fit-cost.js): the whole port beside the
// game (test/lockstep.js), one row for each stretch between two checkpoints. A row holds the
// game's T-states for the stretch less its interrupts, less the T-states the port counted itself
// (P.T: the beeper's loop) and less the tape's blocks (the port's { tstates }), as cycles; those
// counted T-states as T; the port's calls in the stretch, and its counts of the work inside them
// (P.N, src/core.js) as '#count'; its bare yields (polls: the waits for the next pass, a key or the
// pause, whose turns the page's clock runs for itself); whether it ended at a HALT; and the
// interrupts the game took in it, irq: { n, t }. The last line holds the interrupt's own T-states,
// as their median.
//   node time-stretches.js out.jsonl [passes] [seed] [state name filter | boot | scenario name]
//   node time-stretches.js --session n      one of SESSIONS, into ../work/rows/s<n>.jsonl
// cost.json was fitted on sessions 1 to 6 and tested on 7 and 8.
const fs = require('fs'), path = require('path');
const lockstep = require('../test/lockstep.js');
const lib = require('../test/lib.js');

// from the hand-over, 2,000 passes of the sessions' player each; and from the moments of play in
// work/states (the creatures, the doors, the rooms, the treasures, the stones), 150 passes each from
// every third one; and the options' scenarios (the tape, the pause)
const SESSIONS = {
  1: { seed: 11, from: 'boot', passes: 2000 }, 2: { seed: 12, from: 'boot', passes: 2000 },
  3: { seed: 13, from: 'states', passes: 150, every: 3 }, 4: { seed: 14, from: 'scenarios' },
  5: { seed: 15, from: 'states', passes: 150, every: 3, offset: 1 }, 6: { seed: 16, from: 'boot', passes: 2000 },
  7: { seed: 17, from: 'boot', passes: 2000 }, 8: { seed: 18, from: 'states', passes: 150, every: 3, offset: 2 },
};
let argv = process.argv.slice(2), o;
if (argv[0] === '--session') {
  o = SESSIONS[argv[1]];
  if (!o) { console.log('no session ' + argv[1] + ': 1 to 8'); process.exit(2); }
  o.out = path.join(__dirname, '../../work/rows/s' + argv[1] + '.jsonl');
  fs.mkdirSync(path.dirname(o.out), { recursive: true });
} else {
  if (!argv[0]) { console.log('usage: node time-stretches.js out.jsonl [passes] [seed] [state filter | boot | scenario] | --session n'); process.exit(2); }
  o = { out: argv[0], passes: +(argv[1] || 2000), seed: +(argv[2] || 1), from: argv[3] || 'boot' };
}
// the port's helpers, which are not routines of the game: the page does not cost them
const HELPERS = new Set(['irqByte', 'store', 'w', 'setw', 'wr', 'inp', 'outp', 'ints', 'jump', 'def', 'program', 'count', 'printInline',
  'rom_frame', 'SA_BYTES', 'LD_BYTES']);
const rows = [], irqs = [];
let lastT = 0;
const timing = P => s => {
  const calls = {};
  for (const [k, v] of Object.entries(s.calls)) if (!HELPERS.has(k)) calls[k] = v;
  for (const [k, v] of Object.entries(P.N)) { if (v) calls['#' + k] = v; P.N[k] = 0; }
  const T = P.T - lastT; lastT = P.T;
  rows.push({ pass: s.pass, from: s.from, to: s.to, cycles: s.tstates - s.estimate - T, T, calls, polls: s.polls, halt: s.halt || undefined,
    irq: { n: s.irqs, t: s.irqTstates } });
  if (s.irqs) irqs.push(s.irqTstates / s.irqs);
};
function one(run) {
  let P = null;
  lastT = 0;
  const r = lockstep.run(Object.assign(run, { onPort: p => { P = p; lastT = p.T; }, timing: s => timing(P)(s) }));
  return r.res;
}
const runs = [];
if (o.from === 'boot') runs.push({ passes: o.passes, seed: o.seed });
else if (o.from === 'scenarios') for (const scenario of Object.keys(lockstep.SCENARIOS)) runs.push({ scenario, seed: o.seed });
else if (o.from === 'states') {
  const all = lib.states();
  all.forEach((f, i) => { if (i % (o.every || 1) === (o.offset || 0)) runs.push({ state: f, passes: o.passes, seed: o.seed }); });
} else if (lockstep.SCENARIOS[o.from]) runs.push({ scenario: o.from, seed: o.seed });
else for (const f of lib.states(o.from)) runs.push({ state: f, passes: o.passes, seed: o.seed });
let passes = 0, bad = 0;
for (const run of runs) {
  const r = one(run);
  passes += r.passes;
  if (!r.ok) { bad++; console.log((run.state || run.scenario || 'boot') + ': not in step'); }
}
console.log(runs.length + ' runs, ' + passes + ' passes' + (bad ? ', ' + bad + ' not in step' : ''));
const median = a => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
fs.writeFileSync(o.out, rows.map(x => JSON.stringify(x)).join('\n') + '\n' + JSON.stringify({ summary: true, irq: Math.round(median(irqs)) }) + '\n');
console.log('wrote ' + o.out + ': ' + rows.length + ' stretches; the interrupt ' + Math.round(median(irqs)) + ' T-states');
