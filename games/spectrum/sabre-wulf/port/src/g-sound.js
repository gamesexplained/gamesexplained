// The sound ($BD51-$BDD1, $BEC6-$BF83): the beeper toggled from timing loops. Each sound gives its
// writes to port $FE through P.out, at P.T, the T-states the port has counted when the OUT starts,
// as the game's loops take them on an uncontended 48K (the code is above $8000): the page plays the
// edges at those times. The effects run inside a creature's or Sabre Man's turn and do not wait;
// the tunes turn the interrupts off, run note by note, and yield each note's T-states.
(function (root) {
'use strict';
const G = root.SWGroups = root.SWGroups || {};

G.sound = function (P) {
  const M = P.M;
  const spend = t => { P.T += t; };
  // DJNZ with B = n (0 is 256): 13 T-states a turn, 8 for the last
  const djnz = n => ((n & 255) || 256) * 13 - 5;
  const out = v => { P.out((v & 255) << 8 | 0xFE, v); spend(11); };

  // wave ($BF74): the speaker raised, B turns, lowered, B turns
  const wave = b => {
    spend(7); out(0x10);
    spend(4 + djnz(b) + 4 + 4); out(0);
    spend(4 + djnz(b) + 4 + 10);
  };
  P.def(0xBF74, 'wave', r => { wave(r.b & 255); return { b: r.b & 255 }; });
  // tone ($BF6D): C waves (0 is 256) of B
  const tone = (b, c) => {
    c &= 255;
    do { spend(17); wave(b); c = (c - 1) & 255; spend(4 + (c ? 12 : 7)); } while (c);
    spend(10);
  };
  P.def(0xBF6D, 'tone', r => { tone(r.b & 255, r.c & 255); return {}; });
  const effect = (name, a, f) => P.def(a, name, r => { const t = P.T; f(r || {}); P.count('beepT', P.T - t); return {}; });
  effect('tone_warning', 0xBEC6, () => { spend(10 + 10); tone(0xA0, 0x08); });
  effect('fire_crackle', 0xBECC, () => { spend(10 + 13 + 7 + 4 + 7 + 11 + 7 + 7 + 10); tone(M[0xBEDE + (M[0x9693] & 0x0F)], 0x10); });
  // death_noise ($BEEE): sixteen pairs of waves as long as the bytes at (pass counter AND $1F) x 256
  // + the random byte, bit 7 cleared: the ROM's bytes, on the Spectrum
  effect('death_noise', 0xBEEE, () => {
    let hl = (M[0x9693] & 0x1F) << 8 | M[0x9695];
    spend(13 + 4 + 13 + 7 + 4 + 7);
    for (let e = 16; e; e--) {
      const b = M[hl] & 0x7F; hl = (hl + 1) & 0xFFFF;
      spend(7 + 6 + 7 + 4 + 7 + 17);
      tone(b, 2);
      spend(4 + (e > 1 ? 12 : 7));
    }
    spend(10);
  });
  effect('sparkle_tone', 0xBF08, r => { spend(19 + 4 + 12 + 7 + 4 + 7 + 10); tone(P.rrc((~M[r.ix]) & 255, 3) & 0xE0, 6); });
  // snort ($BF17): $30 waves, each B = C OR $18 put right by DAA, C counting down
  effect('snort', 0xBF17, () => {
    spend(7);
    for (let c = 0x30; c; c--) {
      let a = c | 0x18;
      if ((a & 15) > 9) a += 6;
      if (a > 0x99) a += 0x60;
      spend(4 + 7 + 4 + 4 + 17);
      wave(a & 255);
      spend(4 + (c > 1 ? 12 : 7));
    }
    spend(10);
  });
  effect('tone_short', 0xBF25, () => { spend(10 + 12); tone(0x40, 0x30); });
  effect('tone_high', 0xBF2A, () => { spend(10 + 12); tone(0x80, 0x10); });
  effect('sweep_tumble', 0xBF2F, () => {
    spend(7);
    for (let c = 0x30; c; c--) {
      spend(4 + 7 + 4 + 4 + 17);
      wave(((c ^ 0x55) + c) & 255);
      spend(4 + (c > 1 ? 12 : 7));
    }
    spend(10);
  });
  effect('native_call', 0xBF3D, r => {
    spend(19 + 19 + 4 + 4 + 4 + 7 + 10);
    tone(P.rlc((r.a + M[r.ix + 3] + M[r.ix + 4]) & 255, 2), 8);
  });
  // footsteps ($BF54): a step every eighth call of $96B3, the pitch alternating every eight;
  // footsteps_fast ($BF4B) twice when his colour is $45
  const steps = () => {
    M[0x96B3] = (M[0x96B3] + 1) & 255;
    const a = M[0x96B3];
    spend(10 + 11 + 7 + 8 + 7);
    if (a & 7) { spend(7 + 11); return; }
    spend(12 + 10 + 12);
    tone(a & 8 ? 0x40 : 0x60, 4);
  };
  effect('footsteps', 0xBF54, () => steps());
  effect('footsteps_fast', 0xBF4B, r => {
    spend(17);
    steps();
    spend(19 + 7);
    if (M[r.ix + 5] === 0x45) { spend(5); steps(); } else spend(11);
  });

  // The tunes: a byte a note, $FF to end. play_note ($BD7B): bits 0-5 pick an entry of the table at
  // $BDD2 (0 a rest, $BDBC), the two delays and the number of cycles; bits 6-7 one to four times as
  // many cycles. Each cycle lowers the speaker for the delays and raises it for them again.
  const wait = (b, c) => djnz(b) + (((c & 255) || 256) - 1) * (4 + 12 + djnz(0)) + 4 + 7;
  const note = de => {
    const t0 = P.T;
    let a = M[de] & 0x3F;
    if (!a) {
      a = M[de]; de = (de + 1) & 0xFFFF;
      spend(7 + 7 + 12 + 7 + 6 + 4 + 4 + 7 + 4 + 4);
      for (let l = ((a >> 6) & 3) + 1; l; l--) spend(10 + 11 + 0x430B * 26 - 5 + 10 + 4 + (l > 1 ? 12 : 7));
      spend(10);
      return { de, t: P.T - t0 };
    }
    const at = 0xBDD2 + 4 * a, b = M[at], c = M[at + 1];
    let hl = P.w(at + 2);
    const times = ((M[de] >> 6) & 3) + 1;
    hl = (hl * times) & 0xFFFF;
    spend(7 + 7 + 4 + 7 + 6 + 10 + 11 + 7 + 6 + 7 + 6 + 7 + 6 + 7 + 4 + 4 + 4 + 8 + 4 + 4 + 11 + 4 + 4 + times * 4 + (times - 1) * 23 + 7 + 10);
    do {
      spend(11 + 4); out(0);
      spend(wait(b, c) + 10 + 11 + 7); out(0x10);
      spend(wait(b, c) + 10);
      hl = (hl - 1) & 0xFFFF;
      spend(6 + 4 + 4 + (hl ? 12 : 7));
    } while (hl);
    de = (de + 1) & 0xFFFF;
    spend(6 + 10);
    return { de, t: P.T - t0 };
  };
  P.def(0xBD7B, 'play_note', r => ({ de: note(r.de & 0xFFFF).de }));
  P.def(0xBDBC, 'tune_rest', r => ({ de: note(r.de & 0xFFFF).de }));
  // play_tune ($BD6E): the tune at DE with the interrupts off
  P.def(0xBD6E, 'play_tune', function* (r) {
    let de = r.de & 0xFFFF;
    P.di();
    for (;;) {
      spend(7 + 7 + 7);
      if (M[de] === 0xFF) { spend(5 + 4 + 10); P.ei(); return { de, d: de >> 8, e: de & 255 }; }
      const n = note(de);
      de = n.de;
      P.count('noteT', n.t);
      yield { tstates: n.t + 17 + 12 + 21 };
    }
  });
  // title_tune ($BD51): the same, stopped by any key: then the game goes on in the menu's loop at
  // $B422 with A the menu's choices and the interrupts left off. Returns true when it was stopped.
  P.def(0xBD51, 'title_tune', function* (r) {
    let de = r.de & 0xFFFF;
    P.di();
    for (;;) {
      P.out(0x00FD, 0);
      const k = (~P.in(0x00FE)) & 0x1F;
      if (k) { yield { tstates: 4 + 11 + 11 + 4 + 7 + 7 + 13 + 6 + 6 + 10 }; return { stopped: true, de }; }
      if (M[de] === 0xFF) { yield { tstates: 4 + 11 + 11 + 4 + 7 + 12 + 7 + 7 + 7 + 4 + 10 }; P.ei(); return { stopped: false, de }; }
      const n = note(de);
      de = n.de;
      P.count('noteT', n.t);
      yield { tstates: 4 + 11 + 11 + 4 + 7 + 12 + 7 + 7 + 7 + 17 + n.t + 12 };
    }
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
