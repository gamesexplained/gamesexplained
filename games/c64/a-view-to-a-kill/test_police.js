#!/usr/bin/env node
// Checks levels.html's police widget (#police-trail) against the game's own code: the junction
// arrows it writes are Paris's junction_marks bytes, and a police car run by the game's police_ai
// ($4C00) on the kit's 6502, over a map whose junctions hold the arrows a drive wrote, passes
// through every block of that drive, in order, as the widget says it does.
const fs = require('fs'), path = require('path');
const HERE = __dirname, KIT = path.join(HERE, '..', '..', '..');
const { CPU } = require(path.join(KIT, 'kit', 'cpu', 'cpu6502.js'));
const L = JSON.parse(fs.readFileSync(path.join(HERE, 'parts', 'paris', 'listing.json'), 'utf8'));
const page = fs.readFileSync(path.join(HERE, 'levels.html'), 'utf8');
const D = JSON.parse(page.match(/<script type="application\/json" id="pt-data">([^<]*)<\/script>/)[1]);
const mem = new Uint8Array(65536);
for (const r of L.records) if (r.b) r.b.forEach((v, i) => { mem[(r.a + i) & 0xffff] = v; });
let fails = 0;
const check = (ok, msg) => { if (!ok) { fails++; console.log('not ok - ' + msg); } };
const MAP = 0x92F8;

// the arrows written, and the blocks of the map the widget shows
check(D.marks.join() === Array.from(mem.slice(0x4EC8, 0x4ECC)).join(), 'arrows are junction_marks ($4EC8)');
D.cells.forEach((row, y) => row.forEach((v, x) => {
  const a = MAP + 3 * (D.by0 + y) * 126 + 3 * (D.bx0 + x) + 1;
  check(v === mem[a], 'block ' + (D.bx0 + x) + ',' + (D.by0 + y) + ' is map cell ' + a.toString(16));
}));

// a drive from the start: right, down five blocks, right; the widget's rule writes the arrows
const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
const isMark = v => v >= 0x12 && v < 0x1A;
const m = mem.slice();
m.set(mem.slice(0x68A0, 0x68C0), 0x69A0);            // init_game's live copies of the heading tables
let bx = D.start[0], by = D.start[1]; const drive = [[bx, by]];
for (const d of [1, 2, 2, 2, 2, 2, 1]) {
  const a = MAP + 3 * by * 126 + 3 * bx + 1;
  if (isMark(m[a])) m[a] = D.marks[d];
  bx += DX[d]; by += DY[d]; drive.push([bx, by]);
}
// one police car at the start's centre, moving a pixel each pass; it turns as it enters a
// junction's centre cell, so it runs four pixels off the middle of the road, as in the game
for (let i = 1; i <= 15; i++) m[0x6910 + i] = 0;
const X = (3 * D.start[0] + 1 + 4) * 8 + 4, Y = (3 * D.start[1] - 1) * 8 + 4;
Object.entries({ 0x6911: 0x80, 0x6901: X & 255, 0x6941: X >> 8, 0x6981: Y & 255, 0x69C1: Y >> 8,
  0x6931: 0, 0x6951: 1, 0x6961: 1, 0x69E1: 0, 0x03A2: 0, 0x02FD: 0, 0x02FC: 0 }).forEach(([a, v]) => { m[a] = v; });
const seen = [[D.start[0], D.start[1]]];
for (let pass = 0; pass < 24 * drive.length; pass++) {
  new CPU(m, { port: 0x35 }).call(0x4C00, {});
  const x = m[0x6901] | m[0x6941] << 8, y = m[0x6981] | m[0x69C1] << 8;
  const c = Math.floor(x / 8) - 4, r = Math.floor(y / 8) + 1;   // the map cell under the car
  {
    const k = [Math.floor(c / 3), Math.floor((r + 1) / 3)];         // its block of 3 x 3 cells
    if (!seen.length || seen[seen.length - 1].join() !== k.join()) seen.push(k);
  }
}
check(seen.slice(0, drive.length).map(String).join(' ') === drive.map(String).join(' '),
  'the police follow the drive: ' + seen.map(String).join(' ') + ' against ' + drive.map(String).join(' '));
if (fails) { console.log(fails + ' failed'); process.exit(1); }
console.log('ok - the police widget writes the game\'s arrows, and police_ai follows a drive along them');
