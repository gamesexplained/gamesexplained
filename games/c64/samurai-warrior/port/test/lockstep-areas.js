'use strict';
// lockstep.js with the areas' group (src/g-areas.js) the only one ported beside the main program
// and the sound: every other group's routines are the game's own code (standin.js), so that a
// difference this run finds is the areas' while the other groups are being written.
//   node port/test/lockstep-areas.js [passes, default 600] [state name filter, or "cold"] [seed]
// ONLY=main,sound runs it with the areas' group left out too, for a baseline to set the run beside,
// and ONLY=all with every group; RESYNC=1 goes on past a pass that differs (the lockstep's
// stopOnDiff: false).
const lib = require('./lib.js');
const { describe } = require(require('path').join(lib.REPO, 'kit/c64/lockstep.js'));
const { loadPort } = require('./port.js');
const ONLY = process.env.ONLY === 'all' ? null : (process.env.ONLY || 'main,sound,areas').split(',');
const SW = loadPort();
const make = SW.makePort;
SW.makePort = (M, io, opts = {}) => make(M, io, ONLY ? Object.assign({ only: ONLY }, opts) : opts);
const { run } = require('./lockstep.js');
if (require.main === module) {
  const passes = +(process.argv[2] || 600), filter = process.argv[3] || '', seed = +(process.argv[4] || 1);
  const list = filter === 'cold' ? ['cold'] : lib.states(filter);
  let ok = 0, n = 0;
  for (const f of list) {
    n++;
    let out;
    try { out = run({ state: f, passes, seed, stopOnDiff: !process.env.RESYNC }); } catch (e) { console.log(f + ': ' + (e.stack || e.message).split('\n').slice(0, 6).join('\n  ')); continue; }
    console.log(f + ': ' + describe(out.res).split('\n').join('\n  '));
    if (out.res.ok) ok++;
  }
  console.log(ok + '/' + n + ' moments in step, with ' + (ONLY ? ONLY.join(', ') : 'every group') + ' ported');
  process.exitCode = ok === n ? 0 : 1;
}
