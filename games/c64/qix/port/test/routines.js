'use strict';
// Routines of the port alone against the game's own (kit/cpu/cpu6502.js, cpu.call), on moments of play
// made here in the lockstep, with the bytes each reads changed at random: the cases that its sessions
// seldom or never reach. Memory, colour RAM and what was written to the video chip and the SID are
// compared after each, with what the routine hands back and where it leaves its callers for. Then all
// eleven tunes and all twelve effects, a frame at a time, on PAL and on NTSC.
//   node port/test/routines.js [cases each, default 1500]      SEEN=<file> as for lockstep.js
const path = require('path');
const lib = require('./lib.js');
const { CPU } = require(path.join(lib.REPO, 'kit/cpu/cpu6502.js'));
const { PortChips } = require(path.join(lib.REPO, 'kit/c64/lockstep.js'));
const { loadPort } = require('./port.js');
const { run } = require('./lockstep.js');
const F = loadPort(), CASES = +(process.argv[2] || 1500);
const LABEL = new Map(require('../../listing.json').index.map(i => [i.n, i.a]));
// where the game goes when a routine leaves its callers
const OUT = { 0x1948: 'fatal_error', 0x8A60: 'fill_done', [LABEL.get('life_lost')]: 'life_lost' };

const moments = [];
for (const [kind, seed] of [['one', 3], ['far', 5], ['split', 7], ['chase', 9]]) {
  run({ kind, seed, frames: 4200, onFrame: (f, m) => {
    if (m.ram[0xFFFF] === 0x83 && m.passes > 5 && f % 60 === 0) moments.push({ ram: m.ram.slice(), vic: m.vic.slice(), colour: m.colour.slice(), sidw: m.sidw.slice() });
  } });
}
const r = lib.rng(4242), some = a => a[r(a.length)];
const seen = process.env.SEEN ? new Uint8Array(65536) : null;
const executed = seen && new Proxy({}, { set(t, k) { seen[k] = 1; return true; } });
const chips = (s, input, noise) => {
  const c = new PortChips();
  c.vic.set(s.vic); c.colour.set(s.colour); c.sidw.set(s.sidw);
  c.game = { keys: input.keys, joy: input.joy, joy1: input.joy1, cpu: { cycles: 0 } };
  let i = 0;
  const rd = c.ioRead;
  c.ioRead = function (a) { return a === 0xD41B ? noise[i++ & 1023] : a === 0xDC04 || a === 0xDD04 || a === 0xD012 ? noise[a & 1023] : rd.call(this, a); };
  return c;
};
const portIo = c => {
  const wr = (a, v) => c.ioWrite(a & 0xFFFF, v & 255), rd = a => c.ioRead(a & 0xFFFF);
  return { read: rd, write: wr, vicRead: q => rd(0xD000 | q), vicWrite: (q, v) => wr(0xD000 | q, v), sidRead: q => rd(0xD400 | q), sidWrite: (q, v) => wr(0xD400 | q, v),
    colourRead: i => c.colour[i], colourWrite: (i, v) => wr(0xD800 | i, v), ciaRead: q => rd(0xDC00 | q), ciaWrite: (q, v) => wr(0xDC00 | q, v), cia2Read: q => rd(0xDD00 | q), cia2Write: (q, v) => wr(0xDD00 | q, v) };
};
const cpuOn = (A, c) => new CPU(A, { port: { dir: 0x2F, data: 0x35 }, io: { read: a => c.ioRead(a), write: (a, v) => c.ioWrite(a, v) } });

