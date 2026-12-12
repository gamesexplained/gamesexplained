'use strict';
// Bank 6's routines checked alone against the game's own (check.js), on moments of play with the
// state they read shaken up at random; the cases are gathered where bank 6 calls islands_turn
// ($C3F6, bank 3) each pass, and bank 6 paged in for each.
//   node check-b6.js [cases]
const { check } = require('./check.js');

const N = +(process.argv[2] || 300);
const from = { from: 0xC3F6, fromBank: 3, bank: 6, per: 6, cases: N };
const fill = (S, a, b, rnd, mask = 255) => { for (let x = a; x < b; x++) S.M[x] = rnd(256) & mask; };

let bad = 0;
const run = o => { if (check(Object.assign({}, from, o)).fails) bad++; };

// the map: a section, its scale and its centre
run({ name: 'zoom_map', setup: (S, rnd) => {
  S.M[0xB753] = 1 + rnd(4);
  const at = 0xBB54 + 5 * (S.M[0xB753] - 1);
  S.M[at] = rnd(8);
  S.M[at + 1] = rnd(256); S.M[at + 2] = rnd(2) ? rnd(256) : 0xFF - rnd(4);
  S.M[at + 3] = rnd(256); S.M[at + 4] = rnd(2) ? rnd(256) : 0xFF - rnd(4);
  if (rnd(2)) { S.M[at + 2] = rnd(3); S.M[at + 4] = rnd(3); }
  S.M[0xBB5D] = rnd(2);
  if (rnd(2)) fill(S, 0xBC00, 0xBD00, rnd);
} });

// the world: the island the carrier is near, the carrier put about it
const { loadPort } = require('./port.js');
const H = loadPort().makePort(new Uint8Array(65536), {});
const put24 = (S, a, v) => { S.M[a] = v & 255; S.M[a + 1] = (v >> 8) & 255; S.M[a + 2] = (v >> 16) & 255; };
const islandXZ = (S, k) => {
  const x = H.recip({ h: S.M[0xBC00 + 8 * k] }), z = H.recip({ h: S.M[0xBC01 + 8 * k] });
  return [(x.c << 16 | x.de) & 0xFFFFFF, (z.c << 16 | z.de) & 0xFFFFFF];
};
const nearIsland = (S, rnd, spread) => {
  const k = rnd(32), [x, z] = islandXZ(S, k);
  const d = () => (rnd(2) ? 1 : -1) * rnd(spread);
  put24(S, 0xBD21, x + d()); put24(S, 0xBD26, z + d());
  return k;
};
run({ name: 'island_watch', setup: (S, rnd) => {
  S.regs.ix = 0xBD00;
  S.M[0xBD1A] = rnd(4) ? 0 : 1;
  const x = S.M[0xBD01] | S.M[0xBD02] << 8 | S.M[0xBD03] << 16, z = S.M[0xBD06] | S.M[0xBD07] << 8 | S.M[0xBD08] << 16;
  const d = () => [0x1400, 0x13FF, 0x1401, 0x1300, 0x2000, 0x8000, 0x7F00, 0x400][rnd(8)] * (rnd(2) ? 1 : -1) + rnd(256) - 128;
  put24(S, 0xBD21, x + d()); put24(S, 0xBD26, z + (rnd(2) ? d() : rnd(0x800)));
  S.M[0xBD3A] = rnd(3); S.M[0xBD3B] = rnd(0x50); S.M[0xBD35] = rnd(256); S.M[0xBD39] = rnd(256);
  S.M[0xBB00] = rnd(0x40); S.M[0xB755] = [5, 5, 0x0A, 1, 0x14][rnd(5)]; S.M[0xB990] = rnd(3) ? 0 : 1;
} });
run({ name: 'island_arrive', setup: (S, rnd) => {
  S.regs.ix = 0xBD00;
  S.M[0xBD1A] = 1;
  nearIsland(S, rnd, rnd(2) ? 0x4000 : 0x20000);
  if (rnd(2)) for (let k = 0; k < 32; k++) { S.M[0xBC02 + 8 * k] = rnd(256); S.M[0xBC03 + 8 * k] = rnd(256); S.M[0xBC04 + 8 * k] = rnd(256); S.M[0xBC05 + 8 * k] = rnd(256); }
  for (let a = 0xBDA0; a < 0xC000; a += 0x20) { S.M[a] = rnd(4) ? rnd(256) : 0; S.M[a + 0x0D] = rnd(3) ? rnd(0x15) : 0x0F; S.M[a + 0x1B] = rnd(256); }
  S.M[0xB755] = [5, 0x0A, 1, 0x14][rnd(4)];
} });
run({ name: 'free_slot', setup: (S, rnd) => {
  for (let a = 0xBDA0; a < 0xC000; a += 0x20) { S.M[a] = rnd(8) ? 1 : 0; S.M[a + 0x0D] = [8, 0x0D, 3, 9][rnd(4)]; S.M[a + 0x1B] = rnd(3) ? rnd(256) : 0; }
} });
run({ name: 'vehicle_halt', setup: (S, rnd) => {
  const ix = 0xBD20 + 0x20 * rnd(23);
  S.regs.ix = ix; S.M[ix + 0x0D] = [0x0A, 0x0C, 1, 9][rnd(4)]; S.M[ix + 0x19] = rnd(256);
  S.M[0xA76E] = rnd(2); S.M[0xB755] = [5, 0x0F, 0x14, 1][rnd(4)];
} });
run({ name: 'count_B901', setup: (S, rnd) => { S.M[0xB901] = rnd(256); } });
run({ name: 'nearest_island_4', outs: ['a', 'hl', 'de', 'bc'], setup: (S, rnd) => {
  put24(S, 0xBD81, rnd(1 << 24)); put24(S, 0xBD86, rnd(1 << 24));
} });

