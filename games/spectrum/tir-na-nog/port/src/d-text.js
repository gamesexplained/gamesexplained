// Text and the options (the group whose jump table is at $891C): printing a character, messages,
// the exits and doors at the ends of paths, the options and the tape.
(function (root) {
'use strict';
const G = root.TNGroups = root.TNGroups || {};

G.text = P => {
  const M = P.M, V = root.TNV;
  // print_char ($8CFE): the ROM's font for codes below Q ($51), the game's own (at $FC00 + 8 x
  // code, loaded at $FD00) from Q up; the play buffer lies over the game's font below Q.
  P.def(0x8CFE, 'print_char', r => {
    P.setw(0x5C36, r.a < 0x51 ? 0x3C00 : 0xFC00);
    P.rom_print({ a: r.a });
    return {};
  });

  // message ($89AF): a message on the line under the view. Its text follows the CALL in the
  // caller's code (r.text here), up to a ^: ten attribute cells of the line blacked out, a beep,
  // the message's time ($E006) set, then AT 1,6 with PAPER 0, INK 5 and BRIGHT 1 (the codes at
  // $89CD) and the text. Returns in after the address past the ^, where the caller goes on.
  P.def(0x89AF, 'message', r => {
    for (let i = 0; i < 10; i++) P.wr(0x5A26 + i, M[0xDF91 + i]);
    P.rom_beeper({ de: 5, hl: 0x02BC });
    P.wr(0xE006, 0x2D);
    P.printInline(0x89CD);
    return { after: P.printInline(r.text) };
  });
  P.INLINE.add('message');

  // ---- the doors at the ends of paths ------------------------------------------------------------
  // A door's record, 12 bytes: +0 and +1 its X and Y halved, +2 its shape, +3 the way it faces (bits
  // 4-5), +4 its kind (bits 0-3; bit 7 locked until $DFCE bit 7 is set), +5 the shape of the object
  // that opens it (0 for none), +6 the area it is in (0 for every area). Kind 0 leads to another
  // area: +7 the area, +8 and +9 the hero's X and Y there halved, +10 the camera's direction there.
  // Kind 1 leads into a room (area $32): +7 and +8 the sky's and ground's colours, +9 where the
  // room's loose objects start, +10 the creature in the room (1 to 3 from the table at $8A8D). Kinds
  // 2 to 4 lead into a passage (area $33) of three lengths, between this door and the one +10 and
  // +11 point to.
  const DOOR_DIR = 0x89DC, DOOR_TURN = 0x89DD, DOOR_REC = 0x89DE;
  // exits ($89E0): the hero has reached the end of a path walking the way r.a. One of the two doors
  // he last stood by ($DFF9, $DFFB) within 12 units ahead of him (along the camera's axis) is the
  // one he goes through: $E004 is set to 1, unless the door needs an object he does not carry, when
  // the message is "locked" (if no message shows).
  P.def(0x89E0, 'exits', r => {
    P.wr(DOOR_DIR, r.a);
    P.wr(DOOR_TURN, (M[V.CAMERA] + M[V.ROTATION]) & 3);
    const cam = M[V.CAMERA];
    const pos = P.w(cam & 1 ? V.X : V.Y);
    const step = cam & 2 ? 0xFFF4 : 12;
    const ahead = (r.a === 2 ? pos - step : pos + step) & 0xFFFF;
    const lo = Math.min(pos, ahead), hi = Math.max(pos, ahead);
    for (let k = 0; k < 2; k++) {
      const ix = P.w(0xDFF9 + 2 * k);
      if (!ix) return {};
      const at = 2 * M[cam & 1 ? ix : ix + 1];
      if (at < lo || at >= hi) continue;
      P.setw(DOOR_REC, ix);
      const key = M[ix + 5];
      if (key) {
        let rec = 0xDFC3;
        for (;;) {
          rec = P.w(rec + 4);
          if (!rec) {
            if (M[V.MSG_TIME]) return {};
            P.message({ text: 0x8A76 });
            return {};
          }
          if (M[rec + 2] === key) break;
        }
      }
      P.wr(V.DOOR, 1);
      return {};
    }
    return {};
  });

  // through_door ($8A93): the hero goes through the door exits found ($89DE), by its kind; then the
  // scene is drawn
  const copy = (from, to, n) => { for (let i = 0; i < n; i++) P.wr(to + i, M[(from + i) & 0xFFFF]); };
  const sign = ix => (M[ix + 2] === 0x4A ? 0x4A : 0x40);
  const faces = ix => (M[ix + 3] >> 4) & 3;
  // where a room's or passage's loose objects start: +9 x 2 (in a byte) into the list at $DFFF,
  // or into the area's own list ($DFE7) when +6 is 0
  const objectsAt = ix => ((M[ix + 9] << 1) & 255) + P.w(M[ix + 6] ? 0xDFFF : 0xDFE7) & 0xFFFF;
  P.def(0x8A93, 'through_door', () => {
    P.clear_creatures({});
    let ix = P.w(DOOR_REC);
    const kind = M[ix + 4] & 0x0F;
    if (kind === 0) {
      P.setw(V.X, 2 * M[ix + 8]);
      P.setw(V.Y, 2 * M[ix + 9]);
      const from = M[V.AREA];
      P.select_area({ a: M[ix + 7] });
      P.show_name({ ix });
      // area $11's way out leads back through the door the hero came in by, from any outdoor area
      if (M[ix + 7] === 0x11 && from !== 0x32 && from !== 0x33 && from !== 0x11) {
        const b = P.w(V.AREA_REC + 2);
        const d = (b + 6 + M[(b + 4) & 0xFFFF]) & 0xFFFF;
        P.wr(d + 5, M[ix + 5]);
        P.wr(d + 7, from);
        copy(ix, d + 8, 2);
        P.wr(d + 10, (M[ix + 3] >> 4) & 0x0F);
      }
      P.wr(V.CAMERA, (M[ix + 10] - 1) & 3);
      if (M[V.FACING] !== 2) P.wr(V.CAMERA, (M[ix + 10] + 1) & 3);
      return P.draw_scene({});
    }
    let y = 0x60, d = 0, e = 2;
    if (kind === 1) {
      // a room: its creature, if it has one, made at X 100, Y 167 (in the door's record, when no
      // record is free)
      const who = M[ix + 10];
      if (who) {
        const t = 0x8A8D + 2 * (who - 1);
        const o = P.new_creature({});
        if (o.ix !== undefined) ix = o.ix;
        P.wr(ix + 3, M[t]); P.wr(ix + 4, M[t + 1]);
        P.wr(ix + 11, 0xBF);
        P.setw(ix + 5, 0x64);
        P.setw(ix + 7, 0xA7);
      }
      ix = P.w(DOOR_REC);
      P.wr(0x896D, M[ix + 5]);
      P.wr(0x896F, M[V.AREA]);
      P.wr(V.AREA, 0x32);
      P.wr(0x896A, sign(ix));
      P.wr(0x8970, M[ix]); P.wr(0x8971, M[ix + 1]); P.wr(0x8972, faces(ix));
      P.setw(0x8945, objectsAt(ix));
      copy(0x893D, V.AREA_REC, 16);
      copy(V.ZEROS, V.AREA_REC + 16, 10);
      P.wr(V.SKY, M[ix + 7]); P.wr(V.GROUND, M[ix + 8]);
      if (M[ix + 10] >= 2) P.wr(V.HORIZON, 2);
    } else {
      // a passage, 196, 140 or 222 units long
      const len = { 2: 0xC4, 3: 0x8C, 4: 0xDE }[kind];
      if (len === undefined) return {};
      let a = len >> 1;
      P.wr(0x89AB, a);
      P.wr(0x8995, a += 2);
      P.wr(0x898C, a + 3);
      P.wr(0x8984, M[ix + 5]);
      P.wr(0x8986, M[V.AREA]);
      P.wr(0x8981, sign(ix));
      P.wr(0x8987, M[ix]); P.wr(0x8988, M[ix + 1]); P.wr(0x8989, faces(ix));
      P.setw(0x8955, objectsAt(ix));
      copy(0x894D, V.AREA_REC, 16);
      copy(V.ZEROS, V.AREA_REC + 16, 10);
      P.wr(V.SKY, M[ix + 7]); P.wr(V.GROUND, M[ix + 8]);
      // the door at the passage's other end
      ix = P.w(ix + 10);
      P.wr(0x8999, M[ix + 5]);
      P.wr(0x899B, M[ix + 6] || M[V.AREA]);
      P.wr(V.AREA, 0x33);
      P.wr(0x8996, sign(ix));
      P.wr(0x899C, M[ix]); P.wr(0x899D, M[ix + 1]); P.wr(0x899E, faces(ix));
      if (M[ix + 9] & 0x80) {
        // entered from its far end: the two ends' doors swapped, the hero at the far end
        const t0 = M[0x8981];
        P.wr(0x8981, M[0x8996]); P.wr(0x8996, t0);
        for (let i = 0; i < 8; i++) {
          const t = M[0x8983 + i];
          P.wr(0x8983 + i, M[0x8998 + i]);
          P.wr(0x8998 + i, t);
        }
        y = 2 * M[0x8995]; d = 2; e = 0;
      }
    }
    P.setw(V.Y, y);
    P.setw(V.X, 0x64);
    const l = M[DOOR_DIR] === 2 ? e : d;
    P.wr(V.CAMERA, l);
    P.wr(V.ROTATION, (M[DOOR_TURN] - l) & 3);
    return P.draw_scene({});
  });

  // ---- the creatures of this group ---------------------------------------------------------------
  const dist = (a, b) => P.abs_diff({ hl: a, de: b }).hl;
  const gone = ix => { P.wr(V.ASKED, 0); P.wr(ix + 11, 0); return { ix }; };
  // guardian_rise ($8D11): the shape the guardian raises in front of the hero, two lines a pass
  // from Y $A9 up to $B3, when it goes (+13 bit 1 clear: the hero dies) or sinks back from $AF
  // and goes at $A9 (bit 1 set: he carried what lets him pass)
  P.def(0x8D11, 'guardian_rise', r => {
    const ix = r.ix;
    if (M[ix + 13] & 1) {
      const a = (M[ix + 7] + 2) & 255;
      P.wr(ix + 7, a);
      if (a === 0xB3) {
        P.wr(ix + 13, M[ix + 13] & 0xFE);
        if (!(M[ix + 13] & 2)) { P.wr(ix + 11, 0); return { ix }; }
        P.wr(ix + 7, 0xAF);
      }
    } else {
      const a = (M[ix + 7] - 2) & 255;
      if (a === 0xA9) { P.wr(ix + 11, 0); return { ix }; }
      P.wr(ix + 7, a);
    }
    P.wr(ix + 9, 0x18); P.wr(ix + 12, 1);
    return P.draw_creature({ ix });
  });
  // blink ($8D50): shape $C5's eyes, open (shape $C6) for 48 passes and shut ($C7) for 2, seen
  // while the camera looks along Y and the hero is within 34 units; past 39 units they go
  P.def(0x8D50, 'blink', r => {
    const ix = r.ix;
    const open = () => { P.wr(ix + 11, 0xC6); P.wr(ix + 10, 0x30); };
    const a = M[ix + 10];
    if (!a) open();
    else {
      P.wr(ix + 10, a - 1);
      if (a === 1) {
        if (M[ix + 11] === 0xC6) { P.wr(ix + 11, 0xC7); P.wr(ix + 10, 2); } else open();
      }
    }
    if (M[V.CAMERA] & 1) return { ix };
    const d = dist(P.w(V.Y), P.w(ix + 7));
    if (d < 0x22) { P.wr(ix + 9, 0x23); P.wr(ix + 12, 1); return P.draw_creature({ ix }); }
    if (d - 0x22 < 5) return { ix };
    P.wr(ix + 11, 0);
    return { ix };
  });
  // $8DA6: a RET in the table's slot at $892E, which nothing uses
  P.def(0x8DA6, 'no_creature', r => ({ ix: r.ix }));

  // The two carved stones. Each has a table of five objects (3 bytes each: the object's shape, the
  // letter cut into the stone when it is put down in front of it, and where in the stone's
  // picture, from +16 and +17, in +18 columns). Within 7 units of the stone, $E007 is 1, so that
  // any object put down there sets $E008 bit 7; the stone then looks up the object last put down
  // ($E00B), and if it is in its table, the entry is crossed off and its letter cut.
  function stone(ix, d) {
    if (d > 0x22) return gone(ix);
    if (d === 0x22) return { ix };
    if (!M[ix + 13]) {
      if (d >= 7) return { ix };
      P.wr(V.ASKED, 1);
      P.wr(ix + 13, 1);
      return { ix };
    }
    if (M[0xE008] & 0x80) {
      P.wr(0xE008, M[0xE008] & 0x7F);
      const a = M[(P.w(0xE00B) + 2) & 0xFFFF];
      let hl = P.w(ix + 14);
      for (let b = 5; b; b--, hl = (hl + 3) & 0xFFFF) {
        if (M[hl] !== a) continue;
        P.wr(hl, 0);
        const letter = M[hl + 1];
        if (letter) {
          P.letter_on_shape({ a: letter, hl: (M[hl + 2] + P.w(ix + 16)) & 0xFFFF, de: 0x9436, bc: M[ix + 18] });
          P.draw_scene_cols({});
        }
        break;
      }
    }
    if (d < 7) return { ix };
    P.wr(V.ASKED, 0);
    P.wr(ix + 13, 0);
    return { ix };
  }
  // seal_stone ($8DB6, shape $C4): seen with the camera's direction 0; once all five of its
  // objects ($8DA7) are crossed off, the seal flashes (seal_flash)
  P.def(0x8DB6, 'seal_stone', r => {
    const ix = r.ix;
    if (M[V.CAMERA] !== 0) return gone(ix);
    P.setw(ix + 14, 0x8DA7);
    let hl = 0x8DA7, b = 5;
    for (; b; b--, hl += 3) if (M[hl]) break;
    if (!b) return P.seal_flash({ ix });
    P.setw(ix + 16, P.w(0x9344));
    P.wr(ix + 18, 5);
    return stone(ix, dist(P.w(V.Y), P.w(ix + 7)));
  });
  // ogham_stone ($8DFC, shape $57): seen with the camera's direction 3; its objects at $8DED
  P.def(0x8DFC, 'ogham_stone', r => {
    const ix = r.ix;
    if (M[V.CAMERA] !== 3) return gone(ix);
    P.setw(ix + 14, 0x8DED);
    P.setw(ix + 16, P.w(0x9190));
    P.wr(ix + 18, 2);
    return stone(ix, dist(P.w(V.X), P.w(ix + 5)));
  });

  // ---- the options and the tape ------------------------------------------------------------------
  const LAST_K = 0x5C08, DF_SZ = 0x5C6B, BORDCR = 0x5C48;
  // the loops that wait for a key read LAST_K where it is (its own byte), turn by turn
  const key = function* () { P.store(LAST_K, 0); let k; while (!(k = M[LAST_K])) yield; return k; };
  const space = () => !(P.inp(0x7FFE) & 1);
  // The cassette. SA-BYTES ($04C6, entered past the push of SA/LD-RET) and LD-BYTES ($0562,
  // entered at LD-BREAK, after the game's own set-up) are the ROM's. Here a block takes half a
  // second (P.TAPE_T, with the interrupts off, as the ROM has them), where a real tape takes from
  // five seconds to over three minutes. P.io.tape is the tape: save(flag, bytes) takes a block,
  // and find(header) gives the file whose 17-byte header is the one given, { header, bytes }, or
  // nothing. A save with SPACE (BREAK) held stops at once; a load with SPACE held, or with no
  // such file on the tape, waits as the ROM does on a silent tape, until SPACE is pressed.
  P.TAPE_T = 25 * 69888;
  let want = null;
  P.SA_BYTES = function* (ix, de, flag) {
    P.ints(false);
    if (space()) { yield { tstates: P.TAPE_T }; return false; }
    const bytes = new Uint8Array(de);
    for (let i = 0; i < de; i++) bytes[i] = M[(ix + i) & 0xFFFF];
    if (P.io.tape && P.io.tape.save) P.io.tape.save(flag, bytes);
    yield { tstates: P.TAPE_T };
    return true;
  };
  P.LD_BYTES = function* (ix, de, flag) {
    P.ints(false);
    const tape = P.io.tape;
    const f = flag === 0 ? (tape && tape.find ? tape.find(M.slice(0x8EAF, 0x8EAF + 17)) : null) : want && { bytes: want };
    if (!f || space()) {
      while (!space()) yield;
      return false;
    }
    if (flag === 0) { for (let i = 0; i < 17; i++) P.wr(ix + i, f.header[i]); want = f.bytes; }
    else { for (let i = 0; i < Math.min(de, want.length); i++) P.wr(ix + i, want[i]); want = null; }
    yield { tstates: P.TAPE_T };
    return true;
  };
  // $8FD7, after either: the border black, the interrupts on, and SPACE abandons; else the ROM's
  // carry (true when the block went)
  const after = ok => {
    P.outp(0xFE, 0);
    P.ints(true);
    return space() ? 'abandon' : ok;
  };
  // abandoned ($8FE6): the word, five seconds (250 frames), and the options again
  function* abandoned() {
    P.printInline(0x8FE9);
    for (let i = 0; i < 250; i++) yield { halt: true, at: 0x8FF9 };
  }
  // version_letter ($8FFF): asks for a letter, A to Z (either case), and keeps it in the file's
  // name ($8EB3)
  function* versionLetter() {
    P.printInline(0x9002);
    P.store(LAST_K, 0);
    let a;
    for (;;) { a = M[LAST_K] & 0xDF; if (a >= 0x41 && a < 0x5B) break; yield; }
    P.wr(0x8EB3, a);
  }
  // save ($8F3E): the header ($8EAF, "TNN" and the letter) and then the game, $5E24 to $F535,
  // 40 frames apart
  function* save() {
    yield* versionLetter();
    P.printInline(0x8F44);
    yield* key();
    let ok = after(yield* P.SA_BYTES(0x8EAF, 0x11, 0));
    if (ok === true) {
      for (let i = 0; i < 40; i++) yield { halt: true, at: 0x8F7E };
      ok = after(yield* P.SA_BYTES(P.w(0x8EAB), P.w(0x8EAD), 0xFF));
      if (ok === true) return;
    }
    yield* abandoned();
  }
  // load ($8F93): headers read until one is the game's with the letter, then the game over the
  // one in memory
  function* load() {
    yield* versionLetter();
    for (;;) {
      P.outp(0xFE, 0x0F);
      const ok = after(yield* P.LD_BYTES(0xF608, 0x11, 0));
      if (ok === 'abandon') return yield* abandoned();
      if (!ok) continue;
      let same = true;
      for (let i = 0; i < 17; i++) if (M[0xF608 + i] !== M[0x8EAF + i]) same = false;
      if (same) break;
    }
    P.outp(0xFE, 0x0F);
    const ok = after(yield* P.LD_BYTES(P.w(0x8EAB), P.w(0x8EAD), 0xFF));
    if (ok !== true) yield* abandoned();
  }
  // options ($8EC0): the screen cleared, the menu, and 1 to play (the lower screen two lines
  // again), 2 to save or 3 to load, each back to the menu after
  P.def(0x8EC0, 'options', function* () {
    for (;;) {
      P.wr(DF_SZ, 0x18);
      for (let a = 0x4000; a < 0x5B00; a++) P.wr(a, 0);
      P.wr(BORDCR, 7);
      P.outp(0xFE, 0);
      P.printInline(0x8EDB);
      let k;
      do k = yield* key(); while (k < 0x31 || k > 0x33);
      if (k === 0x31) { P.wr(DF_SZ, 8); return {}; }
      if (k === 0x32) yield* save(); else yield* load();
    }
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
