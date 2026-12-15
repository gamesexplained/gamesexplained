// The main program (the group whose jump table is at $DF82): the start at the loader's hand-over,
// the main loop, the copy of the play buffer to the screen, the creature records' free list, and
// the hidden treasures. P.program() is the whole game from the hand-over, a generator (core.js):
// it yields { cp: a } at each checkpoint (P.CHECKPOINTS), the addresses where the main program
// calls a routine, { halt: true } after each HALT, and a bare yield for each turn of a loop that
// polls the keys or the frame counter.
(function (root) {
'use strict';
const G = root.TNGroups = root.TNGroups || {};

G.main = P => {
  const M = P.M, V = root.TNV;
  const FRAMES = 0x5C78, PASS_AT = 0xDF90;
  P.CHECKPOINTS = [0xF48E, 0xF491, 0xF494, 0xF4A4, 0xF4A9, 0xF4AC, 0xF507, 0xF50A, 0xF50D, 0xF510, 0xF513];
  P.HALTS = [0x8F7E, 0x8FF9];
  P.PASS_AT = 0xF507;

  // blit ($F429): the play buffer, 34 bytes a line, copied to the middle third of the screen
  // without its first and last columns, with the interrupts off
  P.def(0xF429, 'blit', () => {
    P.ints(false);
    let hl = 0xF609;
    for (let row = 0; row < 8; row++) {
      for (let line = 0; line < 8; line++) {
        const de = 0x4800 + row * 32 + line * 256;
        for (let i = 0; i < 32; i++) P.wr(de + i, M[hl + i]);
        hl += 34;
      }
    }
    P.ints(true);
    return {};
  });

  // link_free ($F461): B records of C bytes each from DE, each linked to the next by its first two
  // bytes, the last's link 0
  P.def(0xF461, 'link_free', r => {
    let de = r.de & 0xFFFF, hl = 0, b = (r.b - 1) & 255;
    do {
      hl = de;
      de = (de + r.c) & 0xFFFF;
      P.wr(hl, de & 255); P.wr(hl + 1, de >> 8);
      hl = (hl + 1) & 0xFFFF;
      b = (b - 1) & 255;
    } while (b);
    P.wr(de, 0); P.wr(de + 1, 0);
    return { a: 0, hl: (de + 1) & 0xFFFF, de: hl, b: 0, c: r.c };
  });
  // clear_creatures ($F472): the area's creature list emptied, and the five records of 20 bytes
  // at $93D0 made the free list
  P.def(0xF472, 'clear_creatures', () => {
    P.setw(0xDFC1, 0);
    P.setw(0xDFBB, 0x93D0);
    return P.link_free({ de: 0x93D0, b: 5, c: 0x14 });
  });

  // hidden_treasure ($F395, shapes $6F, $7E, $7F and $92): where a treasure of the table at $F34B
  // (each the shape, an object's record, and its name and description) is hidden. With the camera
  // looking along X and the hero within 5 units of it, carrying first an object with flag bit 4,
  // that object is the one asked for ($E007); put down there, it is taken and the treasure's
  // record put down instead ($E009, drop_object). The next pass the treasure's entry is crossed
  // off and the message is "treasure". Past 34 units the place goes.
  P.def(0xF395, 'hidden_treasure', r => {
    const ix = r.ix;
    const gone = () => { P.wr(V.ASKED, 0); P.wr(ix + 11, 0); return { ix }; };
    const offer = () => {
      const hl = P.w(0xDFC7);
      if (!hl) return { ix };
      const a = M[hl + 2];
      if (!(M[hl + 3] & 0x10)) return { ix };
      P.wr(V.ASKED, a); P.wr(0xE008, 0);
      P.wr(ix + 13, 1);
      return { ix };
    };
    if (!(M[V.CAMERA] & 1)) return gone();
    const d = P.abs_diff({ hl: P.w(V.X), de: P.w(ix + 5) }).hl;
    if (d >= 0x22) return gone();
    if (M[ix + 13]) {
      if (M[0xE008] & 0x40) {
        P.wr(P.w(0xE009) - 1, 0);
        P.message({ text: 0xF40E });
        return gone();
      }
      P.wr(V.ASKED, 0); P.wr(ix + 13, 0);
      return d < 5 ? offer() : { ix };
    }
    if (d >= 5) return { ix };
    let hl = 0xF34B;
    for (let n = 4; M[ix + 2] !== M[hl]; ) {
      if (!--n) return gone();
      hl = (hl + 7) & 0xFFFF;
      for (let bc = 100; bc; bc--) { const c = M[hl]; hl = (hl + 1) & 0xFFFF; if (c === 0x5E) break; }
    }
    P.setw(0xE009, hl + 1);
    return offer();
  });

  // main_loop ($F489): the options; the lower screen cleared and the creatures; the game resumed
  // when the hero has a place (X not 0), or a new one; then a pass every fourth frame: the buffer
  // copied to the screen, the hero taken off it, the sky moved and the hero's step. Between passes
  // 6 goes back to the options, 5 pauses until it is pressed again, 4 turns the walk-on switch on
  // or off ($DFB1 bit 1). r.pass starts it at a pass, as the tests' moments of play are.
  P.def(0xF489, 'main_loop', function* (r) {
    let atPass = !!r.pass;
    if (!atPass) { P.setw(0xF487, 0x5E1B); P.ints(true); }
    for (;;) {
      if (!atPass) {
        yield { cp: 0xF48E };
        yield* P.options({});
        yield { cp: 0xF491 };
        P.clear_lower({});
        yield { cp: 0xF494 };
        P.clear_creatures({});
        P.setw(0xF536, 0);
        if (P.w(V.X)) { yield { cp: 0xF4A4 }; P.resume_game({}); }
        else { yield { cp: 0xF4A9 }; P.new_game({}); }
        yield { cp: 0xF4AC };
        P.wr(PASS_AT, P.irqByte(FRAMES));
      }
      for (;;) {
        if (!atPass) {
          // the wait for the frame count to move: read where it is (its own byte), turn by turn
          while (M[PASS_AT] === M[FRAMES]) yield;
          if (!(P.inp(0xEFFE) & 0x10)) break;
          let a = P.inp(0xF7FE);
          if (!(a & 0x10)) {
            P.ints(false);
            while (!((a = P.inp(0xF7FE)) & 0x10)) yield;
            while ((a = P.inp(0xF7FE)) & 0x10) yield;
            while (!((a = P.inp(0xF7FE)) & 0x10)) yield;
            P.ints(true);
          }
          if (!(a & 8)) {
            P.wr(V.AUTO, M[V.AUTO] ^ 2);
            P.ints(false);
            while (!(P.inp(0xF7FE) & 8)) yield;
            P.ints(true);
          }
          // fewer than four frames since the last pass: round again (the game's loop runs on
          // through the keys without waiting, until the count is four on)
          if (((M[FRAMES] - M[PASS_AT]) & 255) < 4) { yield; continue; }
          P.wr(PASS_AT, M[PASS_AT] + 4);
        }
        atPass = false;
        yield { cp: 0xF507 };
        P.blit({});
        yield { cp: 0xF50A };
        P.erase_hero({});
        yield { cp: 0xF50D };
        P.sky_motion({});
        yield { cp: 0xF510 };
        P.hero_step({});
        yield { cp: 0xF513 };
      }
    }
  });

  // entry ($F51E, reached through the tables at $5E24 and $DF82): the loader's stack pointer kept
  // ($5E0C, at $DF8E), the game's stack at $5E1F, the interrupts on, $DF91-$DFB0 cleared; then
  // start_game ($F515): channel K opened for printing, and the main loop, which never returns.
  P.def(0xF51E, 'entry', function* () {
    P.setw(0xDF8E, 0x5E0C);
    P.ints(true);
    for (let i = 0; i < 32; i++) P.wr(0xDF91 + i, 0);
    P.rom_chan_open({ a: 1 });
    yield* P.main_loop({});
  });
  // the whole game: from the hand-over ('entry'), or from a pass's start ('pass')
  P.program = function* (from = 'entry') {
    if (from === 'entry') yield* P.entry({});
    else yield* P.main_loop({ pass: true });
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
