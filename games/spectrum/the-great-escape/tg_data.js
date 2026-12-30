'use strict';
// The game's data that the authored pages carry, and the check that holds each page's copy to the
// listing. A page carries stretches of the game's memory, at the game's own addresses, in
// <script type="application/json" id="tg-mem">{ "5b00": base64, ... }</script>: tables and
// pictures only, never an instruction (the check fails a stretch that holds one, by listing.json's
// records). The page's block tgMem turns them back into 64 KB, zero elsewhere, so that its code
// reads the bytes where the game reads them.
//   const { carry } = require('./tg_data.js');
//   carry(g, 'levels.html', RANGES, write)   g from kit/scripts/port_check.js's game(); RANGES a list
//                                            of [from, to) pairs; write true rewrites the page's copy
// It returns the 64 KB the page carries, and fails the test (exit 1) when the page's copy differs.
const fs = require('fs'), path = require('path');
const RE = /(<script type="application\/json" id="tg-mem">)([\s\S]*?)(<\/script>)/;
function carry(g, page, ranges, write) {
  const L = g.listing(), code = new Uint8Array(0x10000);
  for (const r of L.listing.records) if (r.m) for (let i = 0; i < (r.b || []).length; i++) code[(r.a + i) & 0xFFFF] = 1;
  const want = {};
  for (const [a, b] of ranges) {
    for (let x = a; x < b; x++) if (code[x]) { console.log(`FAIL ${page}: $${x.toString(16)} in [$${a.toString(16)}, $${b.toString(16)}) is an instruction's`); process.exit(1); }
    want[a.toString(16)] = Buffer.from(L.ram.subarray(a, b)).toString('base64');
  }
  const file = path.join(g.dir || __dirname, page), html = fs.readFileSync(file, 'utf8');
  const m = html.match(RE);
  if (!m) { console.log(`FAIL ${page} has no <script type="application/json" id="tg-mem">`); process.exit(1); }
  if (write) fs.writeFileSync(file, html.replace(RE, (_, x, y, z) => x + JSON.stringify(want) + z));
  else if (JSON.stringify(JSON.parse(m[2])) !== JSON.stringify(want)) { console.log(`FAIL ${page}: the memory it carries differs from the listing's (run the test with --write)`); process.exit(1); }
  const M = new Uint8Array(0x10000);
  for (const [a, b] of ranges) M.set(L.ram.subarray(a, b), a);
  return M;
}
// what how-it-works.html carries, which two tests check: the messages, the counters, the timetable,
// the escape's lines and the font, the people's pictures; then what its picture of the camp is drawn
// from: the blocks, the rooms and their objects, the tiles and their masks, the scenery that hides
// people, the map
const RANGES_HOW = [[0x5B00, 0x68A0], [0x6B85, 0x7612], [0x78D6, 0x7AC6], [0x7DCD, 0x7EFE], [0x8218, 0x9D78], [0xA12F, 0xA147], [0xA173, 0xA1A0],
  [0xA5CE, 0xA7C6], [0xBCEE, 0xC41A], [0xCDF2, 0xDB9E], [0xE55F, 0xEDD1], [0xF026, 0xF05D]];
module.exports = { carry, RANGES_HOW };
