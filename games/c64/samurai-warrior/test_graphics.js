'use strict';
// The Graphics tab (graphics.html) as the page draws it, held to the game's own code on a clean checkout.
// - Every copy of the port's files the page carries is the same as the other pages' copies
//   (port_check's sameBlock), and as port/src and port/page, from which port/scripts/build-pages.js
//   writes them.
// - Every frame of both piece sets, facing either way, drawn by the page's blocks (SWShapes.frame and
//   paint) against the game's own fig_frame_build run on the kit's 6502 over the listing's memory:
//   the sprite blocks it fills, read back pixel by pixel.
// - Usagi's moves as the page plays them (its MOVES table, read by SWCast.line) against the frames
//   and heights the game itself builds for him on the kit's C64 (kit/c64/machine.js, from the cold
//   start, the practice field), with the stick moved as a player would for each move.
// - The frames the page says no script shows: never built in random play on the kit's C64, a
//   stretch of every area.
// - The loading picture embedded in the page: its 10,000 bytes, by checksum.
//   node games/c64/samurai-warrior/test_graphics.js
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const g = game(__dirname);
globalThis.window = globalThis;
const PAGE = 'graphics.html';
let fails = 0;
const fail = (...w) => { fails++; console.log('FAIL', ...w); };
const hex = v => '$' + v.toString(16).toUpperCase();

// 1. the port's files on the page, the same as every other page's copy and as their sources
const page = g.read(PAGE);
const blocks = [...page.matchAll(/^\/\* (port\/\S+\.js) \*\/$/gm)].map(m => m[1]);
for (const b of ['port/src/names.js', 'port/page/shapes.js', 'port/page/cast.js'])
  if (!blocks.includes(b)) fail(PAGE + ' has no ' + b);
for (const b of blocks) {
  const { text } = g.sameBlock(b);
  const src = fs.readFileSync(path.join(__dirname, b), 'utf8').replace(/<\/script/gi, '<\\/script');
  if (text.replace(/^\/\* \S+ \*\/\n/, '').trim() !== src.trim()) fail(b + ': the pages\' copy differs from the file (node port/scripts/build-pages.js)');
}
const GIVES = { 'port/src/names.js': 'SWNames', 'port/page/shapes.js': 'SWShapes', 'port/page/cast.js': 'SWCast' };
for (const b of blocks) g.run(PAGE, b, GIVES[b]);
const { SWShapes: S, SWCast: C, SWNames: N } = globalThis;
const L = g.listing();
const M0 = L.ram;

// 2. every frame, both facings, both sets: the page's drawing against fig_frame_build
const { CPU } = require(path.join(ROOT, 'kit/cpu/cpu6502.js'));
let frames = 0;
for (const set of [0, 1]) for (let f = 0; f < (set ? 0x51 : 0xCF); f++) for (const flip of [0, 1]) {
  const M = M0.slice();
  const cpu = new CPU(M, { port: { dir: 0x2F, data: 0x35 }, io: { read: () => 0, write: () => {} } });
  // an empty cache, so that every piece is unpacked; the third column allowed (figure 3 away)
  for (let i = 0; i < 30; i++) { M[N.piece_cache + i] = 0xFF; M[N.piece_cache_flip + i] = 0xFF; }
  M[0x3A] = set; M[0x39] = 1; M[0x65] = 0;
  cpu.call(N.fig_frame_build, { a: f, x: 0, y: flip, d: 0 }, { maxSteps: 1e6 });
  const s = S.frame(M0, f, set);
  // the game's blocks: buffer columns 0 and 1 for the pair, 2 (3 when mirrored) for the third
  // column, blocks 0, 2 and 4 of each for the three rows; 96 pixels across with the pair at 24
  const blk = (x, row) => M[N.buffer_block_low + 20 * row + x] | M[N.buffer_block_high + 20 * row + x] << 8;
  const theirs = new Uint8Array(96 * 63);
  for (let r = 0; r < 3; r++) for (const [bx, X] of [[0, 24], [1, 48], [flip ? 3 : 2, flip ? 0 : 72]]) {
    if (bx >= 2 && !s.wide) continue;
    const a = blk(bx, 2 * r);
    for (let y = 0; y < 21; y++) for (let k = 0; k < 12; k++) {
      const v = (M[a + y * 3 + (k >> 2)] >> (6 - 2 * (k & 3))) & 3;
      theirs[(r * 21 + y) * 96 + X + 2 * k] = theirs[(r * 21 + y) * 96 + X + 2 * k + 1] = v;
    }
  }
  const mine = new Uint8Array(96 * 63 * 4);
  S.paint(mine, 24, 0, 96, s, [null, [1, 0, 0], [2, 0, 0], [3, 0, 0]], flip);
  for (let i = 0; i < 96 * 63; i++) {
    const x = i % 96;
    if (!s.wide && (x < 24 || x >= 72)) continue;
    if (mine[i * 4] !== theirs[i]) { fail('frame', hex(f), 'set', set, flip ? 'mirrored' : '', 'differs at', x, Math.floor(i / 96)); break; }
  }
  frames++;
}

