// The interrupt and what it does each frame: the frame counter, the objects' timers, the pause
// key, the controls and the combat meter, and the calls into the 128's sound driver in bank 4
// ($8456-$85E0).
(function (root) {
'use strict';
(root.SBGroups = root.SBGroups || {}).irq = P => {
  const M = P.M;

  // irq ($8456): every frame, through IM 2's table at $FE00 and the JP at $FDFD. The frame's
  // timers run while the operand at $845F is 0 (in play), then the sound driver.
  P.def(0x8456, 'irq', function () {
    if (M[0x845F] === 0) P.frame_timers({});
    P.sound_irq({});
  });

  // frame_timers ($8472): the frame counter (the word at $8473, LD HL's operand) counts on; each
  // active object's timers count down: the byte at $1D to 0, and unless the game is paused the
  // word at $1E, which sets bit 5 of $10 when it runs out (and clears $6651 for slot $65). P held
  // pauses ($664C bit 7). Then the controls: the byte read is kept at $850D for read_direction;
  // fire held charges the combat meter ($6645) by the rate at $6644 up to $20, or ends the game
  // over's wait (bit 6 of $6652 set: bit 7 set too); fire let go strikes: the meter falls back to
  // its least ($6647), and when Hiro is free the meter he let go at goes to $69E3 and the move to
  // $6650: 1 a punch (below 9), 2 a high kick (below $19), 3 a low sweep.
  P.def(0x8472, 'frame_timers', r => {
    P.setw(0x8473, P.w(0x8473) + 1);
    for (let h = 0x5D; h < 0x67; h++) {
      const s = h << 8;
      if (!(M[s + 2] & 1)) continue;
      if (M[s + 0x1D]) M[s + 0x1D]--;
      if (M[0x664C] & 0x80) continue;
      let de = M[s + 0x1E] | M[s + 0x1F] << 8;
      if (!de) continue;
      de = (de - 1) & 0xFFFF;
      M[s + 0x1F] = de >> 8; M[s + 0x1E] = de & 255;
      if (de) continue;
      M[s + 0x10] |= 0x20;
      if (h === 0x65) M[0x6651] = 0;
    }
    if (!(P.io.in(0xDFFE) & 1)) M[0x664C] = 0x80;
    const e = M[0x6648];
    let a = P.read_controls({}).a;
    M[0x850D] = a;
    a &= M[0x84CA];
    M[0x6648] = a;
    if (!a) {
      if (M[0x6652] & 0x40) { M[0x6652] |= 0x80; return {}; }
      let v = M[0x6644] + M[0x6645];
      if (v >= 0x21) v = 0x20;
      M[0x6645] = v;
      return {};
    }
    if (!(a ^ e)) return {};
    const c = M[0x6645];
    M[0x6645] = M[0x6647];
    if (!P.hiro_free({}).zf) return {};
    if (M[0x6602] & 1) return {};
    M[0x69E3] = c;
    M[0x6650] = c >= 0x19 ? 3 : c >= 9 ? 2 : 1;
    return {};
  });

  // read_direction ($850C): the control byte the interrupt last read (the operand at $850D);
  // $850E the one in A. Carry set when a direction is held: D -1 left or +1 right, E -1 up or +1
  // down. The mask, the first shift and the four INC and DEC are the joystick menu's (the cursor
  // keys' here): each is read from the code.
  const step = (op, d, e) => {
    if (op === 0x14) d++; else if (op === 0x15) d--; else if (op === 0x1C) e++; else if (op === 0x1D) e--;
    else if (op !== 0) throw new Error('read_direction: opcode $' + op.toString(16));
    return [d & 255, e & 255];
  };
  const rra = (a, cf) => [(a >> 1) | (cf ? 0x80 : 0), !!(a & 1)];
  P.def(0x850C, 'read_direction', r => P.read_direction_a({ a: P.irqByte(0x850D), d: r.d, e: r.e }));
  P.def(0x850E, 'read_direction_a', r => {
    let a = r.a & M[0x850F];
    if (a === M[0x8511]) return { cf: false, zf: true, a, d: r.d, e: r.e };
    let cf;
    if (M[0x8513] === 0x1F) [a, cf] = rra(a, false);
    else if (M[0x8513] !== 0) throw new Error('read_direction: opcode at $8513 $' + M[0x8513].toString(16));
    let d = 0, e = 0;
    for (const at of [0x851A, 0x851E, 0x8522, 0x8526]) {
      [a, cf] = rra(a, cf);
      if (!cf) [d, e] = step(M[at], d, e);
    }
    return { cf: true, d, e, de: d << 8 | e, a };
  }, false);

  // read_controls ($8529): the controls, as the joystick menu's choice wrote this code (its four
  // forms told apart by their bytes): Z when fire is held, and A the bits read, each 0 when held.
  // The cursor keys (4): bit 0 fire (0), bit 1 left (5, or 9), bit 2 right (8), bit 3 up (7), bit
  // 4 down (6). A row of the keyboard read whole (Sinclair 1 and 2: LD A,row; IN A,($FE); BIT n,A)
  // or the Kempston interface's port $1F inverted (IN A,($1F); CPL; BIT 4,A).
  P.def(0x8529, 'read_controls', r => {
    const bit = op => (op - 0x47) >> 3;
    if (M[0x8529] === 0xDB && M[0x852A] === 0x1F) {
      const a = ~P.io.in(((r.a || 0) << 8) | 0x1F) & 255;
      return { a, zf: !(a >> bit(M[0x852D]) & 1) };
    }
    if (M[0x8529] === 0x3E && M[0x852D] === 0xCB) {
      const a = P.io.in(M[0x852A] << 8 | M[0x852C]);
      return { a, zf: !(a >> bit(M[0x852E]) & 1) };
    }
    if (M[0x8529] !== 0x3E || M[0x852D] !== 0xF6) throw new Error('read_controls: code at $8529 not one of the menu\'s');
    let a = P.io.in(M[0x852A] << 8 | 0xFE) | M[0x852E];
    for (let i = 0; i < 3; i++) a = (a >> 1 | (a & 1) << 7) & 255;
    const c = a;
    a = P.io.in(M[0x8534] << 8 | 0xFE) & c;
    return { a, c, zf: !(a & 1) };
  });

  // sound_irq ($853F): bank 4 paged in, the driver's requests and its frame (sound_requests), the
  // driver's byte at $D0A2 copied to $9BA3, and the game's bank (from $8450) paged back.
  P.def(0x853F, 'sound_irq', () => {
    P.io.out(0x7FFD, 0x14);
    P.sound_requests({});
    M[0x9BA3] = M[0xD0A2];
    P.io.out(0x7FFD, M[0x8450]);
    return {};
  });
  // sound_requests ($8558): a tune asked for at $8452 ($FF silence, $FE nothing new) starts
  // (start_tune with its number), and while one plays its frame is played; when it ends, a tune
  // whose number has bit 7 set starts again, and tune 2 (the game's start) is followed by tune
  // $81 unless the effects were chosen ($8455). With no tune, an effect asked for at $8454 ($FF
  // none) starts (start_effect), and the frame is played.
  P.def(0x8558, 'sound_requests', () => {
    for (;;) {
      let a = M[0x8452];
      if (a === 0xFF) {
        if (M[0xC006]) P.silence({});
        break;
      }
      M[0x8452] = 0xFE;
      if (a !== 0xFE) { M[0x8453] = a; P.start_tune({ a: a & 0x0F }); }
      if (M[0xC006]) return P.play_frame({});
      a = M[0x8453];
      if (a & 0x80) { M[0x8452] = a; continue; }
      if (a !== 2 || M[0x8455]) break;
      M[0x8452] = 0x81;
    }
    const a = M[0x8454];
    M[0x8454] = 0xFF;
    if (a === 0xFF) return P.play_frame({});
    return P.start_effect({ a });
  });

  // title_music_toggle ($859E): on the title, Z when fire is held; else left or right chooses
  // music ($8455 = 0) or effects ($8455 = 1) and prints which. NZ out.
  P.def(0x859E, 'title_music_toggle', () => {
    const rc = P.read_controls({});
    P.ei();
    if (rc.zf) return { zf: true };
    const rd = P.read_direction_a({ a: rc.a });
    if (!rd.cf || !rd.d) return { zf: false, a: 1 };
    M[0x8455] = rd.d < 0x80 ? rd.d : 0;
    P.print_sound_choice({});
    return { zf: false, a: 1 };
  });
  // print_sound_choice ($85B3): MUSIC or SOUND FX printed on the title, by $8455.
  P.def(0x85B3, 'print_sound_choice', () => P.print_string({ hl: M[0x8455] & 1 ? 0x8225 : 0x821E }), false);
};
})(typeof window !== 'undefined' ? window : globalThis);
