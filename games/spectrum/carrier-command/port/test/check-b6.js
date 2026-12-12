'use strict';
// Bank 6's routines checked alone against the game's own (check.js), on moments of play with the
// state they read shaken up at random; the cases are gathered where bank 6 calls islands_turn
// ($C3F6, bank 3) each pass, and bank 6 paged in for each.
//   node check-b6.js [cases]
const { check } = require('./check.js');

const N = +(process.argv[2] || 300);
// $F52C holds the stack pointer the collisions ($F4CF) save to escape by: the port's stack is not
// the game's, so it is left out as lockstep.js leaves it out.
const from = { from: 0xC3F6, fromBank: 3, bank: 6, per: 6, cases: N, ignore: [[0xF52C, 0xF52D]] };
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

// a vehicle on the deck: up the lift, round the deck, back down
run({ name: 'deck_turn', setup: (S, rnd) => {
  const ix = 0xBFC0 + 0x20 * rnd(2);
  S.regs.ix = ix; S.M[ix] = 1; S.M[ix + 0x0D] = 9; S.M[ix + 0x19] = rnd(4); S.M[ix + 0x1A] = rnd(4); S.M[ix + 0x1B] = rnd(20);
  S.M[0xB972] = rnd(2); S.M[0xB973] = rnd(2); S.M[0xB97D] = rnd(3);
  const pos = () => [rnd(256), rnd(256), (rnd(0x30) - 0x18) & 255, (rnd(0x50) - 0x28) & 255][rnd(4)];
  for (const a of [0xB975, 0xB977, 0xB979, 0xB97B]) { S.M[a] = pos(); S.M[a + 1] = pos(); }
  if (rnd(3) === 0) { S.M[0xB979] = S.M[0xB975]; S.M[0xB97A] = S.M[0xB976]; }
  if (rnd(3) === 0) { S.M[0xB975] = 0; S.M[0xB976] = (-(((S.M[ix + 0x19] & 3) ^ 3) * 6 + 0x20)) & 255; }
  S.M[0xBD2A] = rnd(256); S.M[0xBD2B] = rnd(256);
} });

