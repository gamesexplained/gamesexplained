'use strict';
// Routines of the port alone against the game's own (kit/cpu/cpu6502.js, cpu.call), on moments of play
// made here on the kit's C64 with the bytes each reads changed at random: all 83 types of actor, every
// state of the player and the rival, every command of the sound driver, and the cases that lockstep
// sessions seldom reach. Memory, colour RAM and what was written to the chips are compared after each.
//   node port/test/routines.js [cases each, default 1500] [name, ...]
const path = require('path');
const lib = require('./lib.js');
const { CPU } = require(path.join(lib.REPO, 'kit/cpu/cpu6502.js'));
const { loadPort } = require('./port.js');
const F = loadPort(), { N } = lib, CASES = +(process.argv[2] || 1500), ONLY = process.argv.slice(3);

const moments = [];
{
  const m = lib.boot({ random: 7 }), play = lib.player('drive', 3), v = lib.view(m);
  for (let f = 0; f < 4000; f++) { play(v); if (m.ram[N.fuel_left] < 9) m.ram[N.fuel_left] = 0x20; m.runFrames(1); if (m.ram[N.hold_play_irq] === 0 && m.ram[N.ground_table_pointer_high] !== 0 && m.ram[N.actor_type] < 2 && f % 50 === 0) moments.push({ ram: m.ram.slice(), vic: m.vic.slice(), colour: m.colour.slice() }); }
}
const r = lib.rng(4242), some = a => a[r(a.length)];
const near = (v, d) => v + r(2 * d + 1) - d & 255;
// one actor at random: on the screen mostly, of any type that is there
const actor = (M, x, type) => {
  M[N.actor_type + x] = type;
  M[N.actor_frame + x] = some([r(8), r(8) | 0x80, r(256)]); M[N.actor_x + x] = r(3) ? near(M[N.actor_x], 20) : r(256); M[N.actor_x_high + x] = r(8) ? 0 : 1;
  if (M[N.actor_x_high + x]) M[N.actor_x + x] = r(0x40);
  M[N.actor_y + x] = r(3) ? near(M[N.actor_y], 30) : r(256); M[N.actor_colour + x] = r(16); M[N.actor_shape + x] = r(0x67);
  M[N.actor_vertical_speed + x] = r(3) ? r(8) : r(256); M[N.actor_timer + x] = some([1, r(4), r(0x30), r(256)]);
};
const scene = M => {
  M[N.actor_x] = 0x56; M[N.actor_x_high] = 0; M[N.actor_y] = 0xAC + r(0x14); M[N.actor_type] = 0;
  for (let x = 1; x < 10; x++) { if (r(3)) M[N.actor_type + x] = 0xFF; else { const t = r(0x53); actor(M, x, t < 2 || t === 0x29 || t === 0x2A ? 5 : t); } }
  M[N.step_count] = r(256); M[N.player_speed] = r(8); M[N.work_1] = 2 * M[N.player_speed]; M[N.stage_number] = r(9);
  M[N.road_row_high] = 0x9C + r(2); M[N.road_row_low] = r(256);
  M[N.frogs_on_car] = r(4) ? 0 : r(4); M[N.protection_steps] = r(3) ? 0 : r(0x64); M[N.fuel_left] = r(0x21); M[N.fuel_can_lights] = r(6);
  M[N.random_low] = r(256); M[N.random_high] = r(256); M[N.carrier_present] = some([0, 1, 0xFF]); M[N.countdown_digit] = r(4); M[N.saucer_drop_number] = r(8);
  for (let i = 0; i < 4; i++) M[N.score_1 + i] = r(10) << 4 | r(10);
  // the ground: pieces of any kind in the road's picture
  for (let i = r(3) ? 0 : 60; i > 0; i--) M[0xC478 + r(880)] = r(256);
};
const sound = M => {
  const CMD = 0x0300;
  for (let v = 0; v < 3; v++) {
    for (const a of ['vibrato_delay_1', 'vibrato_wait_1', 'vibrato_left_1', 'vibrato_width_1', 'vibrato_depth_1', 'trill_left_1', 'trill_up_frames_1', 'trill_down_frames_1', 'trill_interval_1', 'slide_speed_1', 'attack_left_1', 'attack_frames_1', 'loop_count_1']) M[N[a] + v] = r(2) ? 0 : 1 + r(5);
    M[N.voice_ended_1 + v] = r(5) ? 0xFF : 0; M[N.note_frames_1 + v] = 1 + r(3); M[N.gate_left_1 + v] = r(3); M[N.early_release_1 + v] = some([0xFF, 0, 1]);
    M[N.sounding_note_1 + v] = 10 + r(60); M[N.target_note_1 + v] = 10 + r(60); M[N.transpose_1 + v] = some([0, 12, 244]); M[N.notes_start_1 + v] = r(2); M[N.phrase_depth_1 + v] = r(3);
    M[N['no_transpose_' + (v + 1)]] = r(3) ? 0 : 0xFF; M[N['fixed_length_' + (v + 1)]] = r(2) ? 0 : 1 + r(9); M[N['pulse_direction_' + (v + 1)]] = some([0, 1, 0xFF]); M[N['trill_state_' + (v + 1)]] = some([0, 0xFF]); M[N['vibrato_direction_' + (v + 1)]] = some([0, 0xFF]);
    M[N.pulse_width_high_1 + 2 * v] = r(16); M[N.pulse_width_1 + 2 * v] = r(256); M[N.pulse_speed_1 + v] = r(3) ? r(40) : r(256); M[N.pulse_start_1 + 2 * v] = r(2) * r(256); M[N.pulse_start_high_1 + 2 * v] = r(2) * r(15);
    // a command, any of the twenty but the endless ones twice, then a note
    const a = CMD + 0x40 * v, c = r(4) ? 0x80 + r(0x14) : 0x60;
    let k;
    M[N.voice_data_1 + 2 * v] = a; M[N.voice_data_high_1 + 2 * v] = a >> 8;
    for (let i = 0; i < 0x40; i++) M[a + i] = 1 + r(0x50);
    M[N.loop_start_1 + 2 * v] = a + 0x20; M[N.loop_start_high_1 + 2 * v] = a >> 8;
    for (const t of ['phrase_return_stacks', 'phrase_return_high_1'])
      for (let i = 0; i < 3; i++) M[(v === 0 ? N[t] : N[['phrase_return_low_', 'phrase_return_high_'][+/high/.test(t)] + (v + 1)]) + i] = /high/.test(t) ? a >> 8 : a + 0x24 + i;
    if (M[N.phrase_depth_1 + v] === 0) M[N.phrase_depth_1 + v] = 1;
    if (c < 0x80) continue;
    M[a] = c;
    const bytes = { 0x80: 3, 0x88: 8, 0x8C: 1, 0x8D: 1, 0x8E: 4, 0x8F: 4, 0x91: 3 }[c] || 0;
    if (c === 0x85) { M[a + 1] = r(0x18); M[a + 2] = r(256); M[a + 3] = 0xFF; }
    else if (c === 0x87 || c === 0x8A) { M[a + 1] = a + 0x28; M[a + 2] = a >> 8; if (c === 0x8A) M[N.phrase_depth_1 + v] = r(3); }
    for (k = 1; k <= bytes; k++) M[a + k] = some([0, 0xFF, r(20), r(256)]);
  }
  M[N.effect_request] = r(4) ? 0xFF : r(15); M[N.filter_voice] = r(4); M[N.filter_start] = r(2) * r(256); M[N.filter_start_high] = r(2) * r(5);
  M[N.filter_value] = r(256); M[N.filter_value_high] = r(6); M[N.filter_direction] = some([0, 0xFF]); M[N.filter_speed] = r(40);
};
// name: { set: what to change, returning the registers for the game's routine and the port's arguments;
// at: the game's address, when the port's name is not the listing's; ret: the port's result as the
// game's registers give it }
const TESTS = {
  add_stage_hazards: { set: M => { scene(M); if (r(2)) for (let x = 2; x < 10; x++) M[N.actor_type + x] = 0xFF; M[N.stage_number] = some([4, 6, 6, r(9)]); M[N.step_count] = r(2) ? r(8) << 5 : r(256); return [{}]; } },
  add_score: { set: M => { const y = r(0x30) + 3; return [{ y }, y]; } },
  random_byte: { set: M => { M[N.random_low] = r(256); M[N.random_high] = r(256); return [{}]; }, ret: c => c.a },
  play_music: { set: M => { sound(M); return [{}]; }, ret: c => c.a },
  find_ground: { set: M => { scene(M); const x = r(10); return [{ x }, x]; }, ret: c => !!c.c },
  find_contact: { set: M => { scene(M); const x = r(2); return [{ x }, x]; }, ret: c => (c.c ? -1 : c.y) },
  find_other_free_slot: { set: M => { for (let x = 1; x < 10; x++) M[N.actor_type + x] = r(9) ? 5 : 0xFF; const x = 1 + r(9); return [{ x }, x]; }, ret: c => c.x },
  move_actor_right: { set: M => { scene(M); const x = r(10), a = some([1, 2, 3, 4, 0x80]); return [{ x, a }, x, a]; } },
  move_actor_left: { set: M => { scene(M); const x = r(10), a = some([1, 2, 3, 0x64]); return [{ x, a }, x, a]; } },
  build_sprites: { set: M => { scene(M); return [{}]; }, ret: c => c.y },
  sort_sprites: { set: M => { const y = r(0x15); M[N.sprite_count] = y < 2 ? y : 1 + r(3); for (let x = 0; x < 20; x++) { M[N.sprite_x + x] = r(6) ? r(0xC0) : 0; M[N.sprite_y + x] = r(6) ? r(256) : 0x40; } return [{ y }, y]; } },
  update_panel: { set: M => { scene(M); M[N.progress] = r(0x21); for (const a of [N.clock_minutes, N.clock_seconds, N.clock_hundredths]) M[a] = r(10) << 4 | r(10); if (r(2)) M[N.score_1] = M[N.score_2] = 0; M[N.player_controls] = r(16); M[N.frame_tick] = r(3) ? r(256) : 0x20 * r(8); M[N.shown_speed] = r(256); return [{}]; } },
  run_schedule: { set: M => {
    scene(M); M[N.road_end_flag] = r(8) ? 0 : 0xFF; M[N.fuel_quarters_given] = r(4); M[N.road_column] = r(0x50); M[N.road_fine_column] = 2 * r(4); M[N.road_fine_scroll] = r(4); M[N.road_fine_row] = r(4);
    if (r(3) === 0) M[N.road_row_low] = 0x80 * r(2);
    const s = M[N.stage_number], p = 0x0300; M[N.saucer_list_position] = M[N.stage_saucer_list + s];
    if (r(3) === 0) { M[N.road_row_low] = M[N.saucer_rows + M[N.saucer_list_position]]; M[N.road_row_high] = M[N.saucer_rows_high + M[N.saucer_list_position]]; }
    M[N.schedule_pointer] = p; M[N.schedule_pointer_high] = p >> 8;
    for (let i = 0; i < 4; i++) { const now = r(3); M[p + 4 * i] = now ? M[N.road_row_low] : r(256); M[p + 4 * i + 1] = M[N.road_row_high]; M[p + 4 * i + 2] = r(0x53); M[p + 4 * i + 3] = r(0x50); }
    M[p + 17] = 0;
    return [{}];
  } },
  move_background: { set: M => {
    scene(M); M[N.stage_background_switch] = r(4) ? 1 : 0; M[N.frame_count] = r(256); M[N.background_column] = some([0, 1, 0xFF]); M[N.road_end_flag] = r(8) ? 0 : 0xFF;
    if (r(2)) for (let x = 2; x < 10; x++) M[N.actor_type + x] = 0xFF;
    if (r(2)) M[N.step_count] &= 0xFC; if (r(3) === 0) M[N.step_count] = 0;
    M[N.stage_number] = some([1, 4, 6, 6, r(9)]); for (let i = 0; i < 64; i++) M[0x0400 + r(256)] = r(256);
    return [{}];
  } },
  scroll_road: { set: M => { M[N.player_speed] = r(8); M[N.road_fine_scroll] = r(4); M[N.road_fine_row] = r(4); M[N.road_column] = r(0x50); M[N.cache_row] = r(8); M[N.cache_first_row] = M[N.cache_row] + 1 & 7; M[N.road_end_flag] = r(4) ? 0 : 0xFF; M[N.progress_rows] = 1 + r(3); if (r(3) === 0) { M[N.road_row_low] = M[N.road_place_low] = 0; M[N.road_row_high] = 0x9C + r(2); M[N.road_place_high] = M[N.road_row_high] + 2; } return [{}]; } },
  unpack_road_row: { set: M => { M[N.cache_row] = r(8); M[N.road_row_low] = r(256); M[N.road_place_low] = M[N.road_row_low]; if (r(5) === 0) M[M[N.road_row_low] | M[N.road_row_high] << 8] = 0x80; return [{}]; } },
  run_actors: { set: M => { scene(M); M[N.road_end_flag] = some([0, 0, 0, 0xFF, 0xFE]); if (M[N.road_end_flag] && r(2)) for (let x = 0; x < 10; x++) M[N.actor_y + x] = r(2) ? 0xF8 : 4; M[N.actor_type] = 0; return [{}]; } },
  row_a_position: { set: M => { const a = some([6, 0x0B]); for (let i = 0; i < 10; i++) for (let y = 0; y < 5; y++) M[0x3B6E + 15 * i + y] = r(3) ? 0 : r(10) << 4 | r(10); return [{ a }, a]; } },
};
// every type of actor, in any slot, and the player and the rival in each of their states
for (let t = 0; t < 0x53; t++) TESTS['actor_' + t.toString(16)] = {
  at: M => M[N.actor_handlers_low + t] | M[N.actor_handlers_high + t] << 8, port: P => x => P.ACTORS[t](x),
  set: M => {
    scene(M);
    const x = t < 2 ? 0 : t === 0x29 || t === 0x2A ? 1 : 1 + r(9);
    if (x) actor(M, x, t);
    if (t === 1) { M[N.actor_type] = 1; M[N.actor_y] = some([0xC0, 0xC2, 0xC4 + 2 * r(20)]); M[N.countdown_steps] = 1 + r(2); M[N.stage_number] = r(2) * r(9); }
    if (t === 0) {
      M[N.player_state] = 2 * (r(3) ? r(10) : 0); M[N.state_phase] = some([1, 0xFF, r(0x20)]); M[N.state_steps] = M[N.player_state] === 4 ? r(4) : M[N.player_state] === 6 || M[N.player_state] === 8 ? r(8) : 0xFF;
      M[N.actor_frame] = r(13) | 0x80 * r(2); M[N.player_y_copy] = M[N.actor_y]; M[N.change_steps] = 1 + r(9); M[N.fire_history] = r(256); M[N.ramp_boost] = r(6); M[N.road_column] = r(0x50); M[N.road_fine_column] = 2 * r(4); M[N.shake_count] = r(6); M[N.shake_steps] = r(8);
      M[N.last_shake_direction] = some([0, 4, 8]); M[N.clock_seconds] = some([0x59, r(6) << 4 | r(10)]); M[N.clock_hundredths] = 4 * r(3) + 0x90 * r(2); M[N.player_colour] = 2 + r(5);
      if (M[N.player_state] === 0x0A) { M[N.carrier_present] = 0xFF; M[N.actor_y] = M[N.player_y_copy] = some([0xC0, 0xC2, 0xF0]); M[N.actor_timer] = 1 + r(2); }
      // the ground under the car itself
      const at = 0xC400 + 40 * ((M[N.actor_y] - 0x4A >> 3) + 3) + (0x56 - 0x10 >> 2);
      if (r(2)) for (let i = 0; i < 8; i++) M[at + 40 * r(6) + r(6)] = r(256);
    }
    if (t === 0x29 || t === 0x2A) {
      M[N.rival_state] = r(6) ? 2 * r(10) : 0xFF; M[N.rival_controls] = r(16); M[N.rival_speed] = r(8); M[N.rival_x] = 0x20 + r(0x80); M[N.rival_x_high] = 0; M[N.rival_y] = 0x38 + r(0xC0);
      M[N.rival_vertical_speed] = r(5); M[N.rival_timer] = some([1, 2, 0xFF, 5, 9]); if (M[N.rival_state] === 6) M[N.rival_timer] = 1 + r(9); M[N.rival_frame] = r(7) | 0x80 * r(2);
    }
    return [{ x }, x];
  } };
