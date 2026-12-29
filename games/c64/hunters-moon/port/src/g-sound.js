// Matt Gray's music driver ($0800-$125A) and the sound effects ($4C00-$505D), once a frame from the
// interrupt, the one or the other. Each voice's state is at its offset x: 0, 7 or 14.
(function (root) {
'use strict';
const N = root.HunterNames;
root.HunterGroups.sound = function (P) {
  const M = P.M, neg = P.neg, t = P.tick;
  const at = (table, x) => M[table + x];
  const sid = (r, v) => { t(5); P.io.sidWrite(r, v); };
  // a 16-bit number kept in two tables, and given to a pair of the voice's registers
  const two = (lo, hi, x) => M[lo + x] | M[hi + x] << 8;
  const both = (lo, hi, x, r, v) => { M[lo + x] = v; M[hi + x] = v >> 8; sid(r + x, v & 255); sid(r + 1 + x, v >> 8 & 255); };

  P.music_play = () => { for (const x of [0, 7, 14]) { t(8); P.music_voice(x); } };
  P.music_voice = x => {
    const s = M[N.music_state];
    if (s === 0) return sid(0x18, 0);
    if (s !== 0xAB) return P.music_start(x);
    if (M[N.music_fade]) {
      if (M[N.music_fade] === M[N.music_fade_count]) {
        const v = P.dec(N.music_volume);
        sid(0x18, v);
        if (!v) { M[N.music_state] = 0; return; }
        M[N.music_fade_count] = 0;
      }
      M[N.music_fade_count]++;
    }
    const y = M[N.music_instr + x], flags = at(N.music_i_flags, y);
    if (flags & 4) {                               // a note's first frame in another waveform
      let v = N.music_i_wave;
      if (M[N.music_wave_delay + x]) { M[N.music_wave_delay + x]--; v = N.music_i_altwave; }
      sid(4 + x, at(v, y));
      if (v === N.music_i_altwave && !at(v, y)) sid(4 + x, at(N.music_i_wave, y));
    }
    if (flags & 16) {                              // or at a high click
      if (M[N.music_click_count + x]) { M[N.music_click_count + x]--; sid(1 + x, 0xC0); }
      else sid(1 + x, M[N.music_freq_hi + x]);
    }
    if (!M[N.music_tempo_count] && P.dec(N.music_note_left + x) & 0x80) P.music_next_note(x); else P.music_effects(x);
  };
  P.music_start = x => {
    const y = M[N.music_state];
    M[N.music_order_lo] = at(N.music_order_tab, y); M[N.music_order_hi] = at(N.music_order_v1_hi, y);
    M[N.music_order_lo_2] = at(N.music_order_v2_lo, y); M[N.music_order_hi_2] = at(N.music_order_v2_hi, y);
    M[N.music_order_lo_3] = at(N.music_order_v3_lo, y); M[N.music_order_hi_3] = at(N.music_order_v3_hi, y);
    M[N.music_tempo] = at(N.music_tempos, y);
    P.music_reset(x);
  };
  P.music_reset = x => {
    for (let r = 0x18; r >= 0; r--) sid(r, 0);
    sid(0x18, M[N.music_volume_operand]); M[N.music_volume] = M[N.music_volume_operand];
    M[N.music_fade] = 0;
    for (const a of [N.music_order_pos, N.music_note_left, N.music_pat_pos]) for (const v of [0, 7, 14]) M[a + v] = 0;
    M[N.music_tempo_count] = 1;
    P.music_exit(x);
  };
  P.music_exit = x => {
    if (x === 14 && P.dec(N.music_tempo_count) & 0x80) M[N.music_tempo_count] = M[N.music_tempo];
    M[N.music_state] = 0xAB;
  };

  // the pattern's next bytes: a duration, a slide or an instrument, until a note
  P.music_next_note = x => {
    const order = two(N.music_order_lo, N.music_order_hi, x);
    P.setWord(N.music_order_ptr, order);
    const n = M[order + M[N.music_order_pos + x]], pat = at(N.music_pat_lo, n) | at(N.music_pat_hi, n) << 8;
    P.setWord(N.music_pat_ptr, pat);
    M[N.music_gate_mask + x] = 0xFF;
    M[N.music_slide_type + x] = M[N.music_arp_on + x] = M[N.music_vibrato_on + x] = 0;
    const next = () => { const v = M[pat + M[N.music_pat_pos + x]]; M[N.music_pat_pos + x]++; return v; };
    let b;
    while ((b = next()) >= 0xFA) {
      t(40);
      if (b >= 0xFD) M[N.music_duration + x] = next();
      else if (b >= 0xFB) {
        M[N.music_slide_type + x] = b === 0xFB ? 1 : 2; M[N.music_slide_amt + x] = next();
        M[N.music_arp_on + x] = M[N.music_vibrato_on + x] = 0;
      } else {
        const y = M[N.music_instr + x] = next() << 3 & 255, pw = at(N.music_instr_a, y);
        M[N.music_pw_hi + x] = M[N.music_pw_hi_init + x] = pw & 15; M[N.music_pw_lo + x] = M[N.music_pw_lo_init + x] = pw & 0xF0;
      }
    }
    P.music_note_start(x, b);
    let left = M[N.music_pat_pos + x];
    if (M[pat + left] === 0xFF) {   // the pattern's end: the next in the order, or round
      M[N.music_pat_pos + x] = 0;
      const o = M[order + P.inc(N.music_order_pos + x)];
      left = M[N.music_order_pos + x];
      if (o === 0xFF) M[N.music_order_pos + x] = 0;
      else if (o === 0xFE) { M[N.music_state] = 0; return; }
    }
    const y = M[N.music_instr + x];
    if (!M[N.music_note + x]) return P.music_effects(x, left);   // on a rest the game sweeps by what its index was left at
    if (M[N.music_slide_type + x]) return P.music_slide(x);
    if (at(N.music_i_slidetype, y)) { M[N.music_slide_type + x] = at(N.music_i_slidetype, y); M[N.music_slide_amt + x] = at(N.music_i_slideamt, y); return P.music_slide(x); }
    if (at(N.music_i_arp, y)) return P.music_arp_start(x, at(N.music_i_arp, y));
    M[N.music_arp_on + x] = 0;
    if (at(N.music_instr_b, y)) return P.music_vib_start(x, y);
    M[N.music_vibrato_on + x] = 0;
    P.music_exit(x);
  };
  P.music_note_start = (x, note) => {
    const y = M[N.music_instr + x];
    M[N.music_note + x] = note; M[N.music_note_left + x] = M[N.music_duration + x];
    M[N.music_drum_count + x] = M[N.music_drum_step + x] = 0; M[N.music_wave_delay + x] = M[N.music_click_count + x] = 1;
    if (at(N.music_i_flags, y) & 2) { M[N.music_pw_lo + x] = M[N.music_pw_lo_init + x]; M[N.music_pw_hi + x] = M[N.music_pw_hi_init + x]; }
    if (!note) {                                   // a rest lets the voice go
      const v = at(N.music_i_wave, y) & P.dec(N.music_gate_mask + x);
      sid(4 + x, v);
      if (v) return;
    }
    const hi = at(N.music_freq_hi_tab, note), lo = at(N.music_freq_lo_tab, note);
    sid(1 + x, hi); M[N.music_drum_hi + x] = M[N.music_freq_hi + x] = hi;
    sid(x, lo); M[N.music_note_freq_lo + x] = M[N.music_freq_lo + x] = lo;
    sid(4 + x, at(N.music_i_ctrl, y)); sid(4 + x, at(N.music_i_wave, y));
    sid(5 + x, at(N.music_i_ad, y)); sid(6 + x, at(N.music_i_sr, y));
    sid(2 + x, M[N.music_pw_lo + x]); sid(3 + x, M[N.music_pw_hi + x]);
  };
  P.music_effects = (x, y = M[N.music_instr + x]) => {
    const w = M[N.music_pw_speed] = at(N.music_i_pwspeed, y);
    if (w) {
      const back = M[N.music_pw_dir + x] !== 0, v = two(N.music_pw_lo, N.music_pw_hi, x) + (back ? -w : w) & 0xFFFF;
      both(N.music_pw_lo, N.music_pw_hi, x, 2, v);
      if (!back && v >> 8 >= 14) M[N.music_pw_dir + x]++; else if (back && v >> 8 < 8) M[N.music_pw_dir + x]--;
    }
    if (M[N.music_arp_on + x]) return P.music_arp(x);
    if (M[N.music_vibrato_on + x]) return P.music_vibrato(x);
    P.music_slide(x);
  };
  P.music_arp = x => {
    const c = 2 * M[N.music_arp_chord + x] & 255, chord = at(N.music_chords, c) | at(N.music_chords_hi, c) << 8;
    M[N.music_chord_ptr_lo] = chord; M[N.music_chord_ptr_hi] = chord >> 8;
    if (M[N.music_arp_step + x] === M[N.music_arp_len + x]) M[N.music_arp_step + x] = 0;
    const n = M[N.music_note + x] + M[chord + M[N.music_arp_step + x]] & 255;
    sid(x, at(N.music_freq_lo_tab, n)); sid(1 + x, at(N.music_freq_hi_tab, n));
    M[N.music_arp_step + x]++;
    P.music_exit(x);
  };
  // half a swing down, then whole ones up and down
  P.music_vibrato = x => {
    const phase = M[N.music_vib_phase + x], up = phase === 1 || phase === 2, d = M[N.music_vib_depth + x];
    both(N.music_freq_lo, N.music_freq_hi, x, 0, two(N.music_freq_lo, N.music_freq_hi, x) + (up ? d : -d) & 0xFFFF);
    if (!P.dec(N.music_vib_count + x)) { M[N.music_vib_count + x] = M[N.music_vib_rate + x]; if (P.inc(N.music_vib_phase + x) >= 5) M[N.music_vib_phase + x] = 1; }
    P.music_exit(x);
  };
  P.music_slide = x => {
    const type = M[N.music_slide_type + x], d = M[N.music_slide_amt + x], f = two(N.music_freq_lo, N.music_freq_hi, x);
    if (type === 1) both(N.music_freq_lo, N.music_freq_hi, x, 0, f - d - 1 & 0xFFFF);   // one more: the game clears the borrow
    else if (type === 2) both(N.music_freq_lo, N.music_freq_hi, x, 0, f + d & 0xFFFF);
    else if (type) { M[N.music_freq_hi + x] += type === 3 ? -d : d; sid(1 + x, M[N.music_freq_hi + x]); }
    if (at(N.music_i_flags, M[N.music_instr + x]) & 1) P.music_drum(x); else P.music_exit(x);
  };
  P.music_arp_start = (x, a) => {
    M[N.music_arp_chord + x] = a & 15; M[N.music_arp_len + x] = a >> 4;
    M[N.music_arp_step + x] = 0; M[N.music_arp_on + x] = 1; M[N.music_vibrato_on + x] = 0;
    P.music_exit(x);
  };
  P.music_vib_start = (x, y) => {
    M[N.music_vib_depth + x] = at(N.music_instr_b, y); M[N.music_vib_rate + x] = M[N.music_vib_count + x] = at(N.music_i_vibrate, y);
    M[N.music_arp_on + x] = M[N.music_vib_phase + x] = 0; M[N.music_vibrato_on + x] = 1;
    P.music_exit(x);
  };
  // the drum: a frame of noise and frames of the note by turns
  P.music_drum = x => {
    const y = M[N.music_instr + x];
    if (M[N.music_drum_hi + x]) M[N.music_drum_hi + x]--;
    if (M[N.music_drum_count + x]) {
      M[N.music_drum_count + x]--;
      sid(4 + x, 0x81); sid(1 + x, M[N.music_drum_hi + x] ^ 0x23);
      return P.music_exit(x);
    }
    if (M[N.music_drum_step + x] === at(N.music_i_drumlen, y)) M[N.music_drum_step + x] = M[N.music_drum_count + x] = 0;
    else { M[N.music_drum_count + x]++; M[N.music_drum_step + x]++; }
    sid(1 + x, M[N.music_freq_hi + x]); M[N.music_drum_hi + x] = M[N.music_freq_hi + x];
    sid(4 + x, at(N.music_i_altwave, y));
    P.music_exit(x);
  };

  // ---- the effects
  P.sfx_init = () => {
    for (const a of [N.sfx_playing, N.sfx_playing_2, N.sfx_playing_3, N.sfx_request, N.sfx_request_2, N.sfx_request_3, N.sfx_delay_left, N.sfx_delay_2,
      N.sfx_delay_3, N.sfx_lock, N.sfx_explosion, N.sfx_starcell]) P.store(a, 0);
    for (let r = 0x18; r >= 0; r--) P.io.sidWrite(r, 0);
    P.io.sidWrite(0x18, 15);
  };
  P.sfx_play = () => {
    if (P.dec(N.sfx_lock) === 0xFF) M[N.sfx_lock] = 0;
    if (neg(N.sfx_explosion)) P.sfx_boom(); else if (neg(N.sfx_starcell)) P.sfx_cell();
    for (const x of [0, 7, 14]) P.sfx_voice(x);
    if (neg(N.sfx_locking)) M[N.sfx_lock] = 0x32;
    M[N.sfx_locking] = 0;
  };
  P.sfx_boom = () => {
    M[N.sfx_explosion] = M[N.sfx_lock] = 0;
    M[N.sfx_request] = 12; M[N.sfx_request_2] = 13; M[N.sfx_request_3] = 14; M[N.sfx_locking] = 0xFF;
  };
  P.sfx_cell = () => {
    M[N.sfx_starcell] = M[N.sfx_lock] = 0;
    M[N.sfx_request_2] = 7; M[N.sfx_request_3] = 8; M[N.sfx_locking] = 0xFF;
  };
  P.sfx_voice = x => {
    if (x && M[N.sfx_lock]) M[N.sfx_request + x] = 0;   // the explosion and the starcell are not cut short
    else if (M[N.sfx_request + x]) P.sfx_start(x);
    P.sfx_wave_step(x);
    if (M[N.sfx_playing + x]) P.sfx_effects(x);
  };
  P.sfx_start = x => {
    sid(4 + x, 0);
    const y = M[N.sfx_playing + x] = M[N.sfx_request + x], pw = at(N.sfx_pulse, y);
    const keep = (a, r, v) => { M[a + x] = v; sid(r + x, v); };
    keep(N.sfx_freq_l, 0, at(N.sfx_freq_lo, y)); keep(N.sfx_freq_h, 1, at(N.sfx_freq_hi, y));
    M[N.sfx_delay_left + x] = at(N.sfx_delay, y);
    keep(N.sfx_pw_lo, 2, pw & 0xF0); keep(N.sfx_pw_hi, 3, pw & 15);
    sid(5 + x, at(N.sfx_ad, y)); sid(6 + x, at(N.sfx_sr, y));
    M[N.sfx_wave_next + x] = at(N.sfx_wave_after, y);
    M[N.sfx_slide_l + x] = at(N.sfx_slide_lo, y); M[N.sfx_slide_h + x] = at(N.sfx_slide_hi, y); M[N.sfx_slide_kind + x] = at(N.sfx_slide_type, y);
    M[N.sfx_pw_step + x] = at(N.sfx_pw_speed, y); M[N.sfx_pitch_type + x] = at(N.sfx_pitch_fx, y);
    keep(N.sfx_wave_now, 4, at(N.sfx_wave, y));
    M[N.sfx_request + x] = 0;
  };
  P.sfx_wave_step = x => {
    if (M[N.sfx_delay_left + x]) { M[N.sfx_delay_left + x]--; return; }
    const w = M[N.sfx_wave_next + x];
    if (w !== M[N.sfx_wave_now + x]) { sid(4 + x, w); M[N.sfx_wave_now + x] = w; }
  };
  P.sfx_effects = x => {
    if (M[N.sfx_pw_step + x]) P.sfx_pulse_sweep(x);
    if (M[N.sfx_slide_kind + x]) P.sfx_slide(x);
    if (M[N.sfx_pitch_type + x]) P.sfx_pitch(x);
  };
  P.sfx_pulse_sweep = x => {
    const d = M[N.sfx_pw_step + x];
    if (!M[N.sfx_pw_dir + x]) {
      both(N.sfx_pw_lo, N.sfx_pw_hi, x, 2, two(N.sfx_pw_lo, N.sfx_pw_hi, x) + d & 0xFFFF);
      if (M[N.sfx_pw_hi + x] < 14) return;
      M[N.sfx_pw_dir + x] = 1;                     // and straight back, in the same frame
    }
    both(N.sfx_pw_lo, N.sfx_pw_hi, x, 2, two(N.sfx_pw_lo, N.sfx_pw_hi, x) - d & 0xFFFF);
    if (M[N.sfx_pw_hi + x] < 8) M[N.sfx_pw_dir + x] = 0;
  };
  P.sfx_slide = x => {
    const kind = M[N.sfx_slide_kind + x], early = M[N.sfx_delay_left + x] !== 0;
    const way = { 1: 1, 2: -1, 3: early ? 1 : 0, 4: early ? -1 : 0, 5: early ? 1 : -1, 6: early ? -1 : 1 }[kind];
    if (!way) return;
    const f = M[N.sfx_freq_l + x] | M[N.sfx_freq_h + x] << 8, d = M[N.sfx_slide_l + x] | M[N.sfx_slide_h + x] << 8, v = f + way * d & 0xFFFF;
    if (way < 0) M[N.sfx_freq_l + x] = v;          // upwards the low byte is not kept
    sid(x, v & 255); M[N.sfx_freq_h + x] = v >> 8; sid(1 + x, v >> 8);
  };
  P.sfx_pitch = x => {
    const type = M[N.sfx_pitch_type + x], h = N.sfx_freq_h + x, l = N.sfx_freq_l + x;
    if (type === 1) { const a = M[l]; M[l] = M[h]; M[h] = a; sid(x, a); sid(1 + x, M[l]); }
    else if (type === 2 || type === 3) { M[h] = M[h] - M[N.sfx_slide_h + x] ^ (type === 2 ? 0xDF : 0x12); sid(1 + x, M[h]); }
    else if (type === 4) sid(1 + x, (P.random() & 15) + M[h] & 255);
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