// 3. Usagi's moves: the page's MOVES against the game on the kit's C64
const lib = require(path.join(__dirname, 'port/test/lib.js'));
const PEACE = 0x6AE7, FIGHT = 0x6B03;
const mv = page.match(/const MOVES = (\[[\s\S]*?\]\]\]\]);/);
if (!mv) fail('no MOVES table on the page');
const MOVES = mv ? new Function('PEACE', 'FIGHT', 'return ' + mv[1])(PEACE, FIGHT) : [];
const ev = page.match(/const rise = (\(h, s\) => [^;]+);/);
const rise = ev ? new Function('return ' + ev[1])() : null;
if (!rise) fail('no rise() on the page');
// what the game builds for Usagi (figure 0, buffer column 0) after the stick moves given
function play(script) {
  const m = lib.boot();
  const log = [];
  m.hooks[N.fig_frame_build] = () => { if (m.cpu.x === 0) log.push({ f: m.cpu.a, h: m.ram[0x5E] }); return false; };
  m.runFrames(60);
  m.joy = 0x1F & ~16; m.runFrames(4); m.joy = 0x1F;     // fire on the title: the practice field
  m.runFrames(150);
  let from = 0;
  for (const [joy, n] of script) { if (joy === 'from') { from = log.length; continue; } m.joy = joy; m.runFrames(n); }
  return log.slice(from);
}
const U = 1, D = 2, B = 4, R = 8, F = 16, J = x => 0x1F & ~x;
const DRAW = [[J(F | U), 6], [0x1F, 60]];
// each move the page plays, and how a player makes it: the stick, then nothing, until it is over
const PLAY = {
  'Walking': [['from'], [J(R), 120]],
  'Jumping': [['from'], [J(U), 3], [0x1F, 80]],
  'Bowing': [['from'], [J(F | D), 6], [0x1F, 80]],
  'Drawing the sword': [['from'], ...DRAW],
  'Walking, sword drawn': [...DRAW, ['from'], [J(R), 60]],
  'Jumping, sword drawn': [...DRAW, ['from'], [J(U), 4], [0x1F, 70]],
  'Parry: fire tapped': [...DRAW, ['from'], [J(F), 4], [0x1F, 70]],
  'Side strike: fire held': [...DRAW, ['from'], [J(F), 10], [0x1F, 70]],
  'Overhead strike: held longest': [...DRAW, ['from'], [J(F), 14], [0x1F, 70]],
  'Sheathing the sword': [...DRAW, ['from'], [J(F | B | D), 8], [0x1F, 70]],
};
let moves = 0;
for (const [name, segs] of MOVES) {
  if (!PLAY[name]) continue;     // struck, eating, the pit and atoning come from events, not the stick
  let steps = [];
  for (const [at, ft, max] of segs) steps = steps.concat(C.line(M0, at, ft, max));
  const theirs = play(PLAY[name]);
  // the game's frames from the first one the page's move starts with; a loop may start anywhere in it
  const loop = name.startsWith('Walking');
  let k = loop ? theirs.findIndex(e => e.f === steps[0].frame) : 0;
  if (k < 0) { fail(name + ': the game never builds frame', hex(steps[0].frame)); continue; }
  let h = theirs[k].h - (steps[0].dh || 0), n = loop ? 2 * steps.length : steps.length;
  // the game builds the frame of the pose before the stroke again as it starts the next, so compare
  // frames where they change
  const mineF = [], theirsF = [];
  for (let i = 0; i < n; i++) {
    const s = steps[i % steps.length];
    h = rise(h, s);
    if (!mineF.length || mineF[mineF.length - 1][0] !== s.frame || mineF[mineF.length - 1][1] !== h) mineF.push([s.frame, h]);
  }
  for (let i = k; i < theirs.length && theirsF.length < mineF.length; i++) {
    const e = theirs[i];
    if (!theirsF.length || theirsF[theirsF.length - 1][0] !== e.f || theirsF[theirsF.length - 1][1] !== e.h) theirsF.push([e.f, e.h]);
  }
  const fmt = a => a.map(([f, hh]) => f.toString(16) + '/' + hh).join(' ');
  if (fmt(mineF) !== fmt(theirsF)) fail(name + ': the page plays ' + fmt(mineF) + ', the game ' + fmt(theirsF));
  moves++;
}
if (moves < 10) fail('only', moves, 'of Usagi\'s moves checked');

