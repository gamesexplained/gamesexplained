'use strict';
// Routines of the port alone against the game's own (kit/cpu/cpu6502.js, cpu.call), on moments of play
// made here on the kit's C64 with the bytes each reads changed at random: the cases that lockstep
// sessions seldom or never reach (commands no tune of the game uses, a division by nothing, a score
// going round, a shot at the edge of the screen). Memory, colour RAM and what was written to the video
// chip and the SID are compared after each.
//   node port/test/routines.js [cases each, default 2000]
const path = require('path');
const lib = require('./lib.js');
const { CPU } = require(path.join(lib.REPO, 'kit/cpu/cpu6502.js'));
const { loadPort } = require('./port.js');
const F = loadPort(), { N } = lib, CASES = +(process.argv[2] || 2000);
const LABEL = new Map(require('../../listing.json').index.map(i => [i.n, i.a]));

const moments = [];
{
  const m = lib.boot(), play = lib.player('play', 3), v = lib.view(m);
  for (let f = 0; f < 5000; f++) { play(v); m.runFrames(1); if (f > 200 && f % 60 === 0) moments.push({ ram: m.ram.slice(), vic: m.vic.slice(), colour: m.colour.slice() }); }
}
const r = lib.rng(4242), some = a => a[r(a.length)];
const voice = M => { const v = r(3); M[N.voice_index] = v; M[N.voice_registers] = 7 * v; M[N.voice_bit] = 1 << v; for (const a of [N.voices_free, N.voices_playing, N.pulse_on, N.vibrato_on, N.alternate_on, N.pulse_restart, N.slide_on, N.unfinished_on]) M[a] = r(8); return v; };
const score = M => { for (let i = 0; i < 7; i++) { M[0x4452 + i] = 0x30 + r(3) * r(5) + r(2); M[0x446E + i] = r(3) ? M[0x4452 + i] : 0x30 + r(10); } M[N.lives_left] = r(7); };
const enemy = M => {                                // slot x, with everything about it stirred
  const x = r(12), e = N.enemy_records + 16 * x;
  M[N.enemy_slot] = x; M[N.enemy_present + x] = 1; M[N.enemy_exploding + x] = 0;
  M[e] = 0; M[e + 1] = r(256); M[e + 2] = r(256); M[e + 3] = r(2);
  M[e + 5] = r(6) ? 1 + r(200) : 0; for (const k of [6, 7]) M[e + k] = some([0, 0x40, 0x80, 0xC0]) | r(6); for (const k of [8, 9, 14]) M[e + k] = r(4);
  M[e + 10] = r(256); M[e + 11] = r(256); M[N.enemy_may_fire + x] = r(3) ? 1 : 0;
  for (let i = 0; i < 8; i++) M[N.enemy_shot_on + i] = r(3) ? 1 : 0;
  if (!(M[e + 13] >= 0xBA && M[e + 13] < 0xC9)) { M[e + 12] = M[N.wave_data]; M[e + 13] = 0xC0; }
  if (r(2)) { M[N.player_x] = M[e + 2] + r(20) - 10; M[N.player_x_high] = M[e + 3]; M[N.player_y] = M[e + 1] + r(20) - 10; }
  return x;
};
const shot = (M, on, row, column) => { const x = r(8); M[on + x] = 1; M[row + x] = 3 + r(22); M[column + x] = r(41); return x; };
const CMD = 0x0300;                                  // a pattern of the test's own, in memory nothing else reads
const plane = (M, e, hp) => { M[e] = 0; M[e + 1] = 0x40 + r(0xA0); M[e + 2] = r(256); M[e + 3] = r(2) ? 0 : r(2); M[hp] = 1 + r(3); M[N.wide_gun] = r(2); score(M);
  for (let i = 0; i < 40; i++) M[0x4400 + 40 * (3 + r(21)) + r(40)] = 0xF8 + r(8); for (let i = 0; i < 8; i++) { M[N.player_shot_on + i] = r(2); M[N.player_shot_row + i] = 4 + r(20); M[N.player_shot_column + i] = 1 + r(38); } };
