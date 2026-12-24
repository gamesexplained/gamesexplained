'use strict';
// Routines of the port alone against the game's own (kit/cpu/cpu6502.js, cpu.call), on moments of play
// made here on the kit's C64 with the bytes each reads changed at random: the cases that lockstep
// sessions seldom or never reach (a slide no tune uses, a direction from every place on the map, a hit
// at its edge). Memory, colour RAM and what was written to the video chip and the SID are compared.
//   node port/test/routines.js [cases each, default 2000]
const path = require('path');
const lib = require('./lib.js');
const { CPU } = require(path.join(lib.REPO, 'kit/cpu/cpu6502.js'));
const { PortChips } = require(path.join(lib.REPO, 'kit/c64/lockstep.js'));
const { loadPort } = require('./port.js');
const F = loadPort(), { N } = lib;
const CASES = +(process.argv[2] || 2000);
const LABEL = new Map(require('../../listing.json').index.map(i => [i.n, i.a]));
const IGNORE = new Set([0x32BC, 0x2C35]);          // as test/lockstep.js

const moments = [];
for (const kind of ['idle', 'one', 'key4']) {
  const m = lib.boot(), play = lib.player(kind, 3), v = lib.view(m);
  for (let f = 0; f < 2600; f++) { play(v); m.runFrames(1); if (f > 400 && f % 60 === 0) moments.push({ ram: m.ram.slice(), vic: m.vic.slice(), colour: m.colour.slice(), sidw: m.sidw.slice() }); }
}
const r = lib.rng(4242), some = a => a[r(a.length)], bcd = () => r(10) << 4 | r(10), flag = () => r(2) * 255;
const VOICES = [0, 7, 14];
const place = M => { M[N.view_col] = r(256); M[N.view_row] = r(256); };
const level = M => {                               // a level of any type, its workers, gates and cells anywhere
  const n = r(128); for (let i = 0; i < 64; i++) M[N.lvl_types2 + i] = M[0xE000 + 64 * n + i];
  M[N.lvl_type] = 2 + r(9); M[N.lvl_flags] = r(256);
  for (let i = 0; i < 8; i++) {
    M[N.lvl_worker_cols + i] = some([1, 0x7C, 1 + r(0x7C)]); M[N.lvl_worker_rows + i] = some([1, 0x3D, 1 + r(0x3D)]); M[N.lvl_worker_dirs + i] = r(8);
    if (r(3) === 0) M[N.lvl_worker_types + i] = r(2) ? r(12) : 0x10 + r(4);
    M[N.gates + i] = flag(); M[N.gate_cols + i] = 1 + r(0x7C); M[N.gate_rows + i] = 1 + r(0x3D); M[N.gate_delays + i] = r(3);
    M[N.flyers + i] = flag(); M[N.flyer_cols + i] = r(128); M[N.flyer_rows + i] = r(64); M[N.flyer_dirs + i] = r(8); M[N.flyer_age + i] = 1 + r(2); M[N.flyer_turn_delay + i] = r(4);
    M[0xA000 + 64 * M[N.gate_cols + i] + M[N.gate_rows + i]] = some([0xBB, 0x19, 0]);
    M[N.worker_slow + i] = r(3); M[N.spore_delay + i] = r(2); M[N.bonus_workers_hit + i] = 0;
  }
  M[N.no_spores] = r(3) ? 0 : r(4); M[N.glowing] = flag(); M[N.level_frozen] = 0; M[N.system] = r(16); M[N.home_delay] = r(3); M[N.bonus] = 0;
  M[N.hit_pending] = 0;
  place(M);
};
// name: what to change, giving the arguments: the registers the game's routine is called with, and the
// port's from them (args)
const TESTS = {
  sfx_play: { set: M => {
    for (const x of VOICES) {
      for (const a of [N.sfx_request, N.sfx_playing]) M[a + x] = r(3) ? 0 : r(32);
      M[N.sfx_slide_kind + x] = r(8); M[N.sfx_pitch_type + x] = r(6); M[N.sfx_pw_step + x] = r(2) * r(256); M[N.sfx_pw_dir + x] = r(2); M[N.sfx_delay_left + x] = r(3);
      for (const a of [N.sfx_slide_l, N.sfx_slide_h, N.sfx_freq_l, N.sfx_freq_h, N.sfx_pw_lo]) M[a + x] = r(256);
      M[N.sfx_pw_hi + x] = r(16);
    }
    M[N.sfx_explosion] = r(6) ? 0 : 255; M[N.sfx_starcell] = r(6) ? 0 : 255; M[N.sfx_lock] = r(2) * r(50);
  } },
  music_play: { set: M => {
    M[N.music_state] = some([0, 1, 2, 3, 0xAB, 0xAB, 0xAB, 0xAB]);
    const tune = 1 + r(3);
    for (const [i, x] of VOICES.entries()) {
      const [lo, hi] = [[N.music_order_tab, N.music_order_v1_hi], [N.music_order_v2_lo, N.music_order_v2_hi], [N.music_order_v3_lo, N.music_order_v3_hi]][i], o = M[lo + tune] | M[hi + tune] << 8;
      M[N.music_order_lo + x] = o; M[N.music_order_hi + x] = o >> 8;
      let len = 0; while (M[o + len] < 0xFE) len++;
      M[N.music_order_pos + x] = r(len);
      M[N.music_pat_pos + x] = 0; M[N.music_note_left + x] = r(2); M[N.music_instr + x] = 8 * r(19); M[N.music_note + x] = r(96);
      M[N.music_slide_type + x] = r(5); M[N.music_arp_on + x] = r(3) ? 0 : 1; M[N.music_vibrato_on + x] = r(3) ? 0 : 1; M[N.music_arp_chord + x] = r(4); M[N.music_arp_len + x] = 3 + r(2); M[N.music_arp_step + x] = r(4);
      for (const a of [N.music_slide_amt, N.music_freq_lo, N.music_freq_hi, N.music_pw_lo, N.music_vib_depth]) M[a + x] = r(256);
      M[N.music_vib_phase + x] = r(5); M[N.music_vib_count + x] = 1 + r(3); M[N.music_pw_dir + x] = r(2); M[N.music_pw_hi + x] = r(16);
      M[N.music_drum_count + x] = r(2); M[N.music_drum_step + x] = r(4); M[N.music_drum_hi + x] = r(3); M[N.music_wave_delay + x] = r(2); M[N.music_click_count + x] = r(2);
    }
    M[N.music_tempo_count] = r(3); M[N.music_fade] = r(4) ? 0 : 2; M[N.music_fade_count] = r(3); M[N.music_volume] = 1 + r(15);
  } },
  worker_aim: { set: M => { place(M); M[N.aim_col] = r(128); M[N.aim_row] = r(64); return [M[N.aim_col], M[N.aim_row]]; } },
  on_screen: { set: M => { place(M); M[N.test_col] = r(128); M[N.test_row] = r(64); } },
  score_add: { set: M => { for (let i = 0; i < 3; i++) M[N.score_l + i] = r(3) ? bcd() : 0x99; M[N.score_lo] = bcd(); M[N.score_hi] = bcd(); } },
  hiscore_check: { set: M => { for (let i = 0; i < 4; i++) M[N.score_l + i] = r(3) ? some([0, 1, 2, 4, 5, 0x50]) : bcd(); M[N.at_game_end] = flag(); } },
  workers: { set: M => { level(M); M[N.workers_done] = 0; } },
  gates_emit: { set: M => { level(M); M[N.gates_done] = 0; } },
  flyers_move: { set: M => { level(M); M[N.flyers_done] = 0; } },
  shot_hit: { set: M => {
    level(M);
    const o = r(1000); M[N.hit_ofs_lo] = o; M[N.hit_ofs_hi] = o >> 8; M[N.hit_ship_x] = r(256); M[N.hit_ship_y] = r(256); M[N.hit_char] = r(3) ? r(256) : 0xB7 + r(9);
    M[N.hit_pending] = 0xFF; M[N.bonus] = r(3) ? 0 : 0xFF; M[N.heading] = r(8); M[N.tough_heading] = r(8); M[N.tough_count] = r(7);
    return [0];
  } },
  steer_turn: { set: M => {
    M[N.heading] = r(8); M[N.turning] = flag(); M[N.turn_half] = flag(); M[N.turn_dir] = some([1, 255]); M[N.speed] = r(3); M[N.speed_sub] = r(4); M[N.stopped] = flag(); M[N.turn_repeat] = flag();
    M[N.steer_command] = r(16); M[N.sticks] = r(32); M[N.turn_pos] = r(16);
  } },
  steer: { set: M => {
    TESTS.steer_turn.set(M); place(M); for (const a of [N.starting, N.stopping, N.steer_latched, N.stopped_by_brake, N.bonus]) M[a] = r(4) ? 0 : 255;
    M[N.engine] = r(3); M[N.steer_command] = some([0x0E, 0x0F, 0x0D, 9, 5, 10, 11]); M[N.fine_x] = r(8); M[N.fine_y] = r(8);
  } },
  stars: { set: M => {
    for (const a of [N.starting, N.stopping, N.stopped, N.star_flag_start, N.star_flag_stop, N.star_flag_side, N.star_flag_turn, N.level_frozen]) M[a] = flag();
    M[N.heading] = r(8); M[N.heading_stopped] = r(8); M[N.fine_x] = r(8); M[N.fine_y] = r(8); M[N.star_col_half] = r(2); M[N.star_row_half] = r(2); M[N.star_settle] = r(5); M[N.step_frame] = r(4);
    M[N.star_frozen_slow] = r(4); M[N.star_pattern] = flag(); M[N.screen_buf] = r(2);
  } },
  pattern_intro: { set: M => {
    for (const a of [N.pattern_title, N.pattern_reset, N.pattern_held, N.offduty_on, N.after_bonus, N.level_won, N.bonus]) M[a] = r(3) ? 0 : 255;
    M[N.pattern_on] = 255; M[N.sticks] = r(32); M[N.coord_chosen] = r(4); M[N.pattern_blink] = r(5); M[N.message_no] = some([0, 9]); M[N.pattern_slow] = some([0, 0x3F]); M[N.pattern_left] = r(3);
    for (let i = 0; i < 4; i++) M[N.coord1 + i] = r(M[N.coords_limits + i] + 1);
  } },
  bricks_crumble: { set: M => { M[N.crumble_done] = 0; M[N.brick_broken] = flag(); M[N.shot_hit_x] = 1 + r(0x7C); M[N.shot_hit_y] = 1 + r(0x3C); for (let i = 0; i < 8; i++) { M[N.crumble_live + i] = flag(); M[N.crumble_frame + i] = r(6); M[N.crumble_cols + i] = 1 + r(0x7C); M[N.crumble_rows + i] = 1 + r(0x3C); } } },
};

