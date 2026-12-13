// The sound effects, played a frame at a time from the interrupt: on the beeper ($C96A), the
// speaker toggled from timing loops while the interrupt runs; on the 128K's sound chip ($7CFB),
// its fourteen registers written once a frame. The request byte $FF58 asks for effects by its
// bits; the highest set wins unless a higher one is playing ($FF59).
//
// Each write to port $FE goes through P.io.out(port, value, T), T the T-states the port has counted
// (P.T) when the OUT starts, as the game's loops take them on an uncontended 48K, and P.NI.beep
// adds up the T-states the beeper's loops take inside the interrupt, which hold the game up.
(function (root) {
'use strict';
const G = root.ATGroups = root.ATGroups || {};

// The beeper's missile noise ($CA34) sends bit 4 of a running value to the speaker, 256 steps a
// frame through the ROM's bytes: e = RRCA(e XOR the byte). The ROM is not carried: for each 256
// bytes from $0000 to $2FFF this is, for its 256 steps, bit 4 of the value the bytes alone make
// (started from 0), 32 bytes, and then that value after the 256, which XORs with the value
// carried in. The speaker's bit at step k is bit 4 of e carried in rotated k + 1 places right,
// XOR the table's bit; ATPort.noiseTable makes the table from a ROM.
function noiseTable(rom) {
  const t = new Uint8Array(0x30 * 33);
  for (let h = 0; h < 0x30; h++) {
    let g = 0;
    for (let k = 0; k < 256; k++) {
      const a = rom[h * 256 + k] ^ g;
      g = ((a >> 1) | (a << 7)) & 255;
      if (g & 0x10) t[h * 33 + (k >> 3)] |= 0x80 >> (k & 7);
    }
    t[h * 33 + 32] = g;
  }
  return t;
}

G.sound = function (P) {
  const M = P.M, w = P.w, setw = P.setw;
  P.T = P.T || 0;
  const spend = t => { P.T += t; };
  // DJNZ with B = n (0 is 256): 13 a turn, 8 for the last; DEC A / JR NZ: 16 and 11
  const djnz = n => ((n & 255) || 256) * 13 - 5;
  const decLoop = n => ((n & 255) || 256) * 16 - 5;
  const beep = v => { P.io.out(0xFE, v & 255, P.T); spend(11); };

  // beeper_effects ($C96A): with the AY chosen ($FF57 = 2) the chip's effects instead; on the
  // beeper the request ranked and the effect played for this frame
  P.def(0xC96A, 'beeper_effects', function (r) {
    const t0 = P.T;
    try {
      const s = M[0xFF57];
      spend(17);
      if (!s) { spend(22); return {}; }
      spend(24);
      if (s === 2) return P.sound_effects({});
      const c = rank();
      P.NI.beep = P.NI.beep || 0;
      M[0xCABD] = c.fresh;
      M[0xFF58] &= 1;
      spend(59);
      const e = M[0xFF59];
      const order = [6, 5, 4, 3, 2];
      const at = order.indexOf(e);
      if (at < 0) { spend(85 + 10); return {}; }
      spend(17 * (at + 1));
      ({ 6: effect6, 5: effect5, 4: effect4, 3: effect3, 2: effect2 })[e]();
      spend(20);
      return {};
    } finally {
      P.NI.beep = (P.NI.beep || 0) + (P.T - t0);
    }
  });
  // the highest bit of $FF58 (8 for bit 7, 0 for none) against the effect playing: the new one
  // starts ($FF59 and the fresh flag) unless the one playing is higher
  const rank = () => {
    spend(23);
    const a = M[0xFF58];
    let c = 8;
    for (let i = 7; i >= 0; i--) {
      if (a & (1 << i)) { spend(16); break; }
      c--;
      spend(i ? 28 : 23);
    }
    spend(17);
    const cur = M[0xFF59];
    if (cur === c) { spend(12 + 36); M[0xFF59] = c; return { c, fresh: 1 }; }
    spend(7);
    if (cur > c) { spend(12 + 4); return { c, fresh: 0 }; }
    spend(7 + 36);
    M[0xFF59] = c;
    return { c, fresh: 1 };
  };
  // effect 6 ($C9BA): five bleeps of 24 edges, twelve frames apart
  const effect6 = () => {
    spend(17);
    if (M[0xCABD]) { spend(7 + 37); M[0xCABE] = 5; M[0xCABF] = 0; } else spend(12);
    spend(17);
    if (M[0xCABF]) { spend(7 + 4 + 13 + 12); M[0xCABF]--; return; }
    spend(12 + 20);
    let a = M[0xFF5A];
    for (let c = 0x18; c > 0; c--) { a ^= 0x10; spend(7); beep(a); spend(7 + djnz(0x90) + 4 + (c > 1 ? 12 : 7)); }
    spend(30);
    M[0xCABE] = (M[0xCABE] - 1) & 255;
    if (!M[0xCABE]) { spend(12 + 13); M[0xFF59] = 0; } else { spend(7 + 7 + 13 + 12); M[0xCABF] = 0x0C; }
  };
  // pulses of bit 4 of the bytes from HL, B of them, each followed by a loop of C turns
  const pulses = (hl, b, c) => {
    const d = M[0xFF5A];
    for (; b > 0; b--) { spend(21); beep((M[hl] & 0x10) | d); hl = (hl + 1) & 0xFFFF; spend(4 + decLoop(c) + (b > 1 ? 13 : 8)); }
  };
  // effect 5 ($C9FB): 24 pulses from the bytes of its own code, every other frame for 16 frames
  const effect5 = () => {
    spend(17);
    if (M[0xCABD]) { spend(7 + 20); M[0xCABF] = 0x10; } else spend(12);
    spend(21);
    if (!(M[0xCABF] & 1)) { spend(7 + 44); pulses(0xC9FB, 0x18, 8); } else spend(12);
    spend(30);
    M[0xCABF] = (M[0xCABF] - 1) & 255;
    if (!M[0xCABF]) { spend(7 + 13); M[0xFF59] = 0; } else spend(12);
  };
  // effect 4 ($CA34): the missile's noise, 256 steps through the ROM's bytes from $CAC0
  const effect4 = () => {
    const d = M[0xFF5A];
    let hl = w(0xCAC0), e = M[0xCAC2];
    spend(57);
    const t = P.NOISE || (P.NOISE = noiseTable(M));
    const h = (hl >> 8) % 0x30, base = h * 33;
    for (let k = 0; k < 256; k++) {
      const n = (4 + k + 1) & 7;
      const bit = ((e >> n) & 1) ^ ((t[base + (k >> 3)] >> (7 - (k & 7))) & 1);
      spend(30);
      beep((bit << 4) | d);
      spend(542);
    }
    // what the game leaves: HL at the next 256 bytes, and E
    e ^= t[base + 32];
    hl = (((((hl >> 8) + 1) & 0x2F) << 8) | (hl & 255)) & 0xFFFF;
    setw(0xCAC0, hl);
    M[0xCAC2] = e;
    M[0xFF59] = 0;
    spend(85 - 20);
  };
  // effect 3 ($CA65): the cannon, 48 pulses from the bytes of its own code
  const effect3 = () => {
    spend(44);
    pulses(0xCA65, 0x30, 0x10);
    M[0xFF59] = 0;
    spend(13);
  };
  // effect 2 ($CA83): the SAM's warning, 16 edges
  const effect2 = () => {
    spend(20);
    let a = M[0xFF5A];
    for (let c = 0x10; c > 0; c--) { a ^= 0x10; spend(7); beep(a); spend(7 + djnz(0x90) + 4 + (c > 1 ? 12 : 7)); }
    spend(4 + 13);
    M[0xFF59] = 0;
  };

  // --- the 128K's sound chip

  // write_sound_registers ($7EC8): the fourteen registers from HL
  P.def(0x7EC8, 'write_sound_registers', function (r) {
    let hl = r.hl !== undefined ? r.hl : (r.h << 8 | r.l);
    spend(44 + 4);
    for (let a = 0; a < 14; a++) {
      const d = M[hl]; hl = (hl + 1) & 0xFFFF;
      spend(23); P.io.out(0xFFFD, a, P.T); spend(12 + 7); P.io.out(0xBFFD, d, P.T); spend(12 + 11 + (a < 13 ? 12 : 7));
    }
    spend(50);
    return {};
  });
  P.def(0x7E37, 'reset_sound_registers', function (r) { M.copyWithin(0x7EE2, 0x7EF0, 0x7EF0 + 14); return {}; });

  // sound_effects ($7CFB): the request ranked as on the beeper, and a frame of the effect playing:
  // 7, 2 and 6 tones for a few frames; 5, 4 and 3 noise sweeps; 1 the engine's noise from the
  // thrust; none, silence. The requests are cleared, but for the engine's bit
  P.def(0x7CFB, 'sound_effects', function (r) {
    const a = M[0xFF58];
    let c = 8;
    for (let i = 7; i >= 0; i--) { if (a & (1 << i)) break; c--; }
    const cur = M[0xFF59];
    if (cur === c || cur < c) { M[0xFF59] = c; M[0x7EC6] = 1; } else M[0x7EC6] = 0;
    switch (M[0xFF59]) {
      case 7: return tones(0x7E29, 2);
      case 6: {
        if (M[0x7EC6]) M[0x7EC7] = 0x0C;
        if (!(M[0x7EC7] & 3)) P.write_sound_registers({ hl: 0x7D78 });
        M[0x7EC7] = (M[0x7EC7] - 1) & 255;
        if (M[0x7EC7]) return clearRequests();
        M[0xFF59] = 0;
        return P.sound_effects({});
      }
      case 5: return P.noise_sweep({ hl: 0x7D8C });
      case 4: return P.effect_4({});
      case 3: return P.effect_3({});
      case 2: return tones(0x7DFB, 3);
      case 1: {
        if (M[0x7EC6]) { P.reset_sound_registers({}); M[0x7EE9] = 7; }
        M[0x7EE8] = (~M[0xFF20]) & 0x1F;
        const v = ((M[0xFF20] >> 2) & 0x0F) + 4;
        M[0x7EEA] = M[0x7EEB] = M[0x7EEC] = v;
        P.write_sound_registers({ hl: 0x7EE2 });
        return clearRequests();
      }
    }
    P.write_sound_registers({ hl: 0x7EF0 });
    return clearRequests();
  });
  const clearRequests = () => { M[0xFF58] &= 1; return {}; };
  const tones = (hl, n) => {
    if (M[0x7EC6]) { P.write_sound_registers({ hl }); M[0x7EC7] = n; }
    M[0x7EC7] = (M[0x7EC7] - 1) & 255;
    if (!M[0x7EC7]) M[0xFF59] = 0;
    return clearRequests();
  };
  P.def(0x7D91, 'effect_4', function (r) { return P.noise_sweep({ hl: 0x7D97 }); });
  P.def(0x7D9C, 'effect_3', function (r) { return P.noise_sweep({ hl: 0x7DA2 }); });
  // noise_sweep ($7E43): from its five settings (frames, noise period and the frames between its
  // rises, volume and the frames between its falls), a frame of noise on the three channels
  P.def(0x7E43, 'noise_sweep', function (r) {
    const hl = r.hl !== undefined ? r.hl : (r.h << 8 | r.l);
    if (M[0x7EC6]) {
      M.copyWithin(0x7EBF, hl, hl + 5);
      P.reset_sound_registers({});
      M[0x7EC7] = M[0x7EBF]; M[0x7EC4] = M[0x7EC1]; M[0x7EC5] = M[0x7EC3];
      M[0x7EE9] = 7;
    }
    M[0x7EE8] = M[0x7EC0];
    M[0x7EEA] = M[0x7EEB] = M[0x7EEC] = M[0x7EC2];
    M[0x7EC4] = (M[0x7EC4] - 1) & 255;
    if (!M[0x7EC4]) { M[0x7EC0] = (M[0x7EC0] + 1) & 255; M[0x7EC4] = M[0x7EC1]; }
    M[0x7EC5] = (M[0x7EC5] - 1) & 255;
    if (!M[0x7EC5]) { M[0x7EC2] = (M[0x7EC2] - 1) & 255; M[0x7EC5] = M[0x7EC3]; }
    P.write_sound_registers({ hl: 0x7EE2 });
    M[0x7EC7] = (M[0x7EC7] - 1) & 255;
    if (M[0x7EC7]) return clearRequests();
    M[0xFF59] = 0;
    return P.sound_effects({});
  });
};
root.ATSound = { noiseTable };
})(typeof window !== 'undefined' ? window : globalThis);
