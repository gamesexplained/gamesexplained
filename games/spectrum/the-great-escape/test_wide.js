'use strict';
// The Play tab's wide view (port/page/wide.js) as the page carries it, on a clean checkout: the
// page's blocks run in node as test_play.js runs them, and the game is played from the hand-over:
// Kempston chosen, the hero left to his routine until he is outdoors and for a while after, then
// walked about the camp with the stick. The wide view keeps a copy of the machine where each pass
// is about to draw the characters and items over its window buffer ($9DAB), as the page does, and:
// - once the pass has drawn its window buffer ($9DAE), the piece at the window's own place is that
//   buffer, byte for byte;
// - once the pass has copied it to the screen ($9DB1), the wide picture at the window's place is
//   the screen's window, 23 cells by 16 from column 7, row 2, pixel for pixel, the screen's half
//   byte and lines into the buffer ($A7C7, $A8C8) taken as the page takes them;
// - every 100 frames, the picture round the window laid on two grids of pieces, the second moved
//   13 tiles across and 7 down, is the same wherever both draw, and each draws where the other
//   does: no seam where two pieces meet; and some of those pictures hold men the pass had no slot
//   for, brought in on the copy;
// - for 2,000 frames from a pass outdoors the night's flag ($A146) is set, so that the pass moves
//   and draws the searchlights ($ADBD) until one catches the hero, and once it has ($9DBF), every
//   cell of the screen's window a light has made yellow ($06) is a cell the wide picture lights,
//   and no other.
//   node games/spectrum/the-great-escape/test_wide.js
const path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const g = game(__dirname);
globalThis.window = globalThis;                    // the page's scripts hand over on window
const PAGE = 'play.html', page = g.read(PAGE);
const blocks = [...page.matchAll(/^\/\* (port\/\S+\.js) \*\/$/gm)].map(m => m[1]);
for (const b of ['port/src/core.js', 'port/page/runtime.js', 'port/page/wide.js']) if (!blocks.includes(b)) { console.log('FAIL: play.html has no ' + b); process.exit(1); }
for (const b of blocks) g.run(PAGE, b, b === 'port/page/wide.js' ? 'TGWide' : 'TGE');
const { TGPage, TGWide } = globalThis;
const cost = JSON.parse(/^window\.TG_COST = ([\s\S]*?);\n<\/script>/m.exec(page)[1]);
const data = JSON.parse(/<script type="application\/json" id="tg-data">([^<]*)<\/script>/.exec(page)[1]);

let fails = 0;
const fail = (...w) => { fails++; console.log('FAIL', ...w); };
// the pass's checkpoints: about to draw the sprites, the buffer drawn, the window on the screen, the
// searchlights moved; the room ($68A0, 0 outdoors) and the night's flag
const SNAP = 0x9DAB, DRAWN = 0x9DAE, BLIT = 0x9DB1, LIGHTS = 0x9DBF, ROOM = 0x68A0, NIGHT = 0xA146;
const RIGHT = 1, LEFT = 2, DOWN = 4, UP = 8;
const VW = 184, VH = 128, BUF = 0xF290, BUF_BYTES = 24 * 136;

const rt = TGPage.create({ data, cost });
const wide = TGWide.create();
// the screen's pixel at x, y, and the window's place in the wide picture
const scrBit = (M, x, y) => (M[0x4000 | ((y & 0xC0) << 5) | ((y & 7) << 8) | ((y & 0x38) << 2) | (x >> 3)] >> (7 - (x & 7))) & 1;
const at = v => [v.x * 8 + (v.half ? 4 : 8), v.y * 8 + v.lines];

