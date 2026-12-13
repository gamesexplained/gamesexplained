'use strict';
// The actors group ($6A82-$7431, port/src/g-actors.js) checked routine by routine against the game's
// own code (check.js): first at the moments the sessions call each routine, then, for the routines
// they reach seldom or never and for the branches they leave out, on real moments changed by a setup
// (the registers, a character's place, the phase, a message's next byte).
//   node t-actors.js              ONLY=name,name for some
const { check, prefetch, entries } = require('./check.js');
const lib = require('./lib.js');
const L = require('./standin.js').labels();
lib.needRom('the actors group\'s checks');

const FLOORS = [0x9B, 0xA2, 0xA9];
// the 15 shields: row and columns (the skool map's attributes with ink and paper)
const SHIELDS = [[0x9A, [0x06, 0x08, 0x2F, 0x32, 0x4E]], [0xA0, [0x2D, 0x32, 0x37, 0x3C, 0x41]], [0xA6, [0x1A, 0x1C, 0x1E, 0x41, 0x43]]];
// the blackboards: row and column of the top left cell
const BOARDS = [[0x9B, 0x2A], [0xA1, 0x1A], [0xA1, 0x29]];
// ALONE=1: the port's side has this group alone, every other group's routine the game's code (the
// stand-in), so that this group is checked by itself while the others are unfinished.
if (process.env.ALONE) {
  require('./port.js').loadPort();
  for (const k of Object.keys(globalThis.SDGroups)) if (k !== 'actors') delete globalThis.SDGroups[k];
}
let fails = 0, total = 0;
const run = o => { const r = check(o); fails += r.fails; total += r.cases; return r; };
const pick = (list, rnd) => list[rnd(list.length)];
// a shield's place, with the view moved to show it (or not, now and then)
function aimAtShield(c, rnd) {
  const [row, cols] = pick(SHIELDS, rnd);
  const col = pick(cols, rnd);
  c.M[0x7F00] = Math.max(0, Math.min(0x40, (col - rnd(36)) & ~7));
  c.M[0x7FEA] = rnd(4);
  c.M[0x7FEB] = 1 + rnd(3);
  if (rnd(3) === 0) c.M[row << 8 | 0x80 | col] ^= 0x80;
  return [row, col];
}

// A routine that drops its return address (POP, RET) returns from its caller's caller: alone, the
// game's code would run on past the case's end. It is called through a stub, CALL routine; RET, in
// six bytes of padding the game never runs (gap_6AA1), so that either way it comes back to the
// case's end; the port's side has the same stub as a routine of its own, which drops the up.
const STUB = 0x6AA1;
function viaStub(name, o = {}) {
  const a = L.byName.get(name);
  const from = o.from || name;
  return run(Object.assign({ name, entry: STUB, from, outs: [], cases: o.setup ? 300 : entries(L.byName.get(from)).length }, o, {
    setup: (c, rnd) => {
      c.M[STUB] = 0xCD; c.M[STUB + 1] = a & 255; c.M[STUB + 2] = a >> 8; c.M[STUB + 3] = 0xC9;
      return o.setup ? o.setup(c, rnd) : undefined;
    },
    port: P => {
      P.CODE[STUB] = 'stub_' + name;
      P['stub_' + name] = r => { const x = Object.assign({}, P[name](r)); delete x.up; return x; };
    },
  }));
}

const NAMES = ['cmd_join_floor_duty', 'eric_knocked_down', 'carry_and_return', 'eric_status', 'add_one_point', 'add_score',
  'walkabout_next', 'cmd_walkabout', 'cmd_unset_signal', 'cmd_set_signal', 'sit_on_chair', 'find_sitter', 'at_chair',
  'knocked_off_chair', 'knocked_off_chair_wait', 'seek_seat', 'cmd_find_seat', 'key_sit_stand', 'stand_up_first', 'sprite_bank',
  'pellet_flight', 'pellet_hit', 'pellet_rise', 'pellet_shield_test', 'hit_shield', 'special_playtime', 'teacher_sees',
  'teacher_sees_place', 'floor_of_character', 'floor_of_row', 'vision_range', 'target_at', 'angelface_punch_check', 'punch_raise',
  'punch_out', 'punch_lands', 'punch_end', 'punch_done', 'start_firing', 'boywander_fire_check', 'catapult_raise', 'catapult_aim',
  'state_plus_one', 'catapult_release', 'launch_pellet', 'catapult_lower', 'state_minus_one', 'catapult_end', 'catapult_done',
  'mark_cell_redraw', 'next_message_char', 'nearest_board', 'write_char_on_board', 'draw_board_char', 'cmd_wipe_board',
  'wipe_board_steps', 'board_wiped', 'sub_write_on_board', 'mark_bubble_cells', 'bubble_char', 'open_bubble', 'bubble_next_char',
  'mark_bubble_area'];