// ---- what to change before a case
const X = () => 1 + r(150), Y = () => 6 + r(190);
const plane = (M, bank, x, y, n) => {               // pixels thrown at a place, of every colour
  for (; n; n--) { const px = x + r(9) - 4 & 255, py = y + r(9) - 4 & 255, p = ((M[0x123B + py] | M[0x1303 + py] << 8) + (M[0x13CB + px] | M[0x146B + px] << 8) & 0x1FFF) + bank, k = 6 - 2 * (px & 3); M[p] = M[p] & ~(3 << k) | r(4) << k; }
};
const solid = (M, bank, x, y, v) => { for (let dx = -8; dx <= 8; dx++) for (let dy = -8; dy <= 8; dy++) { const px = x + dx & 255, py = y + dy & 255, p = ((M[0x123B + py] | M[0x1303 + py] << 8) + (M[0x13CB + px] | M[0x146B + px] << 8) & 0x1FFF) + bank, k = 6 - 2 * (px & 3); M[p] = M[p] & ~(3 << k) | v << k; } };
const walker = M => { const x = M[0x88] = X(), y = M[0x89] = Y(); if (r(2)) solid(M, 0xE000, x, y, 0); plane(M, 0xE000, x, y, r(60)); const a = r(40) ? 1 << r(4) : 0; M[0x87] = a; return { a }; };
const pairs = M => {
  for (const a of [0x8E, 0x90, 0x92, 0x94, 0x96, 0x98]) { M[a] = X(); M[a + 1] = Y(); plane(M, 0xE000, M[a], M[a + 1], 40); }
  for (const [p, q, d] of [[0x98, 0x96, 0x85], [0x94, 0x92, 0x83], [0x90, 0x8E, 0x81]]) { M[d] = 1 << r(4); M[d + 1] = 1 << r(4); if (r(2)) { M[p] = M[q]; M[p + 1] = M[q + 1]; if (r(2)) M[d] = M[d + 1]; } }
  for (let a = 0x15C9; a <= 0x15CE; a++) M[a] = r(3);
  M[0x0A] = r(4); M[0x159B] = r(2) * 0x80; M[0x6A] = M[0x6B] = 0;
  if (r(4) === 0) { M[0x29] = M[0x94]; M[0x2A] = M[0x95]; } if (r(4) === 0) { M[0x29] = M[0x92]; M[0x2A] = M[0x93]; }
  return {};
};
const roamers = M => {
  for (const a of [0x8E, 0x90, 0x96, 0x98]) { M[a] = 8 + r(140); M[a + 1] = 12 + r(170); solid(M, 0xE000, M[a], M[a + 1], some([0, 0, 1, 3])); if (r(2)) plane(M, 0xE000, M[a], M[a + 1], r(30)); if (r(4) === 0) plane(M, 0x6000, M[a], M[a + 1], r(9)); }
  for (const a of [0x81, 0x82, 0x85, 0x86]) M[a] = 1 << r(4);
  M[0xBC] = r(4) << 6; M[0xBD] = r(4) << 6; for (const a of [0x1554, 0x1555, 0x1556, 0x1557, 0x9C56, 0x9C57, 0xB682, 0xB683]) M[a] = 1 + r(2);
  M[0x1559] = r(6) ? 0x80 : 0; M[0x155A] = r(6) ? 0x80 : 0; M[0x9E3C] = r(2) * 0x80; M[0x9E3F] = r(2) * 0x80; M[0x9E41] = r(2) * 0x80; M[0x154D] = 0;
  return { a: 1 << r(4) };
};
const drawing = M => {
  const x = X(), y = Y();
  for (const [a, v] of [[0x31, x], [0x32, y], [0x0206, x], [0x0207, y], [0x0C, x], [0x0E, y], [0x0D, x], [0x0F, y]]) M[a] = v;
  if (r(2)) solid(M, 0xE000, x, y, 0); plane(M, 0xE000, x, y, r(3) ? r(12) : 60);
  M[0x52] = M[0x9C] = r(32); M[0x2E] = r(32); for (const a of [0x9A, 0x9B, 0x27, 0x28, 0x2B, 0x33, 0x154D, 0x155B, 0x9D, 0x23]) M[a] = r(2) * 0x80;
  M[0x8B08] = r(3); M[0x12] = x - 1; M[0x13] = x + 1; M[0x14] = x; M[0x15] = M[0x16] = y; M[0x17] = y + 1; M[0x1E] = 0; M[0x5F] = r(4); M[0x5E] = r(2) * 0x80; M[0x8B0B] = r(4) ? 0 : 0x80; M[0xB7] = 1 + r(14);
  return {};
};
const online = M => {
  const x = X(), y = Y(), n = r(20) ? 1 << r(4) : 0;
  solid(M, 0x6000, x, y, 0); plane(M, 0x6000, x, y, r(50));
  for (const a of [0xADE8, 0xADEC, 0xADEE, 0xADF0, 0xADF2, 0xADF4, 0xADF6]) { M[a] = x; M[a + 1] = y; }
  for (let a = 0xADFC; a <= 0xAE02; a++) M[a] = n;
  return { x, y, a: n };
};
const qix = M => {
  for (const a of [0x0287, 0x0288, 0x028B, 0x028C]) M[a] = 4 + r(140); for (const a of [0x0289, 0x028A, 0x028D, 0x028E]) M[a] = 10 + r(180);
  for (let a = 0x027B; a <= 0x0282; a++) M[a] = r(9) - 4; for (const a of [0x0271, 0x0272]) M[a] = r(3); M[0xB7] = 1 + r(14); M[0x6F] = some([3, 7, 0x1F, 0x2F]); M[0xBB] = r(2) * 0x80; M[0x027A] = r(2) * 0x80; M[0x9C58] = r(2) * 0x80;
  M[0xB5] = r(8); M[0xB6] = r(8);
  for (let i = r(6); i; i--) { const x = X(), y = Y(); solid(M, 0xE000, x, y, some([1, 3, 3])); }
  return {};
};
const scores = M => { for (const a of [0x1560, 0x1563, 0x1F90, 0x1F93, 0x5DF0]) { M[a] = r(256); M[a + 1] = r(256); M[a + 2] = r(3); } M[0x026E] = r(4); M[0x1566] = 3 + r(2); M[0x1552] = 0x31 + r(2); M[0x1553] = some([0, 0, 0x40, 0x80]); M[0x159A] = r(2) * 0x80; M[0x020A] = r(100); M[0xB8] = r(100); M[0xB7] = 1 + r(120); M[0x8813] = r(2); return {}; };
const area = M => { scores(M); for (const a of [0x70, 0x71, 0x8EB7, 0x8EB8, 0x155C, 0x155D, 0x155E, 0x155F]) M[a] = r(256); M[0x71] &= 0x7F; M[0x0291] = r(5); M[0x23] = r(2) * 0x80; M[0x154D] = r(3) ? 0 : 0x80; return {}; };
const barT = M => { M[0x91D8] = r(5) ? 0 : 0x80; M[0xA4] = some([0, 0, 1]); M[0xA3] = r(2) * 0x80; M[0x6C] = some([0, 0x40, 0x80, 0xC0]); M[0x1553] = some([0, 0x80]); M[0xA1] = r(8); M[0xA2] = r(8); const p = 0x2258 + 0x140 * r(24); M[6] = M[8] = p; M[7] = M[9] = p >> 8; if (r(3) === 0) M.fill(0, p, p + 8); M[0x0A] = r(4); M[0x91D6] = 1 + r(3); M[0x91D9] = 1 + r(4); M[0x159B] = r(2) * 0x80; return {}; };
const abc = () => ({ a: r(256), x: r(3) ? r(256) : 0, y: r(3) ? r(20) : 0 });
const at = M => { M[2] = 8 * r(32); M[3] = 0x20 + r(31); return { a: 0x20 + r(64) }; };
const A1 = q => [q.a], AXY = q => [q.a, q.x, q.y], back = c => c.a;

