'use strict';
// The rows the Play page's pacing is fitted on (scripts/fit-cost.js): the whole port beside the
// game (test/lockstep.js), each scenario from the loader's hand-over through the menu into play,
// on the seeds given; one row for each stretch between two checkpoints. Most stretches are one turn
// of the object loop ($99B2 to $99B2: one creature's or Sabre Man's handler). A row holds the game's
// T-states for the stretch less its interrupts, less the T-states of the port's { tstates } yields
// (the delays, the tunes' notes, the pause's waits, which the page's clock runs for itself) and less
// the sound effects' (P.N.beepT, which the page times by themselves); the port's calls in the
// stretch, and its counts of the work inside them (P.N, src/core.js) as '#count'; and the
// interrupts the game took in it. The last line holds the interrupt's own T-states, as their
// median.
//   node time-stretches.js out.jsonl [scenario,...] [seeds] [passes]
const fs = require('fs');
const { run, SCENARIOS } = require('../test/lockstep.js');

const out = process.argv[2];
const names = process.argv[3] && process.argv[3] !== 'all' ? process.argv[3].split(',') : Object.keys(SCENARIOS);
const seeds = (process.argv[4] || '1').split(',').map(Number), passes = +(process.argv[5] || 0) || undefined;
if (!out) { console.log('usage: node time-stretches.js out.jsonl [scenario,...|all] [seed,...] [passes]'); process.exit(2); }
const rows = [], irqs = [];
// the port's helpers, which are not routines of the game: the page does not cost them
const HELPERS = new Set(['irqByte', 'frames', 'readR', 'in', 'out', 'di', 'ei', 'w', 'setw', 'poke', 'sb', 'def', 'jump', 'jumpGen', 'run', 'count', 'program', 'rrc', 'rlc']);
// the counts the page charges otherwise: the effects' own T-states and the tunes' notes (yielded)
const OWN = new Set(['beepT', 'noteT']);
let bad = 0;
for (const scenario of names) for (const seed of seeds) {
  let port = null;
  const r = run({ scenario, seed, passes, onPort: P => { port = P; }, timing: s => {
    const calls = {};
    for (const [k, v] of Object.entries(s.calls)) if (!HELPERS.has(k)) calls[k] = v;
    const beep = port.N.beepT || 0;
    for (const [k, v] of Object.entries(port.N)) { if (v && !OWN.has(k)) calls['#' + k] = v; port.N[k] = 0; }
    rows.push({ sc: scenario + ':' + seed, pass: s.pass, from: s.from, to: s.to, cycles: s.tstates - s.estimate - beep, beep, waited: s.estimate, calls, polls: s.polls, irq: { n: s.irqs, t: s.irqTstates } });
    if (s.irqs) irqs.push(s.irqTstates / s.irqs);
  } });
  if (!r.res.ok) bad++;
  console.log(scenario + ' ' + seed + ': ' + r.res.passes + ' passes in ' + r.res.frames + ' frames' + (r.res.ok ? '' : ', not in step: ' + JSON.stringify(r.res.diverged || r.res.diffs[0]).slice(0, 200)));
}
const median = a => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
fs.writeFileSync(out, rows.map(r => JSON.stringify(r)).join('\n') + '\n' + JSON.stringify({ summary: true, irq: Math.round(median(irqs)) }) + '\n');
console.log('wrote ' + out + ': ' + rows.length + ' stretches; the interrupt ' + Math.round(median(irqs)) + ' T-states');
process.exitCode = bad ? 1 : 0;
