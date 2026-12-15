// The main program: the cold start ($3800), the title (game_restart), an area's start (area_enter),
// main_loop, which runs as many passes over the figures as the raster interrupt has counted frames,
// and the end of a game (game_over). Every call these make is a checkpoint.
(function (root) {
'use strict';
const G = root.SWGroups = root.SWGroups || {};
// the frame count the raster interrupt keeps for the main loop, and the title's two frame counters
// (title_irq counts them down)
root.SWIrqBytes = (root.SWIrqBytes || []).concat([0x16, 0xBF, 0xC0]);
G.main = function (P) {
  const M = P.M, B = P.B, io = P.io;
  P.CHECKPOINTS.push(
    0x381A,                                     // cold_start: irqs_off
    0x3840,                                     // defaults_set: karma_clear
    0x3849, 0x384C, 0x384F, 0x3852,             // game_restart: tune_start, screen_init, title_menu, game_setup
    0x385E, 0x3861,                             // area_enter: area_setup, and its return
    0x386D,                                     // main_loop: a pass starts
    0x387B, 0x3889, 0x388C, 0x3893, 0x3896,     // main_loop: figure_step, message_tick, chars_animate, area_check, keys_check
    0x38AC, 0x38B3, 0x38B8, 0x38C4, 0x38D6);    // game_over: karma_clear, screen_init, tune_start, hiscore_enter, karma_clear

  // The game: from the cold start, or from where a part of it is named; each part returns the name
  // of the one it goes to next, and a jump that resets the stack is thrown (P.jump) and caught here.
  P.main = function* (go = 'cold_start') {
    for (;;) {
      try { go = yield* P[go](); }
      catch (e) { if (!P.isJump(e)) throw e; go = e.go; }
    }
  };
  // The main loop taken up where a pass starts, for a moment of play saved there.
  P.resume = function* () { yield* P.main('main_loop_pass'); };

  // cold_start ($3800): interrupts off, BASIC and the KERNAL mapped out ($01 = $35), the random
  // byte $C1 seeded with $35 OR the raster line, the NMI and IRQ vectors at the bare RTI at $3820,
  // every interrupt source stopped (irqs_off); then defaults_set.
  P.cold_start = function* () {
    P.sei();
    M[1] = 0x35;
    M[0xC1] = 0x35 | io.vicRead(0x12);
    M[0xFFFB] = 0x38; M[0xFFFF] = 0x38;
    M[0xFFFA] = 0x20; M[0xFFFE] = 0x20;
    yield* P.cp(0x381A); P.irqs_off();
    return 'defaults_set';
  };
  // rti_only ($3820): the bare RTI the cold start points the vectors at
  P.rti_only = function () {};
  // defaults_set ($383A): practice mode ($DE = 1), the stick in port 1 as well as the keyboard
  // ($C2 = 1), the karma cleared; then game_restart.
  P.defaults_set = function* () {
    M[0xDE] = 1; M[0xC2] = 1;
    yield* P.cp(0x3840); P.karma_clear();
    return 'game_restart';
  };
  // game_restart ($3843): the title tune (1), the title's screen and interrupt, the title menu
  // until a game or the demo starts, the first area chosen (game_setup); then area_enter.
  P.game_restart = function* () {
    P.sei();
    yield* P.cp(0x3849); P.tune_start({ a: 1 });
    yield* P.cp(0x384C); yield* P.screen_init();
    yield* P.cp(0x384F); yield* P.title_menu();
    yield* P.cp(0x3852); P.game_setup();
    return 'area_enter';
  };
  // area_enter ($3855): $AC = $FF ends the game (game_over); otherwise the area $AC is built
  // (area_setup) and, in the demo ($DC), $AC set to $FF so that the demo ends with its first area.
  P.area_enter = function* () {
    if (M[0xAC] === 0xFF) return 'game_over';
    yield* P.cp(0x385E); P.area_setup({ a: M[0xAC] });
    // area_setup turns interrupts on before it clears the frame count ($16); the frames the
    // interrupt counts while it builds come in here, before the main loop reads the count
    yield* P.cp(0x3861);
    if (M[0xDC]) M[0xAC] = 0xFF;
    return 'main_loop';
  };
  // main_loop ($3869): waits until the raster interrupt has counted a frame in $16, takes the count
  // (9 or more counts as 6) into $17 and clears $16, then runs that many passes: each steps the
  // four figures (figure_step, X = 0 to 3), stopping early if Usagi has gone ($62 bit 6 clear),
  // then times the message window out (message_tick) and animates the background
  // (chars_animate). After the passes, the end of the area or of Usagi (area_check) and the keys
  // (keys_check).
  // The wait reads the count through P.B until a turn of the loop has read it, and from M after
  // that, as the interrupts the lockstep replays at each yield keep M as the game's.
  P.main_loop = function* () {
    for (;;) {
      let polled = false, a;
      while ((a = polled ? M[0x16] : B(0x16)) === 0) { polled = true; yield; }
      yield* P.main_loop_pass(a);
    }
  };
  // a pass from its start ($386D), with the count the wait read in A, where a moment of play is
  // saved (taken up there, the count is read again); then main_loop again
  P.main_loop_pass = function* (a) {
    yield* P.cp(0x386D);
    if (a === undefined) a = B(0x16);
    if (a >= 9) a = 6;
    M[0x17] = a;
    P.store(0x16, 0);
    passes: do {
      for (let x = 0; x < 4; x++) {
        yield* P.cp(0x387B); yield* P.figure_step({ x });
        if (!(M[0x62] & 0x40)) break passes;
      }
      yield* P.cp(0x3889); P.message_tick();
      yield* P.cp(0x388C); P.chars_animate();
      M[0x17] = (M[0x17] - 1) & 255;
    } while (M[0x17]);
    yield* P.cp(0x3893); P.area_check();
    yield* P.cp(0x3896); yield* P.keys_check();
    return 'main_loop';
  };
  // area_check ($389C): Usagi has left the area (area_exit_test, carry): area_enter; Usagi has gone
  // ($62 bit 6 clear): game_over.
  P.area_check = function () {
    if (P.area_exit_test().c) throw P.jump('area_enter');
    if (!(M[0x62] & 0x40)) throw P.jump('game_over');
    return {};
  };
  // game_over ($38A8): the demo clears the karma it earned; practice ($DE) returns to the title at
  // once. A real game draws the title's screen, asks for tune 4 and runs the high scores
  // (hiscore_enter) with the karma ($C9-$CB) kept around it; $AC = $FF (the game finished) clears
  // the karma after. Then game_restart.
  P.game_over = function* () {
    if (M[0xDC]) { yield* P.cp(0x38AC); P.karma_clear(); }
    if (M[0xDE]) return 'game_restart';
    yield* P.cp(0x38B3); yield* P.screen_init();
    yield* P.cp(0x38B8); P.tune_start({ a: 4 });
    const k = [M[0xC9], M[0xCA], M[0xCB]];
    yield* P.cp(0x38C4); yield* P.hiscore_enter();
    M[0xCB] = k[2]; M[0xCA] = k[1]; M[0xC9] = k[0];
    if (M[0xAC] === 0xFF) { yield* P.cp(0x38D6); P.karma_clear(); }
    return 'game_restart';
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
