// The game's program from the loader's hand-over ($85FD) to the main loop ($8649), and the
// main loop itself: one pass of every routine of play, then a wait until the frame's interrupt
// has counted three frames since the pass began.
(function (root) {
'use strict';
const G = root.RTGroups = root.RTGroups || {};
G.main = function (P) {
  const M = P.M, w = P.w;
  // start_game ($85FD): the stack moved to the top of memory; the table at $5D00 of each byte with
  // its bits reversed (keys_6_0 reads Sinclair's right port through it); the sound's own effects
  // copied from $7EE2 to $5B64 (414 bytes, which end two bytes into that table); the interrupts
  // on (IM 2 through $84FF); the Kempston looked for; the credits; level 1 loaded
  P.def(0x85FD, 'start_game', function* () {
    P.ints(false);
    for (let b = 0; b < 256; b++) {
      let e = 0;
      for (let k = 0, a = b; k < 8; k++) { e = (e << 1) | (a & 1); a >>= 1; }
      M[0x5D00 + b] = e & 255;
    }
    P.ldir(0x7EE2, 0x5B64, 0x019E);
    P.ints(true);
    P.find_kempston();
    yield* P.credits();
    yield* P.load_level();
  });
  // new_game ($8634): the level from its start, five lives and a score of 0, and the title (which
  // starts a game by dropping its return: P.PLAY)
  P.def(0x8634, 'new_game', function* () {
    P.restart_point();
    P.new_game_setup();
    yield* P.title();
  });
  // start_life ($863D): the stars for play, the screen reset, the level's first screen drawn from
  // the restart point, the ship started; then the main loop, which never returns
  P.def(0x863D, 'start_life', function* () {
    P.stars_for_play();
    P.reset_screen();
    P.start_screen();
    P.ship_start();
    yield* P.main_loop();
  });
  // a CALL that a level writes in place of three NOPs ($8656 and $866B: run_explosions before
  // the aliens move on some levels, after the Force on others)
  const patched = function* (a) {
    if (M[a] === 0xCD) return yield* P.call(w(a + 1));
    if (M[a] || M[a + 1] || M[a + 2]) throw new Error('main_loop: $' + a.toString(16).toUpperCase() + ' holds neither a CALL nor NOPs');
  };
  // main_loop ($8649)
  P.def(0x8649, 'main_loop', function* () {
    for (;;) {
      yield { cp: 0x8649 };
      P.store(0x7A8A, 0);
      yield* P.death_wait();
      yield* P.pause();
      P.scroll_pass();
      yield* patched(0x8656);
      P.move_aliens();
      P.attack_table();
      P.read_controls();
      P.ship();
      P.fly_in();
      P.force();
      yield* patched(0x866B);
      P.beam();
      P.lasers();
      P.bit_shots();
      P.missiles();
      P.move_shots();
      P.move_bullets();
      P.boss_explosion();
      P.check_extra_life();
      yield* P.level_end();
      P.checkpoints();
      // the wait for the third frame ($868C): a turn is LD A,(nn), CP and JR C, 32 T-states, and
      // reads the counter once, as the game's turns do
      while (P.irqByte(0x7A8A) < 3) yield { tstates: 32 };
    }
  });
  // the whole program: where the game jumps back to, after a life (start_life), a game
  // (new_game) or the title (P.PLAY, to start_life)
  // (a test that starts from a moment of play starts at the main loop)
  P.program = function* (at = 0x85FD) {
    for (;;) {
      try {
        if (at === 0x8649) { at = 0x863D; yield* P.main_loop(); }
        if (at === 0x85FD) { yield* P.start_game(); at = 0x8634; }
        if (at === 0x8634) yield* P.new_game();
        yield* P.start_life();
      } catch (e) {
        if (e === P.START_LIFE || e === P.PLAY) at = 0x863D;
        else if (e === P.NEW_GAME) at = 0x8634;
        else throw e;
      }
    }
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
