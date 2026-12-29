// The sound driver ($0E23-$1140): once a frame, the song's next step every fifth frame, and three
// voices of effects. A note is an effect too, the instrument's, at the note's frequency.
(function (root) {
'use strict';
const N = root.UridiumNames;
root.UridiumGroups.sound = function (P) {
  const M = P.M, t = P.tick;
  const sid = (r, v) => { t(5); P.io.sidWrite(r, v); };
  const neg16 = a => P.setWord(a, -P.word(a));
  const add16 = (a, b) => P.setWord(a, P.word(a) + P.word(b));

  P.sound_frame = () => {
    t(12);
    const mode = M[N.sound_mode];
    if (mode === 0) return P.sound_reset(0);
    if (mode === 1) return P.music_tick();
    if (mode === 2 || mode === 3) return P.voices_frame();
    if (mode === 0x11 || mode === 0x13) {
      P.sound_reset(mode);
      M[N.volume] = M[N.music_volume]; M[N.music_tempo] = 1; M[N.song_pos] = 0; M[0x3E9A] = 0xFE;
    } else if (mode === 0x12) { P.sound_reset(mode); M[N.volume] = 15; }
  };
  P.sound_reset = mode => {
    t(16);
    M[N.sound_mode] = mode & 15;
    for (let r = 0x18; r >= 0; r--) { t(5); sid(r, 0); }
    for (let v = 0; v < 3; v++) M[N.sound_now + v] = M[N.sound_req + v] = 0;
    t(24); M[0x0F5F] = 0x80;
    P.noise_on();
  };
  P.noise_on = () => { t(8); sid(14, 0xFF); sid(15, 0xFF); sid(19, 0); sid(20, 0); sid(18, 0x81); };

  // the row at song_pos: each voice's pattern from its start. True at the song's end
  P.song_row = () => {
    const y = M[N.song_pos] * 3 & 255;
    t(120);
    M[0x3E9A] = M[N.song + y];
    if (M[0x3E9A] === 0xFF) return true;
    for (let x = 0; x < 3; x++) {
      const p = M[N.song + y + x];
      M[N.pattern_ptr + x] = M[N.pattern_lo + p]; M[N.pattern_ptr_hi + x] = M[N.pattern_hi + p];
      M[N.note_time + x] = 1;
    }
    M[N.voice_block] = y + 2;
    return false;
  };
  P.music_tick = () => {
    t(8);
    if (P.dec(N.music_tempo)) return P.voices_frame();
    M[N.music_tempo] = 5;
    if (M[0x3E9A] === 0xFF || (M[0x3E9A] === 0xFE && P.song_row())) return;
    for (let x = 0; x < 3; x++) {
      M[N.voice] = x; t(30);
      if (P.dec(N.note_time + x)) continue;
      if (!P.next_note(x)) { M[0x3E9A] = 0xFE; M[N.song_pos]++; if (P.song_row()) { M[N.voice] = x; return; } x = -1; }
    }
    M[N.voice] = 3;
    P.voices_frame();
  };
  // voice x's next note; false at its pattern's end
  P.next_note = x => {
    t(220);
    const p = M[N.pattern_ptr + x] | M[N.pattern_ptr_hi + x] << 8;
    P.setWord(N.snd_ptr, p);
    let y = 0;
    if (M[p] === 0) {                              // the octave and the instrument first
      const c = M[p + 1];
      M[N.octave + x] = 7 - (c & 7); M[N.instrument + x] = c >> 4;
      y = 2;
    }
    const b = M[p + y];
    if (b === 0xFF) return false;
    const next = p + y + 1;
    M[N.pattern_ptr + x] = next; M[N.pattern_ptr_hi + x] = next >> 8;
    M[N.note_time + x] = b >> 4 || 16;
    let f = M[N.note_lo + (b & 15)] | M[N.note_hi + (b & 15)] << 8;
    f >>= Math.min(17, M[N.octave + x] || 256);
    P.setWord(N.note_freq, f);
    const ins = M[N.instrument + x], rec = M[N.instr_lo + ins] | M[N.instr_hi + ins] << 8;
    M[N.sound_req + x] = ins + 0x27;
    P.setWord(N.snd_ptr, rec);
    P.setWord(rec + 1, f); P.setWord(rec + 13, f);
    return true;
  };

  P.voices_frame = () => {
    t(6); sid(0x18, M[N.volume] | M[0x0F5F]);
    for (let v = 0; v < 3; v++) {
      M[N.voice] = v; t(30);
      const r = M[N.sound_req + v];
      if (r & 0x80 || (r && !(M[N.sound_now + v] & 0x80))) { M[N.sound_now + v] = r; P.start_effect(); }
      M[N.sound_req + v] = 0;
    }
    for (let v = 0; v < 3; v++) { M[N.voice] = v; M[N.voice_block] = 15 * v; P.voice_step(v, 15 * v); }
    M[N.voice] = 3;
  };
  // one voice's frame: its state is at $C0 + x
  P.voice_step = (v, x) => {
    P.voice_regs(); t(30);
    const s = M[N.voice_sid];
    const over = () => { M[N.sound_now + v] = 0; if (v === 2) P.noise_on(); };
    if (!M[N.v_duration + x]) return over();
    add16(N.v_freq + x, N.v_fstep + x);
    t(9); sid(s, M[N.v_freq + x]); t(12); sid(s + 1, M[N.v_freq_hi + x]);
    add16(N.v_pulse + x, N.v_pstep + x);
    const hi = M[N.v_pulse_hi + x];
    t(9); sid(s + 2, M[N.v_pulse + x]); t(12); sid(s + 3, hi);
    t(8);
    if (hi === 0 || hi >= 15) { neg16(N.v_pstep + x); t(30); }
    if (M[N.gate_time + v] && !P.dec(N.gate_time + v)) { t(20); sid(s + 4, M[N.waveform + v] & 0xFE); }
    t(25);
    if (P.dec(N.v_steptime + x)) return;
    t(60);
    M[N.v_steptime + x] = M[N.v_steptime_reload + x];
    if (M[N.v_stepmode + x] === 1) P.setWord(N.v_freq + x, P.word(N.v_restart + x));
    else { neg16(N.v_fstep + x); neg16(N.v_pstep + x); }
    if (P.dec(N.v_duration + x)) return;
    P.silence_voice();
    if (M[N.v_next + x]) M[N.sound_req + v] = M[N.v_next + x];
    over();
  };
  P.voice_regs = () => { t(16); M[N.voice_sid] = M[N.sid_voice_offsets + M[N.voice]]; };
  P.start_effect = () => {
    P.voice_regs();
    const v = M[N.voice], rec = 0x39AB + 16 * (M[N.sound_now + v] - 1 & 0x7F);
    P.setWord(N.snd_ptr, rec);
    t(80);
    P.start_voice(M[rec]);
    for (let y = 1; y <= 15; y++) M[N.v_freq + 15 * v + y - 1] = M[rec + y];
    t(290);
    if (v === 2) M[0x0F5F] = 0;                    // voice 3 to be heard
  };
  P.silence_voice = () => {
    const s = M[N.voice_sid];
    t(9); sid(s + 6, 0); sid(s + 5, 0); t(2); sid(s + 4, 8); t(2); sid(s + 4, 0); t(6);
  };
  P.start_voice = n => {
    const v = M[N.voice], s = M[N.voice_sid];
    let rec = N.voice_setups + 4 * n;
    t(13); P.silence_voice(); t(5);
    for (let i = 0; i < 4; i++) { t(9); sid(s + i, M[0x114A + 3 - i]); }
    for (let i = 0; i < 3; i++) { t(22); sid(s + 4 + i, M[rec + i]); }
    M[N.voice_block] = 4 * n + 3; M[N.voice_sid] = s + 7;
    M[N.gate_time + v] = M[rec + 3]; M[N.waveform + v] = M[rec];
    t(40); sid(s + 4, M[rec] | 1); t(6);
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
