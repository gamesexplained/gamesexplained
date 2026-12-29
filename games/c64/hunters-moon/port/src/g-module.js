// The screens between levels, the module at $8000: the message box, the starmap, the high-score table,
// the game-over screen, the change of players and the pause menu.
(function (root) {
'use strict';
const N = root.HunterNames;
root.HunterGroups.module = function (P) {
  const M = P.M, I = P.I, io = P.io, neg = P.neg, vic = (r, v) => io.vicWrite(r, v);
  const at = (table, x) => M[table + x];
  const screen0 = () => { P.store(N.screen_buf, 0); vic(0x18, 0xCE); };
  const row = (from, to, n, get = x => at(from, x)) => { for (let y = n - 1; y >= 0; y--) M[to + y] = get(y); };
  const bar = (c, n, ...tos) => { for (const to of tos) M.fill(c, to, to + n); };
  const frames0 = () => P.store(N.frames, 0);
  const quit = () => { if (P.key(0x7F, 0x40)) throw P.jump(); };
  P.msg_ship_hide = () => P.ship_hide();
  P.msg_ship_show = () => P.ship_show();

  P.screens_clear = () => {
    P.colour_fill(M[N.dark_flags] & 0x40 ? 12 : 9);
    M.fill(0, 0x7000, 0x73E8); M.fill(0, 0x7400, 0x77E8);
    vic(0x20, 0); vic(0x21, 0);
  };

  // ---- the message box: the pilot, and up to four lines of eleven characters
  P.message = () => {
    const n = M[N.message_no], menu = n === 10 || n === 13 || n === 14;
    if (n) P.colour_fill(9);
    if (menu || n < 8) {
      P.store(N.sfx_explosion, 0); P.store(N.sfx_starcell, 0); P.store(N.sfx_lock, 0);
      P.req(0x16, 0x16, 0x17);
    }
    if (n >= 8 && n !== 13 && n !== 14) {
      P.msg_ship_hide(); screen0();
      const r = M[N.respray];
      vic(0x22, at(N.respray_d022, r)); vic(0x23, at(N.respray_d023, r));
      if (neg(N.new_game)) P.game_new();
    } else {
      if (n < 8) { M[N.player_engines + M[N.player]] = M[N.engine]; M[N.player_resprays + M[N.player]] = M[N.respray]; if (!n) return; }
      vic(0x22, 11); vic(0x23, 12); M[N.panel_colours] = 1;
    }
    for (let y = 0; y < 4; y++) M[N.msg_current + y] = at(N.msg_lines, 4 * n + y);
    M[N.msg_enemy] = 0;
    if (M[N.msg_current] === 0x9A) { M[N.msg_line_4] = at(N.system_enemy, M[N.system]); M[N.msg_enemy] = 0xFF; }
    P.message_lines();
  };
  P.message_lines = () => {
    // a line of the box: the row above it, the text, the row below. The screen may change meanwhile
    const line = (to, above, text, below) => {
      P.count('line');
      for (let y = 0; y < 11; y++) {
        const p = to + y + (I(N.screen_buf) ? 0x400 : 0);
        M[p] = above; M[p + 40] = at(p < 0x7400 && text === ENEMY ? N.msg_enemies : text[0], text[1] + y); M[p + 80] = below;
      }
    };
    const ENEMY = [N.msg_shields, M[N.msg_line_4]], text = x => [N.msg_shields, x];
    line(0x70FE, 0x51, [N.msg_text, M[N.player] ? 11 : 0], 0x46);
    const [a, b, c, d] = [0, 1, 2, 3].map(y => M[N.msg_current + y]), join = before => (before === 0xFF ? 0x51 : 0x4D);
    if (a !== 0xFF) { line(0x7176, 0x51, text(a), 0x50); if (M[N.message_no] === 9) P.number_system_msg(); }
    if (b !== 0xFF) line(0x71C6, 0x4D, text(b), 0x50);
    if (c !== 0xFF) line(0x7216, join(b), text(c), 0x50);
    if (d !== 0xFF) line(0x7266, join(c), neg(N.msg_enemy) ? ENEMY : text(d), 0x50);
  };

  // ---- numbers, by counting down each place
  P.number_draw = (v, x, to, onScreen) => {
    P.setWord(N.digits_at_lo, to); M[N.digits_on_screen] = onScreen ? 0xFF : 0;
    for (; x >= 0; x--) {
      const unit = at(N.digit_values, x), d = Math.floor(v / unit);
      v -= d * unit;
      P.setWord(N.panel_ptr_lo, to + at(N.digit_offsets, x));
      M[N.digit_place] = x;
      if (onScreen) M[P.word(N.panel_ptr_lo)] = 0x20 + d;
      else { const p = P.word(N.panel_ptr_lo), f = N.panel_font + 8 * d; for (let i = 0; i < 8; i++) M[p + 3 * i] = M[f + i]; }
    }
    M[N.digit_count] = 0;
  };
  P.number_level = () => P.number_draw(M[N.level] + 1 & 255, 2, 0x5512, false);
  P.number_system_msg = () => P.number_draw(M[N.system] + 1 & 255, 1, 0x71A5, true);
  P.number_system_map = () => P.number_draw(M[N.system] + 1 & 255, 1, 0x7185, true);
  P.number_unknown = () => P.number_draw(M[N.map_unknown], 1, 0x71F5, true);
  P.number_cleared = () => P.number_draw(M[N.map_cleared], 1, 0x7245, true);

  // ---- the starmap
  P.starmap = function* () {
    P.msg_ship_hide();
    P.store(N.screen_buf, 0); frames0();
    P.store(N.sfx_explosion, 0); P.store(N.sfx_starcell, 0); P.store(N.sfx_lock, 0);
    vic(0x18, 0xCE);
    const s = M[N.system];
    vic(0x22, at(N.system_d022, s)); vic(0x23, at(N.system_d023, s));
    M[N.map_nodes + M[N.map_node]] |= 0x40;        // this node is cleared
    P.starmap_draw();
    if (M[N.coords_got] !== 3 && M[N.map_unknown]) P.req(0x16, 0x15, 0x13);
    else { P.req(0x14, 0x13, 0x17); M[N.bonus] = M[N.to_bonus] = 0xFF; M[N.panel_colours] = 0; }
    P.starmap_frame();
    do { yield { cp: 0x8517 }; yield* P.frame_wait(); yield { cp: 0x851A }; } while (!(I(N.sticks) & 0x10));
    yield* P.starmap_choose();
  };
  P.starmap_frame = () => {
    row(N.starmap_frame_top, 0x70CE, 28); row(N.starmap_frame_top, 0x72D6, 28);
    row(N.starmap_frame_sys, 0x70F6, 28);
    row(N.starmap_frame_bottom, 0x711E, 28); row(N.starmap_frame_bottom, 0x7326, 28);
    row(N.starmap_prompt1, 0x72FE, 28);
    row(N.system_names + at(N.system_name_at, M[N.system]), 0x70FE, 5);
    bar(0x51, 12, 0x7155, 0x71CD); bar(0x50, 12, 0x71A5, 0x72BD); bar(0x4D, 12, 0x721D, 0x726D);
    row(N.starmap_title, 0x717D, 12); row(N.starmap_unknown, 0x71F5, 12); row(N.starmap_cleared, 0x7245, 12); row(N.starmap_hunter, 0x7295, 12);
    M[0x71F3] = 0x1C; M[0x7243] = 0x1D; M[0x7293] = 0x4F;
    P.number_system_map(); P.number_unknown(); P.number_cleared();
  };
  P.starmap_draw = () => {
    M[N.map_unknown] = M[N.map_cleared] = 0;
    for (let x = 15; x >= 0; x--) {
      const n = at(N.map_nodes, x), node = at(N.node_lo, x) | at(N.node_hi, x) << 8, link = at(N.link_lo, x) | at(N.link_hi, x) << 8;
      if (n & 0x80) { M[node] = n & 0x40 ? 0x1D : 0x1C; M[n & 0x40 ? N.map_cleared : N.map_unknown]++; }
      P.setWord(N.node_ptr_lo, link);
      if (n & 0x20) M[link] = at(N.link_chars, x);
    }
    quit();
  };
  P.starmap_prompt = n => { M[N.prompt_choice] = n; row([N.starmap_prompt1, N.starmap_prompt2, N.starmap_prompt3][n], 0x72FE, 28); };
  // the level at a node of the map
  const nodeLevel = y => { M[N.level] = (at(N.map_nodes, y) & 15) + at(N.system_first_level, M[N.system]); P.number_level(); };
  // the node y blinks, 10 frames in 20; redraw() as it goes out
  const blink = (y, redraw) => {
    let f = I(N.frames);
    if (f === 0 || f === 10) redraw();
    f = I(N.frames);
    if (f >= 20) { frames0(); f = 0; }
    if (f < 10) { M[N.node_ptr_lo] = at(N.node_lo, y); M[N.node_ptr_hi] = at(N.node_hi, y); M[P.word(N.node_ptr_lo)] = 0x4F; }
  };
  // a diagonal of the stick: where the link in that way goes, and by how much
  const WAYS = { 10: [N.link_upleft, -3], 6: [N.link_upright, -2], 9: [N.link_downright, 2], 5: [N.link_downleft, 3] };
  P.starmap_choose = function* () {
    yield { cp: 0x8769 };
    if (neg(N.bonus)) {                            // on to the bonus round, and the next system after it
      const x = 16 * P.inc(N.system) & 255;
      for (let y = 0; y < 16; y++) M[N.map_nodes + y] = at(N.system_maps, x + y);
      P.starmap_prompt(2);
      do { yield { cp: 0x878C }; yield* P.frame_wait(); yield { cp: 0x878F }; } while (I(N.sticks) & 0x10);
      M[N.map_node] = 6;
      nodeLevel(6); P.msg_ship_show();
      return;
    }
    for (;;) {
      frames0();
      const y = yield* P.node_leave();
      M[N.map_choice] = y;
      P.req(0x16, 0x15, 0x13);
      frames0();
      if (yield* P.node_choose(y)) break;
    }
    M[N.map_node] = M[N.map_choice];
    nodeLevel(M[N.map_node]); P.msg_ship_show();
  };
  // from the node the Hunter stands on, until the stick points along a link
  P.node_leave = function* () {
    for (;;) {
      yield { cp: 0x87A1 }; yield* P.frame_wait(); yield { cp: 0x87A4 };
      const y = M[N.map_node];
      blink(y, () => { P.starmap_draw(); P.starmap_prompt(0); nodeLevel(y); });
      const s = M[N.map_stick] = I(N.sticks) & 15, way = WAYS[s];
      if (!way) continue;
      const x = at(way[0], y);
      if (!(x & 0x80) && at(N.map_nodes, x) & 0x20) return y + way[1] & 255;
    }
  };
  // at node y while the stick is held: true once fire takes it, false once the stick is let go
  P.node_choose = function* (y) {
    const cleared = () => (at(N.map_nodes, y) & 0x40) !== 0;
    for (;;) {
      yield { cp: 0x8861 }; yield* P.frame_wait(); yield { cp: 0x8864 };
      blink(y, () => { P.starmap_draw(); P.starmap_prompt(cleared() ? 0 : 1); nodeLevel(y); });
      if (cleared()) M[N.map_node] = y;
      if ((I(N.sticks) & 15) === 15) return false;
      if (!cleared() && !(I(N.sticks) & 0x10)) return true;
    }
  };

  // ---- the high-score table
  P.hiscore_screen = () => {
    bar(0x51, 22, 0x70A9, 0x7149, 0x71C1, 0x7239, 0x72B1); bar(0x46, 22, 0x70F9); bar(0x50, 22, 0x7199, 0x7211, 0x7289, 0x7301);
    row(N.hiscore_heading, 0x70D1, 22);
    for (const to of [0x7171, 0x71E9, 0x7261, 0x72D9]) row(N.hiscore_line, to, 22);
    M[0x71EA] = 0x22; M[0x7262] = 0x23; M[0x72DA] = 0x24;
    [0x7175, 0x71ED, 0x7265, 0x72DD].forEach((to, i) => { P.setWord(N.hs_ptr_lo, to); P.hiscore_digits(4 * i + 2); });
    [0x717E, 0x71F6, 0x726E, 0x72E6].forEach((to, i) => { P.setWord(N.hs_ptr_lo, to); P.hiscore_name(8 * i); });
  };
  P.hiscore_digits = x => {
    const p = P.word(N.hs_ptr_lo);
    for (let y = 0; y < 6; y += 2, x--) { M[p + y] = 0x20 + (at(N.hiscore_scores, x) >> 4); M[p + y + 1] = 0x20 + (at(N.hiscore_scores, x) & 15); }
  };
  P.hiscore_name = x => { const p = P.word(N.hs_ptr_lo); for (let y = 0; y < 8; y++) M[p + y] = at(N.hiscore_names, x + y); };
  // the score's place in the table; only at the end of a game does the table make room
  P.hiscore_check = () => {
    let n = 3;
    for (; n >= 0; n--) {
      let c = 0;
      for (let x = 3; x >= 0 && !c; x--) c = at(N.hiscore_scores, 4 * n + x) - at(N.score_l, x);
      if (c >= 0) break;
    }
    const place = M[N.hs_place] = 4 * (n + 1);
    M[N.got_hiscore] = place === 16 ? 0 : 0xFF;
    if (place >= 12 || !neg(N.at_game_end)) return;
    M.copyWithin(N.hiscore_scores + place + 4, N.hiscore_scores + place, N.hiscore_scores + 12);
    M[N.name_shift] = 2 * place;
    M.copyWithin(N.hiscore_names + 2 * place + 8, N.hiscore_names + 2 * place, N.hiscore_names + 24);
  };
  P.hiscore_store = () => { for (let y = 0; y < 4; y++) M[N.hiscore_scores + M[N.hs_place] + y] = at(N.score_l, y); };
  P.hiscore_insert = () => { for (let y = 0; y < 8; y++) M[N.hiscore_names + 2 * M[N.hs_place] + y] = at(N.name_entry, y); P.hiscore_store(); };

  const fire = () => !(I(N.sticks) & 0x10);
  P.game_over_screen = function* () {
    yield { cp: 0x91D7 };
    P.store(N.music_state, 3); P.store(N.music_on, 0xFF); M[N.at_game_end] = 0xFF;
    P.hiscore_check();
    M[N.at_game_end] = 0;
    const high = neg(N.got_hiscore);
    M[N.message_no] = high ? 12 : 11;
    P.message();
    if (high) {
      P.hiscore_store();
      M[0x71EF] = 0x21 + (M[N.hs_place] >> 2);
      P.setWord(N.hs_ptr_lo, 0x71F2);
      P.hiscore_digits(M[N.hs_place] + 2);
    }
    yield* P.until(0x921E, () => !fire());
    if (high) yield* P.hiscore_enter();
    else { frames0(); yield* P.until(0x92C2, () => fire() || I(N.frames) === 0xFF); }
    P.screens_clear();
    if (high) P.hiscore_insert();
    vic(0x22, 11); vic(0x23, 14);
    P.hiscore_screen();
    frames0(); P.store(N.music_fade, 0x30);
    yield* P.until(0x92EE, () => !fire());
    yield* P.until(0x92F4, () => I(N.frames) >= 0xFA || fire());
    P.store(N.music_state, 0); P.store(N.music_on, 0); frames0();
    yield* P.until(0x9309, () => I(N.frames) >= 2);
    P.sfx_init();
  };
  // the name, a letter at a time; left alone for a minute the table takes what is there
  P.hiscore_enter = function* () {
    for (let x = 0; ;) {
      yield { cp: 0x922F };
      const a = N.name_entry + x;
      M[0x728F + x] = M[a]; M[0x72B7 + x] = 0x54;
      const s = [0x10, 8, 4].find(b => !(I(N.sticks) & b));
      if (s === 0x10) {
        M[0x72B7 + x] = 0x50;
        frames0();
        yield* P.until(0x9249, () => I(N.frames) >= 6);
        yield* P.until(0x924F, () => !fire());
        if (++x === 8) return;
      } else if (s === 8) { if (P.inc(a) >= 0x46) M[a] = 0x2A; }
      else if (s === 4) { if (P.dec(a) < 0x2A) M[a] = 0x45; }
      else {
        M[N.name_wait] = 0; frames0();
        for (;;) {
          yield { cp: 0x929F };
          if ((I(N.sticks) & 0x1F) !== 0x1F) break;
          if (I(N.frames) === 0xFF) { if (P.inc(N.name_wait) === 4) return; frames0(); }
        }
        continue;
      }
      frames0();
      yield* P.until(0x928F, () => I(N.frames) >= 7);
    }
  };

  // ---- two players, turn and turn about
  P.player_swap = () => {
    if (neg(N.new_game)) return;
    const p = M[N.player], swap = (now, one, two, n) => {
      const [out, back] = p ? [two, one] : [one, two];
      for (let x = n - 1; x >= 0; x--) { M[out + x] = M[now + x]; M[now + x] = M[back + x]; }
    };
    swap(N.map_nodes, N.map_player1, N.map_player2, 16);
    swap(N.score_l, N.player_scores, N.player2_score, 3);
    swap(N.coords_earned, N.player_coords, N.player2_coords_set, 4);
    M[N.player] = p ? 0 : 1;
    P.player_state(p);
  };
  // the player who stops is kept, and the other brought back
  P.player_state = y => {
    const state = [[N.system, N.system_p1], [N.map_node, N.player_node], [N.engine, N.player_engines], [N.respray, N.player_resprays],
      [N.shields, N.player1_shields], [N.coords_got, N.player1_coords], [N.level, N.player1_level]], q = M[N.player];
    M[N.player1_lives + y] = I(N.lives); P.store(N.lives, at(N.player1_lives, q));
    for (const [now, kept] of state) { M[kept + y] = M[now]; M[now] = M[kept + q]; }
    P.number_level();
  };
  P.game_new = () => {
    const s = M[N.system], x = 16 * s & 255;
    M[N.system_p1] = M[N.system_p2] = s;
    for (let y = 0; y < 16; y++) for (const a of [N.map_player1, N.map_player2, N.map_nodes]) M[a + y] = at(N.system_maps, x + y);
    for (const a of [N.score_l, N.player_scores, N.player2_score]) M.fill(0, a, a + 4);
    M[N.map_node] = M[N.player_node] = M[N.player2_node] = 6;
    M[N.engine] = M[N.player_engines]; M[N.respray] = M[N.player_resprays];
    P.store(N.lives, 6); M[N.player1_lives] = M[N.player2_lives] = 6;
    M[N.shields] = M[N.player1_shields] = M[N.player2_shields] = 1;
    M[N.coords_got] = M[N.player1_coords] = M[N.player2_coords] = 0xFF;
    M[N.level] = M[N.player1_level] = M[N.player2_level] = at(N.system_first_level, s);
    P.number_level();
    vic(0x22, at(N.respray_d022, M[N.respray])); vic(0x23, at(N.respray_d023, M[N.respray]));
    M[N.player] = 0;
  };

  // ---- the pause menu: engines, respray, shields and Off-Duty
  const released = at => P.until(at, () => I(N.sticks) === 0x1F);
  P.pause_menu = function* () {
    M[N.menu_row] = 0;
    if ((I(N.sticks) & 15) === 15) return;
    for (;;) {
      yield { cp: 0x93E4 };
      P.msg_ship_hide();
      M[N.message_no] = 13;
      P.message();
      M[N.menu_row] = 0;
      for (let moved = true; ;) {
        if (moved) { yield { cp: 0x9430 }; P.menu_mark(); yield* released(0x9485); }
        yield { cp: 0x93F6 };
        quit();
        moved = true;
        if (!(I(N.sticks) & 2)) { if (P.inc(N.menu_row) >= 5) M[N.menu_row] = 0; }
        else if (!(I(N.sticks) & 1)) { if (P.dec(N.menu_row) & 0x80) M[N.menu_row] = 4; }
        else if (!(I(N.sticks) & 0x10)) break;
        else moved = false;
      }
      const r = M[N.menu_row];
      if (r === 4) return yield* P.offduty();
      P.menu_clear(); P.msg_ship_show();
      if (r === 0) return;
      if (r === 1) yield* P.menu_choice(N.engine, 3, 5, 0x94C8, 0x94CE);
      else if (r === 2) yield* P.menu_choice(N.respray, 4, 1, 0x950D, 0x9513);
      else yield* P.menu_shields();
    }
  };
  // left and right through n choices, from message m on, until fire
  P.menu_choice = function* (a, n, m, from, turn) {
    for (;;) {
      M[N.message_no] = M[a] + m;
      P.message();
      yield* released(from);
      let s;
      yield* P.until(turn, () => { s = [4, 8, 0x10].find(b => !(I(N.sticks) & b)); return s; });
      if (s === 4) { if (P.dec(a) & 0x80) M[a] = n - 1; }
      else if (s === 8) { if (P.inc(a) >= n) M[a] = 0; }
      else return;
    }
  };
  P.menu_shields = function* () {
    M[N.message_no] = 14;
    P.message();
    if (M[N.shields]) { P.store(N.sfx_request_3, 0x1E); if (!neg(N.shield_on)) { M[N.shields]--; M[N.shield_on] = 0xFF; } }
    yield* released(0x9562);
    yield* P.until(0x9568, fire);
  };
  const menuRow = x => { P.setWord(N.menu_ptr_lo, at(N.menu_rows_lo, x) | at(N.menu_rows_hi, x) + (I(N.screen_buf) ? 4 : 0) << 8); return P.word(N.menu_ptr_lo); };
  P.menu_mark = () => {
    for (let x = 4; x >= 0; x--) { const p = menuRow(x); M[p] = M[p + 10] = 0x45; }
    const p = menuRow(M[N.menu_row]);
    M[p] = 0x58; M[p + 10] = 0x59;
    P.req(0x16, 0x16, 0x1C);
  };
  P.menu_clear = () => { const s = I(N.screen_buf) ? 0x7400 : 0x7000; for (const o of [0x1EE, 0x216, 0x23E]) M.fill(0, s + o, s + o + 11); };
};
})(typeof window !== 'undefined' ? window : globalThis);