// the carrier: fuel, the autopilot, docking, its speed and place
run({ name: 'carrier_turn', setup: (S, rnd) => {
  S.regs.ix = 0xBD20;
  S.M[0xBD39] = rnd(256) & 0xFE; S.M[0xCAF5] = 1 + rnd(3); S.M[0xBD35] = rnd(256); S.M[0xBD37] = rnd(256); S.M[0xBD2C] = rnd(4) ? rnd(256) : 0;
  S.M[0xB98E] = rnd(3) ? 0 : 1; S.M[0xBB36] = rnd(4) ? rnd(0x20) : 0; S.M[0xBB39] = rnd(256); S.M[0xB98F] = rnd(2);
  S.M[0xB974] = rnd(4) ? 0 : 1; S.M[0xBB53] = 1 + rnd(2); S.M[0xBD3A] = rnd(3) ? 0 : 1; S.M[0xBD3B] = 1 + rnd(3);
  S.M[0xB86C] = rnd(3) ? 2 : 1; S.M[0xB755] = [0x12, 0x17, 5, 1][rnd(4)]; S.M[0xB904] = rnd(2); S.M[0xB905] = rnd(256);
  S.M[0xB8FB] = rnd(256); S.M[0xBB06] = rnd(256); S.M[0xB97D] = rnd(2); S.M[0xB990] = rnd(3) ? 0 : 1;
  if (rnd(2)) { for (let k = 0; k < 6; k++) S.M[0xB86D + k] = S.M[0xBD21 + (k < 3 ? k : k + 2)] + (k === 1 || k === 4 ? rnd(4) - 2 : 0); }
  S.M[0xBD24] = rnd(2) ? 0x3C : rnd(256); S.M[0xBD25] = rnd(3) ? 0 : rnd(8);
} });

