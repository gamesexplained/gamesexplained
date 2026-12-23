// The sound: the effects the game asks for, the player of sound effects and the player of music.
// This is all the main program does, once a frame.
(function (root) {
'use strict';
root.DeltaGroups = root.DeltaGroups || {};
root.DeltaGroups.sound = function (P) {
const V = root.DeltaVars, { M, io, irqByte, store } = P;
const sid = (r, v) => io.sidWrite(r, v & 255), Q = V.SFX_QUEUE, FREQ = 0xC226;
P.main = function* () {
  P.game_entry();
  P.cli();
  for (;;) {
    yield { cp: 0x17D0, line: 0xE4 };
    P.sfx_queue_service();
    yield { cp: 0x17DA, line: 0x100 };
  }
};
// ---- what the game asks for, from inside the interrupt
P.set_tune_request = a => { M[V.TUNE] = a; for (let x = 0; x < 3; x++) P.sfx_stop(x); return P.sfx_queue_clear(); };
P.sfx_stop = x => { const y = M[0x0548 + x]; M[V.SFX + x] = 0xFF; sid(4 + y, 0); sid(5 + y, 0); sid(6 + y, 0); };
P.sfx_queue_clear = () => { M[Q] = 0; M[Q + 1] = 0; P.fill(Q + 5, Q + 9, 0); };
P.sfx_laser = () => { M[Q] = 0x46; return P.ship_fire_extra(); };
P.sfx_extra = () => { M[Q] = 0x44; return P.double_laser_fire(); };
P.sfx_double = () => { M[Q] = 0x43; return P.play_frame_tail(); };
P.sfx_buy = x => { M[Q + 8] = 0x4A; return P.set_12c0_if_7(x); };
P.set_12c0_if_7 = x => { if (x === 7) M[V.SHIELD_LEFT] = 3; };
P.sfx_extra_life = () => { M[Q + 8] = 0x49; };
P.credit_lose = y => { M[V.CREDITS] = y; M[Q + 8] = 0x47; return P.wave_spawn_free_slot(); };
P.sfx_enemy_fire = () => { M[Q + 9] = 0x51; };
P.sfx_death = () => { M[Q + 7] = 1; return P.draw_lives(); };

// ---- the main program's side
P.sfx_queue_service = () => {
  const effects = irqByte(V.EFFECTS), tune = irqByte(V.TUNE);
  // tune 1, the one of play, gives way to the effects
  if (effects && tune === 1) return P.sfx_queue_play();
  if (tune) { P.set_tune(tune - 1); store(V.TUNE, 0); }
  return P.music_play();
};
P.sfx_queue_play = () => {
  let a = irqByte(Q);
  if (a) { store(V.SFX, a); store(Q, 0); }
  a = irqByte(Q + 9);
  if (a) { store(V.SFX + 1, a); store(Q + 9, 0); }
  let x = 7;
  while (x && !irqByte(V.SHOT + x)) x--;
  if (x) {                                                     // an enemy was shot
    const left = irqByte(V.HITS_LEFT + x);
    let e = left === 0xFF ? 0x50 : 0x4B;
    if (!left) { let y = irqByte(Q + 5) + 1; if (y === 3) y = 0; store(Q + 5, y); e = M[Q + 2 + y]; }
    let voice = 0;
    if (irqByte(Q + 1)) { if (irqByte(V.SFX + 1) !== 0xFF) voice = 1; else store(Q + 1, 0); }
    if (!voice) {
      if (irqByte(V.SFX + 2) === 0xFF) voice = 1;
      else { voice = irqByte(Q + 6) ^ 1; store(Q + 6, voice); }
    }
    store(V.SFX + 1 + voice, e);
  }
  a = irqByte(Q + 8);
  if (a) { store(V.SFX + 1, a); store(Q + 8, 0); store(Q + 1, 1); }
  if (irqByte(Q + 7)) { store(V.SFX, 0x45); store(V.SFX + 1, 0x4B); store(V.SFX + 1, 0x52); store(Q + 7, irqByte(Q + 7) - 1); }
  return P.sfx_play_frame();
};
// An effect's variables are three bytes each, one a voice, from $054E
const S = { LO: 0x054E, HI: 0x0551, BASE_LO: 0x0554, BASE_HI: 0x0557, ACC_LO: 0x055A, ACC_HI: 0x055D, STEP_LO: 0x0560, STEP_HI: 0x0563, FLAGS: 0x0566, PERIOD: 0x0569,
  WAVE_A: 0x056C, ATTACK: 0x056F, AT: 0x0572, ATTACK_LEFT: 0x0575, LEFT: 0x0578, WAVE_B: 0x057B, LENGTH: 0x057E, WAVE: 0x0581, SCRIPT: 0x0584, TICK: 0x0587 };
P.sfx_play_frame = () => {
  M[0x054C]++;
  sid(0x18, 0x1F);
  for (let x = 2; x >= 0; x--) {
    M[0x054D] = x; M[0x054B] = M[0x0548 + x];
    const a = irqByte(V.SFX + x);
    if (a & 0x80) continue;
    if (a & 0x40) P.sfx_start(x, M[0x054B]); else P.sfx_voice(x, M[0x054B]);
  }
};
P.sfx_voice = (x, y) => {
  M[S.TICK + x]--;
  if (M[S.TICK + x] & 0x80) {
    M[S.TICK + x] = M[S.PERIOD + x]; M[S.LEFT + x]--;
    const n = M[S.SCRIPT + x], at = M[0x058B + n] | M[0x0593 + n] << 8;
    P.setWord(0x044F, at);
    let c;
    for (;;) {                                                 // a script: 1 up, 2 down, $80 back to its note, $FF again
      c = M[at + M[S.AT + x]];
      if (c === 0xFF) { M[S.AT + x] = 0; continue; }
      M[S.AT + x]++;
      if (!(c & 0x80)) break;
      M[S.LO + x] = M[S.BASE_LO + x]; M[S.HI + x] = M[S.BASE_HI + x];
    }
    if (c === 1 || c === 2) {
      const f = M[S.LO + x] | M[S.HI + x] << 8, d = M[S.STEP_LO + x] | M[S.STEP_HI + x] << 8, to = c === 1 ? f + d : f - d;
      M[S.LO + x] = to; sid(y, to); M[S.HI + x] = to >> 8; sid(1 + y, to >> 8);
    }
    const d = (M[S.STEP_LO + x] | M[S.STEP_HI + x] << 8) + (M[S.ACC_LO + x] | M[S.ACC_HI + x] << 8);
    M[S.STEP_LO + x] = d; M[S.STEP_HI + x] = d >> 8;
  }
  if (M[S.FLAGS + x] & 0x80) M[S.WAVE + x] = M[0x054C] & 1 ? M[S.WAVE_A + x] : M[S.WAVE_B + x];
  if (M[S.FLAGS + x] & 0x40) {
    if (M[S.ATTACK_LEFT + x]) { M[S.ATTACK_LEFT + x]--; M[S.WAVE + x] = M[S.ATTACK + x]; } else { M[S.FLAGS + x] &= 0xBF; M[S.WAVE + x] = M[S.WAVE_B + x]; }
  }
  if (!M[S.LEFT + x]) { sid(4 + y, 0); store(V.SFX + x, 0xFF); return; }
  sid(4 + y, M[S.LENGTH + x] >> 1 >= M[S.LEFT + x] ? M[S.WAVE + x] & 0xFE : M[S.WAVE + x]);
};
P.sfx_start = (x, y) => {
  M[S.AT + x] = 0; sid(0x17, 0); M[S.TICK + x] = 0; sid(4 + y, 0); sid(6 + y, 0);
  const n = irqByte(V.SFX + x) & 0x1F, i = n << 3 & 255, a = 0x0668 + i, b = 0x0710 + i;
  store(V.SFX + x, n);
  M[S.STEP_LO + x] = M[a]; M[S.STEP_HI + x] = M[a + 1]; M[S.ACC_LO + x] = M[b + 5]; M[S.ACC_HI + x] = M[b + 6];
  M[S.FLAGS + x] = M[b]; M[S.PERIOD + x] = M[b] & 15; M[S.WAVE_A + x] = M[b + 1]; M[S.ATTACK + x] = M[b + 2];
  M[S.SCRIPT + x] = M[b + 3] >> 4; M[S.ATTACK_LEFT + x] = M[b + 3] & 15; M[S.LEFT + x] = M[b + 4]; M[S.LENGTH + x] = M[b + 4]; M[S.WAVE_B + x] = M[a + 4];
  const f = FREQ + (M[a + 7] << 1 & 255);
  M[S.LO + x] = M[S.BASE_LO + x] = M[f]; M[S.HI + x] = M[S.BASE_HI + x] = M[f + 1];
  for (let r = 0; r < 7; r++) sid(y + r, M[a + r]);
  M[0x058A] = 0xFF;
};

// ---- the music, a driver in Rob Hubbard's manner: three tracks of patterns of notes, and for each
// note an instrument, whose record says how its pitch, pulse and filter move. Three bytes each again
const T = { TRACK: 0xC2EC, AT: 0xC2EF, TICKS: 0xC2F2, LENGTH: 0xC2F5, WAVE: 0xC2F8, NOTE: 0xC2FB, INSTR: 0xC2FE, GATE: 0xC301, PULSE_UP: 0xC30D, HI: 0xC32F, LO: 0xC332, SLIDE: 0xC335, SLIDING: 0xC338,
  PULSE_LO: 0xC33F, PULSE_HI: 0xC342, FIRST: 0xC345, FRAMES: 0xC348, CUTOFF: 0xC34B, SWEEP: 0xC34E, FILTER_TICK: 0xC351, REPEAT: 0xC354, VIB_AT: 0xBDDB, VIB_DEPTH: 0xBDDE, VIB_BACK: 0xBDE1 };
const I = 0xC38E, J = 0xC43E;                                  // the instruments' records, in two parts of eight bytes
P.set_tune = a => {
  M[0xC32B] = M[0xC311 + a]; M[0xBE3E] = M[0xC31E + a]; M[0xC306] = a << 1;
  for (let y = 0; y < 6; y++) M[0xC4EE + y] = M[0xC4F4 + 6 * a + y];
  sid(0x17, 0); M[0xC32E] = 0x40;
};
P.music_stop = () => { M[0xC32E] = 0xC0; };
P.music_play = () => {
  sid(0x18, 0x1F);
  const c = M[0xC32E];
  if (c & 0x80) { if (c & 0x40) { for (let x = 2; x >= 0; x--) sid(4 + M[0xC2E8 + x], 0); M[0xC32E] = 0x80; } return; }
  if (c & 0x40) return P.music_begin();
  if (--M[0xC32C] & 0x80) M[0xC32C] = M[0xBE3E];               // every so many frames the beat stands still
  else if (--M[0xC310] & 0x80) M[0xC310] = M[0xC32B];
  for (let x = 2; x >= 0; x--) {
    M[0xC2EB] = M[0xC2E8 + x];
    if (M[0xC32C] && M[0xC310] === M[0xC32B]) {
      M[0xA6] = M[0xC4EE + x]; M[0xA7] = M[0xC4F1 + x];
      if (--M[T.TICKS + x] & 0x80) { if (P.music_note(x)) return; P.music_out(x); continue; }
      if (!(M[T.LENGTH + x] & 0x20) && !M[T.TICKS + x]) M[T.GATE + x] = 0xFE;
    }
    P.music_bend(x); P.music_out(x);
  }
};
P.music_begin = () => {
  for (let x = 2; x >= 0; x--) {
    const y = M[0xC2E8 + x];
    sid(4 + y, 0); sid(6 + y, 0);
    for (const t of [T.TRACK, T.AT, T.CUTOFF, T.TICKS, T.WAVE]) M[t + x] = 0;
    M[T.REPEAT + x] = 1; M[T.INSTR + x] = 5;
  }
  M[0xC32E] = 5;
};
// the next note of voice x: true when the tune has come to its end
P.music_note = x => {
  let a;
  while ((a = M[P.word(0xA6) + M[T.TRACK + x]]) === 0xFF) { M[T.TICKS + x] = 0; M[T.TRACK + x] = 0; M[T.AT + x] = 0; M[T.REPEAT + x] = 1; }
  if (a === 0xFE) { P.music_stop(); return true; }
  M[0xA8] = M[0xC542 + a]; M[0xA9] = M[0xC5AF + a];
  const p = P.word(0xA8), note = k => { M[T.LO + x] = M[FREQ + k]; M[T.HI + x] = M[FREQ + 1 + k]; };
  let y = M[T.AT + x];
  M[T.FRAMES + x] = 0; M[T.SWEEP + x] = 0; M[T.GATE + x] = 0xFF;
  const b = M[p + y];
  M[T.LENGTH + x] = b; M[0xC304] = b; M[T.TICKS + x] = b & 0x1F;
  if ((b & 0x60) !== 0x60) {
    M[T.SLIDING + x] = 0;
    if (b & 0x40) M[T.GATE + x]--;                             // a rest
    else {
      M[T.AT + x]++;
      if (b & 0x80) {                                          // an instrument, or a slide and its speed
        const c = M[p + ++y];
        if (c & 0x80) { M[T.SLIDING + x] = c; M[T.SLIDE + x] = M[p + ++y]; M[T.AT + x]++; } else M[T.INSTR + x] = c;
        M[T.AT + x]++;
      }
      const c = M[p + ++y];
      M[0xC33D] = c; M[T.NOTE + x] = c & 0x7F;
      note(c << 1 & 255);
    }
    P.music_instrument(x);
  }
  y = ++M[T.AT + x];
  if (M[p + y] === 0xFF) {
    M[T.AT + x] = 0;
    if (--M[T.REPEAT + x] === 0) {
      const n = M[P.word(0xA6) + ++M[T.TRACK + x]];
      if (!(n & 0x80)) { M[T.REPEAT + x] = n; M[T.TRACK + x]++; }
    }
  }
  return false;
};
P.music_instrument = x => {
  const y = M[0xC2EB], i = I + (M[T.INSTR + x] << 3 & 255), j = i - I + J;
  M[0xC306] = x; M[0xC307] = M[i + 2];
  if (!(M[0xC33D] & 0x80)) {
    sid(2 + y, M[i]); sid(3 + y, M[i + 1]); sid(5 + y, M[i + 3]); sid(6 + y, M[i + 4]);
    M[T.PULSE_UP + x] = 0; M[0xC30A + x] = 0; M[T.FIRST + x] = M[j + 3]; M[T.PULSE_HI + x] = M[i + 1]; M[T.PULSE_LO + x] = M[i];
  }
  M[T.WAVE + x] = M[0xC307];
};
P.music_out = x => {
  const y = M[0xC2EB];
  sid(4 + y, M[T.WAVE + x] & M[T.GATE + x]); sid(1 + y, M[T.HI + x]); sid(y, M[T.LO + x]);
  M[T.FRAMES + x]++;
};
P.music_bend = x => {
  const i8 = M[T.INSTR + x] << 3 & 255, i = I + i8, j = J + i8, y = M[0xC2EB];
  const pitch = n => { const f = FREQ + (n << 1 & 255); M[T.LO + x] = M[f]; M[T.HI + x] = M[f + 1]; };
  M[0xC32D] = i8; M[0xC33B] = M[i + 7]; M[0xC309] = M[i + 6];
  if (M[i + 5]) P.music_vibrato(x, M[i + 5]);
  const speed = M[0xC309];
  if (speed) {                                                 // the pulse goes up and down between two widths
    M[0xC0BF] = M[j + 5] & 15; M[0xC0A5] = M[j + 5] >> 4;
    const back = M[T.PULSE_UP + x], w = (M[T.PULSE_LO + x] | M[T.PULSE_HI + x] << 8) + (back ? -speed : speed) & 0xFFFF, hi = w >> 8 & 15;
    if (!back) { if (hi === M[0xC0A5]) M[T.PULSE_UP + x]++; } else if (hi === M[0xC0BF]) M[T.PULSE_UP + x]--;
    M[T.PULSE_HI + x] = hi; sid(3 + y, hi); M[T.PULSE_LO + x] = w; sid(2 + y, w);
  }
  const slide = M[T.SLIDING + x];
  if (slide) {
    const f = M[T.LO + x] | M[T.HI + x] << 8, d = M[T.SLIDE + x] | (slide & 0x3F) << 8;
    M[slide >= 0xBF ? 0xC0F2 : 0xC10C] = slide & 0x3F;
    const to = slide >= 0xBF ? f - d : f + d;
    M[T.LO + x] = to; M[T.HI + x] = to >> 8;
  }
  const fx = M[0xC33B];
  if (fx & 1 && M[T.HI + x] && M[T.TICKS + x]) {               // a drum: noise on its first frame, then the pitch falls
    if (((M[T.LENGTH + x] & 0x1F) - 1 & 255) < M[T.TICKS + x]) M[T.WAVE + x] = 0x80;
    else { M[T.HI + x]--; M[T.GATE + x] = 0xFE; }
  }
  const odd = M[T.FRAMES + x] & 1;
  if (fx & 2) M[T.WAVE + x] = odd ? M[i + 2] : M[j + 2];
  if (fx & 4) { if (M[T.FIRST + x]) { M[T.FIRST + x]--; M[T.WAVE + x] = M[j + 1]; } else M[T.WAVE + x] = M[i + 2]; }
  if (fx & 8) pitch(odd ? M[T.NOTE + x] : M[j + 4]);
  if (fx & 0x20) {
    const s = M[T.SWEEP + x] + M[j + 7];
    M[T.SWEEP + x] = s; sid(0x16, (s & 255) + M[T.CUTOFF + x] + (s >> 8)); sid(0x17, M[j + 6]);
  }
  if (fx & 0x40) {
    if (M[T.FIRST + x]) { M[T.FIRST + x]--; pitch(M[j]); } else if (!M[i + 5]) pitch(M[T.NOTE + x]);
  }
  if (fx & 0x80 && --M[T.FILTER_TICK + x] & 0x80) { M[T.FILTER_TICK + x] = M[j]; M[T.CUTOFF + x] += M[j + 1]; }
};
// the pitch goes up and down round the note by a part of the step from the note below
P.music_vibrato = (x, v) => {
  M[T.VIB_DEPTH + x] = v >> 3 & 15; M[0xC308] = v & 7;
  let up = true;
  if (M[T.VIB_BACK + x] & 0x80) { up = false; if (--M[T.VIB_AT + x] === 0 && ++M[T.VIB_BACK + x] & 0x80) up = true; }
  if (up) {
    M[T.VIB_AT + x]++;
    if (M[T.VIB_DEPTH + x] < M[T.VIB_AT + x]) { M[T.VIB_AT + x] = M[T.VIB_DEPTH + x]; M[T.VIB_BACK + x]--; M[T.VIB_AT + x]--; }
  }
  if (M[T.SLIDING + x]) return;
  const k = M[T.NOTE + x] << 1 & 255, word = a => M[a] | M[a + 1] << 8;
  const step = (word(FREQ + k) - word(FREQ - 2 + k) & 0xFFFF) >> (v & 7);
  M[0xC308] = 0xFF; M[0xA7] = step; M[0xA6] = step >> 8;
  let f = word(FREQ + k) - (M[T.VIB_DEPTH + x] >> 1) * step & 0xFFFF;
  if ((M[T.LENGTH + x] & 0x1F) >= 3) { f = f + M[T.VIB_AT + x] * step & 0xFFFF; M[T.LO + x] = f; M[T.HI + x] = f >> 8; }
  M[0xA8] = f; M[0xA9] = f >> 8;
};
};
})(typeof window !== 'undefined' ? window : globalThis);
