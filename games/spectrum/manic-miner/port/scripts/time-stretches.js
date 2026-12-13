'use strict';
// The rows the Play page's pacing is fitted on (fit-cost.js): the whole port beside the game in the
// lockstep, through the sessions of test/sessions.js, one row for each stretch between two
// checkpoints. A row holds the game's T-states for the stretch less those the port counts itself
// (P.T: the loops that time a sound or a wait, which the page's clock runs exactly), the port's
// calls in the stretch, and its counts of the work inside them (P.N) as '#count'. A stretch with a
// turn of the pause's wait in it (polls) is kept, marked, and left out of the fit: the page's clock
// runs those turns a line at a time for itself.
//   node time-stretches.js out.jsonl session [passes]
const fs = require('fs');
const { run } = require('../test/sessions.js');

const [out, name, passes] = process.argv.slice(2);
if (!out || !name) { console.log('usage: node time-stretches.js out.jsonl session [passes]'); process.exit(2); }
const rows = [];
let port = null, T0 = 0;
const { r } = run(name, {
  passes: passes ? +passes : 0,
  wrap: P => { port = P; },
  timing: s => {
    const calls = {};
    for (const [k, v] of Object.entries(s.calls)) if (k !== 'program') calls[k] = v;
    for (const [k, v] of Object.entries(port.N)) { if (v) calls['#' + k] = v; port.N[k] = 0; }
    const loopT = port.T - T0;
    T0 = port.T;
    rows.push({ pass: s.pass, from: s.from, to: s.to, cycles: s.tstates - loopT, loopT, calls, polls: s.polls });
  },
});
fs.writeFileSync(out, rows.map(x => JSON.stringify(x)).join('\n') + '\n');
console.log(name + ': ' + r.passes + ' passes, ' + (r.ok ? 'identical' : 'not in step') + '; wrote ' + out + ': ' + rows.length + ' stretches');
