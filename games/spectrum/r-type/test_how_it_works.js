'use strict';
// What How it works (how-it-works.html) plays and draws, made again from the listings and held to
// the page's copy. Everything is the game's own code, run on the kit's 48K machine
// (kit/spectrum/machine.js) over the engine's and the levels' listings, with the ROM's bytes the
// Play tab carries (play.html, rt-data) and nothing from work/:
// - the sounds: the bit-reversal table and the copy of effects 21-30 to $5B64 made as start_game
//   makes them ($8603-$8623); then, from a loop of EI and HALT at $6000, play_effect ($F87C) called
//   with each value the game's code calls it with, for a tune every call the routine makes in turn;
//   the frame's interrupt (IM 2 through $8383 to frame, $BE23) runs the three channels as in play.
//   Every write to port $FE is taken, and bit 4's edges are kept as the T-states between them,
//   until 25 frames pass with no write. Effects 31-33 are level 8's (the memory holds level 8).
// - the moment of play: the game from the loader's hand-over ($85FD) with the levels' listings in
//   place of the tape (as test_play.js), a key at each message until the title, fire on the keys 6
//   to 0 to start, then the seeded player of port/test/lib.js (seed 4) for 500 frames; at the
//   start of the next pass of the main loop ($8649), the screen ($4000-$5AFF) and the character
//   map ($7E00-$807F).
//   node games/spectrum/r-type/test_how_it_works.js           (check the page)
//   node games/spectrum/r-type/test_how_it_works.js --write   (write them into the page)
const path = require('path'), fs = require('fs');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const { Machine } = require(path.join(ROOT, 'kit/spectrum/machine.js'));
const { CPU } = require(path.join(ROOT, 'kit/spectrum/z80.js'));
const lib = require('./port/test/lib.js');
const { tapeHook } = require('./port/test/t-lockstep.js');
const g = game(__dirname);
const PAGE = 'how-it-works.html';
const b64 = s => new Uint8Array(Buffer.from(s, 'base64'));
const data = JSON.parse(/<script type="application\/json" id="rt-data">([^<]*)<\/script>/.exec(g.read('play.html'))[1]);
const rom = new Uint8Array(0x4000), ranges = [];
for (const r of data.rom) { const b = b64(r.bytes); rom.set(b, r.from); ranges.push([r.from, r.from + b.length]); }
const ENGINE = g.listing('parts/engine/listing.json');
const LEVEL = n => g.listing('parts/level-' + n + '/listing.json');

// ---- the sounds
// what each button starts: the values the game's code passes play_effect (port/src: the tunes from
// choose_controls, game_over and level 8's next_byte; each effect with the first caller's value)
const SOUNDS = {
  start: [0x1983, 0x1D82, 0x1E81], over: [0x1B81, 0x1A81], end8: [0x1F81, 0x2041, 0x2181], cont: [0x2281], done: [0x1583],
  e1: [0x0121], e2: [0x0283], e3: [0x0341], e4: [0x0481], e5: [0x0543], e6: [0x0681], e7: [0x0783], e8: [0x0882],
  e9: [0x0983], e10: [0x0A83], e11: [0x0B41], e12: [0x0C81], e13: [0x0D83], e14: [0x0E83], e15: [0x0F21], e16: [0x1083],
  e17: [0x1121], e18: [0x1281], e19: [0x1383], e20: [0x1481], e22: [0x1641], e24: [0x1841], e28: [0x1C41],
};
function soundMemory() {
  const M = ENGINE.ram.slice(), L = LEVEL(8);
  for (let a = 0; a < 0x10000; a++) if (L.has[a]) M[a] = L.ram[a];
  const c = new CPU(M); c.setRegs({ pc: 0x8603, sp: 0xFF00 });
  while (c.pc !== 0x8624) c.step();
  return M;
}
function record(starts) {
  const ram = soundMemory();
  let a = 0x6000;
  for (const hl of starts) { ram[a++] = 0x21; ram[a++] = hl & 255; ram[a++] = hl >> 8; ram[a++] = 0xCD; ram[a++] = 0x7C; ram[a++] = 0xF8; }
  ram[a++] = 0xFB; ram[a++] = 0x76; ram[a++] = 0x18; ram[a++] = 0xFD;
  const m = new Machine({ ram, rom, romRanges: ranges, regs: { pc: 0x6000, sp: 0xFF00, i: 0x84, im: 2, iff1: 0, iff2: 0 } });
  m.ulaLog = [];
  for (let f = 0, quiet = 0; f < 4000 && quiet <= 25; f++) {
    const n = m.ulaLog.length;
    m.runFrames(1);
    quiet = m.ulaLog.length === n && f > 3 ? quiet + 1 : 0;
  }
  // the T-states from each edge of the speaker's bit to the next, starting from its first rise
  const gaps = []; let level = 0, prev = null;
  for (const [t, v] of m.ulaLog) {
    const b = (v >> 4) & 1;
    if (b === level) continue;
    gaps.push(prev === null ? 0 : t - prev); prev = t; level = b;
  }
  return gaps;
}
// gaps as base64 of a varint each (7 bits a byte, the top bit set on all but the last)
function pack(gaps) {
  const out = [];
  for (let v of gaps) { while (v >= 128) { out.push((v & 127) | 128); v = Math.floor(v / 128); } out.push(v); }
  return Buffer.from(out).toString('base64');
}

