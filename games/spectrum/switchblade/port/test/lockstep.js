'use strict';
// The whole port beside the game, pass by pass (kit/spectrum/lockstep.js): from the title ($5C4D,
// the machine lib.boot gives), through it into play with fire tapped, or from the moments of play
// in work/states, with the sessions' input (sessions.js's player) given pass by pass. The game
// runs on the 128K machine (lib.js); routines the port has not written are the game's own code
// (standin.js).
//   node lockstep.js [passes] [state name filter, "boot", or "menu1" to "menu4"] [seed] [fx]
// "boot" starts at the title, as the listing's memory stands (the joystick menu answered with 4);
// "menuN" at the loader's hand-over ($5CFA, the start-up), with key N pressed at the menu (1 Sinclair
// 2, 2 Sinclair 1, 3 Kempston, 4 cursor keys), as the Play page starts.
const path = require('path');
const lib = require('./lib.js');
const { Lockstep, describe } = require(path.join(lib.ROOT, 'kit/spectrum/lockstep.js'));
const standin = require('./standin.js');
const { loadPort } = require('./port.js');
const { player } = require('./sessions.js');

// The bytes the interrupt (irq, $8456, by the JP at $FDFD the IM 2 table points to) writes and
// the main program reads in the middle of a stretch: the frame counter ($8473-$8474, the random numbers' seed), each object's timers and the
// bit their end sets ($10, $1D-$1F of pages $5D-$66), the control byte ($850D), the pause ($664C),
// the combat meter and the strike it gives ($6645, $6650, $69E3), the shield ($6651), the game
// over's flags ($6652) and the sound driver's word that an effect is playing (the operand at $9BA3,
// which step_sound reads).
const IRQ_BYTES = [0x8473, 0x8474, 0x850D, 0x664C, 0x6645, 0x6650, 0x69E3, 0x6651, 0x6652, 0x9BA3];
for (let h = 0x5D; h < 0x67; h++) IRQ_BYTES.push(h << 8 | 0x1D);
// (and byte $10 of every page an object can be on, the title's cast on $67-$6F included, which the
// port reads the same way wherever it is)
for (let h = 0x5D; h < 0x70; h++) IRQ_BYTES.push(h << 8 | 0x10);
// the bytes the port does not keep the game's way (kit/skills/core/70-minisite/play.md): the
// stack pointer unpack_masked ($8C0A) saves at $8C4D while it reads its buffer at $5B50 through
// the stack
const IGNORE = [[0x8C4D, 0x8C4E]];
// the game's stack, $5C00 down, and below it the bytes an interrupt taken inside unpack_masked
// pushes over the part of the buffer at $5B50 already read
const STACK = [0x5B20, 0x5BFF];

// The kit's lockstep follows what an interrupt reads and writes by address. This game's handler
// pages bank 4 in at $C000 for the sound driver and the game's bank back after, so its reads and
// writes there are of a bank the port's handler pages in for itself: they are left out of the
// replay, which would otherwise put them into the bank the port has paged in at the time.
class BankedLockstep extends Lockstep {
  attach() {
    super.attach();
    const cpu = this.m.cpu, ls = this, rd = cpu.rd, wr = cpu.wr;
    const outside = (c, a) => ls.irq === null || c.resolve(a) < 0xC000;
    cpu.rd = function (a) {
      if (outside(this, a)) return rd.call(this, a);
      const q = ls.irq; ls.irq = null;
      try { return rd.call(this, a); } finally { ls.irq = q; }
    };
    cpu.wr = function (a, v) {
      if (outside(this, a)) return wr.call(this, a, v);
      const q = ls.irq; ls.irq = null;
      try { return wr.call(this, a, v); } finally { ls.irq = q; }
    };
  }
}

function run(o) {
  const SB = loadPort();
  // o.machine: a machine made ready by the caller (forced.js), at o.start (the main loop when not given)
  const start = o.start || (o.state || o.machine ? 0x8DFE : o.menu ? 0x5CFA : 0x5C4D);
  const m = o.machine || (o.state ? lib.restore(lib.readState(o.state)) : o.menu ? lib.handover() : lib.boot());
  if (o.menu) m.joyKeys = lib.JOYKEYS_BY_MENU[o.menu];
  // effects in place of the music, as the title's left and right choose ($8455 1), the tune
  // playing stopped ($8452 $FF): the game then sounds the effects it asks for at $8454
  if (o.effects) { m.ram[0x8455] = 1; if (o.state) m.ram[0x8452] = 0xFF; }
  const P = SB.makePort(new Uint8Array(65536), {});
  standin.install(P);
  if (o.onPort) o.onPort(P, m);
  const ls = new BankedLockstep({ machine: m, port: P, program: P => P.program(start), checkpoints: P.CHECKPOINTS,
    halts: P.HALTS, irqs: { 0xFDFD: 'irq' }, irqBytes: IRQ_BYTES, chips: ['border', 'paging', 'ay'], stack: STACK,
    ignore: IGNORE.concat(o.ignore || []), maxFrames: o.maxFrames || 600, timing: o.timing,
    entry: start === 0x8DFE ? undefined : start });
  P.M.set(lib.ROM1.subarray(0, 0x4000), 0);
  const input = player(lib.makeRnd(o.seed || 1));
  let lastPass = -1, passFrame = 0;
  const res = ls.run({ passes: o.passes || 200, stopOnDiff: o.stopOnDiff !== false,
    onPass: o.onPass || ((n, mm) => input(n, mm)),
    onFrame: o.onFrame || ((f, mm, l) => {
      // the joystick menu ($6A88-$6A97): its key held
      if (o.menu && mm.cpu.pc >= 0x6A88 && mm.cpu.pc <= 0x6A97) { mm.releaseAll(); mm.press(String(o.menu)); return; }
      // a wait with no pass: in the pause ($669C-$66A9, which looks for P every fifth frame) P
      // tapped to go on; on the title, the story pages and the high-score table, fire tapped
      if (l.res.passes !== lastPass) { lastPass = l.res.passes; passFrame = f; return; }
      const idle = f - passFrame;
      if (idle <= 50) return;
      mm.releaseAll(); mm.joy = 0;
      if (mm.cpu.pc >= 0x669C && mm.cpu.pc <= 0x66A9) { if (idle % 60 < 6) mm.press('P'); }
      else if (idle % 40 < 4) mm.joy = lib.JOY.FIRE;
    }) });
  return { res, ls, m, P };
}

if (require.main === module) {
  const passes = +(process.argv[2] || 200), filter = process.argv[3] || 'boot', seed = +(process.argv[4] || 1);
  const effects = process.argv[5] === 'fx';
  const menu = /^menu[1-4]$/.test(filter) ? +filter[4] : 0;
  const list = filter === 'boot' || menu ? [null] : lib.states(filter);
  let ok = 0, n = 0;
  for (const f of list) {
    n++;
    let out;
    const t = Date.now();
    try { out = run({ state: f, passes, seed, menu, effects }); } catch (e) { console.log((f || 'boot') + ': ' + (e.stack || e.message).split('\n').slice(0, 8).join('\n  ')); continue; }
    const used = [...out.P.standInsUsed];
    console.log((f || filter) + ' (' + (Date.now() - t) + ' ms, ' + used.length + ' routines stood in' + (used.length ? ': ' + used.slice(0, 12).join(', ') : '') + '): ' + describe(out.res).split('\n').join('\n  '));
    if (out.res.ok) ok++;
  }
  console.log(ok + '/' + n + ' runs in step');
  process.exitCode = ok === n ? 0 : 1;
}

module.exports = { run, IRQ_BYTES, IGNORE, STACK };
