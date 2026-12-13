'use strict';
// Bank 7's routines checked alone against the game's own (check.js), on moments of play with the
// state they read shaken up at random; the cases are gathered where bank 6 calls islands_turn
// ($C3F6, bank 3) each pass, and bank 7 paged in for each.
//   node check-b7.js [cases]
const { check } = require('./check.js');
const { loadPort } = require('./port.js');

const N = +(process.argv[2] || 200);
const from = { from: 0xC3F6, fromBank: 3, bank: 7, per: 6, cases: N, ignore: [[0xF52C, 0xF52D]] };
let bad = 0;
const run = o => { if (check(Object.assign({}, from, o)).fails) bad++; };
const H = loadPort().makePort(new Uint8Array(65536), {});
const put24 = (S, a, v) => { S.M[a] = v & 255; S.M[a + 1] = (v >> 8) & 255; S.M[a + 2] = (v >> 16) & 255; };
const get24 = (S, a) => S.M[a] | S.M[a + 1] << 8 | S.M[a + 2] << 16;
const near = (S, a, b, rnd, d) => {
  for (const o of [1, 6]) put24(S, a + o, get24(S, b + o) + (rnd(2) ? 1 : -1) * rnd(d));
};
const islandXZ = (S, k) => {
  const x = H.recip({ h: S.M[0xBC00 + 8 * k] }), z = H.recip({ h: S.M[0xBC01 + 8 * k] });
  return [(x.c << 16 | x.de) & 0xFFFFFF, (z.c << 16 | z.de) & 0xFFFFFF];
};
const setHL = (S, v) => { S.regs.hl = v; S.regs.h = v >> 8; S.regs.l = v & 255; };
const slot = rnd => 0xBDA0 + 0x20 * rnd(17);
// things about ix: at most eight of the kinds the search counts, so its list of nine holds them
const crowd = (S, rnd, ix, d) => {
  let n = 0;
  for (let a = 0xBDA0; a < 0xC000; a += 0x20) {
    if (a === ix) continue;
    let k = [0x0A, 0x0C, 0x14, 0x0B, 0x10, 0x09][rnd(6)];
    if ((k === 0x0A || k === 0x0C || k === 0x14) && ++n > 8) k = 0x10;
    S.M[a] = rnd(4) ? 1 | (rnd(2) << 3) : 0; S.M[a + 0x0D] = k; S.M[a + 0x19] = rnd(256);
    near(S, a, ix, rnd, rnd(2) ? d : d * 8);
  }
};

