// The init, the main loop and the options screen ($6908, $7907-$7B20, $9C26, $AF3C-$B0D5): the
// init-up that readies the sprites and words, the options (play, save, restore, demo), the tape,
// and the main loop that waits for the frame counter and runs a tick of the game every fifth frame.
//
// The main loop's checkpoints (kit/spectrum/lockstep.js): $79B8 where the options screen is
// called, $79BB and $79CE on the way into a game, and the three calls of each tick, $7A3D (where a
// pass starts), $7A40 and $7A43. A polling loop yields the T-states of one of its turns, so that
// the game reads the polled byte as often as the port does.
(function (root) {
'use strict';
const G = root.DDGroups = root.DDGroups || {};
G.main = function (P) {
  const M = P.M, w = P.w, setw = P.setw;
  const copy = (s, d, n) => { for (let k = 0; k < n; k++) M[(d + k) & 0xFFFF] = M[(s + k) & 0xFFFF]; };
  // DI and EI, for the page's clock (P.io.ints): a frame's interrupt that falls due while they are
  // off is lost
  const ints = on => { if (P.io.ints) P.io.ints(on); };
  P.ints = ints;
  const FRAMES = 0x5C78, LAST_K = 0x5C08, DF_SZ = 0x5C6B, BORDCR = 0x5C48;

  // jump_to_hl ($7907): JP (HL), which the game calls to go on at an address from a table
  P.def(0x7907, 'jump_to_hl', function* (hl, ...args) { return yield* P.callAt(hl, ...args); });
  // copy_rows_to_screen ($7908): a character rows from a buffer 34 bytes a line (32 shown) at hl to the
  // screen at de, eight lines to a row
  P.def(0x7908, 'copy_rows_to_screen', (hl, de, a) => {
    do {
      let d = de;
      for (let b = 8; b; b--) {
        copy(hl, d, 32);
        hl += 34;
        d += 0x100;
      }
      de += 0x20;
      a = (a - 1) & 255;
    } while (a);
    return hl;
  });
  // blit_play_area ($795E): the view built off screen copied to rows 6 to 15, with the interrupts off,
  // and row 7's colours
  P.def(0x795E, 'blit_play_area', () => {
    ints(false);
    P.copy_rows_to_screen(0x6089, 0x4800, 8);
    P.copy_rows_to_screen(0x5F79, 0x40E0, 1);
    P.copy_rows_to_screen(0x5E69, 0x40C0, 1);
    copy(0x5E25, 0x58E0, 0x20);
    ints(true);
  });
  // chain_actor_records ($798D): b records of c bytes from de, each one's first word the next one's
  // address, the last one's nought
  P.def(0x798D, 'chain_actor_records', (b, c, de) => {
    for (b = (b - 1) & 255; b; b--) {
      const next = (de + c) & 0xFFFF;
      setw(de, next);
      de = next;
    }
    setw(de, 0);
  });
  // reset_actors ($799E): no one in view, and the ten actor records at $BEE4 all free
  P.def(0x799E, 'reset_actors', () => {
    M[0xB0EA] = 0;
    setw(0xB133, 0);
    setw(0xB12B, 0xBEE4);
    P.chain_actor_records(10, 15, 0xBEE4);
  });

  // main ($79B7): the options screen, a new game, and the loop: the frame counter waited for; 6 to
  // go back to the options (when no show_message or dealing waits), 5 to freeze, 4 to init or stop
  // walking by itself; and every fifth frame a tick: the view to the screen, the player's sprite,
  // the game
  P.def(0x79B7, 'main', function* () {
    ints(true);
    for (;;) {
      yield { cp: 0x79B8 };
      yield* P.options_screen();
      yield { cp: 0x79BB };
      P.clear_screen();
      P.reset_actors();
      M[0xB19B] = 0;
      setw(0x7A48, 0);
      P.store(FRAMES, 0); P.store(FRAMES + 1, 0);
      yield { cp: 0x79CE };
      P.redraw_location();
      M[0xB11F] = P.irqByte(FRAMES);
      for (;;) {
        // wait_frame ($79D7)
        while (M[0xB11F] === P.irqByte(FRAMES)) yield { tstates: 44 };
        const modal = M[0xB19A] | M[0xB0E8] | M[0xB0DC] | M[0xB0E9];
        if (!modal && !(P.io.in(0xEFFE) & 0x10)) break;
        let a = P.io.in(0xF7FE);
        if (!(a & 0x10)) {
          // freeze: until 5 is let go, pressed again and let go, with the interrupts off
          ints(false);
          while (!((a = P.io.in(0xF7FE)) & 0x10)) yield { tstates: 32 };
          while ((a = P.io.in(0xF7FE)) & 0x10) yield { tstates: 32 };
          while (!((a = P.io.in(0xF7FE)) & 0x10)) yield { tstates: 32 };
          ints(true);
        }
        if (!(a & 0x08)) {
          M[0xB120] ^= 2;
          ints(false);
          while (!(P.io.in(0xF7FE) & 0x08)) yield { tstates: 32 };
          ints(true);
        }
        // fewer than five frames since the last tick: round again, a turn of 276 T-states ($79D7
        // to $7A33, the frame changed and no key held), 244 when an offer, the yeoman, the
        // telestone or a doorway is under way and the 6 is not read
        if (((P.irqByte(FRAMES) - M[0xB11F]) & 255) < 5) { yield { tstates: modal ? 244 : 276 }; continue; }
        M[0xB11F] = (M[0xB11F] + 5) & 255;
        yield { cp: 0x7A3D };
        P.blit_play_area();
        yield { cp: 0x7A40 };
        P.restore_under_player();
        yield { cp: 0x7A43 };
        P.game_tick();
      }
    }
  });

  // init ($6908, $7A9E): the stack at $5E23; the 32 bytes at $5C92 cleared (the black the game
  // blanks colour with); the sprite table's 256 addresses moved up by $BF8E to where the sprites
  // are; the nine mask sprites from the start_game at $BC08 inverted; three runs of words copied into
  // place; the lower screen; then the main loop, for ever
  P.def(0x7A9E, 'init', function* () {
    ints(true);
    for (let k = 0; k < 0x20; k++) M[0x5C92 + k] = 0;
    for (let ix = 0xBB8C, b = 0; b < 256; b++, ix += 4) setw(ix, (w(ix) + 0xBF8E) & 0xFFFF);
    for (let ix = 0xBC08, c = 9; c; c--, ix += 4) {
      let hl = w(ix);
      const e = M[ix + 2] & 0x7F, b = M[ix + 3] & 0x7F;
      let a = (e * (b || 256)) & 255;
      a = (a * 2) & 255;
      if (!a) continue;
      a = (a * 4) & 255;
      for (let n = a || 256; n; n--) { M[hl] = M[hl] ^ 255; hl = (hl + 1) & 0xFFFF; }
    }
    copy(0xBD94, 0xBD98, 0x0C);
    copy(0x7A48, 0xBE2C, 0x24);
    copy(0x7A6C, 0xBD48, 0x32);
    P.CHAN_OPEN(1);
    yield* P.main();
  });
  P.def(0x6908, 'start_game', function* () { yield* P.init(); });

  // clear_screen ($9C26): the border black; the bottom third of the screen cleared, white on black
  // in its last eight rows of colour
  P.def(0x9C26, 'clear_screen', () => {
    P.io.out(0xFE, 0);
    for (let a = 0x5000; a < 0x5800; a++) M[a] = 0;
    for (let a = 0x5A00; a < 0x5B00; a++) M[a] = 7;
  });

  // options_screen ($AF3C): the save's length set; the whole screen the lower one, cleared, the
  // border black; the four options, and a key: 1 to play, 4 for the demo (walking by itself), 2 to
  // save and 3 to restore, after which the screen comes back
  P.def(0xAF3C, 'options_screen', function* () {
    for (;;) {
      M[0xB120] = 0;
      setw(0xAF29, 0xBB82 - 0xB0D6);
      M[DF_SZ] = 0x18;
      P.CHAN_OPEN(1);
      for (let a = 0x4000; a < 0x5B00; a++) M[a] = 0;
      M[BORDCR] = 7;
      P.io.out(0xFE, 0);
      P.print_inline(0xAF6C);
      let a;
      for (;;) {
        P.store(LAST_K, 0);
        // each read of LAST_K ($AFC5) is a checkpoint, so a key pressed in the wait is read in step
        do { yield { cp: 0xAFC5, tstates: 35 }; a = P.irqByte(LAST_K); } while (!a);
        if (a === 0x31 || a === 0x32 || a === 0x33 || a === 0x34) break;
      }
      if (a === 0x34) M[0xB120] = 2;
      if (a === 0x31 || a === 0x34) { M[DF_SZ] = 8; return; }
      if (a === 0x32) yield* P.save_game(); else yield* P.restore_game();
    }
  });
  // abandoned ($B08D): "abandoned", five seconds, and the options again
  const abandoned = function* () {
    P.print_inline(0xB090);
    for (let b = 0xFA; b; b--) yield { halt: true, at: 0xB0A0 };
  };
  // save_game ($AFE5): the version letter, "init tape then press a key", a key; the header at $AF2B
  // ("dun" and the letter), a pause of 40 frames, and the 2,732 bytes of the game's state from
  // $B0D6. BREAK abandons it
  P.def(0xAFE5, 'save_game', function* () {
    yield* P.ask_version_letter();
    P.print_inline(0xAFEB);
    P.store(LAST_K, 0);
    do yield { cp: 0xB00E, tstates: 35 }; while (!P.irqByte(LAST_K));
    let r = P.tape_save(0xAF2B, 0x11, 0);
    if (!r) return yield* abandoned();
    for (let b = 0x28; b; b--) yield { halt: true, at: 0xB025 };
    r = P.tape_save(w(0xAF27), w(0xAF29), 0xFF);
    if (!r) return yield* abandoned();
  });
  // restore_game ($B03A): the version letter; headers read until one matches the save's own, then
  // the state read in. BREAK abandons it
  P.def(0xB03A, 'restore_game', function* () {
    yield* P.ask_version_letter();
    for (;;) {
      const r = P.tape_load(0x5E68, 0x11, 0);
      if (r === null) return yield* abandoned();
      let same = !!r;
      for (let k = 0; same && k < 0x11; k++) if (M[0x5E68 + k] !== M[0xAF2B + k]) same = false;
      if (same) break;
      // another block, or another save's header: the tape plays on, and BREAK is read again
      yield;
    }
    const r = P.tape_load(w(0xAF27), w(0xAF29), 0xFF);
    if (!r) return yield* abandoned();
  });
  // tape_save ($B06D) and tape_load ($B072): the ROM's SA-BYTES and LD-BYTES, then the border black
  // and BREAK read: null when it is held (abandoned), or the ROM's carry, set when the block went
  // through
  const afterTape = c => {
    P.io.out(0xFE, 0);
    ints(true);
    if (!(P.io.in(0x7FFE) & 1)) return null;
    return c;
  };
  P.def(0xB06D, 'tape_save', (ix, de, a) => afterTape(P.SA_BYTES(ix, de, a)));
  P.def(0xB072, 'tape_load', (ix, de, a) => {
    ints(false);
    P.io.out(0xFE, 0x0F);
    return afterTape(P.LD_BYTES(ix, de, a));
  });
  // ask_version_letter ($B0A6): "enter version letter", and a letter from A to Z, kept as the save's name's
  // fourth letter at $AF2F
  P.def(0xB0A6, 'ask_version_letter', function* () {
    P.print_inline(0xB0A9);
    P.store(LAST_K, 0);
    for (;;) {
      yield { cp: 0xB0C5, tstates: 45 };
      const a = P.irqByte(LAST_K) & 0xDF;
      if (a >= 0x41 && a < 0x5B) { M[0xAF2F] = a; return; }
    }
  });

  // the interrupt: the ROM's own at $0038 (rom.js), FRAMES and the keyboard
  P.program = () => P.start_game();
};
})(typeof window !== 'undefined' ? window : globalThis);
