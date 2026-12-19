'use strict';
// A self-test of kit/scripts/live.js on each kit machine with a main loop's pass: the Spectrum's
// (Z80), the C64's, the C16's and the NES's (6502). Each runs a few bytes of its own, a main loop
// that counts its passes and three routines (one that returns, one that ends in a jump back to the
// main loop, one that never ends), so it needs no game. Exits 1 on any failure.
// node kit/scripts/test_live.js
const fs = require('fs');
const os = require('os');
const path = require('path');
const live = require('./live.js');
const { asm } = require('../cpu/asm6502.js');
const KIT = path.join(__dirname, '..');

let fails = 0;
const check = (what, ok, detail = '') => { if (!ok) { fails++; console.log('FAIL', what, detail); } else console.log('ok  ', what); };
const throws = (f, re) => { try { f(); return false; } catch (e) { return re.test(e.message); } };

// The 6502 machines: the same program, at an address each has as RAM or ROM, and its data in RAM.
const DATA = { count: 0x0340, xv: 0x0341, room: 0x0343 };
const SRC6502 = `
main:    jsr tick
         jmp main
tick:    inc $0340
         rts
setx:    sta $0341
         stx $0342
         rts
enter:   lda #5
         sta $0343
         jmp main
forever: jmp forever`;
function m6502(org, make) {
  const { bytes, labels } = asm(org, SRC6502);
  const ram = new Uint8Array(65536);
  ram.set(bytes, org);
  return { m: make(ram, labels.main), labels: Object.assign({}, labels, DATA) };
}

