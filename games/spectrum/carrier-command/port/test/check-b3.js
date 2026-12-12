'use strict';
// Bank 3's routines checked alone against the game's own (check.js), on moments of play with the
// islands' tables, counters and stocks shaken up at random so that every path runs: most of the
// cases are gathered where bank 6 calls islands_turn ($C3F6) each pass, with bank 3 paged in.
//   node check-b3.js [cases]
const { check } = require('./check.js');

const N = +(process.argv[2] || 300);
const from = { from: 0xC3F6, bank: 3, per: 6, cases: N };
const fill = (S, a, b, rnd, mask = 255) => { for (let x = a; x < b; x++) S.M[x] = rnd(256) & mask; };
const w = (S, a) => S.M[a] | S.M[a + 1] << 8;
const setw = (S, a, v) => { S.M[a] = v & 255; S.M[a + 1] = (v >> 8) & 255; };
// the islands ($BC00, 8 bytes each), their shipments ($BA00, 4 each), the enemy's ships ($BA80)
// and the 19 stocks: on hand ($B818), mark ($B82B), wanted ($B83E, 0 to 2), on order ($B851)
const islands = (S, rnd) => {
  fill(S, 0xBC00, 0xBD00, rnd);
  fill(S, 0xBA00, 0xBAC0, rnd);
  for (let k = 0; k < 19; k++) {
    S.M[0xB818 + k] = rnd(0x70); S.M[0xB82B + k] = rnd(0x40); S.M[0xB83E + k] = rnd(3); S.M[0xB851 + k] = rnd(0x40);
  }
  const k = rnd(19);
  S.M[0xB8EE] = k;
  setw(S, 0xB864, 0xB82B + k); setw(S, 0xB866, 0xB83E + k); setw(S, 0xB868, 0xB851 + k); setw(S, 0xB86A, 0xB818 + k);
  S.M[0xBB3D] = rnd(0x20);
  S.M[0xB908] = rnd(0x20);
};
const vehicle = (S, rnd) => 0xBD00 + 0x20 * rnd(0x18);

let bad = 0;
const run = o => { if (check(Object.assign({}, from, o)).fails) bad++; };