// name: { set: what to change, returning the registers for the game's routine and the port's arguments;
// at: the game's address, when the port's name is not the listing's; ret: the port's result as the
// game's registers give it }
const TESTS = {
  add_score: { set: M => { score(M); const a = r(10), y = r(7); return [{ a, y }, a, y]; } },
  draw_lives_and_rolls: { set: M => { M[N.lives_left] = some([0xFF, 0, 1, 2, 3, 4]); M[N.rolls_left] = some([0xFF, 0, 1, 2]); return [{}]; } },
  total_kills: { set: M => { for (let i = 0; i < 6; i++) { M[N.wave_kills + i] = r(12); M[N.wave_sizes + i] = r(12); } return [{}]; } },
  percentage: { set: M => { const x = r(60), y = r(8) ? x + r(20) : 0; return [{ x, y }, x, y]; }, ret: c => c.a },
  to_decimal: { set: () => { const a = r(256); return [{ a }, a]; } },
  sprite_to_cell: { set: () => { const x = r(256), a = r(2), y = r(256); return [{ x, a, y }, x, a, y]; } },
  random_byte: { set: M => { M[N.rnd_seed] = r(256); return [{}]; }, ret: c => c.a },
  move_enemy: { at: 'move_enemies', set: M => { for (let i = 0; i < 12; i++) M[N.enemy_present + i] = 0; enemy(M); return [{}]; }, port: 'move_enemies' },
  draw_enemies: { set: M => { for (let i = 0; i < 12; i++) { M[N.enemy_present + i] = 0; } const n = 1 + r(3); for (let i = 0; i < n; i++) { const x = enemy(M); if (r(3) === 0) { M[N.enemy_exploding + x] = 1; M[N.explosion_step + x] = r(x < 7 ? 0x13 : 0x25); }
    if (x > 6) { M[N.medium_hit_points + x - 7] = 1 + r(16); M[N.medium_flash + x - 7] = r(2); M[N.medium_flash_timer + x - 7] = r(3); } M[N.planes_to_pickup] = r(3); if (r(4) === 0) M[N.enemy_records + 16 * x] = r(3); } return [{}]; } },
  move_enemy_shots: { set: M => { for (let i = 0; i < 3; i++) { const x = shot(M, N.enemy_shot_on, N.enemy_shot_row, N.enemy_shot_column); M[N.enemy_shot_direction + x] = 2 * r(16); M[N.enemy_shot_owner + x] = r(12); M[N.enemy_shot_drawn + x] = r(2); M[N.enemy_shot_right_half + x] = r(2); M[N.enemy_shot_lower_half + x] = r(2); } return [{}]; } },
  move_player_shots: { set: M => { for (let i = 0; i < 3; i++) M[N.player_shot_drawn + shot(M, N.player_shot_on, N.player_shot_row, N.player_shot_column)] = r(2); return [{}]; } },
  fire_volley: { set: M => { M[N.player_x] = r(256); M[N.player_x_high] = r(2); M[N.volley_set] = r(2); M[N.wide_gun] = r(2); for (const a of [N.left_wingman_on, N.right_wingman_on]) M[a] = r(2); for (const a of [N.left_wingman_state, N.right_wingman_state]) M[a] = r(4); return [{}]; } },
  shots_hit_medium: { set: M => { for (let x = 0; x < 3; x++) { M[N.medium_present + x] = r(3) ? 1 : 0; M[N.medium_exploding + x] = 0; plane(M, N.medium_records + 16 * x, N.medium_hit_points + x); } return [{}]; } },
  shots_hit_big: { set: M => { M[N.big_present] = 1; M[N.big_exploding] = 0; plane(M, N.big_record, N.big_hit_points); return [{}]; } },
  shots_hit_giant: { set: M => { M[N.giant_present] = 1; M[N.giant_exploding] = 0; plane(M, N.giant_record, N.giant_hit_points); return [{}]; } },
  check_bullets_and_pickup: { set: M => {
    M[N.dying] = 0; M[N.stages_left] = 1 + r(24); score(M); M[N.wide_gun] = r(2); M[N.rolling] = r(2);
    for (const a of [N.left_wingman_on, N.right_wingman_on]) M[a] = r(2); for (const a of [N.left_wingman_state, N.right_wingman_state]) M[a] = r(4);
    M[N.player_x] = r(256); M[N.player_x_high] = r(4) ? 0 : r(2); M[N.player_y] = 0x87 + 3 * r(28);
    const col = (M[N.player_x] | M[N.player_x_high] << 8) - 0x18 >> 3, row = M[N.player_y] - 0x32 >> 3;
    for (let i = 0; i < 3; i++) M[0x4400 + 40 * (row + r(2)) + Math.max(0, col + r(11) - 3)] = r(3) ? 8 + r(3) : r(8);
    return [{}];
  } },
  fly_to_carrier: { set: M => { M[N.stage_ending] = r(4) ? 1 : 0; M[N.player_x] = some([0, 1, 0xA6, 0xA7, 0xA8, r(256)]); M[N.player_x_high] = r(2); M[N.player_y] = 0x87 + r(90); return [{}]; } },
  steer_up: { set: M => { M[N.player_y] = r(256); return [{}]; } }, steer_down: { set: M => { M[N.player_y] = r(256); return [{}]; } },
  steer_left: { set: M => { M[N.player_x] = r(60); M[N.player_x_high] = r(2); return [{}]; } }, steer_right: { set: M => { M[N.player_x] = r(256); M[N.player_x_high] = r(2); return [{}]; } },
  move_wingmen: { set: M => { for (const s of ['left', 'right']) { M[N[s + '_wingman_on']] = r(4) ? 1 : 0; M[N[s + '_wingman_state']] = r(4); M[N[s + '_wingman_y']] = r(3) ? r(256) : 0xF5; M[N[s + '_wingman_picture']] = M[N[s + '_wingman_state']] === 3 ? r(0x13) : r(8); M[N[s + '_wingman_timer']] = 1 + r(5); } M[N.player_x] = r(256); M[N.player_x_high] = r(2); return [{}]; } },
  run_sound: { set: M => {
    const v = voice(M), at = N.voice_1_pattern + 2 * v, a = CMD + 16 * r(4);
    M[N.tempo_timer] = 1 + r(2); M[N.drum_timer] = 1 + r(2);
    for (let i = 0; i < 3; i++) { M[N.note_ticks + i] = 1 + r(3); M[N.drum_on + i] = r(5) ? 0 : 1; M[N.drum_ticks + i] = 1 + r(3); M[N.alternate_state + i] = r(2); M[N.vibrato_step + i] = r(4); for (const t of [N.vibrato_timer, N.pulse_timer, N.alternate_timer]) M[t + i] = 1 + r(2); for (const t of [N.vibrato_delay_left, N.pulse_delay_left, N.alternate_delay_left]) M[t + i] = r(2);
      if (M[N.drum_on + i] || r(2)) { M[N.drum_steps_on + i] = r(2); M[N.drum_address_low + i] = N.drum; M[N.drum_address_high + i] = N.drum >> 8; M[N.drum_position + i] = 8 + 3 * r(18); } }
    if (r(4)) {                                      // a command, a drum or a note, and then a note
      let k = 0;
      if (r(4)) M[a + k++] = 0xC8 + r(22), k += some([0]); else if (r(2)) { M[a] = 0xF0 + r(3); k = 1; }
      const c = M[a], n = { 0xC8: 1, 0xC9: 1, 0xCA: 1, 0xCB: 1, 0xCC: 1, 0xCD: 2, 0xCE: 3, 0xCF: 5, 0xD0: 2, 0xD1: 4, 0xD2: 3, 0xD3: 4, 0xDA: 1, 0xDB: 3, 0xDC: 4, 0xDD: 1 }[c] || (c >= 0xF0 ? 1 : 0);
      for (let i = 0; i < (k ? n : 0); i++) M[a + k++] = c === 0xD2 ? 1 + r(12) | r(8) << 4 : 1 + r(255);
      M[a + k] = 1 + r(0x60); M[a + k + 1] = r(4) ? 1 + r(12) | r(8) << 4 : 0;
      M[at] = a; M[at + 1] = a >> 8;
    }
    M[N.sfx_request] = r(4) ? 0 : 1 + r(12); if (M[N.sfx_playing]) M[N.sfx_timer] = 1;
    return [{}];
  } },
  cmd_stop: { at: 'run_command', port: 'run_command', set: M => { const v = voice(M); M[N.voice_1_pattern + 2 * v] = CMD; M[N.voice_1_pattern + 2 * v + 1] = CMD >> 8; M[CMD] = 0xDE; return [{ a: 0xDE, y: 0 }, 0xDE]; } },
  cycle_score_colours: { set: M => { M[N.score_colour_timer] = 1 + r(2); M[N.score_colour_number] = r(5); return [{}]; } },
  beats_entry: { set: M => { score(M); const at = N.high_scores + 18 * r(6); if (r(2)) for (let i = 0; i < 7; i++) M[at + 4 + i] = M[0x4452 + i]; return [{ x: at & 255, y: at >> 8 }, at]; }, ret: c => !!c.c },
  make_room: { set: M => { const at = N.high_scores + 18 * r(6); M[N.work_low] = at; M[N.work_high] = at >> 8; return [{}]; } },
  copy_area_name: { set: M => { M[N.stages_left] = 1 + r(24); return [{}]; } },
  enter_name_frame: { set: M => { M[N.cursor_column] = r(9); M[N.cursor_row] = r(4); M[N.letter_number] = r(4); M[N.name_line] = N.high_scores + 18; M[N.name_line_high] = N.high_scores >> 8; M[N.sfx_playing] = 0; M[N.entering_name] = 1; return [{}]; },
    vic: (V, M) => { const c = M[N.cursor_column], x = c * 32 + 0x23 + (c === 8 ? 1 : 0), y = 26 * M[N.cursor_row] + 0x5E, near = r(2); V[12] = near ? x + r(5) - 2 : r(256); V[16] = near ? (c >= 7 ? 0x40 : 0) : r(256); V[13] = near ? y + r(5) - 2 : r(256); } },
  take_off_frame: { set: M => { M[N.take_off_on] = 1; M[N.take_off_phase] = r(10); M[N.take_off_timer] = 1 + r(3); M[N.entering_name] = 0; return [{}]; }, vic: V => { V[15] = some([0x56, 0x57, 0xDB, 0xDC, 0xB1, 0xB2, r(256)]); } },
};
const hex = v => '$' + v.toString(16).toUpperCase();
let fails = 0;
for (const [name, t] of Object.entries(TESTS)) {
  let bad = 0;
  for (let n = 0; n < CASES && bad < 3; n++) {
    const s = some(moments), A = s.ram.slice(), stick = 0xE0 | r(32), timers = Array.from({ length: 64 }, () => r(256));
    const [regs, ...args] = t.set(A);
    const V = s.vic.slice(); if (t.vic) t.vic(V, A);
    const B = A.slice(), side = () => ({ vic: V.slice(), colour: s.colour.slice(), log: [], i: 0 }), ca = side(), cb = side();
    const read = (c, a) => (a === 0xDC04 ? timers[c.i++ & 63] : a === 0xDC00 ? stick : a >= 0xDC00 ? 0xFF : a < 0xD400 ? c.vic[a & 0x3F] : a >= 0xD800 ? c.colour[a - 0xD800] | 0xF0 : 0);
    const write = (c, a, v) => { if (a < 0xD400) c.vic[a & 0x3F] = v; else if (a < 0xD800) c.log.push(a, v); else if (a < 0xDC00) c.colour[a - 0xD800] = v & 15; };
    const cpu = new CPU(A, { port: 0x35, io: { read: a => read(ca, a), write: (a, v) => write(ca, a, v) } });
    cpu.sp = 0xFF;
    const P = F.makePort(B, { vicRead: g => read(cb, 0xD000 | g), vicWrite: (g, v) => write(cb, 0xD000 | g, v & 255), sidWrite: (g, v) => write(cb, 0xD400 | g, v & 255), colourRead: i => cb.colour[i], colourWrite: (i, v) => write(cb, 0xD800 | i, v), ciaRead: g => read(cb, 0xDC00 | g), ciaWrite: () => {} });
    const diffs = [];
    try {
      cpu.call(LABEL.get(t.at || name), regs, { maxSteps: 1e6 });
      const out = P[t.port || name](...args);
      if (t.ret && out !== t.ret(cpu)) diffs.push('returns ' + t.ret(cpu) + ', port ' + out);
    } catch (e) { diffs.push(e.stack.split('\n').slice(0, 3).join(' ')); }
    for (let a = 2; a < 65536 && diffs.length < 6; a++) if ((a < 0x100 || a > 0x1FF) && A[a] !== B[a]) diffs.push(hex(a) + ' game ' + hex(A[a]) + ' port ' + hex(B[a]));
    for (let a = 0; a < 0x2F; a++) if (a !== 0x1E && ca.vic[a] !== cb.vic[a]) diffs.push('vic ' + hex(a) + ' game ' + hex(ca.vic[a]) + ' port ' + hex(cb.vic[a]));
    if (ca.log.join() !== cb.log.join()) diffs.push('SID game ' + ca.log.slice(0, 24).map(hex).join(' ') + ' port ' + cb.log.slice(0, 24).map(hex).join(' '));
    if (Buffer.compare(Buffer.from(ca.colour), Buffer.from(cb.colour))) diffs.push('colour RAM');
    if (diffs.length) { bad++; fails++; console.log(name + ' case ' + n + ' ' + JSON.stringify(regs) + ': ' + diffs.slice(0, 6).join('; ')); }
  }
  if (!bad) console.log(name + ': ' + CASES + ' cases the same');
}
console.log(fails ? 'FAIL' : 'ok');
process.exitCode = fails ? 1 : 0;
