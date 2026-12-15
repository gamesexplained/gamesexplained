'use strict';
// Saving and restoring a game, the port in lockstep with the game (kit/spectrum/lockstep.js). The
// game's tape goes through the ROM's SA-BYTES ($04C6) and LD-BYTES ($0562), which the machine
// here traps: each block it saves is kept, and a load is given the next kept block with the flag
// it asks for, as a tape played back would. The port's own tape (P.io.tape) does the same. The
// player plays a while, saves as version A, plays on, restores, and plays again; memory is compared
// at every tick, and the two tapes at the end.
const path = require('path');
const lib = require('./lib.js');
const { loadPort } = require('./port.js');
const { Lockstep, describe } = require(path.join(lib.ROOT, 'kit', 'spectrum', 'lockstep.js'));
const { CHECKPOINTS, STACK, IGNORE } = require('./t-lockstep.js');

function tape(name) {
  const blocks = [], loaded = [];
  let at = 0;
  return {
    blocks, loaded,
    save(b) { blocks.push({ flag: b.flag, bytes: Array.from(b.bytes) }); },
    // the next block with this flag, from where the last load stopped, going round once; a peek
    // leaves the tape where it was
    load(flag, n, peek) {
      for (let k = 0; k < blocks.length; k++) {
        const b = blocks[(at + k) % blocks.length];
        if (b.flag === flag && b.bytes.length >= n) {
          if (!peek) { at = (at + k + 1) % blocks.length; loaded.push(flag + ':' + n); }
          return b;
        }
      }
      return null;
    },
  };
}
// the game's side: the ROM's two routines answered at once from a tape. The lockstep's copy of
// the machine, run on ahead (lookahead), plays the same tape without moving it on or adding to it
function trapTape(m, t) {
  m.hooks[0x04C6] = mm => {
    const c = mm.cpu, de = c.d << 8 | c.e;
    if (!mm.lookahead) t.save({ flag: c.a, bytes: mm.ram.slice(c.ix, c.ix + de) });
    c.f |= 1; mm.ret(); return false;
  };
  m.hooks[0x0562] = mm => {
    const c = mm.cpu, de = c.d << 8 | c.e;
    const b = t.load(c.a_, de, mm.lookahead);
    if (b) { for (let i = 0; i < de; i++) mm.ram[(c.ix + i) & 0xFFFF] = b.bytes[i]; c.f |= 1; } else c.f &= 0xFE;
    mm.ret(); return false;
  };
}

// frame: keys held from then on. The waits at the options screen are kept short: each frame of a
// polling loop is a thousand or more turns for the lockstep
const SCRIPT = [
  [40, ['1']], [44, []], [60, ['X']], [400, ['A']], [410, ['X']], [700, []],
  [720, ['6']], [724, []], [730, ['2']], [734, []], [740, ['A']], [744, []], [750, ['P']], [754, []],
  [810, ['1']], [814, []], [830, ['Z']], [1100, ['S']], [1110, ['Z']], [1300, []],
  [1320, ['6']], [1324, []], [1330, ['3']], [1334, []], [1340, ['A']], [1344, []],
  [1360, ['1']], [1364, []], [1380, ['X']], [1800, []],
];
// o.makePort: the port to run (the page's, in ../test_play.js), by default port/src's; o.timing, as
// t-lockstep.js's session takes it (scripts/time-stretches.js)
function run(passes = 700, o = {}) {
  const m = lib.boot({ sna: o.sna });
  const P = o.makePort ? o.makePort(new Uint8Array(65536), {}) : loadPort(new Uint8Array(65536), {});
  const tm = tape('game'), tp = tape('port');
  trapTape(m, tm);
  P.io.tape = tp;
  const ls = new Lockstep({
    machine: m, port: P, program: P => P.program(), entry: lib.ENTRY, passAt: lib.PASS_AT,
    checkpoints: CHECKPOINTS, halts: [0xB025, 0xB0A0],
    irqs: { 0x0038: P.MASK_INT }, irqBytes: [0x5C78, 0x5C79, 0x5C08, 0x5C3B],
    stack: STACK, ignore: IGNORE, maxFrames: 4000,
    timing: o.timing ? st => o.timing(st, P) : undefined,
  });
  let k = 0;
  const r = ls.run({ passes, onFrame: (f, mm) => {
    if (process.env.TRACE && (f % 100 === 0 || (f > 715 && f < 830))) console.log('frame', f, 'pc', mm.cpu.pc.toString(16), 'passes', ls.passes);
    while (k < SCRIPT.length && SCRIPT[k][0] <= f) { mm.releaseAll(); for (const key of SCRIPT[k][1]) mm.press(key); k++; }
  } });
  const same = JSON.stringify(tm.blocks) === JSON.stringify(tp.blocks);
  return { r, tm, tp, same, m };
}
module.exports = { run, trapTape, tape };
if (require.main === module) {
  const { r, tm, tp, same, m } = run(+(process.argv[2] || 300));
  const d = describe(r);
  console.log(Array.isArray(d) ? d.join('\n') : d);
  console.log('frames', m.frames, 'blocks saved', tm.blocks.map(b => b.flag + ':' + b.bytes.length).join(' '),
    'loaded', tm.loaded.join(' '), same ? 'tapes the same' : 'TAPES DIFFER');
  const loads = JSON.stringify(tm.loaded) === JSON.stringify(['0:17', '255:2732']) && JSON.stringify(tp.loaded) === JSON.stringify(tm.loaded);
  process.exitCode = r.ok && same && tm.blocks.length === 2 && loads ? 0 : 1;
}
