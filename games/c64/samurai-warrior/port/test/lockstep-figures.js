'use strict';
// The lockstep (lockstep.js) run for the figures' group: which of the figures' commands and tests
// the moments reached, and with --alone the figures' routines checked with the game's own code
// standing in for every other group but the main program's and the sound's, to tell a difference of
// theirs from one of the figures'.
//   node port/test/lockstep-figures.js [passes] [state filter, or "cold"] [--alone] [seed]
const lib = require('./lib.js');
const standin = require('./standin.js');
const { loadPort } = require('./port.js');
const { run } = require('./lockstep.js');
const { describe } = require(require('path').join(lib.REPO, 'kit/c64/lockstep.js'));

const args = process.argv.slice(2), alone = args.includes('--alone');
const [passes = 400, filter = '', seed = 1] = args.filter(a => a !== '--alone');
const SW = loadPort();
// the routines the main program, the sound and the figures write
const OWN = new Set(Object.keys(SW.makePort(new Uint8Array(65536), {}, { only: ['main', 'sound', 'figures'] })));
const onPort = P => {
  if (!alone) return;
  const labels = standin.labels();
  for (const k of Object.keys(P)) if (labels.has(k) && typeof P[k] === 'function' && !OWN.has(k)) delete P[k];
  standin.install(P, SW.IRQ_BYTES);
};
const reached = new Map();
// the turns of a polling loop in the figures' steps: cmd_face's wait for line $B3
let waits = 0, turns = 0;
const timing = st => {
  if (st.from === 0x387B && st.polls) { waits++; turns += st.polls; }
  for (const [k, n] of Object.entries(st.calls || {})) if (/^cmd_|_test$|^distance_band$|^stage_get$|^fig_settle$|^health_regain$|^controls_changed$|^fire_released$/.test(k)) reached.set(k, (reached.get(k) || 0) + n);
};
const list = filter === 'cold' ? ['cold'] : lib.states(filter);
let ok = 0;
for (const f of list) {
  let out;
  try { out = run({ state: f, passes: +passes, seed: +seed, onPort, timing }); } catch (e) { console.log(f + ': ' + (e.stack || e.message).split('\n').slice(0, 6).join('\n  ')); continue; }
  const used = [...out.P.standInsUsed].filter(n => OWN.has(n));
  console.log(f + (used.length ? ' (the game\'s code stood in for ' + used.join(' ') + ')' : '') + ': ' + describe(out.res).split('\n').join('\n  '));
  if (out.res.ok && !used.length) ok++;
}
console.log(ok + '/' + list.length + ' moments in step' + (alone ? ', the figures\' routines with the game\'s code for the other groups' : ''));
const names = [...reached.keys()].sort();
console.log('figure steps that waited for the raster: ' + waits + ', ' + turns + ' lines in all');
console.log('reached (' + names.length + '): ' + names.map(n => n + ' ' + reached.get(n)).join(', '));
process.exitCode = ok === list.length ? 0 : 1;
