// The title ($8D96-$9041): the logo and the high-score table by turns, with the pattern behind them
// and a menu on the stick. Its own interrupt, five times a frame, colours the bands of the screen.
(function (root) {
'use strict';
const N = root.HunterNames;
root.HunterGroups.title = function (P) {
  const M = P.M, I = P.I, io = P.io, neg = P.neg, t = P.tick, vic = (r, v) => io.vicWrite(r, v);
  const at = (table, x) => M[table + x];
  const bands = from => { for (let x = 4; x >= 0; x--) M[N.title_bands + x] = at(from, x); };

  P.title = function* () {
    M[N.title_screen_want] = M[N.title_screen_now] = 0;
    vic(0x15, 0);
    M[N.two_players] = M[N.players_choice];
    P.screens_clear();
    vic(0x18, 0xC2); vic(0x22, 14);
    M[N.music_volume_operand] = M[N.volume_choice]; M[N.music_state] = 1;
    bands(N.title_band_logo);
    for (const a of [N.pattern_title, N.title_swap_count, N.irq_count, N.frames, N.title_set]) M[a] = 0xFF;
    P.setWord(0xFFFE, 0x8F80);
    P.cli();
    yield* P.until(0x8DE2, () => (io.ciaRead(0) & 0x1F) === 0x1F && (io.ciaRead(1) & 0x1F) === 0x1F);
    yield* P.until(0x8DF4, () => I(N.frames) >= 0x28);
    P.title_show_logo();
    vic(0x17, 0); vic(0x1D, 0); vic(0x1C, 0xFF); vic(0x25, 11); vic(0x26, 1); vic(0x27, 12); vic(0x28, 12);
    vic(0, 0x20); vic(2, 0x3C); vic(1, 0x38); vic(3, 0x38);
    do { yield* P.title_shows(); } while (I(N.title_stick) & 0x10);
    P.store(N.title_ticks, 0); P.store(N.music_state, 0);
    yield* P.until(0x8E68, () => I(N.title_ticks) >= 4);
    P.sei();
    vic(0x11, 3);
    const r = M[N.player_resprays];
    vic(0x22, at(N.respray_d022, r)); vic(0x23, at(N.respray_d023, r));
    P.screens_clear();
    vic(0x15, 0);
    M[N.pattern_title] = M[N.music_on] = 0;
    for (const v of [4, 11, 18, 24]) io.sidWrite(v, 0);
    M[N.music_volume_operand] = 15;
  };
  // a turn of the title's loop: the menu, and the other screen when its time comes
  P.title_shows = function* () {
    yield { cp: 0x8E2E };
    P.title_controls();
    if (I(N.title_idle) >= 3) vic(0x15, 0);
    const want = I(N.title_screen_want);
    if (want !== M[N.title_screen_now]) {
      M[N.title_screen_now] = want;
      P.screens_clear();
      if (want) yield* P.title_show_scores(); else P.title_show_logo();
    }
  };
  P.title_show_logo = () => { vic(0x18, 0xC2); vic(0x22, 14); bands(N.title_band_logo); P.title_logo(); };
  P.title_show_scores = function* () {
    vic(0x18, 0xCE); vic(0x22, 11); bands(N.title_band_scores);
    do {
      yield { cp: 0x8ED2 };
      P.title_controls();
      if (!(I(N.title_stick) & 0x10)) return;
    } while (I(N.frames) < 0x9F);
    yield { cp: 0x8EE2 };
    P.hiscore_screen();
  };
  P.title_logo = () => {
    M[0x717C] = 0x20; M[0x717D] = 0x5C;
    const row = (from, to, n) => { for (let y = n - 1; y >= 0; y--) M[to + y] = at(from, y); };
    row(N.title_logo_chars, 0x7101, 7);
    [[N.logo_row1, 0x7120], [N.logo_row2, 0x7148], [N.logo_row3, 0x7198], [N.logo_row4, 0x71C0], [N.logo_row5, 0x71E8]].forEach(([f, to]) => row(f, to, 24));
    row(N.credit_by, 0x72B4, 15); row(N.credit_by_2, 0x72DC, 15); row(N.credit_thalamus, 0x73CD, 12);
    for (let y = 14; y >= 0; y--) { io.colourWrite(0x2B4 + y, 1); io.colourWrite(0x2DC + y, 3); }
    for (const c of [0x2B6, 0x2BC, 0x2DE, 0x2E4]) io.colourWrite(c, 9);
    for (let y = 11; y >= 0; y--) io.colourWrite(0x3CD + y, 4);
  };
  // left and right choose the players, up and down the music's volume
  P.title_controls = () => {
    if ((I(N.title_stick) & 15) === 15) { M[0x73F9] = 0xBA; return; }
    P.store(N.title_idle, 0);
    if (!(I(N.title_stick) & 4)) M[N.two_players] = M[N.players_choice] = 0;
    if (!(I(N.title_stick) & 8)) M[N.two_players] = M[N.players_choice] = 0xFF;
    const louder = (picture, end, d) => {
      M[0x73F9] = picture;
      const v = M[N.music_volume_operand];
      if (I(N.volume_held) & 0x80 || v === end) return false;
      M[N.music_volume_operand] = v + d; io.sidWrite(0x18, v + d); M[N.volume_choice] = v + d; P.store(N.volume_held, 0xFF);
      return true;
    };
    let on = true;
    if (!(I(N.title_stick) & 1)) on = louder(0xBB, 15, 1);
    if (on && !(I(N.title_stick) & 2)) louder(0xBD, 0, -1);
    M[0x73F8] = M[N.two_players] ? 0xB9 : 0xB8;
    vic(0x15, 3);
  };

  P.title_irq = () => {
    t(30); io.vicWrite(0x19, io.vicRead(0x19)); t(8);
    if (P.dec(N.irq_count) & 0x80) {
      M[N.irq_count] = 4;
      t(68);
      M[N.title_stick] = io.ciaRead(0) & io.ciaRead(1) & 0x1F;
      P.pattern_step(); P.stars(); P.music_play();
      if (P.inc(N.title_ticks) >= 9) M[N.title_ticks] = M[N.volume_held] = 0;
      if (!P.inc(N.frames)) P.title_pattern();
    }
    const x = M[N.irq_count];
    t(11); io.vicWrite(0x23, at(N.title_bands, x));
    t(8); io.vicWrite(0x12, at(N.title_band_lines, x));
    t(22);
  };
  // every 256 frames the next of eight patterns, and every second time the other screen
  P.title_pattern = () => {
    for (let y = 7; y >= 0; y--) { M[N.pens_lo + y] = 0xF4; M[N.pens_hi + y] = 0x71; }
    if (M[N.frames]) return;
    M[N.title_idle]++;
    if (P.inc(N.title_set) >= 8) M[N.title_set] = 0;
    [N.title_coords, N.title_coords_2, N.title_coords_3, N.title_coords_4].forEach((a, i) => { M[N.coord1 + i] = at(a, M[N.title_set]); });
    if (P.inc(N.title_swap_count) >= 2) { M[N.title_swap_count] = 0; M[N.title_screen_want] ^= 0xFF; }
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
