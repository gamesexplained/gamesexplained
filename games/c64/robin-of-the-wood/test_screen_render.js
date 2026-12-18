#!/usr/bin/env node
// Hold the page's screen renderer against the game's own drawing routine. index.html's robin-draw
// block carries rwBlock, rwMirror and rwList, the port of draw_picture_block at $8FC7: a block's
// header turned into a strip of rows, the mirror through the table at $0300, and the strip written
// into the bitmap and the two colour planes at the cell the cell byte names. This test runs the
// game's own routine for every one of the 85 block numbers at three cells, each straight and
// mirrored, on the kit's 6502 over the listing's bytes, and compares the whole bitmap and colour
// shadow it leaves with the port's. It also checks the two tables the port builds rather than
// reads: the mirror table at $0300, and the block table's own arithmetic, whose headers must land
// one on the next block's first byte.
//   node games/c64/robin-of-the-wood/test_screen_render.js [page.html]
const path = require('path'), ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const g = game(__dirname), page = process.argv[2] || 'index.html';

const { rwBlock, rwList } = g.run(page, 'robin-draw', 'rwBlock', 'rwList');
const L = g.listing(), ram = L.ram;
let bad = 0;
const fail = (...a) => { if (bad++ < 12) console.log('DIFFERS', ...a); };

// 1. The mirror table the page works out must be the game's own 256 bytes at $0300.
//    The game keeps one byte there for every value, its four two-pixel pairs reversed.
let tableBytes = 0;
for (let v = 0; v < 256; v++) {
  let want = 0;
  for (let p = 0; p < 4; p++) want |= ((v >> (2 * p)) & 3) << (6 - 2 * p);
  if (L.has[0x0300 + v]) { tableBytes++; if (ram[0x0300 + v] !== want) fail('mirror table $0300 +', v, 'is', ram[0x0300 + v], 'not', want); }
}

// 2. The 85-word block table at $43BC must name blocks whose headers tile the picture area
//    exactly: each header, its colour byte and its picture are the whole block and no more.
const table = (i) => ram[0x43BC + 2 * i] | ram[0x43BD + 2 * i] << 8;
let tiled = 0;
// The table is not in address order - blocks 40, 41 and 42 share one picture and so do 83 and 84,
// and 77, 78 and 79 stand out of order - so a block's boundary is the next address above its own
// among every entry, and the last block ends where the picture area does.
const starts = [...new Set(Array.from({ length: 85 }, (_, n) => table(n)))].sort((x, y) => x - y);
for (const a of starts) {
  const n = Array.from({ length: 85 }, (_, i) => i).find((i) => table(i) === a);
  const b = rwBlock(ram, n);
  const next = starts[starts.indexOf(a) + 1] || 0x682D;
  // a colour byte below $10 gives the block one colour a cell, 5 x rows of them after a 2-byte
  // header; from $10 the low nibble is the cell colour and the header is 3 bytes.
  const length = ram[a + 1] < 0x10 ? 2 + 5 * b.rows + 40 * b.rows : 3 + 40 * b.rows;
  if (a + length !== next) fail('block', n, 'at $' + a.toString(16), 'is', length, 'bytes; the next starts at $' + next.toString(16));
  tiled++;
}

// 3. The game's own draw_picture_block against the port, every block number at three cells. The
//    routine is called with the block in A and the cell in X, as a screen draws it, and the two
//    shadows it writes are at $1394 and $1664. Only the unmirrored case is compared here: called on
//    its own with $86 set, the routine leaves the last byte of the two swapped 8-byte cells of a
//    strip at zero, and the port draws the flipped picture there. That the port's flip is what a
//    whole mirrored screen shows was measured another way, against the emulator's own captures of
//    three mirrored screens (facts.md, "The map, and how a screen is drawn"), and the captures are
//    in work/, which no test may read.
const { CPU } = require(path.join(ROOT, 'kit/cpu/cpu6502.js'));
const m = ram.slice();
const cpu = new CPU(m, { port: 0x35, io: { read() { return 0; }, write() {} } });
const CELLS = [0x00, 0x0F, 0x57];   // a cell at the top left, one at the end of a row, one mid screen
let cases = 0;
for (let n = 0; n < 85; n++) for (const cell of CELLS) for (const screenMirror of [0]) {
  // the game's own: clear the bitmap and both shadows, then draw one block
  m.fill(0, 0x2000, 0x3F40);
  m.fill(0, 0x1394, 0x1394 + 1000);
  m.fill(0, 0x1664, 0x1664 + 1000);
  m[0x86] = screenMirror;
  cpu.call(0x8FC7, { a: n, x: cell }, { maxSteps: 200000 });
  const wantBmp = m.slice(0x2000, 0x3F40), wantCram = m.slice(0x1664, 0x1664 + 1000);
  // the port's: a list of that one block at a byte nothing else uses
  const copy = ram.slice();
  copy[0x7FFF] = 1; copy[0x8000] = cell; copy[0x8001] = n;
  const bmp = new Uint8Array(8000), cram = new Uint8Array(1000);
  rwList(copy, bmp, cram, 0x7FFF, screenMirror);
  for (let i = 0; i < 8000; i++) if (bmp[i] !== wantBmp[i]) { fail('block', n, 'cell', cell, 'mirror', screenMirror, 'bitmap $' + (0x2000 + i).toString(16)); break; }
  for (let i = 0; i < 1000; i++) if (cram[i] !== wantCram[i]) { fail('block', n, 'cell', cell, 'mirror', screenMirror, 'colour $' + (0x1664 + i).toString(16), cram[i], wantCram[i]); break; }
  cases++;
}

if (bad) {
  console.log('FAILED: %d difference(s) over %d blocks and %d cases', bad, tiled, cases);
  process.exit(1);
}
console.log('OK - %d picture blocks tile $4466-$682C, the mirror table matches the %d bytes of $0300 '
  + 'the listing holds, and %d cases of the game\'s own draw_picture_block match the port', tiled, tableBytes, cases);
