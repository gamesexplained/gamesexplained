'use strict';
// The Maps tab (levels.html) as the page draws it, held to the game's own code on a clean checkout.
// - Every copy of the port's files the page carries is the same as the other pages' copies
//   (port_check's sameBlock), and as port/src and port/page, from which port/scripts/build-pages.js
//   writes them.
// - Each of the 18 areas, built whole by the page's blocks (SWMaps.area: the port's area_start and
//   column_build), against the game's own area_start and column_build run on the kit's 6502 over the
//   listing's memory: every column's 21 characters and their colours, its ground and its event,
//   every figure the spawn lists start (its column, type and offset), the two shared colours and
//   the character set after the tile set is loaded. On both sides every figure slot is freed
//   before each spawn, so that every entry of a spawn list starts.
// - The registers the page draws with, read off a frame of play recorded on the kit's C64
//   (kit/c64/machine.js, from the game's cold start, a new game in area 1): in the playfield's
//   band, multicolour characters ($D016 bit 4), the font at $3000 ($D018), the background $0E and
//   area 1's two shared colours; and the sprites multicolour, with $D025 white and $D026 black.
//   node games/c64/samurai-warrior/test_maps.js
const path = require('path');
const fs = require('fs');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const g = game(__dirname);
globalThis.window = globalThis;
const PAGE = 'levels.html';
let fails = 0;
const fail = (...w) => { fails++; console.log('FAIL', ...w); };

// 1. the port's files on the page, the same as every other page's copy and as their sources
const page = g.read(PAGE);
const blocks = [...page.matchAll(/^\/\* (port\/\S+\.js) \*\/$/gm)].map(m => m[1]);
for (const b of ['port/src/names.js', 'port/src/core.js', 'port/src/g-areas.js', 'port/page/maps.js', 'port/page/shapes.js'])
  if (!blocks.includes(b)) fail(PAGE + ' has no ' + b);
for (const b of blocks) {
  const { text } = g.sameBlock(b);
  const src = fs.readFileSync(path.join(__dirname, b), 'utf8').replace(/<\/script/gi, '<\\/script');
  if (text.replace(/^\/\* \S+ \*\/\n/, '').trim() !== src.trim()) fail(b + ': the pages\' copy differs from the file (node port/scripts/build-pages.js)');
}
const GIVES = { 'port/src/core.js': 'SWPort', 'port/src/names.js': 'SWNames', 'port/page/maps.js': 'SWMaps', 'port/page/shapes.js': 'SWShapes' };
for (const b of blocks) g.run(PAGE, b, GIVES[b] || 'SWGroups');
const { SWMaps, SWNames: N } = globalThis;

