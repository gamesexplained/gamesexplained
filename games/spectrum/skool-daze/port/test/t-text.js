'use strict';
// The group "text" ($7432-$7DE9, port/src/g-text.js), each routine checked alone against the game's
// own code (check.js) on the moments the sessions call it, and on cases made from real moments for
// the routines the sessions seldom reach.
//   node t-text.js            ONLY=name,name   ALONE=1 (the other groups' files left out: the game's
//                                              code stands in for every routine of theirs)
const path = require('path');
const { check, prefetch, side, entries } = require('./check.js');
const standin = require('./standin.js');
const { loadPort } = require('./port.js');
const lib = require('./lib.js');
lib.needRom('the text group\'s checks');

const SD = loadPort();
if (process.env.ALONE) for (const k of Object.keys(globalThis.SDGroups)) if (k !== 'text') delete globalThis.SDGroups[k];

const L = standin.labels();
const pick = (rnd, list) => list[rnd(list.length)];
const TEACHERS = [0xA3, 0xA4, 0xA5, 0xA6];
const BOYS = [0xAC, 0xA7, 0xA8, 0xA9];
const set = (c, o) => Object.assign(c.regs, o);
const w = (c, a, v) => { c.M[a] = v & 255; c.M[a + 1] = (v >> 8) & 255; };
// a moment of play called every pass, the source of the cases made here
const ANY = 'eric_misbehaving';

// A case made here is kept only when the game's own code runs it to its end in the harness: a made
// state can send it into the ROM, or round a loop for ever, on both sides alike.
function gameRuns(c, address) {
  const A = side(c, false);
  try { A.P.at(address, Object.assign({}, c.regs)); return true; } catch (e) { return false; }
}
const valid = (setup, address) => setup && ((c, rnd) => (setup(c, rnd) === false || !gameRuns(c, address) ? false : undefined));
// The stand-in (standin.js) runs a ported routine that the game's code reaches as a CALL that
// returns. A routine that drops its return address, or an entry that pops a word the game pushed,
// cannot be run that way: here they are left out of P.CODE, the stand-in's table, so that the
// game's own code runs for them when the game's code reaches them, while the port's routines call
// them as the port does.
const HIDE = [0x7CF1, 0x7D26, 0x7CFC, 0x7CAF, 0x7CB6, 0x7CD0, 0x7531, 0x776F];
const text = globalThis.SDGroups.text;
globalThis.SDGroups.text = P => { text(P); for (const a of HIDE) delete P.CODE[a]; };

// Such a routine cannot be a case's entry on the game's side either, where its return address is
// the stand-in's 0: it is reached from code put at $7514 (gap_7514, five bytes the game never
// uses), on both sides, and on the port's side through a function at $7514. By default that code
// is JP $5Bxx, and at $5Bxx (the text line buffer of the screens before a game) CALL routine then
// RET, with xx three less than the low byte of the return address the case had (or the one setup
// returns), since the routine keeps that byte as the character's command address; o.code replaces
// it (PUSH DE then JP, for an entry that pops a word).
const TRAMP = 0x7514, PAD = 0x5B00;
function via(o) {
  const a = o.address !== undefined ? o.address : L.byName.get(o.name);
  const from = o.from || o.name;
  const setup0 = o.setup;
  const cases = setup0 ? o.cases : Math.min(o.cases || 300, entries(L.byName.get(from), o).length);
  return check(Object.assign({}, o, {
    entry: TRAMP, from, cases,
    setup: (c, rnd) => {
      let ret;
      if (setup0) { const v = setup0(c, rnd); if (v === false) return false; if (typeof v === 'number') ret = v; }
      if (o.code) c.M.set(o.code, TRAMP);
      else {
        if (ret === undefined) ret = c.M[c.sp] | c.M[c.sp + 1] << 8;
        const t = PAD | ((ret - 3) & 255);
        c.M.set([0xC3, t & 255, t >> 8], TRAMP);
        c.M.set([0xCD, a & 255, a >> 8, 0xC9], t);
      }
      if (setup0 && !gameRuns(c, TRAMP)) return false;
    },
    port: P => {
      P.def(TRAMP, 'via_' + o.name, r => o.call(P, r, (P.M[TRAMP + 1] | P.M[TRAMP + 2] << 8) + 3));
      if (o.port) o.port(P);
    },
  }));
}
// CALL routine: the port's routine given the return address
const called = name => (P, r, ret) => P[name](Object.assign({}, r, { ret }));
// a made case for a routine that keeps its return address's low byte as the command's: the command
// resumes at $7D9B (cmd_lesson_start_7D9B, which ends it)
const resume = (c, h) => { c.M[h << 8 | 0x64] = 0x7D; return 0x7D9B; };

