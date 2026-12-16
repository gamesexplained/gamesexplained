'use strict';
// kit/c64/machine.js reads the keyboard scanned the other way round: port B ($DC01) driven as
// outputs, port A ($DC00) read. A held key pulls its port A bit (its number >> 3) low while its port
// B bit (its number & 7) is driven low, and port A reads high otherwise; port B's output bits read
// back as written. A game that checks a key both ways (it finds the key with port A driven, then
// drives that key's port B bit and reads port A) needs both directions. Exits 1 on any failure.
//   node kit/c64/test_machine_keys_reverse.js
const { Machine, KEY } = require('./machine.js');

let bad = 0;
const ok = (c, what) => { if (!c) { bad++; console.log('FAIL ' + what); } };
// $1000: SEI; LDA #$00; STA $DC02 (port A in); LDA #$FF; STA $DC03 (port B out); LDA $2000; STA
// $DC01; LDA $DC00; STA $2001; LDA $DC01; STA $2002; then port A out, port B in: LDA #$FF; STA $DC02;
// LDA #$00; STA $DC03; LDA $2003; STA $DC00; LDA $DC01; STA $2004; JMP *
const prog = [0x78, 0xA9, 0x00, 0x8D, 0x02, 0xDC, 0xA9, 0xFF, 0x8D, 0x03, 0xDC, 0xAD, 0x00, 0x20, 0x8D, 0x01, 0xDC,
  0xAD, 0x00, 0xDC, 0x8D, 0x01, 0x20, 0xAD, 0x01, 0xDC, 0x8D, 0x02, 0x20,
  0xA9, 0xFF, 0x8D, 0x02, 0xDC, 0xA9, 0x00, 0x8D, 0x03, 0xDC, 0xAD, 0x03, 0x20, 0x8D, 0x00, 0xDC,
  0xAD, 0x01, 0xDC, 0x8D, 0x04, 0x20, 0x4C, 0x00, 0x00];
function run(keys, colsOut, rowsOut) {
  const ram = new Uint8Array(65536);
  ram.set(prog, 0x1000);
  const end = 0x1000 + prog.length - 3;
  ram[end + 1] = end & 255; ram[end + 2] = end >> 8;
  ram[0x2000] = colsOut; ram[0x2003] = rowsOut;
  const m = new Machine({ ram, pc: 0x1000, port: { dir: 0x2F, data: 0x35 } });
  for (const k of keys) m.press(k);
  m.runCycles(400);
  return { a: ram[0x2001], b: ram[0x2002], fwd: ram[0x2004] };
}
// F7 is port A bit 0, port B bit 3 (KEY.F7 = $03)
let r = run([KEY.F7], 0xF7, 0xFE);
ok(r.a === 0xFE, 'F7 held, port B bit 3 low: port A reads $FE, got $' + r.a.toString(16));
ok(r.b === 0xF7, 'port B reads back its outputs $F7, got $' + r.b.toString(16));
ok(r.fwd === 0xF7, 'F7 held, port A bit 0 low, port B in: port B reads $F7, got $' + r.fwd.toString(16));
r = run([KEY.F7], 0xFB, 0xFD);
ok(r.a === 0xFF, 'F7 held, port B bit 2 low (not F7\'s): port A reads $FF, got $' + r.a.toString(16));
ok(r.fwd === 0xFF, 'F7 held, port A bit 1 low (not F7\'s): port B reads $FF, got $' + r.fwd.toString(16));
// SPACE is port A bit 7, port B bit 4 ($3C)
r = run([KEY.SPACE, KEY.F7], 0xEF, 0x7F);
ok(r.a === 0x7F, 'SPACE and F7 held, port B bit 4 low: port A reads $7F, got $' + r.a.toString(16));
ok(r.fwd === 0xEF, 'SPACE held, port A bit 7 low: port B reads $EF, got $' + r.fwd.toString(16));
r = run([], 0x00, 0x00);
ok(r.a === 0xFF, 'no key, every port B bit low: port A reads $FF, got $' + r.a.toString(16));
// a saved machine keeps port B's outputs
const m = new Machine({ ram: new Uint8Array(65536) });
m.prb = 0x5A;
ok(Machine.restore(m.save()).prb === 0x5A, 'save and restore keep port B ($DC01) as written');
console.log(bad ? bad + ' failure(s)' : 'ok: the keyboard reads both ways round');
process.exit(bad ? 1 : 0);
