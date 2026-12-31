#!/usr/bin/env node
// Hold the demonstrations beside Play to the game and to what the pages say of them. Each scene
// (port/page/scenes-*.js) is played here in node as its page plays it, the port running from listing.json:
// - the cavern drawn from above (port/page/draw.js) is the game's own screen, pixel for pixel, at places in
//   the jungle, the caves, the shaft and the rivers, but for the score box and the logo, which it leaves out;
// - each scene, left to its script, reaches the outcome and the numbers its section gives;
// - every page carries the pacing port/cost.json holds (the port's files are checked by build.py).
// The port itself is held to the game's code by test_play.js and port/test.
//   node games/c64/pitfall-ii/test_stages.js
'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert'), vm = require('vm');
const ROOT = path.resolve(__dirname, '../../..');
const run = f => vm.runInThisContext(fs.readFileSync(f, 'utf8'), { filename: f });
for (const f of ['c64', 'sid', 'collide']) run(path.join(ROOT, 'site/lib', f + '.js'));
globalThis.C64 = C64; globalThis.C64Sid = C64Sid; globalThis.C64Collide = C64Collide;
for (const f of ['core', 'g-harry', 'g-irq', 'g-main', 'g-sound', 'g-things']) run(path.join(__dirname, 'port/src', f + '.js'));
for (const f of ['runtime', 'stage', 'draw', 'scenes-how', 'scenes-discoveries', 'scenes-more']) run(path.join(__dirname, 'port/page', f + '.js'));
const cost = JSON.parse(fs.readFileSync(path.join(__dirname, 'port/cost.json'), 'utf8'));
const { ram } = require(path.join(ROOT, 'kit/scripts/port_check.js')).game(__dirname).listing();
const stock = PFStage.stock({ ram, cost }), S = PFScenes, whole = PFDraw.cavern(stock.mem);
let n = 0;
const check = (name, f) => { f(); n++; console.log('ok  ' + name); };

for (const page of ['how-it-works', 'discoveries', 'controls', 'levels', 'graphics', 'sound'])
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(__dirname, page + '.html'), 'utf8').match(/window\.PF_COST = (\{.*\});/)[1]), cost, page + '.html carries the pacing of port/cost.json');

// a scene as page/view.js runs it, without a picture; change: what the page passes to restart()
function play(name, change, set) {
  const scene = Object.assign({}, S[name], change, set);
  const v = { scene, x0: 0, y0: 0, w: 320, h: 192, said: '', pops: [], touched: false, say(t) { v.said = t; }, pop(x, y, t) { v.pops.push(t); }, restart() { throw new Error(name + ' started again'); } };
  v.st = PFStage.create(stock, scene);
  if (scene.begin) scene.begin(v.st, v);
  v.run = (frames, until) => { for (let i = 0; i < frames; i++) { if (scene.tick) scene.tick(v.st, v); v.st.frame(v.held === undefined ? scene.script ? scene.script(v.st, v) || 0 : 0 : v.held); if (scene.after) scene.after(v.st, v); if (until && until(v.st)) return i + 1; } return frames; };
  return v;
}
const num = t => +t.replace(/,/g, '');