// creak_question ($F923), while the game's code stands in for it, drops its return address and
// jumps to $7AC9 for Mr Creak's birth year: on the port's side it is stopped there and gives
// { up: true, de } as the port's convention has it (g-text.js, ask_question).
const STOP = { stop: true };
function creakShim(P) {
  if (!P.standIns.has('creak_question')) return;
  const game = P.creak_question;
  P.creak_question = r => {
    const keep = P.ask_question_7AC9;
    let got = null;
    P.ask_question_7AC9 = rr => { got = rr; throw STOP; };
    try { return game(r); } catch (e) { if (e !== STOP) throw e; return Object.assign({}, got, { up: true }); } finally { P.ask_question_7AC9 = keep; }
  };
}

const results = [];
const run = o => { results.push([o.name, check(Object.assign({}, o, { setup: valid(o.setup, o.entry !== undefined ? o.entry : L.byName.get(o.name)) }))]); };
const runVia = o => { results.push([o.name, via(o)]); };

prefetch(['shift_in_column', 'shift_bubble_lines', 'eric_misbehaving', 'eric_floor', 'way_to', 'speak_chars',
  'cmd_einstein_answers', 'eric_in_lesson_room', 'sub_chase_eric', 'chase_step', 'render_text', 'draw_box',
  'add_box_border', 'shift_digit_column', 'number_picture', 'start_subcommand', 'give_lines', 'save_box_area',
  'name_box', 'render_text_box', 'print_number', 'number_into_box', 'lines_printed', 'lines_reason',
  'floor_nearest', 'cmd_restart_list', 'cmd_set_move_routine', 'cmd_set_move_routine_2', 'sub_wait_for_einstein',
  'cmd_wait_for_lesson', 'sub_speak', 'say_message', 'cmd_write_on_board', 'cmd_teach', 'close_bubble',
  'blame_a_boy', 'lesson_box', 'lesson_box_room', 'einstein_answered', 'fetch_eric', 'tales_punished',
  'set_homework', 'teach_board_lesson', 'cmd_lesson_start', 'einstein_says', 'wait_for_einstein',
  'wait_for_einstein_seated', 0x7D44, 0x7D54, 0x7D61, 0x7D81, 0x7D9B, 0x7DA4]);

// ---- the speech bubble ----
run({ name: 'close_bubble', outs: ['a', 'zf'], cases: 60 });
run({ name: 'close_bubble', outs: ['a', 'zf'], from: 'speak_chars', cases: 120 });
run({ name: 'shift_bubble_lines', outs: ['a', 'h', 'l', 'c'], cases: 300 });
run({ name: 'sub_speak', outs: [], cases: 60 });
run({ name: 'sub_speak', outs: [], from: ANY, cases: 150, setup: (c, rnd) => {
  const h = 0x98 + rnd(0x14);
  set(c, { h, l: 0x7A });
  if (rnd(2)) c.M[0x7F65] = 0;
  w(c, h << 8 | 0x6B, pick(rnd, [0xF0F9, 0xF103, 0xF2D6, 0xF1C1, 0xDE00]));
} });
run({ entry: 0x798C, name: 'sub_speak_798C', outs: [], from: ANY, cases: 120, setup: (c, rnd) => {
  const h = 0x98 + rnd(0x14);
  set(c, { h, l: 0x7A });
  if (rnd(2)) c.M[0x7F65] = 0;
  c.M[h << 8 | 0x6D] = 0; c.M[h << 8 | 0x6E] = 0;
  w(c, h << 8 | 0x6B, pick(rnd, [0xF0F9, 0xF103, 0xF2D6, 0xF1C1]));
} });
run({ name: 'speak_chars', outs: [], cases: 300 });

