#!/usr/bin/env node
// Checks the puzzle solver on How it works (reference/puzzle-solver.js) on pieces that the game's
// own code deals and draws: make_puzzle_images, make_pieces and build_piece run from listing.json
// in the kit's 6502 simulator, with random numbers from a fixed seed.
// - The practice game the page deals is the game's own, dot for dot, for the same random numbers.
// - Every piece copied whole, and every piece with only its empty squares and its six fullest
//   squares given, has one way it can have been made, the game's own.
// - All nine puzzles of every game are found from three squares a piece, with no false one given as sure.
// - A wrong dot in a copied piece is found where the solver says a dot is wrong.
//   node games/c64/impossible-mission/test_puzzle.js [games]
const path = require('path');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const { CPU } = require(path.resolve(__dirname, '../../../kit/cpu/cpu6502.js'));
const g = game(__dirname), L = g.listing(), GAMES = +process.argv[2] || 12;
const { MissionPuzzle } = g.run('reference/puzzle-solver.js', 'puzzle-solver', 'MissionPuzzle');
const { SQUARES, DOTS, SIZE } = MissionPuzzle, solver = MissionPuzzle.create(L.ram);
let failed = 0, state = 1;
const check = (ok, what) => { if (!ok) { failed++; console.log('FAIL', what); } else console.log('ok  ', what); };
const byte = () => { state = (Math.imul(state, 1103515245) + 12345) >>> 0; return state >>> 16 & 255; };

const ram = L.ram.slice();
for (let x = 0; x < 256; x++) { let r = 0; for (let b = 0; b < 8; b++) if (x & 1 << b) r |= 0x80 >> b; ram[0xC500 + x] = r; }   // the start-up's bit-reversal table
const cpu = new CPU(ram, { port: 0x35 });
const hooks = { [L.sym('random')]: (c) => { c.a = byte(); c.z = c.a === 0 ? 1 : 0; c.n = c.a >> 7; c.rts(); } };
const call = (name, regs = {}) => cpu.call(L.sym(name), regs, { hooks, maxSteps: 1e7 });
function gameDeals(seed) {
  state = seed;
  call('make_puzzle_images'); call('make_pieces');
  return Array.from({ length: 36 }, (_, n) => {
    call('build_piece', { a: n });
    const r = 0xBFC0 + 4 * n;
    return { puzzle: ram[r], dots: MissionPuzzle.unpack(ram.subarray(0x5000, 0x5090)), flip: ram[r + 3] >> 2 & 3, masks: [ram[r + 1], ram[r + 2]], turned: [ram[r + 3] >> 1 & 1, ram[r + 3] & 1] };
  });
}
// A player's copy: the empty squares, and the n fullest ones.
function copied(piece, n) {
  const count = DOTS.map((cells) => cells.reduce((k, d) => k + piece.dots[d], 0));
  const full = [...count.keys()].filter((q) => count[q]).sort((p, q) => count[q] - count[p]).slice(0, n);
  const known = count.map((k, q) => !k || full.includes(q)), dots = new Uint8Array(SIZE);
  DOTS.forEach((cells, q) => { if (known[q]) for (const d of cells) dots[d] = piece.dots[d]; });
  return { known, dots, full };
}
const truth = (piece, way) => {
  const r = solver.areas[way.area], [m, k] = piece.masks, [i, j] = piece.turned;
  return way.flip === piece.flip && (r.a === m ? r.b === k && r.i === i && r.j === j : r.a === k && r.b === m && r.i === j && r.j === i);
};