run({ name: 'near_target', setup: (S, rnd) => {
  const ix = rnd(3) ? slot(rnd) : 0xBD80;
  S.regs.ix = ix;
  setHL(S, [0x14, 0x28, 0xBD20, rnd(0x40)][rnd(4)]);
  crowd(S, rnd, ix, 0x2000);
} });
run({ name: 'map_marks', setup: (S, rnd) => {
  S.M[0xB753] = 1 + rnd(4); S.M[0xB944] = rnd(8); S.M[0xB755] = rnd(2) ? 6 : rnd(8);
  S.M[0xB89D] = rnd(3) ? 1 + rnd(255) : 0;
  const n = ((~S.M[0xB944]) & 7) + 1;
  const sh = v => { v = v << 16 >> 16; return v >> n; };
  const x6 = H.times6_hi({ hl: 0xBD21 }), z6 = H.times6_hi({ hl: 0xBD26 });
  void x6; void z6;
  const t6 = a => ((get24(S, a) * 6) & 0xFFFFFF) >> 8;
  const d = () => (rnd(2) ? 1 : -1) * rnd(rnd(2) ? 0x80 : 0x30);
  const bx = (sh(t6(0xBD21)) + d()) & 0xFFFF, bz = (sh(t6(0xBD26)) + d()) & 0xFFFF;
  S.M[0xB945] = bx & 255; S.M[0xB946] = bx >> 8; S.M[0xB947] = bz & 255; S.M[0xB948] = bz >> 8;
  for (let k = 0; k < 6; k++) S.M[0xBB77 + k] = rnd(6);
  for (let a = 0xBDA0; a < 0xC000; a += 0x20) { S.M[a + 0x0B] = rnd(256); if (rnd(2)) near(S, a, 0xBD20, rnd, 0x8000); }
  for (let a = 0xB89D; a < 0xB8CE; a++) S.M[a] = rnd(256);
} });
run({ name: 'plane_turn', setup: (S, rnd) => {
  const ix = slot(rnd);
  S.regs.ix = ix;
  S.M[ix] = 9; S.M[ix + 0x0D] = 0x0B;
  S.M[ix + 0x1A] = rnd(7); S.M[ix + 0x1B] = rnd(14); S.M[ix + 0x1C] = rnd(3) ? rnd(4) : rnd(256);
  S.M[ix + 0x15] = rnd(256); S.M[ix + 0x18] = rnd(3) ? rnd(0x30) : rnd(256); S.M[ix + 0x19] = rnd(256);
  S.M[ix + 9] = rnd(256); S.M[ix + 0x0B] = rnd(256); S.M[ix + 0x0C] = rnd(256);
  S.M[ix + 4] = rnd(256); S.M[ix + 5] = rnd(4);
  const t = [0xBD20, 0xBD80, slot(rnd)][rnd(3)];
  S.M[ix + 0x16] = t & 255; S.M[ix + 0x17] = t >> 8;
  S.M[ix + 0x1F] = rnd(2) ? S.M[t + 0x0D] : rnd(0x15);
  if (rnd(2)) S.M[t] |= 1;
  crowd(S, rnd, ix, 0x1000);
  S.M[ix] = 9; S.M[ix + 0x0D] = 0x0B;
  near(S, ix, rnd(2) ? 0xBD80 : t, rnd, [0x10, 0x30, 0x800, 0x2000, 0x8000][rnd(5)]);
  S.M[0xBBA6] = rnd(3) ? 0 : 1;
} });
run({ name: 'thing_lost', setup: (S, rnd) => {
  const ix = slot(rnd);
  S.regs.ix = ix;
  S.M[ix] = 1 | (rnd(2) << 3);
  S.M[ix + 0x0D] = [0x0C, 0x0A, 0x14, 0x09, 0x0E, 0x10, 0x0B, rnd(0x15)][rnd(8)];
  S.M[ix + 0x19] = rnd(256); S.M[ix + 0x17] = rnd(2) ? 0xFF : rnd(256);
  if (rnd(3) === 0) { S.M[0xB8F9] = ix & 255; S.M[0xB8FA] = ix >> 8; }
  S.M[0xA76E] = rnd(2); S.M[0xB97D] = rnd(3);
} });
run({ name: 'enemy_alert', setup: (S, rnd) => {
  S.regs.ix = 0xBD80; S.regs.hl = 0; S.regs.h = 0; S.regs.l = 0;
  S.M[0xB9B1] = rnd(12); S.M[0xBD9E] = rnd(256); S.M[0xBB99] = rnd(0x16); S.M[0xBB9A] = rnd(8);
} });
const islands = (S, rnd) => { for (let k = 0; k < 32; k++) S.M[0xBC02 + 8 * k] = rnd(256); };
run({ name: 'island_sides', setup: islands });
run({ name: 'islands_held', setup: islands });
run({ name: 'repairs', setup: (S, rnd) => {
  S.M[0xCB2E] = rnd(2) ? 1 : 1 + rnd(20);
  for (let k = 0; k < 6; k++) { S.M[0xBB77 + k] = rnd(5); S.M[0xB993 + k] = rnd(2) ? 0x48 + rnd(0x1E) : rnd(256); }
} });
run({ name: 'carrier_bands', setup: (S, rnd) => {
  S.regs.ix = 0xBD80;
  const d = [0x300, 0x3E7, 0x3E9, 0x500, 0xD00, 0xDAB, 0xDAD, 0x1B00, 0x1B58, 0x3600, 0x36B0, 0x6D00, 0x6D60, 0x7000, 0xA000][rnd(15)];
  put24(S, 0xBD81, get24(S, 0xBD21) + (rnd(2) ? d : -d)); put24(S, 0xBD86, get24(S, 0xBD26) + (rnd(2) ? 1 : -1) * rnd(d));
  S.M[0xBD9D] = (rnd(256) & 0xF0) | [0, 1, 3, 7, 15, 2, 5][rnd(7)];
  S.M[0xB730] = rnd(3) ? 0 : 1;
} });
run({ name: 'dock_next', setup: (S, rnd) => {
  S.regs.ix = 0xBD80;
  S.M[0xB9A6] = rnd(4); S.M[0xB9A7] = rnd(3) ? rnd(32) : 0;
  islands(S, rnd);
} });
run({ name: 'route_next', setup: (S, rnd) => {
  S.regs.ix = 0xBD80;
  S.M[0xB9A6] = rnd(5); S.M[0xB999] = rnd(3) ? rnd(32) : [0, 0x1F][rnd(2)];
  for (let k = 0; k < 32; k++) S.M[0xBC02 + 8 * k] = rnd(3) ? S.M[0xBC02 + 8 * k] | 2 : rnd(256);
  if (rnd(2)) for (let k = 0; k < 32; k++) S.M[0xBC06 + 8 * k] = rnd(256);
} });
run({ name: 'leave_steps', setup: (S, rnd) => {
  S.regs.ix = 0xBD80;
  S.M[0xBBBE] = rnd(4); S.M[0xBD95] = rnd(0x40); S.M[0xBD9D] = rnd(256); S.M[0xBD9E] = rnd(256);
  S.M[0xBD97] = rnd(256); S.M[0xBD8B] = rnd(256);
  const k = rnd(32), [x, z] = islandXZ(S, k);
  const d = [0x40, 0x200, 0x800, 0x4000][rnd(4)];
  put24(S, 0xBD81, x + (rnd(2) ? 1 : -1) * rnd(d)); put24(S, 0xBD86, z + (rnd(2) ? 1 : -1) * rnd(d));
  S.M[0xBBBF] = rnd(2) ? k : rnd(32);
} });
run({ name: 'smoke', setup: (S, rnd) => {
  S.regs.ix = 0xBD40;
  const k = rnd(32), a = 0xBC00 + 8 * k;
  S.M[0xB95A] = a & 255; S.M[0xB95B] = a >> 8;
  S.M[a + 2] = rnd(256) | (rnd(2) << 4);
  for (let t = 0xBDA0; t < 0xC000; t += 0x20) if (rnd(2)) S.M[t] &= ~1;
} });
process.exit(bad ? 1 : 0);