// ---- boxes ----
run({ name: 'save_box_area', outs: ['cf', 'de'], cases: 100 });
run({ name: 'save_box_area', outs: ['cf', 'de'], from: ANY, cases: 300, setup: (c, rnd) => {
  set(c, { d: 0x98 + rnd(0x16), e: rnd(0xC0) });
} });
run({ name: 'draw_box', outs: [], cases: 200 });
runVia({ name: 'draw_box_7531', address: 0x7531, code: [0xD5, 0xC3, 0x31, 0x75], from: 'draw_box', outs: [], cases: 100,
  call: (P, r) => P.draw_box_7531(r), setup: (c, rnd) => { set(c, { b: 0, h: pick(rnd, [0xEA, 0xEB, 0xEC, 0xED]), l: 0x18 }); } });
run({ name: 'render_text', outs: ['hl', 'de', 'a', 'b', 'c'], cases: 200 });
run({ name: 'render_text', outs: ['hl', 'de', 'a', 'b', 'c'], from: ANY, cases: 150, setup: (c, rnd) => {
  // the game's texts: names, lessons' teachers and rooms, reasons for lines (both lines), the demo's
  const at = pick(rnd, [0xD980 + 14 * rnd(4), 0xD9B8 + 14 * rnd(4), 0xDA80 + 16 * rnd(8), (0xDB + rnd(4)) << 8 | (0x80 + 32 * rnd(4) + 16 * rnd(2)), 0xEBE0, 0xEBF0]);
  set(c, { h: at >> 8, l: at & 255, d: pick(rnd, [0xEC, 0xED]), e: pick(rnd, [0x30, 0x70]) });
} });
run({ name: 'shift_in_column', outs: ['a', 'bc_', 'hl_'], cases: 300 });
run({ name: 'add_box_border', outs: [], cases: 150 });
run({ name: 'lines_reason', outs: [], cases: 100 });
run({ name: 'lines_reason', outs: [], from: 'give_lines', cases: 100, setup: (c, rnd) => {
  set(c, { a: rnd(16), d: 0x58 + rnd(3), e: rnd(256) & 0xF8 });
} });
run({ name: 'name_box', outs: [], cases: 60 });
run({ name: 'name_box', outs: [], from: 'give_lines', cases: 60, setup: (c, rnd) => { set(c, { a: pick(rnd, BOYS) }); } });
run({ name: 'render_text_box', outs: [], cases: 100 });

// ---- numbers ----
run({ name: 'shift_digit_column', outs: ['a', 'hl', 'bc'], cases: 300 });
run({ name: 'number_picture', outs: ['hl', 'de', 'a', 'hl_'], cases: 150 });
run({ name: 'number_picture', outs: ['hl', 'de', 'a', 'hl_'], from: 'number_picture', cases: 200, setup: (c, rnd) => {
  const n = pick(rnd, [rnd(10), rnd(100), rnd(1000), rnd(10000), rnd(65536)]);
  set(c, { d: n >> 8, e: n & 255 });
} });
run({ name: 'print_number', outs: [], cases: 100 });
run({ name: 'print_number', outs: [], from: 'print_number', cases: 150, setup: (c, rnd) => {
  const n = pick(rnd, [rnd(100), rnd(10000), rnd(65536)]), at = pick(rnd, [0x51BC, 0x51DC, 0x51FC]);
  set(c, { h: n >> 8, l: n & 255, d: at >> 8, e: at & 255 });
} });
run({ name: 'number_into_box', outs: [], cases: 100 });
run({ name: 'lines_printed', outs: ['a', 'zf'], cases: 100 });
run({ name: 'lines_printed', outs: ['a', 'zf'], from: 'print_number', cases: 60, setup: (c, rnd) => {
  set(c, { d: 0x58, e: pick(rnd, [0xBC, 0xDC, 0xFC]) });
  if (rnd(2)) { c.M[0x7FC7] = 3 + rnd(2); }
} });

