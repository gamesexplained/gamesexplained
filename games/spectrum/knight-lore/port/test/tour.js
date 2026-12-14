'use strict';
// Moments of play in every room, for the checks: from a moment of play, Sabreman is sent through a
// doorway of each room in the room table ($6251) as the game's exit_room sends him (his records
// kept as the place to come back to, on into the room loop), then played on by the seeded player.
//   node tour.js [passes] [every]     saves work/states/t<room>-p<n>.json
const lib = require('./lib.js');
const { player } = require('./sessions.js');

// the rooms in the table: [room, length, ...], each entry's length counted from its length byte
function rooms(M) {
  const out = [];
  for (let hl = 0x6251; hl < 0x6BD1; hl += 1 + M[hl + 1]) out.push(M[hl]);
  return out;
}
// The edges, as the last room left them: X or Y 0 or $FF, and the sum of X and Y the arch of the
// doorway he comes in by has (place_at_door's door_height)
const EDGES = [[1, 0, 0x37], [1, 0xFF, 0xAE], [2, 0, 0x51], [2, 0xFF, 0xC8]];
function enter(base, room, edge) {
  const m = lib.restore(base);
  const M = m.ram, [axis, v] = edge;
  M[0x5C10] = room; M[0x5C30] = room;
  M[0x5C09] = M[0x5C29] = 0x80; M[0x5C0A] = M[0x5C2A] = 0x80;
  M[0x5C08 + axis] = v; M[0x5C28 + axis] = v;
  M[0x5C14] |= 0x30;
  for (let k = 0; k < 0x40; k++) M[0xD161 + k] = M[0x5C08 + k];
  M[0xD171] = M[0xD161]; M[0xD191] = M[0xD181]; M[0xD161] = 0x78; M[0xD181] = 0x78;
  m.cpu.pc = 0xAFBA; m.cpu.sp = 0x5BA0; m.cpu.ix = 0x5C08;
  m.runPasses(1, 50);
  return m;
}
const door = (M, sum) => [0, 1, 2, 3].some(k => { const iy = 0x5C88 + 0x40 * k; return M[iy] < 6 && ((M[iy + 1] + M[iy + 2]) & 255) === sum; });

if (require.main === module) {
  const passes = +(process.argv[2] || 60), every = +(process.argv[3] || 20);
  const base = lib.readState(process.env.TOUR_FROM || 's1-p0040.json');
  const list = rooms(lib.restore(base).ram);
  const t = Date.now();
  let saved = 0, doorless = 0;
  for (const room of list) {
    let m = null;
    for (const e of EDGES) { const mm = enter(base, room, e); if (door(mm.ram, e[2])) { m = mm; break; } }
    if (!m) { m = enter(base, room, EDGES[0]); doorless++; }
    const input = player(lib.makeRnd(room * 104729 + 1));
    for (let n = 1; n <= passes; n++) {
      input(n, m);
      let stuck = 0;
      while (!m.runPasses(1, 50)) { if (++stuck > 400) break; input(n, m); }
      if (n % every === 0 && m.cpu.pc === lib.PASS_AT) { lib.writeState('t' + room.toString(16).padStart(2, '0') + '-p' + String(n).padStart(3, '0'), m); saved++; }
    }
  }
  console.log(list.length + ' rooms, ' + doorless + ' with no doorway found, ' + saved + ' states, ' + (Date.now() - t) + ' ms');
}
module.exports = { rooms, enter };
