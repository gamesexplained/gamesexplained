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
//   counted in them (T: the beeper's loops) and each slot routine they ran ('#stars' ...);
// - self: each routine's own T-states in the stretch, measured on the game's code, and left, those
//   of no routine (kit/cpu/profile.js).
//   node time-stretches.js out.jsonl session [passes]
const fs = require('fs'), path = require('path');
const { session } = require('../test/t-lockstep.js');
const { SESSIONS } = require('../test/t-battery.js');
const lib = require('../test/lib.js');
const { Profiler, routines } = require(path.join(lib.ROOT, 'kit/cpu/profile.js'));

const [out, which, passArg] = process.argv.slice(2);
if (!out || !SESSIONS[which]) { console.log('usage: node time-stretches.js out.jsonl session [passes]   (sessions: ' + Object.keys(SESSIONS).join(' ') + ')'); process.exit(2); }
// the port's helpers, which are not routines of the game: the page does not cost them
const HELPERS = new Set(['irqByte', 'readR', 'readAt', 'store', 'w', 'setw', 'rd', 'wr', 'fill', 'copy', 'def', 'program', 'call', 'callPlain', 'in', 'out', 'ints', 'level_no', 'drop_powerup', 'de_after_score', 'count']);
const rows = [];
let lastT = 0, lastTirq = 0;
const o = Object.assign({ passes: 2500 }, SESSIONS[which]);
if (passArg) o.passes = +passArg;
// Each routine's own T-states, measured on the game's code (kit/cpu/profile.js, self): the port's
// routines by their addresses (P.CODE) and the steps of an alien's moves (P.ENGINE_ALIEN, '#at...');
// in the level's code, the step the alien interpreter last entered ('#l<level>_...', as P.N counts
// them). The wait for the frame counter ($868C-$8692) and a HALT are left out: the page's clock runs
// them for itself. The interrupt is the IM 2 handler from its entry until its return.
const LEVEL = [0xC4AE, 0xF859], WAIT = [0x868C, 0x8692];
let prof = null;
o.setup = (m, P) => {
  const pairs = Object.entries(P.CODE).map(([a, n]) => [+a, n]);
  for (const a of Object.keys(P.ENGINE_ALIEN)) pairs.push([+a, '#at' + (+a).toString(16)]);
  const owned = Object.keys(P).filter(k => typeof P[k] === 'function').concat(pairs.map(p => p[1]));
  const cpu = m.cpu;
  let irqSP = -1;
  const own = m.interrupt;
  m.interrupt = function (...a) { const r = own.apply(this, a); if (cpu.pc === 0xBE23 || irqSP < 0) irqSP = cpu.sp; return r; };
  const inInterrupt = () => { if (irqSP >= 0 && cpu.sp > irqSP) irqSP = -1; return irqSP >= 0; };
  let step = null;
  const place = c => {
    if (c.halted) return null;
    const pc = c.pc;
    if (pc >= WAIT[0] && pc <= WAIT[1]) return null;
    if (pc >= LEVEL[0] && pc <= LEVEL[1]) {
      const lv = m.ram[0x719C] - 0x30, L = P.LEVELS[lv];
      if (L && L[pc]) step = '#l' + lv + '_' + pc.toString(16);
      return step || undefined;
    }
    return undefined;
  };
  prof = new Profiler({ cpu, inInterrupt, routines: routines(pairs), owned, place });
};
o.timing = (s, P) => {
  const calls = {};
  for (const [k, v] of Object.entries(s.calls)) if (!HELPERS.has(k)) calls[k] = v;
  for (const [k, v] of Object.entries(P.N)) { if (v) calls['#' + k] = v; P.N[k] = 0; }
  const Tall = P.T - lastT, Tirq = P.Tirq - lastTirq;
  lastT = P.T; lastTirq = P.Tirq;
  const T = Tall - Tirq;
  const irq = { n: s.irqs, t: s.irqTstates, T: Tirq };
  for (const [k, v] of Object.entries(P.NI)) { if (v) irq['#' + k] = v; P.NI[k] = 0; }
  const p = prof.take();
  rows.push({ pass: s.pass, from: s.from, to: s.to, cycles: s.tstates - (s.estimate || 0) - T, T, calls, polls: s.polls, irq, self: p.self, left: p.left });
};
const t0 = Date.now();
const { r } = session(o);
fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
fs.writeFileSync(out, rows.map(x => JSON.stringify(x)).join('\n') + '\n');
console.log('session ' + which + ': ' + r.passes + ' passes' + (r.ok ? '' : ', NOT in step') + ', ' + rows.length + ' stretches, ' + Math.round((Date.now() - t0) / 1000) + ' s');
