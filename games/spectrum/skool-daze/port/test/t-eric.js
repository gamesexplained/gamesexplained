'use strict';
// The group "eric" (port/src/g-eric.js) checked routine by routine against the game's own code
// (check.js). Run: node t-eric.js (ONLY=name1,name2 for some).
//
// Three things the harness cannot do as it stands, worked around here, in the tests only:
// - The stand-in for a routine that drops its return address (start_subcommand, say_message,
//   set_homework, einstein_says, wait_for_einstein, wait_for_einstein_seated) cannot know the
//   address its caller's CALL left: the port passes it as ret (g-eric.js's header), and on the
//   port's side such a stand-in, called with ret, runs the game's code with ret on the stack under
//   a stop of its own, and answers { up: true } when the code dropped it.
// - A jump into the middle of another group's routine that pops a word its jumper left on the
//   stack ($776F pops DE, $7AC9 pops HL) runs the game's code with that word on the stack.
// - A routine that leaves its caller's stack other than a CALL and RET would (creak_question,
//   teacher_down_letter, the cast's routines that POP the word $B0FB pushed, and those that end in
//   a jump to a place that sets a new stack) is checked by checkStack: the game's code runs on the
//   case's own stack until it returns to the level the port says, or reaches the restart.
const path = require('path');
const { check, prefetch, entries, side } = require('./check.js');
const standin = require('./standin.js');
const lib = require('./lib.js');
const { CPU } = require(path.join(lib.ROOT, 'kit/spectrum/z80.js'));
lib.needRom('the eric group\'s tests');

const L = standin.labels();
const addr = name => { const a = L.byName.get(name); if (a === undefined) throw new Error('no label ' + name); return a; };

// The game's code on P's memory and machine, with no port (the stand-in's processor).
class GameCPU extends CPU {
  constructor(P) { super(P.M, { io: { in: p => P.io.in(p), out: (p, v, cpu) => P.io.out(p, v, cpu) } }); }
  fetch() {
    if (this.pc < 0x4000) this.fail('the game reached the ROM at $' + this.pc.toString(16), { address: this.pc });
    return super.fetch();
  }
  wr(a, v) { const n = this.resolve(a); this.tstates += 3; if (n >= 0x4000) this.m[n] = v & 0xFF; }
}
// Run the game's code at a with the words in stack pushed over a return to 0, low in the stack's
// page (clear of a stand-in's frames). Ends at the return to 0 (all popped), or at ret with the
// return to 0 left (ret came back).
function runGame(P, a, r, stack, ret) {
  const cpu = new GameCPU(P);
  standin.setRegs(cpu, r);
  const sp0 = (P.io.sp - 0xC0) & 0xFFFF;
  cpu.sp = sp0; cpu.push(0);
  for (const w of stack) cpu.push(w & 0xFFFF);
  cpu.pc = a;
  for (let n = 0; ; n++) {
    if (n > 5e6) throw new Error('runGame $' + a.toString(16) + ': no return in 5,000,000 instructions');
    if (cpu.pc === 0 && cpu.sp === sp0) return { out: standin.regsOf(cpu), popped: true };
    if (ret !== undefined && cpu.pc === ret && cpu.sp === ((sp0 - 2) & 0xFFFF)) return { out: standin.regsOf(cpu), popped: false };
    cpu.step();
  }
}
const POPPERS = ['start_subcommand', 'say_message', 'set_homework', 'einstein_says', 'wait_for_einstein', 'wait_for_einstein_seated'];
const pair = (r, p) => r[p] !== undefined ? r[p] : (r[p[0]] << 8 | r[p[1]]);
const STACKED = { 0x776F: r => pair(r, 'de'), 0x7AC9: r => pair(r, 'hl') };
// the routines of this group that leave the stack other than a CALL and RET: the game's code runs
// instead when a stand-in reaches them
const NOT_FROM_STANDIN = [0xF923, 0xF955];
// This group's routines; the other groups' are the game's code on the port's side too unless
// WITH_OTHERS is set in the environment, so that a failure here is this group's.
const MINE = (() => {
  const SD = require('./port.js').loadPort();
  const P = SD.makePort(new Uint8Array(65536), {}, { only: ['eric'] });
  return { names: new Set(Object.values(P.CODE)), addresses: new Set(Object.keys(P.CODE).map(Number)) };
})();
const install0 = standin.install;
standin.install = function (P) {
  const port = Object.keys(P.CODE).length > 0;
  if (port && !process.env.WITH_OTHERS) {
    for (const a of Object.keys(P.CODE).map(Number)) {
      if (MINE.addresses.has(a)) continue;
      const name = P.CODE[a];
      delete P.CODE[a]; P.GEN.delete(name);
      if (!MINE.names.has(name)) delete P[name];
    }
  }
  if (port) for (const a of NOT_FROM_STANDIN) delete P.CODE[a];
  install0(P);
  if (!port) return P;
  for (const name of POPPERS) {
    if (!P.standIns.has(name)) continue;
    const a = addr(name), f = P[name];
    P[name] = r => {
      if (!r || r.ret === undefined) return f(r);
      const regs = Object.assign({}, r); delete regs.ret;
      const g = runGame(P, a, regs, [r.ret], r.ret);
      return g.popped ? Object.assign(g.out, { up: true }) : g.out;
    };
  }
  const jump0 = P.jump;
  P.jump = (a, r) => (!P.CODE[a] && STACKED[a] ? runGame(P, a, r || {}, [STACKED[a](r || {})]).out : jump0(a, r));
  return P;
};

