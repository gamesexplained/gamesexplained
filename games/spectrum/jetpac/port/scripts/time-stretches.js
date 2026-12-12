'use strict';
// The rows the Play page's pacing is fitted on (scripts/fit-cost.js): the whole port beside the
// game (test/t-lockstep.js) from the hand-over at $61E5, through the menu, seeded play, rockets
// sent up, the pause and games' ends; one row for each stretch between two checkpoints. A row holds
// the game's T-states for the stretch less its interrupts and less the T-states the port counted
// itself (P.T: the beeper's loops and the delay loops, which the page times exactly), as cycles;
// those counted T-states as T; the port's calls in the stretch, and its counts of the work inside
// them (P.N, src/core.js) as '#count'; its bare yields (polls: the pause, whose turns the page's
// clock runs for itself); and the interrupts the game took in it, irq: { n, t }. The last line
// holds the interrupt's own T-states, as their median.
//   node time-stretches.js out.jsonl [passes] [seed] [menu keys, e.g. 2,4] [launch] [pause]
//   node time-stretches.js --session n      one of SESSIONS, into ../work/rows/s<n>.jsonl
// cost.json was fitted on sessions 1 to 6 and tested on 7 and 8 (README.md).
const fs = require('fs'), path = require('path');
const { session } = require('../test/t-lockstep.js');

// 6,000 passes each: one and two players (2 at the menu), the keys and the Kempston stick (4),
// rockets sent up every launch passes (0: none), and the pause
const SESSIONS = {
  1: { seed: 11, launch: 300 }, 2: { seed: 12, menu: '2', launch: 300 }, 3: { seed: 13, menu: '4', launch: 300, pause: true },
  4: { seed: 14, launch: 0 }, 5: { seed: 15, menu: '2,4', launch: 200, pause: true }, 6: { seed: 16, menu: '2', launch: 200 },
  7: { seed: 17, launch: 300, pause: true }, 8: { seed: 18, menu: '4', launch: 0 },
};
let argv = process.argv.slice(2);
if (argv[0] === '--session') {
  const n = argv[1], o = SESSIONS[n];
  if (!o) { console.log('no session ' + n + ': 1 to 8'); process.exit(2); }
  argv = [path.join(__dirname, '../../work/rows/s' + n + '.jsonl'), 6000, o.seed, o.menu || '', o.launch, o.pause ? 'pause' : ''];
  fs.mkdirSync(path.dirname(argv[0]), { recursive: true });
}
const out = argv[0], passes = +(argv[1] || 3000), seed = +(argv[2] || 1);
const menu = argv[3] ? String(argv[3]).split(',') : undefined;
const launch = argv[4] !== undefined && argv[4] !== '' ? +argv[4] : 300, pause = argv[5] === 'pause';
if (!out) { console.log('usage: node time-stretches.js out.jsonl [passes] [seed] [menu keys] [launch] [pause] | --session n'); process.exit(2); }
// the port's helpers, which are not routines of the game: the page does not cost them, and the
// delay loops, which P.T counts
const HELPERS = new Set(['irqByte', 'readR', 'store', 'w', 'setw', 'jump', 'def', 'program', 'delay', 'frames_irq']);
const rows = [], irqs = [];
let lastT = 0;
const { r } = session({ seed, passes, menu, launch, pause, timing: (s, P) => {
  const calls = {};
  for (const [k, v] of Object.entries(s.calls)) if (!HELPERS.has(k)) calls[k] = v;
  for (const [k, v] of Object.entries(P.N)) { if (v) calls['#' + k] = v; P.N[k] = 0; }
  const T = P.T - lastT; lastT = P.T;
  rows.push({ pass: s.pass, from: s.from, to: s.to, cycles: s.tstates - s.estimate - T, T, calls, polls: s.polls, irq: { n: s.irqs, t: s.irqTstates } });
  if (s.irqs) irqs.push(s.irqTstates / s.irqs);
} });
console.log('seed ' + seed + ': ' + r.passes + ' passes' + (r.ok ? '' : ', not in step: ' + JSON.stringify(r.diverged || r.diffs[0]).slice(0, 200)));
const median = a => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
fs.writeFileSync(out, rows.map(x => JSON.stringify(x)).join('\n') + '\n' + JSON.stringify({ summary: true, irq: Math.round(median(irqs)) }) + '\n');
console.log('wrote ' + out + ': ' + rows.length + ' stretches; the interrupt ' + Math.round(median(irqs)) + ' T-states');
