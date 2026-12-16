#!/usr/bin/env node
'use strict';
// R-Type (ZX Spectrum): the route from the contributor's own tape to every snapshot the analysis reads,
// on the kit's own 48K machine (kit/spectrum/machine.js), with the tape played as a TZX player plays it
// (kit/spectrum/tapeload.js). Nothing here is the game: the tape and the 48K ROM are read from the
// game's gitignored work/ and the kit's tools/, and every snapshot is written into work/.
//
//   node scripts/route.js entry        work/entry.sna   the hand-over: SpeedLock's jump to $61A8
//   node scripts/route.js start        work/start.sna   at $85FD, after the start-up's relocation
//   node scripts/route.js level N      work/level-N-loaded.sna  the game's loader has just loaded level N
//                                      work/level-N-play.sna    a few seconds into level N
//   node scripts/route.js boss N       work/level-N-boss.json   level N's boss on screen, for the
//                                      port's tests (port/test/t-battery.js, t-levels.js)
//   node scripts/route.js all          all of the above
//
// The tape is work/rtype.tzx (TOSEC "R-Type (1988)(Electric Dreams).tzx", SHA-256 5942fe28...). Its
// side 1 is the BASIC loader and SpeedLock 4's blocks (2 to 33), then one 'stop the tape' block; each
// level is a header (block 33 + 4N) and its data (block 34 + 4N), with a stop after each.
//
// Level N is reached the way 15-parts allows when playing there is not practical: the game's own
// loader is left to run, and where it is about to move its level digit on ($FE32) the digit at $719C
// is set to N - 1, so it asks for level N and the tape is wound to level N's blocks.
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../../../..');
const WORK = path.join(__dirname, '..', 'work');
const { tzx, romFor, loadWhole } = require(path.join(ROOT, 'kit/spectrum/tapeload.js'));
const { Machine } = require(path.join(ROOT, 'kit/spectrum/machine.js'));
const ST = globalThis.SpectrumTape;
const TAPE = path.join(WORK, 'rtype.tzx');

