'use strict';
// The routines play seldom reaches, each checked alone against the game's (check.js) on moments of
// real play changed just before the call (kit/skills/core/70-minisite/play.md allows states made
// from real moments): an offer's answer to every character and in every kind of shop, the
// yeoman's arrest, the telestone's view, a pickpocket, the characters' rarer states, the locked
// houses' wheels and doors, the money sums, and a thing shown at the player's feet. Each check
// names the places in the game's code it must run (reach), so a setup that missed its path fails.
//   node test/t-rare.js [name ...]
const { check, cases, LABELS } = require('./check.js');
const DOORS = require('./doors.json');

const RECORDS = Array.from({ length: 12 }, (_, k) => 0xB945 + 0x29 * k);   // the characters, skar first
const WANTED = [0x32, 0x31, 0x2A, 0x2B, 0x1D, 0x0F, 0x28, 0x1E, 0x1F, 0x20, 0x21, 0x02, 0x37, 0x3B, 0x18];
const pick = (rnd, list) => list[Math.floor(rnd() * list.length) % list.length];
const n = (rnd, k) => Math.floor(rnd() * k) % k;
const bcd = rnd => { const d = n(rnd, 100); return (Math.floor(d / 10) << 4) | (d % 10); };
const money = (M, at, rnd, top) => { for (let k = 0; k < 4; k++) M[at + k] = k < top ? bcd(rnd) : 0; };
const item = rnd => (rnd() < 0.5 ? pick(rnd, WANTED) : 1 + n(rnd, 0x3B)) | (rnd() < 0.2 ? 0x80 : 0);
// the three things carried, packed to the front as the panel keeps them, and the line selected
// (0 the money)
const carry = (M, rnd) => {
  const k = n(rnd, 4);
  for (let j = 0; j < 3; j++) M[0xB14F + j] = j < k ? item(rnd) : 0;
  M[0xB152] = n(rnd, k + 1);
};

// moments of play from inside rooms of each kind and in the streets: the game's tick ($8121)
const PLACES = [null, 10, 13, 5, 8, 4, 41, 43, 19, 38, 46, 97, 1, 76];
const base = (seeds = [1, 2]) => {
  const out = [];
  for (const room of PLACES) {
    const player = room === null ? { explore: true } : { explore: true, start: DOORS[room] };
    out.push(...cases(LABELS.get('game_tick'), { seeds, frames: 1500, per: 8, every: 37, player, tag: 'rare' + room }));
  }
  return out;
};
const o = { seed: 11 };