const MINE_NAME = a => require('./port.js').loadPort().makePort(new Uint8Array(65536), {}, { only: ['eric'] }).CODE[a];
// checkStack: as check, but the game's code runs on the case's own stack, from the routine's entry,
// until it returns to depth d (the stack pointer d words above the entry's, at the word that was
// there), one of o.depths (default [1], a plain return), or reaches an address of o.restarts.
// o.depthOf(r) is the depth the port's answer r means (default 2 with up, else 1). A port's
// P.Restart must be to the address the game reached. outs are compared on a return.
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const hex = v => '$' + (v & 0xFFFF).toString(16).toUpperCase().padStart(4, '0');
function checkStack(o) {
  if (o.entry !== undefined && !o.name) o.name = MINE_NAME(o.entry);
  if (ONLY && !ONLY.includes(o.name)) return { fails: 0, cases: 0 };
  const address = o.entry !== undefined ? o.entry : addr(o.name);
  const list = o.from ? entries(addr(o.from), o) : entries(address, o);
  const depths = o.depths || [1], restarts = o.restarts || [], outs = o.outs || [];
  const depthOf = o.depthOf || (r => (r.up ? 2 : 1));
  const rnd = lib.makeRnd(o.seed || 1);
  let fails = 0, shown = 0, n = 0;
  const cases = Math.min(o.cases || 300, o.setup ? Infinity : list.length);
  for (let k = 0; k < cases && list.length; k++) {
    const c0 = list[k % list.length];
    const c = { M: c0.M.slice(), regs: Object.assign({}, c0.regs), sp: c0.sp, keys: c0.keys, joy: c0.joy, ear: c0.ear, border: c0.border, state: c0.state };
    if (o.setup && o.setup(c, rnd) === false) continue;
    n++;
    const word = a => c.M[a & 0xFFFF] | c.M[(a + 1) & 0xFFFF] << 8;
    const A = side(c, false), B = side(c, true);
    const diffs = [];
    // the game
    let gDepth = 0, gRestart = 0, gRegs = null;
    try {
      const cpu = new GameCPU(A.P);
      standin.setRegs(cpu, c.regs);
      cpu.sp = c.sp; cpu.pc = address;
      for (let s = 0; ; s++) {
        if (s > 5e6) throw new Error('no return in 5,000,000 instructions');
        if (restarts.includes(cpu.pc)) { gRestart = cpu.pc; break; }
        const d = depths.find(d => cpu.sp === ((c.sp + 2 * d) & 0xFFFF) && cpu.pc === word(c.sp + 2 * (d - 1)));
        if (d) { gDepth = d; break; }
        cpu.step();
      }
      gRegs = standin.regsOf(cpu);
    } catch (e) { diffs.push('game threw: ' + e.message); }
    // the port
    let rB = null, pRestart = 0;
    try {
      rB = B.P[o.name](standin.regsOf(Object.assign({}, c.regs))) || {};
      if (o.after) { const up = rB.up; rB = Object.assign({}, o.after(B.P, rB, c) || {}, { up }); }
    } catch (e) {
      if (e instanceof B.P.Restart) pRestart = e.a;
      else diffs.push('port threw: ' + (e.stack || e).toString().split('\n').slice(0, 4).join(' | '));
    }
    if (!diffs.length) {
      if (gRestart || pRestart) {
        if (gRestart !== pRestart) diffs.push('restart: game ' + (gRestart ? hex(gRestart) : 'none') + ', port ' + (pRestart ? hex(pRestart) : 'none'));
      } else if (depthOf(rB) !== gDepth) diffs.push('returned to depth ' + gDepth + ' in the game, ' + depthOf(rB) + ' in the port');
      const top = (c.sp + 2 * Math.max(...depths) + 2) & 0xFFFF;
      let nd = 0;
      for (let a = 0x4000; a < 0x10000; a++) {
        if (a >= c.sp - 0x100 && a < top) continue;
        if (A.M[a] !== B.M[a]) { if (nd++ < 10) diffs.push(hex(a) + ' game ' + A.M[a].toString(16) + ' port ' + B.M[a].toString(16)); }
      }
      if (nd > 10) diffs.push('... ' + nd + ' bytes in all');
      const lA = A.log.join(' '), lB = B.log.join(' ');
      if (lA !== lB) diffs.push('writes to the ULA differ: game [' + lA.slice(0, 120) + '] port [' + lB.slice(0, 120) + ']');
      if (!gRestart && !pRestart && rB) {
        const kept = standin.regsOf(Object.assign({}, c.regs));
        const rP = Object.assign({}, rB);
        for (const [p, hi, lo] of [['bc', 'b', 'c'], ['de', 'd', 'e'], ['hl', 'h', 'l']]) {
          if (rP[p] !== undefined) { if (rP[hi] === undefined) rP[hi] = rP[p] >> 8 & 255; if (rP[lo] === undefined) rP[lo] = rP[p] & 255; }
        }
        for (const k of Object.keys(kept)) if (rP[k] === undefined) rP[k] = kept[k];
        for (const k of outs) {
          let v = rP[k];
          if (['bc', 'de', 'hl'].includes(k)) v = rP[k[0]] << 8 | rP[k[1]];
          const g = gRegs[k];
          if (v === undefined || (typeof g === 'boolean' ? !!v !== g : (v & 0xFFFF) !== (g & 0xFFFF))) diffs.push('register ' + k + ': game ' + g + ' port ' + v);
        }
      }
    }
    if (diffs.length) {
      fails++;
      if (shown++ < (o.show || 3)) {
        console.log('  x case ' + k + ' (' + c.state + ', sp ' + hex(c.sp) + ', regs ' + ['a', 'f', 'b', 'c', 'd', 'e', 'h', 'l'].map(r => r + '=' + (c.regs[r] || 0).toString(16)).join(' ') + '):');
        for (const d of diffs) console.log('      ' + d);
      }
    }
  }
  console.log((fails ? 'FAIL ' : 'ok   ') + o.name + ': ' + (n - fails) + '/' + n + ' cases identical' + (n ? '' : ' (no cases: the sessions never called it)'));
  return { fails, cases: n };
}

