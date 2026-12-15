'use strict';
// The rows the Play page's pacing is fitted on (scripts/fit-cost.js): the whole port beside the
// game (test/t-lockstep.js) from the hand-over at $6908, through the options screen and seeded play
// by a player who goes through doors (test/lib.js, explorer), some from the street doors of rooms
// of each kind; one row for each stretch between two checkpoints. A row holds the game's T-states
// for the stretch less its interrupts, less the T-states the port yields itself ({ tstates }: the
// waits for the next frame, which the page's clock runs for itself) and less those it counts itself
// (P.T: the beeper's loops, which the page times exactly), as cycles; those counted as T; the port's
// calls in the stretch, and its counts of the work inside them (P.N, src/core.js) as '#count'; its
// bare yields (polls); and the interrupts the game took in it, irq: { n, t }. The last line holds
// the interrupt's own T-states, as their median.
//   node time-stretches.js out.jsonl [passes] [seed | tape] [room]
//   node time-stretches.js --session n      one of SESSIONS, into ../work/rows/s<n>.jsonl
const fs = require('fs'), path = require('path');
const { session } = require('../test/t-lockstep.js');
const DOORS = require('../test/doors.json');

// 3,000 passes each: the streets, a shop, a buyer, the gaming house, the bank, a shelf room, a
// four-shelf room, a portal, the pearl room and a locked house; and 13, a game saved to tape and
// restored (test/t-tape.js), 300 passes
const SESSIONS = {
  1: { seed: 11 }, 2: { seed: 12, room: 10 }, 3: { seed: 13, room: 5 }, 4: { seed: 14, room: 41 },
  5: { seed: 15, room: 43 }, 6: { seed: 16, room: 38 }, 7: { seed: 17, room: 19 }, 8: { seed: 18, room: 46 },
  9: { seed: 19, room: 97 }, 10: { seed: 2, room: 76 }, 11: { seed: 21 }, 12: { seed: 22, room: 13 },
  13: { tape: true },
};
let argv = process.argv.slice(2);
if (argv[0] === '--session') {
  const n = argv[1], o = SESSIONS[n];
  if (!o) { console.log('no session ' + n + ': 1 to ' + Object.keys(SESSIONS).length); process.exit(2); }
  argv = [path.join(__dirname, '../../work/rows/s' + n + '.jsonl'), o.tape ? 300 : 3000, o.tape ? 'tape' : o.seed, o.room === undefined ? '' : o.room];
  fs.mkdirSync(path.dirname(argv[0]), { recursive: true });
}
const out = argv[0], passes = +(argv[1] || 3000), tape = argv[2] === 'tape', seed = tape ? 0 : +(argv[2] || 1);
const start = argv[3] !== undefined && argv[3] !== '' ? DOORS[argv[3]] : undefined;
if (!out) { console.log('usage: node time-stretches.js out.jsonl [passes] [seed | tape] [room] | --session n'); process.exit(2); }
// the port's helpers, which are not routines of the game: the page does not cost them
const HELPERS = new Set(['irqByte', 'store', 'w', 'setw', 'def', 'program', 'callAt', 'callFn', 'daa', 'count', 'MASK_INT', 'KEYBOARD']);
const rows = [], irqs = [];
let lastT = 0;
const timing = (s, P) => {
  const calls = {};
  for (const [k, v] of Object.entries(s.calls)) if (!HELPERS.has(k)) calls[k] = v;
  for (const [k, v] of Object.entries(P.N)) { if (v) calls['#' + k] = v; P.N[k] = 0; }
  const T = (P.T || 0) - lastT; lastT = P.T || 0;
  rows.push({ pass: s.pass, from: s.from, to: s.to, halt: s.halt || undefined, cycles: s.tstates - s.estimate - T, T, calls, polls: s.polls, irq: { n: s.irqs, t: s.irqTstates } });
  if (s.irqs) irqs.push(s.irqTstates / s.irqs);
};
const { r } = tape ? require('../test/t-tape.js').run(passes, { timing }) : session({ seed, passes, start, timing });
console.log((tape ? 'the tape' : 'seed ' + seed) + ': ' + r.passes + ' passes' + (r.ok ? '' : ', not in step: ' + JSON.stringify(r.diverged || r.diffs[0]).slice(0, 200)));
const median = a => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
fs.writeFileSync(out, rows.map(x => JSON.stringify(x)).join('\n') + '\n' + JSON.stringify({ summary: true, irq: Math.round(median(irqs)) }) + '\n');
console.log('wrote ' + out + ': ' + rows.length + ' stretches; the interrupt ' + Math.round(median(irqs)) + ' T-states');
