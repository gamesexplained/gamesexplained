// The player's plane and his wingmen, moved by the interrupt under the picture ($21E3-$24B6).
(function (root) {
'use strict';
const N = root.Play1942Names;
root.Play1942Groups.player = function (P) {
  const M = P.M, r = P.r, w = P.w, vic = P.vic, msb = () => P.io.vicRead(0x10), sfx = n => w(N.sfx_request, n);

  // --- the stick: three pixels a frame, inside the limits
  P.steer_right = () => {
    if (r(N.player_x_high) && r(N.player_x) >= r(N.right_limit)) return;
    w(N.banking, 1);
    const x = r(N.player_x) + 3;
    w(N.player_x, x);
    if (x > 255) w(N.player_x_high, 1);
  };
  P.steer_left = () => {
    if (!r(N.player_x_high) && r(N.player_x) < r(N.left_limit)) return;
    w(N.banking, 2);
    const x = r(N.player_x) - 3;
    w(N.player_x, x);
    if (x < 0) w(N.player_x_high, 0);
  };
  P.steer_down = () => { const y = r(N.player_y); if (y - 0xD9 & 0x80) w(N.player_y, y + 3 + (y >= 0xD9 ? 1 : 0)); };
  P.steer_up = () => { const y = r(N.player_y); if (!(y - 0x8A & 0x80)) w(N.player_y, y - 3 - (y >= 0x8A ? 0 : 1)); };
  P.press_fire = () => { if (!M[N.shot_timer] && !r(N.rolling)) w(N.fire_wanted, 1); };

  // at the end of a stage the plane flies itself to the carrier
  P.fly_to_carrier = () => {
    if (!M[N.stage_ending]) return;
    w(N.stage_finished, M[N.stage_ending]); w(N.banking, 0);
    if (r(N.player_x_high)) {
      if (P.dec(N.player_x) === 0) { w(N.player_x_high, 0); P.dec(N.player_x); }
    } else {
      const x = r(N.player_x);
      if (x < 0xA7) { P.inc(N.player_x); w(N.banking, 1); } else if (x > 0xA7) { P.dec(N.player_x); w(N.banking, 2); }
    }
    if (r(N.player_y) >= 0x8A) P.dec(N.player_y);
  };

  // --- the picture: a roll's ten, or flying straight and banking
  P.animate_player = () => {
    if (M[N.dying]) return;
    if (!r(N.rolling)) P.show(0x47FF, M[N.player_pictures + r(N.banking)]);
    else if (P.dec(N.roll_timer) === 0) {
      M[N.roll_timer] = M[N.roll_pace];
      P.inc(N.roll_frame);
      if (r(N.roll_frame) === 9) w(N.rolling, 0);
      P.show_roll_frame();
      return;
    }
    P.place_player();
  };
  P.show_roll_frame = () => {
    const f = r(N.roll_frame);
    if (f === 1) sfx(3);
    if (f === 3) sfx(2);
    P.show(0x47FF, M[N.roll_pictures + r(N.roll_frame)]);
    P.place_player();
  };
  P.place_player = () => {
    const high = msb() & 0x7F;
    vic(0x10, r(N.player_x_high) ? high | 0x80 : high);
    vic(0x0E, r(N.player_x)); vic(0x0F, r(N.player_y));
  };

  // --- the wingmen, on sprites 3 and 4: arriving, alongside, leaving, exploding
  const SIDES = [
    { on: N.left_wingman_on, state: N.left_wingman_state, y: N.left_wingman_y, picture: N.left_wingman_picture, timer: N.left_wingman_timer, shown: N.sprite_3_picture,
      bit: 8, sprite: 3, limit: N.left_limit, free: 0x2B, dx: -0x1A },
    { on: N.right_wingman_on, state: N.right_wingman_state, y: N.right_wingman_y, picture: N.right_wingman_picture, timer: N.right_wingman_timer, shown: N.sprite_4_picture,
      bit: 0x10, sprite: 4, limit: N.right_limit, free: 0x2D, dx: 0x18 }];
  P.move_wingmen = () => { for (const s of SIDES) if (r(s.on)) P.move_wingman(s); };
  P.move_wingman = s => {
    const state = r(s.state), show = c => { w(s.shown, c); vic(0x27 + s.sprite, 15); };
    if (state === 0) {
      if (r(s.y) >= r(N.player_y)) { P.inc(s.state); return; }
      for (let i = 0; i < 3; i++) P.inc(s.y);
      P.place_wingman(s);
      if (P.dec(s.timer) === 0) { w(s.timer, 5); P.inc(s.picture); if (r(s.picture) === 8) w(s.picture, 0); }
      show(M[N.wingman_turn_pictures + r(s.picture)]);
    } else if (state === 1) {
      w(s.y, r(N.player_y));
      P.place_wingman(s);
      show(M[N.wingman_pictures + r(N.banking)]);
    } else if (state === 2) {
      if (r(s.y) === 0xF5) { w(s.on, 0); return; }
      P.inc(s.y);
      vic(2 * s.sprite + 1, r(s.y));
      show(M[N.wingman_pictures]);
    } else {
      const x = r(s.picture);
      if (x === 1) sfx(5);
      if (x === 0x12) { w(s.on, 0); w(s.limit, s.free); return; }
      P.place_wingman(s);
      const e = r(s.picture);
      w(s.shown, M[N.small_explosion_pictures + e]); vic(0x27 + s.sprite, M[N.small_explosion_colours + e]);
      P.inc(s.picture);
    }
  };
  P.place_wingman = s => {
    vic(0x10, r(N.player_x_high) ? msb() | s.bit : msb() & ~s.bit);
    const x = r(N.player_x) + s.dx;
    vic(2 * s.sprite, x);
    if (x < 0) vic(0x10, msb() & ~s.bit);
    if (x > 255) vic(0x10, msb() | s.bit);
    vic(2 * s.sprite + 1, r(s.y));
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