const LABEL = N, hex = v => '$' + v.toString(16).toUpperCase();
const seen = process.env.SEEN ? new Uint8Array(65536) : null;   // as lockstep.js's
let fails = 0, ran = 0, lost = 0;
for (const [name, t] of Object.entries(TESTS)) {
  if (ONLY.length && !ONLY.includes(name)) continue;
  let bad = 0;
  for (let n = 0; n < CASES && bad < 2; n++) {
    ran++;
    const s = some(moments), A = s.ram.slice(), stick = 0x60 | r(32), timers = Array.from({ length: 64 }, () => r(4) ? r(256) : r(256) & 0xE0);
    const [regs, ...args] = t.set(A);
    const was = A.slice(), B = A.slice(), side = () => ({ vic: s.vic.slice(), colour: s.colour.slice(), log: [], i: 0 }), ca = side(), cb = side();
    const read = (c, a) => (a === 0xDC04 || lib.volatile(a) ? timers[c.i++ & 63] : a === 0xDC00 ? stick : a >= 0xDC00 ? 0xFF : a < 0xD400 ? c.vic[a & 0x3F] : a >= 0xD800 ? c.colour[a - 0xD800] | 0xF0 : 0);
    const write = (c, a, v) => { if (a < 0xD400) c.vic[a & 0x3F] = v; else if (a < 0xD800) c.log.push(a, v); else if (a < 0xDC00) c.colour[a - 0xD800] = v & 15; };
    const cpu = new CPU(A, { port: 0x35, io: { read: a => read(ca, a), write: (a, v) => write(ca, a, v) } });
    cpu.sp = 0xFF;
    if (seen) { const st = cpu.step; cpu.step = function () { seen[this.pc] = 1; return st.apply(this, arguments); }; }
    const P = F.makePort(B, { vicRead: g => read(cb, 0xD000 | g), vicWrite: (g, v) => write(cb, 0xD000 | g, v & 255), sidWrite: (g, v) => write(cb, 0xD400 | g, v & 255), colourRead: i => cb.colour[i], colourWrite: (i, v) => write(cb, 0xD800 | i, v), ciaRead: g => read(cb, 0xDC00 | g), ciaWrite: () => {}, read: a => read(cb, a) });
    const diffs = [];
    try { cpu.call(typeof t.at === 'function' ? t.at(A) : LABEL[t.at || name], regs, { maxSteps: 1e6 }); }
    catch (e) { lost++; continue; }                  // the chance bytes crash the game itself, or hold it in a loop for ever
    try {
      const out = (t.port ? t.port(P) : P[name])(...args);
      if (t.ret && out !== t.ret(cpu)) diffs.push('returns ' + t.ret(cpu) + ', port ' + out);
    } catch (e) { diffs.push(e.stack.split('\n').slice(0, 3).join(' ')); }
    for (let a = 2; a < 65536 && diffs.length < 8; a++) if ((a < 0x100 || a > 0x1FF) && A[a] !== B[a]) diffs.push(hex(a) + ' was ' + hex(was[a]) + ' game ' + hex(A[a]) + ' port ' + hex(B[a]));
    for (let a = 0; a < 0x2F; a++) if (ca.vic[a] !== cb.vic[a]) diffs.push('vic ' + hex(a) + ' game ' + hex(ca.vic[a]) + ' port ' + hex(cb.vic[a]));
    if (ca.log.join() !== cb.log.join()) diffs.push('SID game ' + ca.log.slice(0, 24).map(hex).join(' ') + ' port ' + cb.log.slice(0, 24).map(hex).join(' '));
    if (ca.i !== cb.i) diffs.push('random numbers drawn: game ' + ca.i + ' port ' + cb.i);
    if (Buffer.compare(Buffer.from(ca.colour), Buffer.from(cb.colour))) diffs.push('colour RAM');
    if (diffs.length) { bad++; fails++; console.log(name + ' case ' + n + ' ' + JSON.stringify(regs) + ': ' + diffs.slice(0, 8).join('; ')); }
  }
}
if (seen) require('fs').writeFileSync(process.env.SEEN, Buffer.from(seen));
console.log(Object.keys(TESTS).length + ' routines, ' + ran + ' cases (' + lost + ' that the game does not come back from): ' + (fails ? fails + ' differ' : 'all as the game\'s'));
process.exitCode = fails ? 1 : 0;
