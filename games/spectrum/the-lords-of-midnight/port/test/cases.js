'use strict';
// The registers and memory each routine is tried with by check.js: made at random as the game's
// callers make them, on a moment of play. args(rnd, M) returns the registers (and may set memory,
// which both sides then start from); address is the game's routine.
const fs = require('fs'), path = require('path');
const lib = require('./lib.js');

// the messages the game prints, by their labels: each a run of tokens ending in $FF
const RECS = JSON.parse(fs.readFileSync(path.join(lib.GAME, 'listing.json'), 'utf8')).records;
const LABEL = new Map(RECS.filter(r => r.l).map(r => [r.l, r.a]));
const MESSAGES = RECS.filter(r => r.l && /^(msg_|name_)/.test(r.l)).map(r => r.a);
const at = name => { if (!LABEL.has(name)) throw new Error('no label ' + name); return LABEL.get(name); };

// a text window somewhere on the screen, as set_window leaves it
function window(rnd, M) {
  const left = rnd(8), right = 20 + rnd(12);
  M[0xFF3A] = left; M[0xFF3B] = rnd(18); M[0xFF3C] = left; M[0xFF3D] = right;
  M[0xFF2D] = rnd(256); M[0xFF2F] = rnd(2) ? 0 : 0xFF; M[0xFF42] = rnd(4) ? 0 : 1;
  M[0x5C36] = 0x1B; M[0x5C37] = 0xD9;
}
// a message in the text buffer, as the game's appends leave it
function buffer(rnd, M) {
  let k = 0x5B20;
  const n = 1 + rnd(3);
  for (let i = 0; i < n; i++) {
    let a = MESSAGES[rnd(MESSAGES.length)];
    while (M[a] !== 0xFF && k < 0x5BF0) M[k++] = M[a++];
    // a message that ends in $FD is followed by the word its caller joins on
    if (M[k - 1] === 0xFD) M[k++] = rnd(160);
    if (rnd(3) === 0) M[k++] = 0xFB;
  }
  M[k] = 0xFF;
  M[0xFF43] = k & 255; M[0xFF44] = k >> 8;
}