// the enemy carrier: its orders, sailing and approaching an island, taking it, its missiles and
// drones
const enemySetup = (S, rnd) => {
  S.regs.ix = 0xBD80;
  S.M[0xBD80] |= 1; S.M[0xBD8D] = 1; S.M[0xBD99] |= 1;
  S.M[0xBD9A] = [0, 2, 2, 3, 3, 5, 5][rnd(7)]; S.M[0xBD9B] = rnd(3) ? 1 + rnd(3) : rnd(256); S.M[0xBD8C] = rnd(3) ? 1 + rnd(2) : rnd(256);
  S.M[0xBD9D] = rnd(256); S.M[0xBD9E] = rnd(256); S.M[0xBD95] = rnd(4) ? 0 : rnd(0x40); S.M[0xBD97] = rnd(0x60);
  S.M[0xBB97] = rnd(3); S.M[0xBB98] = rnd(4) ? 0 : 1; S.M[0xBB9D] = 1 + rnd(3); S.M[0xBB9B] = rnd(3) ? 0 : rnd(4);
  S.M[0xBB99] = rnd(4); S.M[0xBB9A] = rnd(4); S.M[0xBB9C] = rnd(4); S.M[0xBB4C] = rnd(2);
  S.M[0xB999] = rnd(4) ? rnd(32) : 0; S.M[0xB9A7] = rnd(3) ? rnd(32) : S.M[0xB999]; S.M[0xB98E] = rnd(4) ? 0 : 1;
  S.M[0xBB3D] = rnd(2) ? S.M[0xB999] : rnd(32); S.M[0xB908] = rnd(2) ? S.M[0xB999] : rnd(32);
  for (const a of [0xB9AF, 0xB9B0, 0xB9B1]) S.M[a] = rnd(6);
  const v = 0xBC02 + 8 * S.M[0xB999]; S.M[v] = rnd(256); S.M[v + 1] = rnd(256);
  for (let a = 0xBDA0; a < 0xC000; a += 0x20) if (rnd(3)) S.M[a] &= 0xFE;
  // near the waypoint now and then
  if (rnd(2)) {
    const k = S.M[0xB9A7], [x, z] = islandXZ(S, k);
    const d = () => (rnd(2) ? 1 : -1) * rnd([0x3000, 0x5000, 0x10000][rnd(3)]);
    put24(S, 0xBD81, x + d()); put24(S, 0xBD86, z + d());
    for (let i = 0; i < 6; i++) S.M[0xB99A + i] = S.M[0xBD81 + (i < 3 ? i : i + 2)];
    if (rnd(2)) S.M[0xB99B] ^= rnd(0x80);
  }
};
run({ name: 'enemy_carrier', setup: enemySetup });
run({ name: 'enemy_sail', setup: enemySetup });
run({ name: 'enemy_approach', setup: enemySetup });
run({ name: 'enemy_capture', setup: (S, rnd) => { enemySetup(S, rnd); S.M[0xBD8C] = 1; S.M[0xBD9B] = 1; } });
run({ name: 'defence_turn', setup: (S, rnd) => {
  S.regs.ix = 0xBD60;
  S.M[0xBD75] = rnd(4); S.M[0xB908] = rnd(32); S.M[0xB9B5] = 1 + rnd(2); S.M[0xB9B6] = rnd(4);
  const v = 0xBC02 + 8 * S.M[0xB908]; S.M[v] = rnd(256); S.M[v + 2] = rnd(256);
  if (rnd(2)) { for (let i = 1; i < 9; i++) S.M[0xBD20 + i] = S.M[0xBD60 + i]; S.M[0xBD22] += rnd(0x80); }
  if (rnd(2)) { for (let i = 1; i < 9; i++) S.M[0xBD80 + i] = S.M[0xBD60 + i]; S.M[0xBD87] += rnd(0x80); }
  for (let a = 0xBDA0; a < 0xC000; a += 0x20) if (rnd(3)) S.M[a] &= 0xFE;
} });
run({ name: 'thing_new', setup: (S, rnd) => {
  S.regs.iy = 0xBDA0 + 0x20 * rnd(17); S.regs.a = rnd(0x15); S.regs.b = rnd(32); S.regs.c = rnd(256);
  S.regs.ix = [0xBD20, 0xBDC0, 0xBE00][rnd(3)];
  S.M[0xB8F9] = 0x20 * rnd(8); S.M[0xB8FA] = 0xBD;
} });
process.exitCode = bad ? 1 : 0;
