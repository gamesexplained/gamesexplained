// The sound: eighteen effects, the treasure room's tune player, both run from the raster interrupt,
// and the music player at $E000 (g-music.js), which the main program calls while a level's number shows.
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

root.GauntletMusic(P, N, 0x02);
};
})(typeof window !== 'undefined' ? window : globalThis);
