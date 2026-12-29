// Neil Brennan's music driver ($09A5-$0F4F), once a frame: three voices, each following a list of
// commands (stop, play a pattern, jump, repeat) and a pattern's notes. v is the voice, 0-2.
(function (root) {
'use strict';
const N = root.FistNames;
root.FistGroups.music = function (P) {
  const M = P.M, io = P.io, sid = (r, v) => io.sidWrite(r, v & 255);
  const FREQ = [N.music_freq_lo, N.music_freq_hi], TARGET = [N.music_target_freq_lo, N.music_target_freq_hi];
  // sixteen bits kept in two tables, a byte a voice in each
  const get = (t, v) => M[t[0] + v] | M[t[1] + v] << 8;
  const set = (t, v, n) => { M[t[0] + v] = n & 255; M[t[1] + v] = (n >> 8) & 255; };
  // lo shifted left n times into music_scratch_hi, which starts at hi
  const shifted = (lo, hi, n) => {
    const x = n > 15 ? 0 : ((lo | hi << 8) << n) & 0xFFFF;
    M[N.music_scratch_hi] = x >> 8;
    return x & 255;
  };
  P.music_play = () => {
    const song = M[N.song];
    if (!song) { sid(0x18, 0); return; }
    if (song !== M[N.music_current_song]) { P.music_start_song(song); return; }
    sid(0x18, M[N.music_volume_mode]); sid(0x17, M[N.music_filter_route]);
    sid(0x15, M[N.music_filter_cutoff_lo]); sid(0x16, M[N.music_filter_cutoff_hi]);
    P.music_play_frame();
  };
  P.music_start_song = song => {
    M[N.music_current_song] = song;
    P.music_sid_clear();
    P.music_reset_voices();
    for (let v = 0; v < 3; v++) M[N.music_voice_active + v] = 0x81;
    M[N.music_volume_mode] = M[N.song_volume_table + song];
    sid(0x18, M[N.music_volume_mode]);
    M.fill(M[N.song_tempo_table + song], N.music_tempo_counter, N.music_tempo_counter + 6);
    P.setWord(N.music_song_base, P.word(N.song_base_table + 2 * song));
    // the song's table of patterns, in the operands of the two loads that read it
    const table = P.word(N.song_offsets_table + 2 * song);
    P.setWord(0x0AD1, table); P.setWord(0x0ADD, table + 1);
    [N.song_orders_v1, N.song_orders_v2, N.song_orders_v3].forEach((t, v) =>
      set([N.music_order_ptr_lo, N.music_order_ptr_hi], v, P.word(t + 2 * song)));
  };
  P.music_play_frame = () => {
    for (let v = 2; v >= 0; v--) if (M[N.music_voice_active + v]) P.music_voice(v);
    P.music_lfo_update(); P.music_pwm_update(); P.music_filter_sweep();
    for (let v = 2; v >= 0; v--) if (M[N.music_voice_active + v] & 0x80) P.music_sid_write_voice(v);
  };
  // a voice's part of the frame ($0A53): its next note when its time has come, then its pitch
  P.music_voice = v => {
    if (--M[N.music_tempo_counter + v] === 0) {
      M[N.music_tempo_counter + v] = M[N.music_tempo_reload + v];
      M[N.music_order_ptr] = M[N.music_order_ptr_lo + v]; M[N.zp_music_order_hi] = M[N.music_order_ptr_hi + v];
      M[N.music_pattern_ptr] = M[N.music_pattern_ptr_lo + v]; M[N.zp_music_pattern_hi] = M[N.music_pattern_ptr_hi + v];
      if (P.music_order_dispatch(v)) return;
    }
    if (M[N.music_slide_enable + v]) P.music_pitch_slide(v);
    else set(FREQ, v, get(TARGET, v));
  };
  // The orders until one leaves the voice playing: true if it stopped
  P.music_order_dispatch = v => {
    const list = P.word(N.music_order_ptr), at = N.music_order_index + v;
    for (;;) {
      const y = M[at], cmd = M[list + y];
      P.setWord(N.music_vector, P.word(N.music_order_commands + 2 * cmd));
      P.count('order');
      if (cmd === 0) { P.music_voice_reset(v); return true; }
      else if (cmd === 1) { if (P.music_cmd_play_pattern(v, list, y)) return false; }
      else if (cmd === 2) M[at] = M[list + y + 1];
      else if (cmd === 3) {                        // back to an order, so many times
        const left = N.music_repeat_counter + v;
        if (!M[left]) { M[at] = M[list + y + 1]; M[left] = M[list + y + 2]; }
        else if (--M[left]) M[at] = M[list + y + 1];
        else M[at] += 3;
      } else throw new Error('music order ' + cmd);
    }
  };
  // true when the frame's done with the pattern, false at its end
  P.music_cmd_play_pattern = (v, list, y) => {
    const timer = N.music_note_timer + v, index = N.music_pattern_index + v, rest = N.music_release_flag + v;
    if (M[N.music_pattern_start_flag + v]) {
      const t = (M[list + y + 1] * 2) & 255;
      const p = (M[P.word(0x0AD1) + t] | M[P.word(0x0ADD) + t] << 8) + P.word(N.music_song_base);
      set([N.music_pattern_ptr_lo, N.music_pattern_ptr_hi], v, p);
      P.setWord(N.music_pattern_ptr, p);
      M[index] = 0; M[N.music_pattern_start_flag + v] = 0;
    } else {
      if (--M[timer]) return true;
      if (!M[rest]) {                              // a frame of release before the next note
        M[rest] = 1; M[timer] = 1;
        if (!(M[N.music_note_flags + v] & 0x40)) M[N.music_voice_control + v] &= 0xFE;
        return true;
      }
      M[index]++;
    }
    const pattern = P.word(N.music_pattern_ptr);
    for (;;) {
      const a = M[pattern + M[index]];
      if (a === 0xFF) { M[N.music_pattern_start_flag + v] = 1; M[N.music_order_index + v] += 2; return false; }
      if (a & 0x80) { P.music_select_instrument(v, a & 0x7F); M[index]++; continue; }
      // a note: the semitone (0 a rest) and the octave, then the length and how it joins the next
      const semitone = M[N.music_note_semitone + v] = a & 0x0F;
      if (semitone) {
        const octave = M[N.music_note_octave + v] = (a >> 4) + M[N.music_transpose + v];
        const o = octave & 255;
        set(TARGET, v, o > 15 ? 0 : (M[N.music_note_freq_table + semitone] | 0x100) << o);
      }
      M[rest] = 0;
      const b = M[pattern + ++M[index]], len = b & 0x0F;
      M[timer] = M[N.music_duration_table + len];
      if (len === 0x0E) M[rest] = len;
      if (!M[N.music_note_flags + v]) set(FREQ, v, get(TARGET, v));
      M[N.music_note_flags + v] = b & 0xC0;
      if (semitone) M[N.music_voice_control + v] |= 1;
      return true;
    }
  };
  P.music_sid_write_voice = v => {
    const y = 7 * v;
    sid(y, M[N.music_freq_lo + v]); sid(y + 1, M[N.music_freq_hi + v]);
    sid(y + 2, M[N.music_pulse_lo + v]); sid(y + 3, M[N.music_pulse_hi + v]);
    sid(y + 5, M[N.music_voice_ad + v]); sid(y + 6, M[N.music_voice_sr + v]);
    sid(y + 4, M[N.music_voice_control + v]);
  };
  P.music_sid_clear = () => {
    for (let r = 0x18; r >= 0; r--) sid(r, 0);
    for (const a of [N.music_filter_route, N.music_volume_mode, N.music_filter_mod_shift, N.music_filter_mod_direction, N.music_filter_cutoff_lo]) M[a] = 0;
    M[N.music_filter_cutoff_hi] = 0x64;
  };
  P.music_voice_reset = v => {
    for (const t of [N.music_voice_active, N.music_repeat_counter, N.music_order_index, N.music_transpose, N.music_note_flags,
      N.music_voice_control, N.music_lfo_value, N.music_lfo_rate, N.music_lfo_direction, N.music_pwm_shift, N.music_pulse_base_lo,
      N.music_pulse_base_hi, N.music_pulse_lo, N.music_pulse_hi, N.music_slide_enable, N.music_slide_rate_lo, N.music_slide_rate_hi]) M[t + v] = 0;
    for (const t of [N.music_pattern_start_flag, N.music_tempo_reload, N.music_tempo_counter]) M[t + v] = 1;
    M[N.music_pwm_source + v] = 0x80; M[N.music_filter_mod_source] = 0x80;
  };
  P.music_reset_voices = () => { for (let v = 2; v >= 0; v--) P.music_voice_reset(v); };
  // An instrument's bytes: the control register; for a pulse its width and what moves it; the
  // envelope, the slide, the transposition; and the filter's, for one that uses it
  P.music_select_instrument = (v, n) => {
    let p = P.word(N.music_instrument_table + ((2 * n) & 255));
    P.setWord(N.music_vector, p);
    const take = () => M[p++];
    const control = M[N.music_voice_control + v] = (M[N.music_voice_control + v] & 1) | take();
    if (control === 0x40) {
      M[N.music_pulse_base_lo + v] = M[N.music_pulse_lo + v] = take();
      M[N.music_pulse_base_hi + v] = M[N.music_pulse_hi + v] = take();
      const source = take();
      M[N.music_pwm_source + v] = source & 0x80 ? source : v;
      M[N.music_pwm_shift + v] = take();
      M[N.music_lfo_rate + v] = take();
    }
    M[N.music_voice_ad + v] = take(); M[N.music_voice_sr + v] = take();
    M[N.music_slide_rate_lo + v] = M[N.music_slide_enable + v] = take();
    M[N.music_transpose + v] = take();
    if (!take()) {
      M[N.music_filter_route] &= M[N.music_bit_clear_masks + v];
      sid(0x17, M[N.music_filter_route]);
      return;
    }
    M[N.music_filter_route] |= M[N.music_bit_set_masks + v];
    M[N.music_volume_mode] = (M[N.music_volume_mode] & 0x0F) | take();
    M[N.music_filter_route] = (M[N.music_filter_route] & 0x0F) | take();
    M[N.music_filter_cutoff_lo] = take(); sid(0x15, M[N.music_filter_cutoff_lo]);
    M[N.music_filter_cutoff_hi] = take(); sid(0x16, M[N.music_filter_cutoff_hi]);
    M[N.music_filter_mod_source] = take(); M[N.music_filter_mod_shift] = take(); M[N.music_filter_mod_direction] = take();
    sid(0x17, M[N.music_filter_route]); sid(0x18, M[N.music_volume_mode]);
  };
  // three triangle waves, and voice 3's own envelope and oscillator after them as two more sources
  P.music_lfo_update = () => {
    M[N.music_voice3_env_sample] = io.sidRead(0x1C); M[N.music_voice3_osc_sample] = io.sidRead(0x1B);
    for (let i = 2; i >= 0; i--) {
      const at = N.music_lfo_value + i, down = N.music_lfo_direction + i, rate = M[N.music_lfo_rate + i];
      const n = M[at] + (M[down] ? -rate : rate);
      if (n > 255) { M[at] = 255; M[down] = 255; }
      else if (n < 0) { M[at] = 0; M[down] = 0; }
      else M[at] = n;
    }
  };
  P.music_pwm_update = () => {
    for (let v = 2; v >= 0; v--) {
      const source = M[N.music_pwm_source + v];
      if (source & 0x80) continue;
      const lo = shifted(M[N.music_lfo_value + source], 0, M[N.music_pwm_shift + v]);
      set([N.music_pulse_lo, N.music_pulse_hi], v, (M[N.music_scratch_hi] << 8 | lo) + get([N.music_pulse_base_lo, N.music_pulse_base_hi], v));
    }
  };
  P.music_filter_sweep = () => {
    const source = M[N.music_filter_mod_source];
    if (source & 0x80) return;
    const lo = shifted(M[N.music_lfo_value + source], 0, M[N.music_filter_mod_shift]);
    M[N.music_vector] = lo;
    const by = M[N.music_scratch_hi] << 8 | lo, base = P.word(N.music_filter_cutoff_lo);
    const to = M[N.music_filter_mod_direction] ? base - by : base + by;
    sid(0x15, to); sid(0x16, to >> 8);
  };
  // the pitch towards the note's, by the instrument's rate an octave up for each octave of the note
  P.music_pitch_slide = v => {
    const target = get(TARGET, v), from = get(FREQ, v);
    if (from === target) return;
    const lo = shifted(M[N.music_slide_rate_lo + v], M[N.music_slide_rate_hi + v], M[N.music_note_octave + v]);
    const by = M[N.music_scratch_hi] << 8 | lo;
    if (from > target) M[N.music_scratch_lo] = lo;
    const n = (from < target ? from + by : from - by) & 0xFFFF;
    set(FREQ, v, (from < target ? n >= target : n < target) ? target : n);
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