let cur = null, last = null, spare = null, passes = 0, outdoors = 0, indoors = 0, halves = 0;
let bufDiffer = 0, scrDiffer = 0, lightPasses = 0, litCells = 0, lightDiffer = 0;
function drawn(s) {
  wide.drawn(s, rt);
  const v = s.view, p = wide.piece(s, v.x, v.y), b = rt.M.subarray(BUF, BUF + BUF_BYTES);
  let d = 0;
  for (let i = 0; i < BUF_BYTES; i++) if (p[i] !== b[i]) d++;
  if (d && bufDiffer++ < 5) fail('pass ' + passes + ', room ' + s.room + ', window at ' + v.x + ',' + v.y + ': ' + d + ' bytes of the buffer differ from the piece');
}
function blitted(s) {
  wide.drawn(s, rt);
  const v = s.view, [x, y] = at(v), pic = wide.render(s, x, y, VW, VH);
  let d = 0;
  for (let py = 0; py < VH; py++) for (let px = 0; px < VW; px++) {
    const w = pic[py * VW + px];
    if (w === 2) continue;                          // past the camp's edge, where the map has no rows
    if (w !== scrBit(rt.M, 56 + px, 16 + py)) d++;
  }
  if (s.room) indoors++; else outdoors++;
  if (v.half) halves++;
  if (d && scrDiffer++ < 5) fail('pass ' + passes + ', room ' + s.room + ', window at ' + v.x + (v.half ? '½' : '') + ',' + v.y + '+' + v.lines + ': ' + d + ' pixels of the screen differ from the picture');
}
function lit(s) {
  wide.lights(s, rt);
  if (!rt.M[NIGHT] || s.room) return;
  const v = s.view, [x, y] = at(v), pic = wide.render(s, x, y, VW, VH);
  let d = 0;
  for (let r = 0; r < 16; r++) for (let c = 0; c < 23; c++) {
    const yellow = rt.M[0x5800 + (2 + r) * 32 + 7 + c] === 0x06;
    let ink = 0, lights = 0;
    for (let k = 0; k < 8; k++) for (let b = 0; b < 8; b++) { const w = pic[(r * 8 + k) * VW + c * 8 + b]; if (w === 1) ink++; else if (w === 3) lights++; }
    if (yellow) litCells++;
    if ((yellow && ink) || (!yellow && lights)) d++;
  }
  lightPasses++;
  if (d && lightDiffer++ < 5) fail('pass ' + passes + ', window at ' + v.x + ',' + v.y + ': ' + d + ' cells of the window are lit differently by the game and the picture');
}
let grids = 0, gridDiffer = 0, crowds = 0;
function grid() {
  const s = last;
  if (!s || !s.view || s.room) return;
  const W = 1000, H = 700, v = s.view, [vx, vy] = at(v);
  const x0 = vx + VW / 2 - W / 2, y0 = vy + VH / 2 - H / 2;
  const a = wide.render(s, x0, y0, W, H);
  const b = wide.render(s, x0, y0, W, H, null, { x: v.x + 13, y: v.y + 7 });
  let d = 0, one = 0;
  for (let i = 0; i < a.length; i++) {
    if (a[i] === 2 || b[i] === 2) { if (a[i] !== b[i]) one++; } else if (a[i] !== b[i]) d++;
  }
  grids++;
  if (s.groups && s.groups.length) crowds++;
  if ((d || one) && gridDiffer++ < 5) fail('frame ' + f + ', window at ' + v.x + ',' + v.y + ': the two grids differ at ' + d + ' pixels, and ' + one + ' are drawn by one only');
}

rt.restore(data, P => (function* () {
  for (const y of P.start()) {
    const cp = y && y.cp;
    if (cp === 0x9D7B) passes++;
    else if (cp === SNAP) cur = wide.snap(rt, spare);
    else if (cp === DRAWN && cur) drawn(cur);
    else if (cp === BLIT && cur) blitted(cur);
    else if (cp === LIGHTS && cur) { lit(cur); spare = last; last = cur; cur = null; }
    yield y;
  }
})(), 0xF068);
let f = 0, threw = null;
const run = (n, keys = [], joy = 0) => {
  rt.input.keys = new Set(keys); rt.input.joy = joy;
  for (let i = 0; i < n && !threw; i++, f++) {
    try { rt.runFrame(); } catch (e) { threw = e; fail('frame ' + f + ': ' + e.message); }
    if (f % 100 === 99) grid();
  }
};

// the menu: Kempston, then 0; the hero left to his routine until he is outdoors, and on
run(100); run(10, ['2']); run(30); run(10, ['0']); run(100);
let t = 0;
while (!threw && rt.M[ROOM] !== 0 && t < 3000) { run(50); t += 50; }
if (rt.M[ROOM] !== 0) fail('the hero was not outdoors ' + f + ' frames from the hand-over');
run(1500);
// walked about with the stick, then the searchlights over the camp by day
for (const [joy, n] of [[LEFT, 300], [DOWN, 300], [RIGHT, 400], [UP, 300], [LEFT | UP, 200], [RIGHT | DOWN, 200]]) run(n, [], joy);
while (!threw && rt.M[ROOM] !== 0 && t < 6000) { run(50, [], DOWN); t += 50; }
if (!threw && rt.M[ROOM] === 0) {
  rt.M[NIGHT] = 0xFF;
  run(2000);
  rt.M[NIGHT] = 0;
  if (!lightPasses) fail('no pass outdoors with the night\'s flag set');
  else if (!litCells) fail('no searchlight came into the window in ' + lightPasses + ' passes');
}
run(10);
if (grids && !crowds) fail('no picture round the window held a man brought in on the copy, in ' + grids + ' pairs of grids');

console.log(passes + ' passes in ' + f + ' frames: ' + outdoors + ' outdoors (' + halves + ' half a byte across), ' + indoors + ' indoors; ' +
  grids + ' pairs of grids, ' + crowds + ' with men brought in on the copy; ' + lightPasses + ' passes with the searchlights, ' + litCells + ' cells of the window lit');
if (outdoors < 200) fail('only ' + outdoors + ' passes outdoors');
if (!halves) fail('no pass with the window half a byte across');
if (grids < 20) fail('only ' + grids + ' pairs of grids drawn');
console.log(fails ? 'FAIL: ' + fails : 'ok');
process.exitCode = fails ? 1 : 0;