// name: set changes the memory and gives the registers; args are the port's arguments from them; ret
// what the game hands back and got what the port does
const TESTS = {
  walker_step_ccw: { set: walker, args: A1, ret: back }, walker_step_cw: { set: walker, args: A1, ret: back }, walk_choose: { set: walker, ret: back },
  walk_left: { set: walker }, walk_right: { set: walker }, walk_ahead: { set: walker }, walk_back: { set: M => { walker(M); M[0x8C] = X(); M[0x8D] = Y(); return {}; } },
  reverse_dir: { set: walker, ret: back }, reverse_dir2: { set: () => ({ a: some([0, 1, 2, 4, 8]) }), args: A1, ret: back },
  walker_pair_a: { set: pairs }, walker_pair_b: { set: pairs }, walker_pair_c: { set: pairs },
  spritz_step: { set: roamers }, roam2_step: { set: roamers }, roam_next_dir: { set: roamers, args: A1, ret: back },
  roam_lookup: { set: M => { M[0x9E3E] = r(3) ? M[0x9E20 + r(28)] : some([0xFF, r(256)]); M[0x9E3D] = some([1, 2, 4, 8, 0]); M[0x1E] = 0x80; return {}; }, ret: back },
  line_walk_step: { set: online, args: q => [q.x, q.y, q.a], ret: c => [c.a, c.x, c.y, !!c.c].join(), got: w => [w.a, w.x, w.y, w.end].join() },
  fuse_advance: { set: online, ret: c => !!c.c }, fuse_step: { set: online }, chaser_b1_step: { set: online }, chaser_b2_step: { set: online },
  marker_step: { set: drawing }, draw_step: { set: drawing }, draw_advance: { set: drawing }, draw_check: { set: drawing }, plot_line_pixel: { set: drawing }, marker_check_edge: { set: drawing }, fuse_tick: { set: M => { online(M); drawing(M); return {}; } },
  qix_step: { set: qix }, qix2_step: { set: qix }, qix_midpoint: { set: qix, ret: c => c.x + ',' + c.y, got: m => m.x + ',' + m.y }, qix_reset: { set: qix },
  finish_line: { set: M => { online(M); M[0x0206] = X() | 1; M[0x0207] = Y() & 0xFE; M[0x29] = X(); M[0x2A] = Y(); for (const [x, y] of [[M[0x0206], M[0x0207]], [M[0x29], M[0x2A]]]) if (r(4)) solid(M, 0xE000, x, y, 3); M[0x0203] = r(256); if (r(4) === 0) { M[0x0206] = M[0xADF4]; M[0x0207] = M[0xADF5]; } return {}; } },
  fill_push: { set: M => { M[0x1F] = r(256); if (r(3) === 0) M.fill(5, 0x6000, 0x6100); else for (let i = 0; i < 40; i++) M[0x6000 + (M[0x1F] + i & 255)] = r(2); return {}; } },
  score_fill: { set: area, ret: back }, add_bonus: { set: area, args: q => [q.a, q.x], regs: abc }, high_score: { at: 0x1BA2, end: 0x1BFA, set: scores },
  extra_life_p1: { set: scores }, extra_life_p2: { set: scores }, draw_status: { set: scores }, draw_lives: { set: scores }, draw_score_line: { set: scores },
  score_to_digits: { set: abc, args: AXY }, print_number: { set: M => { at(M); return abc(); }, args: AXY },
  draw_glyph: { set: at, args: A1 }, font_char: { set: at, args: A1 }, xor_glyph: { set: at, args: A1 }, print_char: { set: at, args: A1 },
  timer_bar_tick: { set: barT }, timer_bar_empty: { set: barT }, timer_bar_init: { set: barT },
  level_params: { set: M => { M[0xB7] = r(40); M[0x1553] = some([0, 0x80]); M[0x0205] = r(256); return {}; } },
  play_sfx: { set: M => { M[0x8813] = r(2); M[0xB895] = some([0xFF, 3]); return { a: r(12) }; }, args: A1 },
  random_range: { set: M => { for (let a = 0x1571; a < 0x1574; a++) M[a] = r(256); return { a: 1 + r(255) }; }, args: A1, ret: back },
  shuffle_tunes: { set: () => ({}) }, next_tune: { set: M => { M[0x16C7] = r(10); return {}; }, ret: back }, fill_pattern_pick: { set: M => { M[0x16C7] = r(10); M[0x16BD + M[0x16C7]] = r(11); return {}; } },
  sprite_anim: { set: M => { M[0x5D] = r(4) ? 0xFF : 1; M[0xBE] = r(4) << 6; M[0x159E] = r(4); M[0x15BD] = r(3); return {}; } },
  read_stick: { set: M => { M[0x840C] = r(16); return {}; } },
  swap_player_state: { at: 0x8FD5, end: 0x8FF4, set: () => ({ y: 2 }) }, msg_drive_error: { set: () => ({}), joy: 0x0F }, level_messages: { set: M => { M[0xB7] = r(12); M[0x1785] = r(3); return {}; } },
  level_summary: { set: M => { area(M); M[0xAB] = r(2) * 0x80; M[0x028F] = r(3) ? r(256) : 0; M[0x0290] = r(3) ? r(40) : 0; return {}; } },
};

