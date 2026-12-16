// The interrupt (irq_entry, $80A0): the video chip's raster interrupt at four lines a frame, each
// band's handler setting the vector at $0314 and the line for the next (raster_bands). The game's
// frame is game_frame_band's, at line $CC: it blanks the screen for the panel's split, clears I,
// and runs every routine of play, so the panel's band ($D6) and the border's ($F6) come inside it.
(function (root) {
'use strict';
const G = root.JackGroups = root.JackGroups || {};
G.irq = function (P) {
  const M = P.M, io = P.io;
  const vr = r => io.vicRead(r), vw = (r, v) => io.vicWrite(r, v & 255);

  // irq_entry ($80A0): the registers pushed, then the band's handler through $0314.
  P.irq_entry = function () {
    P.inIrq++;
    try {
      const at = M[0x0314] | M[0x0315] << 8;
      if (at === 0x814C) P.game_frame_band();
      else if (at === 0x823A) P.panel_band();
      else if (at === 0x8259) P.border_band();
      else if (at === 0x8302) P.sprites_band();
      else throw new Error('irq_entry: no band at $' + at.toString(16));
    } finally { P.inIrq--; }
  };

  // ack_raster_irq ($8141): waits for the raster's latch, then clears it. Inside the raster's own
  // interrupt the latch is always set.
  P.ack_raster_irq = function () { const a = vr(0x19) & 1; vw(0x19, a); return { a }; };
  // The next band: its handler in $0314 from raster_bands, at the line given
  const next = (i, line) => { M[0x0314] = M[0x810B + i]; M[0x0315] = M[0x810C + i]; vw(0x12, line); };

  // game_frame_band ($814C), line $CC: the panel's split set up (an illegal mode blanks the lines
  // to the panel's), then the game's frame with the interrupts on.
  P.game_frame_band = function () {
    P.ack_raster_irq();
    next(2, 0xD6);
    // panel_split_delay ($80FE): twelve NOPs
    vw(0x11, vr(0x11) | 0x60);
    for (let x = 0; x < 8; x++) M[0x47F8 + x] = 0x70;
    vw(0x16, (vr(0x16) & 0xF8) | 0x07);
    vw(0x11, (vr(0x11) & 0xF8) | 0x07);
    vw(0x18, (vr(0x18) & 0xF0) | 0x04);
    vw(0x21, 0x00); vw(0x22, 0x0B); vw(0x23, 0x0C);
    vw(0x11, vr(0x11) & 0xF7);
    vw(0x16, vr(0x16) & 0xF7);
    P.cli();
    M[0x02EB] = vr(0x1E);                                  // sprite_collisions
    P.random_tick();
    if (!M[0x04BF] && !M[0x04B8] && !M[0x02CB] && !P.buffer_not_ready().a) {
      P.scroll_view();
      P.move_carriers();
      P.move_creatures();
      P.explode_creatures();
      P.shift_sprites_with_view();
      P.redraw_if_moved();
      P.shift_buffer_window();
      P.animate_charset();
      P.find_touches();
      P.dark_passage();
      P.dying();
      P.ropes_and_lianas();
      P.nappy_landing();
      P.ride_path();
      P.find_ride();
      P.deadly_floor();
      P.deadly_ceiling();
      P.sink_in_mud();
      P.fall_in_water();
      P.cart_touch();
      P.creature_touch();
      P.use_item();
      if (!M[0x02CB]) {
        P.jack_update();
        P.pick_up();
      }
    }
    P.music_play();
  };

  // panel_band ($823A), line $D6: the screen shown again, in the panel's character set.
  P.panel_band = function () {
    P.ack_raster_irq();
    vw(0x11, vr(0x11) & 0x9F);
    next(4, 0xF6);
  };

  // border_band ($8259), line $F6: the playfield's colours, fine scroll and character set for the
  // next frame, and the sprites on or off.
  P.border_band = function () {
    P.ack_raster_irq();
    vw(0x21, M[0x02F8]); vw(0x22, M[0x02F9]); vw(0x23, M[0x02FA]);
    next(6, 0x30);
    if (!M[0x02CB]) { M[0x02FB] = M[0x02AC]; M[0x02FC] = M[0x02AD]; }
    M[0x829D] = M[0x02FB] >> 1;
    vw(0x16, (vr(0x16) & 0xF8) | M[0x829D]);
    M[0x82AE] = M[0x02FC] >> 1;
    vw(0x11, (vr(0x11) & 0xF8) | M[0x82AE]);
    if (!M[0x04BF] && !M[0x04B8]) vw(0x18, (vr(0x18) & 0xF0) | 0x02);
    if (M[0x8014] || M[0x04C0]) {
      vw(0x15, 0x00);
      vw(0x11, vr(0x11) | 0x60);
      return;
    }
    vw(0x15, M[0x04B9] && M[0x02F2] ? 0x00 : 0xFF);
    vw(0x11, vr(0x11) & 0x9F);
  };

  // sprites_band ($8302), line $30: the sprites' pictures for the frame, or the title logo's
  // seven sprites in a row.
  P.sprites_band = function () {
    P.ack_raster_irq();
    next(0, 0xCC);
    if (M[0x04BF] || M[0x04B8]) {
      vw(0x10, 0); vw(0x17, 0); vw(0x1D, 0); vw(0x1C, 0xFF);
      for (let x = 0; x < 7; x++) {
        vw(2 * x, M[0x83AF + x]);
        vw(2 * x + 1, 0x42);
        M[0x47F8 + x] = (x + 0x50) & 255;
        vw(0x27 + x, 0x0A);
      }
      return;
    }
    if (!M[0x03DE]) { for (let x = 0; x < 8; x++) M[0x47F8 + x] = M[0x02BC + x]; return; }
    if (M[0x02C5] === 4) { M[0x47F8] = 0x70; return; }
    M[0x03E0] = (M[0x03E0] + 1) & 255;
    if (M[0x03E0] === 4) { M[0x03E0] = 0; M[0x03DF] ^= 1; }
    M[0x47F8] = ((M[0x02C6] ? 0xA5 : 0xA7) + M[0x03DF]) & 255;
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