const results = [];
const run = (f, o) => { const r = f(o); results.push([o.name || hex(o.entry), r]); return r; };
const C = o => run(check, o);
const S = o => run(checkStack, o);

// ---- the moments of play ---------------------------------------------------------------------
prefetch(['walk_fast', 'walk_slowly', 'click', 'buzz', 'sweep', 'pellet_sound', 'knocked_sound', 'hit_sound', 'jump_sound',
  'shield_sound', 'teach_lesson', 'lesson_eric_absent', 'lesson_hit_me', 'lesson_board_check', 'lesson_board',
  'lesson_questions_or_reading', 'lesson_questions', 'eric_firing', 'eric_action_done', 'eric_seen_misbehaving', 'key_fire',
  'eric_start_action', 'key_hit', 'key_jump', 'eric_hitting', 'screen_attr_of', 'bubble_tail', 'eric_jump_up', 'eric_jumping',
  'eric_on_a_boy', 'eric_on_a_boy_count', 'lying_boy_at', 'read_eric_key', 'key_write', 'eric_arm_up', 'eric_writing',
  'birth_year_check', 'jump_reach', 'wait_for_u', 'cmd_catch_eric', 'catching_eric', 'cmd_two_thousand_lines', 'cmd_tell_story',
  'creak_check_due', 'lesson_id', 'creak_question', 'teacher_down_letter', 'print_lesson_box', 'print_box_text', 'expel_check',
  'within_reach', 'stop_clock', 'board_by_eric', 'cmd_loop_list', 'mumps_touch', 'random',
  0xF30B, 0xF311, 0xF334, 0xF34C, 0xF38C, 0xF3A7, 0xF3B7, 0xF3C4, 0xF3D1, 0xF3DD, 0xF3F3, 0xF404, 0xF419, 0xF41D,
  0xF53B, 0xF562, 0xF5BF, 0xF7E6, 0xF825, 0xF837]);
const MENUS = { states: 'p00030', play: 'menus', passes: 200, per: 40 };
// a character's command-list pointer ($75) put back at its list's start ($77), so that end_command
// reads a command there: a random moment may leave it on a command's parameters;
// end_command works on the character being moved (next_character, $7FFD), not on H: that is set to H.
// A command that says something resumes at its own page ($64, which the dispatch sets) and the low
// byte say_message stores at $63: inCommand sets $64 to the command's page
const inCommand = (c, h, page) => { c.M[h << 8 | 0x64] = page; c.M[0x7FFD] = h; };
const atListStart = (c, h) => {
  c.M[h << 8 | 0x75] = c.M[h << 8 | 0x77]; c.M[h << 8 | 0x76] = c.M[h << 8 | 0x78]; c.M[0x7FFD] = h;
};
const LESSON = { states: 'demo', play: 'still', passes: 150, per: 8 };
prefetch(['teach_lesson', 'lesson_eric_absent', 'lesson_hit_me', 'lesson_board_check', 'lesson_board',
  'lesson_questions_or_reading', 'lesson_questions', 0xF30B, 0xF311, 0xF334, 0xF34C, 0xF38C, 0xF3A7, 0xF3B7, 0xF3C4, 0xF3D1,
  0xF3DD, 0xF3F3, 0xF404, 0xF419, 0xF41D, 'creak_question', 'birth_year_check', 'board_by_eric', 'creak_check_due',
  'print_lesson_box', 'print_box_text', 'lesson_id', 'eric_writing', 'eric_arm_up'], LESSON);
prefetch(['shift_text_line', 'text_into_line', 'cast_sprite_page', 'print_centred', 'cast_name_offset', 'cast_show_member',
  'cast_set_page', 'cast_show_name', 'clear_text_line', 'cast_state', 'render_centred', 'cast_walk_on', 'print_press_c',
  'print_at_50A0', 'cast_place', 'cast_step', 'cast_walk', 'buzz'], MENUS);
const START = { states: 'demo', play: 'menus', passes: 300, most: 6 };
// the demonstration, a key pressed: its end
const DEMO = { states: 'demo', play: 'menus', passes: 60 };
prefetch(['demo_interrupted', 'end_speech'], DEMO);
prefetch(['demo_interrupted', 'end_speech', 'next_phase', 'new_combination', 'unflash_shields', 'play_term_tune', 'play_tune'], START);

// a case from a moment of play changed by the setup: the registers s
const withRegs = s => (c, rnd) => { Object.assign(c.regs, typeof s === 'function' ? s(c, rnd) : s); };
const split = (hi, lo) => ({ [hi[0]]: lo >> 8 & 255, [hi[1]]: lo & 255 });

