/* power.js */
// Powerball's pages draw the play area from the game's own map and tiles, and play its sounds by
// running its own sound routines on the kit's 6502 (C64Cpu, from ../../lib/cpu6502.js) over the
// memory the listing records (C16.load), with TED served by the site's model of it, C16.io, which
// puts every write to the sound registers into a log. Pictures are drawn with the site's TED screen,
// C16.render, in the registers the game sets for the play area. index.html, how-it-works.html,
// discoveries.html, levels.html and graphics.html load it after those two; test_power.js beside the
// pages holds it to the game's own code: the map drawn here against the play screen the game draws,
// and the sounds against the game's writes in play.
//
//   Power.MAPS[n], Power.EVENTS[n]   where level n's map and events start (n from 1 to 9); n = 10 is
//                               what the game reads after level 9, the events and the code after them
//   Power.tile(L, b) -> [9 codes]  block b's tile, the characters of its three columns from the top
//                               (tile_ptr_lo and tile_ptr_hi, $11CA and $1202)
//   Power.level(L, n) -> { cols, rows: 12, at(c, r) }   level n's play area whole: 243 columns of the
//                               12 rows the map draws (screen rows 7 to 18), as draw_new_column and
//                               draw_column_rows put each block's tile on the screen
//   Power.events(L, n) -> [{ col, kind, arg }]   level n's objects, at the column of the screen
//                               where each starts: kind 1 a drop, 2 a missile, 3 a rising platform,
//                               4 a sinking platform, 5 a meanie; arg the drop's column or the
//                               meanie's row
//   Power.kind(code) -> 'solid' | 'chalice' | 'deadly' | 'empty'   what the ball makes of a character
//                               (classify_char)
//   Power.picture(L, grid, o) -> { w, h, px }   a grid of character codes ({ cols, rows, at(c, r) })
//                               drawn with the game's characters in the play area's colours: TED's
//                               multicolour mode with the background black, $D2 and $F7, and every
//                               cell's own colour $3E (fill_play_colours). o.from, o.cols: a window
//   Power.shapeChars(L, at, xs, ys, first) -> { code: [8 bytes] }   a picture of three columns of 24
//                               lines (ball_bitmap, meanie_gfx, explosion_gfx) as nine characters, moved
//                               xs multicolour pixels right and ys lines down in its box, as the ball
//                               moves in its nine; Power.withChars(L, defs) -> L with those shapes
//   Power.shape(L, at, cols, lines) -> picture   a moving thing's picture (ball_bitmap, meanie_gfx,
//                               missile_gfx, faller_gfx, platform_gfx), its bytes by columns of
//                               `lines` lines, drawn as characters from $C0 on over black
//   Power.draw(canvas, pic, s)  a picture onto a canvas, s times its size (each pixel s high and s wide)
//   Power.sound(L, voice, n) -> log   one sound in the kit-c16-sound format of site/lib/ted-sound.js:
//                               voice 1 effect 1 the bounce and 2 the beep, voice 2 effect 1 the
//                               jingle and 2 the noise; the effect started as the game starts it
//                               ($80 + n in voice1_effect or voice2_effect) and run_sound_effects
//                               ($10CD) run once a frame, as the top split runs it, until the effect
//                               ends. o.set: { address: value } stored first (noise_step, $24, for
//                               the noise). o.queue: several, [{ voice, n, set, at }], each started
//                               at frame at, or with no at the frame after the one before it ends,
//                               as play_noise_and_wait starts the second of two
//   Power.bounce(L, fire, n) -> [{ y, dy }]   the ball's height over n frames, bouncing on a floor
//                               of bricks: the game's own bounce_ball ($1692) run once a frame, as
//                               the main loop runs it, over a play screen with bricks ($55) along
//                               game row 14, and the ball then moved ball_dy lines, as move_ball
//                               moves it; fire(k) says whether fire is held at the k-th bounce
//                               (from 0); y is ball_row * 8 + ball_y_shift, in lines, down the screen
globalThis.Power = (function () {
  const FRAME = 35568, CLOCK = 1773447;
  // run_sound_effects' first instruction, in ticks from the frame's start: the top split's interrupt
  // at line 57, the KERNAL's way in and irq_handler's work before its call
  const AT = 6884;
  const RUN_SOUND = 0x10CD, VOICE = [0, 0x19, 0x1A];
  const MAPS = [0, 0x3100, 0x3244, 0x3388, 0x34CC, 0x3610, 0x3754, 0x3898, 0x39DC, 0x3B20, 0x3C64];
  const EVENTS = [0, 0x3C64, 0x3CB5, 0x3D06, 0x3D59, 0x3DAC, 0x3E00, 0x3E53, 0x3EA7, 0x3EFA, 0x3F4D];
  // The bytes of the BASIC ROM that block 255's tile points at ($A514), the only ROM the game reads:
  // BASIC 3.5, ROM 318006-01, as plus4emu 1.2.11 has it (p4_basic.rom, offset $2514)
  const ROM = { 0xA514: 0x79, 0xA515: 0xA8, 0xA516: 0xA5, 0xA517: 0x85, 0xA518: 0x62, 0xA519: 0xE8,
    0xA51A: 0xB0, 0xA51B: 0x04, 0xA51C: 0x10 };
  const PLAY_TED = { 0x06: 0x1B, 0x07: 0x98, 0x12: 0xC0, 0x13: 0x19, 0x14: 0x08, 0x15: 0x80, 0x16: 0xD2,
    0x17: 0xF7, 0x19: 0x00 };

  const rd = (L, a) => (a >= 0x8000 ? (ROM[a] !== undefined ? ROM[a] : 0) : L.ram[a & 0x3FFF]);
  function tile(L, b) {
    const p = L.ram[0x11CA + b] | L.ram[0x1202 + b] << 8, t = [];
    for (let i = 0; i < 9; i++) t.push(rd(L, (p + i) & 0xFFFF));
    return t;
  }
  // draw_column_rows writes tile byte i to the column (i / 3) of the block and the row that
  // band_row_offsets ($123A) gives for 2 - i % 3, in each of the four bands
  function level(L, n) {
    const cols = 243, rows = 12, g = new Uint8Array(cols * rows).fill(0x20);
    const offs = [0, 1, 2].map(x => L.ram[0x123A + x] / 40);
    for (let j = 0; j < 81; j++) for (let k = 0; k < 4; k++) {
      const t = tile(L, rd(L, MAPS[n] + 4 * j + k));
      for (let i = 0; i < 9; i++) g[(3 * k + offs[2 - i % 3]) * cols + 3 * j + Math.floor(i / 3)] = t[i];
    }
    return { cols, rows, at: (c, r) => g[r * cols + c], g };
  }
  // draw_new_column reads an event as each block column comes in at column 39: the first of the
  // block's three columns is the level's column level_cols + 39 when it is read
  function events(L, n) {
    const out = [];
    let p = EVENTS[n];
    for (let j = 0; j < 81; j++) {
      const e = rd(L, p);
      if (!(e & 0x80)) {
        const kind = e >= 1 && e <= 4 ? e : 5;
        const ev = { col: 3 * j, kind };
        if (kind === 1 || kind === 5) { ev.arg = rd(L, p + 1); p++; }
        out.push(ev);
      }
      p++;
    }
    return out;
  }
  const kind = c => (c >= 0x50 && c <= 0x60 ? 'solid' : c >= 0x61 && c <= 0x69 ? 'chalice' : c >= 0x6A && c <= 0x83 ? 'deadly' : 'empty');

  function picture(L, grid, o = {}) {
    const from = o.from || 0, cols = o.cols || grid.cols, rows = grid.rows;
    const w = cols * 8, h = rows * 8, px = new Uint8Array(w * h);
    const m = L.ram.slice(), ted = new Array(32).fill(0);
    for (const r in PLAY_TED) ted[r] = PLAY_TED[r];
    m.fill(0x3E, 0x0800, 0x0BE8);
    for (let x0 = 0; x0 < cols; x0 += 40) {
      m.fill(0x20, 0x0C00, 0x0FE8);
      const n = Math.min(40, cols - x0);
      for (let r = 0; r < rows; r++) for (let c = 0; c < n; c++) m[0x0C00 + 40 * (r % 25) + c] = grid.at(from + x0 + c, r);
      const p = C16.render(m, ted, { size: 0x4000 });
      for (let y = 0; y < Math.min(h, 200); y++) for (let x = 0; x < n * 8; x++) px[y * w + x0 * 8 + x] = p.px[y * 320 + x];
    }
    return { w, h, px };
  }
  // A picture of three columns of 24 lines (the ball's, the meanie's, the lost ball's), moved xs
  // multicolour pixels right (0 to 4) and ys lines down (0 to 7) inside its box as draw_ball and
  // move_ball move the ball's, as the nine characters' bytes, by columns: { [code]: [8 bytes] } for
  // codes from first (the ball's are $47 to $4F) over an empty background
  function shapeChars(L, at, xs = 0, ys = 0, first = 0x47) {
    const col = [0, 1, 2].map(c => Array.from({ length: 24 }, (_, l) => (l < ys ? 0 : L.ram[at + 24 * c + l - ys])));
    for (let s = 0; s < xs; s++) for (let l = 0; l < 24; l++) {
      let carry = 0;
      for (let c = 0; c < 3; c++) { const v = col[c][l]; col[c][l] = ((v >> 2) | carry << 6) & 0xFF; carry = v & 3; }
    }
    const out = {};
    for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) out[first + 3 * c + r] = col[c].slice(8 * r, 8 * r + 8);
    return out;
  }
  function shape(L, at, cols, lines) {
    const rows = Math.ceil(lines / 8), defs = {};
    for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
      const b = [];
      for (let k = 0; k < 8; k++) b.push(8 * r + k < lines ? L.ram[at + lines * c + 8 * r + k] : 0);
      defs[0xC0 + rows * c + r] = b;
    }
    return picture(withChars(L, defs), { cols, rows, at: (c, r) => 0xC0 + rows * c + r });
  }
  // L with some characters' shapes changed, for picture
  function withChars(L, defs) {
    const ram = L.ram.slice();
    for (const code in defs) ram.set(defs[code], 0x1800 + 8 * code);
    return { ram };
  }
  function draw(canvas, pic, s = 2) {
    canvas.width = pic.w * s; canvas.height = pic.h * s;
    const ctx = canvas.getContext('2d'), img = ctx.createImageData(pic.w * s, pic.h * s), d = img.data;
    const rgb = Array.from({ length: 128 }, (_, c) => C16.rgb(c));
    for (let y = 0; y < pic.h * s; y++) for (let x = 0; x < pic.w * s; x++) {
      const c = rgb[pic.px[Math.floor(y / s) * pic.w + Math.floor(x / s)] & 0x7F], o = 4 * (y * pic.w * s + x);
      d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }

  // One sound, from the game's own routines: the effect's start set as the game sets it, then
  // run_sound_effects once a frame until both voices are silent again
  function sound(L, voice, n, o = {}) {
    const m = L.ram.slice();
    const out = { format: 'kit-c16-sound', clock: CLOCK, frame: FRAME, start: 0, end: 0, writes: [] };
    let base = 0, c;
    const io = C16.io(m, { log: out.writes, now: () => base + 2 * c.cycles });
    c = new C64Cpu.CPU(m, { ramSize: 0x4000, ioPages: [0xFD, 0xFF], io });
    m[0xFF12] = 0xC0; m[0xFF11] = 0;
    const queue = (o.queue || [{ voice, n, set: o.set, at: 0 }]).slice();
    let f = 0, last = null;
    for (; f < 1000; f++) {
      while (queue.length) {
        const q = queue[0];
        if (q.at !== undefined ? q.at !== f : last && m[VOICE[last.voice]]) break;
        for (const a in q.set || {}) m[a] = q.set[a];
        m[VOICE[q.voice]] = 0x80 | q.n;
        last = queue.shift();
      }
      base = f * FRAME + AT; c.cycles = 0;
      c.call(RUN_SOUND, {}, { maxSteps: 1e5 });
      if (!queue.length && !m[VOICE[1]] && !m[VOICE[2]]) { f++; break; }
    }
    out.end = f * FRAME;
    return out;
  }

  // The ball bouncing on a floor, from the game's own collision and gravity
  const Z = { joy_dx: 0x02, joy_fire: 0x04, ball_col: 0x12, ball_row: 0x13, ball_x_shift: 0x15,
    ball_y_shift: 0x16, ball_dy: 0x1B, ball_dx: 0x1C, fall_gravity: 0x25, death_flag: 0x26,
    gravity_tick: 0x2A, big_bounce: 0x2B };
  const BOUNCE_BALL = 0x1692, ROW_LO = 0x23B0, ROW_HI = 0x2399;
  function bounce(L, fire, n) {
    const m = L.ram.slice();
    const c = new C64Cpu.CPU(m, { ramSize: 0x4000, ioPages: [0xFD, 0xFF], io: C16.io(m, {}) });
    // the play area empty but for a row of bricks under the ball, as clear_play_screen leaves it
    for (let r = 3; r <= 14; r++) {
      const a = L.ram[ROW_LO + r] | L.ram[ROW_HI + r] << 8;
      m.fill(r === 14 ? 0x55 : 0x20, a, a + 40);
    }
    // the ball falling onto it at 4 lines a frame, as it comes into a level
    Object.assign(m, { [Z.ball_col]: 10, [Z.ball_row]: 11, [Z.ball_y_shift]: 0, [Z.ball_dy]: 4,
      [Z.ball_dx]: 0, [Z.ball_x_shift]: 0, [Z.joy_dx]: 0, [Z.fall_gravity]: 0, [Z.gravity_tick]: 0,
      [Z.big_bounce]: 0, [Z.death_flag]: 0 });
    const out = [];
    let k = 0;
    for (let f = 0; f < n; f++) {
      m[Z.joy_fire] = fire(k) ? 8 : 0;
      const was = m[Z.ball_dy];
      c.call(BOUNCE_BALL, {}, { maxSteps: 1e4 });
      const dy = m[Z.ball_dy] << 24 >> 24;
      if (!(was & 0x80) && dy < 0) k++;
      let y = m[Z.ball_row] * 8 + m[Z.ball_y_shift];
      out.push({ y, dy });
      y += dy;
      m[Z.ball_row] = y >> 3; m[Z.ball_y_shift] = y & 7;
    }
    return out;
  }

  return { FRAME, CLOCK, MAPS, EVENTS, ROM, PLAY_TED, tile, level, events, kind, picture, shapeChars, withChars, shape, draw, sound, bounce };
})();