// 4. the frames no script shows: never built in random play
const seen = C.shown(M0);
for (let f = 0x21; f <= 0x24; f++) seen[0].add(f);
const LAST = [0x7D, 0x50];
const unused = [];
for (let set = 0; set < 2; set++) for (let f = 0; f <= LAST[set]; f++)
  if (!seen[set].has(f) && S.frame(M0, f, set).px.some(v => v)) unused.push(set + ':' + f);
const built = new Set();
let rs = 1;
const rnd = () => { rs = (rs * 1103515245 + 12345) & 0x7fffffff; return rs / 0x7fffffff; };
const PLAYED = 2500;
for (let area = 0; area < 18; area++) {
  const m = lib.boot();
  let first = true;
  m.hooks[0x3858] = () => { if (first) { m.ram[0xAC] = area; first = false; } return false; };   // the area a new game starts in
  m.hooks[N.fig_frame_build] = () => { built.add(m.ram[0x3A] + ':' + m.cpu.a); return false; };
  m.runFrames(60);
  if (area) { m.press(lib.KEY.F1); m.runFrames(4); m.release(lib.KEY.F1); m.runFrames(10); }   // GAME, not PRACTICE
  m.joy = J(F); m.runFrames(4); m.joy = 0x1F;
  let j = 0x1F, hold = 0;
  for (let f = 0; f < PLAYED; f++) {
    if (m.ram[0x2714] < 5 && m.ram[0x2714] > 0) m.ram[0x2714] = 5;    // Usagi kept alive
    if (hold-- <= 0) {
      j = 0x1F; const r = rnd();
      if (r < 0.45) j &= ~R; else if (r < 0.55) j &= ~B;
      if (rnd() < 0.25) j &= ~F;
      if (rnd() < 0.12) j &= ~U;
      if (rnd() < 0.08) j &= ~D;
      hold = 2 + Math.floor(rnd() * 40);
    }
    m.joy = j;
    m.runFrames(1);
  }
}
for (const u of unused) if (built.has(u)) fail('the page lists frame', u, 'as shown by no script, and play builds it');
if (built.size < 100) fail('random play built only', built.size, 'frames');

// 5. the loading picture's bytes
const pic = page.match(/<script type="text\/plain" id="sw-loadpic">\s*([A-Za-z0-9+/=\s]+?)\s*<\/script>/);
const bytes = pic ? Buffer.from(pic[1].replace(/\s+/g, ''), 'base64') : Buffer.alloc(0);
const SHA = 'bd7e76726d3ed03999d784ea2586f7db63a3d2cfdd06681b9cdbe7fe32e7cbe5';
const sha = crypto.createHash('sha256').update(bytes).digest('hex');
if (bytes.length !== 10000) fail('the loading picture is', bytes.length, 'bytes, not 10,000');
if (sha !== SHA) fail('the loading picture\'s sha256 is', sha);

if (fails) { console.log('not ok -', fails, 'failure(s)'); process.exit(1); }
console.log('ok - the Graphics tab: ' + blocks.length + ' port files the same as their sources; ' + frames + ' frames drawn the same as fig_frame_build builds them; ' +
  moves + ' of Usagi\'s moves the same as the game plays them; ' + unused.length + ' frames no script shows, none built in ' + (18 * PLAYED).toLocaleString('en-GB') +
  ' frames of play; the loading picture\'s 10,000 bytes');