// The Z80's, assembled by hand.
function spectrum() {
  const { Machine } = require(path.join(KIT, 'spectrum', 'machine.js'));
  const ram = new Uint8Array(65536);
  ram.set([
    0xCD, 0x06, 0x80,               // $8000 main:    CALL tick
    0xC3, 0x00, 0x80,               // $8003          JP main
    0x21, 0x00, 0x90, 0x34, 0xC9,   // $8006 tick:    LD HL,$9000 / INC (HL) / RET
    0x32, 0x01, 0x90, 0x78,         // $800B setx:    LD ($9001),A / LD A,B
    0x32, 0x02, 0x90, 0xC9,         // $800F          LD ($9002),A / RET
    0x3E, 0x05, 0x32, 0x03, 0x90,   // $8013 enter:   LD A,5 / LD ($9003),A
    0xC3, 0x00, 0x80,               // $8018          JP main
    0x18, 0xFE,                     // $801B forever: JR forever
  ], 0x8000);
  return {
    m: new Machine({ ram, regs: { pc: 0x8000, sp: 0xFF00 }, passAt: 0x8000 }),
    labels: { main: 0x8000, tick: 0x8006, setx: 0x800B, enter: 0x8013, forever: 0x801B, count: 0x9000, xv: 0x9001, room: 0x9003 },
  };
}
const MACHINES = [
  ['Spectrum', spectrum, { a: 7, b: 9 }, 'A', m => m.keys.size > 0],
  ['C64', () => m6502(0x1000, (ram, pc) => new (require(path.join(KIT, 'c64', 'machine.js')).Machine)({ ram, pc, passAt: pc })),
    { a: 7, x: 9 }, 'A', m => m.keys.size > 0],
  ['C16', () => m6502(0x1000, (ram, pc) => new (require(path.join(KIT, 'c16', 'machine.js')).Machine)({ ram, pc, passAt: pc })),
    { a: 7, x: 9 }, 'A', m => m.keys.size > 0],
  ['NES', () => m6502(0xC000, (ram, pc) => new (require(path.join(KIT, 'nes', 'machine.js')).Machine)({ ram, chr: new Uint8Array(0x2000), pc, passAt: pc })),
    { a: 7, x: 9 }, 'a', m => m.pads[0] !== 0],
];

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'test-live-'));
try {
  for (const [name, make, regs, key, held] of MACHINES) {
    const { m, labels } = make();
    const dir = path.join(tmp, name);
    fs.mkdirSync(dir);
    const symbols = Object.entries(labels).map(([n, a]) => ({ address: a, name: n, type: 'UserDefined', kind: 'user' }));
    symbols.push({ address: 0x0400, name: 'twice', type: 'UserDefined', kind: 'user' }, { address: 0x0500, name: 'twice', type: 'UserDefined', kind: 'user' });
    fs.writeFileSync(path.join(dir, 'symbols.json'), JSON.stringify({ symbols }));
    const mirror = new Uint8Array(65536);
    const L = live.open(m, dir, { mirror: [mirror] });
    const count = () => L.peek('count');

    check(`${name}: at() by label, with an offset, and by number`,
      L.at('room') === labels.room && L.at('xv+1') === labels.xv + 1 && L.at(0x1234) === 0x1234);
    check(`${name}: a label not in symbols.json stops the test`, throws(() => L.at('nowhere'), /no label nowhere/));
    check(`${name}: a label with two addresses stops the test`, throws(() => L.at('twice'), /names \$0400 and \$0500/));

    m.runPasses(3);
    const c0 = count();
    m.runPasses(1);
    check(`${name}: the main loop counts its passes`, count() === c0 + 1, `count ${c0} then ${count()}`);

    L.poke('xv', 0x1234, 2);
    check(`${name}: a word poked low byte first, into the mirror too`,
      m.ram[labels.xv] === 0x34 && m.ram[labels.xv + 1] === 0x12 && mirror[labels.xv] === 0x34 && mirror[labels.xv + 1] === 0x12 && L.peek('xv', 2) === 0x1234);

    {
      const pc = m.cpu.pc, sp = m.cpu.sp, passes = m.passes, c = count();
      const r = L.call('setx', regs);
      check(`${name}: a routine that returns gives 'returned', with the registers given`, r === 'returned' && L.peek('xv', 2) === 0x0907,
        `${r}, xv ${L.peek('xv', 2).toString(16)}`);
      check(`${name}: ... and leaves the machine where it stood`, m.cpu.pc === pc && m.cpu.sp === sp && m.passes === passes && count() === c,
        `pc ${m.cpu.pc.toString(16)} (${pc.toString(16)}), sp ${m.cpu.sp.toString(16)} (${sp.toString(16)}), passes ${m.passes} (${passes})`);
      check(`${name}: ... with no hook left behind`, m.hooks[0xFFFF] === undefined && m.onPass === null);
      m.runPasses(1);
      check(`${name}: ... and the pass it stood at is counted once`, m.passes === passes + 1 && count() === c + 1, `passes ${m.passes - passes}, count ${count() - c}`);
    }
    {
      const passes = m.passes, c = count();
      const r = L.call('enter');
      check(`${name}: a routine that jumps to the main loop gives 'looped'`, r === 'looped' && L.peek('room') === 5 && m.cpu.pc === labels.main,
        `${r}, room ${L.peek('room')}, pc ${m.cpu.pc.toString(16)}`);
      check(`${name}: ... stopped at the pass, counted`, m.passes === passes + 1 && count() === c, `passes ${m.passes - passes}, count ${count() - c}`);
      m.runPasses(1);
      check(`${name}: ... and runs on from there`, m.passes === passes + 2 && count() === c + 1, `passes ${m.passes - passes}, count ${count() - c}`);
    }
    {
      L.count('tick', 'setx');
      m.runPasses(5);
      const n = L.counts();
      check(`${name}: count() counts each routine's calls`, n.tick === 5 && n.setx === 0, JSON.stringify(n));
    }
    {
      const seen = [], passes = m.passes;
      m.onPass = x => { seen.push(held(x)); };
      const ok = L.hold([key], 3);
      const after = held(m);
      m.onPass = null;
      check(`${name}: hold() holds the key for the passes, then lets go`,
        ok && m.passes === passes + 3 && seen.length === 3 && seen.every(Boolean) && !after, `seen ${seen}, after ${after}`);
    }
    {
      const c = count();
      const hit = L.until(() => count() >= c + 4);
      check(`${name}: until() stops at the pass the test is true`, hit && count() === c + 4, `count ${count() - c}`);
      const passes = m.passes;
      check(`${name}: until() gives false after maxPasses`, L.until(() => false, 3) === false && m.passes === passes + 3, `passes ${m.passes - passes}`);
    }
    check(`${name}: a routine that never ends stops the test`, throws(() => L.call('forever', {}, 3), /forever neither returned nor reached the main loop in 3 frames/));
    check(`${name}: ... with no hook left behind`, m.hooks[0xFFFF] === undefined && m.onPass === null);
  }
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
console.log(fails ? `${fails} failed` : 'all passed');
process.exit(fails ? 1 : 0);