const CASES = {
  read_code: { address: at('read_code'), args: (rnd, M) => { M[0xFF50] = 0xB0; M[0xFF51] = 0x5C; return { hl: rnd(1700) }; } },
  find_word: { address: at('find_word'), args: (rnd, M) => {
    M[0xFF50] = 0xB0; M[0xFF51] = 0x5C; M[0xFF36] = rnd(251); M[0xFF38] = 0; M[0xFF39] = 0x5B; M[0xFF40] = rnd(3); return {};
  }, regs: false },
  capitalise: { address: at('capitalise'), args: (rnd, M) => { M[0xFF41] = rnd(2) ? 0 : 0xFC; M[0xFF42] = rnd(3) ? 0 : 1; return { a: rnd(256) }; } },
  append_tokens: { address: at('append_tokens'), args: (rnd, M) => { M[0xFF43] = 0x20 + rnd(64); M[0xFF44] = 0x5B; return { hl: MESSAGES[rnd(MESSAGES.length)] }; } },
  terrain_plural: { address: at('terrain_plural'), args: (rnd, M) => { M[0xFF15] = rnd(16); return {}; } },
  print_buffer: { address: at('print_buffer'), args: (rnd, M) => { window(rnd, M); buffer(rnd, M); return {}; }, regs: false },
  plot: { address: at('plot'), args: (rnd, M) => { const v = 0x40 + rnd(400); M[0xFF00] = v & 255; M[0xFF01] = v >> 8; return { a: rnd(128), de: 0x4000 + rnd(0x1800) }; }, regs: false },
  plot_pen: { address: at('plot_pen'), args: (rnd, M) => { const v = 0x40 + rnd(400); M[0xFF00] = v & 255; M[0xFF01] = v >> 8; M[0xFF09] = rnd(2) ? 0 : 0xFF; return { a: rnd(128), de: 0x4000 + rnd(0x1800) }; }, regs: false },
  span: { address: at('span'), args: (rnd, M) => {
    const v = (0x40 + rnd(500)) & 0xFFFF; M[0xFF00] = v & 255; M[0xFF01] = v >> 8; M[0xFF09] = rnd(2) ? 0 : 0xFF;
    const b = rnd(128), c = b + rnd(128 - b); return { b, c, de: 0x4000 + 32 * rnd(192) };
  }, regs: false },
  draw_image: { address: at('draw_image'), args: (rnd, M) => {
    const v = (0x40 + rnd(500)) & 0xFFFF; M[0xFF00] = v & 255; M[0xFF01] = v >> 8;
    M[0xFF10] = rnd(16); M[0xFF11] = rnd(8); M[0xFF02] = 32 + rnd(33); return {};
  }, regs: false },
  read_map: { address: at('read_map'), args: (rnd, M) => { M[0xFF13] = rnd(70); M[0xFF14] = rnd(66); return {}; }, regs: false },
  draw_landscape: { address: at('draw_landscape'), per: 3, args: (rnd, M) => { M[0xFF27] = rnd(64); M[0xFF28] = 1 + rnd(61); M[0xFF29] = rnd(8); return {}; }, regs: false },
  print_char: { address: at('print_char'), args: (rnd, M) => {
    M[0xFF2B] = rnd(32); M[0xFF2C] = rnd(24); M[0xFF2E] = 0x20 + rnd(96); M[0xFF2D] = rnd(256); M[0xFF2F] = rnd(2) ? 0 : 0xFF;
    M[0x5C36] = 0x1B; M[0x5C37] = 0xD9; return {};
  }, regs: false },
  draw_shape: { address: at('draw_shape'), args: (rnd, M) => {
    M[0xFF30] = rnd(17); M[0xFF34] = rnd(24); M[0xFF35] = 12 + rnd(12); M[0xFF31] = rnd(2) ? 0x7F : 0x40; M[0xFF12] = rnd(2); return {};
  }, regs: false },
};


// a lord's record in the working copy, as load_lord leaves it, and the text buffer empty
function lord(rnd, M, n) {
  n = n === undefined ? rnd(32) : n;
  M[0xFF57] = n;
  for (let k = 0; k < 32; k++) M[0xFF60 + k] = M[0x6C00 + 32 * n + k];
  M[0xFF43] = 0x20; M[0xFF44] = 0x5B; M[0xFF50] = 0xB0; M[0xFF51] = 0x5C;
  M[0xFF27] = M[0xFF60]; M[0xFF28] = M[0xFF61]; M[0xFF29] = M[0xFF62];
}
function square(rnd, M) { M[0xFF13] = rnd(66); M[0xFF14] = rnd(64); }
Object.assign(CASES, {
  say_place: { address: at('say_place'), args: (rnd, M) => {
    lord(rnd, M); square(rnd, M);
    // read_map's results, as the game reads them before say_place
    const x = M[0xFF13], y = M[0xFF14];
    if (y === 0 || y > 61 || x > 63) { M[0xFF15] = 10; M[0xFF16] = 0; M[0xFF17] = 0; M[0xFF18] = 0; }
    else { const t = M[0x6FC0 + 64 * y + x], d = M[0x7F00 + 64 * y + x]; M[0xFF15] = t & 15; M[0xFF16] = t >> 4; M[0xFF17] = d & 63; M[0xFF18] = d & 64; }
    return {};
  }, regs: false },
  say_time: { address: at('say_time'), args: (rnd, M) => { lord(rnd, M); M[0xFF46] = rnd(18); return {}; }, regs: false },
  find_ahead: { address: at('find_ahead'), args: (rnd, M) => { lord(rnd, M); M[0xFF29] = rnd(8); return {}; }, regs: false },
  say_stands: { address: at('say_stands'), args: (rnd, M) => { lord(rnd, M); M[0xFF4A] = (M[0xFF27] + rnd(5) - 2) & 255; M[0xFF4B] = (M[0xFF28] + rnd(5) - 2) & 255; return {}; }, regs: false },
  say_name_title: { address: at('say_name_title'), args: (rnd, M) => { lord(rnd, M); return {}; }, regs: false },
  load_lord: { address: at('load_lord'), args: (rnd, M) => { M[0xFF57] = rnd(32); return {}; }, regs: false },
  store_lord: { address: at('store_lord'), args: (rnd, M) => { M[0xFF57] = rnd(40); for (let k = 0; k < 32; k++) M[0xFF60 + k] = rnd(256); return {}; }, regs: false },
  draw_shield: { address: at('draw_shield'), args: (rnd, M) => { M[0xFF55] = rnd(32); return {}; }, regs: false },
  clear_screen: { address: at('clear_screen'), per: 2, args: () => ({}), regs: false },
  draw_view: { address: at('draw_view'), per: 3, args: (rnd, M) => {
    lord(rnd, M); M[0xFF63] = rnd(3) ? M[0xFF63] : 0; M[0xFF4A] = (M[0xFF27] + rnd(5) - 2) & 255; M[0xFF4B] = (M[0xFF28] + rnd(5) - 2) & 255; return {};
  }, regs: false },
  think_header: { address: at('think_header'), per: 3, args: (rnd, M) => { lord(rnd, M); M[0xFF15] = rnd(16); return {}; }, regs: false },
  copy_screen: { address: at('copy_screen'), per: 2, args: () => ({}), regs: false },
});

