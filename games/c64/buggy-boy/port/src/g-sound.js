// The sound driver ($C800-$CD24): tunes of up to three voices, five effects on voice 1, and the
// engine, a sawtooth on voices 2 and 3 whose pitch is the speed.
(function (root) {
'use strict';
const N = root.BuggyNames;
root.BuggyGroups.sound = function (P) {
  const M = P.M;
  const sid = (r, v) => P.io.sidWrite(r, v & 255);
  const OFFSET = [0, 7, 14];

  P.silence_all = () => {
    M[N.current_tune] = M[N.current_effect] = 0;
    for (let r = 0; r < 0x1D; r++) sid(r, 0);
    sid(0x18, 0x0F);
  };
  P.sound_reset = () => P.silence_all();

  // --- tunes
  P.play_tune = a => P.start_tune(a);
  P.start_tune = a => {
    if (M[N.current_tune] === 1) return;           // the checkpoint's tune is never cut short
    M[N.current_tune] = a;
    const one = a === 3 || a === 6 || a === 7 || a === 8;
    M[N.tune_leaves_engine] = one ? 1 : 0;
    const x = M[N.tune_instrument_sets + a];
    sid(0, 0); sid(1, 0);
    if (!one) { sid(7, 0); sid(14, 0); sid(8, 0); sid(15, 0); }
    for (let v = 0; v < 3; v++) M[N.voice_note_index + v] = M[N.voice_note_frames + v] = M[N.voice_note_length + v] = M[N.voice_repeat_count + v] = 0;
    const set = N.tune_voice_settings + x;
    M[N.voice_waveforms] = M[set + 2];
    if (!one) { M[N.voice_waveforms + 1] = M[set + 7]; M[N.voice_waveforms + 2] = M[set + 12]; }
    for (let i = 0; i < 5; i++) {
      sid(2 + i, M[set + i]);
      if (!one) { sid(9 + i, M[set + 5 + i]); sid(16 + i, M[set + 10 + i]); }
    }
  };
  P.update_tune = () => {
    const tune = M[N.current_tune];
    if (!tune) return;
    for (let x = 0; x < 3; x++) {
      const y = 8 * tune + 2 * x & 255;
      P.setWord(N.call_ptr_lo, P.word(N.tune_voice_pointers + y));
      if (!P.tune_voice_step(x) || M[N.tune_leaves_engine]) return;
    }
  };
  // one voice, one frame; false when the tune has ended
  P.tune_voice_step = x => {
    const notes = P.word(N.call_ptr_lo), at = y => M[notes + (y & 255) & 0xFFFF], tune = M[N.current_tune];
    const end = () => { M[N.current_tune] = 0; return false; };
    if ((tune === 6 || tune === 7) && M[N.current_effect] === 5) return end();
    let y = M[N.voice_note_index + x];
    if (M[N.voice_note_frames + x] !== M[N.voice_note_length + x]) {
      if (M[N.voice_note_frames + x] === 2) sid(OFFSET[x] + 4, M[N.voice_waveforms + x]);
      M[N.voice_note_frames + x]++;
      return true;
    }
    if (at(y) === 0xFE) return end();
    if (at(y) === 0xFF) {                          // go back to a note, a number of times
      if (M[N.voice_repeat_count + x]) {
        if (tune === 2 && !M[N.flag_order_off]) M[N.voice_repeat_count] = 1;
        y = M[N.voice_note_index + x] = P.dec(N.voice_repeat_count + x) ? at(y + 1) : y + 3;
      } else {
        M[N.voice_repeat_count + x] = at(y + 2);
        y = M[N.voice_note_index + x] = at(y + 1);
      }
      y &= 255;
    }
    M[N.voice_note_length + x] = at(y + 1);
    M[N.voice_note_frames + x] = 1;
    const f = 2 * at(y) & 255;
    M[N.note_freq_lo] = M[N.note_frequencies + f] + (tune === 4 && x === 2 ? 0x10 : 0);   // one voice a little sharp
    M[N.note_freq_hi] = M[N.note_frequencies + 1 + f];
    sid(OFFSET[x], M[N.note_freq_lo]); sid(OFFSET[x] + 1, M[N.note_freq_hi]);
    sid(OFFSET[x] + 4, M[N.voice_waveforms + x] + 1);
    M[N.voice_note_index + x] += 2;
    return true;
  };

  // --- effects
  P.set_instrument = (a, y) => { for (let i = 0; i < 7; i++) sid(y + i, M[N.instruments + 8 * a + i]); };
  P.start_engine_voices = () => { P.set_instrument(0, 7); P.set_instrument(1, 14); };
  P.engine_start_sound = () => P.start_engine_voices();
  P.effect_rise_start = () => { M[N.effect_pitch_hi] = 0x0A; P.set_instrument(2, 0); };
  P.effect_fall_start = () => { M[N.effect_pitch_hi] = 0x40; P.set_instrument(3, 0); };
  P.effect_thud_start = () => { M[N.effect_pitch_hi] = 0x40; M[N.effect_pitch_lo] = 0; P.set_instrument(4, 0); };
  P.effect_splash_start = () => { M[N.effect_pitch_hi] = 0x80; M[N.effect_pitch_lo] = 0; for (const y of OFFSET) P.set_instrument(5, y); };
  P.effect_kick_start = () => { M[N.effect_pitch_lo] = 0x28; M[0xCB66] = M[0xCB65] = M[N.effect_pitch_hi] = 0; P.set_instrument(6, 0); };
  const START = ['start_engine_voices', 'effect_rise_start', 'effect_fall_start', 'effect_thud_start', 'effect_splash_start', 'effect_kick_start'];
  const FRAME = ['update_engine_sound', 'effect_rise_frame', 'effect_fall_frame', 'effect_thud_frame', 'effect_splash_frame', 'effect_kick_frame'];
  P.play_effect = a => P.start_effect(a);
  P.start_effect = a => {
    M[N.current_effect] = a;
    P.setWord(N.effect_routine, P.word(N.effect_start_routines + 2 * a));
    P[START[a]]();
  };
  P.update_effect = () => P.run_effect_frame();
  P.run_effect_frame = () => {
    const a = M[N.current_effect];
    if (!a) return;
    P.setWord(N.effect_routine, P.word(N.effect_update_routines + 2 * a));
    P[FRAME[a]]();
  };
  const sweep = by => {
    const v = P.word(N.effect_pitch_hi) >> 8 | M[N.effect_pitch_hi] << 8, to = v + by & 0xFFFF;
    M[N.effect_pitch_lo] = to; M[N.effect_pitch_hi] = to >> 8;
    sid(0, to); sid(1, to >> 8); sid(4, 0x41);
  };
  P.effect_rise_frame = () => sweep(0x10);
  P.effect_fall_frame = () => sweep(-0xC0);
  P.effect_thud_frame = () => {
    if (M[N.effect_pitch_lo] === 6) return;
    const n = P.inc(N.effect_pitch_lo);
    if (n === 2) sid(4, 0x41); else if (n === 4) sid(4, 0x40);
  };
  P.effect_splash_frame = () => {
    if (M[N.effect_pitch_lo] === 0x80) { M[N.current_effect] = 0; return; }
    const n = P.inc(N.effect_pitch_lo);
    if (n === 2 || n === 4) for (const y of OFFSET) sid(y + 4, n === 2 ? 0x81 : 0x80);
  };
  P.effect_kick_frame = () => {                    // the pitch swings between $18 and $28
    const n = P.inc(0xCB66);
    if (n === 0x50) { M[N.current_effect] = 0; return; }
    if (n === 2) sid(4, 0x41); else if (n === 4) sid(4, 0x40);
    const up = M[0xCB65];
    M[N.effect_pitch_lo] += up ? 4 : -4;
    sid(1, M[N.effect_pitch_lo]);
    if (up ? M[N.effect_pitch_lo] === 0x28 : M[N.effect_pitch_lo] === 0x18) M[0xCB65] = up - (up ? 1 : -1);
  };

  // --- the engine
  P.engine_sound = () => P.update_engine_sound();
  P.update_engine_sound = () => {
    if (M[N.current_effect] === 4 || !P.io.vicRead(0x15) || M[N.current_tune] === 1) return;
    sid(0x12, 0x41); sid(0x0B, 0x41);
    const v = M[N.effect_routine] = M[N.shown_speed] >> (M[N.gear_high] ? 1 : 0);
    const hi = M[N.engine_pitch_hi] = v >> 4, lo = M[N.engine_pitch_lo] = hi ? v << 4 & 255 : 0x50;
    sid(15, hi); sid(8, hi); sid(7, lo);
    sid(14, 2 * lo); sid(15, 2 * hi + (lo >> 7));   // an octave up
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