// ---- lines ----
run({ name: 'give_lines', outs: [], cases: 100, timed: true });
run({ name: 'give_lines', outs: [], from: 'give_lines', cases: 100, timed: true, setup: (c, rnd) => {
  set(c, { a: pick(rnd, BOYS), b: rnd(16) });
  if (rnd(3) === 0) w(c, 0x7FC6, 900 + rnd(200));
} });
runVia({ name: 'give_lines_776F', address: 0x776F, code: [0xD5, 0xC3, 0x6F, 0x77], from: 'give_lines', outs: [], cases: 60, timed: true,
  call: (P, r) => P.give_lines_776F(r), setup: (c, rnd) => { set(c, { a: rnd(8), d: 0x58 + rnd(3), e: rnd(0xC0) & 0xF8 }); } });
run({ name: 'eric_misbehaving', outs: [], cases: 300 });
run({ name: 'eric_misbehaving', outs: [], from: ANY, cases: 600, setup: (c, rnd) => {
  // no count running, Eric anywhere, sitting or not, the lesson's signals and room at random
  c.M[0x7FF2] = rnd(3) ? 0 : rnd(0x96);
  c.M[0xAC61] = 0x98 + rnd(0x14); c.M[0xAC62] = rnd(0xC0);
  if (rnd(2)) c.M[0xAC61] = pick(rnd, [0x9B, 0xA2, 0xA9]);
  c.M[0xAC60] = rnd(256);
  c.M[0x7FFB] = rnd(2) ? 0 : pick(rnd, [4, 0x80, 0x84, rnd(256)]);
  c.M[0x7FC8] = rnd(256);
  c.M[0x7FF4] = (rnd(4) << 4) | rnd(8);
  c.M[0x7FF8] = rnd(0x20);
} });
run({ name: 'blame_a_boy', outs: [], cases: 40 });
run({ name: 'blame_a_boy', outs: [], from: ANY, cases: 300, setup: (c, rnd) => {
  const h = pick(rnd, TEACHERS);
  set(c, { h, l: 0x60 });
  if (rnd(2)) for (const b of [0xAC, 0xA7, 0xA8, 0xA9]) { c.M[b << 8 | 0x61] = c.M[h << 8 | 0x61]; c.M[b << 8 | 0x62] = (c.M[h << 8 | 0x62] + rnd(20) - 10) & 255; }
  if (rnd(3) === 0) c.M[0x7FFB] |= 4;
} });
run({ name: 'lines_for_tales', outs: ['h', 'l'], from: ANY, cases: 100, setup: (c, rnd) => { set(c, { h: pick(rnd, TEACHERS), l: rnd(256) }); } });
run({ name: 'lines_from_teacher', outs: ['h', 'l'], from: ANY, cases: 150, setup: (c, rnd) => {
  set(c, { h: pick(rnd, TEACHERS), l: rnd(256), a: pick(rnd, BOYS), b: rnd(16) });
} });
run({ name: 'tales_punished', outs: ['h', 'l', 'cf'], cases: 40 });
run({ name: 'tales_punished', outs: ['h', 'l', 'cf'], from: ANY, cases: 200, setup: (c, rnd) => { set(c, { h: pick(rnd, TEACHERS) }); } });

// ---- the lesson box ----
run({ name: 'lesson_box', outs: [], cases: 40 });
run({ name: 'lesson_box', outs: [], from: ANY, cases: 120, setup: (c, rnd) => { c.M[0x7FF4] = (rnd(4) << 4) | rnd(8); } });
run({ name: 'lesson_box_room', outs: [], cases: 40 });
run({ name: 'lesson_box_room', outs: [], from: ANY, cases: 80, setup: (c, rnd) => { set(c, { h: 0xDA, l: 0x80 + 16 * rnd(8) }); } });

// ---- Einstein's answers ----
run({ name: 'cmd_einstein_answers', outs: [], cases: 200 });
run({ name: 'cmd_einstein_answers', outs: [], from: 'cmd_einstein_answers', cases: 200, setup: (c, rnd) => {
  c.M[0x7FC9] |= 0x80;
  if (rnd(2)) c.M[0x7F65] = 0;
  w(c, 0xA96B, pick(rnd, [0xF011, 0xF03B, 0xF0E1, 0xF103]));
} });
run({ name: 'einstein_answered', outs: [], from: ANY, cases: 60, setup: (c, rnd) => { set(c, { h: 0xA9, l: 0x7A }); } });

