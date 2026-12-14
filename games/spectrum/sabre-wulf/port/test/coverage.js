'use strict';
// Which of the port's routines the lockstep sessions call: every scenario of test/lockstep.js on
// the seeds given, and the routines of the listing (P.CODE) that none of them reached.
//   node coverage.js [seeds, default 1] [scenario,...]
const { run, SCENARIOS } = require('./lockstep.js');
const { describe } = require(require('path').join(require('./lib.js').ROOT, 'kit/spectrum/lockstep.js'));
// seeds: a count (1 to n) or a list; with SEEN=file the counts are added to the file's and kept there
const sa = process.argv[2] || '1', seedList = sa.includes(',') ? sa.split(',').map(Number) : Array.from({ length: +sa }, (_, i) => i + 1);
const only = process.argv[3] ? process.argv[3].split(',') : Object.keys(SCENARIOS);
const fs = require('fs'), SEEN = process.env.SEEN;
const seen = SEEN && fs.existsSync(SEEN) ? JSON.parse(fs.readFileSync(SEEN, 'utf8')) : {};
let P = null, bad = 0;
for (const name of only) for (const seed of seedList) {
  const t = Date.now();
  const out = run({ scenario: name, seed, progress: +(process.env.PROGRESS || 0), onPort: p => { P = p; }, timing: s => { for (const [k, v] of Object.entries(s.calls)) seen[k] = (seen[k] || 0) + v; } });
  if (!out.res.ok) bad++;
  console.log(name + ' ' + seed + ' (' + (Date.now() - t) + ' ms): ' + describe(out.res).split('\n').join('\n  ') + (out.log.length ? '\n  ' + out.log.join(', ') : ''));
}
if (SEEN) fs.writeFileSync(SEEN, JSON.stringify(seen));
const never = Object.entries(P.CODE).filter(([a, n]) => !seen[n]).map(([a, n]) => n + ' $' + (+a).toString(16).toUpperCase());
console.log(Object.keys(P.CODE).length + ' routines; never called: ' + never.length + (never.length ? '\n  ' + never.join(', ') : ''));
process.exitCode = bad ? 1 : 0;
