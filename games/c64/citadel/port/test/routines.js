'use strict';
// Routines of the port alone against the game's own (kit/cpu/cpu6502.js, cpu.call), on moments of
// play made here on the kit's C64 with the bytes each reads changed at random: the cases that
// lockstep sessions seldom or never reach (an effect that sweeps its pulse, sixteen slots all full, a
// lid scrolled away, a homing shot in line, a warning on the panel). Memory, colour RAM and what was
// written to the video chip and the SID are compared after each.
//   node port/test/routines.js [cases each, default 3000]
const path = require('path');
const lib = require('./lib.js');
const { CPU } = require(path.join(lib.REPO, 'kit/cpu/cpu6502.js'));
const { PortChips } = require(path.join(lib.REPO, 'kit/c64/lockstep.js'));
const { loadPort } = require('./port.js');
const F = loadPort(), { N } = lib;
const CASES = +(process.argv[2] || 3000);
const LABEL = new Map(require('../../listing.json').index.map(i => [i.n, i.a]));

const moments = [];
for (const kind of ['idle', 'play', 'probe']) {
  const m = lib.boot(), play = lib.player(kind, 3), v = lib.view(m);
  for (let f = 0; f < 2600; f++) {
    play(v);
    m.runFrames(1);
    if (f % 80 === 0 && f > 200) moments.push({ ram: m.ram.slice(), vic: m.vic.slice(), colour: m.colour.slice(), sidw: m.sidw.slice(), title: m.ram[0xFFFF] === 0xA5 });
  }
}
const inGame = moments.filter(m => !m.title), titles = moments.filter(m => m.title);
const r = lib.rng(4242), some = a => a[r(a.length)], bcd = () => r(10) << 4 | r(10), flag = () => r(2) * 255;
const chips = (s, input, noise) => {
  const c = new PortChips();
  c.vic.set(s.vic); c.colour.set(s.colour); c.sidw.set(s.sidw);
  c.game = { keys: input.keys, joy: input.joy, joy1: 31, cpu: { cycles: 0 } };
  let i = 0;
  const rd = c.ioRead;
  c.ioRead = function (a) { return a === 0xD41B ? noise[i++ & 1023] : rd.call(this, a); };
  return c;
};
const TYPES = [0, 1, 2, 3, 4, 6, 7, 8, 0x0A, 0x0D, 0x10, 0x14, 0x18, 0x19, 0x1A, 0x1B, 0x20, 0x21, 0x22, 0x23, 0x25, 0x27, 0x28, 0x29, 0x2A, 0x2D];
// sixteen objects about the Monitor
const objects = M => {
  const one = r(4) ? -1 : r(16);
  for (let x = 0; x < 16; x++) {
    const t = M[N.object_type + x] = some(TYPES);
    M[N.object_x + x] = M[N.monitor_x] + r(80) - 40; M[N.object_x_high + x] = r(6) ? 0 : 1; M[N.object_y + x] = r(3) ? M[N.monitor_y] + r(80) - 40 : 0x30 + r(0xD0);
    M[N.object_cell_x + x] = M[N.monitor_cell_x] + r(9) - 4 & 31; M[N.object_cell_y + x] = M[N.monitor_cell_y] + r(9) - 4 & 15;
    M[N.object_moves + x] = r(3) ? 0 : r(64); M[N.object_captured + x] = x === one ? 0xFF : 0; M[N.object_fire_delay + x] = r(2) ? 0 : r(16);
    M[N.object_trap + x] = r(3) ? r(38) : 0xFF; M[N.object_strength + x] = r(5); M[N.guard_turn_choice + x] = flag();
    M[N.object_picture + x] = M[N.type_first_picture + t] + r(8); M[N.object_animation_delay + x] = r(3); M[N.object_animation_step + x] = r(2) ? 1 : 0xFF;
    M[N.object_speed_x + x] = r(2) << 7 | r(5); M[N.object_speed_y + x] = r(2) << 7 | r(5);
  }
  // as the sort leaves them
  const order = Array.from({ length: 16 }, (_, i) => i).sort((a, b) => M[N.object_y + b] - M[N.object_y + a]);
  order.forEach((x, i) => { M[N.sprite_order + i] = x; });
  M[N.weapon] = r(5); M[N.energy] = r(17); M[N.current_level] = r(16); M[N.scroll_step] = 1 + r(2);
  return {};
};
const queue = M => {
  objects(M);
  const full = r(3) === 0;
  for (let x = 0; x < 16; x++) {
    if (full) M[N.object_type + x] = 0x20; else if (r(2)) M[N.object_type + x] = 0;
    M[N.queued_source + x] = r(3) ? 0xFF : r(16); M[N.queued_trap + x] = r(3) ? 0xFF : r(38); M[N.queued_type + x] = some([0x20, 0x25, 0x27, 0x28, 0x29, 0x2A, 0x2D]);
    M[N.queued_x + x] = r(256); M[N.queued_x_high + x] = r(2); M[N.queued_y + x] = r(256); M[N.queued_speed_x + x] = r(256); M[N.queued_speed_y + x] = r(256);
    const a = (M[N.trap_status] | M[N.trap_status_high] << 8) + r(38); M[a] = M[a] & 0x1F | r(8) << 5;
  }
  M[N.captured_trap] = r(38); M[N.entering_level] = flag();
  return {};
};
const lid = M => { objects(M); M[N.lid_opening] = 0xFF; M[N.lid_x] = r(256); M[N.lid_x_high] = r(2) * 2; M[N.monitor_y] = r(3) ? r(256) : some([0x10, 0xFC]); M[N.frame_phase] = 1 + r(3); return {}; };
const music = M => {
  const p = { a: r(4) };
  M[N.music_playing] = 0xFF; M[N.tempo_count] = r(2);
  for (let v = 0; v < 3; v++) {
    M[N.voice_instrument + v] = 8 * r(16); M[N.instrument_flags + v] = r(64); M[N.voice_glide + v] = r(2) ? 0 : 0x80 | r(128); M[N.vibrato_wait + v] = r(2); M[N.attack_frames + v] = r(2) * r(4);
    M[N.vibrato_ready + v] = flag(); M[N.vibrato_returning + v] = flag(); M[N.vibrato_position + v] = r(5); M[N.vibrato_limit + v] = 1 + r(4); M[N.vibrato_sign + v] = flag();
    M[N.voice_note + v] = r(95); M[N.voice_pitch_low + v] = r(256); M[N.voice_pitch_high + v] = r(256); M[N.voice_pulse_low + v] = r(256); M[N.voice_pulse_high + v] = r(16); M[N.sweep_direction + v] = r(2);
    M[N.attack_done + v] = flag(); M[N.note_age + v] = r(4); M[N.note_steps_left + v] = r(4); M[N.gate_mask + v] = 0xFF - r(2); M[N.note_header + v] = r(64);
  }
  return p;
};
const X = q => [q.x], A = q => [q.a];
// name: what to change, giving the registers the game's routine is called with; args, the port's
// arguments from them; title, on moments of the title
const TESTS = {
  play_voice: { set: M => {
    const x = 7 * r(3);
    M[N.effect_request_1 + x] = r(2) ? 0xFF : r(32); M[N.effect_playing + x] = r(32); M[N.effect_hold + x] = r(2) * r(24);
    M[N.effect_gate_frames + x] = r(3); M[N.effect_tail_frames + x] = some([0, 1, 5, 0xFF]); M[N.effect_waveform + x] = r(2) ? M[N.effect_release_waveform + x] : r(256);
    M[N.slide_mode + x] = r(11); M[N.slide_turned + x] = flag(); M[N.slide_low + x] = r(256); M[N.slide_high + x] = r(8);
    M[N.pulse_sweep + x] = r(3) ? r(256) : 0; M[N.pulse_sweeping_down + x] = r(2); M[N.effect_pulse_high + x] = r(3) ? 6 + r(10) : r(256); M[N.effect_pulse_low + x] = r(256);
    M[N.twist_flags + x] = r(16); M[N.twist_countdown + x] = r(3); M[N.twist_period + x] = r(8); M[N.twist_value + x] = r(256);
    return { x };
  }, args: X },
  shape_note: { set: M => { const q = music(M); M[N.tempo_count] = 1; return q; } },
  start_music: { set: () => ({ a: r(4) }), args: A },
  play_music: { set: music },
  objects_left: { set: lid }, objects_right: { set: lid }, objects_up: { set: lid }, objects_down: { set: lid },
  place_queued: { set: queue }, remove_offscreen: { set: lid }, move_objects: { set: objects },
  place_carried_robot: { set: M => { queue(M); M[N.carried_robot_type] = r(4) ? 0x20 + r(8) : 0xFF; return { y: r(5) ? r(16) : 0xFF }; }, args: q => [q.y] },
  animate_all: { set: M => { lid(M); M[N.monitor_dying] = r(4) ? 0 : 0xFF; M[N.leaving_by_shaft] = r(4) ? 0 : 0xFF; M[N.monitor_animation_delay] = r(3); M[N.monitor_animation] = r(14); M[N.icon_state] = r(9); M[N.icon_wanted] = some([0, 3, 4, 5, 6, 7, 8]);
    M[N.icon_step] = r(4); M[N.icon_flip_delay] = r(2); M[N.icon_flip] = flag(); M[N.icon_cost] = r(9); M[N.monitor_moving] = flag(); M[N.facing] = r(5); M[N.stop_delay] = r(3); M[N.robot_locked] = flag(); M[N.leaving_level] = flag(); M[N.lid_picture_delay] = r(2); M[N.lid_picture] = r(11); return {}; } },
  check_background: { set: M => { lid(M); M[N.monitor_y] = 142; const s = M[N.shown_screen] ? 0x7400 : 0x7000; for (let i = 0; i < 300; i++) M[s + 80 + r(920)] = some([0xFC, 0xFD, 0xFE, 0xFF, 0x7B, 0x7C, 0x7F, 0x80, 0x90]); for (let i = 0; i < 4; i++) M[N.shot_spent + i] = r(3) ? 0 : 0xFF; for (let i = 0; i < 16; i++) M[N.object_y + i] = 0x40 + r(0xA0); M[N.lid_y] = 0x45 + r(0xA0); M[N.object_x_high + r(16)] = 0; for (let i = 0; i < 16; i++) if (M[N.object_x_high + i]) M[N.object_x + i] = r(0x50); if (M[N.lid_x_high]) M[N.lid_x] = r(0x50); return {}; } },
  check_monitor: { set: M => { objects(M); M[N.frame_phase] = 2; M[N.monitor_dying] = 0; M[N.probe_active] = flag(); M[N.probe_out] = flag(); M[N.probe_target] = 0xFF; M[N.lid_x] = r(256); M[N.lid_x_high] = r(2) * 2; M[N.lid_y] = 0x45 + r(0xA0);
    M[N.cell_quarters_left] = r(4); M[N.joystick] = r(32); M[N.shaft_used] = r(4) ? 0 : 0xFF; M[N.fire_released] = flag(); M[N.fire_ready] = flag();
    if (r(3)) M[(M[N.monitor_cell_x] | 0x80) << 8 | 4 * M[N.monitor_cell_y] + 0x41] = some([0x6F, 0x2E, 0x7C, 0x22]); return {}; } },
  draw_panel: { set: M => { objects(M); M[N.frame_phase] = 0; for (let i = 0; i < 3; i++) M[N.score_low + i] = bcd(); M[N.energy_refilling] = r(3) ? 0 : 0xFF; M[N.ammunition] = r(60);
    for (const a of [N.energy_flash_delay, N.monitors_flash_delay, N.armour_flash_delay]) M[a] = r(3); for (const a of [N.energy_flash, N.monitors_flash, N.armour_flash]) M[a] = flag(); M[N.monitors_flashing] = flag(); M[N.monitors_flash_count] = r(3); M[N.panel_robot] = r(4) ? 0x20 : r(3); return {}; } },
  use_probe: { set: M => { objects(M); M[N.probe_target] = r(8) ? r(16) : 0xFF; return {}; } },
  run_probe: { set: M => { objects(M); M[N.probe_out] = r(4) ? 0xFF : 0; M[N.probe_target] = r(2) ? r(16) : 0xFF; M[N.joystick] = r(32); M[N.probe_timer] = r(8); M[N.lid_x] = r(256); M[N.lid_x_high] = r(2) * 2; M[N.lid_y] = 0x40 + r(0xB0); M[N.probe_flash_delay] = r(2); M[N.monitor_dying] = r(8) ? 0 : 0xFF; return {}; } },
  run_weapon: { set: M => { objects(M); M[N.probe_active] = 0; M[N.joystick] = r(32); M[N.reload_delay] = r(2); M[N.ammunition] = 1 + r(3); M[N.frame_phase] = r(4); M[N.fine_scroll_x] = r(3) ? some([0, 7]) : r(8); M[N.fine_scroll_y] = r(3) ? some([0, 7]) : r(8); M[N.fire_ready] = flag(); M[N.press_count] = r(3); M[N.probe_timer] = r(3); M[N.travel_direction] = some([15, 15, 14, 7]); M[N.spread_count] = r(4);
    for (let x = 0; x < 4; x++) { M[N.shot_active + x] = flag(); M[N.shot_life + x] = r(6); M[N.shot_covers + x] = r(3) ? r(256) : 0xF7; M[N.shot_column + x] = 1 + r(38); M[N.shot_row + x] = 2 + r(22); M[N.shot_spent + x] = r(4) ? 0 : 0xFF; } return {}; } },
  aim_homer: { set: M => { objects(M); const y = r(16); if (r(3) === 0) M[N.object_y + y] = M[N.monitor_y] + (M[N.object_x + y] - M[N.monitor_x]); return { y }; }, args: q => [q.y] },
  move_guard: { set: M => { objects(M); M[N.last_to_move] = r(16); M[N.travel_direction] = some([15, 14, 7]); M[N.joystick] = r(32); M[N.robot_locked] = flag(); M[N.locked_direction] = r(8); M[N.deeper_level] = flag(); return {}; } },
  check_traps: { set: M => { objects(M); for (let i = 0; i < 16; i++) { if (r(2)) M[N.object_type + i] = 1; M[N.opening_queue + i] = r(3) ? 0xFF : r(16); M[N.object_trap + i] = r(38); } M[N.last_trap_checked] = r(16); M[N.queue_head] = r(16); M[N.gothic_trap_wait] = flag(); M[N.frame_count] = r(100); return {}; } },
  open_next_trap: { set: M => { objects(M); for (let i = 0; i < 16; i++) M[N.opening_queue + i] = r(3) ? 0xFF : r(16); M[N.queue_head] = r(16); M[N.queue_tail] = r(16); for (const a of [N.lid_busy, N.lid_started, N.lid_opening]) M[a] = flag(); M[N.probe_active] = r(5) ? 0 : 0xFF; M[N.queue_length] = r(6); return {}; } },
  list_visible_traps: { set: M => { M[N.scroll_column] = r(4) ? r(0x5C) - 1 : 0xFF; M[N.scroll_row] = r(0x2C) - 2; for (let i = 0; i < 20; i++) { const a = (M[N.trap_status] | M[N.trap_status_high] << 8) + r(38); if (M[a]) M[a] = M[a] & 0x1F | r(8) << 5 || 1; } return {}; } },
  animate_beams: { set: M => { M[N.current_level] = some([0, 6, 7, 9]); M[N.beam_rest_count] = r(2); M[N.beams_resting] = flag(); M[N.beam_flicker] = flag(); M[N.shaft_pulse_delay] = r(2); M[N.shaft_pulse] = flag(); M[N.doors_to_redraw] = flag(); M[N.used_switch] = r(38); return {}; } },
  add_score: { set: M => { for (const a of [N.score_low, N.score_middle, N.score_high]) M[a] = r(3) ? bcd() : 0x99; M[N.points_low] = bcd(); M[N.points_high] = bcd(); M[N.monitors_left] = r(12); return {}; } },
  choose_direction: { set: M => { M[N.frame_phase] = 3; M[N.cell_quarters_left] = r(3) ? 0 : r(4); M[N.joystick] = r(32); M[N.travel_direction] = some([15, 14, 13, 11, 7]); return {}; } },
  scroll_and_move: { set: M => { lid(M); M[N.frame_phase] = r(4); M[N.travel_direction] = some([15, 14, 13, 11, 7]); M[N.monitor_x] = r(3) ? some([0x94, 0xAC, 0xB4]) : 2 * r(128); M[N.monitor_x_high] = r(6) ? 0 : 1; M[N.monitor_y] = r(3) ? some([0x96, 0x9E, 0xA6]) : 2 * r(128);
    M[N.fine_scroll_x] = r(8); M[N.fine_scroll_y] = r(8); M[N.not_scrolled_x] = flag(); M[N.not_scrolled_y] = flag(); M[N.scroll_column] = r(3) ? r(0x5B) : some([0xFF, 0x5A]); M[N.scroll_row] = r(3) ? r(0x2A) : some([0xFE, 0x29]); return {}; } },
  read_controls: { set: M => { M[N.frame_phase] = r(6) ? 3 : 1; M[N.monitor_dying] = r(6) ? 0 : 0xFF; M[N.leaving_by_shaft] = r(6) ? 0 : 0xFF; M[N.key_held] = flag(); M[N.game_paused] = 0; return {}; } },
  find_place: { title: true, set: M => { const a = Array.from({ length: 5 }, () => [bcd(), bcd(), bcd(), 0]).sort((p, q) => q[2] - p[2] || q[1] - p[1] || q[0] - p[0]); a.slice(0, 4).forEach((s, i) => s.forEach((b, k) => { M[N.high_scores + 4 * i + k] = b; }));
    (r(3) ? [bcd(), bcd(), bcd(), 0] : some(a)).forEach((b, k) => { M[N.score_low + k] = b; }); return {}; } },
  store_high_score: { title: true, set: M => { M[N.table_place] = 4 * r(4); M[N.current_level] = r(16); for (let i = 0; i < 8; i++) M[N.typed_name + i] = 0x80 + r(28); return {}; } },
  draw_high_scores: { title: true, set: () => ({}) },
  read_title_keys: { title: true, set: M => { M[N.space_held] = flag(); M[N.f5_held] = flag(); return {}; } },
  run_drones_page: { title: true, set: M => { M[N.drones_showing] = 0xFF; M[N.frame_count] = r(3) ? 2 * r(128) : 0; M[N.drone_page_delay] = r(2); M[N.drone_index] = r(3) ? r(21) : some([0xFF, 19, 20]); M[N.drone_type] = some([0, 2, 3, 0x0A, 0x20, 0x21, 0x23, 0x25, 0x18]); const p = M[N.type_first_picture + M[N.drone_type]] + r(8);
    for (let i = 0; i < 6; i++) M[0x77F8 + i] = p; if (r(3) === 0) for (let i = 0; i < 6; i++) M[0x77F8 + i] = M[N.type_last_picture + M[N.drone_type]]; M[N.drone_animation_delay] = r(2); M[N.drone_animation_step] = r(2) ? 1 : 0xFF; M[N.title_pulse_delay] = r(2); M[N.title_pulse] = flag(); return {}; } },
};