// ---- where Eric is ----
run({ name: 'eric_floor', outs: ['d', 'e'], cases: 200 });
run({ name: 'floor_nearest', outs: ['d'], cases: 60 });
run({ name: 'floor_nearest', outs: ['d'], from: ANY, cases: 100, setup: (c, rnd) => { set(c, { a: rnd(256) }); } });
run({ name: 'eric_in_lesson_room', outs: ['zf', 'hl'], cases: 200 });
run({ name: 'eric_in_lesson_room', outs: ['zf', 'hl'], from: ANY, cases: 300, setup: (c, rnd) => {
  c.M[0xAC61] = rnd(2) ? pick(rnd, [0x9B, 0xA2, 0xA9]) : 0x98 + rnd(0x14); c.M[0xAC62] = rnd(0xC0);
  c.M[0x7FFB] = rnd(256); c.M[0x7FF4] = rnd(256);
} });

// ---- questions ----
run({ name: 'ask_question', outs: ['h', 'l'], from: ANY, cases: 300, port: creakShim, setup: (c, rnd) => {
  set(c, { h: pick(rnd, TEACHERS), l: rnd(256) });
  if (rnd(2)) { c.M[0x7FDA] = 0; c.M[0x7FC7] = rnd(4); }
} });
runVia({ name: 'ask_question_7AC9', address: 0x7AC9, code: [0xE5, 0xC3, 0xC9, 0x7A], from: ANY, outs: [], cases: 60,
  call: (P, r) => P.ask_question_7AC9(r), setup: (c, rnd) => { set(c, { h: pick(rnd, TEACHERS), l: rnd(256), d: 0xF0, e: rnd(256) }); } });

// ---- the way to a place ----
run({ name: 'way_to', outs: ['a'], cases: 300 });
run({ name: 'way_to', outs: ['a'], from: ANY, cases: 600, setup: (c, rnd) => {
  const h = 0x98 + rnd(0x15);
  set(c, { h, l: rnd(256), d: rnd(2) ? pick(rnd, [0x9B, 0xA2, 0xA9]) : 0x98 + rnd(0x14), e: rnd(0x60) });
  if (rnd(2)) c.M[h << 8 | 0x61] = pick(rnd, [0x9B, 0xA2, 0xA9]);
  else c.M[h << 8 | 0x61] = 0x98 + rnd(0x14);
  c.M[h << 8 | 0x62] = rnd(2) ? pick(rnd, [0x0C, 0x13, 0x46, 0x4D, 0x26, 0x39]) : rnd(0x60);
  c.M[h << 8 | 0x60] = rnd(256);
} });

// ---- chasing Eric ----
run({ name: 'sub_chase_eric', outs: [], cases: 300 });
run({ name: 'sub_chase_eric', outs: [], from: 'sub_chase_eric', cases: 300, setup: (c, rnd) => {
  const h = c.regs.h;
  if (rnd(2)) { c.M[0xAC61] = c.M[h << 8 | 0x61]; c.M[0xAC62] = (c.M[h << 8 | 0x62] + rnd(3) - 1) & 255; }
  if (rnd(3) === 0) c.M[h << 8 | 0x7A] ^= 1;
  if (rnd(2)) c.M[0x7FF4] = (c.M[0x7FF4] & 0xF8) | rnd(8);
  if (rnd(2)) c.M[0x5C78] = rnd(2) ? 0 : rnd(256);
} });
run({ entry: 0x7BDF, name: 'sub_chase_eric_7BDF', outs: [], from: 'sub_chase_eric', cases: 200, setup: (c, rnd) => {
  set(c, { a: rnd(5) });
} });
run({ name: 'chase_give_up', outs: [], from: 'sub_chase_eric', cases: 60, setup: (c, rnd) => {
  // the list pointer two GOTO commands ($BE) back, as sub_chase_eric finds it
  const h = c.regs.h;
  let de = c.M[h << 8 | 0x75] | c.M[h << 8 | 0x76] << 8;
  for (let b = 2; b > 0; b--) { let n = 0; do { de = (de - 1) & 0xFFFF; if (++n > 400) return false; } while (c.M[de] !== 0xBE); }
  set(c, { l: 0x76, d: de >> 8, e: de & 255, a: 0xBE });
} });
run({ name: 'chase_step', outs: [], cases: 300 });

