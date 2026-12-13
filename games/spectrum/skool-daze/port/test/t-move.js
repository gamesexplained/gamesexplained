'use strict';
// The group "move" ($6000-$6A81) checked routine by routine against the game's own code (check.js):
// node t-move.js (ONLY=name,name runs just those; CASES=fresh gathers the cases again).
//
// Two routines of other groups that this group calls drop their return address: stand_up_first
// ($6CF0, from goto_next_step) and teacher_down_letter ($F955, from knocked_down). The game's code
// standing in for one of them cannot (the stand-in runs on past its RET into whatever the case's
// stack holds), so until their group has ported them a shim stands in on the port's side here: the
// game's code where it returns, and where it drops the return address the rest of what it does and
// { up: true }, the convention this group honours.
const { check, prefetch, entries } = require('./check.js');
const lib = require('./lib.js');
const standin = require('./standin.js');
lib.needRom('the move group\'s checks');
const { loadPort } = require('./port.js');
const L = standin.labels();

function shims(P) {
  const M = P.M, hOf = r => (r.h !== undefined ? r.h : r.hl >> 8) & 255;
  if (P.standIns.has('stand_up_first')) {
    const si = P.stand_up_first;
    P.stand_up_first = r => {
      const h = hOf(r);
      if ((M[(h << 8) | 0x60] & 7) < 4) return si(r);
      // $6CF0: the command's address made $63D1; then POP DE, the character stood up, RET
      M[(h << 8) | 0x63] = 0xD1;
      const u = P.update_character(Object.assign({}, r, { l: 0x60 }));
      const s = P.set_character_state(Object.assign({}, r, u, { a: u.a & 0xF8 }));
      return Object.assign({}, r, u, s, { up: true });
    };
  }
  if (P.standIns.has('teacher_down_letter')) {
    const si = P.teacher_down_letter;
    P.teacher_down_letter = r => {
      const a = r.a, h = hOf(r);
      // $F95C: POP BC, then teacher_knocked_blame
      if (a === 9) return Object.assign({}, P.teacher_knocked_blame(r), { up: true });
      // $F96F: POP BC, then the letter shown ($F970), in phase 2 for $A3-$A5: all of it the game's
      // code (it ends at give_lines_776F, which pops a word the game pushed, which no stand-in
      // can hand to a port's routine)
      if (a === 0x12 && M[0x7FEA] === 2 && h >= 0xA3 && h < 0xA6) {
        const G = loadPort().makePort(M, P.io, { only: [] });
        standin.install(G);
        return Object.assign({}, G.at(0xF970, Object.assign({}, r, { a: h })), { up: true });
      }
      return si(r);
    };
  }
}
const chk = o => check(Object.assign({ port: shims }, o));
const casesOf = name => entries(L.byName.get(name), {});

const ROUTINES = ['scroll_right', 'draw_column', 'scroll_left', 'draw_cell', 'next_command_byte', 'random', 'set_character_state',
  'mark_sprite_cells', 'update_character', 'move_characters', 'move_character', 'move_character_continue', 'jump_to_hl_routine',
  'do_nothing', 'end_interrupt', 'end_subcommand', 'end_command', 'walking_speed', 'new_walking_speed', 'cmd_walk_until_signal',
  'walk_until_signal', 'slow_walker_check', 'test_signal', 'sub_walk_to', 'sub_climb_up', 'sub_climb_down', 'cmd_goto',
  'goto_next_step', 'goto_route_top', 'goto_route_same_floor', 'scroll_right_8', 'scroll_left_8', 'eric_finish_move',
  'eric_scroll_check', 'eric_start_move', 'eric_busy', 'eric_turn_round', 'key_down', 'key_up', 'on_a_floor', 'row_is_floor',
  'key_left', 'key_right', 'next_lesson', 'set_command_lists', 'ring_bell', 'mark_sprite_column', 'redraw_marked',
  'pick_wander_place', 'cmd_goto_random', 'stamp_on_fallen', 'teacher_knocked_blame', 'knocked_down', 'cmd_floor_duty'];
const ENTRIES = [0x628A, 0x629C, 0x62AA, 0x635A, 0x6392, 0x63D1, 0x63F1, 0x63F6, 0x63F8, 0x640F, 0x6419, 0x641B, 0x6464, 0x667E, 0x69EB];
prefetch(ROUTINES.concat(ENTRIES));

const ALL = ['a', 'b', 'c', 'd', 'e', 'h', 'l'];
const SPRITE = ['a', 'b', 'd', 'e', 'h', 'l', 'zf', 'cf', 'sf', 'pf'];

