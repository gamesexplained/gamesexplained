'use strict';
// The rows the Play page's pacing is fitted on (scripts/fit-cost.js): the whole port beside the
// game (test/lockstep.js), from the hand-over through the menu into play, from the moments of play
// in work/states, and through the scenarios that force each way out of play; one row for each
// stretch between two checkpoints. A row holds the game's T-states for the stretch less those the
// port keeps to the cycle itself (P.N.exact: the sounds, the screen's flash and the pause at the
// end of a quick pass, which the page times by themselves); the port's calls in the stretch, and
// its counts of the work inside them (P.N, src/core.js) as '#count'; the turns of a loop that
// polls the keys (polls), which the page runs a line at a time; and each routine's own T-states
// in it, measured on the game's code (kit/cpu/profile.js, self).
//   node time-stretches.js out.jsonl [passes] [state filter, "boot" or "scenarios"] [seed]
const fs = require('fs'), path = require('path');
const { run, SCENARIOS } = require('../test/lockstep.js');
const lib = require('../test/lib.js');
const { Profiler, routines } = require(path.join(lib.ROOT, 'kit/cpu/profile.js'));

const out = process.argv[2], passes = +(process.argv[3] || 150), filter = process.argv[4] || 'boot', seed = +(process.argv[5] || 1);
if (!out) { console.log('usage: node time-stretches.js out.jsonl [passes] [state filter, "boot" or "scenarios"] [seed]'); process.exit(2); }
// the port's helpers, which are not routines of the game: the page does not cost them
const HELPERS = new Set(['w', 'setw', 'wr', 'jump', 'def', 'program', 'at', 'readR', 'readAt', 'rom', 'count', 'daaAdd', 'spriteAddress']);
const table = routines(path.join(lib.GAME, 'listing.json'));
const rows = [];
const runs = filter === 'boot' ? [{}] : filter === 'scenarios' ? Object.keys(SCENARIOS).map(scenario => ({ scenario }))
  : lib.states(filter).filter(f => lib.restore(lib.readState(f)).cpu.pc === lib.PASS_AT).map(state => ({ state }));
for (const o of runs) {
  let port = null, prof = null;
  const r = run(Object.assign({ passes: filter === 'scenarios' ? undefined : passes, seed, onPort: (P, m) => {
    port = P;
    // the game runs with the interrupts off: nothing of its time is an interrupt's
    prof = new Profiler({ cpu: m.cpu, inInterrupt: () => false, routines: table, port: P });
  }, timing: s => {
    const calls = {};
    for (const [k, v] of Object.entries(s.calls)) if (!HELPERS.has(k)) calls[k] = v;
    const exact = port.N.exact || 0;
    for (const [k, v] of Object.entries(port.N)) { if (v && k !== 'exact') calls['#' + k] = v; port.N[k] = 0; }
    const p = prof.take();
    rows.push({ pass: s.pass, from: s.from, to: s.to, cycles: s.tstates - (s.estimate || 0) - exact, exact, calls, polls: s.polls, self: p.self });
  } }, o));
  prof.detach();
  console.log((o.state || o.scenario || 'boot') + ': ' + r.res.passes + ' passes' + (r.res.ok ? '' : ', not in step: ' + JSON.stringify(r.res.diverged || r.res.diffs && r.res.diffs[0]).slice(0, 200)));
}
fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
fs.writeFileSync(out, rows.map(r => JSON.stringify(r)).join('\n') + '\n');
console.log('wrote ' + out + ': ' + rows.length + ' stretches');