// ---- commands ----
run({ name: 'cmd_wait_for_lesson', outs: [], cases: 60 });
run({ name: 'cmd_wait_for_lesson', outs: [], from: 'cmd_restart_list', cases: 100, setup: (c, rnd) => { c.M[0x7FF8] = rnd(0x20); } });
run({ name: 'cmd_restart_list', outs: [], cases: 150 });
run({ name: 'cmd_set_move_routine', outs: [], cases: 100 });
run({ name: 'cmd_set_move_routine_2', outs: [], cases: 100 });
run({ name: 'cmd_check_eric_present', outs: [], from: 'cmd_restart_list', cases: 150, setup: (c, rnd) => {
  set(c, { h: pick(rnd, TEACHERS), l: 0x7A });
  if (rnd(2)) { c.M[0x7FF4] = (c.M[0x7FF4] & 0xF8) | rnd(8); }
} });
run({ entry: 0x7C75, name: 'cmd_check_eric_present_7C75', outs: [], from: 'cmd_restart_list', cases: 100, setup: (c, rnd) => {
  set(c, { h: pick(rnd, TEACHERS), l: 0x7A });
} });
run({ name: 'fetch_eric', outs: [], cases: 20 });
run({ name: 'fetch_eric', outs: [], from: 'cmd_restart_list', cases: 150, setup: (c, rnd) => {
  const z = !!rnd(2);
  set(c, { h: pick(rnd, TEACHERS), l: 0x7A, d: pick(rnd, [0x97, 0x75]), e: pick(rnd, [0x21, 0x3E]), f: z ? 0x40 : 0, zf: z });
} });
run({ entry: 0x7C97, name: 'check_eric_again', outs: [], from: 'cmd_restart_list', cases: 100, setup: (c, rnd) => {
  set(c, { h: pick(rnd, TEACHERS), l: 0x7A });
} });
run({ name: 'cmd_write_unless_signal', outs: [], from: 'cmd_restart_list', cases: 120, setup: (c, rnd) => {
  const h = pick(rnd, TEACHERS);
  set(c, { h, l: 0x7A });
  // a parameter byte, a signal, at a place of the list the pointer is set to
  const p = 0xFADB + rnd(0x20);
  w(c, h << 8 | 0x75, p);
} });

// ---- teachers and Einstein: routines that drop their return address, from a CALL ----
runVia({ name: 'start_subcommand', outs: [], cases: 300, call: called('start_subcommand') });
runVia({ name: 'say_message', outs: [], cases: 40, call: called('say_message') });
runVia({ name: 'say_message', outs: [], from: ANY, cases: 150, call: called('say_message'), setup: (c, rnd) => {
  const h = 0x98 + rnd(0x14);
  set(c, { h, l: rnd(256), b: 0xF1, c: pick(rnd, [0xC1, 0x59, 0x7B, 0x97]) });
  if (rnd(2)) c.M[0x7F65] = 0;
  return resume(c, h);
} });
runVia({ name: 'set_homework', outs: [], cases: 20, call: called('set_homework') });
runVia({ name: 'set_homework', outs: [], from: ANY, cases: 150, call: called('set_homework'), setup: (c, rnd) => {
  const h = pick(rnd, TEACHERS);
  set(c, { h, l: rnd(256) });
  if (rnd(2)) c.M[0x7F65] = 0;
  return resume(c, h);
} });
runVia({ name: 'einstein_says', outs: [], cases: 10, call: called('einstein_says') });
runVia({ name: 'einstein_says', outs: [], from: ANY, cases: 100, call: called('einstein_says'), setup: (c, rnd) => {
  const h = pick(rnd, TEACHERS);
  set(c, { h, l: rnd(256), b: 0xF1, c: pick(rnd, [0x03, 0x12, 0xF9]) });
  return resume(c, h);
} });
runVia({ name: 'wait_for_einstein', outs: [], cases: 10, call: called('wait_for_einstein') });
runVia({ name: 'wait_for_einstein', outs: [], from: ANY, cases: 100, call: called('wait_for_einstein'), setup: (c, rnd) => {
  const h = pick(rnd, TEACHERS);
  set(c, { d: h, e: rnd(256) });
  return resume(c, h);
} });
runVia({ name: 'wait_for_einstein_seated', outs: ['zf'], cases: 10, call: called('wait_for_einstein_seated') });
runVia({ name: 'wait_for_einstein_seated', outs: ['zf'], from: ANY, cases: 150, call: called('wait_for_einstein_seated'), setup: (c, rnd) => {
  const h = pick(rnd, TEACHERS);
  set(c, { h, l: rnd(256) });
  c.M[0xA960] = rnd(2) ? 0x15 : rnd(256);
  if (rnd(2)) c.M[0x7FF4] = rnd(256);
  return resume(c, h);
} });
run({ name: 'sub_wait_for_einstein', outs: [], cases: 60 });
run({ name: 'sub_wait_for_einstein', outs: [], from: ANY, cases: 80, setup: (c, rnd) => {
  set(c, { h: pick(rnd, TEACHERS), l: 0x7A });
  c.M[0x7FC9] = rnd(256);
} });