const T = {
  // an offer's answer, the wait run out: a shop's keeper, a buyer, a character (every one of the
  // twelve in the table at $84CA), the telestone, or nobody
  offer_countdown: [P => P.offer_countdown(), {
    cases0: () => base([1, 2, 3]), cases: 400,
    setup(c, rnd) {
      const M = c.M;
      M[0xB0DC] = 1;
      carry(M, rnd);
      if (rnd() < 0.5) { M[0x5E56] &= ~0x10; M[0x5E57] &= ~0x10; } else M[0x5E56] |= 0x10;
      // in a shop, the thing on sale often carried and not paid for (bit 7)
      if (M[0xB178] === 1 && rnd() < 0.7) { M[0xB14F] = M[0xB0DE] | 0x80; if (rnd() < 0.5) M[0xB152] = 0; }
      // in a buyer's, often the thing it buys offered to it
      if (M[0xB178] === 2 && rnd() < 0.6) { M[0xB14F] = M[0xB0DE]; M[0xB152] = 1; M[0x5E56] |= 0x10; }
      M[0xB0DD] = rnd() < 0.15 ? 0x18 : M[0xB152] ? M[0xB14E + M[0xB152]] & 0x7F : 0;
      money(M, 0xB0E4, rnd, 2);
      money(M, 0xB153, rnd, rnd() < 0.3 ? 1 : 3);
      const ix = rnd() < 0.8 ? pick(rnd, RECORDS) : 0;
      M[0xB0E2] = ix & 255; M[0xB0E3] = ix >> 8;
      // the flags: bit 4 a rat (the twelfth record is one, with no answer in the table), bit 3 a
      // pickpocket, bit 5 bren's map, bit 0 skar unseen
      if (ix && M[ix + 0x0E] < 12) M[ix + 0x13] = (M[ix + 0x13] & ~0x39) | (rnd() < 0.1 ? 0x10 : 0) | (rnd() < 0.4 ? 0x08 : 0) | (rnd() < 0.5 ? 0x20 : 0) | (rnd() < 0.5 ? 1 : 0);
      if (ix && rnd() < 0.5) {
        const want = { 1: 0x32, 2: 0x2A, 3: 0x2B, 4: 0x2B, 5: 0x2B, 6: 0x1D, 7: 0x0F, 8: 0x28, 9: 0x1E + n(rnd, 4), 10: pick(rnd, [2, 0x37]), 11: 0x3B }[M[ix + 0x0E]];
        if (want && M[0xB152]) M[0xB14E + M[0xB152]] = want;
      }
    },
    describe: c => { const M = c.M, ix = M[0xB0E2] | M[0xB0E3] << 8; return JSON.stringify({ dd: M[0xB0DD], sel: M[0xB152], items: [...M.slice(0xB14F, 0xB152)], kind: M[0xB178], f: M[0x5E56] | M[0x5E57], ix, id: ix && M[ix + 0x0E], fl: ix && M[ix + 0x13], e9: M[0xB0E9] }); },
    reach: [0x8544, 0x83F5, 0x841C, 0x845B, 0x843B, 0x8478, 0x847D, 0x84BB, 0x84C9, 0x84E2, 0x852D, 0x84F8,
      0x848D, 0x8B0E, 0x8B40, 0x8B6F, 0x8B76, 0x8B7D, 0x8B84, 0x8B8B, 0x8B92, 0x8B99, 0x8BA0, 0x8BB2, 0x8BD7, 0x8A6F],
  }],
  // the offer made: money, the telestone or a thing named
  offer_selected: [P => P.offer_selected(), {
    cases0: () => base(), setup(c, rnd) { c.M[0xB0DC] = 0; carry(c.M, rnd); if (rnd() < 0.2 && c.M[0xB152]) c.M[0xB14E + c.M[0xB152]] = 0x18; },
    reach: [0x8354],
  }],
  // the yeoman's fifteen ticks, and what thievery costs
  caught_stealing: [P => P.caught_stealing(), {
    cases0: () => base(), setup(c, rnd) { c.M[0xB0E8] = rnd() < 0.3 ? 1 : rnd() < 0.5 ? 14 : 1 + n(rnd, 15); carry(c.M, rnd); money(c.M, 0xB153, rnd, 3); },
    reach: [0x899E, 0x89E6],
  }],
  // the telestone: the first tick, the middle, the last
  search_view: [P => P.search_view(), {
    cases0: () => base(), setup(c, rnd) { c.M[0xB0E9] = pick(rnd, [0x3C, 0x3C, 1, 2, 30]); if (c.M[0xB0E9] !== 0x3C) c.M.copyWithin(0xBCB4, 0xB158, 0xB158 + 0x18); },
    reach: [0x8544],
  }],
  // a pickpocket next to the player
  pickpocket: [(P, r) => P.pickpocket(r.ix), {
    addr: 0xA934, cases0: () => cases(LABELS.get('greet_player'), { seeds: [1, 2, 3, 4, 5, 6], frames: 5000, per: 40, every: 2, player: { explore: true } }),
    setup(c, rnd) {
      const M = c.M, ix = c.regs.ix;
      M[ix + 0x17] = pick(rnd, [1, 1, 1, 0, 3]);
      M[0xBB8A] = n(rnd, 3);
      carry(M, rnd);
      if (rnd() < 0.3 && M[0xB152]) M[0xB14E + M[0xB152]] = pick(rnd, [0x14, 0x18, 0x2B, 0x34, 0x35, 0x36, 0x3B]);
      money(M, 0xB153, rnd, 3);
    },
    reach: [0xA934],
  }],
  // the characters' states, the two unused ones ($A202's 8 and 9) left out
  ai_think: [(P, r) => P.ai_think(r.ix), {
    cases0: () => cases(LABELS.get('ai_think'), { seeds: [1, 2, 3, 4, 5, 6], frames: 5000, per: 40, every: 2, player: { explore: true } }),
    setup(c, rnd) {
      const M = c.M, ix = c.regs.ix;
      M[ix + 0x16] = pick(rnd, [10, 11, 12, 13, 14, 15, 10, 12]);
      if (rnd() < 0.5) M[ix + 0x0E] = 2;
      carry(M, rnd);
      if (rnd() < 0.5) M[0xB14F] |= 0x80;
    },
    reach: [0xA394, 0xA3B3, 0xA3B6, 0xA3B8, 0xA3CA, 0xA3CC],
  }],
  // a locked house's door: the three wheels against the word that opens it
  exit_locked: [P => P.exit_locked(), {
    addr: 0x8A9A, cases0: () => cases(0x8EEE, { seeds: [2, 8], frames: 8000, per: 60, every: 5, player: { explore: true, start: DOORS[76] } }),
    setup(c, rnd) {
      const M = c.M, ix = M[0xB16E] | M[0xB16F] << 8;
      M[0xB160] = rnd() < 0.6 ? 1 : n(rnd, 4);
      if (rnd() < 0.5) M.copyWithin(ix + 9, ix + 6, ix + 9);
      else if (rnd() < 0.5) M[ix + 9 + n(rnd, 3)] = 0x61 + n(rnd, 26);
    },
    reach: [0x8A9A],
  }],
  // the money sums, on random numbers
  bcd_add: [(P, r) => P.bcd_add(r.hl, r.de), { addr: 0xADAE, cases0: () => base(), setup: sums, outs: carryOut }],
  bcd_add_capped: [(P, r) => P.bcd_add_capped(r.hl, r.de), { addr: 0xADBA, cases0: () => base(), setup: sums, outs: carryOut }],
  bcd_subtract: [(P, r) => P.bcd_subtract(r.hl, r.de), { addr: 0xADC7, cases0: () => base(), setup: sums, outs: carryOut }],
  bcd_add_de: [(P, r) => P.bcd_add_de(r.hl, r.de), { addr: 0xADE1, cases0: () => base(), setup: sumsDE, outs: carryOut }],
  bcd_subtract_de: [(P, r) => P.bcd_subtract_de(r.hl, r.de), { addr: 0xADEA, cases0: () => base(), setup: sumsDE, outs: carryOut }],
  print_bcd_de: [(P, r) => P.print_bcd_de(r.de), { addr: 0xAE2C, cases0: () => base(), setup: sumsDE }],
  // a thing shown at the player's feet
  show_item: [(P, r) => P.show_item(r.a), {
    addr: 0x9D73, cases0: () => base(), setup(c, rnd) { c.regs.a = 1 + n(rnd, 0x3B); },
    reach: [0x9A7E],
  }],
};
function sums(c, rnd) {
  const M = c.M;
  money(M, 0xB153, rnd, 1 + n(rnd, 4));
  money(M, 0xB0E4, rnd, 1 + n(rnd, 4));
  if (rnd() < 0.2) for (let k = 0; k < 4; k++) M[0xB153 + k] = 0x99;
  c.regs.hl = 0xB153; c.regs.de = 0xB0E4;
  c.regs.h = 0xB1; c.regs.l = 0x53; c.regs.d = 0xB0; c.regs.e = 0xE4;
}
function sumsDE(c, rnd) {
  sums(c, rnd);
  const de = bcd(rnd) << 8 | bcd(rnd);
  c.regs.de = de; c.regs.d = de >> 8; c.regs.e = de & 255;
}
function carryOut(cpu, r) { return r === undefined ? {} : { carry: [cpu.f & 1, r ? 1 : 0] }; }

const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(T);
let fails = 0;
for (const name of names) {
  const [call, x] = T[name];
  const opts = Object.assign({ name, call }, o, x);
  if (typeof opts.cases0 === 'function') opts.cases0 = opts.cases0();
  fails += check(opts).fails;
}
process.exitCode = fails ? 1 : 0;