const hex = v => '$' + v.toString(16).toUpperCase();
let fails = 0, done = 0;
const compare = (A, B, ca, cb, diffs) => {
  for (let a = 2; a < 65536 && diffs.length < 8; a++) if ((a < 0x100 || a > 0x1FF) && A[a] !== B[a] && a !== 0xA5EF && a !== 0xA5F1) diffs.push(hex(a) + ' game ' + hex(A[a]) + ' port ' + hex(B[a]));
  for (const k of ['colour', 'vic', 'sidw']) for (let i = 0; i < ca[k].length; i++) if (ca[k][i] !== cb[k][i]) { diffs.push(k + ' ' + hex(i) + ' game ' + ca[k][i] + ' port ' + cb[k][i]); break; }
};
for (const [name, t] of Object.entries(TESTS)) {
  let bad = 0;
  const label = t.at || LABEL.get(name);
  if (label === undefined) { console.log('no label ' + name); fails++; continue; }
  for (let n = 0; n < CASES && bad < 3; n++) {
    const s = some(moments), A = s.ram.slice(), input = { keys: new Set(), joy: t.joy || r(32), joy1: t.joy || r(3) ? 31 : r(32) }, noise = Array.from({ length: 1024 }, () => r(256));
    let regs = t.set(A);
    if (t.regs) regs = t.regs();
    A[0] = 0x2F; A[1] = 0x35;
    const B = A.slice(), ca = chips(s, input, noise), cb = chips(s, input, noise), cpu = cpuOn(A, ca), P = F.makePort(B, portIo(cb), lib.FILE), diffs = [];
    let went = '', left = '';
    const hooks = {};
    for (const a in OUT) hooks[a] = c => { went = OUT[a]; if (went === 'fatal_error') went += ' ' + c.a + ' ' + (A[0x100 + (c.sp + 1 & 255)] | A[0x100 + (c.sp + 2 & 255)] << 8); return true; };
    if (t.end) hooks[t.end] = c => { c.pc = 0xFFFF; };   // a piece of a routine, ended there
    try { cpu.sp = 0xF0; cpu.call(label, regs, { maxSteps: 3e6, hooks, executed }); } catch (e) { if (!went) diffs.push('game: ' + e.message); }
    try {
      let out = P[name](...(t.args ? t.args(regs) : []));
      if (F.GEN.has(name)) { let x; while (!(x = out.next()).done); out = x.value; }
      if (t.ret && !went) { const want = String(t.ret(cpu)), got = String(t.got ? t.got(out) : out); if (want !== got) diffs.push('returns ' + want + ', port ' + got); }
    } catch (e) { if (!P.isJump(e)) diffs.push(e.stack.split('\n').slice(0, 3).join(' ')); else left = e.go + (e.arg ? ' ' + e.arg.code + ' ' + e.arg.at : ''); }
    if (went !== left) diffs.push('game goes to ' + (went || 'its caller') + ', port to ' + (left || 'its caller'));
    compare(A, B, ca, cb, diffs);
    if (diffs.length) { bad++; console.log('FAIL ' + name + ' case ' + n + ': ' + diffs.join(', ')); }
  }
  done++;
  if (bad) fails++;
}

