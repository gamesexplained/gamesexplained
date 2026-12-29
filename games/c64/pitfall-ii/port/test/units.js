'use strict';
// Each of the port's routines beside the game's own, alone (kit/skills/core/70-minisite/play.md,
// "Test each routine alone first"): on moments of play recorded from the game on the kit's C64,
// many of them shaken (Harry's state, the stick, the frame, his place and height, the view and
// the band he is in made random), the game's routine is run by the kit's 6502 (cpu.call) and the
// port's on a copy of the same memory, each with chips of its own that answer reads the same way,
// and the memories (all but the stack page) and the writes to the chips are compared.
//   node units.js [moments] [routine filter] [seed]
const path = require('path');
const lib = require('./lib.js');
const { CPU } = require(path.join(lib.REPO, 'kit/cpu/cpu6502.js'));
const { PF, rng, hex } = lib;

// Moments of play: the machine's memory and video registers at the start of passes, from a game
// played by an explorer that walks, climbs, jumps and swims about, starting with F1.
function moments(n, seed) {
  const m = lib.boot();
  const rnd = rng(seed);
  const out = [];
  let hold = 0, dir = 0;
  const every = 3;
  for (let f = 0; out.length < n; f++) {
    if (f > 120 && f < 130) m.press('F1'); else m.release('F1');
    if (--hold <= 0) { hold = 5 + rnd(120); dir = [lib.LEFT, lib.RIGHT, lib.UP, lib.DOWN, 0, lib.RIGHT, lib.LEFT, lib.LEFT | lib.UP, lib.RIGHT | lib.DOWN][rnd(9)]; }
    let j = dir;
    if (!rnd(25)) j |= lib.FIRE;
    m.joy1 = 0x1F & ~j;
    m.runFrames(1);
    if (f > 140 && f % every === 0) out.push({ ram: m.ram.slice(), vic: Uint8Array.from(m.vic.subarray ? m.vic.subarray(0, 0x40) : m.vic) });
    // now and then, Harry put somewhere else in the cavern, so that the moments reach more of it
    if (f > 200 && !rnd(400)) {
      m.ram[0x4F] = rnd(8); m.ram[0x1B] = 3 + rnd(28);
    }
  }
  return out;
}

// The chips both sides see: the video registers as the moment had them, $D01E and $D41B the same
// value on both sides, and every write logged in order
function chips(vicRegs, seedByte) {
  const vic = Uint8Array.from(vicRegs), sid = new Uint8Array(0x20), colour = new Uint8Array(0x400);
  const log = [];
  const read = a => {
    if (a >= 0xD000 && a < 0xD400) {
      const r = a & 0x3F;
      if (r === 0x1E || r === 0x1F) return seedByte;
      return vic[r];
    }
    if (a >= 0xD400 && a < 0xD800) return (a & 0x1F) === 0x1B ? seedByte ^ 0x5A : 0;
    if (a >= 0xD800 && a < 0xDC00) return colour[a - 0xD800] | 0xF0;
    return 0;
  };
  const write = (a, v) => {
    log.push([a, v & 255]);
    if (a >= 0xD000 && a < 0xD400) vic[a & 0x3F] = v;
    else if (a >= 0xD400 && a < 0xD800) sid[a & 0x1F] = v;
    else if (a >= 0xD800 && a < 0xDC00) colour[a - 0xD800] = v & 15;
  };
  const io = {
    read, write,
    vicRead: r => read(0xD000 | r), vicWrite: (r, v) => write(0xD000 | r, v),
    sidRead: r => read(0xD400 | r), sidWrite: (r, v) => write(0xD400 | r, v),
    colourRead: i => colour[i], colourWrite: (i, v) => write(0xD800 + i, v),
    ciaRead: r => read(0xDC00 | r), ciaWrite: (r, v) => write(0xDC00 | r, v),
    cia2Read: r => read(0xDD00 | r), cia2Write: (r, v) => write(0xDD00 | r, v),
  };
  return { io, log, vic, sid, colour };
}

