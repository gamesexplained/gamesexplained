// The pages' demonstrations: the port (src/) run without a clock, on memory of the page's own, and
// drawn in views the game never gives. It runs in the browser and in node (../../test_lab.js), and
// refers to nothing but HunterPort, the port's groups and site/lib/c64.js (the colours).
//
//   const lab = HunterLab.create({ ram, random })
//     ram      the game's memory, from C64.load('listing.json') (copied)
//     random   () => 0 to 255, the noise voice's bytes; Math.random's by default
//   lab.level(n, { bonus, pilot, grow })
//                      level n (0 to 127), or bonus round n (0 to 7), set up by the game's own
//                      level_from; with grow, the city is left unbuilt, for lab.build()
//   lab.safe           true: the ship flies through bricks, and nothing destroys it
//   lab.build()        one step of the builders, as level_from makes lvl_prebuild of them
//   lab.frame()        one frame of play: the interrupt's four calls, and the main loop's routines
//                      as far as they have work. Returns 'over' once the level is won or the ship lost
//   lab.run(gen)       puts a routine that waits (a generator, core.js) in the main loop's place
//   lab.stick, lab.keys   the joystick, active low, and the keys held, [row line, column bit] pairs
//   lab.writes         the frame's writes to the SID, [register, value, ...], for C64Sid.host's push
//   lab.ship           the four sprites' pointers and the registers as the ship's part of the screen
//                      has them
//
// Not the page to play on: no beam, no cycles, so nothing here says how long the game takes. Every
// routine is the one the Play tab runs, and each runs as often as it does in the game: the
// interrupt's once a frame, the world's once in four.
//
//   const view = HunterLab.view(lab, canvas, { w, h, scale })
//     a picture w x h pixels of the world round the ship, which stays at its centre
//   view.draw({ at: [x, y], ship, stars, shots })
//     at     look at this place of the world instead, in pixels
//   view.world         the whole world's picture: 1,024 x 512 colour numbers, 255 where it is empty
//   HunterLab.panel(lab, canvas, 'top' or 'bottom')   a panel's eight sprites, 384 x 21
//   HunterLab.screen(lab, canvas)   the game's screen between the panels, 320 x 200
//   HunterLab.play(canvas, f, rate)   calls f() rate times a second (50.12) while the canvas is seen;
//                      gives { on, set(on) }
(function (root) {
'use strict';
const W = 1024, H = 512, NONE = 255;

function create(o) {
  const FP = root.HunterPort, N = root.HunterNames;
  const M = new Uint8Array(o.ram), random = o.random || (() => Math.random() * 256 | 0);
  const vic = new Uint8Array(0x40), colour = new Uint8Array(0x400), sid = new Uint8Array(0x20), cia = new Uint8Array(16);
  const lab = { M, N, vic, colour, sid, stick: 0x1F, keys: [], writes: [], ship: { p: [0xB6, 0xB6, 0xB6, 0xB6], vic: new Uint8Array(0x40) }, frames: 0, shown: {} };
  const io = {
    vicRead: r => vic[r], vicWrite: (r, v) => { vic[r] = v; },
    colourRead: i => colour[i], colourWrite: (i, v) => { if (i < 0x400) colour[i] = v & 15; },
    sidRead: r => (r === 0x1B ? random() : 0), sidWrite: (r, v) => { sid[r] = v; if (r < 25) lab.writes.push(r, v); },
    ciaRead: r => (r === 0 ? 0xE0 | lab.stick : r === 1 ? lab.keys.reduce((a, [row, bit]) => (cia[0] & row ? a : a & ~bit), 0xFF) : 0),
    ciaWrite: (r, v) => { cia[r] = v; },
    cia2Read: () => 0, cia2Write: () => {},
  };
  const P = lab.P = FP.makePort(M, io);
  // which part of the world each of the two screens shows, noted as it is drawn
  const render = P.render_to;
  P.render_to = screen => { render(screen); lab.shown[screen] = [M[N.view_col] & 0x7F, (M[N.view_row] & 0x3F) + 1 & 0x3F]; };
  // with lab.safe, what the ship touches does it no harm
  const explode = P.ship_explode;
  P.ship_explode = () => { if (!lab.safe) explode(); };
  let gen = null;
  // a routine that waits, run until it is done, with nothing to wait for
  const rush = g => {
    for (let i = 0; i < 1e5; i++) {
      if (g.next().done) return;
      M[N.pattern_left] = 0; M[N.frames] = 0xFF; M[N.step_frame] = 0; M[N.frame_tick] = 0;
    }
    throw new Error('the lab waits for ever');
  };
  lab.level = (n, opt = {}) => {
    const first = N.system_first_level;
    let s = 0;
    while (s < 15 && M[first + s + 1] <= n) s++;
    M[N.system] = s; M[N.level] = n; M[N.bonus] = opt.bonus ? 0xFF : 0;
    M[N.irq_count] = 0; M[N.dark_flags] = 0; M[N.sfx_lock] = 0;
    for (const a of [N.new_game, N.game_over, N.ship_lost, N.exploding, N.glowing, N.to_bonus, N.after_bonus, N.two_players, N.music_on, N.score_l, N.score_m, N.score_h, N.screen_buf,
      N.turning, N.turn_half, N.turn_moved, N.turn_repeat, N.steer_latched, N.stopped_by_brake, N.fine_x, N.fine_y, N.speed_sub, N.level_frozen]) M[a] = 0;
    P.bank(0x35);
    M[N.level_frozen] = 0xFF;
    P.colour_fill(9); P.sfx_init();
    P.level_reset();
    M[N.level_won] = 0xFF;                         // so that level_from does not wait for fire
    M[N.steer_command] = 0x0F; M[N.countdown_value] = 8; M[N.panel_colours] = 1; M[N.lives] = 5;
    M[N.coords_got] = 0xFF; M[N.system_p1] = s;
    if (opt.grow) {
      const p = (opt.bonus ? 0x5080 : 0xE000) + 64 * n;
      for (let y = 0; y < 64; y++) M[N.lvl_types2 + y] = M[p + y];
      M[N.home_delay] = M[N.lvl_timer]; M[N.flash_delay] = M[N.lvl_types2] & 15;
      M[N.dark_flags] = M[N.lvl_flags];
      M.fill(0xFF, N.starcell_taken, N.starcell_taken + 4);
      P.map_clear(); P.colour_ram_fill();
      M[N.view_col] = 0; M[N.view_row] = 0;
      lab.built = 0;
      return lab;
    }
    P.coords_new();
    rush(P.level_from(n));
    P.colour_ram_fill();
    P.number_level();
    M[N.heading] = 3; P.ship_frames(6); P.ship_show(); M[N.ship_frames_set] = 0; M[N.ship_hidden] = 0;
    M[N.ship_now + 3] = 0xB0;
    M[N.erase_done] = 0;
    M[N.input_mute] = 0; lab.writes = [];
    gen = null; lab.over = false;
    return lab;
  };
  lab.build = () => { M[N.erase_done] = 0; P.cells_erase(); P.workers(); P.cells_place(); lab.built++; };
  // the main loop's routines, each of which passes until its next step
  lab.loop = ['cells_erase', 'workers', 'gates_emit', 'flyers_move', 'starcells', 'bricks_crumble', 'cells_place', 'render', 'spore_noise'];
  lab.run = g => { gen = g; };
  lab.interrupt = () => {
    lab.writes = [];
    for (let i = 0; i < 4; i++) {
      P.irq_play();
      if (M[N.irq_count] === 1) { lab.ship.p = Array.from(M.subarray(0x73F8, 0x73FC)); lab.ship.vic.set(vic); }
    }
    lab.frames++;
  };
  lab.frame = () => {
    lab.interrupt();
    if (gen) { for (let i = 0; i < 24; i++) { const r = gen.next(); if (r.done) { gen = null; break; } } return null; }
    for (const name of lab.loop) P[name]();
    if ((M[N.level_won] | M[N.ship_lost]) & 0x80 && M[N.frames] >= 0x32) { lab.over = true; return 'over'; }
    return null;
  };
  // the place of the ship's middle in the world, in pixels, and the screen shown
  lab.place = () => {
    const screen = vic[0x18] === 0xDE ? 0x7400 : 0x7000, [c, r] = lab.shown[screen] || [M[N.view_col], M[N.view_row] + 1];
    return { screen, col: c, row: r, x: c * 8 + 156 - (M[N.fine_x] & 7), y: r * 8 + 108 - (M[N.fine_y] & 7) };
  };
  return lab;
}

const rgba = () => { const u = new Uint32Array(256); root.C64.PAL.forEach((h, i) => { u[i] = 0xFF000000 | parseInt(h.slice(5, 7), 16) << 16 | parseInt(h.slice(3, 5), 16) << 8 | parseInt(h.slice(1, 3), 16); }); return u; };
// the sixteen colours as one 32-bit number each
let COL = null;

// A sprite into a picture of 32-bit pixels: f its 63 bytes, c its colour, m the two shared ones or null
function sprite(out, w, h, f, x, y, c, m, wide = 1) {
  COL = COL || rgba();
  for (let r = 0; r < 21; r++) {
    const py = y + r;
    if (py < 0 || py >= h) continue;
    const bits = f[3 * r] << 16 | f[3 * r + 1] << 8 | f[3 * r + 2];
    if (!bits) continue;
    for (let i = 0; i < 24; i++) {
      let v;
      if (m) { const b = bits >> (22 - (i & 30)) & 3; if (!b) continue; v = b === 2 ? c : m[b >> 1]; } else { if (!(bits >> (23 - i) & 1)) continue; v = c; }
      for (let k = 0; k < wide; k++) { const px = x + i * wide + k; if (px >= 0 && px < w) out[py * w + px] = COL[v & 15]; }
    }
  }
}
// A multicolour character: cols the colours of the bit pairs 1 to 3; 0 is left as it is
function glyph(out, w, h, set, at, x, y, cols) {
  for (let r = 0; r < 8; r++) {
    const b = set[at + r], py = y + r;
    if (!b || py < 0 || py >= h) continue;
    for (let i = 0; i < 8; i++) { const v = b >> (6 - (i & 6)) & 3, px = x + i; if (v && px >= 0 && px < w) out[py * w + px] = cols[v]; }
  }
}

function view(lab, canvas, o) {
  COL = COL || rgba();
  const { M, vic, colour } = lab, w = o.w, h = o.h, CS = 0x7800;
  const cv = canvas ? root.C64.canvas(canvas, w, h) : null;
  const img = cv ? cv.createImageData(w, h) : null, out = new Uint32Array(img ? img.data.buffer : new ArrayBuffer(4 * w * h));
  const world = new Uint8Array(W * H).fill(NONE), cells = new Uint8Array(8192), sums = new Int32Array(256);
  let key = '';
  // stars of the view's own: they stay put while the world slides, as the game's do
  let seed = 1987;
  const rnd = n => { seed = Math.imul(seed, 1103515245) + 12345 & 0x7FFFFFFF; return (seed >> 8) % n; };
  const stars = Array.from({ length: Math.round(w * h / 1500) }, (_, i) => [rnd(w), rnd(h), i % 3]);
  function update() {
    // the characters whose pixels have changed since they were drawn, and the level's colours
    const k = [vic[0x22], vic[0x23], colour[0]].map(v => v & 15).join(), all = k !== key;
    key = k;
    const cols = [NONE, vic[0x22] & 15, vic[0x23] & 15, colour[0] & 7], dirty = new Uint8Array(256);
    for (let c = 0; c < 256; c++) {
      let s = 7;
      for (let i = 0; i < 8; i++) s = Math.imul(s, 31) + M[CS + 8 * c + i] | 0;
      if (s !== sums[c] || all) { sums[c] = s; dirty[c] = 1; }
    }
    for (let a = 0; a < 8192; a++) {
      const c = M[0xA000 + a];
      if (c === cells[a] && !dirty[c]) continue;
      cells[a] = c;
      const x = (a >> 6) * 8, y = (a & 63) * 8;
      for (let r = 0; r < 8; r++) {
        const b = c ? M[CS + 8 * c + r] : 0, p = (y + r) * W + x;
        for (let i = 0; i < 8; i += 2) world[p + i] = world[p + i + 1] = cols[b >> (6 - i) & 3];
      }
    }
  }
  function draw(d = {}) {
    update();
    const s = lab.place(), at = d.at || [s.x, s.y];
    const left = Math.round(at[0] - w / 2), top = Math.round(at[1] - h / 2);
    out.fill(COL[0]);
    if (d.stars !== false) for (const [x, y, c] of stars) { const p = y * w + x; out[p] = out[p ^ 1] = COL[[11, 12, 15][c]]; }
    for (let y = 0; y < h; y++) {
      const wr = (top + y & H - 1) * W;
      for (let x = 0; x < w; x++) { const c = world[wr + (left + x & W - 1)]; if (c !== NONE) out[y * w + x] = COL[c]; }
    }
    const near = (v, size) => ((v % size) + size) % size;
    // the shots are on the screen the game shows, not on its map
    if (d.shots !== false) {
      const cols = [0, COL[vic[0x22] & 15], COL[vic[0x23] & 15], COL[colour[0] & 7]];
      for (let i = 0; i < 1000; i++) {
        const c = M[s.screen + i];
        if (c < 8 || c > 0x10) continue;
        glyph(out, w, h, M, CS + 8 * c, near((s.col + i % 40) * 8 - left, W), near((s.row + (i / 40 | 0)) * 8 - top, H), cols);
      }
    }
    if (d.ship !== false) ship(lab, out, w, h, near(s.x - 12 - left, W), near(s.y - 10 - top, H));
    if (d.over) d.over(out, left, top);
    if (cv) cv.putImageData(img, 0, 0);
    return { left, top };
  }
  return { draw, world, out, update, ctx: cv, w, h };
}
// the ship, or its explosion, its middle at x + 12, y + 10
function ship(lab, out, w, h, x, y) {
  const v = lab.ship.vic, p = lab.ship.p, m = [v[0x25], v[0x26]];
  for (let n = 3; n >= 0; n--) {
    if (!(v[0x15] >> n & 1)) continue;
    const f = lab.M.subarray(0x4000 + 64 * p[n], 0x4000 + 64 * p[n] + 63);
    sprite(out, w, h, f, x + v[2 * n] - 0xA8, y + v[2 * n + 1] - 0x91, v[0x27 + n], v[0x1C] >> n & 1 ? m : null);
  }
}
// The game's own screen, 320 x 200 pixels between the panels, as it stands: its characters where the
// fine scroll puts them, and the ship.
function screen(lab, canvas, out) {
  const { M, vic, colour } = lab, w = 320, h = 200;
  COL = COL || rgba();
  let k = null;
  if (canvas) {
    k = PANELS.get(canvas);
    if (!k) { const ctx = root.C64.canvas(canvas, w, h), img = ctx.createImageData(w, h); k = { ctx, img, out: new Uint32Array(img.data.buffer) }; PANELS.set(canvas, k); }
    out = k.out;
  }
  out.fill(COL[0]);
  const at = 0x4000 + (vic[0x18] >> 4) * 0x400, set = 0x4000 + (vic[0x18] >> 1 & 7) * 0x800, x0 = vic[0x16] & 7, y0 = (vic[0x11] & 7) - 3;
  for (let i = 0; i < 1000; i++) {
    const c = M[at + i], own = colour[i];
    if (!c) continue;
    if (own & 8) glyph(out, w, h, M, set + 8 * c, i % 40 * 8 + x0, (i / 40 | 0) * 8 + y0, [0, COL[vic[0x22] & 15], COL[vic[0x23] & 15], COL[own & 7]]);
    else for (let r = 0; r < 8; r++) for (let p = 0; p < 8; p++) if (M[set + 8 * c + r] >> (7 - p) & 1) { const x = i % 40 * 8 + x0 + p, y = (i / 40 | 0) * 8 + y0 + r; if (x < w && y >= 0 && y < h) out[y * w + x] = COL[own]; }
  }
  ship(lab, out, w, h, 144, 95);
  if (k) k.ctx.putImageData(k.img, 0, 0);
}
const PANELS = new WeakMap();
function panel(lab, canvas, which) {
  const { M, N } = lab, w = 384, h = 21;
  let k = PANELS.get(canvas);
  if (!k) { const ctx = root.C64.canvas(canvas, w, h), img = ctx.createImageData(w, h); k = { ctx, img, out: new Uint32Array(img.data.buffer) }; PANELS.set(canvas, k); }
  COL = COL || rgba();
  k.out.fill(COL[0]);
  const t = which === 'top' ? N.top_frames : N.bottom_frames, s = M[N.panel_colours], m = [M[N.panel_d025 + s], M[N.panel_d026 + s]];
  for (let n = 0; n < 8; n++) { const f = 0x4000 + 64 * M[t + n]; sprite(k.out, w, h, M.subarray(f, f + 63), n * 48, 0, M[(n ? N.panel_cols : N.panel_col0) + s], n ? m : null, 2); }
  k.ctx.putImageData(k.img, 0, 0);
}
// f() at the PAL C64's frame rate while the canvas is on the screen
function play(canvas, f, rate = 985248 / (63 * 312)) {
  const me = { on: true, seen: !root.IntersectionObserver, set(on) { me.on = on; go(); } };
  let raf = 0, last = null, owe = 0;
  const tick = t => {
    raf = 0;
    if (!me.on || !me.seen) { last = null; return; }
    if (last === null) last = t;
    owe = Math.min(owe + (t - last) * rate / 1000, 4); last = t;
    let n = 0;
    while (owe >= 1) { owe--; n++; }
    if (n) f(n);
    raf = root.requestAnimationFrame(tick);
  };
  const go = () => { if (!raf && me.on && me.seen) { last = null; raf = root.requestAnimationFrame(tick); } };
  if (root.IntersectionObserver) new root.IntersectionObserver(es => { me.seen = es[es.length - 1].isIntersecting; go(); }).observe(canvas);
  go();
  return me;
}
root.HunterLab = { create, view, panel, screen, play, sprite, glyph, ship, colours: () => (COL = COL || rgba()) };
})(typeof window !== 'undefined' ? window : globalThis);