// ---- the moment of play
const PASS = 0x8649;
function moment() {
  const levels = data.levels.map((l, i) => {
    const header = b64(l.header), len = header[0x10] | header[0x11] << 8;
    return { header, data: LEVEL(i + 1).ram.slice(0xC4AE, 0xC4AE + len) };
  });
  const tape = M => (ix, de) => {
    const L = levels[M[0x719C] - 0x31];
    if (!L) return false;
    const bytes = ix === 0x6000 ? L.header : L.data;
    if (bytes.length < de) return false;
    M.set(bytes.subarray(0, de), ix);
    return true;
  };
  const m = new lib.JMachine({ ram: ENGINE.ram.slice(), rom, romRanges: ranges, passAt: PASS,
    regs: { pc: 0x85FD, sp: 0x6FFE, iy: 0x5C3A, ix: 0x61D7, i: 0x3F, im: 1, iff1: 0, iff2: 0 } });
  tapeHook(m, tape);
  let titled = false;
  m.hooks[0xC011] = () => { titled = true; return false; };    // choose_controls: the title
  for (let f = 0; f < 6000 && !titled; f++) { m.releaseAll(); if (f % 24 >= 20) m.press('0'); m.runFrames(1); }
  if (!titled) throw new Error('no title');
  // fire on the keys 6 to 0 starts the game; then the seeded player
  for (let f = 0; f < 40; f++) { m.releaseAll(); if (f & 8) m.press('0'); m.runFrames(1); }
  const p = lib.player(+(process.env.RT_SEED || 4));
  for (let f = 0; f < +(process.env.RT_FRAMES || 500); f++) { p(f, m); m.runFrames(1); }
  m.releaseAll();
  const at = m.passes; m.runUntilPass(mm => mm.passes > at);
  return { level: m.ram[0x719C] - 0x30, column: m.ram[0x7A84], screen: Buffer.from(m.ram.subarray(0x4000, 0x5B00)).toString('base64'),
    map: Buffer.from(m.ram.subarray(0x7E00, 0x8080)).toString('base64') };
}

const made = { sounds: {}, moment: moment() };
for (const [k, v] of Object.entries(SOUNDS)) made.sounds[k] = pack(record(v));
const json = JSON.stringify(made);
if (process.argv.includes('--show')) { fs.writeFileSync('/tmp/rt/moment.json', JSON.stringify(made.moment)); console.log(made.moment.level, made.moment.column, json.length, Object.entries(made.sounds).map(([k, v]) => k + ':' + v.length).join(' ')); process.exit(0); }
let page = g.read(PAGE);
const RE = /(<script type="application\/json" id="hw-data">)([^<]*)(<\/script>)/;
if (process.argv.includes('--write')) {
  if (!RE.test(page)) { console.log('FAIL: ' + PAGE + ' has no hw-data'); process.exit(1); }
  fs.writeFileSync(path.join(__dirname, PAGE), page.replace(RE, (m, a, b, c) => a + json + c));
  console.log('written: ' + Object.keys(made.sounds).length + ' sounds, ' + json.length + ' characters');
  process.exit(0);
}
const m = RE.exec(page);
const on = m ? JSON.parse(m[2]) : null;
let fails = 0;
if (!on) { console.log('FAIL: ' + PAGE + ' has no hw-data'); process.exit(1); }
for (const k of Object.keys(made.sounds)) if (on.sounds[k] !== made.sounds[k]) { fails++; console.log('FAIL: sound ' + k + ' differs from the game\'s'); }
for (const k of Object.keys(on.sounds)) if (!(k in made.sounds)) { fails++; console.log('FAIL: the page has a sound ' + k + ' this test does not make'); }
for (const k of ['screen', 'map', 'level', 'column']) if (on.moment[k] !== made.moment[k]) { fails++; console.log('FAIL: the moment of play: ' + k + ' differs'); }
console.log(fails ? fails + ' differ' : `ok: ${Object.keys(made.sounds).length} sounds and the moment of play (level ${made.moment.level}, map column ${made.moment.column}) as the game makes them`);
process.exit(fails ? 1 : 0);
