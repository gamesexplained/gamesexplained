'use strict';
// The Map tab's islands (levels.html), from the game's memory in parts/main/listing.json: the 32
// entries of eight bytes at $BC00 (byte 0 the island's x and byte 1 its z, signed, in steps of
// about $2AAA of the world's 24-bit places; byte 2 its state at the start of the Strategy game:
// bit 0 ours, bit 1 the enemy's, bit 7 working) and their names from the table at $7A00 (32
// offsets into the page, each name ending with bit 7 set on its last letter).
//   node port/scripts/map-data.js --write     puts them into levels.html's <script id="cc-islands">
const path = require('path'), fs = require('fs');
const GAME = path.join(__dirname, '..', '..');
const PAGE = path.join(GAME, 'levels.html');

function make() {
  const m = new Uint8Array(0x10000);
  for (const r of JSON.parse(fs.readFileSync(path.join(GAME, 'parts', 'main', 'listing.json'))).records) if (r.b) m.set(r.b, r.a);
  const s8 = v => (v << 24) >> 24;
  const islands = [];
  for (let n = 0; n < 32; n++) {
    let a = 0x7A00 + m[0x7A00 + n], name = '';
    for (;;) { const c = m[a++]; name += String.fromCharCode(c & 0x7F); if (c & 0x80) break; }
    const e = 0xBC00 + 8 * n, st = m[e + 2];
    islands.push({ n, name, x: s8(m[e]), z: s8(m[e + 1]), start: st & 1 ? 'ours' : st & 2 ? 'enemy' : 'neutral' });
  }
  return { islands };
}

function put(html, json) {
  const re = /(<script type="application\/json" id="cc-islands">)([\s\S]*?)(<\/script>)/;
  if (!re.test(html)) throw new Error('no <script id="cc-islands"> on the page');
  return html.replace(re, (_, a, b, c) => a + json + c);
}

module.exports = { make, put, PAGE };

if (require.main === module) {
  const d = make();
  console.log(d.islands.map(i => `${i.n} ${i.name} ${i.x},${i.z} ${i.start}`).join('\n'));
  if (process.argv.includes('--write')) { fs.writeFileSync(PAGE, put(fs.readFileSync(PAGE, 'utf8'), JSON.stringify(d))); console.log('wrote levels.html'); }
}