// the places entered in the middle of a routine (g-actors.js's <routine>_<HEX>)
const ENTRIES = { cmd_set_signal_6B5A: 0x6B5A, find_sitter_6BBD: 0x6BBD, at_chair_6BF1: 0x6BF1, pellet_flight_6D24: 0x6D24,
  pellet_flight_6D78: 0x6D78, pellet_shield_test_6DE2: 0x6DE2, wipe_board_steps_71F7: 0x71F7, sub_write_on_board_7291: 0x7291 };
prefetch(NAMES.concat(Object.values(ENTRIES)));

// what each routine's callers read after it
const OUTS = {
  carry_and_return: ['cf'], eric_status: ['cf'], find_sitter: ['cf'], find_sitter_6BBD: ['cf'], at_chair: ['zf', 'cf'],
  at_chair_6BF1: ['zf', 'cf'], sprite_bank: ['a', 'h', 'l'], hit_shield: ['cf'], special_playtime: ['a'],
  teacher_sees: ['cf', 'hl_'], teacher_sees_place: ['cf', 'hl_'], floor_of_character: ['d', 'e'], floor_of_row: ['d'],
  vision_range: ['b', 'c'], target_at: ['cf'], punch_lands: ['h'], mark_cell_redraw: ['d', 'e'], next_message_char: ['a'],
  nearest_board: ['a', 'd', 'e', 'l'], write_char_on_board: ['zf'], draw_board_char: ['zf'], mark_bubble_cells: ['cf', 'd', 'e'],
  bubble_char: ['cf'], open_bubble: ['cf', 'zf'], bubble_next_char: ['cf'], mark_bubble_area: ['a', 'cf'],
};
const UP = new Set(['stand_up_first', 'start_firing', 'angelface_punch_check', 'boywander_fire_check']);
const plain = name => {
  const o = { name, outs: OUTS[name] || [] };
  if (ENTRIES[name] !== undefined) o.entry = ENTRIES[name];
  return o;
};

// 1. the moments the sessions call each routine
console.log('-- at the sessions\' moments');
for (const name of NAMES) {
  if (UP.has(name)) viaStub(name);
  else run(plain(name));
}
for (const name of Object.keys(ENTRIES)) run(plain(name));

// 2. the panel: drawn as a game starts, after the screens before it
console.log('-- the panel, from the demonstration into a game');
run({ name: 'draw_panel', outs: [], states: 'p00030', play: 'menus', passes: 200 });
run({ name: 'draw_panel', outs: [], states: 'p00030', play: 'menus', passes: 200, cases: 60,
  setup: (c, rnd) => { c.M[0x7FC2] = rnd(256); c.M[0x7FC3] = rnd(4); } });

