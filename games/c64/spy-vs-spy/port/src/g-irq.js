// The raster interrupt, twice an NTSC frame at lines 50 and 150: the background colour of the half
// that begins, that half's sprites, its spy's clock, the controls, the sound effects and the music.
(function (root) {
'use strict';
(root.SpyGroups = root.SpyGroups || {}).irq = P => {
const { M, T, V } = P, io = P.io;
// the handler's own cycles, from the interrupt to the write of the background colour, and after it
// on the options and other screens and in play
const TO_COLOUR = 63, REST = 36, REST_IN_PLAY = 102;
const vicOr = (r, v) => io.vicWrite(r, io.vicRead(r) | v), vicAnd = (r, v) => io.vicWrite(r, io.vicRead(r) & v);

P.irq_handler = () => {
  const st = io.vicRead(0x19);
  if (!(st & 0x80)) return;
  P.tick(TO_COLOUR);
  io.vicWrite(0x19, st);
  if (!(st & 1)) return;
  const x = M[V.irq_half] ^= 1;
  io.vicWrite(0x12, M[T.raster_lines + x]);
  io.vicWrite(0x21, M[V.colour + x]);
  P.tick(M[V.irq_mode] === 2 ? REST_IN_PLAY : REST);
  if (M[V.irq_mode] === 0) return;
  if (M[V.irq_mode] !== 2) {                       // the options and other screens
    P.read_controls();
    if (x) P.play_music();
    P.play_sfx();
    return;
  }
  if (!(M[V.airport] & 0x80)) P.irq_play(x);
  P.irq_play_tail();
};
P.irq_play = x => {
  for (const r of [1, 3, 5, 7]) io.vicWrite(r, M[T.overlay_rows + x]);
  vicOr(0x10, 0x0F);
  // the items in a spy's hands or briefcase light up on his trapulator; an item the other spy put
  // among them blinks
  M[0x29] = (io.vicRead(0x15) & 0xF0) | M[V.items + x];
  if (M[V.clock_on + x]) {
    if (P.dec(0x259) === 0) { M[0x258] ^= 1; M[0x259] = 0x14; }
    if (M[0x258] && M[V.items + x]) {
      for (let y = 3; y >= 0; y--) {
        const at = M[V.item_place + 1 + y];
        if ((at & 0x80) && at !== 0xFF && (at & 1) === M[V.irq_half]) M[0x29] &= ~M[T.item_bits + y];
      }
    }
  }
  io.vicWrite(0x15, M[0x29]);
  if (M[V.host] & 0x80) P.flash_room(x);
  else if (M[V.host] === M[V.irq_half]) { P.flash_room(0); P.flash_room(1); x = 1; }
  P.shake_screen(x);
};
P.flash_room = x => {
  const n = M[V.flash + x];
  if (n === 0 || n & 0x80) return;
  if (P.dec(V.flash + x)) io.vicWrite(0x21, 1);
};
P.shake_screen = x => {
  if (x !== 1) {
    let n = 0;
    if (M[V.flash] & 0x80) { n = P.dec(V.flash) & 0x7F; if (!n) M[V.flash] = 0; }
    M[0x29] = n & 1;
    io.vicWrite(0x16, (io.vicRead(0x16) & 0xF8) | M[0x29]);
  }
  P.place_spy_sprite();
};
P.place_spy_sprite = () => {
  let x = M[V.irq_half];
  const held = M[V.held + x];
  if (held & 0x80) return P.place_arrow(x);
  const c = M[T.frame_class + held], h = M[V.height + x];
  if (M[V.climbing + x] && !(h & 0x80) && h >= 9) return P.place_arrow(x);
  if (M[V.clip_right + x] || M[V.clip_left + x]) return P.place_arrow(x);
  P.point(0x2F, T.overlay_offset_lo, T.overlay_offset_hi, c);
  let y = c, n;
  if (c === 2) n = 0xEE; else if (c >= 0x0C) n = 0xF6; else { y = Math.min(M[V.facing + x], 3); n = M[T.overlay_nudge_x + y]; }
  M[0x2A] = n; M[0x3A] = M[T.overlay_facing + y];
  P.build_spy_sprite(x);
  const at = P.ptr(0x2F), s = M[T.overlay_sprite_num + x];
  M[0x2A] = 2 * M[V.screen_x + x] + M[at] + M[0x2A];
  M[0x2B] = M[V.screen_y + x] + M[at + 1];
  M[0x63F8 + s] = 0x90 + s;
  io.vicWrite(0x27 + s, M[at + 2]);
  io.vicWrite(2 * s, M[0x2A] + 0x33);
  io.vicWrite(2 * s + 1, M[0x2B] + 0x18);
  vicOr(0x15, M[T.overlay_sprite_bit + x]);
  vicAnd(0x10, M[T.overlay_sprite_mask + x]);
};
P.place_arrow = x => {
  if (M[V.trapulator + x] < 0x81) return vicAnd(0x15, M[T.overlay_sprite_mask + x]);
  const col = M[0x200 + x], s = M[T.overlay_sprite_num + x];
  M[0x2D] = M[T.arrow_x + col];
  M[0x2B] = M[T.arrow_col_dy + col] + M[T.arrow_y_rows + M[0x202 + x]];
  M[0x29] = M[T.arrow_half_y + x];
  M[0x63F8 + s] = 0x94;
  io.vicWrite(0x27 + s, 7);
  io.vicWrite(2 * s, M[0x2D]);
  io.vicWrite(2 * s + 1, M[0x2B] + M[0x29]);
  vicOr(0x15, M[T.overlay_sprite_bit + x]);
  vicOr(0x10, M[T.overlay_sprite_bit + x]);
};
P.irq_play_tail = () => {
  P.play_sfx();
  P.tick_clock(M[V.irq_half]);
  P.read_controls();
  if (M[V.irq_half]) P.play_music(); else P.place_plane_sprites();
};
// The seven sprites of the aeroplane, six until it takes the winner aboard
P.place_plane_sprites = () => {
  const mode = M[V.airport];
  if (!(mode & 0x80)) return;
  io.vicWrite(0x15, mode & 1 ? 0x7F : 0x7E);
  M[0x2C] = 0;
  io.vicWrite(0x10, 0);
  for (let i = 0; i < 7; i++) {
    const v = (M[V.plane_x] + M[T.plane_dx + i]);
    io.vicWrite(2 * i, (2 * v & 0xFF) | v >> 8);
    if (v & 0x80) M[0x2C] |= M[T.plane_x9 + i];
    io.vicWrite(2 * i + 1, M[V.plane_y] + M[T.plane_dy + i]);
  }
  io.vicWrite(0x10, M[0x2C]);
  for (let i = 6; i >= 0; i--) M[0x63F8 + i] = 0x90 + i;
};
// The sprite of what a spy holds, unpacked when it changes and mirrored when he turns
P.build_spy_sprite = x => {
  const c = M[T.frame_class + M[V.held + x]], dest = M[T.overlay_sprite_lo + x] | M[T.overlay_sprite_hi + x] << 8;
  if (c !== M[V.sprite_class + x]) {
    P.count('sprite');
    M[V.sprite_class + x] = c;
    P.setPtr(T.sprite_dest_lo2, dest); P.setPtr(T.sprite_clear_lo, dest);
    P.point(T.bs_shape_op_lo, T.sprite_shape_lo, T.sprite_shape_hi, c + 5);
    const from = P.ptr(T.bs_shape_op_lo), wide = M[T.sprite_shape_width + c + 5];
    M[0x29] = wide;
    for (let i = 0; i < 0x40; i++) M[dest + i] = 0;
    for (let r = 0; r < M[T.sprite_shape_rows + c + 5]; r++) for (let i = 0; i < wide; i++) M[dest + 3 * r + i] = M[from + wide * r + i];
    M[0x2E] = 0; M[0x2D] = 0; M[0x2C] = 0xFF;
    M[V.sprite_facing + x] = 1;
  }
  if (c >= 0x0C || M[0x3A] === M[V.sprite_facing + x]) return;
  P.count('turned');
  M[V.sprite_facing + x] = M[0x3A];
  P.setPtr(0x31, dest);
  for (let i = 0; i < 0x3F; i += 3) {
    const a = M[dest + i];
    M[0x2C] = M[dest + i + 2];
    M[dest + i + 2] = M[V.mirrored + a];
    M[dest + i] = M[V.mirrored + M[0x2C]];
    M[dest + i + 1] = M[V.mirrored + M[dest + i + 1]];
  }
};

// ---- the clocks, in BCD: hundredths counted once a frame, so that a second lasts 1.67
const down = v => ((v & 0x0F) ? v - 1 : (v & 0xF0) ? v - 7 : 0x99), up = v => ((v & 0x0F) === 9 ? v + 7 : v + 1);
P.tick_clock = x => {
  if (!M[V.clock_on + x]) return;
  if (M[V.minutes + x] < 2) {                      // the last two minutes: the beep and the red light
    const f = M[V.frames + x];
    if (f === 0x40 && (x < 1 || M[V.minutes] >= 2)) M[V.sfx + x] = 7;
    const d = f & 0x0F;
    M[x ? 0x622E : 0x604E] = d < 2 || (d >= 5 && d < 7) ? 0xAE : 0x2E;
  }
  let left = true;
  if (M[V.penalty + x] & 0x7F && P.dec(0x25B + x) === 0) {   // a second of a penalty, every ten frames
    M[0x25B + x] = 0x0A;
    const s = M[V.seconds + x];
    if (M[V.penalty + x] & 0x80) {
      if (s) M[V.seconds + x] = down(s); else { M[V.seconds + x] = 0x59; left = M[V.minutes + x] !== 0; M[V.minutes + x] = down(M[V.minutes + x]); }
    } else {
      M[V.seconds + x] = up(s);
      if (M[V.seconds + x] >= 0x60) { M[V.seconds + x] = 0; M[V.minutes + x] = up(M[V.minutes + x]); if (M[V.minutes + x] >= 0x60) M[V.minutes + x] = 0x59; }
    }
    M[V.penalty + x]--;
    M[V.sfx + x] = 0x11;
  } else {
    const f = M[V.frames + x], s = M[V.seconds + x];
    M[V.frames + x] = down(f);
    if (f) return P.draw_clock(x, 4);
    M[V.seconds + x] = down(s);
    if (s) return P.draw_clock(x, 2);
    M[V.seconds + x] = 0x59;
    left = M[V.minutes + x] !== 0;
    M[V.minutes + x] = down(M[V.minutes + x]);
  }
  if (!left) M[V.frames + x] = M[V.seconds + x] = M[V.minutes + x] = 0;
  P.draw_clock(x);
};
P.draw_clock = (x, from = 0) => {
  for (let slot = from; slot < 6; slot += 2) {
    const v = M[[V.minutes, V.seconds, V.frames][slot >> 1] + x];
    P.draw_digit(v >> 4, slot, x);
    P.draw_digit(v, slot + 1, x);
  }
  if (!(M[V.frames + x] | M[V.seconds + x] | M[V.minutes + x]) && !M[V.clock_out + x]) { M[V.clock_on + x] = 0; M[V.clock_out + x] = 1; }
};
P.draw_digit = (v, slot, x) => {
  v &= 0x0F;
  if (x < 1) P.point(T.clock_dest_lo, T.clock_pos_lo, T.clock_pos_hi, slot);
  else P.point(T.clock_dest_lo, T.clock_pos_black_lo, T.clock_pos_black_hi, slot);
  P.point(T.dd_glyph_op_lo, T.clock_glyph_lo, T.clock_glyph_hi, v);
  const to = P.ptr(T.clock_dest_lo), from = P.ptr(T.dd_glyph_op_lo);
  for (let i = 4; i >= 0; i--) M[to + i] = M[from + i];
};

// ---- the sticks and the three keys, each tested by its whole keyboard row
P.read_controls = () => {
  let k = 0;
  if (M[V.demo_mode] & 0x80) {
    M[V.sticks] = M[V.sticks + 1] = 0xFF;
    if (!(io.ciaRead(0) & 0x10) || !(io.ciaRead(1) & 0x10)) k = 0x80;
  } else { M[V.sticks] = io.ciaRead(0); M[V.sticks + 1] = io.ciaRead(1); }
  io.ciaWrite(0, 0xFE);
  if (io.ciaRead(1) === 0xBF) k = 0x80;            // F5
  io.ciaWrite(0, 0x7F);
  if (io.ciaRead(1) === 0x7F && !M[V.demo_mode]) k |= 0x40;   // RUN/STOP
  M[V.keys] = k;
  io.ciaWrite(0, 0xFD);
  if (io.ciaRead(1) === 0xDF) {                    // S, once a press
    if (!M[0x284]) { M[0x263] ^= 1; if (!M[0x263]) P.restart_music(); }
    M[0x284] = 1;
  } else M[0x284] = 0;
  io.ciaWrite(0, 0x7F);
};
};
})(typeof window !== 'undefined' ? window : globalThis);
