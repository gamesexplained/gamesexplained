// The sound ($F87C-$FC0A): three channels, each a pointer into a list of two-byte commands, which
// the frame's interrupt steps through (slots 1-3 at $BE60, one channel a frame). A command's first
// byte is the command (high four bits) and its argument (low four), the second a note or a count.
// Notes and slides are played by the beeper loop at $FB5C inside the interrupt, so a note holds up
// everything else until it ends; the port counts the T-states its instructions take (P.T, from the
// listing's instructions, with no contention) and gives each write to the speaker that count, for
// the page to place it in time.
(function (root) {
'use strict';
const G = root.RTGroups = root.RTGroups || {};
G.sound = function (P) {
  const M = P.M, w = P.w, setw = P.setw;
  P.T = 0;
  const AGAIN = { again: true };   // a command that ends by running the channel's slot again
  // a DJNZ loop of b turns (0 is 256): 13 T-states a turn taken, 8 the last
  const djnz = b => 13 * ((b || 256) - 1) + 8;
  const beep = a => { P.out(a << 8 | 0xFE, a); };
  // the three JR operands the voices write: how many instructions of size bytes (an SRL is two, an
  // ADD A,A one) a jump into a run of n of them skips
  const skips = (a, size, n) => {
    const v = M[a];
    if (v % size || v > size * n) throw new Error('sound: the jump at $' + (a - 1).toString(16).toUpperCase() + ' holds ' + v);
    return v / size;
  };

  // play_effect ($F87C): start effect h on a channel, its notes' length from l's top three bits
  // ($80 long, $40 middle, any other short; none leaves the channel's as it was). With l's low two
  // bits 3 it takes channel 3 whatever plays there; otherwise the first of 3, 2 and 1 that is
  // silent, and none if all three play. Every register comes back as it was but HL; the interrupts
  // are on afterwards (DI ... EI)
  P.def(0xF87C, 'play_effect', hl => {
    P.pick_channel(hl >> 8, hl & 255);
    P.ints(true);
  });
  P.def(0xF894, 'pick_channel', (h, l) => {
    let b = 3, hl = 0xFBD2;
    if ((l & 3) !== 3 && P.rd(0xFBD2)) {
      hl = 0xFBD0; b = 2;
      if (P.rd(0xFBD0)) { hl = 0xFBCE; b = 1; if (P.rd(0xFBCE)) return; }
    }
    // the operand of the LD ($nnnn),HL at $F8DD: the CALL in the channel's slot that sets its voice
    setw(0xF8DE, 0xF8F1 + ((b - 1) << 4));
    const kind = l & 0xE0;
    if (kind) setw(w(0xF8DE), kind === 0x80 ? 0xF952 : kind === 0x40 ? 0xF963 : 0xF975);
    P.start_effect(hl - 1, h);
  });
  // start_effect ($F9D4): the channel's pointer (ix) at effect a's commands, from the table at $FC0B
  P.def(0xF9D4, 'start_effect', (ix, a) => {
    const at = w(0xFC0B + ((a << 1) & 255));
    P.wr(ix, at & 255); P.wr(ix + 1, at >> 8); P.T += 108;
  });

  // the voices: how long a note lasts, written into the beeper's code. The note's high byte,
  // shifted right 2 ($F952), 3 ($F963) or 4 ($F975) times, is how many times the speaker moves in
  // each quarter of it; the bits shifted out decide which quarters get one more
  P.def(0xF952, 'voice_long', () => { M[0xF9F2] = 4; M[0xFA84] = 4; M[0xF9FE] = 3; M[0xF9E8] = 2; P.T += 77; });
  P.def(0xF963, 'voice_middle', () => { M[0xF9F2] = 2; M[0xFA84] = 2; M[0xF9E8] = 1; M[0xF9FE] = 7; P.T += 80; });
  P.def(0xF975, 'voice_short', () => { M[0xF9F2] = 0; M[0xF9E8] = 0; M[0xFA84] = 0; M[0xF9FE] = 0x0F; P.T += 73; });

  // the channels' slots ($F8E8, $F8F8, $F908): the channel's pointer (ix: $FBCD, $FBCF, $FBD1)
  // and the slot's own address (iy), which a command that jumps back runs again; its voice (the
  // CALL at iy + 8, whose operand play_effect writes); then the next command
  const channel = (ix, iy) => {
    for (;;) {
      P.T += 14 + 14 + 17;
      P.callPlain(w(iy + 9));
      if (iy !== 0xF908) P.T += 12;
      if (P.sound_step(ix, iy) !== AGAIN) return;
    }
  };
  P.def(0xF8E8, 'channel_1', () => channel(0xFBCD, 0xF8E8));
  P.def(0xF8F8, 'channel_2', () => channel(0xFBCF, 0xF8F8));
  P.def(0xF908, 'channel_3', () => channel(0xFBD1, 0xF908));
  // sound_step ($F913): nothing when the channel is silent; otherwise the command at its pointer
  // (three RRDs split the first byte into command and argument and leave it as it was), the
  // pointer moved past it, and the command run from the table at $FBEB with the note's entry in
  // the table at $FB66 (de) and twice the argument (bc)
  P.def(0xF913, 'sound_step', (ix, iy) => {
    let hl = w(ix);
    if (!hl) { P.T += 57; return; }
    const op = M[hl];
    hl = (hl + 1) & 0xFFFF;
    const a = M[hl];
    hl = (hl + 1) & 0xFFFF;
    setw(ix, hl);
    P.T += 307;
    return P.callPlain(w(0xFBEB + ((op >> 4) << 1)), ix, iy, (0xFB66 + ((a << 1) & 255)) & 0xFFFF, (op & 15) << 1);
  });

  // command 0 ($F948): the channel falls silent
  P.def(0xF948, 'sound_end', ix => { setw(ix, 0); P.T += 52; });
  // command 1 ($F994, the end of save_mark): a rest, this frame silent
  P.def(0xF994, 'sound_rest', () => { P.T += 14; });
  // save_mark ($F987): the channel's place, in mark bc / 2 (from $FBD3)
  P.def(0xF987, 'save_mark', (ix, bc) => { setw((0xFBD3 + bc) & 0xFFFF, w(ix)); P.T += 93; });
  // command 2 ($F985): marks the place after it, and goes on
  P.def(0xF985, 'sound_mark', (ix, iy, de, bc) => { P.T += 15; P.save_mark(ix, bc); return AGAIN; });
  // command 3 ($F996): goes back to the mark
  P.def(0xF996, 'sound_back', (ix, iy, de, bc) => { setw(ix, w((0xFBD3 + bc) & 0xFFFF)); P.T += 87; return AGAIN; });
  // command 4 ($F9A5): marks the place after it and sets counter bc / 2 (from $FBE3) to its second
  // byte
  P.def(0xF9A5, 'sound_repeat', (ix, iy, de, bc) => {
    P.T += 17; P.save_mark(ix, bc);
    M[(0xFBE3 + (bc >> 1)) & 0xFFFF] = M[(w(ix) - 1) & 0xFFFF];
    P.T += 99;
    return AGAIN;
  });
  // command 5 ($F9BA): counts the counter down, and goes back to the mark until it reaches 0
  P.def(0xF9BA, 'sound_again', (ix, iy, de, bc) => {
    const at = (0xFBE3 + (bc >> 1)) & 0xFFFF;
    M[at] = (M[at] - 1) & 255;
    if (M[at]) { P.T += 60; return P.sound_back(ix, iy, de, bc); }
    P.T += 63;
    return AGAIN;
  });
  // command 6 ($F9C7): marks the place after it and goes on with the effect its second byte names
  // (which can come back with command 3)
  P.def(0xF9C7, 'sound_jump', (ix, iy, de, bc) => {
    P.T += 17; P.save_mark(ix, bc);
    P.T += 15 + 19 + 19 + 6 + 7;
    P.start_effect(ix, M[(w(ix) - 1) & 0xFFFF]);
    return AGAIN;
  });

  // command 7 ($FA71): noise, from the ROM's bytes read downwards (bits 3 and 4 of each go to the
  // speaker, the border colour kept from $FBC8) from $00FF + 256 x the doubled argument: the
  // note's low byte is how many a burst, with a pause as long, and its high byte, shifted as the
  // voice says, how many bursts. With argument 0 every burst starts again at $00FF (the JR
  // operand at $FAAD)
  P.def(0xFA71, 'sound_noise', (ix, iy, de, bc) => {
    const arg2 = bc & 255;
    M[0xFAAD] = arg2 ? 0xF0 : 0xEC;
    P.T += 4 + 4 + 7 + (arg2 ? 12 : 7 + 7) + 13;
    let b = M[de], c = M[(de + 1) & 0xFFFF];
    P.T += 4 + 4 + 7 + 7 + 6 + 7 + 12;
    const shifts = 4 - skips(0xFA84, 2, 2);
    c >>= shifts;
    P.T += 8 * shifts;
    setw(0xFA9B, (0x00FF + (arg2 << 8)) & 0xFFFF);
    P.T += 10 + 11 + 16;
    const d = M[0xFBC8] & 7;
    P.T += 13 + 7 + 4;
    let hl = w(0xFA9B);
    const e = b;
    P.T += 10 + 4;
    for (;;) {
      do {
        const a = (M[hl] & 0xF8) | d;
        P.T += 7 + 7 + 4;
        beep(a);
        P.T += 11 + 6;
        hl = (hl - 1) & 0xFFFF;
        b = (b - 1) & 255;
        P.T += b ? 13 : 8;
      } while (b);
      b = e;
      P.T += 4 + djnz(e) + 4;
      c = (c - 1) & 255;
      P.T += 4;
      if (!c) { P.T += 7 + 10; return; }
      P.T += 12;
      const back = M[0xFAAD];
      if (back === 0xEC) { hl = w(0xFA9B); P.T += 10 + 4; }
      else if (back !== 0xF0) throw new Error('sound: the jump at $FAAC holds ' + back);
    }
  });

  // quarter ($F9E7): the pair the beeper loop plays for quarter k (1-4) of the note at hl: e its
  // low byte (how long the speaker stays each way) and d how many moves plus one: the high byte
  // shifted as the voice says, plus one more when the bits shifted out (masked at $F9FE) reach k
  // quarters (k scaled at $F9E8, kept at $FA02, the CP's operand)
  P.def(0xF9E7, 'quarter', (k, hl) => {
    const adds = 2 - skips(0xF9E8, 1, 2);
    const a = (k << adds) & 255;
    M[0xFA02] = a;
    const e = M[hl], hi = M[(hl + 1) & 0xFFFF];
    const shifts = 4 - skips(0xF9F2, 2, 2);
    let d = ((hi >> shifts) + 1) & 255;
    P.T += 12 + 4 * adds + 13 + 7 + 6 + 7 + 12 + 8 * shifts + 4 + 4 + 7 + 7 + 6 + 7;
    if ((M[0xF9FE] & hi) >= M[0xFA02]) { d = (d + 1) & 255; P.T += 7 + 4; } else P.T += 12;
    P.T += 4 + 10;
    return d << 8 | e;
  });
  // the four quarters of a note (commands 8-15): their pairs pushed on a stack of the sound's own
  // ($F87A down: the first quarter at $F878, the fourth at $F872, under the end mark $00 $01), each
  // at the note or some notes away (the argument: bc is twice it, a step of one note's entry)
  const pairAt = k => 0xF87A - 2 * k;
  const pair = (k, hl) => { setw(pairAt(k), P.quarter(k, hl)); };
  const helper = (k, ops) => (hl, bc) => {
    P.T += 17 + 14;
    for (let i = 0; i < 2; i++) {
      P.T += 7;
      if (ops[i] < 0) { hl = (hl - bc) & 0xFFFF; P.T += 15; } else if (ops[i] > 0) { hl = (hl + bc) & 0xFFFF; P.T += 11; }
      P.T += 17;
      pair(k + i, hl);
      P.T += 11;
    }
    P.T += 8;
    return hl;
  };
  P.def(0xFA08, 'quarters_12', helper(1, [0, 0]));
  P.def(0xFA18, 'quarters_34', helper(3, [0, 0]));
  P.def(0xFA28, 'quarters_12_down', helper(1, [0, -1]));
  P.def(0xFA3A, 'quarters_34_down', helper(3, [-1, -1]));
  P.def(0xFA4E, 'quarters_12_up', helper(1, [0, 1]));
  P.def(0xFA5F, 'quarters_34_up', helper(3, [1, 1]));
  // commands 8-15: the stack pointer kept at $FBC9 (the game's, which no port has: never written
  // here), the two halves pushed, then played
  const note = (first, second) => (ix, iy, de, bc) => {
    P.T += 20 + 10 + 4;
    let hl = de;
    hl = P.callPlain(first, hl, bc);
    hl = P.callPlain(second, hl, bc);
    P.T += 12;
    return P.play_quarters();
  };
  P.def(0xFAAF, 'note_from_below', note(0xFA08, 0xFA3A));
  P.def(0xFABF, 'note_from_above', note(0xFA08, 0xFA5F));
  P.def(0xFACF, 'note_drop', note(0xFA4E, 0xFA18));
  P.def(0xFADF, 'note_lift', note(0xFA28, 0xFA18));
  P.def(0xFAEF, 'note_run_up', note(0xFA28, 0xFA3A));
  P.def(0xFAFF, 'note_run_down', note(0xFA4E, 0xFA5F));
  P.def(0xFB0F, 'note_turn_up', note(0xFA4E, 0xFA3A));
  P.def(0xFB1F, 'note_turn_down', note(0xFA28, 0xFA5F));
  // play_quarters ($FB2F): the beeper loop on the pairs from $F872, the speaker's byte from $FBC8
  P.def(0xFB2F, 'play_quarters', () => { P.T += 10 + 20 + 13 + 10; P.beeper(0xF872, M[0xFBC8]); });
  // beeper ($FB5C): for each pair until the end mark, the speaker moved d - 1 times (bit 4 of a,
  // the border colour kept), e turns of a delay loop apart; the last byte sent kept at $FBC8
  P.def(0xFB5C, 'beeper', (hl, a) => {
    for (;;) {
      const d = M[hl]; hl = (hl & 0xFF00) | ((hl + 1) & 255);
      let b = M[hl]; hl = (hl & 0xFF00) | ((hl + 1) & 255);
      P.T += 7 + 4 + 7 + 4;
      b = (b - 1) & 255;
      if (!b) { P.T += 8; break; }
      P.T += 13;
      for (;;) {
        P.T += 4 + 48 + 7 + 7;
        a = ((a + M[0xFB4F]) & 255) ^ 0x10;
        beep(a);
        P.T += 11 + 26 * ((d || 256) - 1) + 21;
        b = (b - 1) & 255;
        if (!b) { P.T += 8; break; }
        P.T += 13 + 30;
      }
    }
    M[0xFBC8] = a;
    P.T += 13 + 10;
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
