'use strict';
// The figures' routines (src/g-figures.js), each alone against the game's own. The commands are
// entered as figure_step enters them, X the figure ($43) and Y = 0, with the script at the bytes
// after a real record of that command (scripts-figures.js walks them); figure_step from a random
// record of a figure's script, often with an event or a watch waiting, so that every command runs.
// A turn (cmd_face) waits for raster line $B3: the raster stands at $B3 or later in these tests, so
// the wait ends at once on both sides (the lockstep tests the wait itself). The commands each case
// of figure_step and command_call reached are counted and printed at the end.
const { walk } = require('./scripts-figures.js');
const SCRIPTS = new Map();
const scripts = M => {
  const k = M[0x6A67] | M[0x5563] << 8;
  if (!SCRIPTS.has(k)) SCRIPTS.set(k, walk(M));
  return SCRIPTS.get(k);
};
const pick = (rnd, list) => list[rnd(list.length)];
const w = (M, a) => M[a] | M[a + 1] << 8;
const TESTS = [0x51F1, 0x51FC, 0x53B1, 0x5414, 0x535F, 0x5376, 0x5387, 0x539F, 0x53D9, 0x5422, 0x542A, 0x53D0];
// a figure as fig_spawn starts one of type t, so that its tables are its type's
function asType(M, x, t) {
  M[0x62 + x] = 0x40 | (x === 0 ? 0x80 : 0);
  M[0x6E + x] = M[0x5537 + t];
  M[0x26CC + x] = M[0x5563 + t]; M[0x26D0 + x] = M[0x558F + t];
  M[0x26D4 + x] = M[0x55BB + t]; M[0x26D8 + x] = M[0x55E7 + t];
  M[0x2724 + x] = M[0x5613 + t]; M[0x2728 + x] = M[0x563F + t];
  M[0x272C + x] = M[0x566B + t]; M[0x2714 + x] = M[0x5697 + t]; M[0x271C + x] = M[0x56C3 + t];
  M[0x2720 + x] = (0x28 - M[0x271C + x]) & 255; M[0x2738 + x] = M[0x56EF + t];
  M[0x5E + x] = M[0x550B + t];
}
// the figures put about Usagi and the camera, as play has them, with random facing and heights
function shake(M, rnd) {
  const W = scripts(M);
  const cam = w(M, 0xA4);
  for (let f = 0; f < 4; f++) {
    if (rnd(3)) {
      const v = (cam + rnd(400) - 60) & 0xFFFF;
      M[0x56 + f] = v & 255; M[0x5A + f] = v >> 8;
    }
    if (rnd(2)) M[0x62 + f] ^= 1;
    if (!rnd(3)) M[0x62 + f] ^= 0x40;
    if (!rnd(3) && W.tables.has(w(M, 0x26D4 + f))) M[0x6E + f] = rnd(16) & 0x0C;
    if (!rnd(3)) M[0x5E + f] = rnd(4) ? rnd(0x30) : rnd(256);
    if (!rnd(4)) M[0x26C4 + f] = rnd(2) ? rnd(256) : (rnd(9) - 4) & 255;
  }
}
// a valid action for figure x: one whose entry in its table is none or a script
function action(M, rnd, x, W) {
  const tbl = w(M, 0x26D4 + x), max = M[0x62 + x] & 0x80 ? 18 : 8;
  const ok = [];
  if (!W.tables.has(tbl)) return -1;
  for (let e = 0; e < max; e++) { const v = w(M, (tbl + 2 * e) & 0xFFFF); if (!v || W.records.has(v)) ok.push(e); }
  return ok.length ? pick(rnd, ok) : -1;
}
// the script pointer at the bytes after a record of command op
function atCommand(M, rnd, W, op) {
  const a = pick(rnd, W.byOp.get(op)), r = W.records.get(a);
  M[0x3F] = r.args & 255; M[0x40] = r.args >> 8;
  return r;
}
// a figure's other pointers made valid: its gosub return, what an event saved, its watch, Usagi's
// control table
function pointers(M, rnd, W, x) {
  const rets = [...W.returns], recs = [...W.records.keys()];
  let v = pick(rnd, rets); M[0x26F4 + x] = v & 255; M[0x26F8 + x] = v >> 8;
  v = pick(rnd, recs); M[0x26FC + x] = v & 255; M[0x2700 + x] = v >> 8;
  v = pick(rnd, rets); M[0x2708 + x] = v & 255; M[0x270C + x] = v >> 8;
  v = pick(rnd, TESTS); M[0x26E4 + x] = v & 255; M[0x26E8 + x] = v >> 8;
  v = pick(rnd, recs); M[0x26EC + x] = v & 255; M[0x26F0 + x] = v >> 8;
  v = pick(rnd, W.controls); M[0x4D] = v & 255; M[0x4E] = v >> 8;
}
const REACHED = new Map();
let counting = false;
const counted = P => {
  for (const k of Object.keys(P)) {
    if (!/^cmd_/.test(k) || typeof P[k] !== 'function') continue;
    const f = P[k];
    P[k] = f.constructor.name === 'GeneratorFunction'
      ? function* (...a) { if (counting) REACHED.set(k, (REACHED.get(k) || 0) + 1); return yield* f.apply(this, a); }
      : function (...a) { if (counting) REACHED.set(k, (REACHED.get(k) || 0) + 1); return f.apply(this, a); };
  }
  counting = true;
};
process.on('exit', () => {
  if (!REACHED.size) return;
  const names = [...REACHED.keys()].sort();
  console.log('     commands the cases of figure_step and command_call reached (' + names.length + '): ' + names.map(n => n + ' ' + REACHED.get(n)).join(', '));
});

