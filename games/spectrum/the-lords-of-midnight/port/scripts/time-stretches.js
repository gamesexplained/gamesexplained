'use strict';
// The rows the Play page's pacing comes from (scripts/fit-cost.js): the whole port beside the game
// (test/lockstep.js) with the sessions' player (test/sessions.js), one row for each stretch between
// two checkpoints (the reads of the keyboard, and look). Each row is the lockstep's timing (the
// game's T-states with its interrupts' taken out, the port's calls of each routine) and what
// kit/cpu/profile.js measured on the game in the stretch: each routine's own T-states (self), how
// often the game entered it, and the interrupts' T-states.
//   node time-stretches.js out.jsonl [passes] [state filter, "boot", or "scenario:<name>"] [seed] [night weight]
// scenario:<name> starts from the hand-over edited as test/scenarios.js's scenario of that name.
const fs = require('fs'), path = require('path');
const lib = require('../test/lib.js');
const { run } = require('../test/lockstep.js');
const { player, caller } = require('../test/sessions.js');
const { Profiler, routines } = require(path.join(lib.ROOT, 'kit/cpu/profile.js'));

const out = process.argv[2], passes = +(process.argv[3] || 300), filter = process.argv[4] || 'boot';
const seed = +(process.argv[5] || 1), night = +(process.argv[6] || 6);
if (!out) { console.log('usage: node time-stretches.js out.jsonl [passes] [state filter, or "boot"] [seed] [night weight]'); process.exit(2); }

// The routines: the listing's labels, and the ROM's the game calls in its main program (COPY-BUFF
// and those it calls, which the port's copy_buff does). The ROM's interrupt (MASK-INT and the
// keyboard) is the interrupt's.
const TABLE = routines([path.join(lib.GAME, 'listing.json'),
  [[0x0DD9, 'rom_cl_set'], [0x0ECD, 'copy_buff'], [0x0EDF, 'rom_clear_prb'], [0x0EF4, 'rom_copy_line']]]);
const inIrq = pc => (pc >= 0x0038 && pc < 0x0053) || (pc >= 0x028E && pc < 0x03B5);
// The loops that wait for a key inside a routine (the dawn's G, ENTER for a save, G or J, D after a
// failed load or the end of the war): their turns are get_key's, which the port calls once a turn,
// not the routine's, which it calls once
const WAIT_LOOPS = [[0x6268, 0x626F], [0x60F8, 0x60FF], [0x611F, 0x612D], [0x613D, 0x614B], [0x615E, 0x6167], [0x8FCB, 0x8FD2]];
const place = cpu => (WAIT_LOOPS.some(([a, b]) => cpu.pc >= a && cpu.pc < b) ? 'get_key' : undefined);
// routines the port does inside their callers, never calling them by name: their cycles are the
// callers'
const INLINED = new Set(['pixel_address', 'lord_address', 'line_address', 'view_offset']);

const scen = filter.startsWith('scenario:') ? filter.slice(9) : null;
const list = filter === 'boot' || scen ? [null] : lib.states(filter);
// the rows run to millions (a stretch for each look at the keyboard): written as they come
const fd = fs.openSync(out, 'w');
let rowCount = 0;
for (const state of list) {
  let prof = null;
  const o = run({ state, timing: s => { fs.writeSync(fd, JSON.stringify(Object.assign({ state: state || filter, seed }, s, prof ? prof.take() : {})) + '\n'); rowCount++; } });
  if (scen) {
    const { SCENARIOS } = require('../test/scenarios.js');
    const bytes = o.m.ram.slice(0x676E, 0x676E + 0x1892);
    o.m.tape.block = { flag: 0xFF, bytes: bytes.slice() };
    o.P.io.tape.block = { flag: 0xFF, bytes: bytes.slice() };
    SCENARIOS[scen](o.m.ram); SCENARIOS[scen](o.P.M);
  }
  prof = new Profiler({ machine: o.m, routines: TABLE, owned: Object.keys(o.P).filter(k => typeof o.P[k] === 'function' && !INLINED.has(k)), place, inInterrupt: () => inIrq(o.m.cpu.pc) });
  const pl = player(lib.makeRnd(seed), { saves: true, night });
  const t = Date.now();
  const res = o.ls.run({ passes, stopOnDiff: true,
    onFrame: (fr, mm, l) => { if (mm.cpu.pc === lib.GET_KEY) pl.wait = caller(mm); pl.frame(fr, mm); if (pl.over) l.stopped = true; } });
  prof.detach();
  console.log((state || filter) + ' seed ' + seed + ': ' + res.passes + ' passes, ' + (res.ok ? 'identical' : 'DIFFERENT') + ', ' + rowCount + ' rows (' + (Date.now() - t) + ' ms)');
}
fs.closeSync(fd);
