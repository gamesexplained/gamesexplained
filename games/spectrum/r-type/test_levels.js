'use strict';
// The Levels tab (levels.html) held against the game's own code. The page draws each map with its
// copy of rt-tiles; this test runs the game's four column builders (tile_column $8741,
// tile_column_mirrored $8778, tile_column_flipped $87B8, tile_column_rotated $87F2) on the kit's
// Z80 (kit/spectrum/z80.js) over the engine's and the level's listings, with the bit-reversal table
// at $5D00 made by the game's own start_game ($8603-$8623: the table built, then the sound effects
// copied over its first two bytes), and compares every character of every map column of every level
// with what the page's tileColumn gives. It also runs rt-sprites against the game's drawers for
// every sprite of every level's table, in all four ways of drawing it.
//   node games/spectrum/r-type/test_levels.js
const path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const { CPU } = require(path.join(ROOT, 'kit/spectrum/z80.js'));
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const g = game(__dirname);
const { RT } = g.run('levels.html', 'rt-tiles', 'RT');
const { RS } = g.run('levels.html', 'rt-sprites', 'RS');
g.sameBlock('rt-tiles'); g.sameBlock('rt-sprites');
const page = g.read('levels.html');
const COLS = JSON.parse('{' + /const LEVELS = \[([\s\S]*?)\];/.exec(page)[1].match(/n: \d+, name: '[^']*', cols: \d+/g)
  .map(s => s.replace(/n: (\d+), name: '[^']*', cols: (\d+)/, '"$1": $2')).join(',') + '}');

function call(M, pc, regs = {}) {
  const cpu = new CPU(M);
  cpu.setRegs(Object.assign({ sp: 0xFF00 }, regs, { pc }));
  cpu.sp = (cpu.sp - 2) & 0xFFFF; M[cpu.sp] = 0xFF; M[cpu.sp + 1] = 0xFF;   // return to $FFFF
  for (let n = 0; cpu.pc !== 0xFFFF; n++) { cpu.step(); if (n > 1e6) throw new Error('runaway at $' + cpu.pc.toString(16)); }
  return cpu;
}
const engine = g.listing('parts/engine/listing.json');
// the sprites each level's table holds (its comment in the level's listing)
const SPRITES = { 1: 0x46, 2: 0x34, 3: 0x6A, 4: 0x67, 5: 0x27, 6: 0x21, 7: 0x36, 8: 0x2E };
let fails = 0, chars = 0, sprites = 0;
const fail = m => { if (++fails <= 10) console.log('FAIL ' + m); };
for (let n = 1; n <= 8; n++) {
  const lev = g.listing('parts/level-' + n + '/listing.json');
  const M = engine.ram.slice();
  for (let a = 0; a < 0x10000; a++) if (lev.has[a]) M[a] = lev.ram[a];
  // start_game's table and copy, run up to the LD A,$84 after them
  { const cpu = new CPU(M); cpu.setRegs({ pc: 0x8603, sp: 0xFF00 }); while (cpu.pc !== 0x8624) cpu.step(); }
  if (M[0x5D00] !== 0 || M[0x5D01] !== 0 || M[0x5D02] !== 0x40) fail(`level ${n}: the table at $5D00 starts ${M[0x5D00]} ${M[0x5D01]} ${M[0x5D02]}`);
  const rev = RT.reversal(true);
  for (let b = 0; b < 256; b++) if (rev[b] !== M[0x5D00 + b]) fail(`level ${n}: reversal of ${b} is ${rev[b]} on the page and ${M[0x5D00 + b]} in the game`);
  const BUILD = [0x8741, 0x8778, 0x87B8, 0x87F2];
  for (let col = 0; col < COLS[n]; col++) {
    const bytes = RT.mapColumn(M, col);
    for (let t = 0; t < 5; t++) for (let c = 0; c < 4; c++) {
      const v = bytes[t];
      M[0x7A83] = c; M[0x7A80] = 0x00; M[0x7A81] = 0x5E;
      call(M, BUILD[v >> 6], { a: v & 0x3F });
      const mine = RT.tileColumn(M, v, c, rev);
      for (let r = 0; r < 4; r++) {
        const at = 0x5E00 + r * 9;
        for (let k = 0; k < 8; k++) if (M[at + k] !== mine[r].lines[k]) fail(`level ${n} column ${col} tile ${t} column ${c} row ${r} line ${k}`);
        if (M[at + 8] !== mine[r].colour) fail(`level ${n} column ${col} tile ${t} column ${c} row ${r}: colour`);
        chars++;
      }
    }
  }
  // the sprites: each drawer straight onto a cleared screen ($8EBF = $40, the cell test answering
  // yes on an empty map), at row 2, column 2, with the clip column 31
  const table = RT.w(M, 0xC4BA), count = SPRITES[n];
  const DRAW = [0x8CFD, 0x8D65, 0x8DD3, 0x8E29];
  for (let s = 1; s <= count; s++) for (let mode = 0; mode < 4; mode++) {
    const e = RS.entry(M, table, s);
    if (!e.w || !e.h || e.w > 16 || e.h > 16) continue;
    const S = M.slice();
    S.fill(0, 0x4000, 0x5B00); S.fill(0, 0x7E00, 0x8080);
    call(S, 0xC3E5);                                    // draw_to_screen
    S[0x8D19] = S[0x8D83] = S[0x8DEF] = S[0x8E49] = 0x1F; S[0x8F0B] = 0x37; S[0x8F0C] = 0xC9; S[0x8EB1] = 0;
    call(S, DRAW[mode], { b: 2, c: 2, d: e.h, e: e.w, h: e.data >> 8, l: e.data & 255 });
    const mine = RS.cells(M, table, s, mode, rev), want = new Map(mine.cells.map(x => [(2 + x.row) * 32 + 2 + x.col, x]));
    for (let r = 2; r < Math.min(20, 2 + e.h); r++) for (let c = 2; c < Math.min(31, 2 + e.w); c++) {
      const x = want.get(r * 32 + c), base = 0x4000 + ((r & 0x18) << 8) + ((r & 7) << 5) + c;
      for (let k = 0; k < 8; k++) if (S[base + (k << 8)] !== (x ? x.lines[k] : 0)) { fail(`level ${n} sprite ${s} mode ${mode} cell ${r - 2},${c - 2} line ${k}`); break; }
      if (x && (S[0x7800 + r * 32 + c]) !== (x.colour)) fail(`level ${n} sprite ${s} mode ${mode} cell ${r - 2},${c - 2}: colour ${S[0x7800 + r * 32 + c]} against ${x.colour}`);
    }
    sprites++;
  }
}
console.log(`${chars} characters of the maps and ${sprites} sprite drawings compared, ${fails} differ`);
process.exit(fails ? 1 : 0);
