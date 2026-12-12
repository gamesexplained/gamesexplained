'use strict';
// Long lockstep sessions: one player and two, keys and the Kempston joystick, rockets launched.
const { session } = require('./t-lockstep.js');
const { describe } = require('../../../../../kit/spectrum/lockstep.js');
const passes = +(process.argv[2] || 20000);
const runs = [
  { seed: 1 }, { seed: 2, menu: ['2'] }, { seed: 3, menu: ['4'] }, { seed: 4, menu: ['2', '4'] },
  { seed: 5, launch: 0, pause: true }, { seed: 6, menu: ['2'], launch: 0 }, { seed: 7, pause: true }, { seed: 8, menu: ['2'] },
];
let bad = 0;
for (const o of runs) {
  const t0 = Date.now();
  const { r, seen } = session(Object.assign({ passes, launch: 300 }, o));
  const d = describe(r);
  console.log(JSON.stringify(o), (Array.isArray(d) ? d.join('\n') : d), JSON.stringify(seen), ((Date.now() - t0) / 1000) + ' s');
  if (!r.ok) bad++;
}
process.exitCode = bad ? 1 : 0;
