// The Monitor, in the frame's interrupt: the controls, the scroll, its weapon, the capture probe,
// and the animation of everything on the screen ($120F-$27F0, $3819-$3AD2).
(function (root) {
'use strict';
const N = root.CitadelNames;
root.CitadelGroups.monitor = function (P) {
  const M = P.M, io = P.io;
  const FIRE = 0x10, CENTRE = 0x0F;
  const loud = v => io.sidWrite(0x18, v);
  // the high byte's bit and the low byte as one position, in units of two pixels
  const half = (hi, lo) => (M[hi] & 1) << 7 | M[lo] >> 1;

  // the keys and the stick, one frame in four. True when Q has started the game again
  P.read_controls = () => {
    if (M[N.frame_phase] !== 3) return false;
    if (M[N.monitor_dying] & 0x80 || M[N.leaving_by_shaft] & 0x80) { M[N.joystick] = 0x1F; return false; }
    if (M[N.key_held] & 0x80) {
      io.ciaWrite(0, 0);
      if (io.ciaRead(1) === 0xFF) M[N.key_held] = 0;
      io.ciaWrite(0, 0x7F);
    } else {
      io.ciaWrite(0, 0x7F);                        // the row of RUN/STOP, Q and SPACE
      let key = true;
      if (!(io.ciaRead(1) & 0x80)) { M[N.game_paused] ^= 0xFF; loud(M[N.game_paused] ? 0 : 0x0F); }
      else if (M[N.game_paused] & 0x80 && !(io.ciaRead(1) & 0x40)) { P.restart = true; return true; }
      else if (!(io.ciaRead(1) & 0x10)) {
        M[N.effect_request_3] = 0x14; M[N.robot_locked] ^= 0xFF; M[N.locked_direction] = M[N.fire_direction];
      } else key = false;
      if (key) M[N.key_held] = 0xFF;
    }
    io.ciaWrite(2, 0);
    const s = M[N.joystick] = io.ciaRead(0) & 0x1F;
    if (s !== 0x1F) { M[N.game_paused] = 0; M[N.key_held] = 0; loud(0x0F); }
    io.ciaWrite(2, 0xFF);
    return false;
  };

  // once a cell: the stick's way, and the next cell if nothing stands in it
  P.choose_direction = () => {
    if (++M[N.frame_phase] < 4) return;
    M[N.frame_phase] = 0;
    if (M[N.cell_quarters_left]) { M[N.cell_quarters_left]--; return; }
    if (M[N.joystick] & FIRE) {
      const was = M[N.old_direction] = M[N.travel_direction], s = M[N.joystick] & 15;
      const d = M[N.travel_direction] = M[N.stick_to_travel + s];
      M[N.facing] = M[N.stick_to_picture + s];
      if (M[N.facing] !== 4) {
        M[N.monitor_animation_delay] = 0; M[N.monitor_animation] = M[N.monitor_moving] = 0xFF;
        if (was === CENTRE && d !== CENTRE) { M[N.motion_monitor_motor] = 1; M[N.effect_request_3] = 0x1D; M[N.icon_wanted] = 4; }
        M[N.stop_delay] = 1;
      }
    }
    const d = M[N.travel_direction];
    if (d === CENTRE) return;
    const cy = M[N.next_cell_y] = M[N.monitor_cell_y] + M[N.travel_step_y + d];
    const cx = M[N.next_cell_x] = M[N.monitor_cell_x] + M[N.travel_step_x + d];
    M[N.step_pointer] = P.cell_row(cy & 255); M[N.step_pointer_high] = cx | 0x80;
    const c = M[P.word(N.step_pointer)];
    if (c < 0x80 || c >= 0xFC) { M[N.cell_quarters_left] = 3; M[N.monitor_cell_x] = cx; M[N.monitor_cell_y] = cy; }
    else { M[N.travel_direction] = CENTRE; M[N.facing] = 4; }
  };

  // --- two pixels a frame. Inside a window in the middle of the screen the sprite moves; at its edge
  // the map does, by the fine scroll, until the map's own edge
  const left = d => !(d & 4), right = d => !(d & 8), up = d => !(d & 1), down = d => !(d & 2);
  P.scroll_and_move = () => {
    M[N.old_fine_scroll_x] = M[N.fine_scroll_x]; M[N.old_fine_scroll_y] = M[N.fine_scroll_y];
    P.scroll_across(); P.scroll_down();
    if (M[N.frame_phase] === 0) P.swap_screens();
  };
  P.scroll_across = () => {
    const d = M[N.travel_direction], x = M[N.monitor_x], X = N.fine_scroll_x;
    let map = false;
    if (left(d)) {
      M[N.column_step] = 0xFF;
      let sprite = true;
      if (x === 0xB4) { M[N.scroll_column]--; M[X] = 7; }
      else if (x === 0xAC) M[X] = 0;
      else if (x === 0x94) {
        if (M[N.scroll_column] === 0xFF && M[N.frame_phase] === 0) M[X] = 0;
        else { sprite = false; if (M[N.not_scrolled_x] & 0x80) M[N.not_scrolled_x] = 0; else map = true; }
      }
      if (sprite) {
        M[N.monitor_x]--; if (M[N.monitor_x] === 0xFF) M[N.monitor_x_high] = 0;
        M[N.monitor_x]--; M[N.not_scrolled_x] = 0xFF;
      }
    } else if (right(d)) {
      M[N.column_step] = 1;
      let sprite = true;
      if (!M[N.monitor_x_high] && x < 0x95) M[X] = 0;
      else if (x < 0xAC) ;
      else if (x === 0xAC) { M[N.scroll_column]++; M[X] = 0; }
      else if (x === 0xB4) {
        if (M[N.scroll_column] === 0x5A && M[N.frame_phase] === 0) M[X] = 7;
        else { sprite = false; if (M[N.not_scrolled_x] & 0x80) { M[N.not_scrolled_x] = 0; M[X] = 7; } else map = true; }
      }
      if (sprite) {
        M[N.monitor_x]++; M[N.monitor_x]++; if (M[N.monitor_x] === 0) M[N.monitor_x_high] = 1;
        M[N.not_scrolled_x] = 0xFF;
      }
    } else {
      M[N.not_scrolled_x] = 0xFF;
      M[X] = M[N.monitor_x_high] || x >= 0xB4 ? 7 : 0;
    }
    if (map) {
      M[N.scroll_step] = 2;
      if (M[N.column_step] & 0x80) { P.objects_right(); M[X] = M[X] + 2 & 7; } else { P.objects_left(); M[X] = M[X] - 2 & 7; }
      return;
    }
    // the fine scroll has gone from one end to the other: the objects go with the map
    const f = M[X], was = M[N.old_fine_scroll_x];
    if (f === 7 && was < 2) { M[N.scroll_step] = was === 1 ? 2 : 1; P.objects_left(); }
    else if (f === 0 && (was === 7 || was === 6)) { M[N.scroll_step] = was === 7 ? 1 : 2; P.objects_right(); }
  };
  P.scroll_down = () => {
    const d = M[N.travel_direction], y = M[N.monitor_y], Y = N.fine_scroll_y;
    let map = false, sprite = true;
    if (up(d)) {
      M[N.row_step] = 0xFF;
      if (y === 0xA6) { M[N.scroll_row]--; M[Y] = 7; }
      else if (y === 0x9E) M[Y] = 0;
      else if (y === 0x96) {
        if (M[N.scroll_row] === 0xFE && M[N.frame_phase] === 0) M[Y] = 0;
        else { sprite = false; if (M[N.not_scrolled_y] & 0x80) M[N.not_scrolled_y] = 0; else map = true; }
      }
      if (sprite) { M[N.monitor_y] -= 2; M[N.not_scrolled_y] = 0xFF; }
    } else if (down(d)) {
      M[N.row_step] = 1;
      if (y < 0x97) M[Y] = 0;
      else if (y === 0x9E) { M[Y] = 0; M[N.scroll_row]++; }
      else if (y === 0xA6) {
        if (M[N.scroll_row] === 0x29 && M[N.frame_phase] === 0) M[Y] = 7;
        else { sprite = false; if (M[N.not_scrolled_y] & 0x80) { M[N.not_scrolled_y] = 0; M[Y] = 7; } else map = true; }
      }
      if (sprite) { M[N.monitor_y] += 2; M[N.not_scrolled_y] = 0xFF; }
    } else { M[N.not_scrolled_y] = 0xFF; M[Y] = y >= 0xA6 ? 7 : 0; }
    if (map) {
      M[N.scroll_step] = 2;
      if (M[N.row_step] & 0x80) { P.objects_down(); M[Y] = M[Y] + 2 & 7; } else { P.objects_up(); M[Y] = M[Y] - 2 & 7; }
      return;
    }
    const f = M[Y], was = M[N.old_fine_scroll_y];
    if (f === 7 && was < 2) { M[N.scroll_step] = was === 1 ? 2 : 1; P.objects_up(); }
    else if (f === 0 && (was === 7 || was === 6)) { M[N.scroll_step] = was === 7 ? 1 : 2; P.objects_down(); }
  };
  // every fourth frame: the screen drawn meanwhile is shown, and a new round begins
  P.swap_screens = () => {
    for (const a of [N.quarter_0_drawn, N.quarter_1_drawn, N.quarter_2_drawn, N.quarter_3_drawn, N.traps_searched, N.guards_done]) M[a] = 0;
    const across = M[N.not_scrolled_x], along = M[N.not_scrolled_y], d = M[N.travel_direction];
    if (!(across & 0x80)) M[N.scroll_column] += M[N.column_step];
    if (!(along & 0x80)) M[N.scroll_row] += M[N.row_step];
    if (!(M[N.leaving_level] & 0x80)) { M[N.shown_screen] ^= 1; io.vicWrite(0x18, M[N.shown_screen] ? 0xDE : 0xCE); }
    M[N.columns_moved] = M[N.current_column] - M[N.previous_column]; M[N.previous_column] = M[N.current_column]; M[N.current_column] = M[N.scroll_column];
    M[N.rows_moved] = M[N.current_row] - M[N.previous_row]; M[N.previous_row] = M[N.current_row]; M[N.current_row] = M[N.scroll_row];
    if (across) { if (left(d)) M[N.shot_origin_x]--; if (right(d)) M[N.shot_origin_x]++; }
    if (along) { if (up(d)) M[N.shot_origin_y]--; if (down(d)) M[N.shot_origin_y]++; }
  };
  // the objects, and an opening lid, moved by scroll_step
  const across = s => {
    const add = (lo, hi, bit) => { const v = M[lo] + s; M[lo] = v; if (v < 0 || v > 255) M[hi] ^= bit; };
    for (let y = 15; y >= 0; y--) add(N.object_x + y, N.object_x_high + y, 1);
    if (M[N.lid_opening] & 0x80) add(N.lid_x, N.lid_x_high, 2);
  };
  const along = s => {
    for (let y = 15; y >= 0; y--) if (M[N.object_type + y]) M[N.object_y + y] += s;
    if (M[N.lid_opening] & 0x80) M[N.lid_y] += s;
  };
  P.objects_left = () => across(-M[N.scroll_step]);
  P.objects_right = () => across(M[N.scroll_step]);
  P.objects_up = () => along(-M[N.scroll_step]);
  P.objects_down = () => along(M[N.scroll_step]);

  // --- the weapon: four shots, each a character written into the screen
  P.run_weapon = () => {
    if (M[N.probe_active] & 0x80) return P.run_probe();
    if (--M[N.reload_delay] & 0x80) { M[N.reload_delay] = 0; if (!(M[N.monitor_dying] & 0x80) && P.fire()) return; }
    if (M[N.probe_timer]) M[N.probe_timer]--; else M[N.press_count] = 0;
    P.move_shots();
  };
  // fire: a shot, or with the stick centred a press towards the probe. True when the probe starts
  P.fire = () => {
    let x = 3;
    while (x >= 0 && M[N.shot_active + x] & 0x80) x--;
    if (x < 0) return false;
    const j = M[N.joystick], s = j & 15;
    if (j & FIRE) { M[N.fire_ready] = 0; M[N.spread_count] = 0; return false; }
    if (s === CENTRE) {
      M[N.spread_count] = 0;
      if (M[N.travel_direction] !== CENTRE || M[N.fire_ready] & 0x80) return false;
      M[N.fire_ready] = 0xFF; M[N.probe_timer] = 0x10;
      if (++M[N.press_count] !== 2) return false;
      P.start_probe();
      return true;
    }
    const on = f => f === 0 || f === 7;            // the map on a whole character, but for the bursts
    if (M[N.weapon] !== 4 && !(on(M[N.fine_scroll_x]) && on(M[N.fine_scroll_y]))) return false;
    M[N.fire_direction] = M[N.stick_to_direction + s];
    if (--M[N.spread_count] & 0x80) M[N.spread_count] = 3;
    const d = M[N.fire_direction] + M[N.weapon_spread + 4 * M[N.weapon] + M[N.spread_count]] & 7;
    M[N.shot_step_x + x] = M[N.direction_x + d]; M[N.shot_step_y + x] = M[N.direction_y + d];
    M[N.shot_column + x] = M[N.shot_origin_x] + M[N.muzzle_x + d] + (M[N.fine_scroll_x] ? 0 : 1);
    M[N.shot_row + x] = M[N.shot_origin_y] + M[N.muzzle_y + d] + (M[N.fine_scroll_y] ? 0 : 1);
    M[N.shot_active + x] = 0xFF; M[N.shot_covers + x] = 0xF7;
    if (M[N.weapon] && !--M[N.ammunition]) P.reset_weapon();
    M[N.reload_delay] = M[N.weapon_reload + M[N.weapon]]; M[N.shot_life + x] = M[N.weapon_range + M[N.weapon]];
    M[N.effect_request_3] = 0x1B; M[N.probe_timer] = 0;
    return false;
  };
  P.move_shots = () => {
    const swap = M[N.frame_phase] === 0;
    for (let x = 3; x >= 0; x--) {
      if (!(M[N.shot_active + x] & 0x80)) continue;
      const gone = () => { M[N.shot_active + x] = 0; M[N.shot_spent + x] = 0; };
      if (M[N.shot_covers + x] !== 0xF7) {
        P.shot_address(x);
        const y = M[N.shot_column + x];
        if (!swap) M[P.word(N.shot_screen) + y] = M[N.shot_covers + x];
        P.wr(P.word(N.shot_colour) + y, 8);
        if (M[N.shot_spent + x] & 0x80 || --M[N.shot_life + x] & 0x80) { gone(); continue; }
        M[N.shot_column + x] += M[N.shot_step_x + x]; if (swap) M[N.shot_column + x] -= M[N.columns_moved];
        if (M[N.shot_column + x] >= 0x27) { gone(); continue; }
        M[N.shot_row + x] += M[N.shot_step_y + x]; if (swap) M[N.shot_row + x] -= M[N.rows_moved];
        if (M[N.shot_row + x] < 2 || M[N.shot_row + x] >= 0x19) { gone(); continue; }
      }
      P.shot_address(x);
      const y = M[N.shot_column + x], a = P.word(N.shot_screen) + y;
      if (M[a] >= M[N.shot_stops_at]) { gone(); continue; }
      M[N.shot_covers + x] = M[a]; M[a] = x | 0xFC;
      M[N.saved_shot_column] = y;
      P.wr(P.word(N.shot_colour) + y, M[N.weapon_colours + M[N.weapon]]);
    }
  };
  P.shot_address = x => {
    const r = M[N.shot_row + x], hi = M[N.screen_rows_high + r];
    M[N.shot_screen] = M[N.shot_colour] = M[N.screen_rows_low + r];
    M[N.shot_colour_high] = hi + 0x68; M[N.shot_screen_high] = M[N.shown_screen] ? hi | 4 : hi;
  };
  const shotShape = from => { for (let y = 7; y >= 0; y--) for (const a of [N.live_shot_characters, N.live_shot_2, N.live_shot_3, N.live_shot_4]) M[a + y] = M[from + y]; };
  P.reset_weapon = () => { shotShape(N.shot_characters); M[N.weapon] = 0; M[N.sound_monitor_shot] = 0xAA; };

  // --- the capture probe
  P.start_probe = () => { M[N.probe_active] = 0xFF; M[N.press_count] = 0; M[N.probe_timer] = 0; M[N.probe_out] = 0; P.open_probe(); };
  P.open_probe = () => {                           // not while a trap's lid has the sprite
    if (!(M[N.opening_queue + M[N.queue_tail]] & 0x80)) return;
    M[N.lid_x] = M[N.monitor_x]; M[N.lid_x_high] = M[N.monitor_x_high] << 1; M[N.lid_y] = M[N.monitor_y];
    io.vicWrite(0x1C, 0xFD); io.vicWrite(0x28, 1);
    M[N.lid_or_probe_picture] = 0x9D; M[N.icon_wanted] = 3; M[N.probe_out] = M[N.probe_target] = 0xFF;
    M[N.effect_request_1] = 0x16; M[N.effect_request_2] = 0x17;
  };
  P.run_probe = () => {
    if (M[N.monitor_dying] & 0x80) return;
    if (!(M[N.probe_out] & 0x80)) return P.open_probe();
    if (M[N.joystick] & FIRE) return P.use_probe();
    const s = M[N.probe_stick] = M[N.joystick] & 15, x = M[N.probe_target];
    if (!(x & 0x80)) {
      let follow = true;
      if (M[N.probe_timer] >= 6) M[N.probe_timer]--;
      else if (s !== CENTRE) {
        follow = false;
        if (!--M[N.probe_timer]) { io.vicWrite(0x28, 1); M[N.probe_target] = 0xFF; M[N.icon_wanted] = 3; }
      }
      if (follow) return P.follow_target(x);
    }
    if (!(s & 1)) M[N.lid_y] = Math.max(M[N.lid_y] - 2 & 255, 0x45);
    if (!(s & 2)) M[N.lid_y] = Math.min(M[N.lid_y] + 2 & 255, 0xE5);
    if (!(s & 4) && (M[N.lid_x_high] || M[N.lid_x] >= 0x19)) { if (M[N.lid_x] < 2) M[N.lid_x_high] ^= 2; M[N.lid_x] -= 2; }
    if (!(s & 8) && !(M[N.lid_x_high] && M[N.lid_x] >= 0x40)) { if (M[N.lid_x] > 253) M[N.lid_x_high] ^= 2; M[N.lid_x] += 2; }
  };
  P.follow_target = x => {
    M[N.lid_x] = M[N.object_x + x]; M[N.lid_x_high] = M[N.object_x_high + x] ? 2 : 0; M[N.lid_y] = M[N.object_y + x];
    if (M[N.probe_flash_delay]) { M[N.probe_flash_delay]--; return; }
    M[N.probe_flash_delay] = 4;
    io.vicWrite(0x28, M[N.probe_flash] ^= 1);
    if (M[N.probe_flash]) { M[N.effect_request_1] = 0x16; M[N.effect_request_2] = 0x17; M[N.effect_request_3] = 0x18; }
  };
  // fire let go: what the probe is on is used, if the energy pays for it
  P.use_probe = () => {
    M[N.probe_active] = M[N.lid_x] = M[N.lid_x_high] = M[N.icon_wanted] = 0; M[N.lid_y] = 0xD0;
    io.vicWrite(0x1C, 0xFF); io.vicWrite(0x28, M[N.sprite_colour]);
    const x = M[N.probe_target];
    if (x & 0x80 || !P.use_target(x)) M[N.effect_request_3] = 0x15;
    M[N.probe_target] = 0xFF;
    M[N.effect_tail_frames] = M[N.effect_tail_frames_2] = M[N.effect_hold] = M[N.effect_hold_2] = 0;
  };
  const status = x => P.word(N.trap_status) + M[N.object_trap + x];
  // false when it is refused
  P.use_target = x => {
    const T = N.object_type + x, type = M[T];
    if (type < 4 || M[N.energy] < M[N.type_energy_cost + type]) return false;
    M[N.energy] -= M[N.type_energy_cost + type];
    if (type < 8) {                                // a switch
      const a = status(x);
      if (type === 6) { M[a] |= 1; M[T] = 7; M[N.object_animation_step + x] = 1; }
      else { M[a] &= 0xFE; M[T] = 6; M[N.object_animation_step + x] = 0xFF; }
      M[N.used_switch] = M[N.object_trap + x]; M[N.effect_request_3] = 0x14; M[N.doors_to_redraw] = 0xFF;
      return true;
    }
    if (type < 0x18) {                             // a pod: energy, or a weapon
      if (type === 0x0A) {
        if (M[N.energy] >= 0x10) return false;
        M[N.energy_refilling] = 0xFF; M[N.effect_request_3] = 0x12;
      } else {
        const w = M[N.weapon] = type - 0x0B & 255;
        M[N.shot_shape_pointer] = M[N.weapon_characters + w]; M[N.shot_shape_pointer_high] = 0x7F;
        M[N.ammunition] = M[N.weapon_ammunition + w]; M[N.sound_monitor_shot] = M[N.weapon_sounds + w];
        shotShape(P.word(N.shot_shape_pointer)); M[N.effect_request_3] = 0x14;
      }
      M[status(x)] &= 0xBF; M[T] = 8; M[N.object_animation_delay + x] = 0; M[N.object_picture + x] = 0xA2;
      return true;
    }
    for (let y = 15; y >= 0; y--) if (M[N.object_captured + y] & 0x80) { M[N.object_colour + y] = M[N.robot_own_colour]; M[N.object_captured + y] = 0; break; }
    M[N.object_captured + x] = 0xFF; M[N.captured_trap] = M[N.object_trap + x]; M[N.robot_own_colour] = M[N.object_colour + x];
    const armour = M[N.object_strength + x] = M[N.capture_armour + type - 0x18];
    M[N.panel_robot] = M[N.panel_robot + 0x400] = armour >> 1;
    M[N.effect_request_3] = 0x14; M[N.robot_locked] = 0;
    return true;
  };

  // --- pictures, on every second frame
  const picture = v => { M[0x73F8] = M[0x77F8] = v; };
  P.animate_all = () => {
    if (!(M[N.frame_phase] & 1)) return;
    if (--M[N.monitor_animation_delay] & 0x80) {
      if (M[N.monitor_dying] & 0x80) { M[N.monitor_animation_delay] = 2; P.animate_explosion(); }
      else { M[N.monitor_animation_delay] = 1; P.animate_monitor(); }
    }
    P.animate_lid();
    P.animate_objects();
  };
  P.animate_monitor = () => {
    io.vicWrite(0x27, M[N.monitor_colour]);
    if (M[N.leaving_by_shaft] & 0x80 && !M[N.icon_state]) {     // down the shaft
      if (!(M[N.leaving_level] & 0x80)) {
        M[N.leaving_level] = M[N.monitor_animation] = 0xFF;
        M[N.effect_request_1] = 0x19; M[N.effect_request_2] = 0x1A; M[N.frame_count] = 0;
      }
      M[N.monitor_animation]++;
      picture(M[N.monitor_animation] < 4 ? M[N.monitor_animation] + 0xBB : 0xBF);
      return;
    }
    M[N.monitor_animation]++;
    let p = 0;
    if (M[N.monitor_animation] >= 4) {
      M[N.monitor_animation] = 0;
      if (M[N.facing] === 4 && M[N.monitor_moving] && --M[N.stop_delay] & 0x80) {
        M[N.motion_monitor_motor] = 2; M[N.effect_request_3] = 0x1D; M[N.monitor_moving] = 0; M[N.icon_wanted] = 0;
      }
    }
    if (M[N.monitor_moving]) { M[N.picture_index] = 4 * M[N.facing] + M[N.monitor_animation]; p = M[N.monitor_pictures + M[N.picture_index]]; }
    picture(p);
    P.draw_dome_icon(p);
  };
  P.animate_explosion = () => {
    const a = ++M[N.monitor_animation] & 255;
    if (a === 2) { M[N.effect_request_1] = 0; M[N.effect_request_2] = 1; M[N.effect_request_3] = 2; }
    if (a < 0x0C) { io.vicWrite(0x27, M[N.explosion_colours + a]); picture(a + 0x59); return; }
    if (!(M[N.leaving_level] & 0x80)) { M[N.leaving_level] = M[N.next_city_flag] = 0xFF; M[N.frame_count] = 0; }
    picture(0x25);
  };
  P.animate_lid = () => {
    if (!(M[N.lid_opening] & 0x80) || !(--M[N.lid_picture_delay] & 0x80)) return;
    M[N.lid_picture_delay] = 0;
    M[N.lid_picture]++;                            // from $FF to the first
    if (M[N.lid_picture] < M[N.lid_pictures]) M[N.lid_or_probe_picture] = M[N.lid_picture] + 0x0A; else P.lid_open();
  };
  P.lid_open = () => {
    M[N.lid_opening] = M[N.lid_x] = M[N.lid_x_high] = 0; M[N.lid_y] = 0xD0;
    M[N.opening_queue + M[N.queue_tail]] = 0xFF;
  };
  P.animate_objects = () => {
    if (--M[N.robot_flicker] & 0x80) M[N.robot_flicker] = 7;
    for (let x = 15; x >= 0; x--) {
      P.animate_object(x);
      if (!M[N.object_captured + x]) continue;
      const c = M[N.object_colour + x] = M[N.robot_flicker_colours + M[N.robot_flicker]];
      if (M[N.robot_locked] & 0x80) io.vicWrite(0x27, c);
    }
  };
  // the first pictures once, then the rest round and round, or to and fro
  P.animate_object = x => {
    const T = N.object_type + x, p = N.object_picture + x, y = M[T];
    if (y < 2 || !(--M[N.object_animation_delay + x] & 0x80)) return;
    const loop = M[N.type_loop_picture + y], rate = M[N.type_animation_rate + y];
    M[N.object_animation_delay + x] = M[p] < loop ? 1 : rate & 0x7F;
    if (M[p] === loop) { M[N.object_animation_step + x] = 1; M[p]++; }
    else if (M[p] !== M[N.type_last_picture + y]) M[p] += M[N.object_animation_step + x];
    else if (rate & 0x80) { M[N.object_animation_step + x] = 0xFF; M[p]--; }
    else if (y < 4) { M[T] = 0; M[N.object_trap + x] = 0; M[N.object_animation_step + x] = 1; M[N.object_y + x] = M[N.parked_heights + x]; return; }
    else M[p] = loop;
    if (y < 4) M[N.object_colour + x] = M[N.explosion_colours + (M[p] - 0x59 & 255)];
  };
  // the five rows in the middle of the Monitor's own sprite: a spiral, a letter or a cost
  P.draw_dome_icon = p => {
    M[N.icon_pointer] = M[N.icon_addresses_low + p]; M[N.icon_pointer_high] = M[N.icon_addresses_high + p];
    const S = N.icon_state;
    if (!M[S] || ++M[N.icon_step] >= 4) {
      M[N.icon_step] = 0;
      if (M[S] === 1) M[S] = 0; else if (M[S] === 2) M[S] = 3;
      const want = M[N.icon_wanted];
      if (M[S] !== want) {
        if (!want) { if (M[S] >= 3) M[S] = 1; }
        else if (!M[S]) M[S] = 2;
        else if (M[S] >= 3) M[S] = want;
      }
    }
    let k = M[S];
    if (k >= 7) {
      if (--M[N.icon_flip_delay] & 0x80) { M[N.icon_flip_delay] = 0x0E; M[N.icon_flip] ^= 0xFF; }
      if (!(M[N.icon_flip] & 0x80)) k = M[N.icon_cost] + 9;
    }
    let x = M[N.icon_offsets + M[N.icon_sequences + (4 * k + M[N.icon_step] & 255)]];
    const to = P.word(N.icon_pointer);
    for (let i = 0; i < 5; i++) M[to + 3 * i] = M[N.icon_shapes + x++];
    M[N.icon_rows_left] = 0xFF;
  };
  P.half = half;
};
})(typeof window !== 'undefined' ? window : globalThis);
