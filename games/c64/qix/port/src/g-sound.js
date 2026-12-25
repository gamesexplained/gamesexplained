// The sound effects ($B800) and the player of the tunes ($E000, copied up from $4000). The player has
// its code three times, once for a voice; here it is once, with the three addresses of what each
// copy keeps in its own instructions.
(function (root) {
'use strict';
root.QixGroups.sound = function (P) {
  const M = P.M, io = P.io;
  const sid = (r, v) => io.write(0xD400 + r, v);
  P.sid_clear = () => { for (let x = 0x17; x >= 0; x--) { sid(x, 0); sid(0x18 + x, 0); } };

  // ---- for the main program
  P.play_sfx = a => {
    if (P.irq(0x8813) && ![5, 1, 2, 0, 9].includes(a)) return;
    M[0x8836] = 0;
    P.sfx_request(a);
  };
  P.sfx_request = a => P.store(P.irq(0xB895) & 0x80 ? 0xB895 : 0xB896, a);
  P.sound_off = function* () { yield* fade(8); };
  P.sound_off_quick = function* () { yield* fade(4); };
  const fade = function* (frames) {                 // the volume down from 10, a step every 8 frames or 4
    M[0x87E4] = frames; M[0x8812] = 0;
    if (!(M[0x8836] & 0x80)) {
      sid(0x18, 10);
      for (let v = 9; v >= 0; v--) {
        for (let x = M[0x87E4]; x; x--) yield { cp: 0x87F1, line: 252, after: true };
        sid(0x18, v);
      }
      for (let r = 0x1C; r >= 0; r--) sid(r, 0);
    }
    P.music_stop();
    P.play_sfx(0);
    M[0x8836] = 0x80;
  };
  P.music_stop = () => P.sfx_reset();               // $B800, whatever its name
  P.sfx_reset = () => {
    M.fill(0, 0xB812, 0xB821);
    for (const a of [0xB830, 0xB831, 0xB832]) M[a] = 0xFF;
    P.store(0xB895, 0xFF); P.store(0xB896, 0xFF);
    P.sid_clear();
  };

  // ---- the effects, a frame at a time
  P.sfx_update = () => {
    for (const a of [0xB895, 0xB896]) { const n = a === 0xB895 ? P.irq(a) : M[a]; if (!(n & 0x80)) { P.sfx_load(n); M[a] = 0xFF; } }
    for (let v = 2; v >= 0; v--) { M[0xF2] = v; P.sfx_voice(v); }
  };
  P.sfx_load = n => {
    M[0xF2] = M[0xBA4E + n]; M[0xF3] = M[0xBA5A + n];
    for (let p = P.word(0xF2); !(M[p] & 0x80); p += 3) { const v = M[p]; M[0xF4 + v] = M[p + 1]; M[0xF7 + v] = M[p + 2]; M[0xB81E + v] = 0xFF; M[0xB809 + v] = 1; }
  };
  P.sfx_voice = v => {
    if (!(M[0xB81E + v] & 0x80)) return;
    const r = 7 * v;
    let slide = M[0xB815 + v] !== 0;
    if (slide && M[0xB821 + v]) { M[0xB821 + v]--; slide = !M[0xB821 + v]; }
    if (slide) {
      let f = M[0xFA + v] | M[0xFD + v] << 8;
      const d = M[0xB82D + v];
      if (M[0xB81B + v]) { f += d; if (f > 0xFFFF) f = (f & 0xFF | M[0xFD + v] << 8) - d; } else f -= d;
      M[0xFA + v] = f; M[0xFD + v] = f >> 8;
      sid(r + 1, M[0xFD + v]); sid(r, M[0xFA + v]);
      M[0xB827 + v]--;
      if (!M[0xB827 + v] && M[0xB82A + v]) { M[0xB827 + v] = M[0xB82A + v] << 1; M[0xB81B + v] ^= 0xFF; }
    }
    M[0xB809 + v]--;
    if (M[0xB830 + v] === M[0xB809 + v] || !M[0xB812 + v]) { sid(r + 4, M[0xB80C + v] & 0xFE); M[0xB812 + v]++; }
    M[0xB812 + v]--;
    if (M[0xB809 + v]) return;
    M[0xF0] = M[0xF4 + v]; M[0xF1] = M[0xF7 + v];
    P.sfx_read(v);
  };
  P.sfx_read = v => {
    const r = 7 * v;
    for (;;) {
      const p = P.word(0xF0), b = M[p];
      if (!(b & 0x80)) {                            // a note, then its length
        M[0xB818 + v] = b;
        M[0xFA + v] = M[0xBA2E + b]; M[0xFD + v] = M[0xBA3E + b];
        sid(r + 1, M[0xFD + v]); sid(r, M[0xFA + v]);
        if (M[0xB815 + v]) { M[0xB821 + v] = M[0xB815 + v]; M[0xB81B + v] = M[0xB824 + v]; M[0xB827 + v] = M[0xB82A + v]; }
        M[0xB812 + v] = M[0xB80F + v];
        sid(r + 4, M[0xB80C + v] | 1);
        M[0xB809 + v] = M[p + 1];
        M[0xF4 + v] = p + 2; M[0xF7 + v] = p + 2 >> 8;
        return;
      }
      M[0xB967] = M[0xB9A0 + b]; M[0xB968] = M[0xB9A7 + b];
      let y = 1;
      switch (b) {
        case 0x80: M[0xB80F + v] = M[p + 1]; y = 2; break;
        case 0x81: do { sid(M[p + y], M[p + y + 1]); y += 2; } while (!(M[p + y] & 0x80)); y++; break;
        case 0x82: M[0xB81E + v]++; return;
        case 0x83: M[0xB80C + v] = M[p + 1]; sid(r + 4, M[p + 1]); y = 2; break;
        case 0x84: M[0xB815 + v] = M[p + 1]; M[0xB82D + v] = M[p + 2]; M[0xB82A + v] = M[p + 3]; M[0xB824 + v] = M[p + 4]; y = 5; break;
        case 0x85: M[0xB830 + v] = M[p + 1]; y = 2; break;
        case 0x86: M[0xF0] = M[p + 1]; M[0xF1] = M[p + 2]; continue;
        default: throw new Error('sound effect command ' + b);
      }
      P.setWord(0xF0, p + y);
    }
  };

  // ---- the tunes. The bytes a copy of the player changes in its own instructions:
  const VIBRATO = [0xE151, 0xE397, 0xE5DF], TRILL = [0xE18D, 0xE3D3, 0xE61B], PULSE = [0xE1EE, 0xE434, 0xE67C], PULSE0 = [0xE300, 0xE546, 0xE78E],
    PLAIN = [0xE29A, 0xE4E0, 0xE728], LENGTH = [0xE347, 0xE58F, 0xE7D7], CUTOFF = [0xE31E, 0xE566, 0xE7AE], STRIKE = [0xEC3B, 0xEC58, 0xEC75],
    JUMP = [0xE28B, 0xE4D1, 0xE719], LO = [0xECAB, 0xECC0, 0xECD5], HI = [0xECEA, 0xECFF, 0xED14];
  const START = [[0xEE6B, 0xEE76], [0xEE81, 0xEE8C], [0xEE97, 0xEEA2]];
  P.music_start = n => {
    START.forEach(([lo, hi], v) => { M[0xF0 + 2 * v] = M[lo + n]; M[0xF1 + 2 * v] = M[hi + n]; });
    M.fill(0, 0xE02A, 0xE051);
    for (let v = 0; v < 3; v++) {
      M[0xE057 + v] = M[0xE06C + v] = 0xFF;
      M[LENGTH[v]] = M[PLAIN[v]] = 0;
      M[0xE009 + v] = 1;
      M[0xE01C + 2 * v] = 3;
    }
    M[0xE7EB] = 0;
    M[0xE803] = 0; M[0xE80A] = 0x32; M[0xE823] = 4; M[0xE82A] = 0xCD;
    P.sid_clear();
  };
  P.music_halt = () => { M[0xE057] = M[0xE058] = M[0xE059] = 0; P.sid_clear(); };
  // a frame; what it returns is 0 once all three voices have ended
  P.music_frame = () => {
    M[0xE113]--;
    if (!M[0xE113] && M[0xE10D] === 0xA9) return M[0xE113] = 6;   // NTSC: one frame in six left out
    for (let v = 0; v < 3; v++) if (M[0xE057 + v] & 0x80) P.music_voice(v);
    P.filter_frame();
    return M[0xE057] | M[0xE058] | M[0xE059];
  };
  P.voice_set_freq = (v, n) => {
    M[0xE048 + v] = n;
    M[0xF6 + v] = M[0xEDA9 + n]; sid(7 * v, M[0xF6 + v]);
    M[0xF9 + v] = M[0xEE0A + n]; sid(7 * v + 1, M[0xF9 + v]);
  };
  P.music_voice = v => {
    const r = 7 * v;
    if (M[0xE069 + v]) {                            // the struck note's own pitch, after its first moment
      M[0xE069 + v]--;
      if (!M[0xE069 + v]) { sid(r, M[0xF6 + v]); sid(r + 1, M[0xF9 + v]); if (M[0xE018 + v]) sid(r + 4, M[0xE00C + v] | 1); }
    }
    if (M[0xE039 + v]) {
      let go = !M[0xE05A + v];
      if (!go) { M[0xE05A + v]--; go = !M[0xE05A + v]; }
      if (go) P.voice_vibrato(v);
    }
    let set = -1;
    if (M[0xE042 + v]) {
      M[0xE042 + v]--;
      if (!M[0xE042 + v]) {                         // a trill: up, then down again
        const up = M[TRILL[v]] ^= 0xFF;
        M[0xE042 + v] = M[(up ? 0xE03C : 0xE03F) + v];
        set = M[0xE048 + v] + (up ? M[0xE06F + v] : -M[0xE06F + v]) & 255;
      }
    }
    if (set < 0 && M[0xE045 + v]) {                 // a slide to the note, by steps
      const n = M[0xE048 + v], to = M[0xE04E + v], d = M[0xE045 + v];
      if (n < to) { set = n + d & 255; if (set >= to) set = to; } else if (n > to) { set = n - d & 255; if (set < to) set = to; }
    }
    if (set >= 0) P.voice_set_freq(v, set);
    if (!M[PULSE[v]] || M[PULSE[v]] & 0x80) P.voice_pwm(v);
    M[0xE009 + v]--;
    if (M[0xE06C + v] === M[0xE009 + v] || !M[0xE02A + v]) { sid(r + 4, M[0xE00C + v] & 0xFE); M[0xE02A + v]++; }
    M[0xE02A + v]--;
    if (!M[0xE009 + v]) P.voice_read(v);
  };
  P.voice_vibrato = v => {
    const y = M[VIBRATO[v]], d = M[0xE066 + v];
    let f = M[0xF6 + v] | M[0xF9 + v] << 8;
    if (y) { f += d; if (f > 0xFFFF) f = (f & 0xFF) - d; } else f -= d;
    M[0xF6 + v] = f; M[0xF9 + v] = f >> 8;
    sid(7 * v, M[0xF6 + v]); sid(7 * v + 1, M[0xF9 + v]);
    M[0xE060 + v]--;
    if (M[0xE060 + v] || !M[0xE063 + v]) return;
    M[0xE060 + v] = M[0xE063 + v] << 1;
    M[VIBRATO[v]] = ~y;
  };
  P.voice_pwm = v => {
    const at = 0xE01B + 2 * v, op = PULSE[v], d = M[0xE02D + v];
    let down = !M[op];
    for (;;) {
      if (down) {
        P.setWord(at, P.word(at) - d);
        if (!(M[at + 1] & 0x80) && (M[at + 1] || M[at] >= 0x64)) break;
        M[op]--; down = false;
        if (!(M[op] & 0x80)) return;
      } else {
        P.setWord(at, P.word(at) + d);
        if (M[at + 1] < 0x0F || (M[at + 1] === 0x0F && M[at] < 0x9B)) break;
        M[op]++; down = true;
      }
    }
    sid(7 * v + 2, M[at]); sid(7 * v + 3, M[at + 1]);
  };
  P.voice_read = v => {
    const ptr = 0xF0 + 2 * v;
    for (;;) {
      const p = P.word(ptr), b = M[p];
      if (b & 0x80) { if (P.music_command(v, b, p)) return; continue; }
      if (b) P.voice_note(v, b); else M[0xE02A + v] = M[0xE027 + v];
      let y = 1, n = M[LENGTH[v]];
      if (!n) n = M[p + y++];
      M[0xE009 + v] = n;
      P.setWord(ptr, p + y);
      return;
    }
  };
  P.voice_note = (v, b) => {
    const r = 7 * v;
    let raise = true;
    if (M[PLAIN[v]]) { M[PLAIN[v]]++; raise = M[PLAIN[v]] !== 0; }
    let n = raise ? b + M[0xE030 + v] & 255 : b;
    if (M[0xE045 + v]) { M[0xE04E + v] = n; n = M[0xE048 + v]; }
    P.voice_set_freq(v, n);
    M[0xE042 + v] = M[0xE03C + v];
    if (M[0xE039 + v]) { M[0xE05A + v] = M[0xE039 + v]; M[VIBRATO[v]] = M[0xE05D + v]; M[0xE060 + v] = M[0xE063 + v]; }
    M[TRILL[v]] = 0;
    M[0xE02A + v] = M[0xE027 + v];
    const pw = 0xE021 + 2 * v;
    if (P.word(pw)) { P.setWord(0xE01B + 2 * v, P.word(pw)); M[PULSE[v]] = M[PULSE0[v]]; }
    if (M[0xE056] === v && P.word(0xE053)) { P.setWord(0xE051, P.word(0xE053)); M[0xE7EB] = M[CUTOFF[v]]; }
    if (!M[0xE018 + v]) return;
    let c = M[0xE00C + v];
    if (M[0xE033 + v]) { M[0xE069 + v] = M[0xE033 + v]; sid(r, M[STRIKE[v]]); sid(r + 1, M[STRIKE[v] + 1]); c = M[0xE036 + v]; }
    sid(r + 4, c | 1);
  };
  // One command of a voice's stream, at p. True when the voice has ended
  P.music_command = (v, b, p) => {
    const ptr = 0xF0 + 2 * v, r = 7 * v, at = i => M[p + i & 0xFFFF], to = a => { P.setWord(ptr, a); return false; };
    M[JUMP[v]] = M[LO[v] + b]; M[JUMP[v] + 1] = M[HI[v] + b];
    switch (b) {
      case 0x80:                                    // the pulse width: its sweep, and where it begins
        M[0xE02D + v] = at(1); P.setWord(0xE021 + 2 * v, at(1 + 1) | at(3) << 8); P.setWord(0xE01B + 2 * v, at(2) | at(3) << 8);
        if (!(at(2) | at(3))) P.setWord(0xE01B + 2 * v, P.word(0xEA37 + 2 * v));
        return to(p + 4);
      case 0x81: M[0xE00F + v]--; return to(M[0xE00F + v] ? P.word(0xE012 + 2 * v) : p + 1);   // repeat
      case 0x82: M[0xE00F + v] = at(1); P.setWord(0xE012 + 2 * v, p + 2); return to(p + 2);
      case 0x83: M[0xE018 + v] = 1; M[0xE027 + v] = at(1); return to(p + 2);
      case 0x84: M[LENGTH[v]] = at(1); return to(p + 2);
      case 0x85: { let y = 1; do { sid(at(y), at(y + 1)); y += 2; } while (!(at(y) & 0x80)); return to(p + y + 1); }
      case 0x86: M[0xE057 + v]++; return true;
      case 0x87: return to(at(1) | at(2) << 8);
      case 0x88:                                    // the filter's sweep and its limits
        M[0xE055] = at(1); M[CUTOFF[v]] = at(2); M[0xE051] = M[0xE053] = at(3); M[0xE052] = M[0xE054] = at(4);
        M[0xE80A] = at(5); M[0xE803] = at(6); M[0xE82A] = at(7); M[0xE823] = at(8);
        return to(p + 9);
      case 0x89: M[0xE056] = v; return to(p + 1);
      case 0x8A: { const s = 0xEB69 + 6 * v + M[0xE04B + v]; M[s] = p + 3; M[s + 3] = p + 3 >> 8; M[0xE04B + v]++; return to(at(1) | at(2) << 8); }
      case 0x8B: { M[0xE04B + v]--; const s = 0xEB69 + 6 * v + M[0xE04B + v]; return to(M[s] | M[s + 3] << 8); }
      case 0x8C: M[0xE030 + v] = at(1); return to(p + 2);
      case 0x8D: sid(r + 4, at(1)); M[0xE00C + v] = at(1); M[PULSE0[v]] = M[PULSE[v]] = at(1) & 0x40 ? 0xFF : 1; return to(p + 2);
      case 0x8E: M[0xE039 + v] = at(1); M[0xE066 + v] = at(2); M[0xE063 + v] = at(3); M[0xE05D + v] = at(4); return to(p + 5);
      case 0x8F: M[0xE033 + v] = at(1); M[0xE036 + v] = at(2); M[STRIKE[v]] = at(3); M[STRIKE[v] + 1] = at(4); return to(p + 5);
      case 0x90: M[0xE06C + v] = at(1); return to(p + 2);
      case 0x91: M[0xE06F + v] = at(1); M[0xE03C + v] = at(2); M[0xE03F + v] = at(3); return to(p + 4);
      case 0x92: M[0xE045 + v] = at(1); return to(p + 2);
      case 0x93: M[PLAIN[v]]--; return to(p + 1);
      case 0x94: M[0xEA37 + 2 * v] = at(2); return to(p + 3);
      default: throw new Error('music command ' + b);
    }
  };
  P.filter_frame = () => {
    let down = !M[0xE7EB];
    for (;;) {
      if (down) {
        const n = M[0xE051] - M[0xE055];
        M[0xE051] = n;
        let turn = false;
        if (n < 0) { M[0xE052]--; turn = (M[0xE052] & 0x80) !== 0; }
        if (!turn && (M[0xE052] !== M[0xE803] || M[0xE051] >= M[0xE80A])) break;
        M[0xE7EB]--;
      }
      const n = M[0xE051] + M[0xE055];
      M[0xE051] = n;
      if (n > 255) M[0xE052]++;
      if (M[0xE052] < M[0xE823] || M[0xE051] < M[0xE82A]) break;
      M[0xE7EB]++; down = true;
    }
    sid(0x15, M[0xE051]);
    M[0xFC] = M[0xE051] >> 3;
    const h = M[0xE052];
    // LSR then three RORs, the bit that falls out going round
    let a = h >> 1, c = h & 1;
    for (let i = 0; i < 3; i++) { const o = a & 1; a = a >> 1 | c << 7; c = o; }
    sid(0x16, a | M[0xFC]);
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
