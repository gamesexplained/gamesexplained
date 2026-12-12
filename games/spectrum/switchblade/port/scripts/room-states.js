'use strict';
// A moment of play in every room of the map, for the lockstep (test/lockstep.js "r-"): the sessions
// reach only the rooms near the start, so the creatures of the rest (and the handlers they run)
// would otherwise never be compared. From one session's moment at the main loop, Hiro is put at
// each place of the map (row $69DF, column $69E0; the rows' columns from the table at $7048) and the
// game's own enter_room ($95C3) is run on the machine, returning into the main loop ($8DFE), where
// the state is saved as work/states/r-RR-CC.json. Hiro keeps the place in the room he had.
//   node room-states.js [the state to start from]
const lib = require('../test/lib.js');

const from = process.argv[2] || 's1-010000.json';
const M0 = lib.memory().ram;
let n = 0;
for (let row = 0; row < 0x14; row++) {
  for (let i = 0; i < M0[0x70C7 + row]; i++) {
    const col = M0[0x7048 + M0[0x70DB + row] + i];
    const m = lib.restore(lib.readState(from));
    if (m.cpu.pc !== lib.MAIN_LOOP) throw new Error(from + ' is not at the main loop');
    m.ram[0x69DF] = row; m.ram[0x69E0] = col;
    m.cpu.iy = 0x5D00;
    m.cpu.push(lib.MAIN_LOOP);
    m.cpu.pc = 0x95C3;
    let steps = 0;
    while (m.cpu.pc !== lib.MAIN_LOOP) { m.step(); if (++steps > 5e7) throw new Error('enter_room did not return'); }
    const name = 'r-' + row.toString(16).padStart(2, '0') + '-' + col.toString(16).padStart(2, '0');
    lib.writeState(name, m);
    n++;
  }
}
console.log(n + ' rooms written to work/states/r-*.json');
// and the end of the game, which random play never reaches: in each room with the final enemy
// (type $25, the face that dissolves when it dies), that enemy set dying (bit 5 of its $10), so the
// dissolve, the shield, the wait for fire and the return to the title all run
for (const f of lib.states('r-')) {
  if (f.includes('dying')) continue;
  const m = lib.restore(lib.readState(f));
  for (let h = 0x5E; h < 0x66; h++) {
    if (!(m.ram[h << 8 | 2] & 1) || m.ram[h << 8 | 0x1C] !== 0x25) continue;
    m.ram[h << 8 | 0x10] |= 0x20;
    lib.writeState(f.replace('.json', '-dying'), m);
    console.log(f.replace('.json', '-dying.json') + ': slot $' + h.toString(16));
  }
}
