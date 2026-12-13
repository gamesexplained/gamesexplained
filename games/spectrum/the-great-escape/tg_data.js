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
module.exports = { carry };