// The routines: the game's address, how the port is called, the registers compared, and what is
// shaken in a moment before the call
const R = (addr, call, opts = {}) => Object.assign({ addr, call }, opts);
// a value from a list of the edges the code tests, or any byte in range
const pick = (rnd, list, any) => (rnd(3) ? list[rnd(list.length)] : any());
const shakeHarry = (M, rnd) => {
  M[0xA1] = rnd(30) | (rnd(2) ? 0x80 : 0);
  // the stick as read (0 pressed): often one direction, or one with fire
  M[0x0A] = rnd(2) ? rnd(32) : 0x1F & ~([1, 2, 4, 8, 16, 9, 5, 10, 6, 12, 0][rnd(11)]);
  M[0x0B] = rnd(32);
  M[0x44] = rnd(4) ? rnd(256) : [0, 0x80, 8, 1, 2][rnd(5)];
  M[0x99] = rnd(3) ? pick(rnd, [0, 0, 0, 1, 3, 4, 8, 9, 0x0C, 0x0D, 0x18, 0x22, 0x23, 0x26, 0x27, 0x28, 0x29, 0x2F], () => rnd(48)) : rnd(48);
  M[0x19] = pick(rnd, [0x12, 0x13, 0x2B, 0x2C, 0x30, 0x31, 0x32, 0x4D, 0x53, 0x56, 0x5A, 0x5F, 0x80, 0x81, 0x99, 0x9A, 0x9B], () => 0x10 + rnd(0x8E));
  M[0x1C] = rnd(5);
  M[0x1D] = rnd(27); M[0x1E] = rnd(48);
  M[0x4E] = rnd(8); M[0x4F] = rnd(8); M[0x1B] = rnd(32);
  if (rnd(2)) for (let x = 0; x < 5; x++) M[0x9A + x] = rnd(256);
  M[0xA4] = rnd(2) ? rnd(24) : rnd(256);
  M[0xA5] = rnd(4) ? rnd(3) : rnd(256);
  M[0xA7] = rnd(4);
  M[0x51] = rnd(4) ? 0 : rnd(5);
  if (!rnd(4)) M[0x4C] = 0xFF;
  if (!rnd(3)) M[0x70] = rnd(4);
  if (!rnd(3)) M[0x71] = rnd(6);
  if (!rnd(4)) M[0x02] = 0x80;
  if (rnd(2)) M[0xA0] = rnd(256);
  // Harry back at the last cross, as the float ends
  if (!rnd(8)) {
    M[0xA1] = 0x18; M[0xA5] = 0; M[0x4F] = M[0x4E]; M[0x19] = 0x31; M[0x99] = 0;
    M[0x1B] = (M[0x1D] + M[0x1C] + (M[0x1E] >= 2 ? 1 : 0)) & 255;
  }
  // a scorpion in Harry's band, as he climbs a ladder
  if (!rnd(10)) { const x = M[0x1C]; M[0x33 + x] = (M[0x33 + x] & 0xF0) | 1; M[0xA1] = 0x19; M[0x27] = rnd(8) << 5; M[0x99] = rnd(0x18); }
};
const shakeView = (M, rnd) => {
  M[0x1D] = rnd(27);
  M[0x1E] = rnd(48);
  M[0x4E] = rnd(8);
  M[0x4D] = rnd(8);
  M[0x28] = rnd(3) ? rnd(25) : 0xC0;
  M[0x5A] = rnd(24);
  M[0x59] = rnd(256);
};
const shakeThings = (M, rnd) => {
  M[0x27] = rnd(256);
  for (let x = 0; x < 5; x++) {
    M[0x29 + x] = pick(rnd, [0, 1, 0x8C, 0x8D, 0xAB, 0xAC, M[0x19] - 6, M[0x19] - 5, M[0x19] - 1], () => rnd(0xB0)) & 255; M[0x2E + x] = rnd(2);
    if (!rnd(3)) M[0x33 + x] = (rnd(8) << 4) | rnd(8);
    M[0x94 + x] = rnd(2) ? 0 : pick(rnd, [0x90, 0x50, 0x60, 0xD0, 0xF0, 0x70, 0x30], () => rnd(256));
    if (!rnd(4)) M[0x9A + x] = rnd(256);
  }
  if (!rnd(4)) M[0x77] ^= 2;
  M[0x1C] = rnd(5);
  M[0xA1] = rnd(4) ? rnd(30) : 0x18;
  M[0x19] = 0x10 + rnd(0x8E);
  M[0x99] = rnd(48);
  M[0x52] = rnd(2);
  M[0x51] = rnd(4) ? 0 : rnd(5);
  // a bat at the right edge in the balloons' shaft, above Harry
  if (!rnd(6)) { const x = rnd(4); M[0x33 + x] = (M[0x33 + x] & 0xF0) | 2; M[0x29 + x] = 0xAC; M[0x2E + x] = 0; M[0x9A + x] |= 0x10; M[0x1C] = x + 1; M[0x27] &= 0xFE; }
};
const shakeMusic = (M, rnd) => {
  M[0x6F] = rnd(3) ? 0 : rnd(4);
  for (let v = 0; v < 3; v++) M[0x62 + v] = rnd(3) ? 0 : rnd(8);
  // now and then a voice at the end of its tune (a byte with bit 7 set chains to another), or with
  // its pointer at the end of a page; and the music held off by the idle counters, the pause or
  // no game
  if (!rnd(4)) { const v = rnd(3); M[0x0200] = 0x80 | rnd(4); M[0x0201] = 0x05; M[0x0202] = 0x40; M[0x68 + 2 * v] = 0; M[0x69 + 2 * v] = 2; M[0x62 + v] = 0; }
  if (!rnd(4)) { const v = rnd(3), lo = 0xFE + rnd(2); M[0x02FE] = rnd(0x60); M[0x02FF] = rnd(0x60); M[0x0300] = rnd(256); M[0x68 + 2 * v] = lo; M[0x69 + 2 * v] = 2; M[0x62 + v] = 0; }
  if (!rnd(6)) M[0x4A] = 0x80; if (!rnd(6)) M[0x49] = 1; if (!rnd(6)) M[0x4B] = 0x80; if (!rnd(6)) M[0x02] = 0; if (!rnd(6)) M[0x70] = 4;
  if (!rnd(4)) M[0x02] = 0x80;
  M[0x71] = rnd(3) ? 0 : 1 + rnd(5);
  M[0x72] = rnd(5); M[0x73] = rnd(3) ? 0xFF : rnd(3);
  if (!rnd(5)) M[0x4C] = 0xFF;
};
const ROUTINES = {
  harry_update: R(0x88FD, P => P.harry_update(), { shake: shakeHarry }),
  floor_zones: R(0x9C2A, P => ({ a: P.floor_zones() }), { regs: ['a'], shake: shakeHarry }),
  on_floor: R(0x9C46, P => ({ a: P.on_floor() }), { regs: ['a'], shake: (M, r) => { shakeHarry(M, r); M[0xA0] = r(256); } }),
  move_up: R(0x9C77, (P, a) => P.move_up(a), { a: r => r(256), shake: shakeHarry }),
  first_frame: R(0x9C6D, P => ({ c: P.first_frame() ? 1 : 0 }), { regs: ['c'], shake: shakeHarry }),
  check_won: R(0x88CF, P => P.check_won(), { shake: (M, r) => { M[0x78] = r(2); M[0x7C] = r(2) << 3; M[0x85] = r(2) << 1; M[0xA1] = r(256); M[0xA4] = r(256); } }),
  draw_screen: R(0x940D, P => P.draw_screen(), { shake: shakeView }),
  draw_row: R(0x941D, (P, a, x) => P.draw_row(x), { x: r => r(25), shake: (M, r) => { shakeView(M, r); M[0x56] = r(256); M[0x57] = 0x78 + r(7); } }),
  copy_block: R(0x9545, P => P.copy_block(), { shake: (M, r) => { shakeView(M, r); M[0x53] = r(256); } }),
  scroll_up: R(0x9496, P => P.scroll_up(), { shake: (M, r) => { shakeView(M, r); shakeThings(M, r); } }),
  scroll_down: R(0x94D0, P => P.scroll_down(), { shake: (M, r) => { shakeView(M, r); shakeThings(M, r); } }),
  camera: R(0x9BCA, P => P.camera(), { shake: (M, r) => { shakeView(M, r); for (let x = 0; x < 5; x++) M[0x9A + x] = r(256); M[0xA6] = r(3) ? 0 : r(17); M[0x9F] = r(3) ? 0 : r(256); M[0x1A] = r(256); M[0xA1] = r(2) ? 0x19 : r(30); M[0x1C] = r(5); } }),
  animate_water: R(0x87F5, P => P.animate_water(), { shake: shakeView }),
  go_right: R(0x950C, P => P.go_right(), { shake: shakeView }),
  go_left: R(0x9520, P => P.go_left(), { shake: shakeView }),
  draw_score: R(0x9C9A, P => P.draw_score(), { shake: (M, r) => { const z = !r(5); M[0x45] = r(4) ? r(10) | r(10) << 4 : 0; if (!r(4)) M[0x46] = M[0x47] = 0; M[0x46] = r(10) | r(10) << 4; M[0x47] = r(3) ? 0 : r(10) | r(10) << 4; M[0x02] = [0, 0x80, 0xC0][r(3)]; M[0x51] = r(4) ? 0 : 1; if (z) M[0x45] = M[0x46] = M[0x47] = 0; } }),
  lose_100: R(0x9D19, P => P.lose_100(), { shake: (M, r) => { M[0x45] = r(10) | r(10) << 4; M[0x46] = r(3) ? r(2) : r(10) | r(10) << 4; M[0x47] = r(2) ? 0 : r(10); M[0x02] = r(4) ? 0x80 : 0; } }),
  lose_7: R(0x9D23, P => P.lose_7(), { shake: (M, r) => { M[0x45] = r(10) | r(10) << 4; M[0x46] = r(3) ? r(2) : r(10) | r(10) << 4; M[0x47] = r(2) ? 0 : r(10); M[0x02] = r(4) ? 0x80 : 0; } }),
  add_points: R(0x9D4F, (P, a) => P.add_points(a), { a: r => [0x10, 0x01, 0x05, 0x02, 0x51, 0x50][r(6)], shake: (M, r) => { M[0x46] = r(10) | r(10) << 4; M[0x47] = r(10) | r(10) << 4; M[0x02] = [0, 0x80, 0xC0][r(3)]; } }),
  init_vars: R(0x9D6B, (P, a, x) => P.init_vars(x), { x: r => r(2) ? 0x2E : 0x0F }),
  load_band: R(0x977A, (P, a, x) => P.load_band(x), { x: r => r(5), shake: (M, r) => { shakeView(M, r); if (r(2)) M[0x77] ^= 2; } }),
  load_bands: R(0x9AAE, P => P.load_bands(), { shake: shakeView }),
  shift_bands_down: R(0x9732, P => P.shift_bands_down(), { shake: (M, r) => { shakeView(M, r); shakeThings(M, r); } }),
  shift_bands_up: R(0x9755, P => P.shift_bands_up(), { shake: (M, r) => { shakeView(M, r); shakeThings(M, r); } }),
  fly_heights: R(0x991B, P => P.fly_heights(), { shake: (M, r) => { M[0x27] = r(256); } }),
  move_creatures: R(0x999A, P => P.move_creatures(), { shake: (M, r) => { shakeThings(M, r); if (!r(8)) { const x = M[0x1C] % 5; M[0x33 + x] = (M[0x33 + x] & 0xF0) | 1; M[0xA1] = 0x19; M[0x27] = r(8) << 5; M[0x99] = r(0x18); } } }),
  check_hits: R(0x9AB7, P => P.check_hits(), { shake: (M, r) => { shakeThings(M, r); shakeView(M, r); M[0x70] = r(5); M[0x71] = r(3) ? 0 : r(6); M[0x02] = r(4) ? 0x80 : 0; M[0x4F] = r(8); M[0x1B] = r(32); } }),
  first_band_line: R(0x97C7, P => P.first_band_line(), { shake: shakeView }),
  band_sprites: R(0x97D9, P => P.band_sprites(), { shake: (M, r) => { shakeView(M, r); shakeThings(M, r); M[0x09] = r(5); M[0x08] = r(256); M[0x02] = [0, 0x80, 0xC0][r(3)]; } }),
  music_tick: R(0x95D2, P => P.music_tick(), { shake: shakeMusic }),
  start_tune: R(0x958E, P => P.start_tune(), { shake: (M, r) => { M[0x70] = r(5); } }),
  play_sfx: R(0x9697, (P, a) => P.play_sfx(a), { a: r => 1 + r(5), shake: shakeMusic }),
  sfx_tick: R(0x96D3, P => P.sfx_tick(), { shake: shakeMusic }),
  silence: R(0x9579, P => P.silence()),
};