module.exports = add => {
  const X = rnd => rnd(4);
  // the figure the command runs for, $43, X and the raster past $B3
  const fig = (M, c, rnd) => { const x = X(rnd); M[0x43] = x; c.raster = 0xB3 + rnd(0x4D); return x; };
  // a command at one of its records, with the state shaken and any extra setting
  const command = (name, op, more, o = {}) => add(name, Object.assign({ outs: ['x'], setup: (M, c, rnd) => {
    const W = scripts(M);
    if (rnd(2)) shake(M, rnd);
    const x = fig(M, c, rnd);
    if (rnd(4)) pointers(M, rnd, W, x);
    const r = atCommand(M, rnd, W, op);
    if (more) more(M, rnd, x, r, W);
    return { a: 0, x, y: 0 };
  } }, o));
  command('cmd_goto', 0x50);
  command('cmd_branch', 0x51, null, { entry: 0x4CD4 });
  command('cmd_call_table', 0x52);
  command('cmd_call_test', 0x53);
  command('cmd_gosub', 0x54);
  command('cmd_return', 0x55);
  command('cmd_event_done', 0x56);
  command('cmd_watch', 0x57);
  command('cmd_repeat', 0x58, (M, rnd, x) => { M[0x26E0 + x] = rnd(2) ? 0 : rnd(4); });
  command('cmd_controls_jump', 0x59, M => { M[0x44] = M[0x44] & 0x1F; });
  command('cmd_face', 0x5A, (M, rnd, x, r) => { if (!rnd(3)) M[r.args] = pick(rnd, [0, 1, 0xFC, 0xFD, 0xFE, 0xFF, 0x80 + rnd(0x7C)]); });
  command('cmd_reach', 0x5B);
  command('cmd_strike', 0x5C, (M, rnd, x) => {
    // targets within reach now and then: active, open to strokes, at the striker's height
    for (let f = 0; f < 4; f++) {
      if (f === x || rnd(2)) continue;
      M[0x62 + f] |= 0x40; M[0x6E + f] |= 8; M[0x5E + f] = M[0x5E + x];
      const v = ((M[0x56 + x] | M[0x5A + x] << 8) + rnd(120) - 60) & 0xFFFF;
      M[0x56 + f] = v & 255; M[0x5A + f] = v >> 8;
      M[0x2714 + f] = rnd(12);
    }
  });
  command('cmd_listen', 0x5D);
  command('cmd_say', 0x5E);
  command('cmd_portrait', 0x5F, (M, rnd) => { if (rnd(2)) M[0x4ECA] = rnd(0x40); });
  command('cmd_priority', 0x60);
  command('cmd_nothing', 0x61);
  command('cmd_if_distance', 0x62, (M, rnd, x) => {
    const v = ((M[0x56] | M[0x5A] << 8) + rnd(160) - 80) & 0xFFFF;
    M[0x56 + x] = v & 255; M[0x5A + x] = v >> 8;
  });
  command('cmd_call_near', 0x63);
  command('cmd_call_close', 0x64, M => { for (let f = 0; f < 4; f++) M[0x6E + f] |= 4; });
  command('cmd_if_random', 0x65);
  command('cmd_frames', 0x67);
  command('cmd_controls_table', 0x68);
  command('cmd_hurt', 0x69, (M, rnd, x) => { M[0x2714 + x] = rnd(12); M[0x26DC + x] = rnd(12); });
  command('cmd_call', 0x6A);
  command('cmd_height_21', 0x6B);
  command('cmd_karma_up', 0x6C);
  command('cmd_karma_down', 0x6D, (M, rnd) => { if (rnd(2)) { M[0xC9] = rnd(3) ? rnd(10) : 0x99; M[0xCA] = 0; M[0xCB] = 0; } });
  command('cmd_flags_set', 0x6E);
  command('cmd_state_set', 0x6F);
  command('cmd_if_state', 0x70, (M, rnd, x) => { M[0x66 + x] = rnd(256); });
  command('cmd_state_clear', 0x71);
  command('cmd_spawn', 0x72, (M, rnd) => { for (let f = 0; f < 4; f++) if (rnd(2)) M[0x62 + f] |= 0x40; });
  command('cmd_scroll_hold', 0x73);
  command('cmd_if_stage', 0x74, M => { M[0x55] &= 3; });
  command('cmd_other_exit', 0x75);
  command('cmd_take_path', 0x76);
  command('cmd_colour', 0x77);
  command('cmd_usagi_event', 0x78);
  command('cmd_pay', 0x79, (M, rnd) => { M[0xF2] = rnd(2); M[0xF1] = rnd(12); });
  command('cmd_bars', 0x7A);
  command('cmd_if_controls', 0x7B, (M, rnd) => { M[0x44] = rnd(32); });
  command('cmd_ryo_up', 0x7C);
  command('cmd_sound', 0x7D);

  // the step itself, from a random record of a figure's script, an event or a watch waiting now
  // and then
  add('figure_step', { cases: 3000, outs: [], onPort: counted, setup: (M, c, rnd) => {
    const W = scripts(M);
    if (rnd(2)) shake(M, rnd);
    const x = fig(M, c, rnd);
    if (!(M[0x62 + x] & 0x40) || !W.tables.has(w(M, 0x26D4 + x)) || !rnd(3)) asType(M, x, x === 0 ? 0 : 1 + rnd(43));
    pointers(M, rnd, W, x);
    M[0x26C8 + x] = rnd(8) ? 1 : rnd(4);
    if (rnd(4)) { const a = pick(rnd, [...W.records.keys()]); M[0x26CC + x] = a & 255; M[0x26D0 + x] = a >> 8; }
    M[0x62 + x] &= ~0x1C;
    if (!rnd(3)) {
      const e = action(M, rnd, x, W);
      if (e >= 0) { M[0x6A + x] = e; M[0x62 + x] |= pick(rnd, [4, 8, 12]); if (rnd(2)) M[0x6E + x] |= 0x0C; }
    }
    if (!rnd(3)) M[0x62 + x] |= 0x10;
    if (rnd(2)) M[0x44] = rnd(32);
    if (!rnd(4)) M[0x26E0 + x] = 0;
    return { x };
  } });
  // a command or a watch's test by its address, as figure_step calls it (the carry is a test's
  // answer; after a command nothing reads it)
  add('command_call', { cases: 400, outs: ['x'], onPort: counted, setup: (M, c, rnd) => {
    const W = scripts(M);
    const x = fig(M, c, rnd);
    pointers(M, rnd, W, x);
    const ops = [...W.byOp.keys()].filter(k => k !== 'pose' && k !== 0x66), op = pick(rnd, ops);
    atCommand(M, rnd, W, op);
    M[0x0F] = M[0x5139 + op - 0x50]; M[0x10] = M[0x5167 + op - 0x50];
    return { a: 0, x };
  } });
  add('command_call', { cases: 300, outs: ['a', 'x', 'c'], setup: (M, c, rnd) => {
    if (rnd(2)) shake(M, rnd);
    const x = fig(M, c, rnd);
    const t = pick(rnd, TESTS); M[0x0F] = t & 255; M[0x10] = t >> 8;
    if (!rnd(3)) { M[0x4D] = 0xA7; M[0x4E] = 0x6A; }
    return { a: M[0x10], x };
  } });

  // placing a figure
  const placed = (M, c, rnd) => {
    if (rnd(2)) shake(M, rnd);
    const x = X(rnd);
    M[0x43] = rnd(5) ? x : X(rnd);
    if (!rnd(3)) M[0x62 + x] ^= 2;
    if (!rnd(3)) M[0x26C4 + x] = rnd(256);
    return x;
  };
  add('fig_place', { outs: ['x'], setup: (M, c, rnd) => {
    const x = placed(M, c, rnd);
    if (!(M[0x62 + x] & 0x40)) asType(M, x, x === 0 ? 0 : 1 + rnd(43));
    M[0x26C0 + x] = rnd(0x50);
    return { x };
  } });
  add('fig_hide', { outs: ['x'], setup: (M, c, rnd) => ({ x: placed(M, c, rnd) }) });
  add('limit_test', { outs: [], setup: (M, c, rnd) => {
    const x = X(rnd);
    if (rnd(2)) { const v = ((M[0x56 + x] | M[0x5A + x] << 8) + rnd(9) - 4) & 0xFFFF; M[0x2730 + x] = v & 255; M[0x2734 + x] = v >> 8; }
    if (rnd(2)) M[0x62 + x] &= ~0x0C;
    return { x };
  } });
  add('screen_column', { outs: ['a', 'x', 'y'], setup: (M, c, rnd) => { shake(M, rnd); return { x: X(rnd) }; } });
  add('figure_move', { outs: ['x', 'y'], setup: (M, c, rnd) => {
    shake(M, rnd);
    const x = X(rnd);
    if (rnd(2)) M[0x62 + x] ^= 0x80;
    return { x, a: rnd(2) ? rnd(256) : (rnd(17) - 8) & 255 };
  } });
  add('wide_test', { outs: ['a', 'x', 'y'], setup: (M, c, rnd) => { for (let f = 0; f < 4; f++) M[0x62 + f] ^= rnd(256) & 0xC2; return { x: X(rnd) }; } });

  // the script's own steps
  const at = op => (M, c, rnd) => { const x = fig(M, c, rnd); atCommand(M, rnd, scripts(M), op); return { x, a: rnd(256) }; };
  add('cmd_branch_y', { outs: ['a', 'x', 'y'], setup: (M, c, rnd) => { const r = at(0x7B)(M, c, rnd); return Object.assign(r, { y: rnd(2) ? 1 : rnd(4) }); } });
  add('script_skip', { outs: ['a', 'x', 'y', 'c'], setup: (M, c, rnd) => { const r = at(0x61)(M, c, rnd); if (!rnd(4)) M[0x3F] = 0xF0 + rnd(16); return Object.assign(r, { a: rnd(8) }); } });
  // the routines the scripts call: a test's carry (command $53), a table's index in A (command $52),
  // and command $6A's, after which only X is read
  for (const [op, outs] of [[0x53, ['a', 'x', 'c']], [0x52, ['a', 'x']], [0x6A, ['x']]]) {
    add('native_call', { outs, setup: (M, c, rnd) => {
      if (rnd(2)) shake(M, rnd);
      const r = at(op)(M, c, rnd);
      return Object.assign(r, { y: 0 });
    } });
  }
  add('table_jump', { outs: ['a', 'x', 'y'], setup: (M, c, rnd) => { const r = at(0x52)(M, c, rnd); return Object.assign(r, { y: 2, a: rnd(4) }); } });
  add('usagi_event', { outs: ['x', 'y'], setup: (M, c, rnd) => ({ a: rnd(0x12) }) });
  add('usagi_input', { outs: ['x'], setup: (M, c, rnd) => {
    M[0xDC] = rnd(2); M[0x62] ^= rnd(2);
    if (rnd(2)) M[0xE0] = rnd(3);
    if (rnd(2)) M[0xE2] = rnd(0x68);
    M[0x43] = X(rnd);
    return {};
  } });

  // the tests the scripts call
  const near = (M, c, rnd) => {
    shake(M, rnd);
    const x = X(rnd);
    M[0x43] = rnd(4) ? x : X(rnd);
    if (rnd(2)) { const v = ((M[0x56] | M[0x5A] << 8) + rnd(200) - 100) & 0xFFFF; M[0x56 + x] = v & 255; M[0x5A + x] = v >> 8; }
    if (!rnd(3)) { M[0x4D] = 0xA7; M[0x4E] = 0x6A; }
    M[0x44] = rnd(32);
    return { x, y: rnd(256) };
  };
  add('controls_changed', { outs: ['a', 'x', 'c'], setup: (M, c, rnd) => { const r = near(M, c, rnd); if (rnd(2)) M[0x2710 + r.x] = M[0x44]; return r; } });
  add('fire_released', { outs: ['a', 'x', 'c'], setup: near });
  add('distance_band', { outs: ['a', 'x', 'y'], setup: near });
  add('figure_gap', { outs: ['a', 'x', 'y'], setup: (M, c, rnd) => {
    const r = near(M, c, rnd);
    r.y = X(rnd);
    if (rnd(2)) { const v = ((M[0x56 + r.x] | M[0x5A + r.x] << 8) + rnd(300) - 150) & 0xFFFF; M[0x56 + r.y] = v & 255; M[0x5A + r.y] = v >> 8; }
    return r;
  } });
  add('strike_test', { outs: ['x', 'y', 'c'], setup: (M, c, rnd) => {
    const r = near(M, c, rnd);
    r.y = X(rnd); r.a = rnd(2) ? 0x2D : rnd(100);
    M[0x50] = rnd(0x40);
    if (rnd(2)) { M[0x62 + r.y] |= 0x40; M[0x6E + r.y] |= 8; M[0x5E + r.y] = M[0x5E + r.x]; }
    if (rnd(2)) { const v = ((M[0x56 + r.x] | M[0x5A + r.x] << 8) + rnd(120) - 60) & 0xFFFF; M[0x56 + r.y] = v & 255; M[0x5A + r.y] = v >> 8; }
    return r;
  } });
  for (const n of ['usagi_threat_test', 'camera_side', 'call_out_of_reach', 'behind_usagi_test', 'sword_reach_test',
    'in_front_test', 'boss_test', 'scroll_moving_test']) add(n, { outs: ['a', 'x', 'c'], setup: near });
  add('stage_get', { outs: ['a', 'x', 'y'], setup: near });
  add('others_gone_test', { outs: ['x', 'y', 'c'], setup: (M, c, rnd) => { const r = near(M, c, rnd); for (let f = 1; f < 4; f++) if (rnd(2)) M[0x62 + f] &= ~0x40; return r; } });
  add('health_regain', { outs: ['x'], setup: near });
  add('fig_settle', { outs: ['x', 'y'], setup: near });
  add('pay_test', { outs: ['a', 'x', 'c'], setup: (M, c, rnd) => { const r = near(M, c, rnd); M[0xF1] = rnd(3) ? rnd(12) : 0; return r; } });
};
