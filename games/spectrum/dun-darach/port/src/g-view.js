// The street view ($7CA4-$8120): a step along the street, which scrolls the view four pixels and
// draws a new column of scenery every second step; entering a location; finding the street the
// player stands in; and the whole screen drawn again: the view, the frame, the compass and the
// panel's words for a shop, a bank, a portal or a room.
//
// The view is built off screen at $5E68, 34 bytes a line (32 shown) and 80 lines, with two rows of
// colour above it at $5E24; blit_play_area copies it to the screen.
(function (root) {
'use strict';
const G = root.DDGroups = root.DDGroups || {};
G.view = function (P) {
  const M = P.M, w = P.w, setw = P.setw;
  const copy = (s, d, n) => { for (let k = 0; k < n; k++) M[(d + k) & 0xFFFF] = M[(s + k) & 0xFFFF]; };
  const ints = on => { if (P.io.ints) P.io.ints(on); };

  // step_moves ($7CA4): eight JRs, one for each heading forward ($7CA4) and backward ($7CAC): a
  // step of one along the street, y up, x up, y down or x down. hl is the JR's address, and the
  // table is where each JR goes ($7CB4 y up, $7CBC x up, $7CC4 y down, $7CCC x down); gives back
  // the coordinate stepped (hl)
  const Y_UP = [0xB15C, 1], X_UP = [0xB15A, 1], Y_DOWN = [0xB15C, -1], X_DOWN = [0xB15A, -1];
  const STEP = { 0x7CA4: Y_UP, 0x7CA6: X_UP, 0x7CA8: Y_DOWN, 0x7CAA: X_DOWN, 0x7CAC: Y_DOWN, 0x7CAE: X_DOWN, 0x7CB0: Y_UP, 0x7CB2: X_UP };
  P.def(0x7CA4, 'step_moves', hl => {
    const [at, by] = STEP[hl];
    const v = (w(at) + by) & 0xFFFF;
    setw(at, v);
    return v;
  });
  // scroll_view ($7CD4): one step: a new column at the view's hidden right edge first when the
  // coordinate along the street is even (left edge, walking backwards), the step taken, the
  // district checked every 32 units, then the whole view rolled four pixels through the
  // accumulator (RLD from the end, or RRD from the start); on the odd steps the two rows of colour
  // move a square too
  P.def(0x7CD4, 'scroll_view', () => {
    const back = M[0xB162] === 2;
    const along = (M[0xB160] & 1) ? w(0xB15A) : w(0xB15C);
    if (!(along & 1)) P.draw_view_column(back ? 0x5E68 : 0x5E89, back ? 0x7C84 : 0x7C94);
    const l = P.step_moves((back ? 0x7CAC : 0x7CA4) + 2 * M[0xB160]) & 255;
    let a = l & 0x1E;
    if (a === 0x1E) a = P.show_district();
    if (!back) {
      for (let hl = 0x6907; hl > 0x6907 - 2 * 0xAA * 8; hl--) {
        const v = M[hl];
        M[hl] = ((v << 4) | (a & 15)) & 255;
        a = (a & 0xF0) | (v >> 4);
      }
      if (along & 1) copy(0x5E25, 0x5E24, 0x43);
    } else {
      for (let hl = 0x5E68; hl < 0x5E68 + 2 * 0xAA * 8; hl++) {
        const v = M[hl];
        M[hl] = ((a & 15) << 4) | (v >> 4);
        a = (a & 0xF0) | (v & 15);
      }
      if (!(along & 1)) for (let k = 0x42; k >= 0; k--) M[0x5E25 + k] = M[0x5E24 + k];
    }
  });
  // enter_location ($7DA8): location a (1, the city, to 12): its record of eight bytes from $690B
  // to $B174 (the two lists of streets, the kind, the exit check, the colour); the actors cleared,
  // the district, the panel of things carried
  P.def(0x7DA8, 'enter_location', a => {
    M[0xB158] = a;
    copy(0x6903 + 8 * a, 0xB174, 8);
    P.reset_actors();
    P.show_district();
    P.draw_inventory_panel();
  });
  // redraw_location ($7DCB): the location entered again, and the screen drawn
  P.def(0x7DCB, 'redraw_location', () => { P.enter_location(M[0xB158]); P.draw_screen(); });
  // find_segment ($7DD4): the street the player stands in: the location's list for the heading's
  // axis searched for a stretch whose cross coordinate is within four and whose length holds the
  // player (six ahead or behind in a doorway); B157 counts the stretches passed. Found, the player
  // is put on its line; not found (off the streets), a stretch of eight is made up around the
  // player at $B19C. The view's limits, 34 past each end, and the side's scenery list follow
  P.def(0x7DD4, 'find_segment', () => {
    M[0xB157] = 0;
    let de = w(0xB15A), hl = w(0xB15C), ix;
    const h = M[0xB160];
    if (!(h & 1)) ix = w(0xB174);
    else { ix = w(0xB176); [de, hl] = [hl, de]; }
    if (M[0xB19A]) {
      const bc = M[0xB160] < 2 ? 6 : 0xFFFA;
      hl = (M[0xB162] === 2 ? hl - bc : hl + bc) & 0xFFFF;
    }
    const bc = hl;
    let found = false;
    for (;; ix = (ix + 12) & 0xFFFF) {
      const d = (w(ix) - de) & 0xFFFF;
      if (w(ix) >= de) {
        if (w(ix) - de - 4 - 1 >= 0) break;
      } else if (((d + 4) & 0xFFFF) & 0x8000) { M[0xB157]++; continue; }
      if (w(ix + 2) - bc - 1 >= 0) { M[0xB157]++; continue; }
      if (w(ix + 4) - bc >= 0) { found = true; break; }
      M[0xB157]++;
    }
    let a;
    if (!found) {
      let x = w(0xB15A), y = w(0xB15C);
      a = M[0xB160];
      if (a & 1) [x, y] = [y, x];
      setw(0xB19C, x);
      setw(0xB19E, (y - 4) & 0xFFFF);
      setw(0xB1A0, (y + 4) & 0xFFFF);
      ix = 0xB19C;
      setw(0xB165, ix);
      M[0xB167] = a;
    } else {
      setw(0xB165, ix);
      M[0xB167] = M[0xB160];
      setw(0xB168, ix);
      M[0xB16A] = M[0xB160];
      a = M[0xB160];
      if (a & 1) setw(0xB15C, w(ix)); else setw(0xB15A, w(ix));
    }
    setw(0xB1AA, ((w(ix + 2) - 0x22) & 0xFFFF) | 0x8000);
    setw(0xB1B4, ((w(ix + 4) + 0x22) & 0xFFFF) | 0x8000);
    setw(0xB172, (a & 2) ? w(ix + 8) : w(ix + 6));
  });
  // fill_view_attrs ($7EDD): the view's ten rows of colour in the location's colour
  P.def(0x7EDD, 'fill_view_attrs', () => { for (let k = 0; k < 0x140; k++) M[0x58C0 + k] = M[0xB17B]; });
  // draw_whole_view ($7EED): the view drawn afresh: from 66 units behind the player (both
  // coordinates rounded down to even), 34 columns two steps apart, walking forwards; then the
  // player put back where they were, rounded
  P.def(0x7EED, 'draw_whole_view', () => {
    let hl = w(0xB15A) & 0xFFFE, de = w(0xB15C) & 0xFFFE;
    const x0 = hl, y0 = de, walk = M[0xB162];
    M[0xB162] = 1;
    const a = M[0xB160];
    if (!(a & 1)) [hl, de] = [de, hl];
    hl = (hl + ((a & 2) ? 0x42 : 0xFFBE)) & 0xFFFF;
    if (!(a & 1)) [hl, de] = [de, hl];
    setw(0xB15A, hl); setw(0xB15C, de);
    let col = 0x5E68;
    for (let b = 0x22; b; b--) {
      P.draw_view_column(col, 0x7C94);
      const t = 0x7CA4 + 2 * M[0xB160];
      P.step_moves(t);
      P.step_moves(t);
      col++;
    }
    M[0xB162] = walk;
    setw(0xB15A, x0); setw(0xB15C, y0);
  });
  // draw_screen ($7F6F): with the interrupts off, the doors in view forgotten, the street found
  // and drawn; the player's pose from the heading the camera looks at (towards, away, or across
  // with the walking direction); the top rows of colour blacked out (all but the message's line
  // while one shows), the view's rows coloured; the frame's three pieces, the compass, the panel's
  // words for the location's kind; the player, and the view to the screen
  P.def(0x7F6F, 'draw_screen', () => {
    ints(false);
    M[0x7F6E] = 1;
    P.zero_bytes(0x7F78);
    P.find_segment();
    P.draw_whole_view();
    let e = M[0xB15E];
    if (!M[0xB19A]) {
      const a = M[0xB163], l = M[0xB160];
      e = 0x12;
      if (a !== l) {
        e = 0x13;
        if (((a + 2) & 3) !== l) {
          e = 0x10;
          const d = (M[0xB163] - l) & 3;
          M[0xB162] = d === 3 ? 2 : d;
        }
      }
    }
    M[0xB15E] = e; M[0xB15F] = 0;
    const n = M[0xB19B] ? 0xA5 : 0xBF;
    for (let k = 0; k <= n; k++) M[0x5800 + k] = 0;
    P.fill_view_attrs();
    P.CHAN_OPEN(2);
    P.draw_frame_piece(0xD0, 0x00F8, 3);
    P.draw_frame_piece(0xD1, 0x0060, 3);
    P.draw_frame_piece(0xC9, 0x0000, 5);
    // the compass: four letters from "neswnesw", each after its own colours and AT
    let hl = 0x7F56 + M[0xB160], de = 0x7F5E;
    for (let c = 4, b = 7; c; c--, b = 3) {
      for (; b; b--) P.print_char(M[de++]);
      P.print_char(M[hl++]);
    }
    P.print_inline(0x8019);
    const kind = M[0xB178];
    if (kind === 1 || kind === 2) {
      if (kind === 1) {
        P.print_inline(0x802D);
        P.print_inline(0x805D);
        P.print_string(P.item_name(M[0xB0DE]));
      } else {
        P.print_inline(0x8043);
        P.print_word(M[w(0xB16E) + 6]);
      }
      P.print_inline(0x806D);
      P.print_bcd(0xB0E4);
      P.print_inline(0x807D);
    } else if (kind === 3) P.show_text_window(0x8083);
    else if (kind === 8) P.show_text_window(w(w(0xB16E) + 3));
    else if (kind === 9) P.show_text_window(0x80B2);
    else if (kind === 10) {
      P.clear_district_rows();
      setw(0xB17C, 0);
      P.show_text_window(0x80E1);
    }
    if (M[0xB19A]) P.draw_scene_with_player(); else P.draw_scene_pose(M[0xB15E]);
    P.blit_play_area();
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