function runOne(name, moment, rnd, seedByte, executed) {
  const r = ROUTINES[name];
  const ram = moment.ram.slice();
  if (r.shake) r.shake(ram, rnd);
  const a = r.a ? r.a(rnd) : 0, x = r.x ? r.x(rnd) : 0;
  const gameRam = ram.slice(), portRam = ram.slice();
  const g = chips(moment.vic, seedByte), p = chips(moment.vic, seedByte);
  const cpu = new CPU(gameRam, { port: { dir: 0x2F, data: 0x06 }, io: { read: a => g.io.read(a), write: (a, v) => g.io.write(a, v) } });
  cpu.call(r.addr, { a, x, y: 0 }, { maxSteps: 2e6, executed });
  const P = PF.makePort(portRam, p.io);
  const out = r.call(P, a, x) || {};
  const diffs = [];
  for (let i = 0; i < 65536; i++) if (!(i >= 0x100 && i < 0x200) && gameRam[i] !== portRam[i]) diffs.push(hex(i) + ' game ' + hex(gameRam[i], 2) + ' port ' + hex(portRam[i], 2));
  const gl = JSON.stringify(g.log), pl = JSON.stringify(p.log);
  if (gl !== pl) diffs.push('chip writes: game ' + g.log.slice(0, 12).map(([a, v]) => hex(a) + '=' + hex(v, 2)).join(' ') + ' | port ' + p.log.slice(0, 12).map(([a, v]) => hex(a) + '=' + hex(v, 2)).join(' '));
  for (const k of r.regs || []) {
    const gv = k === 'c' ? (cpu.c ? 1 : 0) : cpu[k];
    if (gv !== out[k]) diffs.push('register ' + k + ': game ' + gv + ' port ' + out[k]);
  }
  return diffs;
}