const hex = v => '$' + v.toString(16).toUpperCase();
let fails = 0;
for (const [name, t] of Object.entries(TESTS)) {
  let bad = 0;
  for (let n = 0; n < CASES && bad < 3; n++) {
    const s = some(moments), A = s.ram.slice(), input = { keys: new Set(), joy: r(32), joy1: 31 }, noise = Array.from({ length: 1024 }, () => r(256));
    const args = t.set(A) || [], B = A.slice();
    const chips = () => {
      const c = new PortChips(); let i = 0; const read = c.ioRead;
      c.vic.set(s.vic); c.colour.set(s.colour); c.sidw.set(s.sidw);
      c.game = { keys: input.keys, joy: input.joy, joy1: input.joy1, cpu: { cycles: 0 } };
      c.ioRead = function (a) { return a === 0xD41B ? noise[i++ & 1023] : read.call(this, a); };
      return c;
    };
    const ca = chips(), cb = chips();
    const cpu = new CPU(A, { port: { dir: 0x2F, data: 0x35 }, io: { read: a => ca.ioRead(a), write: (a, v) => ca.ioWrite(a, v) } });
    const wr = (a, v) => cb.ioWrite(a & 0xFFFF, v & 255), rd = a => cb.ioRead(a & 0xFFFF);
    const P = F.makePort(B, { read: rd, write: wr, vicRead: q => rd(0xD000 | q), vicWrite: (q, v) => wr(0xD000 | q, v), sidRead: q => rd(0xD400 | q), sidWrite: (q, v) => wr(0xD400 | q, v),
      colourRead: i => cb.colour[i], colourWrite: (i, v) => wr(0xD800 | i, v), ciaRead: q => rd(0xDC00 | q), ciaWrite: (q, v) => wr(0xDC00 | q, v), cia2Read: q => rd(0xDD00 | q), cia2Write: (q, v) => wr(0xDD00 | q, v) });
    const diffs = [];
    try { cpu.call(LABEL.get(name), { sp: 0xFF }, { maxSteps: 1e6 }); P[name](...args); } catch (e) { diffs.push(e.stack.split('\n').slice(0, 3).join(' ')); }
    for (let a = 2; a < 65536 && diffs.length < 8; a++) if ((a < 0x100 || a > 0x1FF) && A[a] !== B[a] && !IGNORE.has(a)) diffs.push(hex(a) + ' game ' + hex(A[a]) + ' port ' + hex(B[a]));
    for (const k of ['colour', 'vic', 'sidw']) for (let i = 0; i < ca[k].length; i++) if (ca[k][i] !== cb[k][i]) { diffs.push(k + ' ' + hex(i) + ' game ' + ca[k][i] + ' port ' + cb[k][i]); break; }
    if (diffs.length) { bad++; console.log('FAIL ' + name + ' case ' + n + ': ' + diffs.join(', ')); }
  }
  if (bad) fails++; else console.log('ok   ' + name + ', ' + CASES + ' cases');
}
console.log(fails ? 'FAIL: ' + fails + ' routines' : 'ok: every routine as the game\'s');
process.exitCode = fails ? 1 : 0;
