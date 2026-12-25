// The sound: effects on the SID's first voice, the tune on the other two. The same chip writes as
// the game's, in the same order.
(function (root) {
'use strict';
(root.SpyGroups = root.SpyGroups || {}).sound = P => {
const { M, T, V } = P, io = P.io;

P.silence = () => {
  io.sidWrite(0x17, 0); io.sidWrite(0x18, 0x0F);
  for (const a of [V.sfx_playing, V.sfx_gate, V.sfx_left, V.sfx, V.sfx + 1]) M[a] = 0;
};
P.play_sfx = () => {
  const x = M[V.irq_half];
  if (!x) {                                        // the gate's time, then the length after it
    let on = false;
    if (M[V.sfx_gate]) { if (P.dec(V.sfx_gate)) on = true; else io.sidWrite(4, M[V.sfx_control] & 0xFE); }
    if (!on && M[V.sfx_left] && !P.dec(V.sfx_left)) M[V.sfx_playing] = 0;
  }
  const n = M[V.sfx + x];
  if (!n) return;
  if (M[T.sfx_priority + n] < M[V.sfx_playing]) { M[V.sfx + x] = 0; return; }
  if (M[V.sfx_playing]) {                          // cut off; the new one starts on his next interrupt
    M[V.sfx_playing] = M[V.sfx_gate] = M[V.sfx_left] = 0;
    for (const r of [4, 5, 6]) io.sidWrite(r, 0);
    return;
  }
  M[V.sfx + x] = 0;
  M[V.sfx_playing] = M[T.sfx_priority + n];
  P.point(0x2F, T.sfx_lo, T.sfx_hi, n);
  const at = P.ptr(0x2F), t = M[at + 7];
  M[V.sfx_gate] = M[T.sfx_gate_time + (t >> 4)];
  M[V.sfx_left] = M[T.sfx_length + (t & 0x0F)];
  for (let r = 6; r >= 0; r--) io.sidWrite(r, M[at + r]);
  M[V.sfx_control] = M[at + 4] | 1;
  io.sidWrite(4, M[V.sfx_control]);
};

// ---- the music: per voice, 0 and 1 for the SID's second and third
const LEFT = 0x26C, WAY = 0x270, STEP_LO = 0x272, STEP_HI = 0x274, TICK = 0x276, EVERY = 0x278, FREQ_LO = 0x27A, FREQ_HI = 0x27C,
  CONTROL = 0x27E, PLAYING = 0x280, AT = 0x266, END = 0x268;
P.restart_music = () => {
  M[LEFT] = M[LEFT + 1] = 1;
  M[0x264] = M[0x265] = 3;
  M[AT] = M[AT + 1] = 0xFD;
  M[END] = 0x54; M[END + 1] = 0x78;
  M[PLAYING] = M[PLAYING + 1] = M[CONTROL] = M[CONTROL + 1] = 0;
};
const reg = (r, v) => P.wr(P.ptr(0x3F) + r, v);
P.release_voice = x => { if (M[CONTROL + x] & 1) { M[CONTROL + x] &= 0xFE; reg(4, M[CONTROL + x]); } };
P.play_music = () => {
  for (let x = 1; x >= 0; x--) {
    P.point(0x3F, T.voice_regs_lo, T.voice_regs_hi, x);
    if (M[0x263] || !(M[0x264] & (x ? 2 : 1))) { P.release_voice(x); M[LEFT + x] = 1; M[PLAYING + x] = 0; }
    else if (P.dec(LEFT + x)) P.bend_note(x);
    else P.next_note(x);
  }
};
// A slide or a vibrato: the frequency moves by its step every so many frames
P.bend_note = x => {
  if (!M[WAY + x] || !(P.dec(TICK + x) & 0x80)) return;
  const w = M[WAY + x] ^= 0x80, kind = w & 3;
  const f = M[FREQ_LO + x] | M[FREQ_HI + x] << 8, s = M[STEP_LO + x] | M[STEP_HI + x] << 8;
  const n = kind === 2 || (kind === 3 && (w & 0x80)) ? f - s : f + s;
  M[FREQ_LO + x] = n; M[FREQ_HI + x] = n >> 8;
  reg(0, M[FREQ_LO + x]); reg(1, M[FREQ_HI + x]);
  M[TICK + x] = M[EVERY + x];
};
P.next_note = x => {
  P.point(0x2F, T.tune_lo, T.tune_hi, x);
  const tune = P.ptr(0x2F);
  M[0x2B] = M[END + x];
  if (M[PLAYING + x]) {                            // let the note go first, for the time its third byte says
    const b = M[tune + M[AT + x] + 2];
    if (!(b & 0x80)) { M[LEFT + x] = M[T.note_lengths + (b & 7)]; M[PLAYING + x] = 0; P.release_voice(x); return; }
  }
  let y = M[AT + x] + 3 & 0xFF;
  if (y > M[0x2B]) y = 0;                          // round to the start of the tune
  M[AT + x] = y; M[0x2B] = y; M[PLAYING + x] = 1;
  const b = M[tune + y + 1], n = M[tune + y];
  M[LEFT + x] = M[T.note_lengths + (b & 7)];
  if (b & 8) return;                               // tied: the note before sounds on
  P.release_voice(x);
  if (!(b >> 4)) return;
  P.point(0x33, T.instrument_lo, T.instrument_hi, b >> 4);
  const ins = P.ptr(0x33), how = M[ins];
  M[STEP_HI + x] = how & 3;
  M[TICK + x] = M[EVERY + x] = how >> 2 & 0x0F;
  M[WAY + x] = how >> 6;
  M[STEP_LO + x] = M[ins + 1];
  for (const r of [6, 5, 3, 2]) reg(r, M[ins + r]);
  const oct = (n >> 4 & 7) ^ 7, f = (M[T.note_freq_lo + (n & 0x0F)] | M[T.note_freq_hi + (n & 0x0F)] << 8);
  M[0x26A] = f; M[0x26B] = f >> oct >> 8;
  M[0x29] = oct;
  M[FREQ_LO + x] = f >> oct; reg(0, M[FREQ_LO + x]);
  M[FREQ_HI + x] = M[0x26B]; reg(1, M[0x26B]);
  M[CONTROL + x] = M[ins + 4] | 1; reg(4, M[CONTROL + x]);
};
};
})(typeof window !== 'undefined' ? window : globalThis);
