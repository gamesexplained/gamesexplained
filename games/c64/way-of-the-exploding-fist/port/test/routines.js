'use strict';
// Routines of the port alone against the game's own (kit/cpu/cpu6502.js, cpu.call), on moments of
// play made here on the kit's C64 with the bytes each reads changed at random: the cases that
// lockstep sessions seldom or never reach (a score going round, every place in the high-score table,
// every key, every plan and level of the computer, a voice that stops). Memory, colour RAM and what
// was written to the video chip, the SID and CIA 1 are compared after each.
//   node port/test/routines.js [cases each, default 3000]
const path = require('path');
const lib = require('./lib.js');
const { CPU } = require(path.join(lib.REPO, 'kit/cpu/cpu6502.js'));
const { PortChips } = require(path.join(lib.REPO, 'kit/c64/lockstep.js'));
const { loadPort } = require('./port.js');
const F = loadPort(), { N } = lib;
const CASES = +(process.argv[2] || 3000);
const L = require('../../listing.json');
const LABEL = new Map(L.index.map(i => [i.n, i.a]));

const moments = [];
for (const kind of ['idle', 'one', 'two']) {
  const m = lib.boot(), play = lib.player(kind, 3), v = lib.view(m);
  for (let f = 0; f < 3000; f++) { play(v); m.runFrames(1); if (f > 100 && f % 100 === 0) moments.push({ ram: m.ram.slice(), vic: m.vic.slice(), colour: m.colour.slice(), sidw: m.sidw.slice() }); }
}
const chips = (s, input) => {
  const c = new PortChips();
  c.vic.set(s.vic); c.colour.set(s.colour); c.sidw.set(s.sidw);
  c.game = { keys: input.keys, joy: input.joy, joy1: input.joy1, cpu: { cycles: 0 } };
  return c;
};
const r = lib.rng(4242);
const some = a => a[r(a.length)];
const digits = (M, x) => { for (let i = 0; i < 6; i++) M[0xCC28 + x + i] = some([0x20, 0x30 + r(10), 0x39, 0x39]); };
const table = M => {                                        // five scores in order, with equal ones
  let s = 999999; for (let i = 0; i < 5; i++) { s = r(4) ? r(s + 1) : s; const t = r(5) ? String(s).padStart(6, ' ') : '     0'; for (let k = 0; k < 6; k++) M[N.hiscore_scores + 6 * i + k] = t.charCodeAt(k); if (t === '     0') s = 0; }
  if (r(2)) { const i = r(5); for (let k = 0; k < 6; k++) M[0xCC31 + k] = M[N.hiscore_scores + 6 * i + k]; } else digits(M, 9);
  M[N.hiscore_rank] = r(11);
};
const fight = (M, x) => {
  M[N.opponent] = 1 - x;
  for (const f of [0, 1]) {
    M[N.fighter_move + f] = some([1, 2, 3, 4, 5, 6, 7, 8, 9, 0x0A, 0x0B, 0x0C, 0x0D, 0x0E, 0x0F, 0x10, 0x11, 0x12, 0x13, 0x14, 0x15, 0x18]);
    M[N.fighter_x + f] = 0x0C + r(0x8A); M[N.fighter_facing + f] = r(2); M[N.fighter_frame + f] = r(0x3B);
    M[N.anim_reverse + f] = r(5) ? 0 : 1; M[N.move_hold + f] = r(4) ? 0 : 1; M[N.hit_state + f] = r(6) ? 0 : some([0x16, 0x1A, 0x1B]);
    M[N.fighter_level + f] = r(12); M[N.anim_new_step + f] = r(2); M[N.anim_ended + f] = r(2);
    M[N.move_request + f] = some([1, 2, 3, 4, 5, 6, 7, 8, 9, 0x0A, 0x0B, 0x0C, 0x0D, 0x0E, 0x0F, 0x10, 0x11, 0x16, 0x1A, 0x1B]);
    M[N.reaction_delay + f] = r(9); M[N.anim_loaded + f] = r(0x1C);
  }
  if (r(3) === 0) M[N.fighter_x + 1] = M[N.fighter_x] + r(60) - 30;
  M[N.players_minus_one] = r(2); M[N.random_state] = 1 + r(255);
};
const ai = (M, x) => {
  fight(M, x); M[N.fighter_level + x] = r(12);
  for (const a of [N.ai_forced_wait, N.ai_hold_timer, N.ai_walk_timer, N.ai_close_timer, N.ai_react_timer]) M[a + x] = some([0, 1, 1, 2, 0x80, r(256)]);
  M[N.ai_plan + x] = r(3) ? 0 : 1 + r(9); M[N.ai_turning + x] = r(2);
  const l = r(12);
  M[N.ai_hold_mask] = M[N.ai_lvl_hold_mask + l]; M[N.ai_attack_spread] = M[N.ai_lvl_attack_spread + l]; M[N.ai_back_mask] = M[N.ai_lvl_back_choice + l];
  M[N.ai_defence_mask] = M[N.ai_lvl_defence + l]; M[N.ai_react_mask] = M[N.ai_lvl_react_delay + l]; M[N.fighter_distance] = r(256);
};
const X = f => M => { const x = r(2); f(M, x); return { x }; };
// name: what to change; it returns the registers the game's routine is called with, whose values
// args picks for the port's. ret compares what the port's returns with a register or flag.
const TESTS = {
  compare_scores: { set: M => { digits(M, 9); digits(M, 0x19); if (r(2)) M.copyWithin(0xCC41, 0xCC31, 0xCC36 + r(2)); return {}; }, ret: c => c.x },
  score_add_100: { set: M => { const x = some([9, 0x19]); digits(M, x); if (!r(4)) M.fill(0x39, 0xCC28 + x, 0xCC2E + x); return { x }; }, args: q => [q.x] },
  score_add_award: { set: M => { const x = some([9, 0x19]); digits(M, x); M[N.blow_value] = 1 + r(2); M[N.blow_value_f1] = 1 + r(2); M[N.scoring_move] = some([6, 7, 0x0A, 0x0B, 0x0C, 0x0D, 0x0E, 0x0F, 0x10, 0x11, 0x18]); return { x }; }, args: q => [q.x] },
  hiscore_update: { set: M => { digits(M, 9); digits(M, 0x19); for (let i = 0; i < 12; i++) M[N.hiscore_1p + i] = 0x30 + r(10); M[N.players_minus_one] = r(2); return { x: r(2) }; }, args: q => [q.x] },
  hiscore_insert: { set: M => { table(M); return {}; } },
  rank_text_draw: { set: M => { P16(M, N.text_ptr, 0xCCA0); M[N.rank_text_col] = r(2); return { x: r(11) }; }, args: q => [q.x] },
  add_yinyang: { set: X((M, x) => { M[N.halves + x] = r(4); M[N.blow_value + x] = 1 + r(2); }), args: q => [q.x], ret: c => !!c.c },
  bout_points_add: { set: X(M => { M[N.scoring_move] = r(0x19); M[N.blow_value] = 1 + r(2); }), args: q => [q.x] },
  bout_clock_tick: { set: M => { M[N.clock_frames] = 1 + r(2); M[0xCC3B] = some([0x20, 0x31, 0x32, 0x33]); M[0xCC3C] = 0x30 + r(10); M[N.clock_seconds] = 1 + r(3); return {}; } },
  panel_show_players: { set: M => { M[N.players_minus_one] = r(3); return {}; } },
  keyboard_scan: { set: () => ({}), ret: c => c.a },
  key_read_new: { set: M => { M[N.last_key] = some([0x40, 0x41, 0x0D, 0x20]); return {}; }, ret: c => c.a },
  key_read: { set: X(M => { M[N.fighter_facing] = r(2); M[N.fighter_facing_f1] = r(2); }), args: q => [q.x] },
  poll_function_keys: { set: M => { M[N.game_running] = r(2); M[N.last_key_row] = r(3) ? 0xFF : 0xFE; M[N.players_minus_one] = r(2); return {}; }, ret: c => c.a, skip: i => i.keys.has(lib.KEY.F5) },
  fighter_grade_blow: { set: X((M, x) => { fight(M, x); M[N.fighter_move + x] = some([6, 7, 0x0A, 0x0B, 0x0C, 0x0D, 0x0E, 0x0F, 0x10, 0x11, 0x18]); }), args: q => [q.x] },
  fighter_choose_move: { set: X(fight), args: q => [q.x] },
  fighter_anim_ended: { set: X(fight), args: q => [q.x] },
  fighter_auto_block: { set: X((M, x) => { fight(M, x); if (r(2)) M[N.move_request + x] = 3; }), args: q => [q.x] },
  ai_think: { set: X(ai), args: q => [q.x] },
  ai_choose_attack: { set: X((M, x) => { ai(M, x); if (r(2)) M[N.fighter_move + 1 - x] = some([0x13, 0x14]); }), args: q => [q.x] },
  ai_threat_in_range: { set: X((M, x) => { ai(M, x); M[N.fighter_move + 1 - x] = some([6, 7, 0x0A, 0x0B, 0x0C, 0x0D, 0x0E, 0x0F, 0x10, 0x11, 0x18]); }), args: q => [q.x] },
  ai_level_setup: { set: X(ai), args: q => [q.x] },
  ai_plan_level_choice: { set: X(ai), args: q => [q.x] },
  ai_plan_mixed: { set: X(ai), args: q => [q.x] },
  bull_round_bull_step: { set: M => {
    M[N.bull_state] = some([0, 1, 0x80]); M[N.fighter_x_f1] = some([0, 1, 2, 3, r(256)]); M[N.anim_request_f1] = 0x1C + r(4); M[N.anim_loaded_f1] = M[N.anim_request_f1];
    M[N.anim_timer + 1] = 1; M[N.anim_reverse_f1] = 0; M[N.fighter_facing_f1] = 0;
    const a = N.anim_list_table + 2 * M[N.anim_request_f1]; M[N.anim_length + 1] = M[a + 2] - M[a]; M[N.anim_offset + 1] = M[N.anim_length + 1] - (r(3) ? 4 : 8);
    M[N.anim_dx + 1] = 0; M[N.speech_state] = r(2) ? 0xFF : 0; M[N.hit_state] = r(3) ? 0 : 0x16; M[N.knockdown_result] = r(3) ? 0 : 0x16; digits(M, 9); return {};
  }, ret: c => !!c.a },
  music_play: { set: M => {
    M[N.song] = r(5); if (r(3)) M[N.music_current_song] = M[N.song] || 1;
    for (let v = 0; v < 3; v++) {
      M[N.music_tempo_counter + v] = 1 + r(2); M[N.music_note_timer + v] = 1 + r(2); M[N.music_release_flag + v] = r(2); M[N.music_note_flags + v] = r(4) << 6;
      M[N.music_slide_enable + v] = r(2); M[N.music_slide_rate_lo + v] = r(256); M[N.music_freq_hi + v] = r(256); M[N.music_note_octave + v] = r(8);
      M[N.music_repeat_counter + v] = r(3); M[N.music_lfo_value + v] = r(256); M[N.music_lfo_rate + v] = r(256); M[N.music_lfo_direction + v] = r(2) * 255;
    }
    M[N.music_filter_mod_source] = some([0, 1, 2, 3, 4, 0x80]); M[N.music_filter_mod_direction] = r(2); M[N.music_filter_mod_shift] = r(4);
    if (!r(3)) {                                            // a voice at a stop, or at a repeat
      const v = r(3), p = 0xC100 + 16 * v; M.set(some([[0], [3, 0, 2, 1, 0], [2, 2, 0]]), p);
      M[N.music_order_ptr_lo + v] = p & 255; M[N.music_order_ptr_hi + v] = p >> 8; M[N.music_order_index + v] = 0; M[N.music_pattern_start_flag + v] = 1; M[N.music_repeat_counter + v] = r(3); M[N.music_tempo_counter + v] = 1;
      M[p + 4] = 0;
    }
    return {};
  } },
};
function P16(M, a, v) { M[a] = v & 255; M[a + 1] = v >> 8; }