// 2. every area, the page beside the game's code
const L = g.listing();
const { CPU } = require(path.join(ROOT, 'kit/cpu/cpu6502.js'));
function gameArea(n) {
  const M = L.ram.slice();
  const vic = new Uint8Array(0x40), colour = new Uint8Array(0x400);
  const io = {
    read: a => a >= 0xD800 ? colour[a & 0x3FF] : a < 0xD400 ? vic[a & 0x3F] : 0,
    write: (a, v) => { if (a >= 0xD800) colour[a & 0x3FF] = v & 15; else if (a < 0xD400) vic[a & 0x3F] = v; },
  };
  const cpu = new CPU(M, { port: { dir: 0x2F, data: 0x35 }, io });
  const cols = [], spawns = [];
  const free = () => { for (let x = 0; x < 4; x++) M[0x62 + x] = 0; };
  const hooks = {
    [N.column_write]: c => {
      const chars = [], colours = [];
      for (let y = 2; y < 0x17; y++) { chars.push(M[N.column_chars + y]); colours.push(M[N.column_colours + y] & 15); }
      cols.push({ chars, colours, ground: M[0xA6], event: M[0xA7] });
      free();
      return false;
    },
    [N.fig_spawn]: c => { free(); spawns.push({ col: cols.length - 1, type: c.a, off: c.x }); return false; },
  };
  const call = (a, regs) => { cpu.setRegs(Object.assign({ d: 0 }, regs)); cpu.sp = 0xFF; cpu.call(a, {}, { hooks, maxSteps: 5e6 }); };
  free();
  call(N.area_start, { a: n });
  for (;;) {
    call(N.area_end_test, {});
    if (!(cpu.p & 1)) break;
    call(N.column_build, {});
  }
  return { cols, spawns, d022: vic[0x22] & 15, d023: vic[0x23] & 15, charset: M.slice(0x3000, 0x3800) };
}
let columns = 0, spawns = 0;
for (let n = 0; n < 18; n++) {
  const A = SWMaps.area(L.ram.slice(), n), B = gameArea(n);
  if (A.cols.length !== B.cols.length) { fail('area ' + n + ': ' + A.cols.length + ' columns, the game builds ' + B.cols.length); continue; }
  const bad = A.cols.findIndex((c, i) => JSON.stringify(c) !== JSON.stringify(B.cols[i]));
  if (bad >= 0) fail('area ' + n + ', column ' + bad + ': page ' + JSON.stringify(A.cols[bad]) + ', game ' + JSON.stringify(B.cols[bad]));
  const sa = A.spawns.map(s => [s.col, s.type, s.off].join(':')).join(' '), sb = B.spawns.map(s => [s.col, s.type, s.off].join(':')).join(' ');
  if (sa !== sb) fail('area ' + n + ': the page starts ' + sa + ', the game ' + sb);
  if (A.d022 !== B.d022 || A.d023 !== B.d023) fail('area ' + n + ': shared colours ' + A.d022 + '/' + A.d023 + ', the game ' + B.d022 + '/' + B.d023);
  if (A.charset.some((v, i) => v !== B.charset[i])) fail('area ' + n + ': the character set differs');
  columns += A.cols.length; spawns += A.spawns.length;
}

// 3. the registers, from a frame of play in area 1 on the kit's C64
const lib = require('./port/test/lib.js');
const m = lib.boot();
let first = true;
m.hooks[0x3858] = () => { if (first) { m.ram[0xAC] = 1; first = false; } return false; };
m.runFrames(60); m.press(lib.KEY.F1); m.runFrames(4); m.release(lib.KEY.F1); m.runFrames(10);
m.joy = 0x1F & ~16; m.runFrames(4); m.joy = 0x1F;
m.runFrames(150);
const regs = m.vic.slice(), writes = [];
const w = m.ioWrite.bind(m);
m.ioWrite = (a, v) => { if (a >= 0xD000 && a < 0xD400) writes.push([m.line, a & 0x3F, v]); return w(a, v); };
m.runFrames(1);
// the registers as they stand at line 150, in the playfield's band: those of the frame before,
// then this frame's writes from its top
const at = regs.slice();
for (const [line, r, v] of writes) if (line < 150 || line > 300) at[r] = v; else break;
const A1 = SWMaps.area(L.ram.slice(), 1);
const want = [[0x16, at[0x16] & 0x10, 0x10, 'multicolour characters'], [0x18, at[0x18] & 0x0E, 0x0C, 'the font at $3000'],
  [0x21, at[0x21] & 15, 14, 'the background'], [0x22, at[0x22] & 15, A1.d022, 'the first shared colour'],
  [0x23, at[0x23] & 15, A1.d023, 'the second shared colour'], [0x1C, at[0x1C], 0xFF, 'multicolour sprites'],
  [0x25, at[0x25] & 15, 1, 'the sprites\' first shared colour'], [0x26, at[0x26] & 15, 0, 'the sprites\' second shared colour']];
for (const [r, got, exp, what] of want) if (got !== exp) fail('$D0' + r.toString(16).toUpperCase().padStart(2, '0') + ' at line 150: ' + got + ', the page draws ' + what + ' with ' + exp);
if (!writes.some(([l, r]) => r === 0x18 && l < 150)) fail('no write to $D018 above the playfield: the frame was not one of play');

if (fails) { console.log(fails + ' failure(s)'); process.exit(1); }
console.log('ok - the Maps tab: ' + blocks.length + ' port files the same as their sources; 18 areas, ' + columns + ' columns and ' +
  spawns + ' people, the same as the game builds them; the playfield\'s registers in area 1 as the page draws them');
