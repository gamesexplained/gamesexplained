// The loopspace pattern ($3FAD-$42B3), from the interrupt: eight pens that turn by the four
// co-ordinates, each with a trail of sixteen steps. It runs behind the title, between levels, and in
// Off-Duty mode, where the stick sets the co-ordinates.
(function (root) {
'use strict';
const N = root.HunterNames;
root.HunterGroups.pattern = function (P) {
  const M = P.M, neg = P.neg, io = P.io;
  const at = (table, x) => M[table + x];
  const pen = (lo, hi, x) => M[lo + x] | M[hi + x] << 8;
  const onScreen = p => (p >> 8) < 0x73 || (p & 0xFF) < 0xE8;

  P.pattern_intro = () => {
    if (!neg(N.pattern_on)) return;
    if (neg(N.bonus) && M[N.screen_buf]) return;
    if (P.dec(N.note_delay) & 0x80) M[N.note_delay] = 0;
    if (neg(N.level_won) && P.inc(N.pattern_spin_slow) >= M[N.pattern_left]) {   // the ship spins, slower and slower
      M[N.pattern_spin_slow] = 0;
      if (P.inc(N.pattern_spin) >= 16) M[N.pattern_spin] = 0;
      P.ship_frames(M[N.pattern_spin]);
    }
    if (neg(N.after_bonus)) return P.pattern_step();
    M[N.coord_ptr_hi] = 0x54;
    const s = M[N.sticks] & 0x1F;
    if (s === M[N.pattern_stick]) return P.pattern_cursor();
    M[N.pattern_stick] = s;
    if (s !== 0x1F) {
      P.pattern_note();
      if (M[N.message_no] !== 9) {
        if (P.inc(N.pattern_colours) >= 4) M[N.pattern_colours] = 0;
        const x = M[N.pattern_colours];
        io.vicWrite(0x22, at(N.colours_d022, x)); io.vicWrite(0x23, at(N.colours_d023, x));
      }
    }
    P.pattern_edit(s);
  };
  // the stick on the co-ordinates: left and right choose, down and up change
  P.pattern_edit = s => {
    if (!(s & 4)) { P.coord_draw_hilite(); if (P.dec(N.coord_chosen) & 0x80) { M[N.coord_chosen] = 0; return P.pattern_cursor(); } }
    if (!(s & 8)) { P.coord_draw_hilite(); if (P.inc(N.coord_chosen) >= 4) { M[N.coord_chosen] = 3; return P.pattern_cursor(); } }
    const x = M[N.coord_chosen], a = N.coord1 + x, top = at(N.coords_limits, x);
    if (!(s & 2)) M[a] = M[a] === 0 ? top : M[a] - 1;
    else if (!(s & 1)) { const v = M[a] + 1 & 255; M[a] = v <= top ? v : 0; }
    else return P.pattern_step();
    P.coord_draw_hilite();
    P.pattern_cursor();
  };
  // the chosen co-ordinate blinks in Off-Duty mode
  P.pattern_cursor = () => {
    const x = M[N.coord_chosen];
    M[N.coord_ptr_lo] = at(N.coords_at, x);
    const n = P.inc(N.pattern_blink);
    if (n >= 3 && n < 5) { if (neg(N.offduty_on)) for (let y = 0; y < 0x18; y += 3) M[P.word(N.coord_ptr_lo) + y] = 0x55; }
    else { if (n >= 5) M[N.pattern_blink] = 0; if (neg(N.offduty_on)) P.panel_char_40(at(N.coord1, x)); }
    P.pattern_step();
  };
  P.coord_draw_hilite = () => {
    if (!neg(N.offduty_on)) return;
    const x = M[N.coord_chosen];
    M[N.coord_ptr_lo] = at(N.coords_at, x);
    P.panel_char_40(at(N.coord1, x));
  };
  P.panel_char_40 = c => { const f = N.panel_font + (8 * c & 255), p = P.word(N.coord_ptr_lo); for (let i = 0; i < 8; i++) M[p + 3 * i] = M[f + i]; };

  const centre = () => { for (let y = 7; y >= 0; y--) { M[N.pens_lo + y] = 0x1B; M[N.pens_hi + y] = 0x72; } };
  P.pattern_step = () => {
    const title = neg(N.pattern_title), free = c => c < (title ? 8 : 0x20);
    if (P.inc(N.pattern_ring) >= 16) M[N.pattern_ring] = 0;
    const slot = 8 * M[N.pattern_ring];
    for (let i = 0; i < 8; i++) {                  // the oldest step of each trail goes
      const p = pen(0x4700, 0x4780, slot + i);
      P.setWord(N.pen_ptr_lo, p);
      if (onScreen(p) && free(M[p])) M[p] = 0;
    }
    M[N.pattern_pen] = 0xFF;
    if (!title) P.pattern_restart();
    for (let x = 7; x >= 0; x--) {
      const p = pen(N.pens_lo, N.pens_hi, x), ring = M[N.pattern_ring];
      P.setWord(N.pen_ptr_lo, p);
      if (onScreen(p) && free(M[p])) M[p] = at(title ? N.pattern_cols_title : neg(N.after_bonus) || neg(N.offduty_on) ? N.pattern_cols_offduty : N.pattern_cols_play, ring);
      P.pen_move(x, p);
    }
    for (let y = 0; y < 8; y++) { M[0x4700 + slot + y] = M[N.pens_lo + y]; M[0x4780 + slot + y] = M[N.pens_hi + y]; }
  };
  // fire sends the pens back to the centre; between levels the pattern has its time
  P.pattern_restart = () => {
    const reset = neg(N.pattern_reset);
    if (!reset && M[N.pattern_stick] & 0x10) M[N.pattern_held] = 0;
    else if (reset || !neg(N.pattern_held)) { centre(); M[N.pattern_reset] = 0; M[N.pattern_held] = 0xFF; }
    if (neg(N.offduty_on) || P.inc(N.pattern_slow) < 0x40) return;
    M[N.pattern_slow] = 0;
    if (P.dec(N.pattern_left) & 0x80) M[N.pattern_left] = 0;
  };
  // a pen turns by co-ordinate 4 every co-ordinate 3 steps and by 2 every 1, and goes on a cell
  P.pen_move = (x, p) => {
    for (const [count, every, by] of [[N.pen_count1, N.coord3, N.coord4], [N.pen_count2, N.coord1, N.coord2]]) {
      if (P.inc(count + x) < M[every]) continue;
      M[count + x] = 0; M[N.pen_dirs + x] = M[by] + M[N.pen_dirs + x] & 7;
    }
    const d = M[N.pen_dirs + x];
    p = at(N.pen_signs, d) & 0x80 ? p - at(N.pen_steps, d) : p + at(N.pen_steps, d);
    let hi = p >> 8 & 255;
    if (at(N.pen_signs, d) & 0x80) { if (hi < 0x70) hi = 0x73; } else if (hi >= 0x74) hi = 0x70;
    M[N.pens_lo + x] = p; M[N.pens_hi + x] = hi;
  };
  P.pattern_note = () => {
    if (M[N.note_delay]) return;
    if (P.inc(N.note_index) >= 3) M[N.note_index] = 0;
    const x = M[N.note_index];
    M[N.note_sound] = at(N.note_sounds, x); M[N.sfx_request + at(N.note_voices, x)] = M[N.note_sound]; M[N.note_delay] = 0x19;
  };
  P.pattern_centre = centre;
};
})(typeof window !== 'undefined' ? window : globalThis);