// 3. real moments changed by a setup: the routines the sessions seldom reach, and their other branches
console.log('-- set up from real moments');
const more = (name, from, setup, o = {}) => run(Object.assign(plain(name), { from, setup, cases: 300 }, o));
// a command's moment (H the character, L $7A): the first boy on floor duty or not
more('cmd_join_floor_duty', 'cmd_walkabout', (c, rnd) => {
  if (rnd(4)) { c.M[0x987D] = 0x69; c.M[0x987C] = 0xF6; c.M[0x9865] = pick(FLOORS, rnd); c.M[0x9866] = rnd(0x60); }
});
// a signal's number at the command list's pointer
const signalByte = (c, rnd) => { const h = c.regs.h; c.M[c.M[h << 8 | 0x76] << 8 | c.M[h << 8 | 0x75]] = rnd(0xA0); };
for (const name of ['cmd_set_signal', 'cmd_unset_signal']) more(name, 'cmd_set_signal', signalByte);
more('cmd_set_signal_6B5A', 'cmd_set_signal', (c, rnd) => { signalByte(c, rnd); c.regs.b = rnd(2) ? 0xC6 : 0x86; });
more('special_playtime', 'eric_status', (c, rnd) => { c.regs.a = rnd(256); c.regs.d = 0xFE; c.regs.e = rnd(64); });
for (const name of ['at_chair', 'at_chair_6BF1']) {
  more(name, 'at_chair', (c, rnd) => {
    c.regs.a = rnd(256); c.regs.f = rnd(256); c.regs.d = rnd(4) ? pick(FLOORS, rnd) : 0x98 + rnd(21); c.regs.e = rnd(0x60);
  });
}
// Eric knocked down: the count anywhere from 0 to $28
more('eric_knocked_down', 'eric_status', (c, rnd) => { c.M[0x7FF5] = rnd(3) ? rnd(0x29) : rnd(2) ? 1 : 0x28; });
more('eric_status', 'eric_status', (c, rnd) => {
  c.M[0x7FFB] = rnd(4) ? pick([0, 0x01, 0x02, 0x04, 0x08, 0x10, 0x90, 0x80], rnd) : rnd(256);
  c.M[0x7FF5] = rnd(0x29); c.M[0x7FF6] = 1 + rnd(0x18);
});
for (const name of ['add_score', 'add_one_point']) {
  more(name, 'eric_status', (c, rnd) => { c.regs.a = rnd(256); c.M[0x7FC4] = rnd(256); c.M[0x7FC5] = rnd(4); });
}
// Eric sitting down or standing up anywhere, facing either way
more('key_sit_stand', 'key_sit_stand', (c, rnd) => {
  c.M[0xAC61] = rnd(4) ? pick(FLOORS, rnd) : 0x98 + rnd(21); c.M[0xAC62] = rnd(0x60);
  c.M[0xAC60] = (rnd(2) << 7) | (rnd(4) ? 0 : rnd(8)); c.M[0x7FFB] = rnd(2) << 7;
});
// a boy looking for a seat anywhere, mid-stride or not
more('seek_seat', 'seek_seat', (c, rnd) => {
  const h = c.regs.h;
  c.M[h << 8 | 0x60] = (c.M[h << 8 | 0x60] & 0x78) | (rnd(2) << 7) | rnd(2);
  c.M[h << 8 | 0x61] = pick(FLOORS, rnd); c.M[h << 8 | 0x62] = rnd(0x60);
});
more('knocked_off_chair_wait', 'knocked_off_chair_wait', (c, rnd) => {
  if (rnd(2)) c.regs.h = 0x98 + rnd(0x12);
  c.M[c.regs.h << 8 | 0x71] = 1 + rnd(3);
});
// the pellets: rising from anywhere, flying into a shield's cell
more('pellet_rise', 'pellet_flight', (c, rnd) => {
  const h = c.regs.h;
  if (rnd(2)) { const [row, col] = aimAtShield(c, rnd); c.M[h << 8 | 0x61] = row + rnd(3); c.M[h << 8 | 0x62] = (col - 1) & 255; }
  else c.M[h << 8 | 0x61] = 0x98 + rnd(20);
  c.M[h << 8 | 0x71] = 1 + rnd(5);
});
for (const name of ['pellet_shield_test', 'pellet_flight']) {
  more(name, 'pellet_flight', (c, rnd) => {
    const h = c.regs.h, [row, col] = aimAtShield(c, rnd);
    c.M[h << 8 | 0x61] = (row - 1 + (rnd(4) ? 0 : 1)) & 255; c.M[h << 8 | 0x62] = (col - 1 + (rnd(4) ? 0 : 1)) & 255;
    if (name === 'pellet_flight') c.M[h << 8 | 0x71] = 2 + rnd(12);
  });
}
for (const name of ['hit_shield', 'pellet_shield_test_6DE2']) {
  more(name, 'pellet_flight', (c, rnd) => {
    const [row, col] = aimAtShield(c, rnd);
    c.regs.d = rnd(5) ? row : 0x98 + rnd(20); c.regs.e = (rnd(5) ? col : rnd(0x60)) | (name === 'hit_shield' ? 0x80 : 0);
  });
}
more('pellet_flight_6D78', 'pellet_flight', (c, rnd) => { c.regs.d = c.regs.h; c.regs.h = 0xA3 + rnd(10); c.regs.e = 0x62; });
// what a teacher sees: any floor and column, the view on either side of the wall
more('teacher_sees_place', 'teacher_sees_place', (c, rnd) => { c.regs.d = pick(FLOORS, rnd); c.regs.e = rnd(0x60); });
more('teacher_sees', 'teacher_sees', (c, rnd) => {
  const h = c.regs.h; c.M[h << 8 | 0x61] = 0x98 + rnd(20); c.M[h << 8 | 0x62] = rnd(0x60);
});
more('vision_range', 'vision_range', (c, rnd) => { c.regs.d = rnd(5) ? pick(FLOORS, rnd) : rnd(256); c.regs.e = rnd(5) ? rnd(0x60) : rnd(256); });
more('floor_of_row', 'floor_of_row', (c, rnd) => { c.regs.d = rnd(2) ? 0x98 + rnd(21) : rnd(256); });
more('target_at', 'target_at', (c, rnd) => {
  const h = 0x98 + rnd(21); c.regs.h = h; c.regs.c = rnd(256);
  c.regs.d = rnd(3) ? c.M[h << 8 | 0x61] : rnd(256); c.regs.e = rnd(3) ? c.M[h << 8 | 0x62] : rnd(256);
  if (rnd(2)) c.M[h << 8 | 0x70] = 0;
});
more('sprite_bank', 'sprite_bank', (c, rnd) => { c.regs.a = rnd(256); c.regs.hl_ = (0x98 + rnd(21)) << 8 | rnd(256); });
more('mark_cell_redraw', 'mark_cell_redraw', (c, rnd) => {
  c.M[0x7F00] = rnd(4) ? rnd(9) * 8 : rnd(3); c.regs.d = 0x98 + rnd(21); c.regs.e = (c.M[0x7F00] + rnd(40) - 4) & 255;
});
// the messages: any byte next, a name or a question's field going on
more('next_message_char', 'next_message_char', (c, rnd) => {
  const p = c.regs.h << 8, at = 0xF000 + rnd(0x300);
  c.M[p | 0x6B] = at & 255; c.M[p | 0x6C] = at >> 8;
  c.M[at] = pick([rnd(256), 0x80 + rnd(0x80), 0x10 + rnd(16), 0x20 + rnd(0x60), 0, 2, 3], rnd);
  if (rnd(3)) { c.M[p | 0x6E] = 0; c.M[p | 0x6D] = 0; } else { const n = 0xD980 + 14 * rnd(8) + rnd(14); c.M[p | 0x6E] = n >> 8; c.M[p | 0x6D] = n & 255; }
});
more('nearest_board', 'nearest_board', (c, rnd) => { const p = c.regs.h << 8; c.M[p | 0x61] = 0x98 + rnd(21); c.M[p | 0x62] = rnd(0x60); });
more('draw_board_char', 'draw_board_char', (c, rnd) => {
  c.regs.a = 0x20 + rnd(0x60);
  const [d, e] = pick(BOARDS, rnd); c.regs.d = d; c.regs.e = e;
  c.regs.c = pick([0xEC, 0xEE, 0xF0], rnd); c.regs.b = 0x7F; c.M[0x7F00 | c.regs.c] = rnd(0x80);
});
more('write_char_on_board', 'write_char_on_board', (c, rnd) => {
  const p = c.regs.h << 8, at = c.M[p | 0x6C] << 8 | c.M[p | 0x6B];
  if (!c.M[p | 0x6E]) c.M[at] = pick([0, 2, 0x20 + rnd(0x60), 0x10 + rnd(8)], rnd);
  c.M[0x7FEC + 2 * rnd(3)] = rnd(0x80);
});
// the boards wiped: every step of the 32
// (the moments of $71F7, not a label, given as the cases themselves)
const wiping = { cases0: entries(ENTRIES.wipe_board_steps_71F7) };
for (const name of ['wipe_board_steps_71F7', 'cmd_wipe_board', 'board_wiped']) {
  more(name, null, (c, rnd) => { const p = c.regs.h << 8; c.M[p | 0x6B] = rnd(0x22); c.M[p | 0x6C] = 0x1A + rnd(0x18); }, wiping);
}
more('wipe_board_steps', null, (c, rnd) => { const [d, e] = pick(BOARDS, rnd); c.regs.d = d; c.regs.e = e; }, wiping);
more('sub_write_on_board', 'sub_write_on_board', (c, rnd) => { c.M[0x7FED + 2 * rnd(3)] = rnd(2) ? 0 : 0xA7 + rnd(6); });
// the bubble: any place, the view anywhere
more('open_bubble', 'open_bubble', (c, rnd) => {
  if (rnd(4)) c.M[0x7F65] = 0;
  c.M[0x7F00] = rnd(9) * 8; c.regs.h = rnd(3) ? c.regs.h : 0xA3 + rnd(7);
});
more('mark_bubble_cells', 'mark_bubble_cells', (c, rnd) => { c.M[0x7F64] = rnd(0x60); c.M[0x7F65] = 0x99 + rnd(19); c.M[0x7F00] = rnd(9) * 8; });
more('mark_bubble_area', 'mark_bubble_area', (c, rnd) => { c.regs.d = 0x7F; c.regs.e = rnd(4) ? 0x0C + rnd(0x54) : rnd(8); });
more('bubble_char', 'bubble_char', (c, rnd) => {
  c.regs.a = 0x20 + rnd(0x60);
  if (rnd(2)) { c.M[0x7F64] = rnd(0x60); c.M[0x7F00] = rnd(9) * 8; }
});

console.log((fails ? 'FAIL' : 'ok') + ': ' + (total - fails) + '/' + total + ' cases identical');
if (fails) process.exitCode = 1;
