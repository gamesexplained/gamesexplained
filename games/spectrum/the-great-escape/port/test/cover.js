'use strict';
// Which of the port's routines the lockstep sessions ran: every state in work/states (or those
// whose names hold the filter) for some passes with random input, and the start from the hand-over.
// Prints the routines no session called.  node port/test/cover.js [passes] [filter]
const fs = require('fs'), path = require('path');
const { run, randomInput } = require('./dev.js');
const { describe } = require(path.resolve(__dirname, '../../../../../kit/spectrum/lockstep.js'));
const passes = +(process.argv[2] || 200), filter = process.argv[3] || '';
const dir = path.join(__dirname, '../../work/states');
const seen = {};
let i = 0;
for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.json') && f.includes(filter)).sort()) {
  const r = run(path.join(dir, f), passes, randomInput(++i * 7919));
  for (const [k, v] of Object.entries(r.calls)) seen[k] = (seen[k] || 0) + v;
  console.log(f, r.r.ok ? 'identical' : describe(r.r).slice(0, 300));
}
const { port } = require('./dev.js');
const { P } = port();
const all = Object.keys(P).filter(k => typeof P[k] === 'function');
fs.writeFileSync('/tmp/ge/cover-' + (filter || 'all') + '.json', JSON.stringify(seen));
console.log('never called:', all.filter(k => !seen[k]).sort().join(' '));
