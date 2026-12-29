#!/usr/bin/env node
// Hold the Levels page's level builder against the game's own code. levels.html's gl-build block
// builds a level with the port's routines; this runs the game's (level_build at $C625 and the three
// after it) on the kit's 6502 simulator, over the committed listing, with each of
// the page's 128 level files at $0A00, and compares the tile grid ($0C00-$0FFF), the colour and
// character maps ($2000-$3FFF), the three maze fonts' wall glyphs ($4808, $5008, $5808) and the
// tile colours ($F600-$F7FF).
// Everything it needs is committed.
//   node games/c64/gauntlet/test_levels.js [page.html]
const path = require('path'), ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const { CPU } = require(path.join(ROOT, 'kit/cpu/cpu6502.js'));
const g = game(__dirname), page = process.argv[2] ? path.resolve(process.argv[2]) : 'levels.html';
for (const f of ['core', 'names', 'g-maze', 'g-monsters']) require('./port/src/' + f + '.js');
const { buildLevel } = g.run(page, 'gl-build', 'buildLevel');
const html = g.read(page);
const lm = html.match(/const LEVELS = (\[.*?\]);/);
if (!lm) { console.error('no LEVELS data'); process.exit(1); }
const files = JSON.parse(lm[1]).map((s) => Uint8Array.from(Buffer.from(s, 'base64')));
const L = g.listing('parts/game/listing.json');
const RANGES = [[0x0C00, 0x1000], [0x2000, 0x4000], [0x4808, 0x4868], [0x5008, 0x5068], [0x5808, 0x5868], [0xF600, 0xF800]];
let bad = 0, monsters = 0;
const fail = (...w) => { if (bad++ < 10) console.log('DIFFERS', ...w); };
if (files.length !== 128) fail('expected 128 level files, the page has', files.length);
files.forEach((f, i) => {
  const page = buildLevel(L.ram.slice(), f);
  const m = L.ram.slice();
  for (let j = 0; j < 0x200; j++) m[0x0A00 + j] = j < f.length ? f[j] : 0;
  const io = { read(a) { if (a === 0xDC04) return 0x55; throw new Error('read $' + a.toString(16)); },
               write(a) { throw new Error('write $' + a.toString(16)); } };
  const cpu = new CPU(m, { port: { dir: 0x2F, data: 0x35 }, io, strict: true });
  cpu.call(0xC625, {}); cpu.call(0xCC60, {}); cpu.call(0xCBC2, {}); cpu.call(0xC00E, {});
  for (const [lo, hi] of RANGES) for (let a = lo; a < hi; a++)
    if (m[a] !== page[a]) { fail('file', i + 1, '$' + a.toString(16), 'game', m[a], 'page', page[a]); break; }
  for (let t = 0x0C00; t < 0x1000; t++) {}
  monsters += (m[0x824E] + 1) & 255;
});
// The page's gl-trace says which byte puts what in the maze: every square it names by a byte must be
// what the built grid holds there, and every square of the grid that is neither floor nor one of the
// walls that every maze has must have its byte.
const { traceLevel } = g.run(page, 'gl-trace', 'traceLevel');
const kinds = {};
files.forEach((f, i) => {
  const m = buildLevel(L.ram.slice(), f), t = traceLevel(L.ram, f), from = [];
  t.forEach((b, k) => { kinds[b.kind] = (kinds[b.kind] || 0) + 1; if (b.kind === 'start') (kinds.pens = kinds.pens || {})[f[k] & 0xE0] = 1; for (const c of b.cells) from[c] = k; });
  for (let c = 0; c < 1024; c++) {
    const tile = m[0x0C00 + c] & 0x7F, k = from[c], edge = c < 32 || (!(f[1] & 0x80) && !(c & 31));
    if (k === undefined) { if (tile && !edge) { fail('file', i + 1, 'no byte for square', c, 'tile', tile); break; } continue; }
    if (t[k].kind === 'thing' && t[k].tile < 0x3F && tile !== t[k].tile) { fail('file', i + 1, 'square', c, 'holds', tile, 'and its byte says', t[k].tile); break; }
  }
});
console.log('the bytes by kind:', JSON.stringify(kinds));
// and gl-order chooses levels as level_start does: 1 to 7, five more, a treasure room, then three to six
// levels from one room to the next, no file outside its range
const flow = require('./port/src/g-flow.js') && g.run(page, 'gl-order', 'GauntletFlow').GauntletFlow, gaps = new Set();
for (let r = 0; r < 60; r++) {
  const M = L.ram.slice(), run = { M, P: flow.port(M) };
  let last = 0, rooms = 0, gap = 0;
  for (let n = 1; n < 120; n++) {
    const { file, level } = flow.next(run);
    if (file >= 118) { if (rooms++ === 0 && last !== 12) fail('the first room comes after level', last); if (rooms > 1) gaps.add(gap); gap = 0; continue; }
    if (level !== last + 1 || (level < 8 ? file !== level : file < 8 || file > 117)) fail('level', level, 'after', last, 'from file', file);
    last = level; gap++;
  }
}
if ([...gaps].sort().join() !== '3,4,5,6') fail('levels from room to room:', [...gaps].sort().join());
console.log(`128 level files, ${monsters} monsters placed, ${bad ? bad + ' differ' : 'every byte matches'}`);
process.exit(bad ? 1 : 0);
