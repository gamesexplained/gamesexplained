// The enemies ($1A38-$20EB): the waves, fighters on their paths, bullets, explosions and mines, six
// sprite slots in all. A handler takes i, its slot, with the sprite in the work copy at $02-$0E.
(function (root) {
'use strict';
const N = root.UridiumNames;
root.UridiumGroups.enemies = function (P) {
  const M = P.M, neg = v => -v & 255;
  const req = (v, n) => P.store(N.sound_req + v, n);
  // a + b into the byte at a, with a carry in; the carry out
  const adc = (a, b, c = 0) => { const s = M[a] + b + c; M[a] = s; return s >> 8; };

  P.waves_start = () => {
    const l = M[N.level];
    M[N.wave_list] = M[N.wave_list_lo + l]; M[N.wave_list_hi] = M[N.wave_lists_hi + l];
    M[N.formations] = M[N.landing] = 0;
    M[N.enemies_up] = M[N.filler_wave] = 0x80;
    P.copy_tile_set();
  };
  P.copy_tile_set = () => {
    P.sei();                                       // the sets are under the chips
    P.setWord(N.copy_src, M[N.level_tiles + M[N.level]] << 8); P.setWord(N.copy_dst, 0x7C00);
    P.copy_pages(4);
    P.cli();
  };
  P.wave_control = () => {
    if ((M[N.frame] & 0x3F) !== 0x21) return;
    if (M[N.enemies_up] === 0) return P.new_wave();
    if (M[N.enemies_up] !== 0x80) return;
    M[N.enemies_up] = 0;
    if (!M[N.wave_left] && !M[N.filler_wave]) M[N.formations]++;
    M[N.wave_left] = 0;
  };
  P.new_wave = () => {
    M[N.enemies_up] = 0x80;
    req(1, 0xAE);
    let n = M[P.word(N.wave_list) + M[N.wave_index]];
    if (n === 0xFF) M[N.filler_wave] = n = (P.random() & 3) + 0x12;
    else { M[N.wave_index]++; M[N.filler_wave] = 0; }
    const rec = 0xC200 + 16 * n;
    P.setWord(N.ptr_c, rec);
    M[N.spr_on] = M[N.spr_mc] = M[N.spr_xhi] = 0xFF;
    M[N.spr_col] = M[N.enemy_colour];
    const type = M[N.wave_type] = M[rec + 14];
    M[N.enemy_dx_b] = M[N.type_speed + type]; M[N.enemy_dx_a] = neg(M[N.enemy_dx_b]);
    M[N.wave_dir] = M[N.enemy_dx_b_hi] = M[N.enemy_dy_down_hi] = 0;
    M[N.enemy_dx_a_hi] = M[N.enemy_dy_up_hi] = 0xFF;
    M[N.enemy_dy_down] = M[N.type_climb + type]; M[N.enemy_dy_up] = neg(M[N.enemy_dy_down]);
    M[N.fire_chance] = (M[N.lives] >> 1) + M[N.level] + M[N.difficulty] + M[N.type_fire + type];
    M[N.bullet_shape] = M[N.type_bullet + type];
    M[N.wave_score] = M[N.type_score + type];
    M[N.bullet_dx] = M[N.type_bullet_speed + type];
    // the side they come from, and whether the scroll's speed is taken off theirs
    const side = M[rec + 13], back = (M[N.speed] & 0x80) !== 0;
    const chase = side !== 0 && (side === 0xFF || (P.random() & 0x80) !== 0);
    M[N.wave_vx] = chase ? neg(M[N.speed]) : 0;
    if (chase === back) { M[N.spr_x] = 0xA4; M[N.spr_shape] = type + 0xA0; } else {
      M[N.spr_x] = 0xA2; M[N.spr_shape] = type + 0xB0;
      for (const [a, b] of [[N.enemy_dx_a, N.enemy_dx_b], [N.enemy_dx_a_hi, N.enemy_dx_b_hi]]) { const x = M[a]; M[a] = M[b]; M[b] = x; }
      M[N.bullet_dx] = neg(M[N.bullet_dx]);
      M[N.wave_dir] = 0xFF;
    }
    M[N.wave_spacing] = M[rec + 12];
    M[N.wave_delay] = 0;
    for (let i = 5; i >= 0; i--) {
      M[N.spr_num] = i;
      const path = M[rec + i];
      if (path) {
        M[N.paths + 2 * i] = M[N.path_lo + path]; M[N.paths + 2 * i + 1] = M[N.path_hi + path];
        M[N.enemy_state + i] = 2;
        M[N.enemies_up]++; M[N.wave_left]++;
        M[N.enemy_timer + i] = M[N.wave_delay]; M[N.wave_delay] += M[N.wave_spacing];
      }
      M[N.spr_y] = M[rec + 6 + i] || M[N.manta_y];
      P.sprite_put_all();
      M[N.enemy_edge + i] = M[N.wave_dir];
      for (const a of [N.enemy_flags, N.enemy_vx_frac, N.enemy_vy, N.enemy_vy_frac]) M[a + i] = 0;
      M[N.enemy_vx + i] = M[N.wave_vx]; M[N.enemy_vx_hi + i] = M[N.wave_vx] & 0x80 ? 0xFF : 0;
    }
    M[N.tmp1] = 0xFE; M[N.tmp2] = 0xFF;
  };

  const STATES = { 2: 'fighter_move', 4: 'bullet_move', 6: 'explosion_move', 8: 'mine_appear', 10: 'mine_move' };
  P.enemies_frame = () => {
    M[N.spr_mc] = M[N.spr_on] = 0xFF; M[N.spr_prio] = 0;
    for (let i = 5; i >= 0; i--) {
      M[N.tmp1] = 2 * i; M[N.tmp2] = M[N.spr_num] = i;
      const s = M[N.enemy_state + i] & 14;
      if (!s) continue;
      M[0x1C2C] = M[N.enemy_state_handlers + s]; M[0x1C2D] = M[N.enemy_state_handlers + s + 1];
      P.sprite_get();
      if (STATES[s]) P[STATES[s]](i);
    }
    M[N.tmp1] = 0xFE; M[N.tmp2] = 0xFF;
  };

  // the sprite keeps its place over the Dreadnought
  P.scroll_sprite_x = () => { const s = M[N.speed], c = adc(N.spr_x, s); M[N.spr_xhi] += (s & 0x80 ? 0xFF : 0) + c; };
  P.move_by_velocity = i => {
    adc(N.spr_xhi, M[N.enemy_vx_hi + i], adc(N.spr_x, M[N.enemy_vx + i]));
    M[N.spr_y] += M[N.enemy_vy + i] + (M[N.enemy_vy_frac + i] >> 7);
  };
  const free = i => { M[N.spr_on] = 0; M[N.enemy_state + i] = 0; M[N.enemies_up]--; };
  P.remove_if_gone = i => {
    if (M[N.spr_xhi] & 1 && M[N.spr_x] >= 0x9C && M[N.spr_x] < 0xC4) free(i);
    P.sprite_put();
  };
  P.explosion_move = i => {
    P.scroll_sprite_x();
    if (!(M[N.frame] & 1) && P.inc(N.spr_shape) >= 0x1E) { free(i); P.sprite_put(); } else P.remove_if_gone(i);
  };
  const explode = i => { M[N.spr_shape] = 0x14; M[N.enemy_state + i] = 6; };

  // --- a fighter
  const push = (i, lo, hi) => {                    // sideways
    const c = adc(N.enemy_vx + i, M[hi], adc(N.enemy_vx_frac + i, M[lo]));
    M[N.enemy_vx_hi + i] += M[hi] + c;
  };
  const climb = (i, lo, hi) => { adc(N.enemy_vy + i, M[hi], adc(N.enemy_vy_frac + i, M[lo])); };
  const up = i => climb(i, N.enemy_dy_up, N.enemy_dy_up_hi), down = i => climb(i, N.enemy_dy_down, N.enemy_dy_down_hi);
  const level = i => { M[N.enemy_vy_frac + i] = M[N.enemy_vy + i] = 0; };
  // the next step of its path, when the one under way has run out
  const pathStep = i => {
    const p = N.paths + 2 * i;
    if (M[N.enemy_timer + i] || M[P.word(p)] === 0xFF) return;
    const b = M[P.word(p)];
    P.setWord(p, P.word(p) + 1);
    M[N.enemy_flags + i] = b & 0x7F;
    if (b & 0x80) { M[N.enemy_timer + i] = M[P.word(p)]; P.setWord(p, P.word(p) + 1); } else M[N.enemy_timer + i] = 1;
  };
  // what the step says; false when it leaves the chance shot out
  const steer = i => {
    const f = M[N.path_flags] = M[N.enemy_flags + i], onScreen = M[N.enemy_edge + i] === 0x80;
    if (f & 15) {
      if (f & 1) push(i, N.enemy_dx_a, N.enemy_dx_a_hi); else if (f & 2) push(i, N.enemy_dx_b, N.enemy_dx_b_hi);
      if (f & 4) down(i); else if (f & 8) up(i);
    } else if (f & 0x10) { if (onScreen) P.enemy_fire(i); return false; } else if (f & 0x20) {
      M[N.enemy_vx_frac + i] = M[N.enemy_vx + i] = M[N.enemy_vx_hi + i] = 0; level(i);
      return false;
    } else if (f & 0x40) {                         // towards the Manta's height
      const y = M[N.spr_y], to = M[N.manta_y], v = M[N.enemy_vy + i];
      if (y === to) level(i);
      else if (y > to) { if (v && v < 0x80) level(i); else if (!v || v >= 0xFC) up(i); }
      else if (v & 0x80) level(i); else if (v < 5) down(i);
    }
    return true;
  };
  P.fighter_move = i => {
    P.scroll_sprite_x();
    P.move_by_velocity(i);
    pathStep(i);
    M[N.enemy_timer + i]--;
    if (steer(i) && (M[N.frame] & 7) === M[N.spr_num] && M[N.enemy_edge + i] === 0x80 &&
      M[N.fire_chance] && M[N.fire_chance] >= P.random()) P.enemy_fire(i);
    const col = ((M[N.spr_xhi] & 1) << 5 | M[N.spr_x] >> 3) - 2 & 255;
    if (col < 0x27) hit(i, col); else leave(i);
    P.sprite_put();
  };
  // on the screen: a shot in one of the four characters under it
  const hit = (i, col) => {
    M[N.tmp0] = col;
    M[N.enemy_edge + i] = 0x80;
    const row = (M[N.spr_y] >> 3) - 5 & 255;
    if (row >= 0x17 || row < 6) return;
    const p = (M[N.row_hi + row] << 8 | M[N.row_lo + row]) + col;
    P.setWord(N.ptr_c, p);
    const at = [0, 1, 40, 41].find(o => M[p + o] < 0x20);
    if (at === undefined) return;
    const shot = M[p + at] & 15;
    if (M[N.shot_step + shot]) {                   // the shot goes, and the map has its character back
      const q = M[N.shot_lo + shot] | M[N.shot_hi + shot] << 8;
      P.setWord(N.ptr_d, q);
      M[q] = M[N.shot_under + shot];
      M[N.shot_step + shot] = 0;
    }
    if (!M[N.filler_wave]) P.add_score(M[N.wave_score]);
    req(1, 0x26);
    explode(i);
    M[N.wave_left]--;
  };
  // off it: the edge it left by, and gone once well past
  const leave = i => {
    if (!(M[N.spr_xhi] & 1)) return;
    const e = M[N.enemy_edge + i], x = M[N.spr_x];
    if (e === 0x80) M[N.enemy_edge + i] = x & 0x80 ? 0 : 0xFF;
    else if (e === 0xFF ? x >= 0xE8 : x < 0x78) free(i);
  };

  // --- bullets
  const freeSlot = () => { for (let y = 5; y >= 0; y--) if (!M[N.enemy_state + y]) return y; return -1; };
  P.enemy_fire = i => {
    const y = freeSlot();
    if (y < 0) return;
    const shape = M[N.spr_shape];
    M[N.spr_num] = y; M[N.spr_on] = 0xFF; M[N.spr_shape] = M[N.bullet_shape];
    P.sprite_put();
    const v = M[N.enemy_vx + i] + M[N.bullet_dx];
    M[N.enemy_vx + y] = v; M[N.enemy_vx_hi + y] = M[N.enemy_vx_hi + i] + M[N.wave_dir] + (v >> 8);
    level(y);
    M[N.enemy_state + y] = 4; M[N.enemy_timer + y] = 0xA0;
    M[N.spr_shape] = shape;
    M[N.enemies_up]++;
    M[N.spr_num] = M[N.tmp2];
    req(1, 0x0B);
  };
  const strike = () => { if (P.hits_manta() && M[N.manta_height] < 0x14) M[N.manta_lost]++; };
  P.bullet_move = i => {
    P.scroll_sprite_x();
    P.move_by_velocity(i);
    if (P.dec(N.enemy_timer + i)) strike(); else { explode(i); req(1, 0x0A); }
    P.remove_if_gone(i);
  };
  P.hits_manta = () => {
    if (M[N.spr_xhi] & 1 || M[N.spr_x] < 0xA2 || M[N.spr_x] >= 0xB2) return false;
    const d = M[N.tmp0] = M[N.spr_y] - M[N.manta_y], shape = M[N.spr_shape];
    if (d + M[0x374F + shape] - 5 & 0x80) return false;
    return (d + M[0x3747 + shape] - 15 & 0x80) !== 0;
  };

  // --- mines
  P.mine_appear = i => {
    P.scroll_sprite_x();
    if (!(M[N.frame] & 3) && P.dec(N.spr_shape) < 0x14) { M[N.enemy_state + i] = 10; M[N.spr_shape] = 0x11; }
    P.remove_if_gone(i);
  };
  P.spawn_mine = () => {
    if (!(M[N.enemies_up] & 0x80) || !M[N.fire_chance] || M[N.fire_chance] >> 2 < P.random()) return;
    let x = M[N.ports];
    if (x & 0x80) return;
    while (x >= 0 && M[N.port_screen_col + x] & 0x80) x--;
    if (x < 0) return;
    const y = freeSlot();
    if (y < 0) return;
    M[N.spr_num] = y; M[N.spr_on] = 0xFF; M[N.spr_shape] = 0x1D;
    req(1, 0x0D);
    M[N.enemy_state + y] = 8;
    M[N.enemy_timer + y] = 4 * M[N.level] + M[N.difficulty] | 0x80;
    M[N.enemy_vx + y] = M[N.enemy_vx_hi + y] = M[N.enemy_vy + y] = 0;
    M[N.spr_y] = 8 * M[N.port_row + x] + 0x2C;
    const at = 8 * (M[N.port_screen_col + x] + 2);
    M[N.spr_x] = at; M[N.spr_xhi] = at >> 8 & 1;
    P.sprite_put();
    M[N.enemies_up]++;
  };
  P.mine_move = i => {
    P.scroll_sprite_x();
    P.move_by_velocity(i);
    P.home_in(i);
    const left = P.dec(N.enemy_timer + i);
    if (left) {
      if ((left & 15) === M[N.spr_num]) req(1, 0x0E);
      strike();
    } else { explode(i); req(0, 0x0A); }
    P.remove_if_gone(i);
  };
  P.home_in = i => {
    if (M[N.frame] & 3) return;
    M[N.enemy_vy + i] += M[N.spr_y] < M[N.manta_y] ? 1 : -1;
    const right = M[N.spr_xhi] & 1 ? M[N.spr_x] >= 0xA0 : M[N.spr_x] < 0xAA;
    const v = (M[N.enemy_vx + i] | M[N.enemy_vx_hi + i] << 8) + (right ? 1 : 0xFFFF);
    M[N.enemy_vx + i] = v; M[N.enemy_vx_hi + i] = v >> 8;
    // each kept within its limit
    if (v & 0x8000) { if (M[N.enemy_vx + i] < 0xFA) M[N.enemy_vx + i] = 0xFA; } else if (M[N.enemy_vx + i] > 6) M[N.enemy_vx + i] = 6;
    const y = M[N.enemy_vy + i];
    if (y & 0x80) { if (y < 0xFC) M[N.enemy_vy + i] = 0xFC; } else if (y > 4) M[N.enemy_vy + i] = 4;
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