const hex = v => '$' + v.toString(16).toUpperCase();
const seen = process.env.SEEN ? new Uint8Array(65536) : null;
let fails = 0;
for (const [name, t] of Object.entries(TESTS)) {
  let bad = 0;
  for (let n = 0; n < CASES && bad < 3; n++) {
    const s = some(t.title ? titles : inGame), A1 = s.ram.slice(), input = { keys: new Set(), joy: r(32) }, noise = Array.from({ length: 1024 }, () => r(256));
    for (let k = r(4); k > 0; k--) input.keys.add(r(3) ? some([0x3F, 0x3E, 0x3C, 4, 5, 6, 3, 1]) : r(64));
    const regs = t.set(A1), B = A1.slice(), ca = chips(s, input, noise), cb = chips(s, input, noise);
    const cpu = new CPU(A1, { port: { dir: 0x2F, data: 0x35 }, io: { read: a => ca.ioRead(a), write: (a, v) => ca.ioWrite(a, v) } });
    cpu.sp = 0xFF;
    const wr = (a, v) => cb.ioWrite(a & 0xFFFF, v & 255), rd = a => cb.ioRead(a & 0xFFFF);
    const P = F.makePort(B, { read: rd, write: wr, vicRead: q => rd(0xD000 | q), vicWrite: (q, v) => wr(0xD000 | q, v), sidRead: q => rd(0xD400 | q), sidWrite: (q, v) => wr(0xD400 | q, v),
      colourRead: i => cb.colour[i], colourWrite: (i, v) => wr(0xD800 | i, v), ciaRead: q => rd(0xDC00 | q), ciaWrite: (q, v) => wr(0xDC00 | q, v), cia2Read: q => rd(0xDD00 | q), cia2Write: (q, v) => wr(0xDD00 | q, v) });
    const diffs = [];
    try {
      // shape_note runs on into write_voice and round the voices, so it is called through play_music
      const call = name === 'shape_note' ? 'play_music' : name;
      cpu.call(LABEL.get(call), regs, { maxSteps: 1e6, executed: seen || undefined });
      P[call](...(t.args ? t.args(regs) : []));
    } catch (e) { diffs.push(e.stack.split('\n').slice(0, 3).join(' ')); }
    for (let a = 2; a < 65536 && diffs.length < 8; a++) if ((a < 0x100 || a > 0x1FF) && A1[a] !== B[a]) diffs.push(hex(a) + ' game ' + hex(A1[a]) + ' port ' + hex(B[a]));
    for (const k of ['colour', 'vic', 'sidw']) for (let i = 0; i < ca[k].length; i++) if (ca[k][i] !== cb[k][i]) { diffs.push(k + ' ' + hex(i) + ' game ' + ca[k][i] + ' port ' + cb[k][i]); break; }
    if (diffs.length) { bad++; console.log('FAIL ' + name + ' case ' + n + ': ' + diffs.join(', ')); }
  }
  if (bad) fails++; else console.log('ok   ' + name + ', ' + CASES + ' cases');
}
if (seen) require('fs').writeFileSync(process.env.SEEN, Buffer.from(seen));
console.log(fails ? 'FAIL: ' + fails + ' routines' : 'ok: every routine as the game\'s');
process.exitCode = fails ? 1 : 0;
