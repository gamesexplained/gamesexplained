#!/usr/bin/env node
'use strict';
// The left-and-right dash on the Discoveries tab. Its rules (rbZipStep, in the page's rb-zip block) are
// held against the game's own routines, run from the listing on the kit's C64 in the order the
// interrupt and the main loop call them, over random pushes left, right, both and neither, on several
// rows of the map: after every pass the map column, the fine scroll and Rambo's place must agree.
// The pictures the page draws for the impossible stick value must be the ones rambo_animate sets.
//   node games/c64/rambo-first-blood-part-ii/test_zip.js
const path = require('path'), ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const { Machine, loadListing } = require(path.join(ROOT, 'kit/c64/machine.js'));
const P = game(__dirname).run('discoveries.html', 'rb-zip', 'rbZipStep', 'rbZipFrames');
const LISTING = path.join(__dirname, 'listing.json'), R = loadListing(LISTING), A = {};
for (const r of require(LISTING).index) A[r.n] = r.a;
let bad = 0;
const fail = (...w) => { if (bad++ < 20) console.log('FAIL', ...w); };

// a character of the clean map: row counted from the south end
const ch = (row, c) => R[0xEF00 + R[0xE770 + (row >> 3) * 16 + (c >> 3)] * 64 + (7 - (row & 7)) * 8 + (c & 7)];
let seed = 7985;
const rnd = (n) => (seed = (seed * 1103515245 + 12345) & 0x7FFFFFFF, (seed >> 8) % n);

function machine(top, col, fine, x) {
  const m = new Machine({ ram: loadListing(LISTING), pc: 0x1000, port: { dir: 0x2F, data: 0x35 } }), r = m.ram;
  const call = (a) => m.cpu.call(a, {}, { maxSteps: 400000 });
  r[0xF8] = col; r[0xFE] = (top + 1) & 255; r[0xFF] = (top + 1) >> 8; r[0xE3] = 7; r[0xE4] = fine;
  r[0x8A] = x; r[0x52] = 0x7D; r[A.scroll_mask_keep] = 255; r[A.rescue_timer] = 0; r[A.input_locked] = 0;
  // the screen, filled from the map here in place of the game's drawing of each new column
  const fill = () => { for (let y = 0; y < 25; y++) for (let c = 0; c < 40; c++) r[0x4000 + y * 40 + c] = ch(top - y, r[0xF8] + c); };
  fill();
  return { r, step(stick) {
    const was = r[0xF8];
    m.joy = 0x1F & ~stick;
    for (const n of ['read_stick', 'rambo_ground_check', 'scroll_mask_jungle', 'map_edge_limits', 'rambo_move', 'scroll_jungle', 'coarse_scroll', 'rambo_animate']) call(A[n]);
    if (r[0xF8] !== was) fill();
  } };
}

// Rambo's feet cover three rows of characters; the page looks at the row the left and right tests use.
let passes = 0, zips = 0, stops = 0;
for (const top of [42, 47, 52, 60, 77]) for (let go = 0; go < 6; go++) {
  const s = { col: 30 + rnd(50), fine: rnd(8), x: 0x7A }, m = machine(top, s.col, s.fine, s.x);
  const open = (c) => { const k = ch(top - 11, c); return k >= 0x1B && k < 0x2A; };
  let stick = 0, left = 0, run = 0;
  for (let i = 0; i < 700; i++) {
    if (!left--) { stick = [4, 8, 12, 12, 0, 4][rnd(6)]; left = rnd(70); }
    const was = s.col;
    P.rbZipStep(s, !!(stick & 4), !!(stick & 8), open); m.step(stick); passes++;
    run = stick === 12 && s.col < was ? run + 1 : 0; if (run === 3) zips++;
    if (stick === 4 && s.col === was && !open(s.col + (((s.x >> 1) - ((s.fine + 0x16) >> 1)) >> 2))) stops++;
    if (m.r[0xF8] !== s.col || m.r[0xE4] !== s.fine || m.r[0x8A] !== s.x) {
      fail('row', top, 'pass', i, 'stick', stick, 'page', JSON.stringify(s), 'game', m.r[0xF8], m.r[0xE4], m.r[0x8A]); break;
    }
  }
}
if (!zips) fail('no dash happened, so the test did not test it');
if (!stops) fail('scenery never stopped him, so the test did not test it');

// the pictures: rambo_animate with 12 held, a picture every fourth pass
const want = P.rbZipFrames(R, 12), m = machine(47, 50, 3, 0x7A), got = [];
for (let i = 0; i < 4 * want.length; i++) { m.step(12); if (i % 4 === 0) got.push(m.r[0xD1]); }
if (got.join() !== want.join()) fail('pictures', got.join(' '), 'page', want.join(' '));

console.log(bad ? `${bad} failures` : `ok: ${passes} passes agree, ${zips} dashes, ${stops} passes stopped by scenery, ${want.length} pictures`);
process.exit(bad ? 1 : 0);
