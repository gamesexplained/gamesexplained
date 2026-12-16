'use strict';
// Writes port/handover.json: the machine at the loader's hand-over ($8010) as far as the listing
// does not carry it, so that the game can start from listing.json alone (test/lib.js, boot), as the
// Play page and its test do, with nothing from work/. From work/entry.vsf, the snapshot at the
// hand-over: the processor's registers and port, the video chip's registers, and the bytes outside
// the listing that the game reads before it writes them (KEEP), as the snapshot holds them.
// They are what BASIC, the KERNAL and the loader left in memory, and the game reads them only while
// it starts, before it has set its own pointers: copy_buffer_to_screen copies twenty rows from
// view_buffer_pointer, still $0034, so $0034-$0333 (zero page, the stack, BASIC's and the KERNAL's
// variables and vectors) go to the hidden screen, and spawn_creatures reads map rows from
// map_pointer, still $0000, and fills two slots from what it finds there. That start-up leaves
// marks the game never clears until play starts: KEEP is the runs a run of 1,500 frames from the
// hand-over showed it needs, held by the same run over 6,000 frames on two more inputs.
//   node handover.js
const fs = require('fs'), path = require('path');
const GAME = path.resolve(__dirname, '../..');
const { readSnapshot } = require(path.join(GAME, '../../../kit/cpu/cpu6502.js'));
const KEEP = [[0x02, 0x05], [0x34, 0x5B], [0x68, 0x8F], [0x9C, 0xC3], [0xD0, 0xF7], [0x104, 0x12B], [0x138, 0x15F],
  [0x16C, 0x193], [0x1A0, 0x1B7], [0x1F7, 0x1FB], [0x270, 0x297], [0x2A4, 0x2A6], [0x30C, 0x313], [0x316, 0x333], [0x820, 0x82C]];
const s = readSnapshot(path.join(GAME, 'work/entry.vsf'));
// CIA 1's and CIA 2's ports and timers, from the snapshot's CIA1 and CIA2 modules (VICE's ciacore,
// format 2.5): port A and B, their directions, timer A and B as they count, the time of day (four
// bytes), the serial register, the interrupt mask, control A and B, and timer A's and B's latches.
// The loader leaves both of CIA 1's timers stopped, and the game never starts them: random_tick
// reads them as the same four bytes every time.
function cia(name) {
  const f = fs.readFileSync(path.join(GAME, 'work/entry.vsf'));
  const i = f.indexOf(Buffer.from(name + '\0', 'latin1'));
  if (i < 0 || f[i + 16] !== 2) throw new Error('no ' + name + ' module of format 2 in work/entry.vsf');
  const d = f.subarray(i + 22), w = o => d[o] | d[o + 1] << 8;
  return { pra: d[0], prb: d[1], ddra: d[2], ddrb: d[3], cnt: [w(4), w(6)], mask: d[13], cr: [d[14], d[15]], lat: [w(16), w(18)] };
}
const c1 = cia('CIA1'), c2 = cia('CIA2');
const hex = (a, b) => Array.from(s.ram.subarray(a, b + 1), v => v.toString(16).padStart(2, '0')).join('');
const out = {
  note: 'The machine at the hand-over beyond listing.json, from work/entry.vsf (port/scripts/handover.js). Two runs are copies of the KERNAL ROM (901227-03), which BASIC\'s start-up makes: $0073-$008F, BASIC\'s CHRGET and RND seed, from $E3A2-$E3BE, and $0316-$0333, the KERNAL\'s vectors, from its table at $FD30 (the load vector since changed by the loader, to $02A7). $0820-$082C are 13 bytes of the loader\'s own code.',
  pc: s.regs.pc, regs: { a: s.regs.a, x: s.regs.x, y: s.regs.y, sp: s.regs.sp, p: s.regs.p },
  port: { dir: s.port.dir, data: s.port.data },
  cia1: { lat: c1.lat, cnt: c1.cnt, cr: c1.cr, mask: c1.mask, pra: c1.pra, ddra: c1.ddra, ddrb: c1.ddrb },
  cia2: { pra: c2.pra, ddra: c2.ddra },
  vic: Array.from({ length: 0x40 }, (_, r) => s.vic.regs[r] || 0), vicIrq: s.vic.irq,
  ram: KEEP.map(([a, b]) => [a, hex(a, b)]),
};
const text = '{\n' + Object.entries(out).map(([k, v]) => k === 'ram'
  ? ' "ram": [\n' + v.map(r => '  ' + JSON.stringify(r)).join(',\n') + '\n ]'
  : ' ' + JSON.stringify(k) + ': ' + JSON.stringify(v)).join(',\n') + '\n}\n';
fs.writeFileSync(path.join(GAME, 'port/handover.json'), text);
console.log('wrote port/handover.json: ' + KEEP.reduce((n, [a, b]) => n + b - a + 1, 0) + ' bytes of memory');
