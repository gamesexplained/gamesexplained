// The main loop (main_loop, $C000), one pass a frame: the pause keys, this pass's share of the
// hit tests and the time bar (play_pass, which ends waiting for raster line $D8), the scroll and
// everything that sits on the landscape, then on four passes of five the dropping and the pigeon's
// up and down, on the fifth its wing beat and the left-right control.
(function (root) {
'use strict';
const G = root.PPGroups = root.PPGroups || {};
G.main = function (P) {
  const M = P.M;
  const io = P.io;
  const vic = (r, v) => io.vicWrite(r, v & 255);
  const vr = r => io.vicRead(r);
  const sid = (r, v) => io.sidWrite(r, v & 255);

  P.CHECKPOINTS.push(0xC000);
  P.WAITS.push(0xC7A6);

  // main_loop ($C000): one pass. Returns where the pass jumps: $C000 for the next, or another part
  // of the game (a death that ends the game, a finished level).
  P.main_loop = function* () {
    yield { cp: 0xC000 };
    if (P.opts.repaired) P.ingame_tune();
    yield* P.pause_check();
    const r = yield* P.play_pass();
    if (r) return r;
    const d = M[0x17BB];
    if (d === 1) P.scroll_right();
    else if (d === 2) P.scroll_left();
    else P.short_delay();
    return P.every_fifth_pass();
  };

  // pause_check ($9C75), Cosmi's: a key in matrix column 5 (all rows driven but row 6) pauses;
  // the flag at $0800 stops the interrupt's work; a key in column 6 goes on
  P.pause_check = function* () {
    M[0x0800] = 1;
    io.ciaWrite(0, 0x40);
    if (io.ciaRead(1) & 0x20) return;
    M[0x0800] = 0;
    for (;;) {
      io.ciaWrite(0, 0x40);
      if (!(io.ciaRead(1) & 0x40)) break;
      yield;
    }
    M[0x0800] = 1;
  };

  // play_pass ($C799) through toggle_crash_pass ($C956) and crash_or_checks ($C935): on one pass
  // of two the car crashes, on the other the checks, which alternate in turn; each ends waiting
  // for line $D8. Returns a part to jump to, or nothing to go on with the pass.
  P.play_pass = function* () {
    let x = (M[0xC955] + 1) & 255;
    if (x >= 2) x = 0;
    M[0xC955] = x;
    if (x === 1) {
      P.crash_cars();
      yield* P.wait_raster_D8();
      return null;
    }
    return yield* P.alternate_checks();
  };
  P.wait_raster_D8 = function* () { yield { wait: 0xD8 }; };

  // alternate_checks ($C9A8)
  P.alternate_checks = function* () {
    let x = (M[0xC9A7] + 1) & 255;
    if (x < 2) return yield* P.collision_pass({ x });
    M[0xC9A7] = 0;
    P.dropping_hits_cars();
    return yield* P.check_nest_built();
  };

  // The hit tests read the places and frames the play interrupt moves, and the interrupt may come
  // between them: each such read goes through P.irqByte (R), once for each of the game's reads.
  const R = a => P.irqByte(a);
  // a byte's place between two bounds: the byte read once, as LDA then two CMPs read it
  const inside = (a, lo, hi) => { const v = R(a); return v >= lo && v < hi; };
  // (v - off) < t <= (v - off + span), in 8 bits: the SBC, CMP, ADC, CMP of every test, which
  // reads t twice
  const near = (v, off, span, t) => { const a = (v - off) & 255; if (a >= R(t)) return false; return ((a + span) & 255) >= R(t); };

  // dropping_hits_cars ($C7A7): the ground row drawn, then a falling dropping (frame $B9) in a
  // car's box scores 20; a hit on the left car skips the right
  P.dropping_hits_cars = function () {
    P.draw_ground_row();
    let hit = false;
    if (R(0x1787) === 0xB9 && R(0x17AE) === R(0x1788) && R(0x17AB) === 0xA6 && near(R(0x1785), 5, 0x1E, 0x17A7)) {
      const y = R(0x1786);
      if (y >= 0xB9 && y < 0xC8) { M[0x562D] = 1; hit = true; }
    }
    if (!hit && R(0x1787) === 0xB9 && R(0x17B0) === R(0x1788) && R(0x17AC) === 0xA4 && near(R(0x1785), 0x23, 0x1E, 0x17A8)) {
      const y = R(0x1786);
      if (y >= 0xB9 && y < 0xC8) { M[0x562F] = 1; hit = true; }
    }
    if (hit) {
      M[0x1787] = 0xCE;
      M[0x17C1] = (M[0x17C1] + 1) & 255;
      P.add_ten_points(); P.add_ten_points();
    }
    P.dropping_hits_cat();
  };
  // dropping_hits_cat ($C873): 50 points, and the cat tumbles (frames $E7-$EC)
  P.dropping_hits_cat = function () {
    if (R(0x1787) === 0xB9 && R(0x1788) === R(0x17A4) && near(R(0x1785), 0x0A, 0x14, 0x17A2) &&
        near(R(0x1786), 0x0A, 0x14, 0x17A5) && R(0x17A3) < 0xD2) {
      M[0x5632] = 1;
      M[0x17A3] = 0;
      M[0x17C1] = (M[0x17C1] + 1) & 255;
      M[0x1787] = 0xCE;
      M[0x17A3] = 0xE7;
      for (let y = 0; y < 5; y++) P.add_ten_points();
    }
    P.dropping_hits_rival();
  };
  // dropping_hits_rival ($C8E1): any dropping frame but $FE, the carried twig's $D5 too, hits the
  // rival for 10 points; it flies off upwards (update_hit_things). The LDA #$ED and LDA $17B7
  // before the hit flag is set are dead.
  P.dropping_hits_rival = function () {
    if (R(0x1787) === 0xFE || M[0x5633] !== 0) return;
    if (R(0x178C) !== R(0x1788)) return;
    if (!near(R(0x1785), 0x0A, 0x14, 0x1789) || !near(R(0x1786), 0x0A, 0x14, 0x178A)) return;
    M[0x1787] = 0xCE;
    M[0x17C1] = (M[0x17C1] + 1) & 255;
    R(0x17B7);
    M[0x5633] = 1;
    P.add_ten_points();
  };

  // check_nest_built ($6260): the nest finished ends the level, with a long warble on voices 1
  // and 2 and 1,000 points; otherwise the raster wait
  P.check_nest_built = function* () {
    if (M[0x40C9] !== 0x51) { yield* P.wait_raster_D8(); return null; }
    M[0x40BB] = 0x46; M[0x40C9] = 0x47;
    M[0x562C] = (M[0x562C] + 1) & 255;
    P.set_level();
    vic(0x01, 0x89);
    for (let x = 0; x < 256; x++) {
      for (let y = 0; y < 256; y++) {
        const yy = (0 - y) & 255;
        sid(0x04, 0); sid(0x0B, 0);
        sid(0x01, x); sid(0x08, yy);
        sid(0x05, 2); sid(0x0C, 2);
        sid(0x04, 0x11); sid(0x0B, 0x11);
      }
      yield { cp: 0x62A5 };
    }
    return P.score_level();
  };
  P.CHECKPOINTS.push(0x62A5);

  // collision_pass ($C9BB), entered with checks_toggle's new value in X: the birds, then what
  // kills: the planes (the first pair's left plane flying right is tested with a wider box), the
  // balloons, the walker, the cat and the cars, each tested with the pigeon's line
  P.collision_pass = function* (r) {
    M[0xC9A7] = r.x;
    P.pigeon_hits_birds();
    M[0x5640] = 0;
    const py = vr(0x01);
    if (!R(0x1781) && R(0x177B) === 0x98 && inside(0x1773, 0x8C, 0xCD) && near(py, 5, 0x0A, 0x1774)) P.start_dying();
    // collide_rest ($C9FC)
    if (!R(0x1783) && R(0x177D) === 0x98 && inside(0x1777, 0x87, 0xC8) && near(py, 5, 0x0A, 0x1778)) P.start_dying();
    if (!R(0x1781) && R(0x177C) === 0x9C && inside(0x1773, 0x87, 0xC8) && near(py, 5, 0x0A, 0x1774)) P.start_dying();
    if (!R(0x1783) && R(0x177E) === 0x9C && inside(0x1777, 0x87, 0xC8) && near(py, 5, 0x0A, 0x1778)) P.start_dying();
    if (R(0x177D) === 0xC5 && !R(0x1783) && inside(0x1777, 0xA2, 0xB6) && near(py, 7, 0x0E, 0x1778)) P.start_dying();
    if (R(0x177E) === 0xC5 && !R(0x1784) && inside(0x1779, 0xA2, 0xB6) && near(py, 7, 0x0E, 0x177A)) P.start_dying();
    if (R(0x17B7) !== 0xFE && !R(0x17B8) && inside(0x17B6, 0x9E, 0xBA) && near(py, 0x0A, 0x14, 0x17B9)) P.start_dying();
    if (R(0x17A3) < 0xC8 && !R(0x17A4) && inside(0x17A2, 0x9E, 0xBA) && near(py, 0x0A, 0x14, 0x17A5)) P.start_dying();
    if (R(0x17AA) < 0xC8 && !R(0x17AE) && inside(0x17A6, 0x6E, 0xB0) && py >= 0xBA) P.start_dying();
    if (R(0x17AC) < 0xC8 && !R(0x17B0) && inside(0x17A8, 0x64, 0xA0) && py >= 0xBA) P.start_dying();
    return yield* P.step_time_bar();
  };
  P.start_dying = function () { M[0x5640] = 1; };

  // pigeon_hits_birds ($C966): a bird (frame below $CA) in the box round the pigeon is knocked
  // down: its hit flag set and its frame $D6
  P.pigeon_hits_birds = function () {
    const py = vr(0x01);
    for (let x = 0; x < 4; x++) {
      const y = M[0x5638 + x];
      if (R(0x1771 + y) >= 0xCA) continue;
      const a = (py - 0x0A) & 255;
      if (a >= M[0x563C + x]) continue;
      if (((a + 0x14) & 255) < M[0x563C + x]) continue;
      if (R(0x1772 + y) !== 0) continue;
      if (!inside(0x1770 + y, 0xA2, 0xB6)) continue;
      M[0x5634 + x] = 1;
      M[0x1771 + y] = 0xD6;
    }
  };

  // step_time_bar ($CB79): a step every 30 calls; empty, the pigeon dies. Then a death or the wait
  P.step_time_bar = function* () {
    M[0x5642] = (M[0x5642] + 1) & 255;
    if (M[0x5642] >= 0x1E) {
      M[0x5642] = 0;
      let x = 0x21;
      for (;;) {
        const a = M[0x042E + x];
        if (a !== 0xCB) {
          const v = (a + 1) & 255;
          M[0x042E + x] = v;
          if (v < 0xCB) break;
        }
        x--;
        if (x === 0) { P.start_dying(); break; }
      }
    }
    if (M[0x5640] !== 1) { yield* P.wait_raster_D8(); return null; }
    return yield* P.pigeon_dies();
  };

  // short_delay ($C60F): 36 turns of an empty loop
  P.short_delay = function () {};

  // the scroll: scroll_right ($C011) flying left, scroll_left ($C093) flying right
  P.scroll_right = function () {
    P.shift_sprites_right();
    let a = (M[0x17BA] + M[0x17BC]) & 255;
    M[0x17BA] = a;
    if (a < 0x18) { P.short_delay(); return; }
    M[0x17BA] = (M[0x17BA] - 8) & 255;
    for (let x = 0xF1; x > 0; x--) {
      M[0x04EE + x] = M[0x04ED + x];
      M[0x05DE + x] = M[0x05DD + x];
      M[0x06CE + x] = M[0x06CD + x];
    }
    let p = (M[0x0341] | M[0x0342] << 8) - 14;
    M[0x0341] = p & 255;
    P.right_edge_back({ a: (p >> 8) & 255 });
    P.copy_map_column(M[0x0341] | M[0x0342] << 8, 0x04F0);
    P.finish_scroll_right();
  };
  P.scroll_left = function () {
    P.shift_sprites_left();
    const s = M[0x17BA] - M[0x17BC];
    M[0x17BA] = s & 255;
    if (s >= 0x10) return;
    M[0x17BA] = (M[0x17BA] + 8) & 255;
    for (let x = 0x0F; x < 256; x++) {
      M[0x04E0 + x] = M[0x04E1 + x];
      M[0x05D0 + x] = M[0x05D1 + x];
      M[0x06C0 + x] = M[0x06C1 + x];
    }
    const p = (M[0x0341] | M[0x0342] << 8) + 14;
    M[0x0341] = p & 255; M[0x0342] = (p >> 8) & 255;
    P.right_edge_on();
    P.copy_map_column(M[0x0343] | M[0x0344] << 8, 0x0516);
    P.finish_scroll_left();
  };
  // the copy of one map column down the screen, with the zero-page pointers it leaves
  P.copy_map_column = function (src, dst) {
    for (let x = 0; x < 14; x++) {
      M[dst] = M[src];
      src = (src + 1) & 0xFFFF; dst = (dst + 0x28) & 0xFFFF;
    }
    M[0xFA] = src & 255; M[0xFB] = src >> 8; M[0xFC] = dst & 255; M[0xFD] = dst >> 8;
  };
  P.finish_scroll_right = function () {
    P.ground_back();
    P.draw_ground_row();
    M[0x0770] = M[0x0794]; M[0x0798] = M[0x07BC]; M[0x0720] = M[0x0744];
  };
  P.finish_scroll_left = function () {
    P.ground_on();
    P.draw_ground_row();
    M[0x0797] = M[0x0773]; M[0x07BF] = M[0x079B]; M[0x0747] = M[0x0723];
  };

  // draw_ground_row ($C6AE): 39 characters of the twig buffer at $A000 + ground_offset to row 21
  P.draw_ground_row = function () {
    const p = (0xA000 + (M[0x17CF] | M[0x17D0] << 8)) & 0xFFFF;
    M[0xFA] = p & 255; M[0xFB] = p >> 8;
    for (let y = 0; y < 0x27; y++) M[0x0748 + y] = M[(p + y) & 0xFFFF];
  };
  P.ground_back = function () {
    P.wrap_map_start();
    const v = ((M[0x17CF] | M[0x17D0] << 8) - 1) & 0xFFFF;
    M[0x17CF] = v & 255; M[0x17D0] = v >> 8;
  };
  P.ground_on = function () {
    P.wrap_map_end();
    const v = ((M[0x17CF] | M[0x17D0] << 8) + 1) & 0xFFFF;
    M[0x17CF] = v & 255; M[0x17D0] = v >> 8;
  };
  P.wrap_map_end = function () {
    if (M[0x0342] >= 0x56 && M[0x0341] === 0x0A) {
      M[0x0342] = 0x40; M[0x0341] = 0x0E;
      M[0x17D0] = 0; M[0x17CF] = 0;
      return;
    }
    if (M[0x0344] >= 0x56 && M[0x0343] === 0x0A) { M[0x0344] = 0x40; M[0x0343] = 0x0E; }
  };
  P.wrap_map_start = function () {
    if (M[0x0342] === 0x40 && M[0x0341] === 0) {
      M[0x0342] = 0x55; M[0x0341] = 0xFC;
      M[0x17D0] = 1; M[0x17CF] = 0x93;
      return;
    }
    if (M[0x0344] === 0x40 && M[0x0343] === 0) { M[0x0344] = 0x55; M[0x0343] = 0xFC; }
  };
  P.right_edge_on = function () {
    const p = (M[0x0343] | M[0x0344] << 8) + 14;
    M[0x0343] = p & 255; M[0x0344] = (p >> 8) & 255;
  };
  P.right_edge_back = function (r) {
    M[0x0342] = r.a;
    const p = (M[0x0343] | M[0x0344] << 8) - 14;
    M[0x0343] = p & 255; M[0x0344] = (p >> 8) & 255;
  };

  // shift_sprites_right ($C20A) and its parts: everything on the landscape right by the speed,
  // the clouds and the scenery by half of it, rounded up
  const speed = () => M[0x17BC];
  const add = (lo, hi, v) => P.addx(lo, hi, v);
  const sub = (lo, hi, v) => P.subx(lo, hi, v);
  P.shift_sprites_right = function () {
    const s = speed();
    if (M[0x1771] !== 0xFE) add(0x1770, 0x1772, s);
    if (M[0x178E] !== 0xFE) add(0x178D, 0x178F, s);
    if (M[0x1791] !== 0xFE) add(0x1790, 0x1792, s);
    if (M[0x17A0] !== 0xFE) add(0x179F, 0x17A1, s);
    if (M[0x17AA] !== 0xFE) { add(0x17A6, 0x17AE, s); add(0x17A7, 0x17AF, s); }
    if (M[0x17AC] !== 0xFE) { add(0x17A8, 0x17B0, s); add(0x17A9, 0x17B1, s); }
    if (M[0x17A3] !== 0xFE) add(0x17A2, 0x17A4, s);
    if (M[0x17B7] !== 0xFE) add(0x17B6, 0x17B8, s);
    if (M[0x1787] !== 0xFE) add(0x1785, 0x1788, s);
    if (M[0x178B] !== 0xFE) add(0x1789, 0x178C, s);
    if (M[0x177B] === 0x98 || M[0x177C] === 0x9C) { add(0x1773, 0x1781, s); add(0x1775, 0x1782, s); }
    if (M[0x177D] === 0x98 || M[0x177D] === 0xC5 || M[0x177E] === 0x9C || M[0x177E] === 0xC5) {
      add(0x1777, 0x1783, s); add(0x1779, 0x1784, s);
    }
    P.shift_clouds_right();
  };
  // half the speed, with the bit the LSR shifts out added in by the ADC
  const halfUp = () => (speed() >> 1) + (speed() & 1);
  P.shift_clouds_right = function () {
    const h = halfUp();
    if (M[0x177B] === 0xA0 || M[0x177B] === 0xA2) { add(0x1773, 0x1781, h); add(0x1775, 0x1782, h); }
    if (M[0x177D] === 0xA0 || M[0x177D] === 0xA2) { add(0x1777, 0x1783, h); add(0x1779, 0x1784, h); }
    if (M[0x1797] !== 0xFE) for (let y = 0; y < 4; y++) add(0x1793 + y, 0x179B + y, h);
  };
  P.shift_sprites_left = function () {
    const s = speed();
    // the band-0 bird at $1770 is tested by the first sky pair's frame, $177B, not its own
    if (M[0x177B] !== 0xFE) sub(0x1770, 0x1772, s);
    if (M[0x178E] !== 0xFE) sub(0x178D, 0x178F, s);
    if (M[0x1791] !== 0xFE) sub(0x1790, 0x1792, s);
    if (M[0x17A0] !== 0xFE) sub(0x179F, 0x17A1, s);
    if (M[0x17A3] !== 0xFE) sub(0x17A2, 0x17A4, s);
    if (M[0x17B7] !== 0xFE) sub(0x17B6, 0x17B8, s);
    if (M[0x17AA] !== 0xFE) { sub(0x17A6, 0x17AE, s); sub(0x17A7, 0x17AF, s); }
    if (M[0x17AC] !== 0xFE) { sub(0x17A8, 0x17B0, s); sub(0x17A9, 0x17B1, s); }
    if (M[0x1787] !== 0xFE) sub(0x1785, 0x1788, s);
    if (M[0x178B] !== 0xFE) sub(0x1789, 0x178C, s);
    if (M[0x177B] === 0x98 || M[0x177C] === 0x9C) { sub(0x1773, 0x1781, s); sub(0x1775, 0x1782, s); }
    if (M[0x177D] === 0x98 || M[0x177E] === 0x9C) { sub(0x1777, 0x1783, s); sub(0x1779, 0x1784, s); }
    else {
      if (M[0x177E] === 0xC5) sub(0x1779, 0x1784, s);
      if (M[0x177D] === 0xC5) sub(0x1777, 0x1783, s);
    }
    P.shift_clouds_left();
  };
  // shift_clouds_left ($C55D): SBC of half the speed with the carry the LSR left, so an even
  // speed takes one more
  P.shift_clouds_left = function () {
    const s = speed();
    const h = s >> 1, c = s & 1;
    const take = (lo, hi) => {
      const d = M[lo] - h - (1 - c);
      M[lo] = d & 255;
      M[hi] = (M[hi] - (d < 0 ? 1 : 0)) & 1;
    };
    if (M[0x177B] === 0xA0 || M[0x177B] === 0xA2) { M[0x17BD] = h; take(0x1773, 0x1781); M[0x17BD] = h; take(0x1775, 0x1782); }
    if (M[0x177D] === 0xA0 || M[0x177D] === 0xA2) { M[0x17BD] = h; take(0x1777, 0x1783); M[0x17BD] = h; take(0x1779, 0x1784); }
    if (M[0x1797] !== 0xFE) for (let y = 0; y < 4; y++) { M[0x17BD] = h; take(0x1793 + y, 0x179B + y); }
  };

  // every_fifth_pass ($C119): drop_or_move on four passes of five, animate_pigeon on the fifth
  P.every_fifth_pass = function () {
    const x = (M[0x17BE] + 1) & 255;
    M[0x17BE] = x;
    if (x < 5) { P.update_dropping(); return 0xC000; }
    M[0x17BE] = 0;
    P.animate_pigeon();
    return 0xC000;
  };

  // animate_pigeon ($1388): the wing beat and the turns, then left_right_control
  P.animate_pigeon = function () {
    const f = () => M[0x07F8];
    const setf = v => { M[0x07F8] = v & 255; };
    const s = M[0x17BF];
    if (s === 0) { setf(f() - 1); if (f() === 0x7F) setf(0x85); }
    else if (s === 2) { setf(f() - 1); if (f() === 0x88) setf(0x8E); }
    else if (s === 1) { setf(f() - 1); if (f() === 0x91) setf(0x97); }
    else if (s === 3) { setf(f() - 1); if (f() === 0x85) M[0x17BF] = 0; }
    else if (s === 4) { setf(f() + 1); if (f() === 0x92) M[0x17BF] = 1; }
    else if (s === 5) { setf(f() - 1); if (f() === 0x8E) { setf(0x80); M[0x17BF] = 0; } }
    else if (s === 6) { setf(f() + 1); if (f() === 0x89) M[0x17BF] = 2; }
    else {
      // any other state goes round the state 5 test until the frame reaches $8E
      for (;;) { setf(f() - 1); if (f() === 0x8E) { setf(0x80); M[0x17BF] = 0; break; } }
    }
    const t = M[0x17BF], d = M[0x17BB];
    if (t === 0) {
      if (d === 2) { setf(0x86); M[0x17BF] = 6; }
      else if (d === 1) { setf(0x8F); M[0x17BF] = 4; }
    } else if (t === 2) {
      if (d !== 2) { setf(0x88); M[0x17BF] = 3; }
    } else if (t === 1) {
      if (d !== 1) { setf(0x91); M[0x17BF] = 5; }
    }
    P.left_right_control();
  };

  // left_right_control ($C168), on the key code read_controls left in $CB
  P.left_right_control = function () {
    if (M[0x17BC] === 0) M[0x17BB] = 0;
    const k = P.irqByte(0xCB);
    const step = want => {
      if (M[0x17BB] === want) { M[0x17BC] = (M[0x17BC] + 1) & 255; if (M[0x17BC] === 9) M[0x17BC] = 8; }
      else { M[0x17BC] = (M[0x17BC] - 1) & 255; if (M[0x17BC] === 0xFF) M[0x17BC] = 0; }
      if (M[0x17BB] === 0) { M[0x17BB] = want; M[0x17BC] = 1; }
    };
    if (k === 0x0C) step(1);
    else if (k === 0x17) step(2);
  };

  // update_dropping ($14FD): fire or a key in column 4 (all rows driven but row 1) lets one go;
  // it falls 4 lines a pass, splats at $CD, and the splat runs to $D4; then the pigeon's up and
  // down (move_pigeon_up_down, $1485)
  P.update_dropping = function () {
    io.ciaWrite(0, 0xFF);
    const s = M[0x17C1];
    if (s === 0) {
      io.ciaWrite(0, 0x02);
      let fire = !(io.ciaRead(1) & 0x10);
      if (!fire) { io.ciaWrite(0, 0xFF); fire = !(io.ciaRead(0) & 0x10); }
      if (fire) { P.start_dropping(); M[0x17C1] = 1; }
    } else if (s === 1) {
      M[0x1786] = (M[0x1786] + 4) & 255;
      if (M[0x1786] >= 0xCD) { M[0x17C1] = 2; M[0x1787] = 0xCE; }
    } else {
      M[0x1787] = (M[0x1787] + 1) & 255;
      if (M[0x1787] >= 0xD5) { M[0x1787] = 0xFE; M[0x17C1] = 0; }
    }
    M[0x17C0] = 0;
    P.move_pigeon_up_down();
  };
  // start_dropping ($5654) and place_dropping ($152A)
  P.start_dropping = function () {
    M[0x5622] = 1;
    M[0x1785] = vr(0x00);
    M[0x1788] = 0;
    M[0x1786] = vr(0x01);
    M[0x1787] = 0xB9;
  };
  // move_pigeon_up_down ($1485): D and the stick up, X and the stick down, 2 lines, $3C to $DB
  P.move_pigeon_up_down = function () {
    io.ciaWrite(0, 0x04);
    if (!(io.ciaRead(1) & 0x80)) P.pigeon_down();
    if (!(io.ciaRead(1) & 0x04)) P.pigeon_up();
    io.ciaWrite(0, 0xFF);
    if (!(io.ciaRead(0) & 0x01)) P.pigeon_up();
    if (!(io.ciaRead(0) & 0x02)) P.pigeon_down();
  };
  P.pigeon_up = function () {
    vic(0x01, vr(0x01) - 2);
    if (vr(0x01) < 0x3C) vic(0x01, vr(0x01) + 2);
  };
  P.pigeon_down = function () {
    vic(0x01, vr(0x01) + 2);
    if (vr(0x01) >= 0xDC) vic(0x01, vr(0x01) - 2);
  };

  // crash_cars ($5BC1): each car's crash, a step when hit_step is 1; then its sound and
  // update_hit_things
  P.crash_cars = function () {
    const car = (hit, step, f1, f2, start, away, normal) => {
      if (!M[hit] || M[0x5D0F] !== 1) return;
      const a = M[f1];
      const set = x => { M[f1] = x; M[f2] = x + 1; M[step] = 0; };
      if (a === normal) set(start[0]);
      else if (a === start[0]) set(start[1]);
      else if (a === start[1]) set(0xE1);
      else if (a === 0xE1) { M[f2] = 0xFE; M[f1] = 0xF5; }
      else {
        M[step] = (M[step] + 1) & 255;
        if (M[step] < 0x0F) { let x = (M[f1] + 1) & 255; if (x >= 0xF6) x = 0xF3; M[f1] = x; }
        else { M[hit] = 0; away(); M[f1] = normal; M[f2] = normal === 0xA7 ? 0xA6 : 0xA5; }
      }
    };
    car(0x562D, 0x562E, 0x17AA, 0x17AB, [0xE3, 0xE5], P.left_car_away, 0xA7);
    car(0x562F, 0x5630, 0x17AC, 0x17AD, [0xDD, 0xDF], P.right_car_away, 0xA4);
    if (M[0x562D] === 1) { P.crash_tone({ x: M[0x17AA] }); P.crash_noise({ x: M[0x562E] }); }
    if (M[0x562F] === 1) { P.crash_tone({ x: M[0x17AC] }); P.crash_noise({ x: M[0x5630] }); }
    P.update_hit_things();
  };
  P.left_car_away = function () { M[0x17AE] = 1; M[0x17AF] = 1; M[0x17A6] = 0x64; M[0x17A7] = 0x94; };
  P.right_car_away = function () { M[0x17B0] = 1; M[0x17B1] = 1; M[0x17A8] = 0x64; M[0x17A9] = 0x94; };
  P.crash_tone = function (r) { sid(0x12, 0); sid(0x0F, r.x); sid(0x13, 0x01); sid(0x12, 0x21); };
  P.crash_noise = function (r) { sid(0x12, 0); sid(0x0F, r.x); sid(0x13, 0x14); sid(0x12, 0x81); };

  // update_hit_things ($5D10): the cat's 50, the rival flying off, the birds falling
  P.update_hit_things = function () {
    let x = (M[0x5D0F] + 1) & 255;
    if (x >= 4) x = 0;
    M[0x5D0F] = x;
    if (M[0x5632] && !M[0x5D0F]) {
      let f = (R(0x17A3) + 1) & 255;
      if (f >= 0xED) {
        f = 0xBA;
        M[0x17A3] = f;
        M[0x5632] = 0; M[0x17A2] = 0xAC; M[0x17A4] = 1;
      }
      M[0x17A3] = f;
      sid(0x12, 0);
      sid(0x15, f);
      sid(0x13, 0x11);
      sid(0x12, 0x11);
    }
    if (M[0x5633]) {
      const y = (R(0x178A) - 2) & 255;
      M[0x178A] = y;
      if (y < 0x0A) M[0x5633] = 0;
      sid(0x04, 0); sid(0x01, y); sid(0x05, 0x01); sid(0x04, 0x11);
    }
    if (!M[0x5D0F]) {
      for (let x = 0; x < 4; x++) {
        const y = M[0x5638 + x];
        if (M[0x5634 + x] !== 1) continue;
        sid(0x12, 0);
        let a = (R(0x1771 + y) + 1) & 255;
        if (a >= 0xDC) {
          M[0x1770 + y] = a;
          M[0x1772 + y] = 1;
          P.bird_points({ a: 0, x });
          a = 0xC8;
        }
        M[0x1771 + y] = a;
        P.bird_fall_tone({ a, x });
        sid(0x13, 0x60);
        sid(0x12, 0x81);
      }
    }
    P.give_extra_life();
  };
  // bird_points ($5DC8): 10 points, the bird's hit flag from A
  P.bird_points = function (r) { P.add_ten_points(); M[0x5634 + r.x] = r.a; };
  // bird_fall_tone ($5DD9): voice 3's pitch from $0064 + A, in the stack page; it keeps A and X
  // in $FA and $FB as it goes
  P.bird_fall_tone = function (r) {
    M[0xFA] = r.a; M[0xFB] = r.x;
    sid(0x0F, M[(0x64 + r.a) & 0xFFFF]);
  };
  // give_extra_life ($5DE9): a life, and a tone rising on all three voices to $6E
  P.give_extra_life = function () {
    let a = M[0x5652];
    if (a === 1) { M[0x5652] = 2; M[0x0415] = (M[0x0415] + 1) & 255; M[0x5653] = 0; a = 0; }
    if (a !== 2) return;
    sid(0x04, 0); sid(0x0B, 0); sid(0x12, 0);
    const s = M[0x5653];
    sid(0x01, s); sid(0x08, s); sid(0x0F, s);
    sid(0x05, 0x20); sid(0x0C, 0x20); sid(0x13, 0x20);
    sid(0x04, 0x11); sid(0x0B, 0x11); sid(0x12, 0x11);
    M[0x5653] = (s + 1) & 255;
    if (M[0x5653] >= 0x6E) M[0x5652] = 0;
  };
  // add_ten_points ($5B97) and add_score_digit ($5E3E)
  P.add_ten_points = function () {
    const before = M[0x0408];
    P.add_score_digit();
    if (before !== M[0x0408]) M[0x5652] = 1;
  };
  P.add_score_digit = function () {
    for (let x = 4; x >= 0; x--) {
      const v = (M[0x0407 + x] + 1) & 255;
      M[0x0407 + x] = v;
      if (v < 0x3A) return;
      M[0x0407 + x] = 0x30;
    }
  };

  // score_level ($6478): 1,000 points and the next level (next_level, $62B5)
  P.score_level = function () {
    for (let y = 0; y < 100; y++) P.add_ten_points();
    return 0x62B5;
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