run({ name: 'production', setup: (S, rnd) => { islands(S, rnd); S.M[0xC4F8] = rnd(2) ? 1 : 1 + rnd(4); } });
run({ name: 'supply_turn', setup: (S, rnd) => { islands(S, rnd); S.M[0xB8E9] = rnd(256); } });
run({ name: 'find_stock', outs: ['a', 'cf', 'iy'], setup: islands });
run({ name: 'short_stock', outs: ['cf'], setup: islands });
run({ name: 'order', setup: (S, rnd) => { islands(S, rnd); S.regs.ix = 0xBA00 + 4 * rnd(0x20); S.regs.a = 1 + rnd(0x13); } });
run({ name: 'fleet_turn', setup: (S, rnd) => { islands(S, rnd); S.M[0xB98D] = rnd(2) ? 1 : 2; S.M[0xB8ED] = rnd(16); } });
run({ name: 'network_turn', setup: (S, rnd) => { islands(S, rnd); S.M[0xB9B4] = 1; S.M[0xB9B2] = rnd(2) ? 1 : 3; S.M[0xB9B0] = rnd(0x20); S.M[0xB9B3] = rnd(0x20); } });
run({ name: 'attack_turn', setup: (S, rnd) => { islands(S, rnd); S.M[0xB8EB] = rnd(0x20); } });
run({ name: 'islands_turn', setup: (S, rnd) => {
  islands(S, rnd);
  S.M[0xC4F8] = 1; S.M[0xB98D] = 1; S.M[0xB9B4] = 1; S.M[0xB9B2] = 1; S.M[0xB8EA] = rnd(2); S.M[0xBC02] = rnd(256);
} });
run({ name: 'kill_score', setup: (S, rnd) => {
  const ix = vehicle(S, rnd);
  S.regs.ix = ix; S.M[ix + 0x0D] = 1 + rnd(0x14); S.M[ix + 0x19] = rnd(256);
  setw(S, 0xB95A, 0xBC00 + 8 * rnd(0x20)); S.M[w(S, 0xB95A) + 2] = rnd(256);
} });
run({ name: 'find_drones', outs: ['c', 'hl', 'de', 'zf'], setup: (S, rnd) => {
  for (let k = 0; k < 19; k++) { S.M[0xBDA0 + 32 * k] = rnd(2); S.M[0xBDA0 + 32 * k + 0x0D] = rnd(4) + 0x0E; }
  S.regs.a = rnd(4) + 0x0E;
} });
run({ name: 'depth', from: undefined, outs: ['hl'] });
run({ name: 'depth', outs: ['hl'], setup: (S, rnd) => { S.regs.h = rnd(256); S.regs.l = rnd(256); } });
run({ name: 'damage_screen', setup: (S, rnd) => {
  islands(S, rnd); S.M[0xB93A] = 0; S.M[0xB938] = rnd(256); S.M[0xB939] = rnd(4) === 0 ? 0xFF : rnd(8); fill(S, 0xBB00, 0xBB08, rnd);
} });
run({ name: 'repair_screen', setup: (S, rnd) => { for (let k = 0; k < 8; k++) S.M[0xBB08 + k] = rnd(3); } });
run({ name: 'times_screen', setup: (S, rnd) => { fill(S, 0xBB10, 0xBB30, rnd); if (rnd(4) === 0) S.M.fill(0, 0xBB10, 0xBB30); } });
run({ name: 'vehicles_screen', setup: (S, rnd) => {
  S.M[0xB753] = 3 + rnd(2);
  for (let k = 0; k < 3; k++) { S.M[0xBB77 + k] = rnd(5); S.M[0xBB7A + k] = rnd(5); }
  fill(S, 0xB800, 0xB818, rnd, 0x0F);
  for (let k = 0; k < 0x18; k++) if (rnd(3) === 0) S.M[0xB800 + k] = 0xFF;
  fill(S, 0xB993, 0xB999, rnd);
} });
run({ name: 'new_islands', setup: (S, rnd) => { fill(S, 0xBC00, 0xBD00, rnd); } });
run({ name: 'range_frame', setup: (S, rnd) => {
  S.M[0xB755] = rnd(4) ? 0x0F : 0x0B; S.M[0xB901] = rnd(256); S.M[w(S, 0xB8F9) + 0x1A] = rnd(3);
} });
run({ name: 'pause_screen', setup: (S, rnd) => { S.M[0xB93E] = rnd(2); S.M[0xB951] = rnd(2) ? 0x53 : 0x41; } });
run({ name: 'repair_turn', setup: (S, rnd) => {
  S.M[0xD93A] = rnd(2) ? 1 : 5; S.M[0xBB00] = rnd(0x40); S.M[0xBB02] = rnd(0x40); S.M[0xB8F0] = rnd(4);
  fill(S, 0xB8D8, 0xB8E8, rnd, 3); S.M[0xBB07] = rnd(256);
  setw(S, 0xB8CE, 0xBB00 + rnd(16)); setw(S, 0xB8D0, 0xB8D8 + rnd(8));
  for (let k = 0; k < 16; k++) S.M[0xBB00 + k] = rnd(0x68);
} });
run({ name: 'steer', setup: (S, rnd) => {
  S.M[0xB990] = rnd(4) ? 0 : 1; S.M[0xA76E] = rnd(2); S.M[0xB753] = 1 + rnd(4); S.M[0xB755] = rnd(2) ? 0x0F : 0x0B;
  S.M[0xB9B9] = rnd(2) ? 0xFF : 0; S.M[0xB743] = rnd(3) ? 0 : rnd(256); S.M[0xB744] = rnd(3) ? 0 : rnd(256);
  S.M[0xB72C] = rnd(256); S.M[0xB72F] = rnd(256); S.M[0xB8FB] = rnd(256); S.M[0xB97D] = rnd(2);
  S.M[0xBB36] = rnd(3) ? 0 : rnd(256); S.M[0xBB39] = rnd(3) ? 0 : rnd(256);
  const ix = w(S, 0xB8F9);
  S.M[ix + 0x19] = rnd(256); S.M[ix + 0x18] = rnd(3) ? 0 : rnd(256);
} });
process.exitCode = bad ? 1 : 0;
