// The sound: eighteen effects, the treasure room's tune player, both run from the raster interrupt,
// and the music player at $E000, which the main program calls while a level's number shows.
(function (root) {
'use strict';
(root.GauntletGroups = root.GauntletGroups || {}).sound = function (P) {
const { M, R, W } = P, N = root.GauntletNames, IO = P.io;
const cp = a => ({ cp: a });

// ---- the effects: two bytes a frame, a waveform and a pitch, ended by a zero
P.sfx_reset = () => {
  for (let v = 0; v < 3; v++) W(N.sfx_voice1 + v, 0xFF);
  for (let i = 5; i >= 0; i--) W(0xA6 + i, 0);
  for (let r = 0x18; r >= 0; r--) IO.sidWrite(r, M[N.sid_init + r]);
};
P.sfx_play = () => {
  for (let v = 0; v < 3; v++) {
    if (M[N.sfx_voice1 + v] === 0xFF) continue;
    const at = 0xA6 + 2 * v, from = M[at] | M[at + 1] << 8, a = M[from];
    if (a === 0) {                                 // voice 3's zeros miss its frequency
      const r = v === 2 ? 0x14 : 7 * v;
      IO.sidWrite(r, 0); IO.sidWrite(r + 1, 0);
      M[N.sfx_voice1 + v] = 0xFF;
      continue;
    }
    P.sfx_note(7 * v, a, M[from + 1]);
    M[at] = from + 2; M[at + 1] = from + 2 >> 8;
    M[N.sfx_voice1 + v]++;
  }
};
P.sfx_note = (r, a, pitch) => {
  const f = pitch ^ 0xFF;
  IO.sidWrite(r + 1, f >> 2);
  IO.sidWrite(r, f << 6 & 0xC0);
  IO.sidWrite(r + 4, 0);
  IO.sidWrite(r + 5, 0);
  IO.sidWrite(r + 4, a & 15 ? 0x81 : 0x41);
  IO.sidWrite(r + 3, 8);
  IO.sidWrite(r + 6, a & 0xF0);
};
// The voice for effect n: with a tune playing the first; else the one that plays n already, a free
// one, or the one furthest on
P.sfx_start = n => {
  const V = N.sfx_voice1;
  let v = -1;
  if (R(N.tune_on)) { v = 0; for (let i = 0; i < 3; i++) W(V + i, 0xFF); }
  for (let i = 2; i >= 0 && v < 0; i--) if (R(N.sfx_playing + i) === n) v = i;
  for (let i = 2; i >= 0 && v < 0; i--) if (R(V + i) === 0xFF) v = i;
  if (v < 0) {
    let most = 0;
    for (let i = 2; i >= 0; i--) if (R(V + i) > most) { W(N.sfx_voice, i); most = R(V + i); }
    v = R(N.sfx_voice);
  }
  W(N.sfx_voice, v);
  W(V + v, 0xFF);
  W(N.sfx_playing + v, n);
  W(0xA6 + 2 * v, M[N.sfx_table + 2 * n]);
  W(0xA7 + 2 * v, 0xF0 + M[N.sfx_table_hi + 2 * n]);
  W(V + R(N.sfx_voice), 0);
};
P.sfx_wait = function* () {
  while ((M[N.sfx_voice1] & M[N.sfx_voice2] & M[N.sfx_voice3]) !== 0xFF) yield;
  yield cp(0xCEB7);
};
P.sound_wait = function* () {
  yield* P.sfx_wait();
  while (M[N.tune_on]) yield;
  yield cp(0xCEA4);
  W(N.tune_wanted, 0);
};

// ---- the treasure room's tune: ten bytes of state a voice, and a stream of two-byte commands. In
// a voice's state: 0-1 the stream's pointer, 3 a long note's high byte, 4-5 the loop's mark, 6 its
// count, 7 the control byte, 8 whether the loop is new, 9 the frames left
const VOICE = [0, 10, 20];
P.tune_start = (lo, hi) => P.tune_init(lo | hi << 8);
P.tune_init = a => {
  const T = N.tune_voices;
  for (let i = 0x1E; i >= 0; i--) W(T + i, 0);
  [a, a + M[a], a + M[a + 2 & 0xFFFF]].forEach((s, v) => {
    s += v === 2 ? 2 : 4;                          // past the voice's first commands
    W(T + 10 * v, s & 255); W(T + 10 * v + 1, s >> 8);
    W(T + 10 * v + 9, 1);
  });
  W(N.tune_on, 0);
};
P.tune_tick = () => {
  if (!M[N.tune_on]) return;
  for (const o of VOICE) {
    const T = N.tune_voices + o;
    M[T + 9]--;
    if (M[T + 9]) continue;
    if (M[T + 3]) { M[T + 3]--; M[T + 9] = 0xFF; continue; }
    P.tune_command(T, 0.7 * o | 0);
  }
};
P.tune_command = (T, r) => {
  let at = M[T] | M[T + 1] << 8;
  for (;;) {
    const c = M[at], x = M[at + 1];
    if (c & 0x80) {                                // a note
      const i = 2 * (c & 0x7F);
      IO.sidWrite(r, M[N.note_freqs + i]);
      IO.sidWrite(r + 1, M[N.note_freqs_hi + i]);
      M[T + 9] = x;
      IO.sidWrite(r + 4, 0);
      IO.sidWrite(r + 4, M[T + 7]);
      at += 2;
      break;
    }
    if (c === 0 || c === 0x19) {                   // a rest, short or long
      if (c === 0) M[T + 9] = x; else { M[T + 9] = 0; M[T + 3] = x - 1; }
      IO.sidWrite(r + 4, 0);
      at += 2;
      break;
    }
    if (c === 0x1E) { for (const g of [4, 11, 18]) IO.sidWrite(r + g, 0); M[N.tune_on] = 0; break; }
    at += 2;
    if (c === 1) { IO.sidWrite(0x18, x); M[N.tune_volume] = x; }
    else if (c === 2) IO.sidWrite(r + 5, x);
    else if (c === 3) { M[T + 7] = x; IO.sidWrite(r + 4, x); }
    else if (c === 4) IO.sidWrite(r + 3, x);
    else if (c === 0x0A) IO.sidWrite(r + 6, x);
    else if (c === 0x11) { M[T + 4] = at; M[T + 5] = at >> 8; M[T + 8] |= 0x80; }
    else if (c === 0x10) {                         // back to the mark, x times
      if (M[T + 8] & 0x80) { M[T + 8] &= 0x7F; M[T + 6] = x - 1; } else M[T + 6]--;
      if (M[T + 6]) at = M[T + 4] | M[T + 5] << 8;
    } else if (c === 0x1B) { M[N.tune_volume] += x; IO.sidWrite(0x18, M[N.tune_volume]); }
  }
  M[T] = at; M[T + 1] = at >> 8;
};

// ---- the music player. Its state is three bytes to a value, one a voice (v below), or seven a
// voice beside the shadow of the SID's registers (r); its stream is commands below 34 and notes
const word = (lo, hi) => M[lo] | M[hi] << 8;
const setWord = (lo, hi, v) => { M[lo] = v; M[hi] = v >> 8; };
let at = 0;                                        // the stream's place, the game's $02
P.music_init = a => {
  M[N.music_on] = 0;
  M.fill(0, N.music_state + 1, N.music_state + 0x7F);
  for (const v of [2, 1, 0]) { M[N.music_gate_time + v] = 2; M[N.music_note_count + v] = 1; M[N.music_sweep_len + v] = 1; }
  // the three streams' addresses, over the player's own bytes as the game works them out
  const base = a + 4;
  M[N.music_stream_lo] = base; M[N.music_stream_hi] = base >> 8;
  for (const v of [1, 2]) setWord(N.music_stream_lo + v, N.music_stream_hi + v, base + (M[a + 2 * v - 2] | M[a + 2 * v - 1] << 8));
  P.music_silence();
  M[N.music_on] = 1;
  M[0x02] = a; M[0x03] = a >> 8;
};
P.music_silence = () => { M.fill(0, N.sid_shadow, N.sid_shadow + 0x18); };
P.music_play = () => {
  if (!M[N.music_on]) return;
  P.music_frame();
  for (let r = 0x18; r >= 0; r--) IO.sidWrite(r, M[N.sid_shadow + r]);
};
P.music_frame = () => {
  let c = M[N.music_tempo_count] + M[N.music_tempo_frac] & 255, carry = c >= 7 ? 1 : 0;
  M[N.music_tempo_count] = carry ? c & 7 : c;
  M[N.music_tempo_whole] += M[N.music_tempo] + carry;
  for (let v = 0; v < 3; v++) {
    const r = 7 * v;
    c = M[N.music_tick + v] + 1 & 255;
    if (c >= M[N.music_voice_arp_a + r]) {
      M[N.music_ticks + v]++;
      M[N.music_arp_phase + v] = M[N.music_arp_phase + v] >= 2 ? 0 : M[N.music_arp_phase + v] + 1;
      c = 0;
    }
    M[N.music_tick + v] = c;
    M[N.music_note_frames + v]++;
    at = word(N.music_stream_lo + v, N.music_stream_hi + v);
    for (let b; (b = M[at] - 1) >= 0 && b < 0x21;) { COMMANDS[b](M[at + 1], v, r); at += 2; }
    if (M[N.music_voice_freq_hi + r]) {
      if (M[N.music_slide_mode + v] && M[N.music_note_frames + v] >= M[N.music_slide_delay + v]) P.music_slide(M[N.music_slide_mode + v], v, r);
      if (M[N.music_sweep_max + v]) P.music_pulse_sweep(v, r);
      if (M[N.music_voice_wave + r]) P.music_waveform(M[N.music_voice_wave + r], v, r);
      if (M[N.music_voice_effect + r]) P.music_arpeggio(M[N.music_voice_effect + r], v, r);
      if (M[N.music_vib_step + v]) P.music_vibrato(v, r);
    }
    P.music_note_step(v, r);
    setWord(N.music_stream_lo + v, N.music_stream_hi + v, at);
  }
  M[0x02] = at; M[0x03] = at >> 8;
};
P.music_stop = () => { M[N.music_on] = 0; P.music_silence(); };

const set = a => (x, v) => { M[a + v] = x; }, setR = a => (x, v, r) => { M[a + r] = x; };
const repeat = (on, left, lo, hi) => (x, v) => {
  M[N.music_work] = x;
  if (!M[on + v]) { M[on + v]++; M[left + v] = x; }
  M[left + v]--;
  if (M[left + v]) at = word(lo + v, hi + v); else M[on + v]--;
};
const mark = (lo, hi) => (x, v) => setWord(lo + v, hi + v, at);
const COMMANDS = [
  x => { M[N.sid_shadow_vol] = x; },
  set(N.music_ad), set(N.music_ctrl), set(N.music_pulse),
  (x, v, r) => { if (x >= 100) M[N.music_gate_time + v] = x - 100; else M[N.music_voice_arp_limit + r] = x; },
  setR(N.music_voice_arp_a),
  (x, v, r) => { if (x >= 99) M[N.music_tempo_voice] = x - 100; else M[N.music_voice_wave + r] = x; },
  setR(N.music_voice_effect), set(N.music_slide_delay), set(N.music_sr), set(N.music_sweep_max),
  set(N.music_slide_hi), set(N.music_slide_lo), set(N.music_vib_step), set(N.music_slide_mode),
  repeat(N.music_repeat_a_on, N.music_repeat_a_left, N.music_mark_a_lo, N.music_mark_a_hi), mark(N.music_mark_a_lo, N.music_mark_a_hi),
  repeat(N.music_repeat_b_on, N.music_repeat_b_left, N.music_mark_b_lo, N.music_mark_b_hi), mark(N.music_mark_b_lo, N.music_mark_b_hi),
  set(N.music_transpose),
  (x, v) => { M[N.music_vib_lo + v] = x & 15; M[N.music_vib_hi + v] = x >> 4; },
  set(N.music_sweep_len),
  x => { M[N.sid_shadow_res] = x; },
  x => { M[N.music_tempo_reset] = x; },
  (x, v) => { M[N.music_note_long + v] += x; },
  (x, v) => { M[N.music_transpose + v] += x; },
  x => { M[N.sid_shadow_vol] += x; },
  set(N.music_arp_2),
  x => { M[N.music_tempo] = x >> 3; M[N.music_tempo_frac] = x & 7; },
  () => P.music_stop(),
  set(N.music_arp_1), set(N.music_fine), set(N.music_sweep_rate),
];

P.music_note_step = (v, r) => {
  const left = word(N.music_note_count + v, N.music_note_long + v) - 1 & 0xFFFF;
  setWord(N.music_note_count + v, N.music_note_long + v, left);
  if (left) {
    if (left < M[N.music_gate_time + v]) M[N.sid_shadow_ctrl + r] &= 0xFE;
    return;
  }
  for (const a of [N.music_note_long, N.music_note_frames, N.music_sweep_count, N.music_vib_dir, N.music_sweep_phase, N.music_tick, N.music_ticks,
    N.music_arp_phase, N.music_sweep_step]) M[a + v] = 0;
  M[N.sid_shadow_pw_lo + r] = 0;
  if (v === M[N.music_tempo_voice]) { M[N.music_tempo_count] = 0; M[N.music_tempo_whole] = M[N.music_tempo_reset]; }
  M[N.sid_shadow_ad + r] = M[N.music_ad + v];
  M[N.sid_shadow_sr + r] = M[N.music_sr + v];
  M[N.sid_shadow_pw_hi + r] = M[N.music_pulse + v];
  for (;;) {
    const n = M[at];
    if (n === 0) setWord(N.music_freq_lo, N.music_freq_hi, 0);
    else if (n >= 0x80) {
      const note = M[N.music_work] = n + M[N.music_transpose + v];
      const other = (by, lo, hi) => { if (M[by + v]) { P.music_freq(note + M[by + v] & 255, v); M[lo + v] = M[N.music_freq_lo]; M[hi + v] = M[N.music_freq_hi]; } };
      other(N.music_arp_2, N.music_arp2_lo, N.music_arp2_hi);
      other(N.music_arp_1, N.music_target_lo, N.music_target_hi);
      P.music_freq(note & 255, v);
    }
    M[N.sid_shadow_freq_hi + r] = M[N.music_voice_freq_hi + r] = M[N.music_freq_hi];
    M[N.sid_shadow + r] = M[N.music_voice_freq_lo + r] = M[N.music_freq_lo];
    M[N.music_note_count + v] = M[at + 1];
    at += 2;
    if (M[N.music_note_count + v] !== 0xFF) break;
    M[N.music_target_lo + v] = M[N.music_voice_freq_lo + r];
    M[N.music_target_hi + v] = M[N.music_voice_freq_hi + r];
  }
  M[N.sid_shadow_ctrl + r] = M[N.music_voice_ctrl + r] = M[N.music_ctrl + v];
};
P.music_freq = (n, v) => {
  let octave = 7;
  for (; n >= 0x8C; octave--) n -= 12;
  // a subtraction with a borrow left over: the twelve notes from $80
  const i = 2 * (n - 0x80) & 255;
  let f = M[N.music_freq_table + i] << 8 | M[N.music_freq_table_lo + i];
  octave &= 255;
  if (octave) f = (f >> octave) + M[N.music_fine + v] & 0xFFFF;
  setWord(N.music_freq_lo, N.music_freq_hi, f);
};
const showFreq = r => { M[N.sid_shadow_freq_hi + r] = M[N.music_voice_freq_hi + r]; M[N.sid_shadow + r] = M[N.music_voice_freq_lo + r]; };
P.music_vibrato = (v, r) => {
  if (M[N.music_tick + v]) return;
  const lo = N.sid_shadow_pw_lo + r, hi = N.sid_shadow_pw_hi + r, by = M[N.music_vib_step + v];
  const top = M[N.music_vib_hi + v];
  if (top && M[N.music_vib_dir + v]) {
    const w = M[lo] - by;
    M[lo] = w;
    if (w >= 0) return;
    M[hi]--;
    if (M[hi] < M[N.music_vib_lo + v]) M[N.music_vib_dir + v] = 0;
    return;
  }
  const w = M[lo] + by;
  M[lo] = w;
  if (w > 255) M[hi]++;
  if (top && M[hi] >= top) M[N.music_vib_dir + v] = 1;
};
P.music_waveform = (kind, v, r) => {
  const frames = M[N.music_note_frames + v], limit = M[N.music_voice_arp_limit + r];
  let i = 0;
  if (kind >= 6 && !(M[N.music_ticks + v] & 1) && !(kind - 5 & 0x80)) i = kind - 5;
  else if (!(kind >= 6 && M[N.music_ticks + v] & 1) && frames >= 2 && (limit === 0 || limit >= frames)) i = kind;
  M[N.sid_shadow_ctrl + r] = (i && M[N.music_wave_table + i]) || M[N.music_voice_ctrl + r];
};
P.music_arpeggio = (kind, v, r) => {
  const phase = kind === 1 ? (M[N.music_ticks + v] & 1 ? 0 : 1) : M[N.music_arp_phase + v];
  if (phase === 0) { showFreq(r); return; }
  const [lo, hi] = phase === 1 ? [N.music_target_lo, N.music_target_hi] : [N.music_arp2_lo, N.music_arp2_hi];
  M[N.sid_shadow_freq_hi + r] = M[hi + v];
  M[N.sid_shadow + r] = M[lo + v];
};
P.music_pulse_sweep = (v, r) => {
  const step = N.music_sweep_step + v, max = M[N.music_sweep_max + v], rate = M[N.music_sweep_rate + v];
  if (!rate) M[step] = max;
  const phase = M[N.music_sweep_phase + v], down = phase === 1 || phase === 2;
  if (phase === 1) M[step] = Math.min(max, M[step] + rate & 255);
  setWord(N.music_voice_freq_lo + r, N.music_voice_freq_hi + r, word(N.music_voice_freq_lo + r, N.music_voice_freq_hi + r) + (down ? -M[step] : M[step]));
  showFreq(r);
  const n = M[N.music_sweep_count + v] + 1 & 255;
  if (n < M[N.music_sweep_len + v]) M[N.music_sweep_count + v] = n;
  else { M[N.music_sweep_phase + v] = M[N.music_sweep_phase + v] + 1 & 3; M[N.music_sweep_count + v] = 0; }
};
P.music_slide = (mode, v, r) => {
  const lo = N.music_voice_freq_lo + r, hi = N.music_voice_freq_hi + r, by = word(N.music_slide_lo + v, N.music_slide_hi + v);
  const move = d => { setWord(lo, hi, word(lo, hi) + d); showFreq(r); };
  if (mode === 3) { move(-by); return; }
  if (mode === 4) { move(by); return; }
  if (mode !== 1) return;
  const to = word(N.music_target_lo + v, N.music_target_hi + v), f = word(lo, hi);
  if (to === f) return;
  move(to > f ? by : -by);
  if (to > f ? word(lo, hi) >= to : word(lo, hi) < to) { setWord(lo, hi, to); showFreq(r); }
};
};
})(typeof window !== 'undefined' ? window : globalThis);
