'use strict';
// The whole port beside the game, pass by pass (kit/spectrum/lockstep.js): from the hand-over or
// from the moments of play in work/states (each saved where look begins, $6283), with the input of
// sessions.js's player. The game runs on the 48K machine of lib.js, the ROM's frame interrupt
// included, which the port runs as mask_int (src/g-rom.js).
//   node lockstep.js [passes] [state filter, or "boot"] [seed] [nights weight]
const path = require('path');
const lib = require('./lib.js');
const { Lockstep, describe } = require(path.join(lib.ROOT, 'kit/spectrum/lockstep.js'));
const { loadPort } = require('./port.js');
const { player, caller } = require('./sessions.js');

// Every read of the keyboard (get_key) is a checkpoint, and so is look, where a pass begins.
const CHECKPOINTS = [lib.GET_KEY, lib.PASS_AT];
// The game's stack, inside the system variables from $5C35 down (the loader's); the sessions
// measured it no lower than $5C13.
const STACK = [0x5C0B, 0x5C34];
// What the interrupt writes and the main program reads: LAST-K, and FRAMES, which random adds to
// its pointer. random's LD A,R and its ADD A,(HL), whose byte can be anywhere, the stack included.
const IRQ_BYTES = [0x5C08, 0x5C78, 0x5C79];
const READS_R = [0xFDA1], READS_AT = [0xFDA3];
// random's ADD A,(HL) reads those bytes too when its pointer passes them: that read is readsAt's,
// not the interrupt's bytes' (the program counter is past it, at $FDA4)
const IRQ_READ = cpu => cpu.pc !== 0xFDA4;

function run(o) {
  const LOM = loadPort();
  const boot = !o.state;
  const m = boot ? lib.boot() : lib.restore(lib.readState(o.state));
  const P = LOM.makePort(new Uint8Array(65536), { tape: lib.Tape.from(m.tape.save_()) });
  const ls = new Lockstep({ machine: m, port: P,
    program: p => (boot ? p.run('start') : p.run('look')),
    checkpoints: CHECKPOINTS, irqs: { 0x0038: 'mask_int' }, irqBytes: IRQ_BYTES, irqRead: IRQ_READ, readsR: READS_R, readsAt: READS_AT,
    stack: STACK, entry: boot ? 0x6075 : undefined, maxFrames: o.maxFrames || 20000, timing: o.timing });
  return { ls, m, P };
}

module.exports = { run, CHECKPOINTS, STACK, IRQ_BYTES, READS_R, READS_AT, describe };

if (require.main === module) {
  const passes = +(process.argv[2] || 50), filter = process.argv[3] || 'boot', seed = +(process.argv[4] || 1);
  const night = +(process.argv[5] || 6);
  const list = filter === 'boot' ? [null] : lib.states(filter);
  let ok = 0, n = 0;
  for (const f of list) {
    n++;
    const t = Date.now();
    let out, res;
    try {
      out = run({ state: f });
      const pl = player(lib.makeRnd(seed), { saves: true, night });
      res = out.ls.run({ passes, stopOnDiff: true,
        onFrame: (fr, mm) => { if (mm.cpu.pc === lib.GET_KEY) pl.wait = caller(mm); pl.frame(fr, mm); } });
    } catch (e) { console.log((f || 'boot') + ': ' + String(e && (e.stack || e.message) || e).split('\n').slice(0, 12).join('\n  ')); continue; }
    console.log((f || 'boot') + ' (' + (Date.now() - t) + ' ms, ' + out.m.frames + ' frames, day ' + (out.m.ram[0x676E] | out.m.ram[0x676F] << 8) + '): ' +
      describe(res).split('\n').join('\n  '));
    if (res.ok) ok++;
  }
  console.log(ok + '/' + n + ' runs in step');
  process.exitCode = ok === n ? 0 : 1;
}