check('the cavern from above is the game\'s screen', () => {
  for (const [col, row, x] of [[0, 0, 0x40], [1, 1, 0x40], [4, 3, 0x40], [2, 2, 0x50], [5, 3, 0x40], [1, 3, 0x30], [0, 13, 0x40], [7, 14, 0x20], [4, 14, 0x20], [6, 28, 0x40]]) {
    const st = PFStage.create(stock, { col, row, x, screen: true, cross: [col, row] });
    let y = -1, calm = 0;
    for (let i = 0; i < 200 && calm < 3; i++) { st.frame(0); const l = st.lineY(55); calm = l === y && !st.M[0x51] ? calm + 1 : 0; y = l; }
    // the memory a frame leaves is what the next one shows
    const px = new Uint8Array(320 * 192), eels = st.things().filter(t => t.kind === 7).map(t => [t.x - 320 * t.col, t.y - st.lineY(55)]);   // black or white by chance
    PFDraw.scene(px, 320, 192, 320 * st.harry().col, st.lineY(55), whole, st);
    const F = C64.renderFrame(st.frame(0));
    let bad = 0;
    for (let r = 0; r < 192; r++) for (let c = 0; c < 320; c++) { const l = r + 55; if ((l < 85 && c > 40 && c < 140) || (l > 220 && c < 130) || eels.some(([x, y]) => c >= x && c < x + 24 && r >= y && r < y + 21)) continue; if (px[320 * r + c] !== F.px[(l - F.line0) * F.w + c + 32]) bad++; }
    assert.strictEqual(bad, 0, bad + ' pixels differ at screen ' + col + ', band ' + row);
  }
});
check('How it works: the trip home', () => {
  for (const [col, row, x, cross, frames, points] of [[7, 28, 0x90, [0, 0], 1345, 9415], [7, 28, 0x90, [5, 26], 364, 2548]]) {
    const v = play('home', { col, row, x, h: 0, state: 24, cross });
    const still = v.run(400, st => st.score() < 40000);
    assert(still >= 128 && still <= 130, 'he stands for 128 frames: ' + still);
    v.run(2000, st => st.harry().state !== 24);
    assert.strictEqual(40000 - v.st.score(), points); assert.strictEqual(v.scene.trip, frames);
    assert.deepStrictEqual([v.st.harry().col, v.st.harry().row], cross);
  }
});
check('How it works: a bat becomes a balloon, and Harry rides it to the top', () => {
  const v = play('shaft'), said = [];
  v.run(1200, () => { if (said[said.length - 1] !== v.said) said.push(v.said); return v.scene.back(v.st); });
  assert.deepStrictEqual(said.map(t => t.split(' ')[1]), ['bat', 'bat', 'has', 'balloon']);
  assert(said[3].includes('burst') && v.st.high === 6, 'burst at the top of the shaft: ' + v.st.high);
});
check('How it works: each of the thirty states runs where the list shows it', () => {
  for (let i = 0; i < 30; i++) {
    const seen = new Set(), v = play('states', Object.assign({ h: 0 }, S.STATES[i][3], { state: i }));
    v.scene.pick = i; v.run(60, st => { seen.add(st.ran); });
    assert(seen.has(i), 'state ' + i + ' ran, not only ' + [...seen]);
  }
});
check('How it works: a jump is 11 pixels high and 32 frames long, and carries a walker 32 pixels', () => {
  for (const kind of [0, 1, 2]) {
    const v = play('jump', { kind });
    v.run(200, st => st.up); const x = v.st.harry().x, f = v.run(100, st => !st.up);
    assert.strictEqual(v.st.top, 11); assert(f >= 31 && f <= 32, 'frames ' + f);
    if (kind) assert(Math.abs(Math.abs(v.st.harry().x - x) - 31) <= 2, 'pixels ' + (v.st.harry().x - x)); else assert.strictEqual(v.st.harry().x, x);
  }
});
check('How it works: the creatures\' speeds, and what makes the scorpion turn', () => {
  const speed = i => { const c = S.CREATURES[i], v = play('creatures', Object.assign({ h: 0, state: 0, pick: i }, c.place)); const X = () => v.st.things().find(t => t.kind === c.kind && t.row === c.place.row).x; v.run(8); const a = X(); v.run(16); return Math.abs(X() - a) / 16; };
  assert.strictEqual(speed(1), 1, 'a bat'); assert.strictEqual(speed(2), 1, 'a condor'); assert.strictEqual(speed(0), 0.5, 'a scorpion');
  const rat = play('thrown'), X = () => rat.st.things().find(t => t.kind === 4).x; rat.run(5); const a = X(); rat.run(20); assert.strictEqual(X() - a, 40, 'the rat, two pixels a frame');
  const w = play('controls', S.PLACES[0].at); w.held = 8; w.run(10); const b = w.st.harry().x; w.run(20); assert.strictEqual(w.st.harry().x - b, 20, 'Harry, a pixel a frame');
});
check('How it works: the interrupt stopped at a line leaves the bands below without their figures', () => {
  const v = play('beam'); v.run(10); v.scene.line = 100; v.scene.sweep = false;
  const f = v.st.last, pic = F => { const p = C64.renderFrame(F); return { w: p.w, px: p.px.slice() }; }, all = pic(f), cut = pic(v.scene.frame(f, v));     // renderFrame draws into one buffer
  let above = 0; for (let y = 39; y < 80; y++) for (let x = 0; x < all.w; x++) if (all.px[y * all.w + x] !== cut.px[y * all.w + x]) above++;
  assert.strictEqual(above, 0, 'the picture above the line is the game\'s');
  let below = 0; for (let y = 100; y < 230; y++) for (let x = 0; x < all.w; x++) if (all.px[y * all.w + x] !== cut.px[y * all.w + x]) below++;
  assert(below > 50, 'figures are gone below it: ' + below);
});
check('How it works: the copies of eight lines fill the other screen a row up and a row down', () => {
  const v = play('scroll'), M = v.st.M, by = {};
  v.run(300, st => { by[M[0x1E] & 15] = st.block - (st.block < 0x7C00 ? 0x7800 : 0x7C00); });
  assert.deepStrictEqual([0, 1, 2, 3].map(k => by[k]).sort((a, b) => a - b), [40, 280, 520, 760]);
  assert.deepStrictEqual([4, 5, 6, 7].map(k => by[k]).sort((a, b) => a - b), [0, 240, 480, 720]);
});
check('Discoveries: the rat throws a Harry it has not reached', () => {
  const v = play('thrown'); let gap;
  v.run(400, st => { const r = st.things().find(t => t.kind === 4); if (!st.thrown && r && st.harry().state === 1) gap = st.harry().x - r.x; return st.thrown; });
  assert(v.st.thrown && v.st.harry().col === 2);
  assert.strictEqual(280 - gap >= 256 && 280 - gap <= 260, true, 'the rat stood ' + gap + ' pixels to his left');
  const r = play('thrown', { col: 0, row: 1, x: 0x70 }); r.held = 8;       // and never does it to one behind it
  r.run(500, st => (st.M[0x77] & 2) !== 0); assert.strictEqual(r.st.harry().col, 1);
});
check('Discoveries: a player can stand at the right of the rat, from F1 with the joystick alone', () => {
  // [stick, frames], from the start of a game: over the jungle floor, down to the river, and out of it to the left
  const st = PFStage.create(stock, {}), way = JSON.parse(fs.readFileSync(path.join(__dirname, 'port/test/to-the-rat.json'), 'utf8'));
  const cols = []; let there = null;
  for (const [bits, frames] of way) for (let i = 0; i < frames && !there; i++) { st.frame(bits); const a = st.harry(); assert.notStrictEqual(a.state, 24, 'no creature touches him'); if (cols[cols.length - 1] !== a.col + '/' + a.row) cols.push(a.col + '/' + a.row); if (a.col === 1 && a.row === 1) there = a; }
  assert(there && there.hx > 0x90, 'he comes onto the rat\'s screen at its right edge: ' + cols.join(' '));
  let thrown = false; for (let i = 0; i < 300 && !thrown; i++) { st.frame(0); thrown = st.harry().col === 2; }
  assert(thrown, 'and is thrown');
});
check('Discoveries: the rat caught from the left scores 15,000 and marks bit 1', () => {
  const v = play('caught'); v.run(700, st => st.done);
  assert.strictEqual(v.st.score() - v.st.from, 15000); assert(v.said.includes('%00000010'));
});
check('Discoveries: the tall jump, and what it reaches', () => {
  const a = play('tall'), b = play('tall', { col: 3, row: 14, x: 0x70 });
  a.run(110); b.run(110); assert.strictEqual(a.st.top, 33); assert.strictEqual(b.st.top, 11);
  for (let row = 7; row < 27; row++) for (const x of [0x1A, 0x92]) {                                     // every ledge of the shaft
    const st = PFStage.create(stock, { col: 4, row, x, calm: true }); for (let i = 0; i < 3; i++) st.frame(0);
    if (st.harry().state > 1 || st.harry().row !== row) continue;
    let top = 0; for (let i = 0; i < 60; i++) { st.frame(i < 4 ? 16 : 0); top = Math.max(top, st.harry().h); } assert.strictEqual(top, 33, 'band ' + row);
  }
  const v = play('shaft'); let low = 999;
  v.scene.script = () => 0; v.run(700, st => { const t = st.things().find(k => k.kind === 3 && k.y < st.harry().y); if (t) low = Math.min(low, st.harry().y - (t.y + 21)); });
  assert(low > 11 && low < 33, 'the balloon\'s lowest line is ' + low + ' above his head');
});
check('Discoveries: the dance lasts the tune, and a tune under way cuts it short', () => {
  const v = play('won'); v.run(1400, st => st.stopped);
  const dance = v.st.stopped - v.st.won; assert(dance >= 960 && dance <= 992, 'the dance: ' + dance); assert(v.pops.includes('20,000'));
  const w = play('won', { begin(st) { st.won = 0; st.stopped = 0; } }); w.run(1400, st => st.stopped);
  assert(w.st.stopped - w.st.won < dance, 'shorter with the opening tune already playing');
  v.st.M[0x03] = 7; v.st.M[0x44] = 0xFE; v.run(20); assert.strictEqual(v.said, 'The attract screen is back.');
});
check('Discoveries: the game goes on at zero', () => { const v = play('broke'); v.run(900, st => st.zero); assert(v.st.zero); v.run(900); assert.strictEqual(v.st.M[2], 0x80); assert.strictEqual(v.st.score(), 0); });
check('Discoveries: the idle counters', () => {
  const v = play('idle'), M = v.st.M;
  M[0x4A] = 0x7E; M[0x44] = 0x80; v.run(60); assert(v.said.includes('plays')); v.run(500); assert(v.said.includes('stopped') && !(v.st.rt.sidw[4] & 1));
  M[0x49] = 3; M[0x4A] = 0xFE; v.run(700); assert(v.said.includes('dark') && !(v.st.rt.vic[0x11] & 0x10)); v.held = 8; v.run(5); assert(v.said.includes('plays'));
});
check('Discoveries: RESTORE, then F1', () => { const v = play('restore'); v.run(20); v.st.cold(); v.st.pressed = true; v.run(60); assert.notStrictEqual(v.st.M[2], 0x80); v.st.f1 = 6; v.run(20); assert.strictEqual(v.st.M[2], 0x80); });
check('Discoveries: the drift of a straight fall', () => {
  const a = play('fall'); a.run(500); assert.strictEqual(a.st.moved, 0); assert(a.st.fell > 450);
  const b = play('fall', { col: 7, row: 7, x: 0x3E, h: 0x20 }); b.run(1500, st => st.over); assert.strictEqual(b.st.moved, 14); assert(b.st.fell > 950 && b.st.fell < 1050);
});
check('Discoveries: Harry swims through the waterfall and it stays', () => { const v = play('waterfall'); v.run(600); assert(v.st.things().some(t => t.item === 7)); assert.strictEqual(v.st.score(), 4000); });
check('Discoveries: the four pictures the map never uses', () => { const used = new Set(ram.subarray(0xA9E3, 0xAAE3).map(b => b & 0x3F)); assert.strictEqual(used.size, 42); assert.deepStrictEqual([...Array(46).keys()].filter(t => !used.has(t)), [26, 27, 28, 37]); });
check('Controls: the four places', () => {
  [[4, 5, 2], [25, 28], [8, 9], [18, 19]].forEach((want, i) => { const seen = new Set(), v = play('controls', Object.assign({ h: 0, state: 0, pick: i }, S.PLACES[i].at)); v.run(320, st => { seen.add(st.ran); }); for (const s of want) assert(seen.has(s), S.PLACES[i].name + ': state ' + s); });
  const v = play('keys'); v.st.tap = 'STOP'; v.st.tapped = 6; v.run(20); assert(v.said.startsWith('Paused')); v.st.tap = 'STOP'; v.st.tapped = 6; v.run(20); assert(v.said.startsWith('A game'));
});
check('Map: 195,000 points of treasure', () => { let sum = 0; const pts = [0, 10000, 10000, 5000, 5000, 20000, 0, 0]; for (let i = 0; i < 232; i++) { const t = ram[0xA27F + i]; sum += pts[t >> 4] + ((t & 15) === 4 ? 15000 : 0); } assert.strictEqual(sum, 195000); });
check('Sound: each event plays its effect', () => { S.EVENTS.forEach((e, i) => { const v = play('event', Object.assign({ h: 0, state: 0, cross: [0, 0], pick: i }, e.at)); v.run(160); assert(v.st.heard.length && v.st.heard.every(h => h[0] === i + 1), e.say + ' ' + JSON.stringify(v.st.heard)); }); });
check('Sound: each tune\'s moment', () => { [0, 0, 2, 3].forEach((tune, i) => { const v = play('moment', Object.assign({ h: 0, state: 0, cross: [0, 0], pick: i }, S.MOMENTS[i].at)); v.scene.play = () => {}; v.run(160); if (i > 1) assert(v.st.M[0x70] === tune || i === 3, 'tune ' + v.st.M[0x70]); if (i === 0) assert(v.st.M[0x85] & 2, 'the diamond is taken'); if (i === 3) assert([18, 19].includes(v.st.harry().state)); }); });
check('Graphics: the shapes called unseen never come up', () => {
  const seen = new Set(), cv = PFStage.cavern(stock); for (let i = 0; i < 6000; i++) for (const t of cv.tick(i)) seen.add(t.shape);
  for (const s of [7, 9, 0x0A, 0x0F, 0x11, 0x1B, 0x1D, 0x1F, 0x21, 0x23, 0x27, 0x29, 0x2B, 0x2F, 0x33, 0x35, 0x37]) assert(!seen.has(s), 'shape ' + s);
});
console.log(n + ' checks: every demonstration does what its page says');
