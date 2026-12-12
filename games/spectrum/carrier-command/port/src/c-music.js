// Bank 4's title music ($C000-$C63A, its tunes to $D096; the title loop $D0C0): three channels
// of the AY, played from a busy loop with the interrupts off while the loading picture shows,
// until a key or about 33 seconds.
(function (root) {
'use strict';
const G = root.CCGroups = root.CCGroups || {};

G.music = function (P) {
  const M = P.M, w = P.w, setw = P.setw;
  const def = (a, name, f) => P.def(a, name, f, 4);
  // the AY's data writes counted, for the time a tick takes (music_turn)
  let outs = 0;
  const data = v => { outs++; P.io.out(0xBFFD, v & 255); };
  const ay = (reg, v) => { P.io.out(0xFFFD, reg); data(v); };

  const TURN = 344, TICK = 1340;

  // title_music ($D0C0): the loading picture swapped onto the screen, a blue border, the tune's
  // tick every $50 turns of the loop ($C086, an operand), the loop's call made the time-out's
  // ($D098; $A028 turns, then 5 x 65,536), the tune played; then the screen swapped back.
  def(0xD0C0, 'title_music', function* () {
    P.swap_picture({});
    P.io.out(0xFE, 1);
    M[0xC086] = 0x50;
    setw(0xC018, 0xD098);
    setw(0xD0BC, 0xA028);
    setw(0xD0BE, 6);
    yield* P.music_play();
    P.io.out(0xFE, 0);
    P.swap_picture({});
    return {};
  });
  // music_play ($C000): the tune from its start ($C01C), a turn of the loop at a time until a
  // key is down (all the keyboard's rows read at once), then silent ($C04C).
  // A turn without a tick is 316 T-states, and 360 to 370 while the screen is drawn (the stack is
  // in contended memory): 344 on average over the whole tune on the 128.
  def(0xC000, 'music_play', function* () {
    P.music_start({});
    for (;;) {
      if ((~P.io.in(0x00FE)) & 0x1F) return P.music_silence({});
      if (w(0xC018) === 0xD098) {
        if (time_out()) return P.music_silence({});
      }
      const t = P.music_turn({}).tstates || 0;
      yield { tstates: TURN + t };
    }
  });
  // the time-out ($D098): the word at $D0BC counted down, and at 0 the word at $D0BE; when both
  // reach 0 the tune stops
  const time_out = () => {
    let a = (w(0xD0BC) - 1) & 0xFFFF;
    setw(0xD0BC, a);
    if (a) return false;
    a = (w(0xD0BE) - 1) & 0xFFFF;
    setw(0xD0BE, a);
    return !a;
  };
  // music_start ($C01C): each channel's place in its list of patterns set to the list's start
  // (the words at $C008, $C00A, $C00C), with nothing playing.
  def(0xC01C, 'music_start', () => {
    setw(0xC0EA, w(0xC008)); setw(0xC0EE, w(0xC008));
    setw(0xC1C6, w(0xC00A)); setw(0xC1C4, w(0xC00A));
    setw(0xC2F6, w(0xC00C)); setw(0xC2F4, w(0xC00C));
    for (const a of [0xC0E9, 0xC1C0, 0xC2F0, 0xC0F0, 0xC1C1, 0xC2F1]) M[a] = 0;
    return { a: 0, hl: w(0xC00C) };
  });
  // music_silence ($C04C): the three channels' volumes (registers 9, 10, 8) to 0.
  def(0xC04C, 'music_silence', () => { ay(9, 0); ay(10, 0); ay(8, 0); return { a: 0, bc: 0xBFFD }; });

  // music_turn ($C074): one turn: the countdown at $C084 to the next tick (from the operand at
  // $C086); at a tick each channel on ($C005-$C007) moves on. Returns the extra T-states a tick
  // took, for the loop's pace: measured over the whole title tune on the 128 (4,607 ticks), a tick's
  // turn is 1,340 T-states and 140 for each value written to the AY, which gives the tune's length
  // (1,878 frames) to within a frame.
  def(0xC074, 'music_turn', () => {
    const n = (M[0xC084] - 1) & 255;
    if (n) { M[0xC084] = n; return { tstates: 0 }; }
    M[0xC084] = M[0xC086];
    outs = 0;
    if (M[0xC005] === 1) channel_a();
    if (M[0xC006] === 1) channel(B);
    if (M[0xC007] === 1) channel(C);
    return { tstates: TICK + 140 * outs - TURN };
  });
  // pattern ($C1B4, $C1B7): the word at HL (the patterns' table, $C7D2) + 2A.
  const word_at = (hl, a) => w((hl + ((a * 2) & 255)) & 0xFFFF);
  def(0xC1B4, 'pattern_at', r => ({ de: word_at(0xC7D2, r.a), hl: (0xC7D2 + ((r.a * 2) & 255) + 1) & 0xFFFF }));
  // ay_list ($C1F4): AY registers from a list at HL: the mixer (register 7) first, its bits for
  // this channel (the mask at $C1DB) taken from the list's value and the rest from the copy at
  // $C1DC; then register and value pairs to $FF. HL is left on the $FF.
  def(0xC1F4, 'ay_list', r => {
    let hl = r.hl;
    P.io.out(0xFFFD, M[hl]);
    hl = (hl + 1) & 0xFFFF;
    const a = (M[0xC1DB] & M[0xC1DC]) | M[hl];
    M[0xC1DC] = a;
    data(a);
    for (;;) {
      hl = (hl + 1) & 0xFFFF;
      if (M[hl] === 0xFF) return { hl, a: 0xFF, zf: true };
      P.io.out(0xFFFD, M[hl]);
      hl = (hl + 1) & 0xFFFF;
      data(M[hl]);
    }
  });
  // channel A ($C08A): patterns of (a list of AY registers, a length); its order list at
  // ($C0EA), from ($C0EE) again at its end ($FF).
  const channel_a = () => {
    M[0xC1DB] = 0x36;
    for (;;) {
      if (!M[0xC0E9]) {
        for (;;) {
          const hl = (w(0xC0EA) + 1) & 0xFFFF;
          setw(0xC0EA, hl);
          if (M[hl] !== 0xFF) { setw(0xC0EC, word_at(0xC7D2, M[hl])); M[0xC0E9] = 1; break; }
          setw(0xC0EA, w(0xC0EE));
        }
      }
      if (M[0xC0F0]) { M[0xC0F0]--; return; }
      const at = (w(0xC0EC) + 1) & 0xFFFF;
      const de = (at + 1) & 0xFFFF;
      if (M[de] === 0xFF) { M[0xC0E9] = 0; continue; }
      P.ay_list({ hl: M[at] | M[de] << 8 });
      const d = (de + 1) & 0xFFFF;
      setw(0xC0EC, d);
      M[0xC0F0] = M[d];
      return;
    }
  };
  // Channels B ($C0F1, its state at $C1C0-$C1DB, AY registers 2, 3 and 9) and C ($C234, at
  // $C2F0-$C30A, registers 4, 5 and 10), the same code twice: an order list of patterns ($C9
  // then an instrument from the table at $CEFA: its AY list and its volume envelope); a pattern's
  // notes are a pitch (two bytes) and a length, or $FE and a length for a rest, $FF its end; a 0
  // before a pitch brings commands: $FE a slide (its way, step and end), $FB a vibrato (depth,
  // rate, delay), $F8 vibrato off, $F9 octave jumps on, $F7 off, any other a new envelope. Each
  // tick the envelope's next volume ($FF holds it), and on a note's later ticks its effects.
  const B = { on: 0xC1C0, len: 0xC1C1, note: 0xC1C2, start: 0xC1C4, order: 0xC1C6, env0: 0xC1C8, env: 0xC1CA,
    pitch: 0xC1CC, slide: 0xC1CE, target: 0xC1CF, step: 0xC1D1, vib: 0xC1D3, depth: 0xC1D4, rate: 0xC1D6,
    rate0: 0xC1D7, delay: 0xC1D8, delay0: 0xC1D9, oct: 0xC1DA, dirty: 0xC3FC, mask: 0x2D, regs: [2, 3, 9], log: null };
  const C = { on: 0xC2F0, len: 0xC2F1, note: 0xC2F2, start: 0xC2F4, order: 0xC2F6, env0: 0xC2F8, env: 0xC2FA,
    pitch: 0xC2FC, slide: 0xC2FE, target: 0xC2FF, step: 0xC301, vib: 0xC303, depth: 0xC304, rate: 0xC306,
    rate0: 0xC307, delay: 0xC308, delay0: 0xC309, oct: 0xC30A, dirty: 0xC582, mask: 0x1B, regs: [4, 5, 10], log: 0xD097 };
  const channel = ch => {
    M[0xC1DB] = ch.mask;
    for (;;) {
      if (!M[ch.on]) next_pattern(ch);
      if (M[ch.len]) { M[ch.len]--; effects(ch); break; }
      let hl = w(ch.note);
      M[ch.slide] = 0;
      if (M[ch.vib]) { M[ch.vib] = 4; M[ch.delay] = M[ch.delay0]; }
      if (M[hl] === 0xFF) { M[ch.on] = 0; continue; }
      if (M[hl] !== 0xFE) {
        P.io.out(0xFFFD, ch.regs[0]);
        let a = M[hl];
        while (!a) { const q = command(ch, hl); hl = q.hl; a = q.a; }
        data(a);
        M[ch.pitch] = a;
        hl = (hl + 1) & 0xFFFF;
        P.io.out(0xFFFD, ch.regs[1]);
        M[ch.pitch + 1] = M[hl];
        data(M[hl]);
      }
      hl = (hl + 1) & 0xFFFF;
      M[ch.len] = M[hl];
      setw(ch.note, (hl + 2) & 0xFFFF);
      setw(ch.env, w(ch.env0));
      M[ch.on] = 1;
      break;
    }
    const hl = w(ch.env);
    P.io.out(0xFFFD, ch.regs[2]);
    if (M[hl] === 0xFF) return;
    data(M[hl]);
    setw(ch.env, (hl + 1) & 0xFFFF);
  };
  const next_pattern = ch => {
    let hl = (w(ch.order) + 1) & 0xFFFF;
    if (M[hl] === 0xFF) { setw(ch.order, w(ch.start)); hl = (w(ch.order) + 1) & 0xFFFF; }
    if (M[hl] === 0xC9) {
      hl = (hl + 1) & 0xFFFF;
      const q = P.ay_list({ hl: word_at(0xCEFA, M[hl]) });
      const env = (q.hl + 1) & 0xFFFF;
      setw(ch.env0, env); setw(ch.env, env);
      hl = (hl + 1) & 0xFFFF;
    }
    setw(ch.order, hl);
    setw(ch.note, word_at(0xC7D2, M[hl]));
  };
  // a command ($C337, $C4B9): HL on the 0 before it; gives the byte after it and HL there
  const command = (ch, hl) => {
    hl = (hl + 1) & 0xFFFF;
    const a = M[hl];
    if (ch.log) M[ch.log] = a;
    const next = () => { hl = (hl + 1) & 0xFFFF; return { hl, a: M[hl] }; };
    const word = () => { const v = M[(hl + 1) & 0xFFFF] | M[(hl + 2) & 0xFFFF] << 8; hl = (hl + 2) & 0xFFFF; return v; };
    if (a === 0xFE) {
      hl = (hl + 1) & 0xFFFF; M[ch.slide] = M[hl];
      setw(ch.step, word()); setw(ch.target, word());
      return next();
    }
    if (a === 0xFB) {
      M[ch.vib] = 4;
      setw(ch.depth, word());
      hl = (hl + 1) & 0xFFFF; M[ch.rate0] = M[ch.rate] = M[hl];
      hl = (hl + 1) & 0xFFFF; M[ch.delay] = M[ch.delay0] = M[hl];
      return next();
    }
    if (a === 0xF9) { M[ch.oct] = 4; return next(); }
    if (a === 0xF8) { M[ch.vib] = 0; return next(); }
    if (a === 0xF7) { M[ch.oct] = 0; return next(); }
    setw(ch.env0, word());
    return next();
  };
  // a note's later ticks ($C3B0, $C536): the slide towards its end (which stops it without
  // reaching it), else the octave jumps (down twice, up twice), else the vibrato after its
  // delay (down twice, up twice by the depth); the pitch written when it changed.
  const effects = ch => {
    M[ch.dirty] = 0;
    let done = false;
    const mode = M[ch.slide];
    if (mode) {
      const hl = w(ch.pitch), de = w(ch.target);
      if (mode === 1 ? hl >= de : hl < de) {
        setw(ch.pitch, mode === 1 ? (hl - w(ch.step)) & 0xFFFF : (hl + w(ch.step)) & 0xFFFF);
        M[ch.dirty] = 1;
        vibrato(ch);
        done = true;
      } else { M[ch.slide] = 0; M[ch.dirty] = 1; }
    }
    if (!done) {
      const a = M[ch.oct];
      if (!a) vibrato(ch);
      else {
        let hl = w(ch.pitch), n;
        if (a < 3) { hl >>= 1; n = a + 1; } else { hl = (hl * 2) & 0xFFFF; n = a + 1; if (n === 5) n = 1; }
        setw(ch.pitch, hl); M[ch.oct] = n; M[ch.dirty] = 1;
      }
    }
    if (M[ch.dirty] === 1) {
      const hl = w(ch.pitch);
      ay(ch.regs[0], hl & 255);
      ay(ch.regs[1], hl >> 8);
    }
  };
  const vibrato = ch => {
    const e = M[ch.vib];
    if (!e) return;
    if (M[ch.delay]) { M[ch.delay]--; return; }
    M[ch.rate] = (M[ch.rate] - 1) & 255;
    if (M[ch.rate]) return;
    M[ch.rate] = M[ch.rate0];
    let hl = w(ch.pitch), a;
    const de = w(ch.depth);
    if (e < 3) { hl = (hl - de) & 0xFFFF; a = e + 1; } else { hl = (hl + de) & 0xFFFF; a = e + 1; if (a === 5) a = 1; }
    setw(ch.pitch, hl);
    M[ch.vib] = a;
    M[ch.dirty] = 1;
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