const buf0 = M => { M[0xFF43] = 0x20; M[0xFF44] = 0x5B; };
Object.assign(CASES, {
  divide: { address: at('divide'), args: rnd => ({ hl: rnd(65536), a: 1 + rnd(rnd(2) ? 255 : 20) }) },
  split_digits: { address: at('split_digits'), args: rnd => ({ hl: rnd(65536) }), regs: false },
  say_number: { address: at('say_number'), args: (rnd, M) => { buf0(M); const k = rnd(4); return { hl: k === 0 ? rnd(30) : k === 1 ? rnd(1200) : rnd(65536) }; }, regs: false },
  say_level: { address: at('say_level'), args: (rnd, M) => { buf0(M); return { a: rnd(16), b: 0xC0 + rnd(30), c: 0xC0 + rnd(30) }; }, regs: false },
  say_energy: { address: at('say_energy'), args: (rnd, M) => { buf0(M); return { a: rnd(3) ? rnd(256) : 0 }; }, regs: false },
  say_count: { address: at('say_count'), args: (rnd, M) => { buf0(M); return { a: rnd(3) ? rnd(256) : 0 }; }, regs: false },
  say_army: { address: at('say_army'), args: (rnd, M) => {
    lord(rnd, M); for (const a of [0xFF68, 0xFF6A]) M[a] = rnd(3) ? rnd(256) : 0; M[0xFF69] = rnd(256); M[0xFF6B] = rnd(256); return {};
  }, regs: false },
  battle_report: { address: at('battle_report'), args: (rnd, M) => {
    lord(rnd, M); for (const a of [0xFF68, 0xFF6A, 0xFF6D, 0xFF6E, 0xFF6F, 0xFF70, 0xFF71]) M[a] = rnd(3) ? rnd(256) : 0;
    M[0xFF6C] = rnd(64); M[0xFF72] = rnd(2) ? 0 : 0x50 + rnd(60); return {};
  }, regs: false },
});