// ---- walking speeds, the demonstration's end, tunes ------------------------------------------------
C({ name: 'walk_fast', outs: ['l'] });
C({ name: 'walk_slowly', outs: ['l'] });
S(Object.assign({ name: 'demo_interrupted', restarts: [0x691A] }, START));
S(Object.assign({ name: 'demo_interrupted', restarts: [0x691A] }, DEMO));
// the tunes: from moments a routine called often, with the registers set
const TUNES = [0x7E61, 0x7EB2, 0x7EBE];
const TUNE_OUTS = ['a', 'b', 'c', 'd', 'e', 'hl', 'zf', 'cf'];
C({ name: 'play_tune', from: 'random', outs: TUNE_OUTS, timed: true, cases: 9,
  setup: withRegs((c, rnd) => Object.assign(split('hl', TUNES[rnd(3)]), { d: rnd(4) ? 0 : rnd(256), e: rnd(256), b: rnd(256), c: rnd(256) })) });
// a tune of a byte or two of every kind: no pause, a length of 0, an empty tune
C({ name: 'play_tune', from: 'random', outs: TUNE_OUTS, timed: true, cases: 12,
  setup: (c, rnd) => {
    const t = 0x5B00, n = 1 + rnd(3);
    for (let i = 0; i < n; i++) c.M[t + i] = rnd(3) ? rnd(256) & 0x3E | (rnd(4) ? 0x30 : 0) : rnd(256);
    c.M[t + n] = 0;
    if (!rnd(6)) c.M[t] = 0;
    Object.assign(c.regs, { h: 0x5B, l: 0, d: rnd(8) ? 0 : 1, e: rnd(256), b: rnd(256), c: rnd(256) });
  } });
C({ name: 'play_opening_tune', from: 'random', outs: TUNE_OUTS, timed: true, cases: 2 });
C({ name: 'play_term_tune', from: 'random', outs: TUNE_OUTS, timed: true, cases: 2 });
C({ name: 'play_shields_tune', from: 'random', outs: TUNE_OUTS, timed: true, cases: 2 });
C({ name: 'play_au_clair', from: 'random', outs: TUNE_OUTS, timed: true, cases: 2 });
C(Object.assign({ name: 'end_speech', outs: ['hl'] }, START));
C(Object.assign({ name: 'end_speech', outs: ['hl'] }, DEMO));
C({ name: 'end_speech', from: 'random', outs: ['hl'], cases: 40, setup: (c, rnd) => { if (rnd(2)) c.M[0x7F65] = 0; } });

// ---- the cast screen's helpers -----------------------------------------------------------------
C(Object.assign({ name: 'shift_text_line', outs: ['a', 'cf', 'bc_', 'hl_'], cases: 60 }, MENUS));
C(Object.assign({ name: 'text_into_line', outs: ['a', 'b', 'c', 'de', 'hl', 'zf'], cases: 60 }, MENUS));
C(Object.assign({ name: 'cast_sprite_page', outs: ['a', 'hl', 'de', 'cf'] }, MENUS));
C(Object.assign({ name: 'print_centred', outs: ['a', 'bc', 'de', 'hl'], cases: 60 }, MENUS));
C(Object.assign({ name: 'cast_name_offset', outs: ['a', 'c', 'l'] }, MENUS));
C(Object.assign({ name: 'cast_show_member', outs: ['hl', 'bc'] }, MENUS));
C(Object.assign({ name: 'cast_set_page', outs: ['hl', 'de'] }, MENUS));
S(Object.assign({ name: 'cast_show_name', depths: [2], depthOf: () => 2, outs: ['hl', 'bc'] }, MENUS));
C(Object.assign({ name: 'clear_text_line', outs: ['a', 'b', 'c', 'de', 'hl'], cases: 60 }, MENUS));
S(Object.assign({ name: 'cast_state', depths: [2], depthOf: () => 2, outs: ['bc'] }, MENUS));
C(Object.assign({ name: 'render_centred', outs: ['a', 'b', 'c', 'de', 'hl'], cases: 60 }, MENUS));
S(Object.assign({ name: 'cast_walk_on', depths: [2], depthOf: () => 2, outs: ['bc'] }, MENUS));
C(Object.assign({ name: 'print_press_c', outs: [] }, MENUS));
C(Object.assign({ name: 'print_at_50A0', outs: [] }, MENUS));
C(Object.assign({ name: 'cast_place', outs: ['hl'] }, MENUS));
C(Object.assign({ name: 'cast_step', outs: ['b'] }, MENUS));
C(Object.assign({ name: 'cast_walk', outs: ['b', 'c'] }, MENUS));

// ---- sound effects -------------------------------------------------------------------------------
C({ name: 'buzz', outs: ['a', 'bc'], timed: true });
C(Object.assign({ name: 'buzz', outs: ['a', 'bc'], timed: true }, MENUS));
C({ name: 'click', outs: ['a', 'bc'], timed: true });
C({ name: 'sweep', outs: ['a', 'b', 'de', 'hl', 'cf'], timed: true });
C({ name: 'sweep', from: 'random', outs: ['a', 'b', 'de', 'hl', 'cf'], timed: true, cases: 30,
  setup: withRegs((c, rnd) => ({ a: rnd(256), h: rnd(256), l: rnd(256), d: rnd(256), e: rnd(256) })) });
