// The tunes and the sound effects ($B2DA-$B4FC): the beeper toggled from timing loops, with no
// interrupt to break them. Each writes to port $FE through P.io.out(port, value, T), T the
// T-states the port has counted (P.T) when the OUT starts, exactly as the game's loops take them
// on an uncontended 48K: the page plays the edges at those times. P.N.exact adds up the T-states
// they take, from the caller's CALL to the RET. A few effects take their noise from the ROM's bytes
// (P.rom: on the page, the ROM is not there, and the page gives bytes of its own).
(function (root) {
'use strict';
const G = root.KLGroups = root.KLGroups || {};

G.sound = function (P) {
  const M = P.M;
  // DJNZ with B = n (0 is 256): 13 a turn, 8 for the last
  const djnz = n => ((n & 255) || 256) * 13 - 5;
  // B then C nested: DJNZ from B, then DEC C / JR NZ, the DJNZ from 256 for each later C
  const loopBC = (b, c) => { c = (c & 255) || 256; return djnz(b) + (c - 1) * djnz(0) + c * 4 + (c - 1) * 12 + 7; };
  const spend = t => { P.T += t; P.count('exact', t); };
  const out = v => { P.io.out(0xFE, v & 255, P.T); spend(11); };
  P.rom = a => (a < 0x4000 && P.io.rom ? P.io.rom(a) : M[a & 0xFFFF]) & 255;

  // snd_click ($B4ED): the speaker up for B turns of a DJNZ, then down for as many; B kept
  P.def(0xB4ED, 'snd_click', r => {
    const b = r.b & 255;
    spend(17 + 7); out(0x10); spend(4 + djnz(b) + 4 + 4); out(0); spend(4 + djnz(b) + 4 + 10);
    return { b, a: b };
  });
  // snd_cycles ($B4E6): C clicks of B (0 is 256)
  P.def(0xB4E6, 'snd_cycles', r => {
    const b = r.b & 255;
    let c = (r.c & 255) || 256;
    for (; c; c--) { P.snd_click({ b }); spend(4 + (c > 1 ? 12 : 7)); }
    spend(10);
    return { b, c: 0, a: b };
  });
  const cycles = (b, c) => { spend(17); return P.snd_cycles({ b, c }); };
  // a jump into snd_cycles, not a call: its RET is the caller's
  const jpCycles = (b, c) => { const r = P.snd_cycles({ b, c }); return r; };

  // play_note ($B2DA): the note at DE: its low six bits pick a pitch from note_table ($B332, three
  // bytes a note: B and C, the two halves' delay, and the cycles), its top two bits its length,
  // one to four times the cycles; 0 is a rest. DE moves on past it.
  P.def(0xB2DA, 'play_note', r => {
    let de = r.de & 0xFFFF;
    const n = M[de] & 0x3F;
    spend(17 + 7);
    if (!n) { spend(12); return P.rest_note({ de }); }
    spend(7 + 4 + 7 + 11 + 17 + 33 + 10 + 11 + 7 + 6 + 7 + 6 + 7 + 7);
    const at = (0xB332 + 3 * n) & 0xFFFF, b = M[at], c = M[at + 1], l = M[at + 2];
    const len = ((M[de] >> 6) & 3) + 1;
    spend(7 + 4 + 4 + 7 + 4 + 11 + 4 + 4 + (len - 1) * 34 + 16 + 10);
    let hl = (l * len) & 0xFFFF;
    do {
      spend(11 + 4); out(0); spend(loopBC(b, c) + 10 + 11 + 7); out(0x10); spend(loopBC(b, c) + 10 + 6 + 4 + 4);
      hl = (hl - 1) & 0xFFFF;
      spend(hl ? 12 : 7);
    } while (hl);
    spend(6 + 10);
    return { de: (de + 1) & 0xFFFF, a: 0, hl: 0, bc: b << 8 | c };
  });
  // rest_note ($B31C): one to four times 17,163 turns of a 26 T-state loop
  P.def(0xB31C, 'rest_note', r => {
    const de = r.de & 0xFFFF, len = ((M[de] >> 6) & 3) + 1;
    spend(7 + 6 + 4 + 4 + 7 + 4 + 4 + 10);
    for (let l = len; l; l--) spend(11 + 0x430B * 26 - 5 + 10 + 4 + (l > 1 ? 12 : 7));
    spend(10);
    return { de: (de + 1) & 0xFFFF, a: 0, bc: 0x430B, l: 0 };
  });
  // play_tune ($B2CF): the tune at DE, note by note until its $FF
  P.def(0xB2CF, 'play_tune', r => {
    let de = r.de & 0xFFFF;
    spend(17);
    for (;;) {
      spend(7 + 7);
      if (M[de] === 0xFF) { spend(12 + 10); return { de, a: 0xFF }; }
      spend(7);
      de = P.play_note({ de }).de;
      spend(12);
    }
  });

  // snd_tick ($B3E9): the ticking block's tick, four clicks of a pitch from tick_pitches by the pass
  P.def(0xB3E9, 'snd_tick', () => {
    spend(17 + 13 + 7 + 4 + 7 + 10 + 11 + 7 + 7 + 10);
    return jpCycles(M[0xB3FB + (M[0x5BA2] & 7)], 4);
  });
  // snd_sparkle_fade ($B403): as a sparkle fades, two clicks for each of the bytes of the ROM from
  // $1234, as many as 31 less the type's low five bits
  P.def(0xB403, 'snd_sparkle_fade', r => {
    let e = (~M[r.ix & 0xFFFF]) & 0x1F, hl = 0x1234;
    spend(17 + 19 + 4 + 7 + 4 + 10);
    do {
      const b = P.rom(hl); hl++;
      spend(7 + 6 + 4 + 7);
      cycles(b, 2);
      e = (e - 1) & 255;
      spend(4 + (e ? 12 : 7));
    } while (e);
    spend(10);
    return {};
  });
  // snd_appear ($B419): a falling run of clicks as something materialises, from the type
  P.def(0xB419, 'snd_appear', r => {
    const t = M[r.ix & 0xFFFF];
    let c = ((((t << 2) | (t >> 6)) & 0x1F) | 3);
    spend(17 + 19 + 4 + 4 + 7 + 7 + 4);
    do {
      const b = ((c << 2) | (c >> 6)) & 255;
      spend(4 + 4 + 4 + 4);
      P.snd_click({ b });
      c = (c - 1) & 255;
      spend(4 + (c ? 12 : 7));
    } while (c);
    spend(10);
    return {};
  });
  // snd_rom_noise ($B42E): four times three clicks, of the first four bytes of the ROM with their top
  // two bits set
  P.def(0xB42E, 'snd_rom_noise', () => {
    spend(17 + 10 + 7);
    for (let e = 4, hl = 0; e; e--, hl++) {
      spend(7 + 7 + 6 + 7 + 4);
      cycles(P.rom(hl) | 0xC0, 3);
      spend(4 + (e > 1 ? 12 : 7));
    }
    spend(10);
    return {};
  });
  // snd_jump ($B441): 32 clicks rising in pitch
  P.def(0xB441, 'snd_jump', () => {
    spend(17 + 7);
    for (let c = 0x20; c; c--) {
      let a = c;
      for (let k = 0; k < 5; k++) a = ((a >> 1) | (a << 7)) & 255;
      spend(4 + 20 + 4);
      P.snd_click({ b: a });
      spend(4 + (c > 1 ? 12 : 7));
    }
    spend(10);
    return {};
  });
  // snd_bump ($B454): six clicks of a pitch from A (complemented and rotated)
  const bump = a => { a = (~a) & 255; a = ((a << 2) | (a >> 6)) & 255; spend(4 + 8 + 4 + 7 + 10); return jpCycles(a, 6); };
  P.def(0xB454, 'snd_bump', r => { spend(17); return bump(r.a & 255); });
  P.def(0xB451, 'snd_by_height', r => { spend(17 + 19); return bump(M[(r.ix + 3) & 0xFFFF]); });
  P.def(0xB45D, 'snd_by_x', r => { spend(17 + 19 + 12); return bump(M[(r.ix + 1) & 0xFFFF]); });
  P.def(0xB462, 'snd_by_y', r => { spend(17 + 19 + 12); return bump(M[(r.ix + 2) & 0xFFFF]); });
  P.def(0xB467, 'snd_by_xyz', r => {
    const ix = r.ix & 0xFFFF;
    spend(17 + 19 + 19 + 19 + 12);
    return bump(M[ix + 1] + M[ix + 2] + M[ix + 3]);
  });
  // snd_transform ($B472): a rattle of clicks while Sabreman changes, its pitches from the type
  P.def(0xB472, 'snd_transform', r => {
    const t = M[r.ix & 0xFFFF];
    let c = ((((t << 3) | (t >> 5)) & 0x18) + 0x10) & 255;
    spend(17 + 19 + 12 + 7 + 7 + 4);
    do {
      const b = ((c ^ 0x55) + c) & 255;
      spend(4 + 7 + 4 + 4);
      P.snd_click({ b });
      c = (c - 1) & 255;
      spend(4 + (c ? 12 : 7));
    } while (c);
    spend(10);
    return {};
  });
  // snd_noise ($B489): sixteen times two clicks, of sixteen bytes of the ROM from an address made of
  // the pass count and the random number, their top bit clear
  P.def(0xB489, 'snd_noise', () => {
    let hl = ((M[0x5BA2] & 0x1F) << 8) | M[0x5BA5];
    spend(17 + 13 + 4 + 13 + 7 + 4 + 7);
    for (let e = 16; e; e--) {
      const b = P.rom(hl) & 0x7F; hl = (hl + 1) & 0xFFFF;
      spend(7 + 6 + 7 + 4 + 7);
      cycles(b, 2);
      spend(4 + (e > 1 ? 12 : 7));
    }
    spend(10);
    return {};
  });
  // snd_blip ($B4A3) and snd_pause ($B4A8): fixed clicks
  P.def(0xB4A3, 'snd_blip', () => { spend(17 + 10 + 12); return jpCycles(0x80, 0x10); });
  P.def(0xB4A8, 'snd_pause', () => { spend(17 + 10 + 12); return jpCycles(0x50, 0x18); });
  // snd_roll ($B4AD), snd_step ($B4BB), snd_step_any ($B4C1): a footstep or a roll, only for an even
  // type in the first two: a pitch from the height on two passes in four, and a count of clicks from
  // where the object stands on the floor
  const step = (ix, b, a) => {
    spend(8);
    if (a & 2) { spend(7 + 19 + 4 + 8 + 4); b = ((~M[ix + 3]) & 255) >> 1; } else spend(12);
    const c = M[ix + 1] >> 1;
    let a2 = ((-M[ix + 2]) & 255) >> 1;
    a2 = (a2 + c) & 255;
    a2 = ((a2 >> 4) | (a2 << 4)) & 0x0F;
    spend(19 + 8 + 4 + 19 + 8 + 8 + 4 + 16 + 7 + 4);
    return jpCycles(b, a2);
  };
  P.def(0xB4AD, 'snd_roll', r => {
    const ix = r.ix & 0xFFFF;
    spend(17 + 19 + 7);
    if (M[ix] & 1) { spend(11); return {}; }
    spend(5 + 7 + 13 + 4 + 12);
    return step(ix, 0x80, (~M[0x5BA2]) & 255);
  });
  P.def(0xB4BB, 'snd_step', r => {
    const ix = r.ix & 0xFFFF;
    spend(17 + 19 + 7);
    if (M[ix] & 1) { spend(11); return {}; }
    spend(5 + 7 + 13);
    return step(ix, 0x60, M[0x5BA2]);
  });
  P.def(0xB4C1, 'snd_step_any', r => { spend(17 + 7 + 13); return step(r.ix & 0xFFFF, 0x60, M[0x5BA2]); });
};
})(typeof window !== 'undefined' ? window : globalThis);
