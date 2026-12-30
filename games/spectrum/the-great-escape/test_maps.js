'use strict';
// The Map tab, held to the game's own drawing. levels.html carries stretches of the game's memory
// (the map, its blocks and tiles, the rooms and their objects: tg_data.js checks them against
// listing.json and that none is an instruction) and draws them with its block /* tg-map */. Here
// the game's own routines run on the kit's Z80 over the listing's whole memory, and the page's
// drawing must match the window buffer they leave at $F290 byte for byte:
// - every room 1 to 52: setup_room ($6A35), then draw_room_tiles ($6B42), with the room in $68A0;
// - the camp: copy_map_view ($A7C9), then redraw_map ($A8A2), with the window's top left tile in
//   $81BB and $81BC, at its four corners and 40 places drawn by a generator with a fixed seed. The
//   rows run from 4 to 123: rows 0 to 3 would read the map's row 0, which is code ($BCB8), and row
//   124 the bytes after the map.
// - the ways in to the rooms (/* tg-ways */): each step is a door of the table, the outside doors are
//   the first 16 pairs, and the rooms left without one are 6, 26 and 27, which the page's groups
//   say; the groups hold every room once, and each tunnel's group is joined up in itself.
//   node games/spectrum/the-great-escape/test_maps.js [--write]   (--write updates the page's copy)
const path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const { CPU } = require(path.join(ROOT, 'kit/spectrum/z80.js'));
const { carry } = require('./tg_data.js');
const g = game(__dirname);
const RANGES = [[0x5B00, 0x68A0], [0x6B85, 0x7612], [0x78D6, 0x7AC6], [0x8590, 0x9D78], [0xBCEE, 0xC41A]];
const PM = carry(g, 'levels.html', RANGES, process.argv.includes('--write'));
globalThis.atob = globalThis.atob || (s => Buffer.from(s, 'base64').toString('binary'));
const { tgWindow, tgRoom } = g.run('levels.html', 'tg-map', 'tgWindow', 'tgRoom');

// a routine of the game, run until it returns
function call(M, pc) {
  const cpu = new CPU(M, { io: { in: () => 0xFF, out: () => {} } });
  cpu.pc = pc; cpu.sp = 0xFFF0; cpu.iy = 0x8000;
  M[0xFFF0] = 0xFF; M[0xFFF1] = 0xFF;   // the return address: the window buffer runs on to $FF50
  for (let n = 0; cpu.pc !== 0xFFFF; n++) { cpu.step(); if (n > 5e6) throw new Error('runaway at $' + cpu.pc.toString(16)); }
}
let fails = 0, checked = 0;
const same = (what, a, b) => {
  checked++;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) { fails++; console.log(`FAIL ${what}: byte ${i} (line ${Math.floor(i / 24)}, column ${i % 24}) is $${b[i].toString(16)} on the page, $${a[i].toString(16)} in the game`); return; }
};
for (let room = 1; room <= 52; room++) {
  const M = new Uint8Array(g.listing().ram);
  M[0x68A0] = room;
  call(M, 0x6A35); call(M, 0x6B42);
  same('room ' + room, M.subarray(0xF290, 0xF290 + 24 * 128), tgRoom(PM, room));
}
let seed = 1986;
const rand = k => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 8) % k; };
const places = [[0, 4], [192, 4], [0, 123], [192, 123]];
for (let i = 0; i < 40; i++) places.push([rand(193), 4 + rand(120)]);
for (const [x, y] of places) {
  const M = new Uint8Array(g.listing().ram);
  M[0x81BB] = x; M[0x81BC] = y;
  call(M, 0xA7C9); call(M, 0xA8A2);
  same(`the window at column ${x}, row ${y}`, M.subarray(0xF290, 0xF290 + 24 * 136), tgWindow(PM, x, y));
}
// the ways in, and the groups the page puts the rooms in
{
  const { tgWays } = g.run('levels.html', 'tg-ways', 'tgWays');
  const ways = tgWays(PM), L = g.listing().ram, ok = (c, w) => { if (!c) { fails++; console.log('FAIL ' + w); } };
  const joined = (a, b) => { for (let d = 0; d < 62; d++) { const p = L[0x78D6 + 8 * d] >> 2, q = L[0x78DA + 8 * d] >> 2; if ((p === a && q === b) || (p === b && q === a)) return true; } return false; };
  const none = [];
  for (let r = 1; r <= 52; r++) {
    if (!ways[r]) { none.push(r); continue; }
    ok(ways[r].at < 16, `room ${r} is entered by door ${ways[r].at}`);
    [0, ...ways[r].through, r].reduce((a, b) => { ok(joined(a, b), `no door joins ${a} and ${b}`); return b; });
  }
  ok(none.join() === '6,26,27', 'the rooms with no way in are ' + none);
  const src = g.read('levels.html'), sets = [...src.matchAll(/\[(HUTS|MAIN|BARE|LOST|YARD|EAST), \[([\d, ]+)\]\]/g)].map(m => [m[1], m[2].split(',').map(Number)]);
  ok(sets.length === 6 && sets.flatMap(s => s[1]).sort((a, b) => a - b).join() === Array.from({ length: 52 }, (_, i) => i + 1).join(), 'the groups do not hold each room once');
  for (const [name, rooms] of sets) {
    if (name === 'LOST') ok(rooms.join() === none.join(), 'the rooms never entered');
    if (name !== 'YARD' && name !== 'EAST') { ok(rooms.every(r => r < 29), name + ' holds a tunnel'); continue; }
    const seen = new Set([rooms[0]]);
    for (const r of seen) for (const q of rooms) if (joined(r, q)) seen.add(q);
    ok(seen.size === rooms.length && rooms.every(r => r >= 29), name + ' is not one tunnel');
  }
}
console.log(`${checked} drawings: 52 rooms and ${places.length} windows of the camp`);
console.log(fails ? 'FAIL: ' + fails : 'ok');
process.exitCode = fails ? 1 : 0;
