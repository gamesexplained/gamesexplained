'use strict';
// The rows the Play page's pacing is fitted on (scripts/fit-cost.js): the whole port beside the
// game (test/t-lockstep.js), in one of the battery's sessions (test/t-battery.js); one row for
// each stretch between two checkpoints. A row holds:
// - cycles: the game's T-states for the stretch, less its interrupts, less the turns of the wait
//   for the third frame (the port yields each turn's 32 T-states, estimate) and less the T-states
//   the port counted itself in the main program (T: the sound's start);
// - calls: the port's calls in the stretch, and its counts of the work inside them (P.N, src/core.js:
//   characters, rows, cells, scrolled bytes, cleared bytes, and each level routine an alien ran,
//   'l<level>_<address>', or the engine's steps between them, 'at<address>') as '#count';
// - polls: the bare yields (the pause, the keys being defined), whose turns the page's clock runs
//   for itself;
// - irq: the interrupts the game took in the stretch, n, their T-states t, the T-states the port
//   counted in them (T: the beeper's loops) and each slot routine they ran ('#stars' ...).
//   node time-stretches.js out.jsonl session [passes]
const fs = require('fs'), path = require('path');
const { session } = require('../test/t-lockstep.js');
const { SESSIONS } = require('../test/t-battery.js');

const [out, which, passArg] = process.argv.slice(2);
if (!out || !SESSIONS[which]) { console.log('usage: node time-stretches.js out.jsonl session [passes]   (sessions: ' + Object.keys(SESSIONS).join(' ') + ')'); process.exit(2); }
// the port's helpers, which are not routines of the game: the page does not cost them
const HELPERS = new Set(['irqByte', 'readR', 'readAt', 'store', 'w', 'setw', 'rd', 'wr', 'fill', 'copy', 'def', 'program', 'call', 'callPlain', 'in', 'out', 'ints', 'level_no', 'drop_powerup', 'de_after_score']);
const rows = [];
let lastT = 0, lastTirq = 0;
const o = Object.assign({ passes: 2500 }, SESSIONS[which]);
if (passArg) o.passes = +passArg;
o.timing = (s, P) => {
  const calls = {};
  for (const [k, v] of Object.entries(s.calls)) if (!HELPERS.has(k)) calls[k] = v;
  for (const [k, v] of Object.entries(P.N)) { if (v) calls['#' + k] = v; P.N[k] = 0; }
  const Tall = P.T - lastT, Tirq = P.Tirq - lastTirq;
  lastT = P.T; lastTirq = P.Tirq;
  const T = Tall - Tirq;
  const irq = { n: s.irqs, t: s.irqTstates, T: Tirq };
  for (const [k, v] of Object.entries(P.NI)) { if (v) irq['#' + k] = v; P.NI[k] = 0; }
  rows.push({ pass: s.pass, from: s.from, to: s.to, cycles: s.tstates - (s.estimate || 0) - T, T, calls, polls: s.polls, irq });
};
const t0 = Date.now();
const { r } = session(o);
fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
fs.writeFileSync(out, rows.map(x => JSON.stringify(x)).join('\n') + '\n');
console.log('session ' + which + ': ' + r.passes + ' passes' + (r.ok ? '' : ', NOT in step') + ', ' + rows.length + ' stretches, ' + Math.round((Date.now() - t0) / 1000) + ' s');
