'use strict';
// The Map tab's door table against the game's own drawing. The game is started on the kit's 48K
// machine from the listing (port/test/lib.js), then the port draws the view (draw_screen) from
// points 8 units apart along every street, looking each of the four ways, with draw_door_number
// watched for the number it puts on each plate. Every door the view lists ($B182) is kept once:
// its room, its place, the way the view looked, its picture and its number. levels.html carries
// the same table as [room, x, y, heading, picture, number], x and y the place on the city's plan.
// Needs SkoolKit (its 48.rom); with KIT_REQUIRE_TOOLS set, fails without it rather than skips.
//   node games/spectrum/dun-darach/test_map.js
const fs = require('fs'), path = require('path');
const lib = require('./port/test/lib.js');
const { loadPort } = require('./port/test/port.js');

let ROM = null;
try { ROM = lib.rom(); } catch (e) { /* below */ }
if (!ROM) {
  if (process.env.KIT_REQUIRE_TOOLS) { console.log('FAIL: the game runs on the 48K ROM SkoolKit carries, and SkoolKit is not installed'); process.exit(1); }
  console.log('SKIP: the game runs on the 48K ROM SkoolKit carries (pip install skoolkit)');
  process.exit(0);
}

const m = lib.boot();
lib.play(m, 120, 1);                                 // into the game, past the options screen
const base = m.ram.slice();
const doors = new Map();
for (let hd = 0; hd < 4; hd++) {
  const M0 = base.slice(), P = loadPort(M0, { in: () => 0xFF, irqByte: a => M0[a] });
  P.enter_location(1);
  const list = hd & 1 ? P.w(0xB176) : P.w(0xB174);  // the streets seen looking this way
  for (let ix = list; P.w(ix) !== 0xFFFF && ix < list + 12 * 200; ix += 12) {
    const cross = P.w(ix), lo = P.w(ix + 2), hi = P.w(ix + 4);
    for (let p = lo + 2; p < hi; p += 8) {
      const M = base.slice(), Q = loadPort(M, { in: () => 0xFF, irqByte: a => M[a], out: () => {} });
      Q.enter_location(1);
      M[0xB160] = hd; M[0xB162] = 1; M[0xB16D] = 0;
      if (hd & 1) { Q.setw(0xB15C, cross); Q.setw(0xB15A, p); } else { Q.setw(0xB15A, cross); Q.setw(0xB15C, p); }
      for (let k = 0; k < 24; k++) M[0xB182 + k] = 0;
      const nums = {}, draw = Q.draw_door_number;
      Q.draw_door_number = (a, hl) => { nums[(Q.w(0x9689) + 1) & 0xFFFF] = a; return draw(a, hl); };
      try { Q.draw_screen(); } catch (e) { continue; }   // a point the street's ends leave no view at
      for (let k = 0; k < 6; k++) {
        const pos = Q.w(0xB182 + 4 * k); if (!pos) continue;
        const room = M[0xB185 + 4 * k], key = `${room},${pos},${hd}`;
        if (!doors.has(key)) doors.set(key, [room, hd & 1 ? pos : cross, hd & 1 ? cross : pos, hd, M[0xB184 + 4 * k], nums[pos] || 0]);
      }
    }
  }
}

const page = fs.readFileSync(path.join(__dirname, 'levels.html'), 'utf8');
const shown = JSON.parse(/<script type="application\/json" id="mp-doors">([^<]*)<\/script>/.exec(page)[1]);
const order = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2] || a[3] - b[3];
const made = [...doors.values()].sort(order).map(d => JSON.stringify(d)), had = shown.slice().sort(order).map(d => JSON.stringify(d));
const missing = made.filter(d => !had.includes(d)), extra = had.filter(d => !made.includes(d));
if (missing.length || extra.length) {
  console.log(`FAIL: levels.html's door table differs from the game's drawing: ${missing.length} doors missing, ${extra.length} not drawn`);
  for (const d of missing.slice(0, 10)) console.log('  missing', d);
  for (const d of extra.slice(0, 10)) console.log('  not drawn', d);
  process.exit(1);
}
const numbered = made.filter(d => JSON.parse(d)[5]).length;
console.log(`PASS: ${made.length} street doors for ${new Set(made.map(d => JSON.parse(d)[0])).size} rooms, ${numbered} with a number on the plate, the same as levels.html`);