// ---- the lessons ----
const teacherCase = (c, rnd) => {
  const h = pick(rnd, TEACHERS);
  set(c, { h, l: 0x7A });
  if (rnd(2)) c.M[0x7F65] = 0;
  return h;
};
run({ name: 'teach_board_lesson', outs: [], cases: 20 });
run({ name: 'teach_board_lesson', outs: [], from: ANY, cases: 200, setup: (c, rnd) => {
  const h = teacherCase(c, rnd);
  c.M[h << 8 | 0x61] = pick(rnd, [0x9B, 0xA2, 0xA9]); c.M[h << 8 | 0x62] = rnd(0x60);
} });
for (const [a, name] of [[0x7D44, 'teach_board_lesson_7D44'], [0x7D54, 'teach_board_lesson_7D54'], [0x7D61, 'teach_board_lesson_7D61'],
  [0x7D6E, 'teach_board_lesson_7D6E'], [0x7D73, 'teach_board_lesson_7D73'], [0x7D81, 'teach_board_lesson_7D81']]) {
  if ([0x7D44, 0x7D54, 0x7D61, 0x7D81].includes(a)) run({ entry: a, name, outs: [], cases: 60 });
  run({ entry: a, name, outs: [], from: ANY, cases: 100, setup: (c, rnd) => { teacherCase(c, rnd); } });
}
run({ name: 'cmd_lesson_start', outs: [], cases: 20 });
run({ name: 'cmd_lesson_start', outs: [], from: ANY, cases: 150, setup: (c, rnd) => { teacherCase(c, rnd); } });
run({ entry: 0x7D9B, name: 'cmd_lesson_start_7D9B', outs: [], cases: 20 });
run({ name: 'cmd_write_on_board', outs: [], cases: 40 });
run({ name: 'cmd_write_on_board', outs: [], from: ANY, cases: 100, setup: (c, rnd) => { teacherCase(c, rnd); } });
run({ entry: 0x7DA4, name: 'cmd_write_on_board_7DA4', outs: [], cases: 40 });
run({ name: 'cmd_teach', outs: [], cases: 40 });
run({ name: 'cmd_teach', outs: [], from: ANY, cases: 150, setup: (c, rnd) => {
  const h = teacherCase(c, rnd);
  if (rnd(2)) c.M[0x7FF4] = (c.M[0x7FF4] & 0x0F) | ((h - 0xA3) << 4);
  c.M[0xA960] = rnd(2) ? 0x15 : c.M[0xA960];
} });

const bad = results.filter(([, r]) => r.fails);
const none = results.filter(([, r]) => !r.cases);
console.log(results.length + ' checks: ' + results.reduce((s, [, r]) => s + r.cases, 0) + ' cases, ' + bad.length + ' failing' +
  (none.length ? '; no cases for ' + none.map(([n]) => n).join(', ') : ''));
if (bad.length) process.exit(1);