// ---- the sound: every tune and effect from its start
const sound = (what, start, frame, frames, prepare) => {
  const s = moments[0], A = lib.memory(), noise = [0], ca = chips(s, { keys: new Set(), joy: 31, joy1: 31 }, noise), cb = chips(s, { keys: new Set(), joy: 31, joy1: 31 }, noise);
  A.copyWithin(0xE000, 0x4000, 0x5F40); A[0] = 0x2F; A[1] = 0x35; prepare(A);
  const B = A.slice(), cpu = cpuOn(A, ca), P = F.makePort(B, portIo(cb), lib.FILE);
  cpu.sp = 0xF0;
  const both = (label, regs, f) => { cpu.call(label, regs, { maxSteps: 1e6, executed }); f(P); };
  start(both);
  let n = 0;
  for (; n < frames; n++) {
    frame(both);
    const diffs = [];
    for (const [a, b] of [[2, 0x100], [0x8800, 0x8840], [0xB800, 0xBD00], [0xE000, 0x10000]]) for (let i = a; i < b; i++) if (A[i] !== B[i]) diffs.push(hex(i) + ' game ' + A[i] + ' port ' + B[i]);
    for (let i = 0; i < 25; i++) if (ca.sidw[i] !== cb.sidw[i]) diffs.push('sid ' + i);
    if (diffs.length) { fails++; console.log('FAIL ' + what + ', frame ' + n + ': ' + diffs.slice(0, 6).join(', ')); return; }
  }
};
for (const pal of [true, false]) for (let tune = 0; tune < 11; tune++) {
  sound('tune ' + tune + (pal ? ', PAL' : ', NTSC'), both => both(0xE000, { x: tune }, P => P.music_start(tune)), both => both(0xE006, {}, P => P.music_frame()), pal ? 9000 : 1200,
    M => { M[0xE10D] = pal ? 0xF0 : 0xA9; M[0xE10E] = pal ? 5 : 6; });
}
for (let n = 0; n < 12; n++) sound('effect ' + n, both => { both(LABEL.get('sfx_reset'), {}, P => P.sfx_reset()); both(LABEL.get('sfx_request'), { a: n }, P => P.sfx_request(n)); }, both => both(LABEL.get('sfx_update'), {}, P => P.sfx_update()), 900, () => {});
// the player's commands made up at random, for the ones no tune of the game has
for (let k = 0; k < 300; k++) {
  const streams = [0, 1, 2].map(() => {
    const out = [];
    for (let i = 0; i < 60; i++) {
      const c = r(3) ? r(0x5A) : some([0x80, 0x83, 0x84, 0x85, 0x88, 0x89, 0x8C, 0x8D, 0x8E, 0x8F, 0x90, 0x91, 0x92, 0x93, 0x94]), b = () => r(256);
      out.push(c);
      if (c < 0x80) { out.push(1 + r(12)); continue; }
      const args = { 0x80: [r(60), r(3) ? b() : 0, r(2) ? r(16) : 0], 0x83: [1 + r(9)], 0x84: [0], 0x85: [r(25), b(), 0xFF], 0x88: [1 + r(20), r(2) * 255, b(), r(8), b(), 0, b(), 4 + r(3)], 0x89: [], 0x8C: [r(8)], 0x8D: [b()], 0x8E: [r(4), 1 + r(20), r(5), r(2) * 255], 0x8F: [r(4), b() & 0xFE, b(), b()], 0x90: [r(6)], 0x91: [r(5), r(4), 1 + r(4)], 0x92: [r(5)], 0x93: [], 0x94: [b(), r(16)] }[c];
      out.push(...args);
    }
    return out.concat(0x86);
  });
  sound('commands ' + k, both => both(0xE000, { x: 0 }, P => P.music_start(0)), both => both(0xE006, {}, P => P.music_frame()), 300, M => {
    M[0xE10D] = 0xF0; M[0xE10E] = 5;
    streams.forEach((q, v) => { const p = 0x6000 + 0x400 * v, [lo, hi] = [[0xEE6B, 0xEE76], [0xEE81, 0xEE8C], [0xEE97, 0xEEA2]][v]; M.set(q, p); M[lo] = p; M[hi] = p >> 8; });
  });
}
if (seen) require('fs').writeFileSync(process.env.SEEN, seen);
console.log(fails ? 'FAIL: ' + fails : 'ok: ' + done + ' routines on ' + CASES + ' cases each from ' + moments.length + ' moments, 11 tunes and 12 effects');
process.exitCode = fails ? 1 : 0;
