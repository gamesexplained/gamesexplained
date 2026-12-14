// The 128's sound driver in bank 4 ($C000-$C4B7, $D0DA-$D3CF): three tune channels read their
// patterns and note lists, each note sounding on one of the AY's three channels through an
// instrument (an envelope of attack, decay, sustain and release, a pitch sweep, tone, noise or
// the AY's own envelope), with arpeggios and slides; an effect takes the first AY channel over.
// And the story pages bank 4 also holds, shown before each game ($D3D0-$D4CA, $D863-$D8A2).
//
// The tune channels' records (IY: $C03F, $C060, $C081, $21 bytes): +0 the channel's slice of the
// instrument map at $C0A2, +1 the pattern's place, +3 the note list's start, +5 its place, +7 the
// instrument, +9 the note list's repeats, +A the transposition, +B next item due, +C the note's
// frames left, +D playing, +E the note, +F the arpeggio, +10-+14 the arpeggio's place and counts
// (+14 its flags), +15-+1F the slide (on, delay, steps, interval; then its state, counts, step and
// whole distance), +20 the noise override's flag.
// The AY channels' records (IX: $D09D, $D0B1, $D0C5, $14 bytes): +0 the mixer's tone bit, +1 its
// noise bit, +2 both bits off, +3 the pitch, +5 the volume, +6 the length, +7 the sweep's delay,
// +8 its count, +9 its offset, +B its step, +D the envelope's stage (an address), +F the
// instrument, +11 the instrument's flags (bit 7: an effect's), +12 the slide's offset. $D09C the
// mixer's value.
(function (root) {
'use strict';
(root.SBGroups = root.SBGroups || {}).sound = P => {
  const M = P.M;
  const w = a => M[a] | M[(a + 1) & 0xFFFF] << 8;
  const setw = (a, v) => { M[a] = v & 255; M[(a + 1) & 0xFFFF] = (v >> 8) & 255; };
  const ay = (reg, v) => { P.io.out(0xFFFD, reg); P.io.out(0xBFFD, v & 255); };
  const CHANNELS = [[0xC03F, 0xD09D], [0xC060, 0xD0B1], [0xC081, 0xD0C5]];
  const pitchOf = n => w((0xD016 + ((n * 2) & 255)) & 0xFFFF);

  // start_tune ($C0D7): tune A: the AY silenced (silence), the three channels' patterns from the
  // table at $CCF1 (six bytes a tune), their state set, the instrument map ($C0A2: 0, 10, 20...
  // three times over), each channel's instrument the first ($CED4), and the tune playing ($C006).
  P.def(0xC0D7, 'start_tune', r => {
    P.silence({});
    const t = (0xCCF1 + ((r.a * 6) & 255)) & 0xFFFF;
    CHANNELS.forEach(([y], k) => {
      setw(y + 1, w(t + 2 * k));
      for (const o of [0x0A, 0x0F, 0x15, 0x19, 0x20]) M[y + o] = 0;
      M[y + 0x0B] = 0xFF; M[y + 0x09] = 1; M[y + 0x0C] = 1;
      setw(y + 7, 0xCED4); M[y + 0x0D] = 0xFF;
    });
    let hl = 0xC0A2;
    for (let b = 3; b; b--) for (let a = 0; a !== 0xA0; a = (a + 0x0A) & 255) M[hl++] = a;
    M[0xC006] = 0xFF; M[0xC0D4] = 0xFF;
    return { a: 0xFF };
  });
  // play_frame ($C17D): the AY's channels moved on a frame (envelopes); then, while a tune plays,
  // its three channels (channel_step); with none left playing, the tune ends once the AY is
  // quiet.
  P.def(0xC17D, 'play_frame', () => {
    P.envelopes({});
    if (!M[0xC006]) return { zf: true };
    const a = M[0xC04C] | M[0xC06D] | M[0xC08E];
    M[0xC006] = a;
    if (!a) {
      if ((M[0xD09C] & 0x3F) === 0x3F) return { zf: true };
      M[0xC006] = 1;
      return { zf: false };
    }
    for (const [iy, ix] of CHANNELS) P.channel_step({ iy, ix });
    return {};
  });
  // start_effect ($C011): effect A, the 13 bytes at $CF60 + 13A: an instrument, its pitch (+A)
  // and length (+C), sounded on the AY's first channel (sound_start), which it keeps (bit 7 of
  // its flags) until it ends.
  P.def(0xC011, 'start_effect', r => {
    const iy = (0xCF60 + 13 * r.a) & 0xFFFF;
    P.sound_start({ ix: 0xD09D, iy, hl: w(iy + 0x0A), c: M[iy + 0x0C] });
    M[0xD09D + 0x11] |= 0x80;
    return {};
  });

  // channel_step ($C1C5): a tune channel's frame: its arpeggio (arpeggio) and slide (slide); then
  // when a note list has ended, it plays again while its repeats last, else the pattern moves on:
  // $00-$7F a note list (its start from the tables at $CC97 and $CCC4), $80-$BF the repeats of
  // the next, $C0-$FB an instrument mapped (low four bits, the next byte x 10), $FC and $FD
  // passed over, $FE a transposition, $FF the channel's end. In a note list, a note's frames run
  // down, and at 0 the next is read: commands ($80 up, note_command), a rest ($7F, its length), a
  // pitch given ($7E), or a note ($00-$7D, transposed, its pitch from $D016, a slide to the
  // interval set worked out), with its length; the note sounds (sound_start) unless an effect
  // holds the AY channel.
  P.def(0xC1C5, 'channel_step', r => {
    const y = r.iy, x = r.ix;
    P.arpeggio({ iy: y, ix: x });
    P.slide({ iy: y, ix: x });
    let de, pc = M[y + 0x0B] ? 0xC1D2 : 0xC266;
    for (;;) {
      switch (pc) {
        case 0xC1D2:
          M[y + 0x09] = (M[y + 0x09] - 1) & 255;
          if (M[y + 0x09]) {
            M[y + 0x05] = M[y + 0x03]; M[y + 0x06] = M[y + 0x04];
            M[y + 0x0B] = 0;
            pc = 0xC266; continue;
          }
          M[y + 0x09] = 1;
          {
            let hl = w(y + 1);
            for (;;) {
              const a = M[hl];
              if (a < 0x80) {
                M[y + 0x0B] = 0;
                hl = (hl + 1) & 0xFFFF;
                setw(y + 1, hl);
                M[y + 0x03] = M[0xCC97 + a]; M[y + 0x04] = M[0xCCC4 + a];
                de = w(y + 3);
                break;
              }
              if (a === 0xFD) { hl = (hl + 3) & 0xFFFF; continue; }
              if (a === 0xFC) { hl = (hl + 1) & 0xFFFF; continue; }
              if (a === 0xFE) { hl = (hl + 1) & 0xFFFF; M[y + 0x0A] = M[hl]; hl = (hl + 1) & 0xFFFF; continue; }
              if (a === 0xFF) { M[y + 0x0D] = 0; return { a: 0 }; }
              if (a < 0xC0) { M[y + 0x09] = a & 0x1F; hl = (hl + 1) & 0xFFFF; continue; }
              const m = (0xC0A2 + (((a & 0x0F) + M[y]) & 255)) & 0xFFFF;
              hl = (hl + 1) & 0xFFFF;
              M[m] = (M[hl] * 10) & 255;
              hl = (hl + 1) & 0xFFFF;
            }
          }
          pc = 0xC26C; continue;
        case 0xC266:
          de = w(y + 5);
        // falls through
        case 0xC26C:
          M[y + 0x0C] = (M[y + 0x0C] - 1) & 255;
          if (M[y + 0x0C]) {
            if (M[de] >= 0x80) de = P.note_command({ iy: y, de }).de;
            setw(y + 5, de);
            return {};
          }
          for (;;) {
            const a = M[de];
            if (a >= 0x80) {
              de = P.note_command({ iy: y, de }).de;
              if (!M[y + 0x0B]) continue;
              pc = 0xC1D2; break;
            }
            if (a === 0x7F) {
              de = (de + 1) & 0xFFFF; M[y + 0x0C] = M[de]; de = (de + 1) & 0xFFFF;
              setw(y + 5, de);
              return {};
            }
            let hl;
            if (a === 0x7E) {
              de = (de + 1) & 0xFFFF; hl = M[de]; de = (de + 1) & 0xFFFF; hl |= M[de] << 8;
            } else {
              const n = (a + M[y + 0x0A]) & 255;
              M[y + 0x0E] = n;
              hl = pitchOf(n);
              M[y + 0x19] = M[y + 0x15];
              if (M[y + 0x15]) {
                M[y + 0x1A] = M[y + 0x16]; M[y + 0x1B] = M[y + 0x17];
                setw(y + 0x1E, pitchOf((M[y + 0x18] + n) & 255) - hl);
              }
            }
            M[y + 0x14] = M[y + 0x0F] | 0xC0;
            de = (de + 1) & 0xFFFF;
            const c = M[de]; de = (de + 1) & 0xFFFF;
            M[y + 0x0C] = c;
            setw(y + 5, de);
            const ins = w(y + 7);
            if (M[x + 0x11] & 0x80) return {};
            // the noise override's flag is read at the instrument's +$20, IY having been moved
            // on to the instrument by then: the channel's own +$20 is never read here
            M[0xC0D2] = M[(ins + 0x20) & 0xFFFF];
            return P.sound_start({ ix: x, iy: ins, hl, c });
          }
          continue;
        default: throw new Error('channel_step: $' + pc.toString(16));
      }
    }
  });
  // note_command ($C31F): a command in a note list: $80-$8B the instrument (mapped through
  // $C0A2 to $CED4 + its offset), $8C-$BF the arpeggio, $C0 a slide (delay, steps, interval),
  // $C1 no slide, $FC no noise override, $FD the noise override (its time, $C0D3, and noise,
  // $C0D5), $FF the list's end.
  P.def(0xC31F, 'note_command', r => {
    const y = r.iy;
    let de = r.de;
    const a = M[de];
    if (a < 0x8C) {
      const c = M[(0xC0A2 + (((a & 0x0F) + M[y]) & 255)) & 0xFFFF];
      setw(y + 7, 0xCED4 + c);
      return { de: (de + 1) & 0xFFFF };
    }
    if (a === 0xFF) { M[y + 0x0B] = 0xFF; return { de }; }
    if (a < 0xC0) { M[y + 0x0F] = a & 0x0F; return { de: (de + 1) & 0xFFFF }; }
    de = (de + 1) & 0xFFFF;
    const next = () => { const v = M[de]; de = (de + 1) & 0xFFFF; return v; };
    if (a === 0xC1) M[y + 0x15] = 0;
    else if (a === 0xC0) { M[y + 0x15] = 0xFF; M[y + 0x16] = next(); M[y + 0x17] = next(); M[y + 0x18] = next(); }
    else if (a === 0xFC) M[y + 0x20] = 0;
    else if (a === 0xFD) { M[y + 0x20] = 0xFF; M[0xC0D3] = next(); M[0xC0D5] = next(); }
    return { de };
  });
  // arpeggio ($C390): while a note's arpeggio runs (+14 bit 7, its number in the low six bits),
  // the pitch steps through the arpeggio's table (8 bytes each, from $CE84): each byte a count of
  // frames (bits 0-2) and an interval (bits 3-7) from the note; a table's first byte with bit 7
  // starts over, else it holds its last.
  P.def(0xC390, 'arpeggio', r => {
    const y = r.iy, x = r.ix;
    if (M[x + 0x11] & 0x80) return {};
    let a = M[y + 0x14];
    if (!(a & 0x80)) return {};
    if (!(a & 0x3F)) { M[y + 0x14] &= 0x7F; return {}; }
    let n;
    let start = !!(M[y + 0x14] & 0x40);
    if (!start) {
      M[y + 0x12] = (M[y + 0x12] - 1) & 255;
      if (M[y + 0x12]) return {};
      M[y + 0x13] = (M[y + 0x13] - 1) & 255;
      if (M[y + 0x13]) {
        let l = (M[y + 0x10] + 1) & 255, h = M[y + 0x11];
        M[y + 0x10] = l;
        if (!l) { h = (h + 1) & 255; M[y + 0x11] = h; }
        const v = M[h << 8 | l];
        M[y + 0x12] = v & 7;
        n = ((((v >> 3) | (v << 5)) & 255) & 0x1F) + M[y + 0x0E];
      } else start = true;
    }
    if (n === undefined) {
      const hl = (0xC784 + (0x0700 | ((M[y + 0x14] * 8) & 255))) & 0xFFFF;
      const v = M[hl];
      if (!(v & 0x80) && !(M[y + 0x14] & 0x40)) { M[y + 0x13] = 1; return {}; }
      M[y + 0x14] &= 0xBF;
      M[y + 0x12] = (((v >> 3) | (v << 5)) & 255) & 7;
      M[y + 0x13] = ((v & 7) + 1) & 255;
      setw(y + 0x10, hl);
      n = M[y + 0x0E];
    }
    const p = pitchOf(n & 255);
    M[x + 3] = p & 255; M[x + 4] = p >> 8;
    return {};
  });
  // slide ($C420): a slide from the note to the interval set: its step worked out once (the
  // distance over the steps, signed), then after its delay the pitch moves a step a frame, and
  // lands on the distance whole.
  const divide = (c, a, e) => {
    let hl = 0, cf = 0;
    for (let b = 16; b; b--) {
      let t = c >> 7; c = ((c << 1) | cf) & 255; cf = t;
      t = a >> 7; a = ((a << 1) | cf) & 255; cf = t;
      let v = hl * 2 + cf; cf = v > 0xFFFF ? 1 : 0; hl = v & 0xFFFF;
      v = hl - e - cf; cf = v < 0 ? 1 : 0; hl = v & 0xFFFF;
      if (cf) { v = hl + e; cf = v > 0xFFFF ? 1 : 0; hl = v & 0xFFFF; }
      cf ^= 1;
    }
    const t = c >> 7; c = ((c << 1) | cf) & 255; cf = t;
    a = ((a << 1) | cf) & 255;
    return [c, a];
  };
  P.def(0xC420, 'slide', r => {
    const y = r.iy, x = r.ix;
    const s = M[y + 0x19];
    if (!s) return {};
    if (s & 0x80) {
      const e = M[y + 0x1B];
      let c = M[y + 0x1E], a = M[y + 0x1F];
      if (!(a & 0x80)) {
        [c, a] = divide(c, a, e);
        M[y + 0x1C] = c; M[y + 0x1D] = a;
      } else {
        let bc = ((~a & 255) << 8 | (~c & 255)) + 1 & 0xFFFF;
        [c, a] = divide(bc & 255, bc >> 8, e);
        bc = ((~a & 255) << 8 | (~c & 255)) + 1 & 0xFFFF;
        M[y + 0x1C] = bc & 255; M[y + 0x1D] = bc >> 8;
      }
      M[y + 0x19] = 1;
    }
    if (M[y + 0x1A]) { M[y + 0x1A]--; return {}; }
    if (M[y + 0x1B]) {
      M[y + 0x1B]--;
      setw(x + 0x12, w(x + 0x12) + w(y + 0x1C));
      return {};
    }
    M[x + 0x12] = M[y + 0x1E]; M[x + 0x13] = M[y + 0x1F];
    M[y + 0x19] = 0;
    return {};
  });

  // sound_start ($D0DA): a sound on the AY channel IX through instrument IY at pitch HL for C
  // frames: the instrument's sweep (+5 its delay, +6 its count and turn, +7 its step), its flags
  // (+9: bit 0 tone, bit 1 noise, bit 2 the AY's envelope), the mixer set; a noise override asked
  // for ($C0D2) sets the noise for its time ($C0D3 to $C0D4). The volume then follows the
  // instrument's envelope from its attack ($D308), or with the AY's envelope (shape +0, period
  // +4) at full.
  P.def(0xD0DA, 'sound_start', r => {
    const x = r.ix, y = r.iy;
    setw(x + 0x0F, y);
    setw(x + 3, r.hl);
    M[x + 6] = r.c;
    M[x + 7] = M[y + 5];
    let a = (M[y + 6] & 0x7F) >> 1;
    M[x + 8] = a || 1;
    M[x + 0x0B] = M[y + 7]; M[x + 0x0C] = M[y + 8];
    M[x + 9] = 0; M[x + 0x0A] = 0; M[x + 0x12] = 0; M[x + 0x13] = 0;
    a = M[0xD09C] | M[x + 2];
    const c = M[y + 9];
    M[x + 0x11] = c;
    if (c & 1) a &= M[x];
    if (!M[0xC0D2]) {
      if (c & 2) a &= M[x + 1];
    } else {
      M[0xC0D2] = 0;
      M[0xC0D6] = M[x + 1];
      M[0xC0D4] = M[0xC0D3];
      a &= M[x + 1];
    }
    M[0xD09C] = a;
    if (!(c & 4)) { setw(x + 0x0D, 0xD308); return {}; }
    ay(0x0D, M[y]);
    ay(0x0B, M[y + 4]);
    ay(0x0C, 0);
    M[x + 5] = 0xFF;
    return {};
  });
  // silence ($D182): every channel off in the mixer, the volumes 0, the AY's envelope cleared, and
  // the AY channels' flags and volumes 0.
  P.def(0xD182, 'silence', () => {
    M[0xD09C] |= 0x3F;
    ay(7, M[0xD09C]);
    ay(8, 0); ay(9, 0); ay(0x0A, 0); ay(0x0B, 1); ay(0x0C, 0); ay(0x0D, 0);
    for (const a of [0xD0AE, 0xD0C2, 0xD0D6, 0xD0A2, 0xD0B6, 0xD0CA]) M[a] = 0;
    return { a: 0, e: 0x0D };
  });
  // envelopes ($D1C3): with any AY channel on, each one's envelope moved on (envelope_step), the
  // noise override's time run down (at its end the noise goes off again), and the AY written:
  // the mixer, the three pitches (the first channel's doubled, an octave down), the noise (the
  // override's, or the low byte of the last pitch sounding with noise), the volumes (each / 8).
  P.def(0xD1C3, 'envelopes', () => {
    if ((M[0xD09C] & 0x3F) === 0x3F) return { zf: true };
    for (const [, ix] of CHANNELS) P.envelope_step({ ix });
    if (M[0xC0D4] !== 0xFF) {
      M[0xC0D4] = (M[0xC0D4] - 1) & 255;
      if (M[0xC0D4] & 0x80) M[0xD09C] |= ~M[0xC0D6] & 255;
    }
    ay(7, M[0xD09C] & 0x3F);
    let e = 0;
    CHANNELS.forEach(([, x], k) => {
      let hl = (w(x + 3) + w(x + 9) + w(x + 0x12)) & 0xFFFF;
      if (!k) hl = (hl * 2) & 0xFFFF;
      if (M[x + 0x11] & 2) M[0xD0D9] = hl & 255;
      ay(e++, hl & 255);
      ay(e++, hl >> 8);
    });
    const n = M[0xC0D4] !== 0xFF ? M[0xC0D5] : M[0xD0D9];
    ay(6, ((n >> 3) | (n << 5)) & 255);
    ay(8, M[0xD0A2] >> 3); ay(9, M[0xD0B6] >> 3); ay(0x0A, M[0xD0CA] >> 3);
    return {};
  });
  // envelope_step ($D2D6): an AY channel that is on: its length run down, its sweep (sweep), and
  // its volume by the envelope's stage: attack (+0 a frame up to +4), decay (+1 to +2), sustain
  // while the length lasts, release (+3 down to 0), then off; with the AY's envelope, off when
  // the length runs out.
  P.def(0xD2D6, 'envelope_step', r => {
    const x = r.ix;
    if ((M[0xD09C] & M[x + 2]) === M[x + 2]) return { zf: true };
    const y = w(x + 0x0F);
    const len = M[x + 6];
    if (len && len !== 0xFF) M[x + 6] = len - 1;
    P.sweep({ ix: x, iy: y });
    if (M[y + 9] & 4) { if (!M[x + 6]) end(x); return {}; }
    const at = w(x + 0x0D);
    const stage = a => setw(x + 0x0D, a);
    let a;
    switch (at) {
      case 0xD308:
        a = (M[x + 5] + M[y]) & 255;
        if (a < M[y + 4]) { M[x + 5] = a; return {}; }
        M[x + 5] = M[y + 4]; stage(0xD327); return {};
      case 0xD327:
        a = (M[x + 5] + M[y + 1]) & 255;
        if (!(a & 0x80) && a >= M[y + 2]) { M[x + 5] = a; return {}; }
        M[x + 5] = M[y + 2]; stage(0xD349); return {};
      case 0xD349:
        if (M[x + 6]) return {};
        stage(0xD358); return {};
      case 0xD358:
        a = (M[x + 5] + M[y + 3]) & 255;
        if (!(a & 0x80)) { M[x + 5] = a; return {}; }
        end(x); return {};
      default: throw new Error('envelope_step: stage $' + at.toString(16));
    }
  });
  const end = x => { M[x + 5] = 0; M[0xD09C] |= M[x + 2]; M[x + 0x11] &= 0x7F; };
  // sweep ($D37E): after its delay, the pitch's offset moves by the step each frame for its count;
  // then the instrument's +6 turns it round for so many frames, or (bit 7) holds it.
  P.def(0xD37E, 'sweep', r => {
    const x = r.ix, y = r.iy;
    const d = M[x + 7];
    if (d) {
      if (d === 0xFF) return {};
      M[x + 7] = d - 1;
      if (M[x + 7]) return {};
    }
    const bc = w(x + 0x0B);
    setw(x + 9, w(x + 9) + bc);
    M[x + 8] = (M[x + 8] - 1) & 255;
    if (M[x + 8]) return {};
    const a = M[y + 6];
    if (!a) return {};
    if (a & 0x80) { M[x + 7] = 0xFF; return {}; }
    M[x + 8] = a;
    setw(x + 0x0B, -bc);
    return {};
  });

  // intro ($85C5, in the main program): bank 4 paged in (and kept at $8450), the story pages
  // (intro_pages), bank 0 paged back.
  P.def(0x85C5, 'intro', function* () {
    P.io.out(0x7FFD, 0x14); M[0x8450] = 0x14;
    yield* P.intro_pages({});
    P.io.out(0x7FFD, 0x10); M[0x8450] = 0x10;
    return { a: 0x10, b: 0x7F, c: 0xFD };
  }, false);
  // intro_pages ($D3D0): the story before the game, in three pages, the texts from $D4CB on, each
  // part held for a while or until fire (wait_fire): a boxed page with its lines; then a picture
  // drawn in colours ($D8A3 and $D8B2, the border white a moment between) with a boxed text; then
  // the last picture ($D8C1) with its text, held for 60 turns.
  P.def(0xD3D0, 'intro_pages', function* () {
    P.cls({ a: 7 });
    let iy = 0xD4CB;
    const coded = () => { iy = P.print_coded({ hl: iy, bc: 0xD991 }).hl; };
    const text = () => { iy = P.print_string({ hl: iy }).hl; };
    const box = (de, bc) => P.box({ de, b: bc >> 8, c: bc & 255 });
    box(0x3090, 0x0805); coded(); text(); yield* P.wait_fire({});
    text();
    coded(); yield* P.wait_fire_turns({ h: 1 });
    coded(); yield* P.wait_fire_turns({ h: 1 });
    M[0x5A9C] = 0x42;
    coded(); yield* P.wait_fire_turns({ h: 1 });
    yield* P.wait_fire({});
    P.cls({ a: 7 });
    P.copy_attrs({ hl: 0xD8A3, de: 0x5882, b: 5, c: 3 });
    box(0x0008, 0x0713); coded(); text(); yield* P.wait_fire({});
    P.io.out(0x07FE, 7);
    P.copy_attrs({ hl: 0xD8B2, de: 0x5882, b: 5, c: 3 });
    yield* P.delay_bc({ bc: 0x2000 });
    P.io.out(0x00FE, 0);
    coded(); text(); yield* P.wait_fire({});
    P.cls({ a: 7 });
    P.copy_attrs({ hl: 0xD8C1, de: 0x5828, b: 0x0D, c: 0x10 });
    box(0x0F00, 0x120F); coded(); text(); yield* P.wait_fire({});
    text(); yield* P.wait_fire({});
    return yield* P.wait_fire_turns({ h: 0x3C });
  });
  // box ($D479): a frame of B by C characters at DE (row, column) built at $5B01 as a string
  // (corners $22, $24, $27, $29, edges $23, $25, $28) and printed.
  P.def(0xD479, 'box', r => {
    M[0x5B01] = r.de & 255; M[0x5B02] = r.de >> 8;
    M[0x5B03] = 6; M[0x5B04] = 6;
    let hl = 0x5B05;
    const row = (e, a, d) => { M[hl++] = e; for (let b = (r.b - 2) & 255 || 256; b; b--) M[hl++] = a; M[hl++] = d; };
    row(0x22, 0x23, 0x24);
    M[hl++] = 0xFF;
    let c = (r.c - 2) & 255;
    do {
      M[hl++] = 0x25; M[hl++] = (r.b - 2) & 255; M[hl++] = 0x25; M[hl++] = 0xFF;
      c = (c - 1) & 255;
    } while (c);
    row(0x27, 0x28, 0x29);
    M[hl] = 0;
    return P.print_string({ hl: 0x5B01 });
  });
  // print_coded ($D863): a string at HL in the story's font at BC: its row and column, then
  // glyph numbers from 1 (a code $FF a new line), to a 0.
  P.def(0xD863, 'print_coded', r => {
    let hl = r.hl;
    let de = P.text_pos({ b: M[hl], c: M[(hl + 1) & 0xFFFF] }).de;
    hl = (hl + 2) & 0xFFFF;
    for (;;) {
      const a = M[hl]; hl = (hl + 1) & 0xFFFF;
      if (!a) return { hl, a: 0 };
      if (a === 0xFF) de = P.text_pos({ b: M[0x83C7], c: M[0x83C6] }).de;
      else de = P.print_char({ hl: (r.bc + (a - 1) * 8) & 0xFFFF, de }).de;
    }
  });
  // copy_attrs ($D890): B rows of C colours from HL to the screen's colours at DE.
  P.def(0xD890, 'copy_attrs', r => {
    let hl = r.hl, de = r.de;
    for (let b = r.b || 256; b; b--) {
      for (let k = 0; k < (r.c || 256); k++) M[(de + k) & 0xFFFF] = M[hl++];
      de = (de + 0x20) & 0xFFFF;
    }
    return { hl, de, b: 0 };
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
