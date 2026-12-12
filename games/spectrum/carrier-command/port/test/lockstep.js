'use strict';
// The whole port beside the game, pass by pass (kit/spectrum/lockstep.js): from the moments of
// play in work/states, with the sessions' input given pass by pass. The game runs on the 128
// (lib.js); routines the port has not written are the game's own code (standin.js).
//   node lockstep.js [passes] [state name filter] [seed]
const path = require('path');
const lib = require('./lib.js');
const { Lockstep, describe } = require(path.join(lib.ROOT, 'kit/spectrum/lockstep.js'));
const standin = require('./standin.js');
const { loadPort } = require('./port.js');
const { player } = require('./sessions.js');

const IRQ_BYTES = [0xB733, 0xB734, 0xB756, 0xB93B, 0xB93C, 0xB950, 0xB951, 0xB952, 0xB953, 0xB955];
// the main program's stack, $8000 down; the interrupt's own, $8585 down
const STACK = [0x7E00, 0x7FFF];
// bytes the port does not keep the game's way: the stack pointer the interrupt saves in its own
// LD SP at $8703, the interrupt's stack, and the registers the far call ($8A02) and the call with
// the pointer hidden ($8A4A) write into their own LD instructions; the stack pointers saved in LD SP
// instructions by the routines that copy or fill memory with POP and PUSH (wait_frame's at $A683;
// bank 0's at $D651, $E4E1, $F533, $FB65 and $FE41; bank 6's at $F52B)
const SP_SAVES0 = [[0xD652, 0xD653], [0xE4E2, 0xE4E3], [0xF534, 0xF535], [0xFB66, 0xFB67], [0xFE42, 0xFE43]];
const IGNORE = [[0x8704, 0x8705], [0x8540, 0x8584], [0x8A3F, 0x8A48], [0x8A66, 0x8A6A], [0xA684, 0xA685]].concat(SP_SAVES0);
const IGNORE_BANKS = { 0: SP_SAVES0, 6: [[0xF52C, 0xF52D]] };
// the LD A,R the game's random numbers start from
const READS_R = [0xA87C, 0xC00B];

function run(o) {
  const CC = loadPort();
  const m = lib.restore(lib.readState(o.state));
  const P = CC.makePort(new Uint8Array(65536), {});
  standin.install(P);
  if (o.left) P.standInPCs = o.left;
  if (o.onPort) o.onPort(P, m);
  const ls = new Lockstep({ machine: m, port: P, program: P => P.program(), checkpoints: P.CHECKPOINTS,
    irqs: { 0x8585: 'interrupt' }, irqBytes: IRQ_BYTES, chips: ['border', 'paging', 'ay'], stack: STACK,
    ignore: IGNORE.concat(o.ignore || []), ignoreBanks: IGNORE_BANKS, readsR: READS_R, maxFrames: o.maxFrames || 4000, timing: o.timing });
  const input = player(lib.makeRnd(o.seed || 1));
  // a pass that goes on (the pause icon, which waits for fire with the interrupts off) has its
  // input changed every 25 frames after the first 50, as a player would
  let begun = 0, pass = 0;
  const res = ls.run({ passes: o.passes || 50, stopOnDiff: o.stopOnDiff !== false,
    onPass: o.onPass || ((n, mm) => { begun = mm.frames; pass = n; input(n, mm); }),
    onFrame: o.onFrame || (o.onPass ? null : (f, mm) => { const k = f - begun; if (k >= 50 && k % 25 === 0) input(pass, mm); }) });
  return { res, ls, m, P };
}

if (require.main === module) {
  const passes = +(process.argv[2] || 50), filter = process.argv[3] || '', seed = +(process.argv[4] || 1);
  // a moment saved in the middle of a pass (a session that stopped in the front end) is no place to
  // start
  const list = lib.states(filter).filter(f => {
    if (lib.restore(lib.readState(f)).cpu.pc === lib.PASS_AT) return true;
    console.log(f + ': in the middle of a pass, left out');
    return false;
  });
  // LEFT=file: the instructions run as the game's code, by the routine they stood in for, saved
  const left = process.env.LEFT ? new Set() : null;
  let ok = 0, n = 0;
  for (const f of list) {
    n++;
    let out;
    const t = Date.now();
    try { out = run({ state: f, passes, seed, left }); } catch (e) { console.log(f + ': ' + (e.stack || e.message).split('\n').slice(0, 8).join('\n  ')); continue; }
    const used = [...out.P.standInsUsed];
    console.log(f + ' (' + (Date.now() - t) + ' ms, ' + used.length + ' stood in): ' + describe(out.res).split('\n').join('\n  '));
    if (out.res.ok) ok++;
  }
  console.log(ok + '/' + n + ' runs in step');
  if (left) require('fs').writeFileSync(process.env.LEFT, JSON.stringify([...left]));
  process.exitCode = ok === n ? 0 : 1;
}

module.exports = { run, IRQ_BYTES, STACK, IGNORE, IGNORE_BANKS, READS_R };
