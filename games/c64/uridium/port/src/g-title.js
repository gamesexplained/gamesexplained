// Outside play ($2150-$245A, $17F8-$19F4 and around): the title pages and their option keys, the
// demonstration's pilot, the status line, the hall of fame and the score.
(function (root) {
'use strict';
const N = root.UridiumNames;
const RANDOM = 0x0800;                             // the table of random bytes, a page
root.UridiumGroups.title = function (P) {
  const M = P.M, io = P.io;
  const req = (v, n) => P.store(N.sound_req + v, n);

  // --- the status line
  P.status_line = () => {
    if (M[N.frame] & 0x7F) return;
    M[N.tmp0] = M[N.status_msg];
    const s = M[N.status_msg] = M[N.status_msg] + 1 & 3;
    if (s === 0 || M[N.game_mode] === 3) P.print_string(N.str_logo_status);
    else if (s === 1) P.print_string(N.str_hiscore_label);
    else if (s === 2) P.print_string(N.str_hiscore_value);
    else if (M[N.game_mode] === 2) P.print_string(M[N.level_name_lo + M[N.level]] | M[N.level_name_hi + M[N.level]] << 8);
    else P.option_icons();
  };
  P.option_icons = () => {
    const y = M[N.players];
    P.print_string(M[N.opt_str_ptrs + y] | M[0x3573 + y] << 8);
    P.print_string(M[N.mono] ? N.str_icon_mono : N.str_icon_colour);
  };
  P.option_keys = () => {
    const k = M[N.keys];
    if (!(k & 0x10)) {
      P.setWord(0xB025, 0xDC00); P.setWord(0xB028, 0xDC01);
      M[N.players] = k & 0x80 ? 1 : 2;
      P.print_string(k & 0x80 ? N.str_icon_1p : N.str_icon_2p_shared);
    } else if ((k & 0xA0) === 0x80) { M[N.players] = 0; P.print_string(N.str_icon_2p_two); } else return;
    if (M[N.status_msg] === 3) P.option_icons();
  };
  P.colour_keys = () => {
    const k = M[N.keys];
    if (k & 8) return;
    P.print_string(k & 0x80 ? N.str_colour : N.str_mono);
    M[N.mono] = k & 0x80 ? 0 : 0xFF;
    P.colour_icons();
    if (M[N.status_msg] === 3) P.option_icons();
  };
  P.colour_icons = () => {
    const m = M[N.mono];
    P.wr(0xD85A, m ? 0xF1 : 0xF2); P.wr(0xD85B, m ? 0xF1 : 0xF2);
    P.wr(0xD882, m ? 0xF1 : 0xF5); P.wr(0xD883, m ? 0xF1 : 0xF6);
  };
  // the current player's corner bright, the other's dim, or out with one player
  P.status_colours = () => {
    const one = M[N.players] === 1, second = !one && M[N.player] !== 1;
    const LIT = [0xF1, 0xFE, 0xF1, 0xFD], DIM = [0xFE, 0xF6, 0xFD, 0xF5], OUT = [0xF0, 0xF0, 0xF0, 0xF0];
    const corner = (at, c) => { for (let r = 0; r < 4; r++) for (let x = 0; x < 10; x++) P.wr(at + 40 * r + x, c[r]); };
    corner(0xD800, second ? DIM : LIT); corner(0xD81E, one ? OUT : second ? LIT : DIM);
  };

  // --- the pages
  P.title_page = function* () {
    M[N.counter] = 2; M[N.frame] = 0;
    for (;;) {
      P.read_stick(); P.read_keys(); P.volume_keys(); P.status_line(); P.option_keys(); P.colour_keys();
      yield* P.delay(12);
      M[N.frame]++;
      if (!M[N.fire] || (!M[N.frame] && !P.dec(N.counter))) return;
    }
  };
  P.message_page = function* () {
    M[N.frame] = 0;
    do {
      yield* P.flagClear(0x2186);
      P.scroll_step(); P.draw_map(); P.draw_stars(); P.draw_ports();
      P.read_stick(); P.read_keys(); P.status_line(); P.volume_keys(); P.colour_keys(); P.option_keys();
      M[N.frame]++;
      if (!M[N.fire]) return;
    } while (M[N.map_pos_hi] < 14 || !(M[N.map_pos] & 0x80));
  };
  // the giant message as a level's list of pieces, up to four to a letter
  P.build_message = () => {
    let out = 0, i = 0;
    const put = c => { M[0x8010 + out] = c; out = out + 1 & 255; };
    for (; !(M[N.message_text + i] & 0x80); ) {
      const p = 0xC060 + M[N.giant_letter_index + M[N.message_text + i]];
      P.setWord(N.ptr_c, p);
      for (let y = 0; y < 4; y++) if (M[p + y]) put(M[p + y]);
      put(1);
      if (++i & 0x80) break;
    }
    M[N.tmp1] = i; M[N.tmp2] = out;
    for (let y = 0; y < 4; y++) put(0);
  };

  // --- the demonstration
  const ROTATING = { 0x22D3: 'status_line', 0x1F7F: 'spawn_mine', 0x23B5: 'colour_keys', 0x2342: 'option_keys' };
  P.demo = function* () {
    M[N.game_mode] = 1;
    M[N.auto_h] = M[N.demo_v] = 0;
    for (let i = 0; i < 5; i++) M[N.score + i] = 0;          // and the wave
    M[N.tries] = 7; M[N.demo_fire] = 0x10;
    M[N.level] = (M[RANDOM] & 7) + 1;
    yield* P.level_setup();
    P.waves_start();
    M[N.counter] = 8;
    P.sprite_from_record(0x32C1);
    P.sprite_from_record(M[0x330F] | M[0x3319] << 8);
    io.vicWrite(0x25, M[N.manta_mc]); io.vicWrite(0x2E, M[N.level_mc2]);
    M[N.port_colour_now] = 0xFF;
    P.set_limits();
    do {
      yield* P.flagClear(0x221A);
      P.draw_bullets(); P.scroll_step(); P.draw_map(); P.draw_stars(); P.draw_ports();
      P.enemies_frame(); P.wave_control();
      P.read_stick(); P.read_keys(); P.volume_keys();
      if (!M[N.fire]) return;
      M[N.score_2] = 0;
      M[N.frame]++;
      const y = M[N.frame] & 3;
      M[0x2254] = M[N.demo_rotating_lo + y]; M[0x2255] = M[N.demo_rotating_hi + y];
      P[ROTATING[P.word(0x2254)]]();
      P.demo_stick();
      P.fire_control(); P.manta_vertical(); P.manta_speed(); P.manta_limits(); P.manta_animate();
      if (M[N.manta_lost]) { M[N.fire] = 0x10; yield* P.manta_explodes(); P.stir_random(); return; }
    } while (M[N.frame] || P.dec(N.counter));
    M[N.fire] = 0x10;
    P.stir_random();
  };
  P.demo_stick = () => {
    M[N.fire] = M[N.demo_fire];
    if (P.random() >= 0xBE) M[N.demo_fire] = M[N.fire] = M[N.fire] ^ 0x10;
    for (const [keep, stick] of [[N.demo_v, N.stick_v], [N.auto_h, N.stick_h]]) {
      M[stick] = M[keep];
      const r = P.random();
      if (r >= 0xB4) M[stick] = M[keep] = r < 0xDC ? 0 : r < 0xEE ? 1 : 0xFF;
    }
  };
  P.stir_random = () => {
    for (let i = 0; i < 256; i++) M[RANDOM + i] ^= P.random();
    M[N.tmp1] = 0;
  };

  // --- score and lives
  // a + b + c in decimal, two digits
  const bcd = (a, b, c) => {
    let lo = (a & 15) + (b & 15) + c, hi = (a >> 4) + (b >> 4);
    if (lo > 9) { lo -= 10; hi++; }
    return hi > 9 ? [hi - 10 << 4 | lo, 1] : [hi << 4 | lo, 0];
  };
  P.add_score = y => {
    let c = 0, extra = 0;
    [M[N.score_lo + y], M[N.score_hi + y], 0, 0].forEach((n, i) => {
      [M[N.score_3 - i], c] = bcd(M[N.score_3 - i], n, c);
      if (i === 1) extra = c;
    });
    if (c) { for (let i = 0; i < 4; i++) M[N.score + i] = 0x99; return; }
    if (!extra) return;
    const [lives, over] = bcd(M[N.lives], 1, 0);
    if (over) return;
    M[N.lives] = lives;
    P.print_lives();
    req(0, 0x81);
  };
  P.print_lives = () => {
    const at = M[N.player] === 1 ? 0x3142 : 0x3149;
    M[at] = M[N.lives] >> 4 || 0x30; M[at + 1] = M[N.lives] & 15;
    P.print_string(at === 0x3142 ? N.str_lives_1up : N.str_lives_2up);
  };

  // --- the hall of fame: eight entries of 22 bytes, the score in the last four
  P.enter_hiscore = function* () {
    let e = 0x368A, to = 0xA400, place = 9;
    // Byte by byte from the top, but the test for the end (CMP #$16 at $181B, where CPY was meant)
    // looks at the byte and not at the count: two equal bytes of $16 or more end it there, and the
    // new score passes the entry whatever the digits after them
    const beaten = () => {
      for (let y = 0x12; ; y = y + 1 & 255) {
        const theirs = M[e + y], mine = M[N.spr_shape + y & 255];
        if (theirs !== mine) return theirs < mine;
        if (theirs >= 0x16) return true;
      }
    };
    while (place > 1 && beaten()) {
      for (let y = 5; y < 22; y++) M[to + y] = M[e + y];
      place--; to = e; e -= 22;
    }
    M[N.landing] = place;
    P.setWord(N.ptr_c, e); P.setWord(N.ptr_b, to);
    if (place === 9) return;
    M[N.tmp1] = 0;
    M[0x38BD] = M[0x38BE] = 0x28;
    P.print_string(N.str_status_blank); P.print_string(N.str_initials); P.print_string(N.str_great_score);
    req(0, 0x1F); req(2, 0x1F); req(1, 0x20);
    M[N.frame] = 0; M[N.counter] = 5;
    for (let i = 0; i < 3; i++) yield* P.enter_letter();
    for (let i = 0; i < 3; i++) M[to + 14 + i] = M[0x38BC + i];
    for (let i = 0; i < 4; i++) M[to + 18 + i] = M[N.score + i];
    let lead = 0x30, y = 5;
    for (let i = 0; i < 4; i++) for (const d of [M[N.score + i] >> 4, M[N.score + i] & 15]) { if (d) lead = 0; M[to + y++] = d || lead; }
    M[N.tmp0] = lead; M[N.tmp1] = 4;
    if (place !== 1) return;
    // the best of all: the status line's and the giant message's too
    for (let i = 0; i < 13; i++) M[0x352A + i] = M[0x35F5 + i];
    y = 0;
    for (let i = 0; i < 12; i++) if (i >= 7 || M[0x35F5 + i] !== 0x30) M[0x34C3 + y++] = M[0x35F5 + i];
  };
  P.enter_letter = function* () {
    if (!M[N.counter]) return;
    M[N.tmp2] = 0;
    const turn = function* () { yield* P.frame_tick(); yield* P.frame_tick(); P.cycle_colours(); };
    const late = () => !M[N.frame] && !P.dec(N.counter);
    do {
      yield* turn();
      const a = (M[N.stick_v] | M[N.stick_h]) + M[N.tmp2] & 255;
      M[N.tmp2] = a & 0x80 ? 0x1A : a < 0x1B ? a : 0;
      M[0x38BC + M[N.tmp1]] = M[N.initials_alphabet + M[N.tmp2]];
      P.print_string(N.str_entry);
      if (late()) return;
    } while (M[N.fire]);
    do { yield* turn(); if (late()) return; } while (!M[N.fire]);
    M[N.tmp1]++;
  };
  P.cycle_colours = () => {
    const c = N.flash_colours + (M[N.frame] >> 1 & 7);
    M[0x37AC] = M[c]; M[0x37AB] = M[0x37A9] = M[c + 1]; M[0x37A8] = M[0x37A6] = M[c + 2];
    M[0x37A5] = M[0x37A3] = M[c + 3]; M[N.colours_flash] = M[c + 4];
    P.colour_rows(0xD8A0, N.colours_flash, 16);
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