// The game's own routine run on M before a case, to set up what its caller leaves (a gathering)
const { CPU } = require(path.join(lib.ROOT, 'kit/spectrum/z80.js'));
function run(M, address, regs = {}) {
  const cpu = new CPU(M, { io: { in: () => 0xFF, out: () => {} } });
  cpu.setRegs(Object.assign({ sp: 0x5C35, iy: 0x5C3A, ix: 0xFFFF, i: 0x3F, im: 1 }, regs));
  cpu.push(0);
  cpu.pc = address;
  for (let n = 0; !(cpu.pc === 0 && cpu.sp === 0x5C35); n++) { cpu.step(); if (n > 5e7) throw new Error('setup ran away'); }
}
// a place where something is: a lord's, an army's or a stronghold's, or anywhere
function somewhere(rnd, M) {
  const k = rnd(4);
  if (k === 0) { const n = rnd(32); return [M[0x6C00 + 32 * n], M[0x6C01 + 32 * n]]; }
  if (k === 1) { const n = rnd(128); return [M[0x6A00 + 4 * n] & 0x3F, M[0x6A01 + 4 * n] & 0x3F]; }
  if (k === 2) { const n = rnd(102); return [M[0x6840 + 4 * n], M[0x6841 + 4 * n]]; }
  return [rnd(64), 1 + rnd(61)];
}
// a battle about to be fought: a living lord or two moved onto an army's square, all gathered
function battleAt(rnd, M) {
  let n;
  do n = rnd(128); while (M[0x6A02 + 4 * n] === 0);
  const x = M[0x6A00 + 4 * n] & 0x3F, y = M[0x6A01 + 4 * n] & 0x3F;
  for (let k = 1 + rnd(3); k > 0; k--) {
    const l = rnd(32), r = 0x6C00 + 32 * l;
    M[r] = x; M[r + 1] = y; M[r + 0x13] = 1 + rnd(255); M[r + 0x1B] = 0;
  }
  M[0xFF27] = x; M[0xFF28] = y;
  run(M, at('gather'));
}
Object.assign(CASES, {
  random: { address: at('random'), args: (rnd, M) => { M[0xFF5D] = rnd(256); M[0xFF5E] = rnd(256); return {}; } },
  ice_fear: { address: at('ice_fear'), args: (rnd, M) => { const [x, y] = somewhere(rnd, M); M[0xFF13] = x; M[0xFF14] = y; return {}; }, regs: false },
  gather: { address: at('gather'), args: (rnd, M) => { const [x, y] = somewhere(rnd, M); M[0xFF27] = x; M[0xFF28] = y; return {}; }, regs: false },
  strike: { address: at('strike'), args: (rnd, M) => { battleAt(rnd, M); return {}; }, regs: false },
  lords_strike: { address: at('lords_strike'), args: (rnd, M) => { battleAt(rnd, M); return {}; }, regs: false },
  battle: { address: at('battle'), args: (rnd, M) => { battleAt(rnd, M); M[0xDD09] = rnd(3); M[0xFF43] = 0x20; M[0xFF44] = 0x5B; return {}; }, regs: false },
  fight_alone: { address: at('fight_alone'), args: (rnd, M) => { lord(rnd, M); M[0xFF7D] = rnd(2); M[0xFF73] = rnd(4) ? rnd(256) : 0; M[0xFF74] = rnd(128); return {}; }, regs: false },
  step_towards: { address: at('step_towards'), args: (rnd, M) => {
    const [x, y] = somewhere(rnd, M); M[0xFF27] = x; M[0xFF28] = y; const [u, v] = somewhere(rnd, M); M[0xDBF5] = u; M[0xDBF6] = v; return {};
  }, regs: false },
  army_step: { address: at('army_step'), args: (rnd, M) => {
    const n = rnd(128); M[0xDCFD] = n; M[0xDC1A] = n;
    M[0xFF27] = M[0x6A00 + 4 * n] & 0x3F; M[0xFF28] = M[0x6A01 + 4 * n] & 0x3F;
    run(M, at('gather')); M[0xDD01] = M[0xDCFF]; M[0xDD00] = rnd(6); return {};
  }, regs: false },
  move_armies: { address: at('move_armies'), per: 1, steps: 2e8, args: () => ({}), regs: false },
});

module.exports = { CASES, MESSAGES, LABEL, at, window, buffer };
