// The game's raster interrupt ($1AF9), four times a frame, and the sprites it sets down the picture:
// the ship between the panels, and the panels' own eight, used twice. The cycles are counted as they
// go, a store's write on its last, since the beam is on its way down meanwhile.
(function (root) {
'use strict';
const N = root.HunterNames;
root.HunterGroups.irq = function (P) {
  const M = P.M, io = P.io, t = P.tick, neg = P.neg;
  const vic = (r, v, c = 6) => { t(c); io.vicWrite(r, v); };
  P.IRQS = { 0x1AF9: 'irq_play', 0x8F80: 'title_irq', 0x137D: 'end_irq', 0x1300: 'end_mux_next' };

  P.irq_play = () => {
    t(26); vic(0x19, io.vicRead(0x19), 4);
    t(8);
    if (P.dec(N.irq_count) & 0x80) {
      M[N.irq_count] = 3;
      t(8); vic(0x11, io.vicRead(0x11) & 0xF7, 6);
      t(12);
      P.read_input();
      if (!neg(N.paused)) {
        M[N.frames]++;
        t(41);
        P.ship_layer_anim();
        if (!neg(N.level_frozen)) { P.scroll_fine(); P.scroll_step(); P.ship_collide(); P.worker_gfx_step(); }
        P.stars();
      }
      vic(0x16, M[N.fine_x] & 7 | 0x10, 12); vic(0x11, M[N.fine_y] & 7 | 0x10, 12);
    }
    const n = M[N.irq_count];
    vic(0x12, M[N.irq_lines + n], 11);
    if (n === 0) { t(10); P.sprites_bottom(); t(3); }
    else if (n === 1) {
      t(75);
      if (!neg(N.paused) && !neg(N.level_frozen)) P.shots();
      P.pattern_intro();
      P.sprites_ship();
      if (neg(N.music_on)) P.music_play(); else P.sfx_play();
      if (P.inc(N.irq_frames4) >= 4) M[N.irq_frames4] = M[N.frame_tick] = 0;
      P.bonus_timer();
    } else if (n === 2) { t(15); P.sprites_top(); }
    t(22);
  };
  P.read_input = () => {
    if (P.dec(N.input_mute) & 0x80) M[N.input_mute] = 0;
    M[N.sticks] = M[N.input_mute] ? 0x1F : io.ciaRead(0) & io.ciaRead(1) & 0x1F;
  };
  // the bonus round's half a minute: six times 255 frames
  P.bonus_timer = () => {
    if (!neg(N.bonus)) return;
    if (P.inc(N.bonus_frames) === 0xFF && P.inc(N.bonus_steps) >= 6) M[N.level_won] = 0xFF;
  };

  const pointers = (table, n) => { for (let y = n - 1; y >= 0; y--) { t(19); M[0x73F8 + y] = M[0x77F8 + y] = M[table + y]; } };
  P.sprites_top = () => { t(6); P.sprites_panel_xc(); P.sprites_y(0x24); pointers(N.top_frames, 8); t(7); };
  P.sprites_bottom = () => {
    for (let i = 0; i < 4; i++) { t(8); M[N.ship_now + i] = M[0x73F8 + i]; }
    pointers(N.bottom_frames, 8);
    t(7); P.sprites_panel_xc(); P.sprites_y(0xF7); t(6);
  };
  const PANEL_X = [0xEC, 0x1F, 0x4F, 0x7F, 0xAF, 0xDF, 0x0F, 0x3F];
  P.sprites_panel_xc = () => {
    PANEL_X.forEach((x, n) => vic(2 * n, x));
    vic(0x10, 0xC0); vic(0x15, 0xFF); vic(0x1C, 0xFE); vic(0x1D, 0xFF);
    const y = M[N.panel_colours];
    vic(0x27, M[N.panel_col0 + y], 11);
    t(4);
    for (let n = 1; n < 8; n++) vic(0x27 + n, M[N.panel_cols + y], 4);
    vic(0x25, M[N.panel_d025 + y], 8); vic(0x26, M[N.panel_d026 + y], 8);
    t(6);
  };
  P.sprites_y = y => { t(8); for (let n = 0; n < 8; n++) vic(2 * n + 1, y, 4); t(6); };

  P.sprites_ship = () => {
    vic(0x11, io.vicRead(0x11) | 8, 10); vic(0x15, 0x0F); vic(0x1D, 0);
    if (neg(N.ship_hidden)) {
      if (!neg(N.ship_frames_set)) { M.fill(0xB6, N.ship_now, N.ship_now + 4); M[N.ship_frames_set] = 0xFF; }
    } else if (neg(N.ship_frames_set)) {
      M[N.ship_now] = 0x8C; M[N.ship_now + 1] = 0x8D; M[N.ship_now + 2] = 0x8E; M[N.ship_now + 3] = 0xB0;
      M[N.exploding] = 0; M[N.ship_frames_set] = 0; M[N.heading] = 3;
      t(50);
    }
    t(8);
    pointers(N.ship_now, 4);
    t(6);
    if (neg(N.exploding)) return P.sprites_blast();
    const y = M[N.respray], a = M[N.respray_a + y], b = M[N.respray_b + y];
    t(12);
    if (M[N.lvl_flags] & 0x40) { vic(0x28, a, 8); vic(0x27, b, 8); vic(0x29, 0); }
    else { vic(0x27, a, 8); vic(0x29, b, 8); vic(0x28, 1); }
    vic(0x2A, M[N.ship_layer_colour], 8); vic(0x1C, 0);
    t(2); for (let n = 0; n < 4; n++) vic(2 * n, 0xA8, 4);
    t(2); for (let n = 0; n < 4; n++) vic(2 * n + 1, 0x91, 4);
    t(16);
    if (!neg(N.shield_on)) {
      if (!neg(N.glowing)) return;
      if (M[N.frames] === 0xFF) { M[N.glowing] = 0; return; }
      // the glow about to end: it flickers, with a sound
      if (!neg(N.pattern_on) && !neg(N.paused) && !M[N.ship_hidden] && M[N.frames] >= 0xCD) {
        if (M[N.frames] & 0x10) return;
        M[N.sfx_request_2] = 7; M[N.sfx_request_3] = 4;
      }
    }
    if (P.inc(N.glow_slow) >= 4) M[N.glow_slow] = 0;
    if (P.inc(N.glow_colour) >= 8) M[N.glow_colour] = 0;
    t(40);
    vic(0x27, M[N.glow_colours + M[N.glow_colour] + (M[N.dark_flags] & 0x40 ? 8 : 0) + (neg(N.shield_on) ? 16 : 0)]);
  };
  P.sprites_blast = () => {
    const [c, a, b] = P.random() & 1 ? [4, 2, 1] : [8, 9, 7];
    t(8); for (let n = 0; n < 4; n++) vic(0x27 + n, c, 4);
    vic(0x25, a); vic(0x26, b); vic(0x1C, 0x0F);
    t(2); vic(0, 0x9C, 4); vic(4, 0x9C, 4); t(2); vic(2, 0xB4, 4); vic(6, 0xB4, 4);
    t(2); vic(1, 0x87, 4); vic(3, 0x87, 4); t(2); vic(5, 0x9C, 4); vic(7, 0x9C, 4);
  };
  P.ship_hide = () => { P.store(N.ship_frames_set, 0); P.store(N.ship_hidden, 0xFF); };
  P.ship_show = () => { P.store(N.ship_frames_set, 0xFF); P.store(N.ship_hidden, 0); };

  // the ship's top layer: three frames, blinking unless the stick is centred
  P.ship_layer_anim = () => {
    if (P.inc(N.layer_slow) !== 4) return;
    M[N.layer_slow] = 0;
    if (neg(N.ship_hidden) || neg(N.exploding) || neg(N.ship_lost)) return;
    if (P.inc(N.layer_step) >= 3) M[N.layer_step] = 0;
    const x = M[N.layer_step];
    if (!neg(N.pattern_on) && M[N.steer_command] === 0x0F) {
      M[N.layer_blink] = 0; M[N.ship_layer_colour] = 0x0F; M[N.ship_now + 3] = M[N.layer_frames_2 + x];
    } else {
      M[N.layer_blink] ^= 1;
      M[N.ship_layer_colour] = M[N.layer_blink_cols + M[N.layer_blink]]; M[N.ship_now + 3] = M[N.layer_frames + x];
    }
  };
  // the starcells' and the gates' next picture, 72 bytes of each into the character set
  P.worker_gfx_step = () => {
    if (P.inc(N.anim_slow) < 4) return;
    M[N.anim_slow] = 0;
    if (P.inc(N.anim_frame) >= 6) {
      M[N.anim_frame] = 0;
      P.setWord(N.anim_src_lo, 0xC000);
      const x = M[N.lvl_type];
      M[N.anim2_src_lo] = M[N.anim_lo + x]; M[N.anim2_src_hi] = M[N.anim_hi + x];
    } else { P.setWord(N.anim_src_lo, P.word(N.anim_src_lo) + 0x48); P.setWord(N.anim2_src_lo, P.word(N.anim2_src_lo) + 0x48); }
    const a = P.word(N.anim_src_lo), b = P.word(N.anim2_src_lo);
    for (let y = 0x47; y >= 0; y--) { t(26); M[N.chars_c0 + y] = M[a + y]; M[N.chars_b7 + y] = M[b + y]; }
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
