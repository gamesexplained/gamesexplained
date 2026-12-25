// The Manta ($2576-$2838, $292F-$2B3F): its speed and height, its rolls and half-loops, the
// Dreadnought under it, and its shots, which are characters drawn into the map.
(function (root) {
'use strict';
const N = root.UridiumNames;
root.UridiumGroups.manta = function (P) {
  const M = P.M;
  const req = (v, n) => P.store(N.sound_req + v, n);
  const moving = () => (M[N.manta_state] & 0x80) !== 0;      // a manoeuvre under way

  P.manta_vertical = () => {
    const v = M[N.stick_v];
    const drift = () => { M[N.manta_vy] = M[N.manta_vy] === 0xFF ? 0 : (M[N.manta_vy] << 24 >> 25); };
    const steer = () => {
      if (!v) return drift();
      M[N.manta_vy] += v & 0x80 ? -1 : 1;
      const n = M[N.manta_vy];
      if (!(v & 0x80)) { if (!(n & 0x80) && n >= M[N.vy_max]) M[N.manta_vy] = M[N.vy_max]; }
      else if (n & 0x80 && n < M[N.vy_min]) M[N.manta_vy] = M[N.vy_min];
    };
    if (M[N.fire_hold]) return steer();
    if (!v) { M[N.fire_hold]++; return drift(); }
    // fire held long enough: up or down rolls it
    if (M[N.push] || moving()) return steer();
    const at = M[N.manta_state] & 3;
    let to = 0x81;                                 // back to level
    if (at === 1) {
      M[N.tmp0] = to = 1 + v & 3 | 0x80;
      if (M[N.speed_size] < 3) return steer();
    }
    M[N.tmp0] = to;
    M[N.manta_request] = M[N.manta_state] & 0xFC | to;
  };
  // the speed is a signed byte and a fraction; by, a fraction to add, and hi its upper byte
  const push = (by, hi) => {
    const f = M[N.speed_frac] + by;
    M[N.speed_frac] = f;
    return M[N.speed] + hi + (f >> 8) & 255;
  };
  const leftward = v => { M[N.speed] = v; M[N.speed_size] = -v; }, rightward = v => { M[N.speed] = M[N.speed_size] = v; };
  P.manta_speed = () => {
    if (M[N.push]) {
      const v = push(M[N.push], M[N.push] & 0x80 ? 0xFF : 0);
      return v & 0x80 ? leftward(v) : rightward(v);
    }
    const h = M[N.stick_h];
    if (!h) return;
    if (!(M[N.manta_state] & 4)) leftward(h & 0x80 ? push(M[N.accel_b], 0) : push(M[N.accel_a], 0xFF));
    else rightward(h & 0x80 ? push(M[N.accel_c], 0) : push(M[N.accel_d], 0xFF));
  };
  P.manta_limits = () => {
    const y = M[N.manta_vy] + M[N.manta_y] & 255;
    M[N.manta_y] = Math.min(0xD7, Math.max(0x62, y));
    const hi = M[N.map_pos_hi], half = M[N.map_pos] & 0x80;
    const turn = () => { M[N.manta_request] = M[N.manta_state] | 0x80; };
    if (!(M[N.speed] & 0x80)) {
      if (M[N.speed] >= M[N.speed_max]) M[N.speed] = M[N.speed_max];
      if (!moving()) { if (hi === 0) M[N.push] = 0xC8; else if (hi >= 14 && half) turn(); }
    } else {
      if (M[N.speed] < M[N.speed_min]) M[N.speed] = M[N.speed_min];
      if (!moving() && !(hi & 0x80)) { if (hi === 0) { if (!half) turn(); } else if (hi >= 14) M[N.push] = 0x38; }
    }
    if (M[N.speed_size] >= 3 || moving()) return;
    if (M[N.speed_size] < 2) M[N.manta_request] = M[N.manta_state] ^ 4 | 0x80;
    else if ((M[N.manta_state] & 3) !== 1) M[N.manta_request] = M[N.manta_state] & 0xFC | 0x81;
  };
  P.manta_animate = () => {
    const want = M[N.manta_request];
    if (want & 0x80) {                             // a new manoeuvre
      const left = M[N.manta_state] & 4, from = M[N.manta_state] << 3 & 0x18, x = from | want & 7;
      M[N.tmp0] = from;
      M[N.anim_ptr] = M[(left ? N.seq_lo_left : N.seq_lo_right) + x];
      M[N.anim_ptr_hi] = M[(left ? N.seq_hi_left : N.seq_hi_right) + x];
      const p = P.word(N.anim_ptr), n = M[N.anim_step] = M[p];
      M[N.anim_climbs] = M[p + n + 1];
      if (M[N.anim_climbs] || !M[N.push]) M[N.push] = M[p + n + 2];
      M[N.manta_state] = want; M[N.manta_request] = 0;
      return;
    }
    if (moving() && !(M[N.frame] & 1)) {
      const y = M[N.anim_step];
      M[N.manta_frame] = M[P.word(N.anim_ptr) + y];
      if (M[N.anim_climbs]) M[N.manta_height] += M[N.loop_heights + y];
      if (!P.dec(N.anim_step)) { M[N.manta_state] &= 0x7F; M[N.push] = M[N.anim_climbs] = 0; }
    }
    M[N.spr_num] = 6; P.sprite_get();
    M[N.spr_shape] = M[N.manta_frame]; M[N.shadow_frame] = M[N.manta_frame] + 0x30;
    M[N.spr_y] = M[N.manta_y];
    P.sprite_put();
    M[N.spr_num] = 7; P.sprite_get();
    M[N.spr_shape] = M[N.shadow_frame];
    M[N.spr_y] = (M[N.manta_height] >> 1) + M[N.manta_y]; M[N.spr_x] = 0xAA + M[N.manta_height];
    P.sprite_put();
    P.manta_collide();
  };
  P.manta_collide = () => {
    const flags = M[N.collide_shape] = M[0x33E8 + M[N.manta_frame]], p = P.word(N.under_manta);
    M[N.collide_narrow] = flags & 1;
    const test = a => { const c = M[a & 0xFFFF]; if (c >= 0x80 && c < 0x90) M[N.manta_lost] = 0x80; return c; };
    if (!(flags & 1)) { test(p); test(p + 2); }
    M[N.under_char] = test(p + 1);
    if (flags & 0x80) { test(p + 1 - 0x200); test(p + 1 + 0x200); }
  };

  // --- fire
  P.fire_control = () => {
    const s = M[N.fire_state];
    if (s & 0x80) { M[N.fire_state] = s & 0x7F; return; }
    if (s) {
      M[N.fire_hold] = M[0x2936];
      if (!M[N.fire]) { M[N.fire_state] = 0; P.manta_fire(); }
    } else if (M[N.fire]) { M[N.fire_state]++; P.manta_fire(); }
    else if (!(M[N.fire_hold] & 0x80)) M[N.fire_hold]--;
  };
  // two guns, whose heights each frame of the Manta gives
  P.manta_fire = () => {
    M[N.fire_state] |= 0x80;
    let x = 0;
    for (const guns of [0x3373, 0x33A1]) {
      const h = M[guns + M[N.manta_frame]];
      if (!h) return;
      M[N.tmp0] = h + M[N.manta_y] - 0x62;
      x = P.free_bullet(x);
      if (x < 0) return;
      if (guns === 0x3373) M[N.tmp1] = x;
      P.launch_bullet(x);
    }
  };
  P.free_bullet = x => { do { if (!M[N.shot_step + x]) return x; } while (++x < 6); return -1; };
  P.launch_bullet = x => {
    req(0, 9);
    const right = M[N.speed] && !(M[N.speed] & 0x80), h = M[N.tmp0];
    M[N.shot_step + x] = right ? 0xFE : 2;
    const at = M[N.under_manta] + (right ? 0 : 2);
    M[N.shot_row + x] = Math.min(6, h & 7);
    M[N.tmp0] = h >> 2 & 0xFE;
    M[N.shot_lo + x] = at; M[N.shot_hi + x] = (M[N.under_manta_hi] & 1) + M[N.tmp0] + 0x82 + (at >> 8);
    const p = M[N.shot_lo + x] | M[N.shot_hi + x] << 8;
    P.setWord(N.ptr_a, p);
    M[N.shot_under + x] = M[p];
  };
  P.bullet_step = x => {
    const d = M[N.shot_step + x], lo = M[N.shot_lo + x] + d;
    M[N.shot_lo + x] = lo; M[N.shot_hi + x] += (d & 0x80 ? 0xFF : 0) + (lo >> 8);
    P.setWord(N.ptr_d, M[N.shot_lo + x] | M[N.shot_hi + x] << 8);
  };
  P.draw_bullets = () => {
    for (let x = 5; x >= 0; x--) {
      if (!M[N.shot_step + x]) continue;
      const p = M[N.shot_lo + x] | M[N.shot_hi + x] << 8;
      P.setWord(N.ptr_d, p);
      M[p] = M[N.shot_under + x];
    }
    for (let x = 0; x < 6; x++) {
      if (!M[N.shot_step + x]) continue;
      P.count('shot');
      P.bullet_step(x);
      const p = P.word(N.ptr_d), col = (p & 0x1FF) >> 1, c = M[p];
      if (col < M[N.vis_left] || col >= M[N.vis_right]) { M[N.shot_step + x] = 0; continue; }
      if (c >= 0x80 && c < 0x90) { req(0, 0x21); M[N.shot_step + x] = 0; continue; }
      if (c >= 0x90 && c < 0xA0) { P.hit_feature(x, c); M[N.shot_step + x] = 0; continue; }
      M[N.shot_under + x] = c;
      // its own character: the one it covers, with the shot drawn in
      const from = 0x7800 + 8 * c, to = 0x7800 | M[N.shot_glyph_offsets + x] | M[0x2A7F];
      P.setWord(0x2A89, from); P.setWord(N.ptr_b, to);
      for (let y = 7; y >= 0; y--) M[to + y] = M[from + y];
      M[to + M[N.shot_row + x]] = 0; M[to + M[N.shot_row + x] + 1] = 0xAA;
      M[p] = x | M[0x2AA0];
    }
    M[0x2A7F] ^= 0x80; M[0x2AA0] ^= 0x10;          // the other set of characters next frame
  };
  // the target whose character c the shot x is on, turned to its wreck
  P.hit_feature = (x, c) => {
    let p = (M[N.shot_lo + x] | M[N.shot_hi + x] << 8) - (M[0x33C6 + c] | M[0x33D6 + c] << 8) & 0xFFFF;
    const n = M[N.tmp2] = M[0x33E6 + c];
    P.add_score(M[0x33F6 + c]);
    M[N.tmp1] = x;
    req(1, 0x1B);
    for (let row = n; row >= 0; row--) {
      for (let y = n; y >= 0; y--) {
        const v = M[p + y];
        if (v < 0x20) M[N.shot_step + v] = 0; else if (v < 0xF0) M[p + y] = v - 0x20;
      }
      if (row) p += 0x200;
    }
    P.setWord(N.ptr_c, p);
    M[N.count] = 0xFF;
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