C({ name: 'pellet_sound', outs: ['a', 'b', 'de', 'hl'], timed: true });
C({ name: 'knocked_sound', outs: ['a', 'b', 'de', 'hl'], timed: true });
C({ name: 'knocked_sound', from: 'random', outs: ['a', 'b', 'de', 'hl'], timed: true, cases: 36, setup: withRegs((c, rnd) => ({ a: rnd(2) ? 0x27 : rnd(256) })) });
C({ name: 'shield_sound', outs: ['a', 'b', 'c', 'de', 'hl'], timed: true });
C({ name: 'shield_sound', from: 'random', outs: ['a', 'b', 'c', 'de', 'hl'], timed: true, cases: 12 });
C({ name: 'hit_sound', outs: ['a'], timed: true });
C({ name: 'jump_sound', outs: ['a'], timed: true });

// ---- the lesson -----------------------------------------------------------------------------------
const LESSONS = ['teach_lesson', 'lesson_eric_absent', 'lesson_hit_me', 'lesson_board_check', 'lesson_board',
  'lesson_questions_or_reading', 'lesson_questions'];
const RESUMES = [0xF30B, 0xF311, 0xF334, 0xF34C, 0xF38C, 0xF3A7, 0xF3B7, 0xF3C4, 0xF3D1, 0xF3DD, 0xF3F3, 0xF404, 0xF419, 0xF41D];
for (const name of LESSONS) { C({ name, outs: [] }); C(Object.assign({ name, outs: [] }, LESSON)); }
for (const entry of RESUMES) { C({ entry, outs: [] }); C(Object.assign({ entry, outs: [] }, LESSON)); }
// every part of the lesson from a moment a teacher teaches, with Einstein seated or not, Eric in
// the room or not, and what is written on the boards
const lessonSetup = (c, rnd) => {
  c.M[0xA960] = rnd(3) ? 0x15 : 0x14;
  if (rnd(2)) { c.M[0xAC61] = 0xA9; c.M[0xAC62] = rnd(0x60); }
  for (const id of [0xED, 0xEF, 0xF1]) c.M[0x7F00 | id] = [0, 0xA7, 0xA8, 0xAC, 0x98][rnd(5)];
  c.M[0x7FC8] = rnd(256);
};
for (const name of LESSONS) C(Object.assign({ name, outs: [], from: 'teach_lesson', cases: 40, setup: lessonSetup }, LESSON));
for (const entry of RESUMES) C(Object.assign({ entry, outs: [], from: 'teach_lesson', cases: 40, setup: lessonSetup }, LESSON));

