// The world, from the main loop ($29C7-$3745, $3E60-$3FA9): the workers that build the cities, the
// gates and the flying cells, what a shot does to a brick, and the drawing of the map into the hidden
// screen. The map is 128 columns of 64 rows at $A000, a column after another.
(function (root) {
'use strict';
const N = root.HunterNames;
root.HunterGroups.world = function (P) {
  const M = P.M, I = P.I, io = P.io, neg = P.neg, t = P.tick;
  const at = (table, x) => M[table + x];
  const cell = (c, r) => { M[N.cell_col] = c; M[N.cell_row] = r; };
  const cellAddr = () => {
    const c = M[N.cell_col];
    M[N.map_ptr_tmp] = c << 6; M[N.map_ptr_hi] = 0xA0 + (c >> 2); M[N.map_ptr_lo] = M[N.cell_row] | M[N.map_ptr_tmp];
    return P.word(N.map_ptr_lo);
  };
  // a block at the map's left edge reaches past it, where a write meets the chips and is lost
  const write = (p, v) => { if (p < 0xD000 || p >= 0xE000) M[p] = v; };
  P.map_put = () => { M[cellAddr()] = M[N.cell_char]; };
  P.map_get = () => M[cellAddr()];
  P.map_brick = () => {                            // nine characters in a row, a block three by three
    M[N.cell_col]--; M[N.cell_row]--;
    const p = cellAddr();
    for (let x = 8; x >= 0; x--) { write(p + at(N.brick_cells, x), M[N.cell_char]); M[N.cell_char]++; }
  };
  P.map_clear = () => { M.fill(0, 0xA000, 0xC000); P.setWord(N.map_ptr_lo, 0xC000); };
  const put = (c, r, ch) => { cell(c, r); M[N.cell_char] = ch; P.map_put(); };

  // ---- off the map go last step's workers and flying cells, and every routine of the step may run
  const bonusOut = x => neg(N.bonus) && (at(N.lvl_cell_cols, x) !== 0 || (at(N.bonus_workers_hit, x) & 0x80) !== 0);
  P.cells_erase = () => {
    if (I(N.erase_done) & 0x80) return;
    P.count('erase');
    for (let x = M[N.lvl_workers]; x >= 0; x--) if (!bonusOut(x)) put(at(N.lvl_worker_cols, x), at(N.lvl_worker_rows, x), at(N.worker_under, x));
    if (neg(N.lvl_flags)) P.trails_erase();
    for (let x = 7; x >= 0; x--) if (at(N.flyers, x) & 0x80) put(at(N.flyer_cols, x), at(N.flyer_rows, x), at(N.flyer_under, x));
    P.store(N.erase_done, 0xFF);
    for (const a of [N.workers_done, N.gates_done, N.flyers_done, N.starcells_done, N.crumble_done, N.place_done, N.render_done]) M[a] = 0;
    if (neg(N.flash_won)) { M[N.flash_won] = 0; io.vicWrite(0x20, 0); io.vicWrite(0x21, 0); }
  };
  P.cells_place = () => {
    if (neg(N.place_done)) return;
    P.count('place'); P.count('placed', M[N.lvl_workers] + 1);
    for (let x = M[N.lvl_workers]; x < 0x80; x = x - 1 & 255) {
      x = P.shot_hit(x);
      if (bonusOut(x)) continue;
      const d = at(N.lvl_worker_dirs, x), c = at(N.lvl_worker_cols, x) + at(N.dir_dx, d) & 0x7F, r = at(N.lvl_worker_rows, x) + at(N.dir_dy, d) & 0x3F;
      M[N.lvl_worker_cols + x] = c; M[N.lvl_worker_rows + x] = r;
      cell(c, r);
      M[N.worker_under + x] = P.map_get();
    }
    if (neg(N.lvl_flags)) P.trails_record();
    for (let x = M[N.lvl_workers]; x >= 0; x--) if (!bonusOut(x)) put(at(N.lvl_worker_cols, x), at(N.lvl_worker_rows, x), 0x19);
    for (let x = 7; x >= 0; x--) if (at(N.flyers, x) & 0x80) put(at(N.flyer_cols, x), at(N.flyer_rows, x), at(N.flyer_chars, x));
    M[N.place_done] = 0xFF;
  };

  // ---- the workers
  P.workers = () => {
    if (neg(N.workers_done)) return;
    P.count('workers_on');
    M[N.gate_laid] = 0;
    for (let x = M[N.lvl_workers]; x >= 0; x--) if (P.worker_enters(x)) P.worker_step(x);
    P.workers_home(); P.workers_flash();
    if (neg(N.bonus)) P.bonus_colours();
    M[N.workers_done] = 0xFF;
  };
  // on a bonus round the workers come one after another, each after its own delay
  P.worker_enters = x => {
    if (!neg(N.bonus)) return true;
    if (at(N.bonus_workers_hit, x) & 0x80 || !(P.dec(N.lvl_cell_cols + x) & 0x80)) return false;
    M[N.lvl_cell_cols + x] = 0;
    return true;
  };
  P.worker_step = x => {
    P.count('worker');
    const type = at(N.lvl_worker_types, x), bounce = () => { if (at(N.lvl_worker_types, x) < 0x10) P.worker_bounce(x); };
    if (type >= 0x10) {                            // a cell
      M[N.cell_char] = neg(N.bonus) ? M[N.bonus_cell_char] : type + 10;
      cell(at(N.lvl_worker_cols, x), at(N.lvl_worker_rows, x));
      P.cell_spores(x); P.map_put();
    } else {                                       // a builder, every third step
      if (P.inc(N.worker_slow + x) < 3) return bounce();
      M[N.worker_slow + x] = 0;
      let lays = true;
      if (type === 4) { M[N.worker_halfstep + x] ^= 0xFF; lays = !(at(N.worker_halfstep, x) & 0x80); }
      if (lays) P.worker_lay(x, type);
    }
    // two counts, each with its own turn
    const speeds = at(N.lvl_worker_speeds, x), turns = at(N.lvl_worker_turns, x), dir = N.lvl_worker_dirs + x;
    if (P.inc(N.worker_turn1 + x) >= (speeds & 15)) {
      P.worker_reverse(x);
      M[N.worker_turn1 + x] = 0; M[dir] = (turns & 7) + M[dir] & 7;
    }
    if (P.inc(N.worker_turn2 + x) >= speeds >> 4) { M[N.worker_turn2 + x] = 0; M[dir] = (turns >> 4) + (turns >> 3 & 1) + M[dir] & 7; }   // the shift's last bit is carried in
    bounce();
  };
  P.worker_lay = (x, type) => {
    P.count('lay');
    const c = at(N.lvl_worker_cols, x), r = at(N.lvl_worker_rows, x);
    cell(c, r); M[N.test_col] = c; M[N.test_row] = r;
    P.on_screen();
    let gate = false;
    if (neg(N.is_on_screen)) {
      if (P.map_get() === 0xBB) return;            // on a gate it lays nothing
      gate = type === M[N.lvl_type] && P.random() >= at(N.system_chance, M[N.system]) && P.random() >= at(N.gate_chance, M[N.lvl_type]) && !neg(N.gate_laid);
    }
    if (gate) {
      let y = 7;
      while (y >= 0 && at(N.gates, y) & 0x80) y--;
      gate = y >= 0 && !neg(N.level_frozen);
      if (gate) P.gate_lay(x, y);
    }
    if (!gate) { if (type === 0x0B) return; M[N.cell_char] = at(N.type_bricks, type); }
    M[N.worker_save] = x;
    P.map_brick();
  };
  P.gate_lay = (x, y) => {
    M[N.gate_cols + y] = at(N.lvl_worker_cols, x); M[N.gate_rows + y] = at(N.lvl_worker_rows, x);
    M[N.gate_delays + x] = 12; M[N.gates + y] = M[N.gate_laid] = 0xFF;
    M[N.gate_sound] = 4 * M[N.lvl_type];
    const f = at(N.gate_pitches, (P.random() & 3) + M[N.gate_sound]);
    M[N.sfx_freq_hi_1] = M[N.sfx_freq_hi_3] = f;
    P.store(N.sfx_request_2, M[N.gate_sfx_2]); P.store(N.sfx_request_3, M[N.gate_sfx_3]);
    M[N.cell_char] = 0xB7;
  };
  P.worker_bounce = x => {
    const d = N.lvl_worker_dirs + x, turn = table => { M[d] = at(table, M[d]); };
    const c = at(N.lvl_worker_cols, x), r = at(N.lvl_worker_rows, x);
    if (c === 1) turn(N.bounce_left); else if (c === 0x7C) turn(N.bounce_right);
    if (r === 1) turn(N.bounce_top); else if (r === 0x3D) turn(N.bounce_bottom);
  };
  P.worker_reverse = x => {
    if (!(M[N.lvl_flags] & 8) || P.inc(N.reverse_count + x) < M[N.lvl_timer]) return;
    M[N.reverse_count + x] = 0;
    if (at(N.lvl_worker_types, x) === M[N.lvl_types2]) M[N.lvl_worker_dirs + x] = at(N.lvl_worker_dirs, x) + 4 & 7;
  };
  // the level's flags: cells that home on the ship, and cells whose speed swings between two limits
  P.workers_home = () => {
    if (!(P.dec(N.home_delay) & 0x80)) return;
    P.count('home');
    M[N.home_delay] = M[N.lvl_timer];
    const isCell = x => at(N.lvl_worker_types, x) >= 0x10;
    if (M[N.lvl_flags] & 4) for (let x = 7; x >= 0; x--) {
      if (!isCell(x)) continue;
      const d = P.worker_aim(at(N.lvl_worker_cols, x), at(N.lvl_worker_rows, x));
      if (d !== at(N.lvl_worker_dirs, x)) M[N.lvl_worker_dirs + x] = at(N.lvl_worker_dirs, x) - 1 & 7;
    }
    if (!(M[N.lvl_flags] & 16)) return;
    const down = neg(N.swing_down), limit = M[N.swing_limit] = down ? M[N.lvl_types2] & 15 : M[N.lvl_types2] >> 4;
    for (let x = 7; x >= 0; x--) {
      if (!isCell(x)) continue;
      const a = N.lvl_worker_speeds + x;
      if (down) { if (P.dec(a) < limit) M[N.swing_down] = 0; } else if (P.inc(a) >= limit) M[N.swing_down] = 0xFF;
    }
  };
  // cities that flash: their colours every step, and the builders' type between two
  P.workers_flash = () => {
    if (!(M[N.lvl_flags] & 32)) return;
    M[N.flash_toggle] ^= 0xFF;
    if (!(I(N.glowing) & 0x80) && !neg(N.flash_toggle)) { io.vicWrite(0x22, 12); io.vicWrite(0x23, 15); }
    else { io.vicWrite(0x23, M[N.lvl_colours]); io.vicWrite(0x22, M[N.lvl_colours] >> 4); }
    if (P.inc(N.flash_slow) < 3) return;
    M[N.flash_slow] = 0;
    if (!(P.dec(N.flash_delay) & 0x80)) return;
    M[N.flash_phase] ^= 0xFF;
    const first = neg(N.flash_phase);
    M[N.flash_type] = first ? M[N.lvl_types2] >> 4 : M[N.lvl_types2] & 15;
    P.workers_retype();
    M[N.flash_delay] = first ? M[N.lvl_timer] >> 4 : M[N.lvl_timer] & 15;
  };
  P.workers_retype = () => { for (let x = 7; x >= 0; x--) if (at(N.lvl_worker_types, x) < 0x10) M[N.lvl_worker_types + x] = M[N.flash_type]; };
  P.bonus_colours = () => {
    if (P.inc(N.bonus_colour_step) >= 4) M[N.bonus_colour_step] = 0;
    const x = M[N.bonus_colour_step];
    io.vicWrite(0x22, at(N.colours_d022, x)); io.vicWrite(0x23, at(N.colours_d023, x));
    M[N.bonus_cell_char] = at(N.bonus_cell_chars, x);
  };
  // a cell's spore, when its delay runs out and one of the eight slots is free
  P.cell_spores = x => {
    if (M[N.no_spores] || !(P.dec(N.spore_delay + x) & 0x80)) return;
    M[N.spore_delay + x] = 0;
    const y = freeFlyer();
    if (y < 0) return;
    const c = at(N.lvl_worker_cols, x), r = at(N.lvl_worker_rows, x), type = at(N.lvl_worker_types, x);
    launch(y, c, r, 0x19);
    M[N.flyer_dirs + y] = type === 0x13 ? P.worker_aim(c, r) : P.random() & 7;
    M[N.spore_delay + x] = at(N.spore_rates, type & 3);
  };
  const freeFlyer = () => { let y = 7; while (y >= 0 && at(N.flyers, y) & 0x80) y--; return y; };
  const launch = (y, c, r, under) => {
    M[N.flyer_cols + y] = c; M[N.flyer_rows + y] = r; M[N.flyers + y] = 0xFF; M[N.flyer_under + y] = under; M[N.flyer_age + y] = 2;
  };
  // the cells' trails, 32 steps long
  const ringEnd = () => 8 * M[N.trail_slot] + M[N.lvl_workers] & 255;
  P.trails_erase = () => {
    if (P.inc(N.trail_slot) >= 32) M[N.trail_slot] = 0;
    M[N.cell_char] = 0;
    for (let y = M[N.lvl_workers], x = ringEnd(); y >= 0; y--, x--) if (at(N.lvl_worker_types, y) >= 0x10) { cell(at(0x4500, x), at(0x4600, x)); P.map_put(); }
    M[N.trail_worker] = 0xFF;
  };
  P.trails_record = () => {
    for (let y = M[N.lvl_workers], x = ringEnd(); y >= 0; y--, x--) { M[0x4500 + x] = at(N.lvl_worker_cols, y); M[0x4600 + x] = at(N.lvl_worker_rows, y); }
  };

  // ---- the gates, and what flies out of them
  P.gates_emit = () => {
    if (neg(N.gates_done)) return;
    P.count('gates_on');
    if (P.dec(N.no_spores) & 0x80) M[N.no_spores] = 0;
    for (let x = 7; x >= 0; x--) P.gate_emit(x);
    M[N.gates_done] = 0xFF;
  };
  P.gate_emit = x => {
    const c = at(N.gate_cols, x), r = at(N.gate_rows, x);
    cell(c, r);
    const on = P.map_get();
    if (on !== 0xBB && (on < 0x11 || on >= 0x1A)) { M[N.gates + x] = M[N.gate_delays + x] = 0; return; }   // shot away
    if (!(at(N.gates, x) & 0x80) || !(P.dec(N.gate_delays + x) & 0x80)) return;
    M[N.gate_delays + x] = 0;
    if (M[N.no_spores] || (M[N.lvl_flags] & 32 && I(N.glowing) & 0x80)) return;
    const type = M[N.lvl_type];
    for (;;) {
      const y = freeFlyer();
      if (y < 0) return;
      launch(y, c, r, 0xBB);
      M[N.gate_slot] = y; M[N.gate_delays + x] = at(N.gate_rates, type);
      if (type !== 4) { M[N.flyer_dirs + y] = type === 2 ? P.worker_aim(c, r) : P.random() & 7; return; }
      M[N.flyer_dirs + y] = y;                     // type 4 lets out one each way at once
    }
  };
  P.flyers_move = () => {
    if (neg(N.flyers_done)) return;
    P.count('flyers_on');
    for (let x = 7; x < 0x80; x = x - 1 & 255) { x = P.shot_hit(x); if (at(N.flyers, x) & 0x80) P.flyer_move(x); }
    M[N.flyers_done] = 0xFF;
  };
  P.flyer_move = x => {
    P.count('flyer');
    const type = M[N.lvl_type], dir = N.flyer_dirs + x;
    if ((type === 5 || type === 6) && P.dec(N.flyer_turn_delay + x) & 0x80) {   // homing in
      M[N.flyer_turn_delay + x] = type === 5 ? 1 : 3;
      if (P.worker_aim(at(N.flyer_cols, x), at(N.flyer_rows, x)) !== M[dir]) M[dir] = M[dir] + 1 & 7;
    }
    const c = at(N.flyer_cols, x) + at(N.dir_dx, M[dir]) & 0x7F, r = at(N.flyer_rows, x) + at(N.dir_dy, M[dir]) & 0x3F;
    M[N.flyer_cols + x] = M[N.test_col] = c; M[N.flyer_rows + x] = M[N.test_row] = r;
    cell(c, r);
    P.on_screen();
    if (neg(N.is_on_screen)) {
      const under = M[N.flyer_under + x] = P.map_get();
      if (P.dec(N.flyer_age + x)) return;
      M[N.flyer_age + x]++;
      if (under < 0x1A || under >= 0xF6) return;
    }
    M[N.flyers + x] = 0;                           // off the screen, or into a wall
  };
  P.spore_noise = () => {
    for (let y = 7; y >= 0; y--) {
      const v = P.random() & (y === 0 || y === 7 ? 0x3C : 0xFF);
      for (let c = 0; c < 8; c++) M[N.spore_char_11 + 8 * c + y] = v;
    }
  };

  // the direction from a cell of the map to the ship, the short way round
  P.worker_aim = (c, r) => {
    M[N.aim_col] = c; M[N.aim_row] = r;
    const way = (centre, from, half, mask) => {
      M[N.aim_centre] = centre;
      if (centre === from) return 0;
      const near = Math.abs(centre - from) < half;
      return (centre > from) === near ? 1 : 0xFF;
    };
    const dx = M[N.aim_dx] = way((I(N.view_col) & 0x7F) + 0x13 & 0x7F, c, 0x40);
    const dy = M[N.aim_dy] = way((I(N.view_row) & 0x3F) + 0x0E & 0x3F, r, 0x20);
    let y = 7;
    while (y >= 0 && (at(N.dir_dx, y) !== dx || at(N.dir_dy, y) !== dy)) y--;
    return (M[N.aim_dir] = y < 0 ? 0 : y);
  };
  // whether the cell tested is on the screen, 40 columns by 25 rows, round the map's edges
  P.on_screen = () => {
    const c = M[N.test_col], r = M[N.test_row], col = () => I(N.view_col) & 0x7F, row = () => I(N.view_row) & 0x3F;
    const inside = (() => {
      const e = col() + 0x27;
      if (e < 0x80) { if (e < c || col() >= c) return false; } else if ((e & 0x7F) < c && col() >= c) return false;
      const b = row() + 0x19;
      if (b < 0x40) return b >= r && row() < r;
      return (b & 0x3F) >= r || row() < r;
    })();
    M[N.is_on_screen] = inside ? 0xFF : 0;
  };

  // ---- a shot's hit, which the interrupt leaves for the main program. The loops that call it count in
  // X, and give it theirs: a worker hit on a bonus round draws a digit, which leaves X past the end of
  // the loop's tables, so the loop goes on from there down, over what follows them
  P.shot_hit = x => {
    if (!(I(N.hit_pending) & 0x80)) return x;
    P.count('hit');
    P.store(N.hit_pending, 0);
    M[N.hit_col] = I(N.hit_ship_x); M[N.hit_row] = I(N.hit_ship_y);
    P.shot_place();
    const c = I(N.hit_char);
    if (c >= 0x11 && c < 0x19) { M[N.flyers + c - 0x11] = 0; P.score(0, 0x25); P.shot_break(); return x; }
    if (M[N.lvl_flags] & 32) return x;             // nothing breaks in a flashing city
    const digit = P.shot_at(I(N.hit_char));
    return digit === undefined ? x : 8 * digit + 8 & 255;
  };
  // the hit's place on the map, and the brick it is in: bricks stand on a grid
  P.shot_place = () => {
    let rows = 0, sum = 0;
    for (;;) {                                     // the offset divided by 40, rounded down
      rows++; sum += 40;
      const hi = I(N.hit_ofs_hi), h = sum >> 8;
      if (h < hi) continue;
      if (h > hi) { rows--; sum -= 40; break; }
      const lo = I(N.hit_ofs_lo), l = sum & 255;
      if (l < lo) continue;
      if (l !== lo) { rows--; sum -= 40; }
      break;
    }
    P.count('hit_row', rows + 1);
    M[N.hit_rows] = rows; P.setWord(N.div_lo, sum);
    M[N.hit_row] = ((M[N.hit_row] & 0x3F) + rows & 0x3F) + 1 & 0x3F;
    M[N.div_lo] = I(N.hit_ofs_lo) - M[N.div_lo];
    M[N.hit_col] = (M[N.hit_col] & 0x7F) + M[N.div_lo] & 0x7F;
    const grid = v => { let y = 0; if (v) { while (v >= at(N.grid_steps, y)) y++; y--; } return at(N.grid_steps, y & 255); };
    M[N.shot_hit_x] = grid(M[N.hit_col]);
    const y = grid(M[N.hit_row]);
    M[N.shot_hit_y] = y === 0x3F ? 0x3D : y;
  };
  // returns the digit drawn, if one was
  P.shot_at = c => {
    if (c >= 0x9C && c < 0xA5) return void P.shot_tough(2);
    if (c >= 0x81 && c < 0x8A) return void P.shot_tough(2);
    if (c >= 0x8A && c < 0x93) return void P.shot_tough(6);
    if ((c >= 0x6F && c < 0x78) || c === 0x1B) return;
    if (c === 0x19) { if (!neg(N.bonus)) return; const digit = P.bonus_hit(); P.shot_break(); return digit; }
    if (c >= 0xB7 && c < 0xC0) { if (M[N.lvl_type] === 10) P.shot_stargate(); else P.shot_switch(); return; }
    if (c >= 0x5D && c < 0x6F) return;
    P.shot_break();
  };
  // a hit on type 10's gate builds a block over it
  P.shot_stargate = () => {
    if (M[N.shot_hit_x] === 0x7D) M[N.shot_hit_x] = 0x7B;
    M[N.shot_hit_x]++;
    if (M[N.shot_hit_y] === 0x3D) M[N.shot_hit_y] = 0x3C;
    M[N.shot_hit_y]++;
    cell(M[N.shot_hit_x], M[N.shot_hit_y]);
    M[N.cell_char] = 0x66;
    P.map_brick();
  };
  P.shot_break = () => { M[N.tough_count] = 0; M[N.brick_broken] = 0xFF; };
  P.shot_tough = need => {
    M[N.tough_needed] = need;
    const h = I(N.heading);
    if (h !== M[N.tough_heading]) { M[N.tough_count] = 0; M[N.tough_heading] = I(N.heading); return; }
    if (P.inc(N.tough_count) >= need) { M[N.tough_count] = 0; P.shot_break(); }
  };
  const near = (table, y, a, d) => (at(table, y) - M[a] & 255) < d;
  P.bonus_hit = () => {
    let y = 7;
    while (y >= 0 && !(near(N.lvl_worker_cols, y, N.shot_hit_x, 3) && near(N.lvl_worker_rows, y, N.shot_hit_y, 3))) y--;
    if (y < 0 || at(N.bonus_workers_hit, y) & 0x80) return;
    M[N.bonus_workers_hit + y] = 0xFF;
    P.score(2, 0x50);
    P.setWord(N.panel_ptr_lo, 0x54D2);
    const digit = P.dec(N.countdown_value);
    P.panel_char(digit);
    for (y = 7; y >= 0; y--) if (!at(N.bonus_workers_hit, y)) return digit;
    P.store(N.frames, 0); P.store(N.level_won, 0xFF); P.store(N.sfx_request, 0x16);
    return digit;
  };
  P.shot_switch = () => {
    for (let y = 7; y >= 0; y--) {
      if (!(at(N.gates, y) & 0x80) || (at(N.gate_cols, y) - M[N.shot_hit_x] & 255) !== 1 || (at(N.gate_rows, y) - M[N.shot_hit_y] & 255) !== 1) continue;
      P.score(0, 0x50);
      break;
    }
    P.shot_break();
  };

  // ---- bricks shot away crumble in six frames
  P.bricks_crumble = () => {
    if (neg(N.crumble_done)) return;
    P.count('crumble_on');
    if (neg(N.brick_broken)) {
      P.store(N.sfx_request_2, 0x0F); P.store(N.sfx_request_3, 0x10);
      M[N.crumble_slot] = M[N.crumble_slot] + 1 & 7;
      let x = M[N.crumble_slot];
      if (at(N.crumble_live, x) & 0x80) { M[N.crumble_frame + x] = 5; x = P.crumble_step(x); }
      M[N.crumble_cols + x] = M[N.shot_hit_x]; M[N.crumble_rows + x] = M[N.shot_hit_y];
      M[N.crumble_frame + x] = M[N.crumble_live + x] = 0xFF; M[N.brick_broken] = 0;
    }
    for (let x = 0; x < 8; x++) if (at(N.crumble_live, x) & 0x80) P.crumble_step(x);
    M[N.crumble_index] = 8; M[N.crumble_done] = 0xFF;
  };
  // returns the X the game's routine leaves: $FF once the brick has gone
  P.crumble_step = x => {
    const c = at(N.crumble_cols, x), r = at(N.crumble_rows, x), y = P.inc(N.crumble_frame + x);
    M[N.crumble_col] = c; M[N.crumble_row] = r;
    M[N.crumble_ptr_tmp] = c << 6; M[N.crumble_ptr_hi] = 0xA0 + (c >> 2); M[N.crumble_ptr_lo] = r | M[N.crumble_ptr_tmp];
    const p = P.word(N.crumble_ptr_lo);
    if (y < 6) {
      M[N.crumble_char] = at(N.crumble_frames, y);
      for (let i = 0; i < 9; i++) { write(p + at(N.crumble_cells, i), M[N.crumble_char]); M[N.crumble_char]++; }
      return 9;
    }
    M[N.crumble_frame + x] = M[N.crumble_live + x] = 0;
    for (let i = 8; i >= 0; i--) write(p + at(N.crumble_cells, i), 0);
    return 0xFF;
  };

  // ---- the 40 by 25 cells of the map round the ship, into the screen not shown
  P.render = () => {
    if (neg(N.render_done)) return;
    P.count('render_on');
    P.render_to(I(N.screen_buf) ? 0x7000 : 0x7400);
  };
  P.render_to = screen => {
    for (let y = 39; y >= 0; y--) {
      t(720);
      const row = I(N.view_row), col = y + I(N.view_col) & 0x7F, hi = 0xA0 + (col >> 2), lo = col << 6 & 255;
      M[N.render_col_lo] = lo; M[N.map_ptr_hi] = hi;
      let r = row;
      for (let n = 0; n < 25; n++) { r = r + 1 & 255; M[screen + 40 * n + y] = M[hi << 8 | lo | r & 0x3F]; }
      M[N.render_row] = r; M[N.map_ptr_lo] = lo | r & 0x3F;
    }
    M[N.render_done] = 0xFF;
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