// the screen
chk({ name: 'scroll_right', outs: ALL });
chk({ name: 'scroll_left', outs: ALL });
chk({ name: 'draw_column', outs: ALL });
chk({ name: 'draw_cell', outs: ALL });
chk({ name: 'scroll_right_8', outs: ['b', 'c'] });
chk({ name: 'scroll_left_8', outs: ['b', 'c'] });
chk({ name: 'redraw_marked', outs: ALL.concat(['zf', 'cf']) });
// the sprites and the redraw map
chk({ name: 'set_character_state', outs: SPRITE });
chk({ name: 'mark_sprite_cells', outs: SPRITE });
chk({ name: 'update_character', outs: SPRITE });
chk({ name: 'mark_sprite_column', outs: ['a', 'b', 'd', 'l', 'zf', 'cf'] });
// the small routines
chk({ name: 'next_command_byte', outs: ['a', 'h', 'l', 'zf'] });
chk({ name: 'random', outs: ['a', 'h', 'l', 'zf', 'cf', 'sf', 'pf'] });
chk({ name: 'test_signal', outs: ['a', 'zf', 'cf'] });
chk({ name: 'on_a_floor', outs: ['a', 'zf', 'cf'] });
chk({ name: 'row_is_floor', outs: ['a', 'zf', 'cf'] });
chk({ name: 'eric_busy', outs: ['a', 'zf'] });
chk({ name: 'slow_walker_check', outs: ['a', 'zf'] });
chk({ name: 'pick_wander_place', outs: ['a', 'd', 'e', 'h', 'l'] });
chk({ name: 'teacher_knocked_blame', outs: ['a'] });
// moving the characters
chk({ name: 'move_characters' });
chk({ name: 'move_character' });
chk({ name: 'move_character_continue' });
chk({ entry: 0x628A });
chk({ name: 'jump_to_hl_routine' });
chk({ entry: 0x629C });
chk({ name: 'do_nothing' });
chk({ name: 'end_interrupt' });
chk({ name: 'end_subcommand' });
chk({ name: 'end_command' });
chk({ entry: 0x62AA });
// walking_speed alone where it returns; where it drops the move the game's code runs on past the
// case's end (move_character's check holds that half)
const drops = c => {
  const p = c.regs.h << 8, v = (c.M[p | 0x7B] - 1) & 255;
  return v && (v & 1) && (c.M[p | 0x7A] & 0x80);
};
chk({ name: 'walking_speed', outs: ['h', 'l', 'zf'], cases0: casesOf('walking_speed').filter(c => !drops(c)) });
chk({ name: 'new_walking_speed', outs: ['a', 'h', 'l', 'zf'] });
chk({ name: 'cmd_walk_until_signal' });
chk({ name: 'walk_until_signal' });
chk({ name: 'sub_walk_to' });
chk({ entry: 0x635A });
chk({ name: 'sub_climb_up' });
chk({ name: 'sub_climb_down' });
chk({ entry: 0x6392 });
chk({ name: 'cmd_goto' });
chk({ name: 'goto_next_step' });
// a character sitting or lying when the GOTO starts half the time (stand_up_first's up)
const sitDown = (c, rnd) => { const a = (c.regs.h << 8) | 0x60; if (rnd(2)) c.M[a] = (c.M[a] & 0xF8) | (4 + rnd(4)); };
chk({ name: 'goto_next_step', from: 'goto_next_step', cases: 100, setup: sitDown });
chk({ name: 'cmd_goto_random', from: 'cmd_goto_random', cases: 60, setup: sitDown });
for (const a of [0x63D1, 0x63F1, 0x63F6, 0x63F8, 0x640F, 0x6419, 0x641B, 0x6464]) chk({ entry: a });
chk({ name: 'goto_route_top' });
chk({ name: 'goto_route_same_floor' });
chk({ name: 'cmd_goto_random' });
chk({ entry: 0x69EB });
// floor duty is in two lessons the sessions never reach: the command where cmd_goto_random runs,
// and the per-move routine where a character's move goes on at $6254, with one of $A3-$AC moved
// to his place (busy or not) three times in four
chk({ name: 'cmd_floor_duty', from: 'cmd_goto_random', cases: 88 });
chk({ name: 'stamp_on_fallen', outs: ['a', 'b', 'd', 'e', 'h', 'l'], from: 'move_character_continue', cases: 240,
  setup: (c, rnd) => {
    const h = c.regs.h, M = c.M;
    if (h < 0x98 || h > 0xAC) return false;
    if (rnd(4)) {
      const o = 0xA3 + rnd(10);
      M[(o << 8) | 0x61] = M[(h << 8) | 0x61];
      M[(o << 8) | 0x62] = M[(h << 8) | 0x62];
      if (rnd(2)) M[(o << 8) | 0x70] = 0;
    }
  } });
chk({ name: 'knocked_down' });
// the counts where something happens (19 down, 18 a teacher's letter in phase 2, 9 the blame, 1 up,
// 0 the end), with the shields flashing (phase 2) half the time
chk({ name: 'knocked_down', from: 'knocked_down', cases: 120,
  setup: (c, rnd) => {
    const h = c.regs.h;
    c.M[(h << 8) | 0x71] = [1, 2, 10, 0x13, 0x14, 1 + rnd(20)][rnd(6)];
    if (rnd(2)) c.M[0x7FEA] = 2;
  } });
// Eric
chk({ name: 'eric_finish_move' });
chk({ name: 'eric_scroll_check' });
chk({ name: 'eric_start_move' });
chk({ name: 'eric_turn_round', outs: ['h', 'l'] });
chk({ name: 'key_down' });
chk({ name: 'key_up' });
chk({ name: 'key_left' });
chk({ name: 'key_right' });
chk({ entry: 0x667E });
// the lessons
chk({ name: 'next_lesson' });
// a lesson changes once in $1500 moves: the change made at other moments of play too
chk({ name: 'next_lesson', from: 'move_characters', cases: 60 });
chk({ name: 'set_command_lists', outs: ['a', 'b', 'd', 'h', 'l', 'hl_'] });
chk({ name: 'ring_bell', outs: ['a', 'b', 'd', 'h', 'l', 'zf'], timed: true });
chk({ name: 'ring_bell', outs: ['a', 'b', 'd', 'h', 'l', 'zf'], timed: true, from: 'move_characters', cases: 30,
  setup: (c, rnd) => { c.regs.l = rnd(256); } });