// ---- Eric's actions --------------------------------------------------------------------------------
C({ name: 'eric_firing', outs: [] });
C({ name: 'eric_action_done', outs: [] });
C({ name: 'eric_seen_misbehaving', outs: ['cf'] });
C({ name: 'key_fire', outs: [] });
C({ name: 'eric_start_action', outs: [] });
C({ name: 'key_hit', outs: [] });
C({ name: 'key_jump', outs: [] });
C({ name: 'eric_hitting', outs: [] });
C({ name: 'screen_attr_of', outs: ['hl', 'cf'] });
C({ name: 'screen_attr_of', from: 'random', outs: ['a', 'hl', 'cf'], cases: 200, setup: withRegs((c, rnd) => ({ d: 0x98 + rnd(24), e: rnd(256) })) });
C({ name: 'set_and_print_score', from: 'random', outs: [], cases: 30, setup: withRegs((c, rnd) => ({ h: rnd(40), l: rnd(256) })) });
C({ name: 'bubble_tail', outs: ['a', 'de'] });
C({ name: 'bubble_tail', from: 'random', outs: ['a', 'de'], cases: 40, setup: withRegs((c, rnd) => ({ e: rnd(256) })) });
C({ name: 'eric_jump_up', outs: [] });
C({ name: 'eric_jumping', outs: [] });
C({ entry: 0xF53B, outs: [] });
C({ entry: 0xF562, outs: [] });
C({ name: 'eric_on_a_boy', outs: [] });
C({ name: 'eric_on_a_boy_count', outs: [] });
// a boy lying under Eric at the count 6, and the counts of a jump from him
C({ name: 'eric_jumping', from: 'eric_jumping', outs: [], cases: 60, setup: (c, rnd) => {
  const b = 0x98 + rnd(11), p = b << 8;
  c.M[p | 0x61] = (c.M[0xAC61] + 1) & 255; c.M[p | 0x62] = (c.M[0xAC62] + rnd(3) - 1) & 255; c.M[p | 0x60] = c.M[p | 0x60] & 0xF0 | 7;
  c.M[0x7FF6] = [7, 0x81, 0x87, 0x8E, 0x8F, 0x84, 0x8D, 0x8A, 0x91][rnd(9)];
  c.keys = [[], [lib.KEY.J], [lib.KEY.O], [lib.KEY.P]][rnd(4)];
  c.M[0x5C3B] |= 0x20; c.M[0x5C08] = [0x6A, 0x6F, 0x70, 0x4A, 0x20][rnd(5)];
} });
C({ name: 'lying_boy_at', outs: ['a', 'b', 'c', 'e', 'hl', 'cf'] });
C({ entry: 0xF5BF, outs: ['a', 'b', 'hl', 'cf'] });
C({ entry: 0xF57C, from: 'eric_on_a_boy_count', outs: [], cases: 40, setup: withRegs({ a: 0, f: 0x40 }) });
S({ name: 'read_eric_key', outs: ['a', 'zf'], restarts: [0x691A] });
S(Object.assign({ name: 'read_eric_key', outs: ['a', 'zf'], restarts: [0x691A] }, START));
C({ name: 'key_write', outs: [] });
C({ name: 'key_write', from: 'key_write', outs: [], cases: 60, setup: (c, rnd) => {
  const [row, col] = [[0x9B, 0x2C + rnd(4)], [0xA2, 0x1C + rnd(4)], [0xA2, 0x2B + rnd(4)], [0xA9, 0x20], [0x9B, 0x2B + rnd(6)]][rnd(5)];
  c.M[0xAC61] = row; c.M[0xAC62] = col; c.M[0x7FFB] &= 0x7F; Object.assign(c.regs, { d: row, e: col });
} });
C({ name: 'eric_arm_up', outs: [] });
C({ name: 'eric_arm_up', from: 'random', outs: [], cases: 40 });
C({ name: 'eric_writing', outs: [] });
C(Object.assign({ name: 'eric_writing', outs: [] }, LESSON));
// Eric at a board with its record part filled, a key or Enter
C({ name: 'eric_writing', from: 'read_eric_key', outs: [], cases: 60, setup: (c, rnd) => {
  const [row, col] = [[0x9B, 0x2C + rnd(4)], [0xA2, 0x1C + rnd(4)], [0xA2, 0x2B + rnd(4)]][rnd(3)];
  c.M[0xAC61] = row; c.M[0xAC62] = col; c.M[0x7FFB] |= 0x20;
  for (let i = 0; i < 18; i++) c.M[0x7FA8 + i] = rnd(3) ? 0x80 | rnd(128) : rnd(128);
  Object.assign(c.regs, { a: rnd(5) ? 0x20 + rnd(96) : 0x0D, h: 0x7F, l: 0xFB });
} });
C({ name: 'birth_year_check', outs: ['bc', 'h'] });
C(Object.assign({ name: 'birth_year_check', outs: ['bc', 'h'] }, LESSON));
// Mr Creak at a board Eric wrote on, in phase 1 or 2, the year on it or not
C({ name: 'birth_year_check', from: 'random', outs: ['bc', 'h'], cases: 60, setup: (c, rnd) => {
  const h = rnd(4) ? 0xA6 : 0xA3 + rnd(3); c.regs.h = h; c.M[0x7FEA] = rnd(4);
  const [row, col] = [[0x9B, 0x20 + rnd(0x40)], [0xA2, rnd(0x50)], [0xA9, rnd(0x50)]][rnd(3)];
  c.M[h << 8 | 0x61] = row; c.M[h << 8 | 0x62] = col;
  for (const id of [0xED, 0xEF, 0xF1]) c.M[0x7F00 | id] = rnd(2) ? 0xAC : 0xA8;
  for (let i = 0; i < 4; i++) c.M[0x7F9B + i] = 0x30 + rnd(10);
  for (let b = 0; b < 3; b++) for (let i = 0; i < 4; i++) c.M[0x7FA8 + 6 * b + i] = rnd(3) ? c.M[0x7F9B + i] : 0x30 + rnd(10);
} });
C({ name: 'end_message', from: 'random', outs: ['bc', 'a', 'zf'], cases: 40, setup: withRegs((c, rnd) => ({ h: 0xA1 + rnd(6) })) });
C({ name: 'unflash_shields', from: 'random', outs: [], cases: 40 });
C({ name: 'jump_reach', outs: [] });
// the safe in phase 2, with Eric's boards written in the combination or not
C({ name: 'jump_reach', from: 'jump_reach', outs: [], cases: 40, setup: (c, rnd) => {
  c.M[0x7FEA] = 2; Object.assign(c.regs, { d: rnd(4) ? 0xA1 : 0xA0, e: rnd(4) ? 0x0A : 0x0B });
  for (let i = 0; i < 4; i++) c.M[0x7F9F + i] = 0x41 + rnd(26);
  for (let b = 0; b < 3; b++) {
    c.M[0x7FED + 2 * b] = rnd(2) ? 0xAC : 0xA7;
    for (let i = 0; i < 4; i++) c.M[0x7FA8 + 6 * b + i] = rnd(3) ? c.M[0x7F9F + i] | (rnd(2) ? 0x20 : 0) : 0x41 + rnd(26);
  }
} });
C({ name: 'wait_for_u', outs: [] });
C({ name: 'wait_for_u', from: 'random', outs: [], cases: 30, setup: (c, rnd) => {
  c.M[0x7FCB] |= rnd(4) ? 1 : 0; c.M[0x7FFB] |= 8; c.M[0x5C3B] |= 0x20; c.M[0x5C08] = [0x75, 0x55, 0x61][rnd(3)];
} });
C({ name: 'cmd_catch_eric', outs: [] });
C({ name: 'cmd_catch_eric', from: 'random', outs: [], cases: 40, setup: (c, rnd) => { c.regs.h = 0xA3 + rnd(4); } });
C({ name: 'catching_eric', outs: [] });
// a catcher near Eric or not, on his floor or not, Eric free or not, and the chase's own marker $FB
C({ name: 'catching_eric', from: 'random', outs: [], cases: 60, setup: (c, rnd) => {
  const h = rnd(3) ? 0xA3 : 0xA4 + rnd(3); c.regs.h = h; atListStart(c, h);
  const rows = [0x9B, 0xA2, 0xA9];
  const er = rows[rnd(3)], ec = 0x10 + rnd(0x50);
  c.M[0xAC61] = er; c.M[0xAC62] = ec;
  c.M[h << 8 | 0x61] = rnd(2) ? er : rnd(2) ? rows[rnd(3)] : er - 3 + rnd(7);
  c.M[h << 8 | 0x62] = rnd(2) ? ec - 4 + rnd(9) : 0x10 + rnd(0x50);
  c.M[h << 8 | 0x69] = rnd(5) ? 0xA0 : 0xFB;
  c.M[0x7FFB] = rnd(2) ? c.M[0x7FFB] & 0x80 : rnd(256);
} });
C({ name: 'cmd_two_thousand_lines', outs: [] });
C({ name: 'cmd_two_thousand_lines', from: 'random', outs: [], cases: 40, setup: (c, rnd) => { c.regs.h = 0xA3; c.regs.l = 0x7A; inCommand(c, 0xA3, 0xF7); } });
C({ entry: 0xF7E6, outs: [] });
C({ entry: 0xF7E6, from: 'random', outs: [], cases: 30, setup: (c, rnd) => {
  c.regs.h = 0xA3; atListStart(c, 0xA3); const n = rnd(800); c.M[0x7FC6] = n & 255; c.M[0x7FC7] = n >> 8; // lines below 800 (8000 on screen): with up to
  // $4FF some cases ran the game's own code into the ROM at $3D00; expel_check acts at 1000 anyway
} });
C({ name: 'cmd_tell_story', outs: [] });
C({ entry: 0xF825, outs: [] });
C({ entry: 0xF837, outs: [] });
// which story ($A478 at $FA, Mr Wacker's place $A375), and the count at $68 when the story is told again
const storySetup = (c, rnd) => {
  const h = 0xA7 + rnd(4); c.regs.h = h; atListStart(c, h); inCommand(c, h, 0xF8);
  c.M[0xA478] = rnd(2) ? 0xFA : rnd(256); c.M[0xA375] = rnd(0x80);
  c.M[h << 8 | 0x68] = 1 + rnd(3); c.M[0x7FFB] ^= rnd(2) ? 8 : 0;
};
C({ name: 'cmd_tell_story', from: 'random', outs: [], cases: 30, setup: storySetup });
C({ entry: 0xF825, from: 'random', outs: [], cases: 40, setup: storySetup });
C({ entry: 0xF837, from: 'random', outs: [], cases: 30, setup: storySetup });
C(Object.assign({ name: 'new_combination', outs: [] }, START));
C({ name: 'new_combination', from: 'random', outs: [], cases: 30, setup: withRegs({ a: 0 }) });
C(Object.assign({ name: 'next_phase', outs: ['hl'] }, START));
C({ name: 'next_phase', from: 'random', outs: ['hl'], cases: 20, setup: (c, rnd) => { c.M[0x7FEA] = [0, 1, 2, 3][rnd(4)]; } });
C({ name: 'creak_check_due', outs: ['bc', 'cf'] });
C({ name: 'creak_check_due', from: 'random', outs: ['bc', 'cf'], cases: 30, setup: (c, rnd) => { c.regs.h = 0xA3 + rnd(4); c.M[0x7FEA] = rnd(5); } });
C({ name: 'lesson_id', outs: ['a', 'd'] });
C(Object.assign({ name: 'lesson_id', outs: ['a', 'd'] }, LESSON));
C({ name: 'lesson_id', from: 'random', outs: ['a', 'd'], cases: 60, setup: (c, rnd) => { c.regs.e = rnd(64); c.M[0x7FEA] = rnd(2); } });
// creak_question's { up: true } is honoured by its caller, ask_question, which goes on at $7AC9
// with the HL it pushed (the teacher's page in H) and DE
const creakAfter = (P, r, c) => (r.up ? P.jump(0x7AC9, Object.assign({}, r, { h: c.M[c.sp + 3], l: c.M[c.sp + 2], hl: undefined })) : r);
const CREAK = { depths: [1, 3], depthOf: r => (r.up ? 3 : 1), outs: ['a', 'b', 'hl', 'zf'], after: creakAfter };
S(Object.assign({ name: 'creak_question' }, CREAK));
S(Object.assign({ name: 'creak_question' }, CREAK, LESSON));
// the stack ask_question leaves: the return to $7A97 and the HL it pushed at $7A32
S(Object.assign({ name: 'creak_question', from: 'random', cases: 60, setup: (c, rnd) => {
  const h = 0xA3 + rnd(4);
  c.sp -= 4; c.M[c.sp] = 0x97; c.M[c.sp + 1] = 0x7A; c.M[c.sp + 2] = rnd(256); c.M[c.sp + 3] = h;
  c.M[0x7FEA] = rnd(4); c.M[0x7FDA] = rnd(3) ? 0 : 1;
  Object.assign(c.regs, { a: rnd(3) ? 2 : rnd(4), h });
} }, CREAK));
S({ name: 'teacher_down_letter', depths: [1, 2], outs: ['a', 'zf', 'cf'] });
S({ name: 'teacher_down_letter', from: 'teacher_down_letter', depths: [1, 2], outs: ['a', 'zf', 'cf'], cases: 40,
  setup: (c, rnd) => { c.M[0x7FEA] = rnd(2) ? 2 : rnd(4); c.regs.a = [9, 0x12, 0x12, 0x10][rnd(4)]; c.regs.h = 0xA2 + rnd(6); } });
