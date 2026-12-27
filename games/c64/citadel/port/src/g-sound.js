// Sound: the effects' driver ($0642-$08C7), a voice at a time, and the music's ($C000-$C4B1).
(function (root) {
'use strict';
const N = root.CitadelNames;
root.CitadelGroups.sound = function (P) {
  const M = P.M, io = P.io, st = P.store;
  const sid = (r, v) => io.sidWrite(r, v & 255);

  P.silence_sound = () => {
    for (const a of [N.effect_request_1, N.effect_request_2, N.effect_request_3, N.effect_playing, N.effect_playing_2, N.effect_playing_3]) st(a, 0xFF);
    for (const a of [N.effect_tail_frames, N.effect_tail_frames_2, N.effect_tail_frames_3, N.effect_hold, N.effect_hold_2, N.effect_hold_3]) st(a, 0);
    for (let r = 0x17; r >= 0; r--) sid(r, 0);
    sid(0x18, 0x0F);
  };
  P.play_sound = () => { P.play_voice(0); P.play_voice(7); P.play_voice(14); };

  // a voice's effect. Its bytes are seven apart, as the chip's are: x is the voice's first
  P.play_voice = x => {
    const r = M[N.effect_request_1 + x], on = M[N.effect_playing + x];
    if (r & 0x80) {
      if (!M[N.effect_tail_frames + x]) { sid(4 + x, 0); return; }
    } else if (r < 3) return P.start_effect(x);
    else if (on >= 3 && (r < 0x1B || on >= 0x1B || !M[N.effect_hold + x])) return P.start_effect(x);
    // one that is playing: the counts
    if (M[N.effect_hold + x]) M[N.effect_hold + x]--;
    if (--M[N.twist_countdown + x] & 0x80) { M[N.twist_countdown + x] = M[N.twist_period + x]; M[N.slide_turned + x] ^= 0xFF; }
    if (M[N.effect_gate_frames + x]) M[N.effect_gate_frames + x]--;
    else {
      const w = M[N.effect_release_waveform + x];
      if (w !== M[N.effect_waveform + x]) { sid(4 + x, w); M[N.effect_waveform + x] = w; }
      else if (M[N.effect_tail_frames + x] !== 0xFF) M[N.effect_tail_frames + x]--;
    }
    P.sweep_pulse(x);
    P.slide_pitch(x);
    P.twist_pitch(x);
  };
  P.start_effect = x => {
    sid(4 + x, 0);
    const n = M[N.effect_request_1 + x], y = n << 3 & 255;
    M[N.effect_playing + x] = n;
    sid(5 + x, M[N.effect_shapes + y]); sid(6 + x, M[N.effect_shape_release + y]);
    M[N.effect_gate_frames + x] = M[N.effect_shape_gate + y]; M[N.effect_tail_frames + x] = M[N.effect_shape_tail + y];
    sid(x, M[N.effect_pitch_low + x] = M[N.effect_shape_pitch_low + y]);
    sid(1 + x, M[N.effect_pitch_high + x] = M[N.effect_shape_pitch_high + y]);
    M[N.slide_mode + x] = M[N.effect_motion + y]; M[N.slide_high + x] = M[N.effect_motion_high + y]; M[N.slide_low + x] = M[N.effect_motion_low + y];
    const p = M[N.effect_motion_pulse + y];
    sid(2 + x, M[N.effect_pulse_low + x] = p & 0xF0); sid(3 + x, M[N.effect_pulse_high + x] = p & 0x0F);
    M[N.pulse_sweep + x] = M[N.effect_motion_sweep + y]; M[N.twist_flags + x] = M[N.effect_motion_twist + y];
    M[N.twist_countdown + x] = M[N.twist_period + x] = M[N.effect_motion_period + y]; M[N.twist_value + x] = M[N.effect_motion_value + y];
    M[N.effect_release_waveform + x] = M[N.effect_shape_wave_2 + y];
    sid(4 + x, M[N.effect_waveform + x] = M[N.effect_shape_wave + y]);
    M[N.effect_hold + x] = 0x18;
    st(N.effect_request_1 + x, 0xFF); M[N.slide_turned + x] = 0xFF;
  };
  // the pulse width up to $E00 and down to $800, by turns
  P.sweep_pulse = x => {
    const s = M[N.pulse_sweep + x], w = () => M[N.effect_pulse_low + x] | M[N.effect_pulse_high + x] << 8;
    if (!s) return;
    const set = v => { sid(2 + x, M[N.effect_pulse_low + x] = v & 255); sid(3 + x, M[N.effect_pulse_high + x] = v >> 8 & 255); return v >> 8 & 255; };
    if (!M[N.pulse_sweeping_down + x]) { if (set(w() + s) < 0x0E) return; M[N.pulse_sweeping_down + x] = 1; }
    if (set(w() - s) < 8) M[N.pulse_sweeping_down + x] = 0;
  };
  // up, down, or one while the note is held and the other or nothing after
  P.slide_pitch = x => {
    const held = M[N.effect_gate_frames + x] !== 0, UP = 1, DOWN = -1;
    const way = { 1: UP, 2: DOWN, 3: held ? UP : 0, 4: held ? DOWN : 0, 5: held ? UP : DOWN, 6: held ? DOWN : UP, 7: held ? 0 : UP, 8: held ? 0 : DOWN,
      9: M[N.slide_turned + x] & 0x80 ? UP : DOWN }[M[N.slide_mode + x]];
    if (!way) return;
    const v = (M[N.effect_pitch_low + x] | M[N.effect_pitch_high + x] << 8) + way * (M[N.slide_low + x] | M[N.slide_high + x] << 8);
    sid(x, M[N.effect_pitch_low + x] = v & 255); sid(1 + x, M[N.effect_pitch_high + x] = v >> 8 & 255);
  };
  P.twist_pitch = x => {
    const f = M[N.twist_flags + x];
    if (f & 1) {
      const lo = M[N.effect_pitch_low + x], hi = M[N.effect_pitch_high + x];
      sid(x, M[N.effect_pitch_high + x] = lo); sid(1 + x, M[N.effect_pitch_low + x] = hi);
    }
    if (f & 2) sid(1 + x, M[N.effect_pitch_high + x] = (M[N.effect_pitch_high + x] - M[N.slide_high + x] & 255) ^ M[N.twist_value + x]);
    if (f & 4) sid(1 + x, (io.sidRead(0x1B) & 0x0F) + M[N.effect_pitch_high + x]);
    if (f & 8 && !M[N.twist_countdown + x]) M[N.effect_pitch_high + x] = M[N.twist_value + x];
  };

  // --- the music
  P.start_music = n => {
    for (let i = 0; i < 8; i++) M[N.voice_track_low + i] = M[N.tunes + (n << 3) + i];
    for (let x = 2; x >= 0; x--) {
      M[N.section_repeating + x] = M[N.pattern_position + x] = M[N.note_steps_left + x] = 0;
      const y = M[N.voice_offsets + x];
      sid(4 + y, 0); sid(6 + y, 0);
      M[N.last_instrument + x] = M[N.track_position + x] = 0xFF;
      P.next_pattern(x);
    }
    M[N.tempo_count] = M[N.tempo_beat] = 0; st(N.fade_delay, 0);
    sid(0x17, 0); sid(0x18, 0x0F);
    st(N.fade_volume, 0x10); st(N.fade_speed, 0xFF); st(N.music_playing, 0xFF);
  };
  P.play_music = () => {
    if (!(M[N.music_playing] & 0x80)) return;
    if (!(M[N.fade_speed] & 0x80) && --M[N.fade_delay] & 0x80) {
      M[N.fade_delay] = M[N.fade_speed];
      if (!--M[N.fade_volume]) { M[N.music_playing] = 0; sid(0x18, 0); return; }
      sid(0x18, M[N.fade_volume]);
    }
    for (let x = 2; x >= 0; x--) {
      M[N.voice_offset] = M[N.voice_offsets + x];
      if (M[N.tempo_count] || !(--M[N.note_steps_left + x] & 0x80)) P.shape_note(x);
      else if (!P.new_note(x)) return;
      P.write_voice(x);
    }
    if (--M[N.tempo_beat] & 0x80) M[N.tempo_beat] = M[N.tempo_extra];
    else if (!(--M[N.tempo_count] & 0x80)) return;
    M[N.tempo_count] = M[N.tempo_frames];
  };
  const pitch = (x, n) => { M[N.voice_pitch_low + x] = M[N.note_pitches_low + n]; M[N.voice_pitch_high + x] = M[N.note_pitches_high + n]; };
  // the next note of a voice's pattern: false when the tune has ended
  P.new_note = x => {
    if (M[N.pattern_number + x] & 0x80) {
      if (M[N.pattern_number + x] !== 0xFF) { sid(4, 0); sid(11, 0); sid(18, 0); M[N.music_playing] = 0; return false; }
      M[N.pattern_position + x] = 0; M[N.track_position + x] = 0xFF; P.next_pattern(x);
    }
    const n = M[N.pattern_number + x];
    M[N.track_pointer] = M[N.pattern_addresses_low + n]; M[N.track_pointer_high] = M[N.pattern_addresses_high + n];
    const at = P.word(N.track_pointer), read = () => M[at + M[N.pattern_position + x]], step = () => { M[N.pattern_position + x]++; };
    M[N.new_instrument] = 0xFF;
    const h = M[N.note_header + x] = read();
    M[N.gate_mask + x] = h & 0x40 ? 0xFE : 0xFF;
    M[N.note_steps_left + x] = h & 0x3F; M[N.voice_glide + x] = 0; M[N.attack_done + x] = 0;
    if (h & 0x80) { step(); const b = read(); if (b & 0x80) M[N.voice_glide + x] = b; else M[N.new_instrument] = b; }
    step();
    const b = M[N.note_tied + x] = read();
    M[N.voice_note + x] = b & 0x7F; pitch(x, b & 0x7F);
    const i = M[N.new_instrument];
    if (!(i & 0x80)) { if (i !== M[N.last_instrument + x]) M[N.note_tied + x] = i; M[N.last_instrument + x] = i; }
    if (!(M[N.note_tied + x] & 0x80)) P.use_instrument(x);
    step();
    if (read() === 0xFF) { M[N.pattern_position + x] = 0; if (!--M[N.pattern_repeats + x]) P.next_pattern(x); }
    M[N.note_age + x] = 0; M[N.vibrato_ready + x] = 0; sid(0x17, 0);
    return true;
  };
  P.use_instrument = x => {
    const y = M[N.voice_instrument + x] = M[N.last_instrument + x] << 3 & 255, v = M[N.voice_offset];
    M[N.voice_waveform + x] = M[N.instrument_waveform + y]; M[N.instrument_flags + x] = M[N.instrument_extras + y];
    M[N.voice_pulse_high + x] = M[N.instrument_pulse + y]; M[N.attack_frames + x] = M[N.instrument_attack_frames + y];
    M[N.note_attack_decay] = M[N.instruments + y]; M[N.note_sustain_release] = M[N.instrument_sustain + y];
    M[N.vibrato_wait + x] = M[N.vibrato_delays + (M[N.instrument_vibrato + y] >> 4)];
    M[N.sweep_direction + x] = 0; M[N.voice_pulse_low + x] = 0;
    sid(2 + v, 0); sid(3 + v, M[N.voice_pulse_high + x]); sid(5 + v, M[N.note_attack_decay]); sid(6 + v, M[N.note_sustain_release]);
  };
  // a note that is sounding: the pulse width, the vibrato, the slide, and the instrument's extras
  P.shape_note = x => {
    const y = M[N.voice_instrument + x], s = M[N.instrument_sweep + y], v = M[N.voice_offset];
    if (s) {
      const lim = M[N.instrument_sweep_limits + y];
      M[N.sweep_step] = s; M[N.sweep_bottom] = lim & 15; M[N.sweep_top] = lim >> 4;
      const down = M[N.sweep_direction + x] !== 0;
      const w = (M[N.voice_pulse_low + x] | M[N.voice_pulse_high + x] << 8) + (down ? -s : s), hi = w >> 8 & 15;
      if (!down && hi === lim >> 4) M[N.sweep_direction + x]++;
      if (down && hi === (lim & 15)) M[N.sweep_direction + x]--;
      sid(3 + v, M[N.voice_pulse_high + x] = hi); sid(2 + v, M[N.voice_pulse_low + x] = w & 255);
    }
    if (M[N.vibrato_wait + x]) M[N.vibrato_wait + x]--;
    else if (!M[N.attack_frames + x] && M[N.instrument_vibrato + y]) P.vibrate(x, M[N.instrument_vibrato + y] & 15);
    const g = M[N.voice_glide + x];
    if (g) {
      if (g < 0xC0) M[N.glide_step] = g & 0x3F;
      const p = (M[N.voice_pitch_low + x] | M[N.voice_pitch_high + x] << 8) + (g >= 0xC0 ? g & 0x3F : -(g & 0x3F));
      M[N.voice_pitch_low + x] = p; M[N.voice_pitch_high + x] = p >> 8;
    }
    const f = M[N.instrument_flags + x], odd = M[N.note_age + x] & 1;
    if (f & 1) M[N.voice_waveform + x] = M[(odd ? N.instrument_second_waveform : N.instrument_waveform) + y];
    if (f & 2) {
      const b = M[N.instrument_second_pitch + y];
      pitch(x, !odd ? M[N.voice_note + x] : b & 0x80 ? (b & 0x7F) + M[N.voice_note + x] & 255 : b);
    }
    if (f & 4) {
      if (((M[N.note_header + x] & 0x3F) - 1 & 255) >= M[N.note_steps_left + x]) M[N.gate_mask + x] = 0xFE;
      if (--M[N.voice_pitch_high + x] & 0x80) M[N.voice_pitch_high + x]++;
    }
  };
  P.vibrate = (x, k) => {
    if (!(M[N.vibrato_ready + x] & 0x80)) {        // its step: the interval to the next note, halved
      M[N.vibrato_limit + x] = M[N.vibrato_depths + k]; M[N.vibrato_ready + x] = M[N.vibrato_divisors + k];
      M[N.vibrato_returning + x] = M[N.vibrato_position + x] = 0;
      const n = M[N.voice_note + x];
      pitch(x, n);
      const d = (M[N.note_pitches_low_next + n] | M[N.note_pitches_high_next + n] << 8) - (M[N.note_pitches_low + n] | M[N.note_pitches_high + n] << 8) & 0xFFFF;
      let w = d;
      while (!(--M[N.vibrato_ready + x] & 0x80)) w >>= 1;
      M[N.vibrato_step_low + x] = w; M[N.vibrato_step_high + x] = w >> 8;
      return;
    }
    const w = M[N.vibrato_step_low + x] | M[N.vibrato_step_high + x] << 8;
    const p = (M[N.voice_pitch_low + x] | M[N.voice_pitch_high + x] << 8) + (M[N.vibrato_sign + x] & 0x80 ? -w : w);
    M[N.voice_pitch_low + x] = p; M[N.voice_pitch_high + x] = p >> 8;
    if (M[N.vibrato_returning + x] & 0x80) { if (!--M[N.vibrato_position + x]) M[N.vibrato_returning + x] = 0; return; }
    if (++M[N.vibrato_position + x] < M[N.vibrato_limit + x]) return;
    M[N.vibrato_returning + x] = 0xFF; M[N.vibrato_sign + x] ^= 0xFF;
  };
  P.write_voice = x => {
    const y = M[N.voice_instrument + x], f = M[N.instrument_flags + x], early = M[N.attack_frames + x] !== 0, done = M[N.attack_done + x] & 0x80;
    if (f & 0x10 && (early || !done)) M[N.voice_waveform + x] = M[(early ? N.instrument_attack_waveform : N.instrument_waveform) + y];
    if (f & 0x20 && (early || !done)) {
      const b = M[N.instrument_attack_pitch + y];
      pitch(x, !early ? M[N.voice_note + x] : b & 0x80 ? (b & 0x7F) + M[N.voice_note + x] & 255 : b);
    }
    const v = M[N.voice_offset], w = M[N.voice_waveform + x];
    if (!(M[N.note_tied + x] & 0x80) && !M[N.note_age + x]) sid(4 + v, w & 0xFE);
    sid(4 + v, w & M[N.gate_mask + x]); sid(1 + v, M[N.voice_pitch_high + x]); sid(v, M[N.voice_pitch_low + x]);
    if (early) M[N.attack_frames + x]--; else M[N.attack_done + x] = 0xFF;
    M[N.note_age + x]++;
  };
  // the next entry of a voice's track: a pattern and how often, a section to repeat, a fade, the end
  P.next_pattern = x => {
    M[N.track_pointer] = M[N.voice_track_low + x]; M[N.track_pointer_high] = M[N.voice_track_high + x];
    const at = P.word(N.track_pointer), pos = N.track_position + x, step = () => { M[pos]++; return M[at + M[pos]]; };
    for (;;) {
      let b = step();
      if (b & 0x80) {
        if (b !== 0xFD) { M[N.pattern_number + x] = b; return; }
        M[N.fade_speed] = step();
        continue;
      }
      M[N.track_byte] = b;
      if (b & 0x40) {
        if (!(M[N.section_repeating + x] & 0x80)) {
          M[N.section_repeating + x] = 0xFF; M[N.section_count + x] = b & 0x3F;
          b = step(); M[N.section_start + x] = M[pos];
        } else if (!--M[N.section_count + x]) { M[N.section_repeating + x] = 0; continue; }
        else { M[pos] = M[N.section_start + x]; b = M[at + M[pos]]; }
      }
      M[N.pattern_repeats + x] = b; M[N.pattern_number + x] = step();
      return;
    }
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