// A 48K .sna: the 27-byte header, then $4000-$FFFF, with the program counter pushed on the stack.
function writeSna(m, file) {
  const R = m.cpu, mem = new Uint8Array(65536); mem.set(m.ram);
  const sp = (R.sp - 2) & 0xFFFF; mem[sp] = R.pc & 0xFF; mem[(sp + 1) & 0xFFFF] = R.pc >> 8;
  const h = Buffer.alloc(27), w = (o, v) => { h[o] = v & 0xFF; h[o + 1] = (v >> 8) & 0xFF; };
  h[0] = R.i; w(1, (R.h_ << 8) | R.l_); w(3, (R.d_ << 8) | R.e_); w(5, (R.b_ << 8) | R.c_); w(7, (R.a_ << 8) | R.f_);
  w(9, (R.h << 8) | R.l); w(11, (R.d << 8) | R.e); w(13, (R.b << 8) | R.c); w(15, R.iy); w(17, R.ix);
  h[19] = R.iff2 ? 4 : 0; h[20] = R.r; w(21, (R.a << 8) | R.f); w(23, sp); h[25] = R.im; h[26] = m.border & 7;
  fs.writeFileSync(file, Buffer.concat([h, Buffer.from(mem.subarray(0x4000))]));
}
function save(m, name) {
  writeSna(m, path.join(WORK, name + '.sna'));
  fs.writeFileSync(path.join(WORK, name + '.json'), JSON.stringify(m.save()));
}
function restore(name) {
  return Machine.restore(JSON.parse(fs.readFileSync(path.join(WORK, name + '.json'))), { rom: Uint8Array.from(romFor(48)) });
}
// Play TZX blocks from..to, from now, holding the last level when they run out; a last block with no
// pause gets a second of silence, so that the loader sees its last edge.
function playBlocks(m, from, to) {
  const all = tzx(fs.readFileSync(TAPE)).filter((d) => d.k >= from && d.k <= to && !d.stop)
    .map((d, i, a) => (i === a.length - 1 && d.data && !d.pause) ? Object.assign({}, d, { pause: 1000 }) : d);
  const { edges, end } = ST.signal(all), t0 = m.cpu.tstates, at = Float64Array.from(edges, (e) => t0 + e);
  let edge = 0; const base = m._basePortIn || (m._basePortIn = m.portIn.bind(m)), cpu = m.cpu;
  m.portIn = (port) => {
    const v = base(port);
    if (port & 1) return v;
    while (edge < at.length && at[edge] <= cpu.tstates) edge++;
    return (v & ~0x40) | ((edge & 1) << 6);
  };
  return t0 + end;
}
function entry() {
  const st = Machine.prototype.step; let done = false;
  Machine.prototype.step = function () {
    if (!done && this.cpu.pc === 0x61A8) { done = true; save(this, 'entry'); }
    return st.call(this);
  };
  loadWhole(TAPE, { after: 0.1 });
  Machine.prototype.step = st;
  if (!done) throw new Error('the load never reached $61A8');
  console.log('work/entry.sna: the hand-over at $61A8');
}
function start() {
  const m = restore('entry'); let hit = false;
  m.hooks[0x85FD] = () => { hit = true; return true; };
  while (!hit) m.runTStates(1000);
  delete m.hooks[0x85FD]; save(m, 'start');
  console.log('work/start.sna: $85FD, the relocated block in place');
}
function level(N) {
  const m = restore('entry');
  m.hooks[0xFE32] = (q) => { q.ram[0x719C] = 0x30 + N - 1; return false; };
  let hit = false; m.hooks[0x8F1F] = () => { hit = true; return true; };
  // "REWIND SIDE 2 THEN PRESS ANY KEY": ENTER, held 10 frames in 20, until the loader starts.
  for (let f = 0; !hit && f < 6000; f++) { if (f % 20 === 0) m.press('ENTER'); if (f % 20 === 10) m.releaseAll(); m.runFrames(1); }
  m.releaseAll(); delete m.hooks[0x8F1F]; delete m.hooks[0xFE32];
  if (!hit) throw new Error('the loader never started');
  const end = playBlocks(m, 33 + 4 * N, 34 + 4 * N);
  m.runTStates(end - m.cpu.tstates + 69888 * 60);
  if (m.ram[0x600D] !== 0x30 + N) throw new Error(`the header read is not level ${N}'s`);
  save(m, `level-${N}-loaded`);
  // "STOP TAPE THEN PRESS ANY KEY": SPACE; the title; fire (0, Sinclair joystick 1) held until play.
  m.press('SPACE'); m.runFrames(15); m.releaseAll(); m.runFrames(120);
  m.press('0'); m.runFrames(250); m.releaseAll(); m.runFrames(100);
  save(m, `level-${N}-play`);
  console.log(`work/level-${N}-loaded.sna, work/level-${N}-play.sna`);
}
// Level N's boss: from level-N-play, a seeded player (port/test/lib.js) with the ship unkillable (the
// calls that kill it, from a collision and from a bullet, made NOPs: the bytes at GOD) until the
// attack table stops the scroll for the boss ($7A8E), and 150 frames on; then the game's own bytes
// put back. A moment where the ship is about to die is kept: the battery waits for the next life
const GOD = [0x956D, 0x956E, 0x956F, 0x9574, 0x9575, 0x9576, 0xC380, 0xC381];
function boss(N) {
  const lib = require('../port/test/lib.js');
  const m = restore(`level-${N}-play`);
  const own = GOD.map((a) => m.ram[a]);
  for (const a of GOD) m.ram[a] = 0;
  const p = lib.player(20 + N);
  let f = 0, after = -1;
  for (; f < 60000 && after !== 0; f++) {
    p(f, m); m.runFrames(1);
    if (after < 0 && m.ram[0x7A8E]) after = 150; else if (after > 0) after--;
  }
  if (after) throw new Error(`level ${N}: the scroll never stopped for the boss in ${f} frames`);
  GOD.forEach((a, i) => { m.ram[a] = own[i]; });
  m.releaseAll();
  fs.writeFileSync(path.join(WORK, `level-${N}-boss.json`), JSON.stringify(m.save()));
  console.log(`work/level-${N}-boss.json: the boss on screen, ${f} frames into level ${N}`);
}
module.exports = { writeSna, save, restore, playBlocks, TAPE, WORK, ROOT };
if (require.main === module) {
  const [what, n] = process.argv.slice(2);
  if (what === 'entry') entry();
  else if (what === 'start') start();
  else if (what === 'level') level(Number(n));
  else if (what === 'boss') boss(Number(n));
  else if (what === 'all') { entry(); start(); for (let k = 1; k <= 8; k++) level(k); for (let k = 1; k <= 8; k++) boss(k); }
  else { console.log(fs.readFileSync(__filename, 'utf8').split('\n').slice(2, 23).map((l) => l.replace(/^\/\/ ?/, '')).join('\n')); process.exitCode = 2; }
}