C({ name: 'show_letter', from: 'random', outs: [], cases: 30, setup: (c, rnd) => {
  const h = 0xA3 + rnd(3); c.regs.h = h; c.M[h << 8 | 0x61] = [0x9B, 0xA2, 0xA9][rnd(3)]; c.M[h << 8 | 0x62] = c.M[0x7F00] + rnd(32);
} });
C({ name: 'print_lesson_box', outs: [] });
C({ name: 'print_lesson_box', from: 'random', outs: [], cases: 30, setup: (c, rnd) => { c.M[0x7FEA] = rnd(4); } });
C(Object.assign({ name: 'print_lesson_box', outs: [] }, LESSON));
C({ name: 'print_box_text', outs: [] });
C(Object.assign({ name: 'print_box_text', outs: [] }, LESSON));
C({ name: 'print_box_text', from: 'random', outs: [], cases: 30, setup: withRegs({ h: 0xFE, l: 0xE0 }) });
C({ name: 'expel_check', outs: ['a', 'cf', 'zf', 'hl'] });
C({ name: 'expel_check', from: 'random', outs: ['a', 'cf', 'zf', 'hl'], cases: 30, setup: (c, rnd) => { c.M[0x7FC7] = rnd(6); c.M[0x7FC6] = rnd(256); } });
// Mr Wacker on screen speaks, and the command resumes at $F9FC a later move; off screen the bubble
// gives up at once, the command resumes at once and the game ends ($6908)
C({ name: 'cmd_game_over', from: 'random', outs: [], cases: 20, setup: (c, rnd) => { c.regs.h = 0xA3 + rnd(2); } });
S({ name: 'cmd_game_over', from: 'random', restarts: [0x6908], cases: 30, setup: (c, rnd) => { c.regs.h = 0xA3 + rnd(2); inCommand(c, c.regs.h, 0xF9); } });
S({ entry: 0xF9F6, from: 'random', restarts: [0x6908], cases: 30, setup: (c, rnd) => { c.regs.h = 0xA3 + rnd(2); c.regs.a = 0xC9; inCommand(c, c.regs.h, 0xF9); } });
S({ entry: 0xF9FC, from: 'random', restarts: [0x6908], cases: 30 });
C({ name: 'within_reach', outs: ['zf'] });
// as catching_eric calls it: A the catcher's row, D Eric's floor, Z when they are the same
C({ name: 'within_reach', from: 'random', outs: ['zf'], cases: 60, setup: (c, rnd) => {
  const rows = [0x9B, 0xA2, 0xA9], h = 0xA3 + rnd(4), d = rows[rnd(3)];
  const a = rnd(2) ? d - 5 + rnd(11) : rnd(3) ? rows[rnd(3)] : rnd(256);
  c.M[h << 8 | 0x61] = a;
  Object.assign(c.regs, { h, l: 0x61, a, d, f: (c.regs.f & ~0x40) | (a === d ? 0x40 : 0) });
} });
C({ name: 'stop_clock', outs: [] });
C({ name: 'stop_clock', from: 'random', outs: [], cases: 40, setup: (c, rnd) => { c.regs.a = rnd(256); c.regs.h = 0xA3 + rnd(10); } });
C({ name: 'board_by_eric', outs: ['zf', 'e'] });
C(Object.assign({ name: 'board_by_eric', outs: ['zf', 'e'] }, LESSON));
// a character on any floor, at any column, the boards written by anyone
C({ name: 'board_by_eric', from: 'random', outs: ['zf', 'e'], cases: 60, setup: (c, rnd) => {
  const h = 0xA3 + rnd(10); c.regs.h = h;
  c.M[h << 8 | 0x61] = [0x9B, 0xA2, 0xA9][rnd(3)]; c.M[h << 8 | 0x62] = rnd(0x60);
  for (const id of [0xED, 0xEF, 0xF1]) c.M[0x7F00 | id] = [0, 0xA3, 0xA6, 0xAC][rnd(4)];
} });
C({ name: 'cmd_loop_list', outs: [] });
// the list that ends with it, $FAFF (the mumps playtime's): its pointer anywhere in page $FB
C({ name: 'cmd_loop_list', from: 'random', outs: [], cases: 40, setup: (c, rnd) => {
  const h = 0xA3 + rnd(9); c.regs.h = h; c.M[h << 8 | 0x75] = 1 + rnd(8); c.M[h << 8 | 0x76] = 0xFB; c.M[0x7FFD] = h;
} });
C({ name: 'mumps_touch', outs: [] });
C({ name: 'mumps_touch', from: 'random', outs: [], cases: 40, setup: (c, rnd) => {
  c.regs.h = 0xA8; c.M[0x7FCB] |= rnd(4) ? 0x10 : 0; if (rnd(2)) { c.M[0xA861] = c.M[0xAC61]; c.M[0xA862] = c.M[0xAC62]; }
} });

// ---- what was checked ------------------------------------------------------------------------------
const P = require('./port.js').loadPort().makePort(new Uint8Array(65536), {}, { only: ['eric'] });
const mine = Object.values(P.CODE);
const seen = new Map();
for (const [name, r] of results) seen.set(name, (seen.get(name) || 0) + r.cases);
const none = mine.filter(n => !seen.get(n) && !seen.get(hex(Object.keys(P.CODE).find(a => P.CODE[a] === n))));
const fails = results.reduce((s, [, r]) => s + r.fails, 0);
console.log('\n' + mine.length + ' routines in the group; ' + results.length + ' checks, ' + fails + ' failing cases' +
  (none.length ? '; no cases for ' + none.join(', ') : ''));
if (fails) process.exitCode = 1;
