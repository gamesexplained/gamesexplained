// The sound driver ($6809-$7458): tunes, effects, three voices and the filter. The game has the code
// of a voice three times over; here v (0 to 2) says which, and the addresses each copy has of its own
// are in the lists below.
(function (root) {
'use strict';
const N = root.LedStormNames;
root.LedStormGroups.sound = function (P) {
  const M = P.M, r = P.r, w = P.w, sid = (g, v) => P.io.sidWrite(g, v & 255);
  const three = (a, b, c) => [a, b, c];
  const VIBRATO_DIRECTION = three(N.vibrato_direction_1, N.vibrato_direction_2, N.vibrato_direction_3);
  const TRILL_STATE = three(N.trill_state_1, N.trill_state_2, N.trill_state_3);
  const PULSE_DIRECTION = three(N.pulse_direction_1, N.pulse_direction_2, N.pulse_direction_3);
  const PULSE_RESTART = three(N.pulse_restart_1, N.pulse_restart_2, N.pulse_restart_3);
  const FILTER_RESTART = three(N.filter_restart_1, N.filter_restart_2, N.filter_restart_3);
  const NO_TRANSPOSE = three(N.no_transpose_1, N.no_transpose_2, N.no_transpose_3);
  const FIXED_LENGTH = three(N.fixed_length_1, N.fixed_length_2, N.fixed_length_3);
  const ATTACK_PITCH = three(N.attack_pitch_1, N.attack_pitch_2, N.attack_pitch_3);
  const ATTACK_PITCH_HIGH = three(N.attack_pitch_high_1, N.attack_pitch_high_2, N.attack_pitch_high_3);
  const COMMAND_ADDRESS = three(N.command_address_1, N.command_address_2, N.command_address_3);
  const COMMAND_ADDRESS_HIGH = three(N.command_address_1_high, N.command_address_2_high, N.command_address_3_high);
  const COMMAND_LOW = three(N.command_table_base_low_1, N.command_table_base_low_2, N.command_table_base_low_3);
  const COMMAND_HIGH = three(N.command_table_base_high_1, N.command_table_base_high_2, N.command_table_base_high_3);
  const RETURN_LOW = three(N.phrase_return_stacks, N.phrase_return_low_2, N.phrase_return_low_3);
  const RETURN_HIGH = three(N.phrase_return_high_1, N.phrase_return_high_2, N.phrase_return_high_3);
  const data = (v, y) => M[P.word(N.voice_data_1 + 2 * v) + y & 0xFFFF];
  const frequency = (v, low, high) => { sid(7 * v, low); sid(7 * v + 1, high); };

  // --- starting and stopping
  P.start_tune = function* (x) {
    yield* P.wait_frame();
    w(N.voice_data_1, M[N.tune_low_1 + x]); w(N.voice_data_high_1, M[N.tune_high_1 + x]);
    w(N.voice_data_2, M[N.tune_low_2 + x]); w(N.voice_data_high_2, M[N.tune_high_2 + x]);
    w(N.voice_data_3, M[N.tune_low_3 + x]); w(N.voice_data_high_3, M[N.tune_high_3 + x]);
    for (let i = 0x26; i >= 0; i--) w(N.gate_left_1 + i, 0);
    for (let v = 0; v < 3; v++) { w(N.voice_ended_1 + v, 0xFF); w(N.early_release_1 + v, 0xFF); }
    w(N.filter_direction, 0);
    for (let v = 0; v < 3; v++) { w(FIXED_LENGTH[v], 0); w(NO_TRANSPOSE[v], 0); w(N.note_frames_1 + v, 1); }
    w(N.filter_low_high_byte, 0); w(N.filter_low_low_byte, 0x32);
    w(N.filter_high_high_byte, 4); w(N.filter_high_low_byte, 0xCD);
    for (let v = 0; v < 3; v++) w(N.pulse_width_high_1 + 2 * v, 3);
    P.clear_sound_chip();
  };
  P.clear_sound_chip = () => {
    for (let x = 0x1C; x >= 0; x--) { sid(x, 8); sid(x, 0); }
    w(N.effect_request, 0xFF);
  };
  P.stop_music = function* () { yield* P.wait_frame(); P.stop_music_store(); };
  P.stop_music_store = () => { for (let v = 0; v < 3; v++) w(N.voice_ended_1 + v, 0); P.clear_sound_chip(); };
  // the effect's list: a voice, doubled, and where its data is, up to a byte from $80 up
  P.start_effect = x => {
    M[N.effect_pointer] = M[N.effect_low + x]; M[N.effect_pointer_high] = M[N.effect_high + x];
    const list = P.word(N.effect_pointer);
    for (let y = 0; ; y += 3) {
      const a = M[list + y];
      if (a & 0x80) { M[N.effect_request] = a; return; }
      M[N.voice_data_1 + a] = M[list + y + 1]; M[N.voice_data_high_1 + a] = M[list + y + 2];
      M[N.voice_ended_1 + (a >> 1)] = 0xFF; M[N.note_frames_1 + (a >> 1)] = 1;
    }
  };

  // --- one frame: returns 0 when every voice is silent
  P.play_music = () => {
    const x = r(N.effect_request);
    if (x < 0x80) P.start_effect(x);
    for (let v = 0; v < 3; v++) P.run_voice(v);
    return P.run_filter();
  };
  P.run_voice = v => {
    const g = 7 * v;
    if (!(M[N.voice_ended_1 + v] & 0x80)) return;
    if (M[N.attack_left_1 + v] !== 0 && --M[N.attack_left_1 + v] === 0) {
      frequency(v, M[N.pitch_low_1 + v], M[N.pitch_high_1 + v]);
      if (M[N.notes_start_1 + v] !== 0) sid(g + 4, M[N.waveform_1 + v] | 1);
    }
    if (M[N.vibrato_delay_1 + v] !== 0 && (M[N.vibrato_wait_1 + v] === 0 || --M[N.vibrato_wait_1 + v] === 0)) P.step_vibrato(v);
    if (M[N.trill_left_1 + v] !== 0 && --M[N.trill_left_1 + v] === 0) P.step_trill(v);
    else P.step_slide(v);
    P.sweep_pulse(v);
    M[N.note_frames_1 + v]--;
    if (M[N.early_release_1 + v] === M[N.note_frames_1 + v] || M[N.gate_left_1 + v] === 0) { sid(g + 4, M[N.waveform_1 + v] & 0xFE); M[N.gate_left_1 + v]++; }
    M[N.gate_left_1 + v]--;
    if (M[N.note_frames_1 + v] === 0) P.read_voice(v);
  };
  P.step_vibrato = v => {
    const up = M[VIBRATO_DIRECTION[v]], at = M[N.pitch_low_1 + v] | M[N.pitch_high_1 + v] << 8;
    const to = at + (up !== 0 ? M[N.vibrato_depth_1 + v] : -M[N.vibrato_depth_1 + v]);
    frequency(v, to, to >> 8);
    M[N.pitch_low_1 + v] = to; M[N.pitch_high_1 + v] = to >> 8;
    if (--M[N.vibrato_left_1 + v] !== 0) return;
    const width = M[N.vibrato_width_1 + v];
    if (width === 0) return;
    M[N.vibrato_left_1 + v] = width << 1;
    M[VIBRATO_DIRECTION[v]] = up ^ 0xFF;
  };
  P.step_trill = v => {
    const state = M[TRILL_STATE[v]] ^= 0xFF, note = M[N.sounding_note_1 + v], by = M[N.trill_interval_1 + v];
    M[N.trill_left_1 + v] = M[(state !== 0 ? N.trill_up_frames_1 : N.trill_down_frames_1) + v];
    P.sound_note(v, state !== 0 ? note + by : note - by);
  };
  P.step_slide = v => {
    const by = M[N.slide_speed_1 + v], note = M[N.sounding_note_1 + v], target = M[N.target_note_1 + v];
    if (by === 0 || note === target) return;
    let to;
    if (note > target) { to = note - by & 255; if (to < target) to = target; } else { to = note + by & 255; if (to >= target) to = target; }
    P.sound_note(v, to);
  };
  P.sound_note = (v, note) => {
    note &= 255;
    M[N.sounding_note_1 + v] = note;
    M[N.pitch_low_1 + v] = M[N.note_pitch_low + note]; M[N.pitch_high_1 + v] = M[N.note_pitch_high + note];
    frequency(v, M[N.pitch_low_1 + v], M[N.pitch_high_1 + v]);
  };
  // the direction is 0 down, $FF up, and 1 for a sound without a pulse
  P.sweep_pulse = v => {
    const at = PULSE_DIRECTION[v], low = N.pulse_width_1 + 2 * v, high = low + 1, by = M[N.pulse_speed_1 + v];
    let way = M[at];
    for (;;) {
      if (way === 0) {
        const to = P.word(low) - by;
        P.setWord(low, to);
        if (!(M[high] & 0x80) && (M[high] !== 0 || M[low] >= 0x64)) break;
        way = M[at] = M[at] - 1;
        way &= 255;
      }
      if (!(way & 0x80)) return;
      P.setWord(low, P.word(low) + by);
      if (M[high] < 0x0F || (M[high] === 0x0F && M[low] < 0x9B)) break;
      M[at]++;
      way = 0;
    }
    sid(7 * v + 2, M[low]); sid(7 * v + 3, M[high]);
  };

  // --- the voice's data: commands, until a note or a rest
  P.read_voice = v => {
    let y;
    for (;;) {
      const a = data(v, 0);
      y = 1;
      if (!(a & 0x80)) { if (a === 0) M[N.gate_left_1 + v] = M[N.gate_time_1 + v]; else P.start_note(v, a); break; }
      M[COMMAND_ADDRESS[v]] = M[COMMAND_LOW[v] + a]; M[COMMAND_ADDRESS_HIGH[v]] = M[COMMAND_HIGH[v] + a];
      y = P.COMMANDS[a & 0x7F](v);
      if (y === END) return;
      if (y !== JUMPED) P.next_command(v, y);
    }
    let length = M[FIXED_LENGTH[v]];
    if (length === 0) length = data(v, y++);
    M[N.note_frames_1 + v] = length;
    P.next_command(v, y);
  };
  P.next_command = (v, y) => P.setWord(N.voice_data_1 + 2 * v, P.word(N.voice_data_1 + 2 * v) + y);
  P.start_note = (v, a) => {
    const g = 7 * v;
    if (M[NO_TRANSPOSE[v]] !== 0) {
      // the next note of this voice is transposed again
      if ((++M[NO_TRANSPOSE[v]] & 255) !== 0) a += M[N.transpose_1 + v];
    } else a += M[N.transpose_1 + v];
    let note = a & 255;
    if (M[N.slide_speed_1 + v] !== 0) { M[N.target_note_1 + v] = note; note = M[N.sounding_note_1 + v]; }
    P.sound_note(v, note);
    M[N.trill_left_1 + v] = M[N.trill_up_frames_1 + v];
    const delay = M[N.vibrato_delay_1 + v];
    if (delay !== 0) {
      M[N.vibrato_wait_1 + v] = delay;
      M[VIBRATO_DIRECTION[v]] = M[N.vibrato_start_1 + v];
      M[N.vibrato_left_1 + v] = M[N.vibrato_width_1 + v];
    }
    M[TRILL_STATE[v]] = 0;
    M[N.gate_left_1 + v] = M[N.gate_time_1 + v];
    const start = P.word(N.pulse_start_1 + 2 * v);
    if (start !== 0) { P.setWord(N.pulse_width_1 + 2 * v, start); M[PULSE_DIRECTION[v]] = M[PULSE_RESTART[v]]; }
    if (M[N.filter_voice] === v && P.word(N.filter_start) !== 0) {
      P.setWord(N.filter_value, P.word(N.filter_start));
      M[N.filter_direction] = M[FILTER_RESTART[v]];
    }
    if (M[N.notes_start_1 + v] === 0) return;
    let wave = M[N.waveform_1 + v];
    const attack = M[N.attack_frames_1 + v];
    if (attack !== 0) {
      M[N.attack_left_1 + v] = attack;
      frequency(v, M[ATTACK_PITCH[v]], M[ATTACK_PITCH_HIGH[v]]);
      wave = M[N.attack_waveform_1 + v];
    }
    sid(g + 4, wave | 1);
  };

  // --- the 20 commands, $80 to $93. Each returns how many bytes it used, or that it went elsewhere
  const END = -1, JUMPED = -2;
  P.set_pulse = v => {
    M[N.pulse_speed_1 + v] = data(v, 1);
    for (const at of [N.pulse_start_1 + 2 * v, N.pulse_width_1 + 2 * v]) { M[at] = data(v, 2); M[at + 1] = data(v, 3); }
    return 4;
  };
  P.end_loop = v => {
    if (--M[N.loop_count_1 + v] === 0) return 1;
    P.setWord(N.voice_data_1 + 2 * v, P.word(N.loop_start_1 + 2 * v));
    return JUMPED;
  };
  P.start_loop = v => {
    M[N.loop_count_1 + v] = data(v, 1);
    P.next_command(v, 2);
    P.setWord(N.loop_start_1 + 2 * v, P.word(N.voice_data_1 + 2 * v));
    return JUMPED;
  };
  P.set_gate_time = v => { M[N.notes_start_1 + v] = 1; M[N.gate_time_1 + v] = data(v, 1); return 2; };
  P.set_fixed_length = v => { M[FIXED_LENGTH[v]] = data(v, 1); return 2; };
  P.write_registers = v => {
    let y = 1;
    for (let x = data(v, y); ; x = data(v, y)) { sid(x, data(v, y + 1)); y += 2; if (data(v, y) & 0x80) return y + 1; }
  };
  P.end_voice = v => { M[N.voice_ended_1 + v]++; return END; };
  P.jump_to_phrase = v => { P.setWord(N.voice_data_1 + 2 * v, data(v, 1) | data(v, 2) << 8); return JUMPED; };
  P.set_filter = v => {
    M[N.filter_speed] = data(v, 1); M[FILTER_RESTART[v]] = data(v, 2);
    M[N.filter_value] = M[N.filter_start] = data(v, 3); M[N.filter_value_high] = M[N.filter_start_high] = data(v, 4);
    M[N.filter_low_low_byte] = data(v, 5); M[N.filter_low_high_byte] = data(v, 6);
    M[N.filter_high_low_byte] = data(v, 7); M[N.filter_high_high_byte] = data(v, 8);
    return 9;
  };
  P.filter_follows = v => { M[N.filter_voice] = v; return 1; };
  P.call_phrase = v => {
    const x = M[N.phrase_depth_1 + v], back = P.word(N.voice_data_1 + 2 * v) + 3;
    M[RETURN_LOW[v] + x] = back; M[RETURN_HIGH[v] + x] = back >> 8;
    M[N.phrase_depth_1 + v] = x + 1;
    return P.jump_to_phrase(v);
  };
  P.return_from_phrase = v => {
    const x = --M[N.phrase_depth_1 + v] & 255;
    M[N.voice_data_1 + 2 * v] = M[RETURN_LOW[v] + x]; M[N.voice_data_high_1 + 2 * v] = M[RETURN_HIGH[v] + x];
    return JUMPED;
  };
  P.set_transpose = v => { M[N.transpose_1 + v] = data(v, 1); return 2; };
  P.set_waveform = v => {
    const a = data(v, 1);
    sid(7 * v + 4, a);
    M[N.waveform_1 + v] = a;
    M[PULSE_RESTART[v]] = M[PULSE_DIRECTION[v]] = a & 0x40 ? 0xFF : 1;
    return 2;
  };
  P.set_vibrato = v => {
    M[N.vibrato_delay_1 + v] = data(v, 1); M[N.vibrato_depth_1 + v] = data(v, 2);
    M[N.vibrato_width_1 + v] = data(v, 3); M[N.vibrato_start_1 + v] = data(v, 4);
    return 5;
  };
  P.set_attack = v => {
    M[N.attack_frames_1 + v] = data(v, 1); M[N.attack_waveform_1 + v] = data(v, 2);
    M[ATTACK_PITCH[v]] = data(v, 3); M[ATTACK_PITCH_HIGH[v]] = data(v, 4);
    return 5;
  };
  P.set_early_release = v => { M[N.early_release_1 + v] = data(v, 1); return 2; };
  P.set_trill = v => { M[N.trill_interval_1 + v] = data(v, 1); M[N.trill_up_frames_1 + v] = data(v, 2); M[N.trill_down_frames_1 + v] = data(v, 3); return 4; };
  P.set_slide = v => { M[N.slide_speed_1 + v] = data(v, 1); return 2; };
  P.skip_transpose = v => { M[NO_TRANSPOSE[v]]--; return 1; };
  P.COMMANDS = ['set_pulse', 'end_loop', 'start_loop', 'set_gate_time', 'set_fixed_length', 'write_registers', 'end_voice', 'jump_to_phrase',
    'set_filter', 'filter_follows', 'call_phrase', 'return_from_phrase', 'set_transpose', 'set_waveform', 'set_vibrato', 'set_attack',
    'set_early_release', 'set_trill', 'set_slide', 'skip_transpose'].map(name => v => P[name](v));

  // --- the filter
  P.run_filter = () => {
    const by = M[N.filter_speed];
    let up = M[N.filter_direction] !== 0;
    for (;;) {
      if (!up) {
        const borrows = M[N.filter_value] < by;
        P.setWord(N.filter_value, P.word(N.filter_value) - by);
        const under = borrows && (M[N.filter_value_high] & 0x80) !== 0;
        if (!under && (M[N.filter_value_high] !== M[N.filter_low_high_byte] || M[N.filter_value] >= M[N.filter_low_low_byte])) break;
        M[N.filter_direction]--;
      }
      P.setWord(N.filter_value, P.word(N.filter_value) + by);
      if (M[N.filter_value_high] < M[N.filter_high_high_byte] || M[N.filter_value] < M[N.filter_high_low_byte]) break;
      M[N.filter_direction]++;
      up = false;
    }
    const sum = M[N.filter_value] + M[N.filter_base_low];
    sid(0x15, sum);
    M[N.effect_pointer] = (sum & 255) >> 3;
    const high = M[N.filter_value_high] + M[N.filter_base_high] + (sum >> 8);
    // the high byte's low three bits go to the top of the register
    sid(0x16, (high & 7) << 5 | (high & 255) >> 4 | M[N.effect_pointer]);
    return M[N.voice_ended_1] | M[N.voice_ended_2] | M[N.voice_ended_3];
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
