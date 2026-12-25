// The sound driver ($E000-$EEB9), run once a frame by a raster handler: three voices of notes, drums
// and commands, their modulations, and the sound effects, which take the first voice from the music.
(function (root) {
'use strict';
const N = root.Play1942Names;
root.Play1942Groups.sound = function (P) {
  const M = P.M, r = P.r, w = P.w, sid = (g, v) => P.io.sidWrite(g, v & 255);
  const PATTERN = N.voice_1_pattern;              // a pointer for each voice, two bytes apart
  const bit = () => M[N.voice_bit], free = () => M[N.voices_free] & M[N.voice_bit];

  P.run_sound = () => {
    P.step_music(); P.write_voices(); P.modulate_pulse_all(); P.write_voices();
    if (P.dec(N.drum_timer) === 0) {
      M[N.drum_timer] = M[N.drum_pace];
      for (let v = 0; v < 3; v++) { P.use_voice(v); P.step_drum(); }
    }
    P.run_sfx();
  };
  P.use_voice = v => { M[N.voice_index] = v; M[N.voice_registers] = 7 * v; M[N.voice_bit] = 1 << v; };

  // --- the patterns
  P.step_music = () => {
    if (P.dec(N.tempo_timer)) return;
    M[N.tempo_timer] = M[N.tempo];
    for (let v = 0; v < 3; v++) if (M[N.voices_playing] & 1 << v) P.step_voice(v);
  };
  // the next bytes of voice v's pattern: a command or the end of a pattern leads to the next at once.
  // Only the second and the third voice look first whether a command has stopped the tune
  P.step_voice = v => {
    do {
      const y = P.voice_byte(v);
      if (y > 0) P.setWord(PATTERN + 2 * v, P.word(PATTERN + 2 * v) + y);
      if (y >= 0) return;
    } while (v === 0 || M[N.voices_playing] & 1 << v);
  };
  // one of them: how many bytes it took, 0 when the voice's note goes on, -1 to read another
  P.voice_byte = v => {
    const at = PATTERN + 2 * v;
    P.use_voice(v);
    M[N.pattern_copy] = M[at]; M[N.pattern_copy_high] = M[at + 1];
    if (!P.count_note(v)) return 0;
    const p = P.word(at), b = M[p], n = M[p + 1];
    if (b === 0) { P.next_pattern(v); return -1; }
    if (b >= 0xF0) { M[N.drum_ticks + v] = n; P.play_drum(b, 1); return 2; }
    if (b >= 0xC8) { P.run_command(b); return -1; }
    M[N.note_ticks + v] = b;
    if (n) {
      P.note_to_pitch(n, v); P.set_pitch(v); P.restart_effects(v);
      if (!(M[N.voices_free] & 1 << v)) return 2;
    }
    const g = 7 * v + 4, wave = M[N.voice_waveform + v];
    sid(g, wave); M[N.voice_control + v] = wave;
    if (n) { sid(g, wave + 1); M[N.voice_control + v] = wave + 1; }
    return 2;
  };
  P.note_to_pitch = (a, x) => {
    M[N.note_byte] = a; M[N.driver_saved_x] = x;
    const i = N.note_table + 2 * (a & 15), oct = a >> 4 & 7;
    let f = M[i] << 8 | M[i + 1];
    if (oct > 5) f = f << oct - 5 & 0xFFFF; else if (oct < 5) f >>= M[N.octave_shifts + oct] + 1;
    M[N.work_pitch_high] = f >> 8; M[N.work_pitch_low] = f;
  };
  P.set_pitch = x => {
    M[N.pitch_high + x] = M[N.note_pitch_high + x] = M[N.work_pitch_high];
    M[N.pitch_low + x] = M[N.note_pitch_low + x] = M[N.work_pitch_low];
  };
  // counts a note down; true when the voice's next bytes are due
  P.count_note = x => {
    if (M[N.drum_on + x]) { P.play_drum(M[N.drum_on + x], 0); return false; }
    const left = P.dec(N.note_ticks + x);
    if (free() && left <= M[N.release_point + x]) {
      M[N.driver_saved_x] = x;
      sid(M[N.voice_registers] + 4, M[N.voice_waveform + x]); M[N.voice_control + x] = M[N.voice_waveform + x];
    }
    return left === 0;
  };
  P.restart_effects = x => {
    M[N.unfinished_delay_left + x] = M[N.unfinished_delay + x]; M[N.unfinished_state + x] = 0;
    M[N.pulse_delay_left + x] = M[N.pulse_delay + x];
    if (M[N.pulse_restart] & bit()) { M[N.pulse_high + x] = M[N.pulse_start_high + x]; M[N.pulse_low + x] = M[N.pulse_start_low + x]; }
    M[N.vibrato_delay_left + x] = M[N.vibrato_delay + x];
    M[N.slide_delay_left + x] = M[N.slide_delay + x];
    M[N.alternate_delay_left + x] = M[N.alternate_delay + x];
    M[N.alternate_state + x] = 0; M[N.note_started] = 1;
  };
  P.next_pattern = x => {
    M[N.order_pointer] = M[N.order_low + x]; M[N.order_pointer_high] = M[N.order_high + x];
    const p = P.word(N.order_pointer);
    let y = M[N.order_place + x];
    M[PATTERN + 2 * x] = M[p + y];
    if (!M[p + y + 1]) { y = 0; M[PATTERN + 2 * x] = M[p]; }     // the list goes round
    M[PATTERN + 2 * x + 1] = M[p + y + 1];
    M[N.order_place + x] = y + 2; M[N.note_ticks + x] = 1;
  };

  // --- the drums
  P.play_drum = (a, y) => {
    const x = M[N.voice_index];
    M[N.command_byte] = a; M[N.driver_saved_y] = y;
    if (!M[N.drum_on + x]) {
      M[N.pitch_high + x] = M[N.note_pitch_high + x] = M[N.pitch_low + x] = M[N.note_pitch_low + x] = 0;
      const n = a - 0xF0 & 255;
      M[N.drum_on + x] = M[N.drum_steps_on + x] = n + 1; M[N.drum_index + x] = 2 * n;
      const i = M[N.drum_index + x], g = M[N.voice_registers];
      M[N.command_pointer] = M[N.drum_pointers + i]; M[N.command_pointer_high] = M[N.drum_pointers + i + 1];
      if (free()) {
        const p = P.word(N.command_pointer);
        sid(g + 5, M[p]); sid(g + 6, M[p + 1]); sid(g + 3, M[p + 2]); sid(g + 2, M[p + 3]);
        if (M[p + 4]) sid(0x17, bit() | r(N.filter_routing));
        sid(g + 4, M[p + 5]); sid(g + 4, M[p + 5] + 1); sid(g + 1, M[p + 6]); sid(g, M[p + 7]);
        M[N.drum_address_low + x] = p; M[N.drum_address_high + x] = p >> 8;
        M[N.drum_position + x] = 8; P.dec(N.drum_ticks + x);
        return;
      }
    }
    if (P.dec(N.drum_ticks + x) === 0) { M[N.drum_on + x] = 0; M[N.note_ticks + x] = 1; P.drum_done(x); }
  };
  P.drum_done = x => {
    if (!(bit() & r(N.filter_routing))) sid(0x17, ~bit() & r(N.filter_routing));
    M[N.drum_steps_on + x] = 0;
  };
  P.step_drum = () => {
    const x = M[N.voice_index], g = M[N.voice_registers], y = M[N.drum_position + x];
    if (!free() || !M[N.drum_steps_on + x]) return;
    M[N.command_pointer] = M[N.drum_address_low + x]; M[N.command_pointer_high] = M[N.drum_address_high + x];
    const p = P.word(N.command_pointer) + y;
    if (M[p] === 0xFF) { P.drum_done(x); return; }
    sid(g + 4, M[p]); sid(g + 1, M[p + 1]); sid(g, M[p + 2]);
    M[N.drum_position + x] = y + 3;
  };

  // --- the commands of a pattern, $C8 to $DE: each takes its values from the bytes after it (get)
  // and returns how many it took
  const on = a => { M[a] |= bit(); }, off = a => { M[a] &= ~bit(); };
  const COMMANDS = [
    ['cmd_volume', get => { const v = r(N.volume_and_mode) & 0xF0 | get(0); sid(0x18, v); w(N.volume_and_mode, v); return 1; }],
    ['cmd_tempo', get => { M[N.tempo] = get(0); return 1; }],
    ['cmd_attack_decay', (get, x) => { M[N.attack_decay + x] = get(0); return 1; }],
    ['cmd_sustain_release', (get, x) => { M[N.sustain_release + x] = get(0); return 1; }],
    ['cmd_waveform', (get, x) => { M[N.voice_waveform + x] = get(0); return 1; }],
    ['cmd_pulse_width', (get, x) => { M[N.pulse_high + x] = get(0); M[N.pulse_low + x] = get(1); return 2; }],
    ['cmd_filter', get => {
      const f = bit() | r(N.filter_routing), v = get(0) | r(N.volume_and_mode);
      w(N.filter_routing, f); sid(0x17, f); w(N.volume_and_mode, v); sid(0x18, v); sid(0x16, get(1)); sid(0x15, get(2));
      return 3;
    }],
    ['cmd_pulse_modulation', (get, x) => {
      on(N.pulse_on); M[N.pulse_pace + x] = get(0); M[N.pulse_delay + x] = M[N.pulse_delay_left + x] = get(1);
      M[N.pulse_step_high + x] = get(2); M[N.pulse_step_low + x] = get(3);
      if (get(4)) on(N.pulse_restart); else off(N.pulse_restart);
      return 5;
    }],
    ['cmd_unused_effect', (get, x) => { on(N.unfinished_on); M[N.unfinished_pace + x] = get(0); M[N.unfinished_delay + x] = M[N.unfinished_delay_left + x] = get(1); return 2; }],
    ['cmd_vibrato', (get, x) => {
      on(N.vibrato_on); M[N.vibrato_pace + x] = get(0); M[N.vibrato_delay + x] = M[N.vibrato_delay_left + x] = get(1);
      M[N.vibrato_depth_high + x] = get(2); M[N.vibrato_depth_low + x] = get(3);
      return 4;
    }],
    ['cmd_slide', (get, x) => {
      on(N.slide_on); M[N.slide_delay + x] = M[N.slide_delay_left + x] = get(0);
      P.note_to_pitch(get(1), x); M[N.pitch_high + x] = M[N.work_pitch_high]; M[N.pitch_low + x] = M[N.work_pitch_low];
      P.set_slide_target(get(2), x);
      return 3;
    }],
    ['cmd_alternate_waveform', (get, x) => {
      on(N.alternate_on); M[N.alternate_pace + x] = get(0); M[N.alternate_delay + x] = M[N.alternate_delay_left + x] = get(1);
      M[N.waveform_a + x] = get(2); M[N.waveform_b + x] = get(3);
      return 4;
    }],
    ['cmd_pulse_off', () => { off(N.pulse_on); off(N.pulse_restart); return 0; }],
    ['cmd_unused_effect_off', () => { off(N.unfinished_on); return 0; }],
    ['cmd_vibrato_off', () => { off(N.vibrato_on); return 0; }],
    ['cmd_nothing', () => 0],
    ['cmd_alternate_off', () => { off(N.alternate_on); return 0; }],
    ['cmd_filter_off', () => { const f = ~bit() & r(N.filter_routing); w(N.filter_routing, f); sid(0x17, f); return 0; }],
    ['cmd_release_point', (get, x) => { M[N.release_point + x] = get(0); return 1; }],
    ['cmd_unused_values', (get, x) => { M[N.unread_values_1 + x] = get(0); M[N.unread_values_2 + x] = get(1); M[N.unread_values_3 + x] = get(2); return 3; }],
    ['cmd_pulse_range', (get, x) => { M[N.pulse_start_high + x] = get(0); M[N.pulse_start_low + x] = get(1); M[N.pulse_limit + x] = get(2); M[N.pulse_unread + x] = get(3); return 4; }],
    ['cmd_drum_pace', get => { M[N.drum_pace] = M[N.drum_timer] = get(0); return 1; }],
    ['cmd_stop', () => { M[N.voices_playing] = M[N.voices_free] = 0; return 0; }],
  ];
  for (const [name, f] of COMMANDS) P[name] = f;
  P.run_command = a => {
    const x = M[N.voice_index], i = a - 0xC8;
    M[N.command_byte] = a;
    M[N.command_vector] = M[N.command_routines + 2 * i]; M[N.command_vector_high] = M[N.command_routines + 2 * i + 1];
    P.setWord(N.command_pointer, P.word(PATTERN + 2 * x));
    const p = P.word(N.command_pointer) + 1, took = P[COMMANDS[i][0]](k => M[p + k], x);
    M[N.note_ticks + x] = 1;
    P.setWord(N.command_pointer, p + took); P.setWord(PATTERN + 2 * x, p + took);
  };
  P.set_slide_target = (a, x) => {
    P.note_to_pitch(a, x);
    M[N.slide_end_low + x] = M[N.work_pitch_low]; M[N.slide_end_high + x] = M[N.work_pitch_high];
    M[N.slide_up + x] = M[N.work_pitch_high] > M[N.pitch_high + x] ? 1 : 0;
  };

  // --- the modulations
  P.modulate_pulse_all = () => { for (let v = 0; v < 3; v++) { P.use_voice(v); P.modulate_pulse(); P.vibrato(v); P.alternate_waveform(v); } };
  P.modulate_pulse = () => {
    const x = M[N.voice_index];
    if (!free() || !(M[N.pulse_on] & bit()) || M[N.drum_on + x]) return;
    if (M[N.pulse_delay_left + x]) { P.dec(N.pulse_delay_left + x); return; }
    if (P.dec(N.pulse_timer + x)) return;
    M[N.pulse_timer + x] = M[N.pulse_pace + x];
    if (P.step_pulse_width(x) >= M[N.pulse_limit + x]) P.reset_pulse_width(x);
  };
  P.step_pulse_width = x => {
    const v = M[N.pulse_low + x] + M[N.pulse_step_low + x] + (M[N.pulse_high + x] + M[N.pulse_step_high + x] << 8);
    M[N.pulse_low + x] = v; M[N.pulse_high + x] = v >> 8;
    return v >> 8 & 255;
  };
  P.reset_pulse_width = x => { M[N.pulse_low + x] = M[N.pulse_start_low + x]; M[N.pulse_high + x] = M[N.pulse_start_high + x]; };
  P.vibrato = x => {
    if (!free() || !(M[N.vibrato_on] & bit()) || M[N.drum_on + x]) return;
    if (M[N.vibrato_delay_left + x]) { P.dec(N.vibrato_delay_left + x); return; }
    if (P.dec(N.vibrato_timer + x) === 0) P.step_vibrato(x);
  };
  // four steps: the note, above it, the note, below it
  P.step_vibrato = x => {
    M[N.vibrato_timer + x] = M[N.vibrato_pace + x];
    const s = M[N.vibrato_step + x];
    if (s > 3) return;
    const note = M[N.note_pitch_high + x] << 8 | M[N.note_pitch_low + x], depth = M[N.vibrato_depth_high + x] << 8 | M[N.vibrato_depth_low + x];
    const f = s === 1 ? note + depth : s === 3 ? note - depth : note;
    M[N.pitch_low + x] = f; M[N.pitch_high + x] = f >> 8;
    M[N.vibrato_step + x] = s + 1 & 3;
  };
  P.alternate_waveform = x => {
    if (!free() || !(M[N.alternate_on] & bit()) || M[N.drum_on + x]) return;
    if (M[N.alternate_delay_left + x]) { P.dec(N.alternate_delay_left + x); return; }
    if (P.dec(N.alternate_timer + x) === 0) P.swap_waveform(x);
  };
  P.swap_waveform = x => {
    M[N.alternate_timer + x] = M[N.alternate_pace + x];
    const s = M[N.alternate_state + x] ? 0 : 1;
    M[N.alternate_state + x] = s;
    sid(7 * x + 4, M[N.voice_control + x] & 1 | (s ? M[N.waveform_a + x] : M[N.waveform_b]));
  };
  P.write_voices = () => { for (let x = 0; x < 3; x++) if (M[N.voices_free] & 1 << x && !M[N.drum_on + x]) P.write_voice(x, 7 * x); };
  P.write_voice = (x, g) => {
    sid(g + 1, M[N.pitch_high + x]); sid(g, M[N.pitch_low + x]); sid(g + 3, M[N.pulse_high + x]); sid(g + 2, M[N.pulse_low + x]);
    sid(g + 5, M[N.attack_decay + x]); sid(g + 6, M[N.sustain_release + x]);
  };

  // --- the effects
  P.run_sfx = () => {
    const n = r(N.sfx_request);
    if (n) P.start_sfx(n); else if (r(N.sfx_playing)) P.step_sfx();
  };
  // y is how far the effect has been read
  const wave = (p, y) => {
    sid(4, M[p + y]); sid(1, M[p + y + 1]); sid(0, M[p + y + 2]);
    y += 3;
    if (M[N.sfx_two_voices]) { sid(11, M[p + y]); sid(8, M[p + y + 1]); sid(7, M[p + y + 2]); y += 3; }
    M[N.sfx_position] = y; M[N.sfx_address] = p; M[N.sfx_address_high] = p >> 8;
  };
  P.start_sfx = n => {
    w(N.sfx_playing, 2 * n);
    const p = P.word(N.sfx_pointers + (2 * n & 255));
    P.setWord(N.sfx_pointer, p);
    w(N.sfx_request, 0);
    M[N.voices_free] &= 0xFE;
    M[N.sfx_pace] = M[N.sfx_timer] = M[p];
    sid(5, M[p + 1]); sid(6, M[p + 2]); sid(3, M[p + 3]); sid(2, M[p + 4]); sid(4, 0);
    let y = 5;
    if (M[p + y]) { sid(0x17, M[p + y]); sid(0x18, M[p + y + 1] & 0xF0 | r(N.volume_and_mode)); sid(0x16, M[p + y + 2]); sid(0x15, M[p + y + 3]); y += 3; }
    y++;
    M[N.sfx_two_voices] = M[p + y] ? 1 : 0;
    if (M[p + y]) { sid(12, M[p + y + 1]); sid(13, M[p + y + 2]); sid(10, M[p + y + 3]); sid(9, M[p + y + 4]); sid(11, 0); y += 4; }
    wave(p, y + 1);
  };
  P.step_sfx = () => {
    if (P.dec(N.sfx_timer)) return;
    M[N.sfx_timer] = M[N.sfx_pace];
    M[N.sfx_pointer] = M[N.sfx_address]; M[N.sfx_pointer_high] = M[N.sfx_address_high];
    const p = P.word(N.sfx_pointer), y = M[N.sfx_position];
    if (M[p + y] !== 0xFF) { wave(p, y); return; }
    M[N.voices_free] |= 3;
    sid(0x18, r(N.volume_and_mode)); sid(0x17, r(N.filter_routing)); sid(0x16, M[N.filter_cutoff_high]); sid(0x15, M[N.filter_cutoff_low]);
    w(N.sfx_request, 0); w(N.sfx_playing, 0);
  };

  // --- the tunes, started by the main program: the three voices' order lists and first patterns
  P.play_title_tune = () => P.start_tune([N.main_voice_1_order, N.main_voice_2_order, N.main_voice_3_order]);
  P.play_game_over_tune = () => P.start_tune([N.closing_voice_1_order, N.closing_voice_2_order, N.closing_voice_3_order]);
  P.play_stage_end_tune = () => P.start_tune([N.bonus_voice_1_order, N.bonus_voice_2_order, N.bonus_voice_3_order]);
  P.start_tune = lists => {
    P.sei();
    for (let v = 0; v < 3; v++) {
      M[N.order_low + v] = lists[v]; M[N.order_high + v] = lists[v] >> 8;
      P.setWord(PATTERN + 2 * v, P.word(lists[v]));
    }
    sid(0x18, r(N.volume_and_mode)); sid(0x17, r(N.filter_routing)); sid(0x16, M[N.filter_cutoff_high]); sid(0x15, M[N.filter_cutoff_low]);
    M[N.voices_free] = M[N.voices_playing] = 7;
    for (let v = 0; v < 3; v++) { M[N.note_ticks + v] = M[N.order_place + v] = 2; M[N.drum_on + v] = 0; }
    M[N.tempo] = M[N.tempo_timer] = 4;
    P.cli();
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