// a Manta: in its bay, lifting off, flying under orders, coming home, landing on deck or on a
// runway
const mantaSetup = (S, rnd) => {
  const ix = 0xBDA0 + 0x20 * rnd(17);
  S.regs.ix = ix; S.M[ix] = 9; S.M[ix + 0x0D] = 0x0A;
  S.M[ix + 0x19] = (rnd(4) ? 0x20 : 0) | (rnd(2) ? 0x40 : 0) | (1 + rnd(3)); S.M[ix + 0x1A] = rnd(8);
  S.M[ix + 0x1B] = rnd(3) ? 1 + rnd(4) : rnd(256); S.M[ix + 0x1C] = rnd(3) ? 1 : rnd(256); S.M[ix + 0x1D] = rnd(3) ? rnd(11) | (rnd(2) ? 0x80 : 0) : 0;
  S.M[ix + 0x1E] = rnd(256); S.M[ix + 0x18] = rnd(3) ? rnd(256) : rnd(3); S.M[ix + 0x1F] = 1 + rnd(3); S.M[ix + 0x16] = rnd(256);
  S.M[ix + 0x15] = rnd(4) ? rnd(0x40) : rnd(256); S.M[ix + 0x17] = rnd(0x60); S.M[ix + 9] = rnd(3) ? rnd(8) : rnd(256);
  S.M[ix + 0x0B] = [0xC0, 0x80, 0x40, 0, rnd(256)][rnd(5)]; S.M[ix + 0x0C] = rnd(3) ? (rnd(9) - 4) & 255 : rnd(256);
  // near the carrier, its runway's end, or anywhere
  const where = rnd(3);
  const base = where === 0 ? 0xBD21 : 0xBD01;
  for (let i = 0; i < 8; i++) S.M[ix + 1 + i] = S.M[base + i];
  const shift = [0, 0x20, 0x100, 0x1000, 0x8000][rnd(5)];
  const x = (S.M[ix + 1] | S.M[ix + 2] << 8 | S.M[ix + 3] << 16) + (where === 1 ? 0xCE4 : 0) + (rnd(2) ? 1 : -1) * rnd(shift + 1);
  const z = (S.M[ix + 6] | S.M[ix + 7] << 8 | S.M[ix + 8] << 16) + (where === 1 ? 0x8F2 : 0) + (rnd(2) ? 1 : -1) * rnd(shift + 1);
  put24(S, ix + 1, x); put24(S, ix + 6, z);
  S.M[ix + 4] = rnd(256); S.M[ix + 5] = rnd(3);
  for (let i = 0; i < 6; i++) S.M[0xD5BB + i] = S.M[0xBD01 + (i < 3 ? i : i + 2)] + (i === 3 ? 0xF2 : i === 4 ? 8 : 0);
  const n = S.M[ix + 0x19] & 3, slot = 0xB888 + 7 * (n - 1);
  S.M[slot] = rnd(3); for (let i = 1; i < 7; i++) S.M[slot + i] = S.M[ix + (i < 4 ? i : i + 2)] + (i === 2 || i === 5 ? rnd(8) - 4 : 0);
  const isl = 0xBC00 + 8 * rnd(32); S.M[0xB95A] = isl & 255; S.M[0xB95B] = 0xBC; S.M[isl + 3] = rnd(256); S.M[isl + 5] = rnd(256);
  S.M[0xD7D6] = 1 + rnd(4); S.M[0xBB7A] = rnd(3); S.M[0xBB7B] = rnd(3); S.M[0xBB7C] = rnd(3);
  S.M[0xBD35] = rnd(3) ? rnd(0x10) : rnd(256); S.M[0xBD2C] = rnd(3) ? (rnd(5) - 2) & 255 : rnd(256);
  S.M[0xB9B8] = rnd(3); S.M[0xB9B7] = rnd(4) | (rnd(2) ? 0x80 : 0); S.M[0xB755] = [0x12, 0x17, 5][rnd(3)]; S.M[0xB990] = rnd(3) ? 0 : 1;
};
run({ name: 'manta_turn', setup: mantaSetup });
const walrusSetup = (S, rnd) => {
  const ix = 0xBDA0 + 0x20 * rnd(17);
  S.regs.ix = ix; S.M[ix] = 1 | (rnd(2) ? 2 : 0); S.M[ix + 0x0D] = 0x0C;
  S.M[ix + 0x19] = (rnd(4) ? 0x20 : 0) | (rnd(2) ? 0x40 : 0) | (rnd(4) ? 0x80 : 0) | (1 + rnd(3)); S.M[ix + 0x1A] = rnd(8);
  S.M[ix + 0x1B] = rnd(3) ? 1 + rnd(4) : rnd(256); S.M[ix + 0x1C] = rnd(3) ? 1 : rnd(256); S.M[ix + 0x1D] = rnd(256);
  S.M[ix + 0x1E] = rnd(256); S.M[ix + 0x18] = rnd(3) ? rnd(256) : rnd(3); S.M[ix + 0x1F] = rnd(256); S.M[ix + 0x16] = rnd(256);
  S.M[ix + 0x15] = rnd(4) ? rnd(0x20) : rnd(256); S.M[ix + 0x17] = rnd(0x20); S.M[ix + 9] = rnd(3) ? 0 : rnd(256);
  S.M[ix + 0x0B] = [0xC0, 0x80, 0x40, 0, rnd(256)][rnd(5)]; S.M[ix + 0x0C] = rnd(3) ? (rnd(9) - 4) & 255 : rnd(256);
  // at the carrier, near its stern, by the island, or anywhere
  const where = rnd(4);
  const base = where === 2 ? 0xBD01 : 0xBD21;
  for (let i = 0; i < 8; i++) S.M[ix + 1 + i] = S.M[base + i];
  const shift = [0, 0x8, 0x20, 0x100, 0x1000, 0x8000][rnd(6)];
  const x = (S.M[ix + 1] | S.M[ix + 2] << 8 | S.M[ix + 3] << 16) + (rnd(2) ? 1 : -1) * rnd(shift + 1);
  const z = (S.M[ix + 6] | S.M[ix + 7] << 8 | S.M[ix + 8] << 16) + (rnd(2) ? 1 : -1) * rnd(shift + 1);
  put24(S, ix + 1, x); put24(S, ix + 6, z);
  S.M[ix + 4] = 0; S.M[ix + 5] = 0;
  const n = S.M[ix + 0x19] & 3, slot = 0xB873 + 7 * (n - 1);
  S.M[slot] = rnd(3); for (let i = 1; i < 7; i++) S.M[slot + i] = S.M[ix + (i < 4 ? i : i + 2)] + (i === 2 || i === 5 ? rnd(8) - 4 : 0);
  S.M[0xBB77] = rnd(3); S.M[0xBB78] = rnd(3); S.M[0xBB79] = rnd(3); S.M[0xBB76] = rnd(3);
  S.M[0xBD35] = rnd(3) ? rnd(0x10) : rnd(256); S.M[0xBD2C] = rnd(3) ? (rnd(5) - 2) & 255 : rnd(256);
  S.M[0xBD2B] = rnd(256); S.M[0xB9B8] = rnd(3); S.M[0xB990] = rnd(3) ? 0 : 1;
};
run({ name: 'walrus_turn', setup: walrusSetup });
const shotSetup = kind => (S, rnd) => {
  const ix = 0xBDA0 + 0x20 * rnd(17);
  S.regs.ix = ix; S.M[ix] = 9; S.M[ix + 0x0D] = kind;
  S.M[ix + 0x1B] = rnd(3) ? [0x27, 0x31, 0x26, 0x30][rnd(4)] : rnd(0x40);
  S.M[ix + 0x0C] = rnd(256); S.M[ix + 0x15] = rnd(3) ? 0x30 + rnd(0x20) : rnd(256);
  S.M[ix + 9] = rnd(3) ? (rnd(0x20) - 0x10) & 255 : rnd(256); S.M[ix + 0x0B] = rnd(256); S.M[ix + 0x0A] = rnd(256);
  // a target among the things, of the kind it was or not, or none
  const t = 0xBD00 + 0x20 * rnd(24), how = rnd(4);
  S.M[ix + 0x16] = how === 0 ? 0 : t & 255; S.M[ix + 0x17] = how === 0 ? [0, 0xFF][rnd(2)] : t >> 8;
  S.M[ix + 0x1F] = rnd(3) ? S.M[t + 0x0D] : rnd(0x15);
  if (rnd(4) === 0) S.M[t] &= 0xFE;
  const base = rnd(2) ? t + 1 : 0xBD21;
  for (let i = 0; i < 8; i++) S.M[ix + 1 + i] = S.M[base + i];
  const shift = [0x20, 0x100, 0x1000, 0x8000][rnd(4)];
  put24(S, ix + 1, (S.M[ix + 1] | S.M[ix + 2] << 8 | S.M[ix + 3] << 16) + (rnd(2) ? 1 : -1) * rnd(shift + 1));
  put24(S, ix + 6, (S.M[ix + 6] | S.M[ix + 7] << 8 | S.M[ix + 8] << 16) + (rnd(2) ? 1 : -1) * rnd(shift + 1));
  S.M[ix + 4] = rnd(256); S.M[ix + 5] = rnd(3) ? rnd(4) : rnd(256);
};
run({ name: 'shot_turn', setup: shotSetup(0x0D) });
run({ name: 'missile_turn', setup: shotSetup(0x10) });
// any other kind: its bytes at random, near the carrier, the enemy's or the island
const kindSetup = (kind, more) => (S, rnd) => {
  const ix = 0xBDA0 + 0x20 * rnd(17);
  S.regs.ix = ix; S.M[ix] = 1 | (rnd(2) ? 8 : 0); S.M[ix + 0x0D] = kind;
  for (const k of [9, 0x0A, 0x0B, 0x0C, 0x15, 0x16, 0x17, 0x18, 0x19, 0x1A, 0x1B, 0x1C, 0x1D, 0x1E, 0x1F]) S.M[ix + k] = rnd(256);
  for (const k of [0x18, 0x1B]) if (rnd(2)) S.M[ix + k] = 1 + rnd(3);
  const base = [0xBD21, 0xBD81, 0xBD01][rnd(3)];
  for (let i = 0; i < 8; i++) S.M[ix + 1 + i] = S.M[base + i];
  const shift = [0x20, 0x100, 0x1000, 0x8000][rnd(4)];
  put24(S, ix + 1, (S.M[ix + 1] | S.M[ix + 2] << 8 | S.M[ix + 3] << 16) + (rnd(2) ? 1 : -1) * rnd(shift + 1));
  put24(S, ix + 6, (S.M[ix + 6] | S.M[ix + 7] << 8 | S.M[ix + 8] << 16) + (rnd(2) ? 1 : -1) * rnd(shift + 1));
  S.M[ix + 4] = rnd(256); S.M[ix + 5] = rnd(3) ? rnd(4) : rnd(256);
  // the island the game is at, and some of our vehicles about
  const isl = 0xBC00 + 8 * rnd(32); S.M[0xB95A] = isl & 255; S.M[0xB95B] = 0xBC;
  S.M[isl + 2] = rnd(256); S.M[isl + 3] = rnd(256); S.M[0xB908] = rnd(32);
  for (let k = 0; k < rnd(4); k++) { const v = 0xBDA0 + 0x20 * rnd(19); if (v !== ix) { S.M[v] |= 1; S.M[v + 0x0D] = [0x0A, 0x0C][rnd(2)]; } }
  if (more) more(S, rnd, ix);
};
run({ name: 'debris_turn', setup: kindSetup(8, (S, rnd, ix) => { if (rnd(2)) S.M[ix + 0x16] = (rnd(0x20) - 0x10) & 255; }) });
run({ name: 'turret_turn', setup: kindSetup(0x0F, (S, rnd, ix) => {
  S.M[ix + 0x1A] = rnd(3);
  const t = [0xBD20, 0xBD80, 0xBDA0 + 0x20 * rnd(19)][rnd(3)];
  S.M[ix + 0x16] = t & 255; S.M[ix + 0x17] = t >> 8; S.M[ix + 0x1F] = rnd(2) ? S.M[t + 0x0D] : rnd(0x15);
  if (rnd(2)) { S.M[ix + 0x1B] = [1, 2, 5, 6, 0x32][rnd(5)]; }
}) });
run({ name: 'bomb_turn', setup: kindSetup(0x11, (S, rnd, ix) => { if (rnd(2)) S.M[ix + 0x1B] = 0x31; if (rnd(2)) S.M[ix + 5] = 0; }) });
run({ name: 'flare_turn', setup: kindSetup(0x12, (S, rnd, ix) => { if (rnd(2)) S.M[ix + 0x1B] = 0x45; }) });
run({ name: 'pod_turn', setup: kindSetup(0x13, (S, rnd, ix) => { if (rnd(2)) S.M[ix + 5] = 0; if (rnd(2)) S.M[ix + 0x1C] = 0x80 + rnd(0x10); }) });
run({ name: 'drone_turn', setup: kindSetup(0x14, (S, rnd, ix) => {
  S.M[ix] = 9 | (rnd(4) ? 0 : 2);
  S.M[ix + 0x1A] = rnd(10); S.M[ix + 0x18] = rnd(4) ? 1 + rnd(0x40) : rnd(2);
  S.M[ix + 0x1C] = rnd(3) ? 1 + rnd(5) : 1;
  const home = rnd(4) ? S.M[0xB908] : rnd(32);
  S.M[ix + 0x19] = home << 3 | rnd(8);
  S.M[0xBC00 + ((S.M[0xB908] * 8 + 4) & 255)] = rnd(3) ? 0x80 | rnd(128) : rnd(256);
  const t = [0xBD20, 0xBD80, 0xBDA0 + 0x20 * rnd(19)][rnd(3)];
  S.M[ix + 0x16] = t & 255; S.M[ix + 0x17] = t >> 8; S.M[ix + 0x1F] = rnd(3) ? S.M[t + 0x0D] : rnd(0x15);
  if (rnd(3) === 0) { for (let i = 0; i < 8; i++) S.M[ix + 1 + i] = S.M[(rnd(2) ? t : 0xBD60) + 1 + i]; S.M[ix + 2] += rnd(3) - 1; S.M[ix + 7] += rnd(3) - 1; S.M[ix + 5] = 0; S.M[ix + 4] = rnd(256); }
  S.M[ix + 9] = rnd(3) ? (rnd(0x30) - 0x18) & 255 : rnd(256); S.M[ix + 0x0C] = rnd(3) ? (rnd(0x20) - 0x10) & 255 : rnd(256);
  S.M[ix + 0x15] = rnd(0x80);
}) });
// collisions: a thing among others crowded about it, of all kinds and both sides
const crowdSetup = (S, rnd) => {
  const n = 5 + rnd(19), ix = 0xBD00 + 0x20 * n;
  S.regs.ix = ix; S.M[0xC834] = n;
  const kinds = [1, 2, 3, 4, 5, 6, 7, 9, 0x0A, 0x0B, 0x0C, 0x0D, 0x0E, 0x0F, 0x10, 0x11, 0x12, 0x13, 0x14, 8];
  const near = (t, from, spread) => {
    for (let i = 0; i < 8; i++) S.M[t + 1 + i] = S.M[from + 1 + i];
    put24(S, t + 1, (S.M[t + 1] | S.M[t + 2] << 8 | S.M[t + 3] << 16) + rnd(2 * spread + 1) - spread);
    put24(S, t + 6, (S.M[t + 6] | S.M[t + 7] << 8 | S.M[t + 8] << 16) + rnd(2 * spread + 1) - spread);
    S.M[t + 4] = rnd(256); S.M[t + 5] = rnd(3) ? 0 : rnd(4);
  };
  const base = [0xBD20, 0xBD80, 0xBD40, 0xBD60][rnd(4)];
  S.M[ix] = 1 | (rnd(2) ? 8 : 0); S.M[ix + 0x0D] = kinds[7 + rnd(12)];
  for (const k of [9, 0x0B, 0x0C, 0x15, 0x17, 0x19, 0x1A, 0x1B, 0x1D, 0x1E]) S.M[ix + k] = rnd(256);
  if (rnd(2)) S.M[ix + 0x1D] &= 0x3F;
  near(ix, base, [0x40, 0x100, 0x400][rnd(3)]);
  for (let t = 0xBD20; t < ix; t += 0x20) {
    if (rnd(3) === 0) continue;
    if (t >= 0xBDA0) { S.M[t] = rnd(4) ? 1 | (rnd(2) ? 8 : 0) | (rnd(4) ? 0 : 2) : 0; S.M[t + 0x0D] = kinds[rnd(kinds.length)]; }
    for (const k of [0x0B, 0x0C, 0x15, 0x19, 0x1A, 0x1B, 0x1E]) if (rnd(2)) S.M[t + k] = rnd(256);
    S.M[t + 0x1D] = rnd(3) ? 0 : rnd(256);
    if (rnd(2)) near(t, ix, [0x20, 0x80, 0x300][rnd(3)]);
  }
  const isl = 0xBC00 + 8 * rnd(32); S.M[0xB95A] = isl & 255; S.M[0xB95B] = 0xBC;
  for (let i = 2; i < 6; i++) if (rnd(2)) S.M[isl + i] = rnd(256);
  S.M[0xB908] = rnd(32); S.M[0xBB00 + rnd(8)] = rnd(3) ? rnd(256) : 0;
  S.M[0xB755] = rnd(2) ? 0x0F : 0x12; if (rnd(2)) S.M[0xB8F9] = ix & 255, S.M[0xB8FA] = ix >> 8;
};
run({ name: 'collide', setup: crowdSetup });
run({ name: 'explode', setup: kindSetup(0x10, (S, rnd, ix) => { S.M[ix + 0x0D] = rnd(0x15); }) });
run({ name: 'vehicle_page', setup: (S, rnd) => {
  S.M[0xB753] = 3 + rnd(2); S.M[0xBB95] = 1 + rnd(3); S.M[0xBB96] = 1 + rnd(3);
  for (let i = 0; i < 6; i++) S.M[0xBB77 + i] = rnd(3) ? 4 : rnd(5);
  S.M[0xBB5B] = rnd(8); S.M[0xBB5C] = rnd(8);
  const l = 0xB800 + rnd(0x80); S.M[0xB90E] = l & 255; S.M[0xB90F] = l >> 8;
  for (let i = 0; i < 3; i++) S.M[l + i] = rnd(3) ? rnd(8) : 0xFF;
  for (let i = 0; i < 0x20; i++) S.M[0xBB7D + i] = rnd(256);
  for (let i = 0; i < 6; i++) S.M[0xB8D2 + i] = rnd(10);
} });
run({ name: 'stores_page', setup: (S, rnd) => {
  S.M[0xB8DC] = rnd(5); S.M[0xB970] = rnd(19);
  for (let i = 0; i < 0x40; i++) S.M[0xB818 + i] = rnd(4) ? rnd(100) : rnd(256);
  for (let i = 0; i < 19; i++) S.M[0xB83E + i] = rnd(3);
} });
run({ name: 'radar_page', setup: (S, rnd) => {
  for (let i = 0; i < 0x12; i++) S.M[0xB967 + i] = rnd(256);
  for (const a of [0xB967, 0xB969, 0xB975, 0xB977]) { S.M[a] = 0x20 + rnd(0x20); S.M[a + 1] = 0x40 + rnd(0x40); }
  S.M[0xB972] = rnd(2); S.M[0xB973] = rnd(2);
} });
run({ name: 'map_click', setup: (S, rnd) => {
  S.M[0xB752] = rnd(4); S.M[0xB753] = 1 + rnd(4); S.M[0xB745] = rnd(256); S.M[0xB746] = rnd(0x80);
  const z = 0xBB54 + 5 * rnd(4); S.M[0xBB59] = z & 255; S.M[0xBB5A] = z >> 8;
  S.M[z] = rnd(8); S.M[z + 1] = rnd(256); S.M[z + 2] = rnd(2) ? rnd(0x18) : (0x100 - rnd(0x18)) & 255; S.M[z + 3] = rnd(256); S.M[z + 4] = rnd(2) ? rnd(0x10) : (0x100 - rnd(0x10)) & 255;
} });
for (const name of ['arrow', 'pointer_big', 'pointer_at']) run({ name, setup: (S, rnd) => {
  S.regs.a = rnd(256); S.regs.hl = ((rnd(0x30) - 0x18) & 255) << 8 | ((rnd(0x40) - 0x20) & 255); S.regs.h = S.regs.hl >> 8; S.regs.l = S.regs.hl & 255;
} });
run({ name: 'panel_frame' });
run({ name: 'fitting_has', setup: (S, rnd) => {
  S.regs.a = 1 + rnd(3); S.regs.hl = [0xB800, 0xB80C][rnd(2)]; S.regs.h = S.regs.hl >> 8; S.regs.l = S.regs.hl & 255;
  S.regs.af_ = (1 + rnd(3)) << 8; S.M[0xB753] = 3 + rnd(2);
  for (let i = 0; i < 0x18; i++) S.M[0xB800 + i] = rnd(4) ? rnd(8) : 0xFF;
} });
// firing: the vehicle in control, its weapon chosen and its fittings, the lock and the stores
run({ name: 'fire_check', setup: (S, rnd) => {
  const ix = 0xBD20 + 0x20 * rnd(23); S.M[0xB8F9] = ix & 255; S.M[0xB8FA] = ix >> 8;
  S.M[ix] |= 1; S.M[ix + 0x19] = rnd(256); S.M[ix + 0x15] = rnd(4) ? rnd(0x60) : rnd(256);
  S.M[0xA76E] = rnd(4) ? 0 : 1; S.M[0xB751] = rnd(4) ? 1 : rnd(4);
  S.M[0xB753] = 2 + rnd(3); S.M[0xBB6F] = 1 + rnd(3); S.M[0xBB76] = 1 + rnd(3);
  for (let i = 0; i < 0x18; i++) S.M[0xB800 + i] = rnd(4) ? rnd(8) : 0xFF;
  S.M[0xB9B9] = [0, 0xFF, 0x0C, rnd(256)][rnd(4)]; S.M[0xB9BA] = rnd(2) ? S.M[0xB755] : rnd(256);
  const t = 0xBD20 + 0x20 * rnd(23); S.M[0xB9CA] = t & 255; S.M[0xB9CB] = t >> 8; S.M[0xB9BF] = t & 255; S.M[0xB9C0] = t >> 8;
  S.M[0xB9C1] = rnd(0x15); S.M[0xB9BB] = rnd(256); S.M[0xB9BD] = rnd(256);
  S.M[0xB7C5] = rnd(2) ? 0 : rnd(4); S.M[0xBB04] = rnd(256); S.M[0xBB30] = rnd(4); S.M[0xB8F0] = rnd(0x24); S.M[0xBB03] = rnd(256);
  for (let i = 0; i < 4; i++) S.M[0xB9D3 + i] = rnd(3);
  S.M[0xB8FF] = rnd(4);
} });
const routeSetup = (S, rnd) => {
  S.M[0xB999] = rnd(32);
  for (let i = 0; i < 32; i++) { S.M[0xBC00 + 8 * i + 2] = rnd(256); S.M[0xBC00 + 8 * i + 6] = rnd(256); S.M[0xBC00 + 8 * i + 7] = rnd(256); }
  for (const a of [0xB9A8, 0xB9AA, 0xB9AC]) { const n = rnd(4) ? rnd(32) : 0xFF; S.M[a + 1] = n; S.M[a] = rnd(8); }
};
for (const name of ['route_a', 'route_b', 'route_c', 'neighbours_back', 'neighbours_on']) run({ name, setup: routeSetup });
process.exitCode = bad ? 1 : 0;