const hex = v => '$' + v.toString(16).toUpperCase();
let fails = 0;
for (const [name, t] of Object.entries(TESTS)) {
  let bad = 0, ran = 0;
  for (let n = 0; n < CASES && bad < 3; n++) {
    const s = some(moments), A = s.ram.slice(), input = { keys: new Set(), joy: r(32), joy1: 31 };
    for (let k = r(4); k > 0; k--) input.keys.add(r(64));
    const regs = t.set(A);
    if (t.skip && t.skip(input)) continue;
    ran++;
    const B = A.slice(), ca = chips(s, input), cb = chips(s, input);
    const cpu = new CPU(A, { port: { dir: 0x2F, data: 5 }, io: { read: a => ca.ioRead(a), write: (a, v) => ca.ioWrite(a, v) } });
    cpu.sp = 0xFF;
    const wr = (a, v) => cb.ioWrite(a & 0xFFFF, v & 255), rd = a => cb.ioRead(a & 0xFFFF);
    const P = F.makePort(B, { read: rd, write: wr, vicRead: q => rd(0xD000 | q), vicWrite: (q, v) => wr(0xD000 | q, v), sidRead: q => rd(0xD400 | q), sidWrite: (q, v) => wr(0xD400 | q, v),
      colourRead: i => cb.colour[i], colourWrite: (i, v) => wr(0xD800 | i, v), ciaRead: q => rd(0xDC00 | q), ciaWrite: (q, v) => wr(0xDC00 | q, v), cia2Read: q => rd(0xDD00 | q), cia2Write: (q, v) => wr(0xDD00 | q, v) });
    let out, err = null;
    try { cpu.call(LABEL.get(name), regs, { maxSteps: 1e6 }); out = P[name](...(t.args ? t.args(regs) : [])); } catch (e) { err = e; }
    const diffs = [];
    if (err) diffs.push(err.stack.split('\n').slice(0, 3).join(' '));
    for (let a = 2; a < 65536 && diffs.length < 8; a++) if ((a < 0x100 || a > 0x1FF) && A[a] !== B[a]) diffs.push(hex(a) + ' game ' + hex(A[a]) + ' port ' + hex(B[a]));
    for (const k of ['colour', 'vic', 'sidw']) for (let i = 0; i < ca[k].length; i++) if (ca[k][i] !== cb[k][i]) { diffs.push(k + ' ' + hex(i) + ' game ' + ca[k][i] + ' port ' + cb[k][i]); break; }
    if (t.ret && !err && (typeof t.ret(cpu) === 'boolean' ? !!out : out) !== t.ret(cpu)) diffs.push('returns ' + t.ret(cpu) + ', port ' + out);
    if (diffs.length) { bad++; console.log('FAIL ' + name + ' case ' + n + ' x=' + regs.x + ': ' + diffs.join(', ')); }
  }
  if (bad) fails++; else console.log('ok   ' + name + ', ' + ran + ' cases');
}
console.log(fails ? 'FAIL: ' + fails + ' routines' : 'ok: every routine as the game\'s');
process.exitCode = fails ? 1 : 0;