let pieces = 0, same = 0, setsFound = 0, falseSets = 0, unsureSets = 0, falseSure = 0, falseTwins = 0, twinsFound = 0, others = 0, wrongOthers = 0, twinShown = 0, twinHalves = 0;
const only = {}, kept = {};
for (const n of [0, 1, 2, 3, 6, SQUARES]) only[n] = kept[n] = 0;
const slip = { found: 0, unsure: 0, wrong: 0, pointed: 0 };
for (let t = 0; t < GAMES; t++) {
  const seed = 1000 + 77 * t, real = gameDeals(seed);
  state = seed;
  const mine = solver.deal(byte);
  if (mine.every((p, n) => p.puzzle === real[n].puzzle && p.flip === real[n].flip && p.dots.every((v, d) => v === real[n].dots[d]))) same++;
  const list = real.map((p) => {
    pieces++;
    for (const n of Object.keys(only)) {
      const ways = solver.identify(copied(p, +n));
      if (ways.some((w) => truth(p, w))) kept[n]++;
      if (ways.length === 1) only[n]++;
    }
    const c = copied(p, 3);
    c.ways = solver.identify(c);
    // one dot copied wrong
    const bad = { known: c.known, dots: c.dots.slice() }, cells = DOTS[c.full[byte() % c.full.length]], d = cells[byte() % cells.length];
    bad.dots[d] ^= 1;
    const w = solver.identify(bad);
    if (w.length === 1 && truth(p, w[0])) { slip.found++; const e = solver.redraw(bad, w[0]).wrong; if (e.length === 1 && e[0] === d) slip.pointed++; }
    else if (w.some((x) => truth(p, x)) || !w.length) slip.unsure++;
    else slip.wrong++;
    return c;
  });
  real.forEach((p, m) => {                                          // the twin's picture, against the twin
    const c = copied(p, 3), way = solver.identify(c).find((w) => truth(p, w)), twin = real[m ^ 1], up = MissionPuzzle.flip(twin.dots, twin.flip);
    if (solver.twinPictures(c, way).some(({ dots }) => DOTS.every((cells) => cells.every((d) => (dots[d] === 2 ? true : dots[d] === up[d]))))) twinShown++;
  });
  const { twins, sets } = solver.match(list);
  for (const { pieces: [a, b], sure } of twins) if (a >> 1 === b >> 1) twinsFound++; else { falseTwins++; if (sure) falseSure++; }
  for (const s of sets) if (s.pieces.every((m) => m >> 2 === s.pieces[0] >> 2)) setsFound++; else if (s.sure) falseSets++; else unsureSets++;
  // only a pair of each puzzle and one more piece of each: whose half does it lie in?
  const some = list.filter((_, m) => (m & 3) < 3), at = list.map((_, m) => m).filter((m) => (m & 3) < 3);
  for (const h of solver.match(some).halves) {
    if (at[h.pieces[0]] >> 1 !== at[h.pieces[1]] >> 1) continue;
    twinHalves++;
    for (const m of h.others) if (at[m] >> 2 === at[h.pieces[0]] >> 2) others++; else wrongOthers++;
  }
}
console.log(`${GAMES} games, ${pieces} pieces`);
for (const n of Object.keys(only)) console.log(`     empty squares and ${n} more: one way for ${(100 * only[n] / pieces).toFixed(1)} %`);
console.log(`     three squares: ${twinsFound} twins and ${falseTwins} false ones (${falseSure} given as sure), ${setsFound} sets, ${unsureSets} false ones marked unsure and ${falseSets} given as sure; the third piece named ${others} times of ${twinHalves}, a wrong one ${wrongOthers} times`);
console.log(`     one wrong dot in three squares: identified ${slip.found} (the dot named ${slip.pointed}), unsure ${slip.unsure}, taken for another ${slip.wrong}`);
check(same === GAMES, 'the page deals the game the same pieces for the same random numbers');
check(Object.keys(kept).every((n) => kept[n] === pieces), 'the way a piece was made is never ruled out');
check(only[SQUARES] === pieces && only[6] >= pieces * 0.99, 'a whole piece has one way it can have been made, and six squares do for 99 in 100');
check(only[3] > pieces * 0.9, 'three squares do for nine pieces in ten');
check(twinsFound === pieces / 2 && setsFound === pieces / 4 && falseSets === 0 && falseSure === 0, 'every twin and all nine puzzles found from three squares a piece, and no false one given as sure');
check(falseTwins < pieces / 50, 'fewer false twins than one to fifty pieces');
check(twinShown === pieces, "one of the two twin pictures is the twin's, in every dot it gives");
check(others === twinHalves, 'a twin pair with a third piece of its puzzle finds it');
check(slip.found > pieces * 0.8 && slip.wrong < pieces * 0.05, 'a wrong dot is mostly caught');
process.exit(failed ? 1 : 0);
