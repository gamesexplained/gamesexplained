'use strict';
// The Map tab's rooms (levels.html, block sb-rooms): each of the 127 drawn by the port's copy of
// enter_room on the listing's bytes, against the game's own enter_room ($95C3) run on the kit's
// 128 (kit/spectrum/machine.js) from the same bytes and the same setting (the rooms' bits clear,
// the room's areas lit and its creatures gone, $88AE 4). The whole screen ($4000-$5AFF) and the
// room's lists of things and creatures must be the same, byte for byte. The port's files in the
// page must be the same as play.html's, so the tab draws with the code the Play tab plays, and the
// rooms block the same on every page that draws rooms (the Discoveries tab's SLOPPY rooms).
//   node games/spectrum/switchblade/test_maps.js
const path = require('path');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const lib = require('./port/test/lib.js');
const g = game(__dirname);

let fails = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) fails++; };

const FILES = ['core.js', 'g-sprite.js', 'g-text.js', 'g-object.js', 'g-draw.js', 'g-room.js'];
for (const f of FILES) g.sameBlock('port/src/' + f, 'play.html');
check(true, 'every page carries the same ' + FILES.length + ' port files as play.html');
const rooms = g.sameBlock('sb-rooms');
check(rooms.pages.length >= 2, 'the rooms block is the same on ' + rooms.pages.join(' and '));

g.lib('spectrum');
g.run('levels.html', 'port/src/core.js', 'SBPort');
for (const f of FILES.slice(1)) g.run('levels.html', 'port/src/' + f, 'SBGroups');
const { sbRooms } = g.run('levels.html', 'sb-rooms', 'sbRooms');
const main = g.listing('parts/main/listing.json');
const R = sbRooms(main.ram, g.json('rom-excerpt.json'));
check(R.rooms.length === 127, 'the map lists 127 rooms (' + R.rooms.length + ')');

let same = 0;
const bad = [];
for (const r of R.rooms) {
  const e = R.enter(r.n);
  const m = lib.boot();
  const M = m.ram;
  M.fill(0, 0x6D00, 0x6F00); M[0x88AE] = 4;
  M[0x69DF] = r.row; M[0x69E0] = r.col;
  M[0x6D00 + 2 * (r.n - 1) + 1] = 0xFF;
  M[0x6E00 + 2 * (r.n - 1)] = 0xFF; M[0x6E00 + 2 * (r.n - 1) + 1] = 0xFF;
  m.cpu.iy = 0x5D00; m.cpu.push(lib.MAIN_LOOP); m.cpu.pc = 0x95C3;
  for (let s = 0; m.cpu.pc !== lib.MAIN_LOOP; s++) { if (s > 5e7) throw new Error('enter_room did not return'); m.step(); }
  let ok = true;
  for (let a = 0x4000; a < 0x5B00 && ok; a++) if (e.M[a] !== M[a]) ok = false;
  const lists = [];
  for (let k = 0; k < M[0x6ADC]; k++) lists.push({ kind: M[0x5B01 + 2 * k], cell: M[0x5B02 + 2 * k] });
  const c = M[0x6ADE] | M[0x6ADF] << 8;
  const cr = [];
  for (let k = 0; k < M[0x6ADD]; k++) cr.push({ kind: M[c + 2 * k], cell: M[c + 2 * k + 1] });
  if (JSON.stringify(lists) !== JSON.stringify(e.things) || JSON.stringify(cr) !== JSON.stringify(e.creatures)) ok = false;
  if (ok) same++; else bad.push(r.n);
}
check(same === 127, `every room's screen and lists the same as the game's: ${same} of 127` + (bad.length ? ' (not ' + bad.join(', ') + ')' : ''));

// What the page says about the rooms
const blade = R.rooms.filter(r => R.enter(r.n).creatures.some(q => (q.kind & 0x7F) === 0x18)).map(r => r.n);
check(blade.length === 16, 'sixteen rooms list a piece of the Fireblade (' + blade.join(', ') + ')');
const rubble = R.rooms.filter(r => r.n <= 9).every(r => r.row === 0 || r.n === 9);
check(rubble, 'rooms 1 to 9 are the surface, the top of the map');
check(R.doors.join(',') === '123,93,58,8,39,136', 'the doors are in rooms 123, 93, 58, 8, 39 and 136 (' + R.doors.join(', ') + ')');

// The rooms' things: kinds 2 and 3 lay tile $8C, the block a blow breaks (block_kind $9EBB); the
// others lay $19, $1A or $8D, the ladders and ropes. A block's low five bits are what comes out of
// it: points, letters, weapons and power-ups, never a piece of the Fireblade.
const KT = [];
for (let k = 0; k < 6; k++) KT.push(main.ram[0x7BD8 + 2 * k]);
check(KT.join(',') === [0x19, 0x1A, 0x8C, 0x8C, 0x8D, 0x19].join(','), 'the things lay tiles ' + KT.map(t => '$' + t.toString(16).toUpperCase()).join(', '));
let blocks = 0, ladders = 0, inside = new Set();
for (const r of R.rooms) for (const t of R.enter(r.n).things) {
  const k = t.kind >> 5;
  if (k === 2 || k === 3) { blocks++; inside.add(t.kind & 0x1F); } else if (k < 6) ladders++; else ladders = -1e9;
}
check(blocks > 0 && ladders > 0 && !inside.has(0x18) && !inside.has(0), `${blocks} blocks and ${ladders} ladders or ropes; no block holds a piece of the Fireblade`);
// How it works counts the rewards: 97 in blocks, 185 floating in from the lists of creatures
// (kinds below $23), and type 6 (7,000 points) in neither.
let floating = 0, six = inside.has(6);
for (const r of R.rooms) for (const c of R.enter(r.n).creatures) if ((c.kind & 0x7F) < 0x23) { floating++; if ((c.kind & 0x7F) === 6) six = true; }
check(blocks === 97 && floating === 185 && !six, `rewards: ${blocks} in blocks, ${floating} floating in, type 6 in no room`);

// How it works 06: a guardian (types $26-$29) and a door creature ($2A) in rooms 39, 58, 93 and
// 112 and nowhere else; Havok ($25) in rooms 122 and 123; room 8, in the list of doors, has neither.
{
  const has = (n, f) => R.enter(n).creatures.some(c => f(c.kind & 0x7F));
  const guard = R.rooms.filter(r => has(r.n, k => k >= 0x26 && k <= 0x29)).map(r => r.n);
  const door = R.rooms.filter(r => has(r.n, k => k === 0x2A)).map(r => r.n);
  const havok = R.rooms.filter(r => has(r.n, k => k === 0x25)).map(r => r.n);
  check(guard.join() === '39,58,93,112' && door.join() === '39,58,93,112' && havok.join() === '122,123' && !has(8, k => k >= 0x25 && k <= 0x2A),
    `guardians in rooms ${guard.join(', ')}, door creatures in ${door.join(', ')}, Havok in ${havok.join(', ')}; room 8 has none`);
}
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
