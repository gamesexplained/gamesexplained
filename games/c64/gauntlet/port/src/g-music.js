// The music player, which the disk holds twice: in the game at $E000, for the jingle of a level's
// start, and in the title program at $2001, for the title tune. The code is the same but for where
// it stands and the pointer it keeps in zero page (zp). GauntletMusic adds it to P by the names N.
(function (root) {
'use strict';
root.GauntletMusic = function (P, N, zp) {
const { M } = P, IO = P.io;

// ---- the music player. Its state is three bytes to a value, one a voice (v below), or seven a
// voice beside the shadow of the SID's registers (r); its stream is commands below 34 and notes
const word = (lo, hi) => M[lo] | M[hi] << 8;
const setWord = (lo, hi, v) => { M[lo] = v; M[hi] = v >> 8; };
let at = 0;                                        // the stream's place, kept at zp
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
  M[zp] = a; M[zp + 1] = a >> 8;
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
  M[zp] = at; M[zp + 1] = at >> 8;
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