if (require.main === module) {
  const n = +(process.argv[2] || 120), filter = process.argv[3] || '', seeds = String(process.argv[4] || '1').split(',').map(Number);
  const runs = seeds.map(seed => ({ ms: moments(n, seed), rnd: rng(seed * 7 + 3) }));
  const executed = new Uint8Array(65536);
  let bad = 0;
  for (const name of Object.keys(ROUTINES).filter(k => k.includes(filter))) {
    let fails = 0, first = null, total = 0;
    const cases = ROUTINES[name].shake ? (name === 'harry_update' ? 120 : name === 'move_creatures' || name === 'music_tick' ? 10 : 4) : 1;
    for (const { ms, rnd } of runs) for (const m of ms) for (let k = 0; k < cases; k++) {
      total++;
      let d;
      try { d = runOne(name, m, rnd, rnd(256), executed); } catch (e) { d = ['threw: ' + (e.stack || e.message).split('\n').slice(0, 3).join(' / ')]; }
      if (d.length) { fails++; if (!first) first = d.slice(0, 8); }
    }
    console.log((fails ? 'FAIL ' : 'ok   ') + name + ' (' + total + ' cases' + (fails ? ', ' + fails + ' differ' : '') + ')');
    if (first) console.log('     ' + first.join('\n     '));
    if (fails) bad++;
  }
  // the game's instructions no case reached, by routine (the listing's labels)
  if (process.argv.includes('--coverage')) {
    const L = require(path.join(lib.GAME, 'listing.json'));
    let label = '', missed = {};
    for (const rec of L.records) {
      if (rec.t !== 'code') continue;
      if (rec.l && !rec.l.startsWith('b_') && !rec.l.startsWith('j_') && !rec.l.startsWith('r_')) label = rec.l;
      if (!executed[rec.a]) (missed[label] = missed[label] || []).push(hex(rec.a));
    }
    for (const [k, v] of Object.entries(missed)) console.log('not reached in ' + k + ': ' + v.length + ' (' + v.slice(0, 12).join(' ') + ')');
  }
  process.exitCode = bad ? 1 : 0;
}
module.exports = { moments, chips, ROUTINES, runOne };
