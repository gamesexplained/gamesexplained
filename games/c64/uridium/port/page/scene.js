// The scenes on the site's pages: the port (port/src) on the Play page's machine (runtime.js), set
// down in the middle of a game, so that each page stages one rule with the game's own ships, map and
// sounds. It runs in the browser and in node (../../test_scenes.js, which holds what the pages
// promise). Nothing here is a rule of the game: a scene chooses where the game starts, moves the
// stick, and looks.
//
//   const rt = UridiumScene.boot(ram, o)          the machine, run up to where the scene starts
//     ram      the listing's memory (C64.load)
//     level    the Dreadnought, 1 to 15 (0: the title's message, flown over like a Dreadnought)
//     launch   true to start with the transporter; otherwise the Manta is already out of it
//     program  a generator function (P, M, N) run in place of play_loop, for a scene that is not play
//     takeoff  true to start as the take-off does, after a landing and the bonuses
//     safe     true for a Manta that cannot be lost; rt.struck counts what would have ended it
//     setup    f(M, N, P, rt) once play is about to start
//     seed     of the noise voice, so that a scene can be the same every time
//   UridiumScene.place(rt, pos, way, speed)       the Manta elsewhere on the map
//   rt.stick(bits)                                the joystick: UP DOWN LEFT RIGHT FIRE, or'd
//   UridiumScene.sprites(rt)                      the eight sprites as the video chip has them
//   UridiumScene.steer(rt, y)                     the bits that take the Manta to height y
//   new UridiumScene.Ship(rt)                     the whole Dreadnought as a picture, kept up to date
//   UridiumScene.mount(o)                         a scene on a page: see there
(function (root) {
'use strict';
const N = root.UridiumNames, UP = 1, DOWN = 2, LEFT = 4, RIGHT = 8, FIRE = 16;
const FRAME = 312 * 63, FRAME_MS = 1000 * FRAME / 985248;

// The listing's memory is a moment of play. The blocks the start-up moved are put back where the
// load had them, as port/test/lib.js does, so that the port starts at the game's first instruction.
function load(play) {
  const ram = play.slice();
  const back = (from, to, n) => ram.set(play.subarray(from, from + n), to);
  back(0xE000, 0x8000, 0x2000); back(0xC000, 0xA000, 0x1000);
  back(0xD200, 0x7C00, 0x200); back(0xD400, 0x5C00, 0xC00);
  back(0xA600, 0x4800, 0x400); back(0xAA00, 0x7400, 0x400);
  for (let c = 0; c < 128; c++) for (let y = 0; y < 8; y++) ram[0x7000 + 8 * c + y] = play[(y < 4 ? 0x7000 : 0x7400) + 8 * c + 2 * (y & 3)];
  ram[0x3FB0] = 0; ram[0x0F5F] = 0x80;
  ram.fill(0, 0x02, 0x900); ram.fill(0, 0xC000, 0x10000);
  return ram;
}

// memory as runtime.js takes it
function text(bytes) { let s = ''; for (let i = 0; i < bytes.length; i += 4096) s += String.fromCharCode(...bytes.subarray(i, i + 4096)); return btoa(s); }

function boot(ram, o = {}) {
  const vic = new Uint8Array(0x40);
  vic[0x11] = 0x1B; vic[0x16] = 0xC8; vic[0x18] = 0x15;
  const rt = root.UridiumPage.create({ seed: o.seed || 1 + Math.floor(Math.random() * 1e6), data: {
    ram: text(load(ram)), colour: text(new Uint8Array(0x400)), vic, cmp: 0, latch: 0, enable: 0, pra: 0x7F, ddra: 0xFF, ddrb: 0, pra2: 0x3F, ddra2: 0x3F,
    lastLine: -1, cpu: { pdir: 0x2F, pdata: 0x37, p: 4, cycles: 0 } } });
  const { P, M } = rt, was = {};
  // a routine that stands in for one of the game's until the scene has started
  const instead = (name, f) => { was[name] = P[name]; P[name] = f; };
  rt.stick = bits => { rt.input.joy = 0x1F & ~bits; };
  rt.struck = 0; rt.ready = false;
  if (o.title) {
    let next = 0, want = null, leave = false;
    const round = (name, from) => {
      const run = P[name];
      P[name] = function* () {
        const n = from === 0 ? next : from;
        next = (n + 1) % 4 === 3 ? 0 : name === 'title_page' ? 2 : n;
        if (want !== null && want !== n) { M[N.fire] = 1; return; }
        want = null; rt.screen = n;
        for (const x of run()) { if (leave) { leave = false; next = 0; throw P.jump('title'); } yield x; }
        rt.screen = -1;
      };
    };
    round('title_page', 0); round('message_page', 1); round('demo', 3);
    rt.screen = 0; rt.go = n => { want = n; if (rt.screen >= 0) leave = true; };
    rt.ready = true;
    for (let n = 0; n < 30; n++) rt.runFrame();
    return rt;
  }
  instead('title_page', function* () { M[N.fire] = 0; });          // straight past the title
  instead('new_game', () => {
    const lv = o.level === undefined ? 1 : o.level;
    M[N.player_template + 6] = M[N.player_template + 7] = lv;      // the level and the next one
    was.new_game();
  });
  instead('frame_tick', function* () { M[N.fire] = 0; });
  if (!o.launch) instead('launch_sequence', function* () {          // its records, and where it leaves the Manta
    const record = i => P.sprite_from_record(M[N.launch_rec_lo + i] | M[N.launch_rec_hi + i] << 8);
    for (const i of [7, 6, 5, 4, 3, 2, 1, 0, 8]) record(i);
    M[N.spr_num] = 6; P.sprite_get(); M[N.spr_x] = 0xAA; P.sprite_put();
    P.io.vicWrite(0x15, 0x40); record(9); P.io.vicWrite(0x25, M[N.manta_mc]);
  });
  const started = () => {
    if (rt.ready) return;
    rt.ready = true;
    for (const k of Object.keys(was)) P[k] = was[k];
    if (o.setup) o.setup(M, N, P, rt);
  };
  const play = P.play_loop;
  if (o.launch) { const l = P.launch_sequence; P.launch_sequence = function* () { P.launch_sequence = l; started(); yield* l(); }; }
  if (o.takeoff) {
    instead('delay', function* () {}); instead('count_bonus', function* () {});
    instead('fuel_rod_chamber', function* () { M[N.countdown] = 9; M[N.rod_bonus] = M[N.level]; });
    instead('random_heights', () => {
      was.random_heights();
      let c = 0; while (c < 0x200 && ![...Array(17).keys()].some(r => M[0x8200 + r * 0x200 + c] === 0x6F)) c++;
      place(rt, 3123 + 8 * (c - 408), 1, 0); M[N.manta_height] = 4;   // over the runway, as in the take-off recorded on Zinc
      started();
    });
    P.play_loop = function* () { P.play_loop = play; M[N.landing] = 0x80; yield* P.dreadnought_destruct(); M[N.manta_lost] = 0; };
  } else P.play_loop = function* () { started(); yield* (o.program ? o.program(P, M, N) : play()); };
  if (o.safe) {
    const look = P.landing_check;
    P.landing_check = () => { if (M[N.manta_lost]) { rt.struck++; M[N.manta_lost] = 0; } look(); };
  }
  for (let n = 0; !rt.ready; n++) { if (n > 3000) throw new Error('the scene did not start'); rt.runFrame(); }
  return rt;
}

// The Manta over the map with its picture's left edge at pos: way 1 flies right, -1 left, at speed pixels a frame
function place(rt, pos, way, speed) {
  const { M } = rt;
  M[N.map_pos] = pos; M[N.map_pos_hi] = pos >> 8;
  M[N.manta_state] = way > 0 ? 1 : 5; M[N.manta_frame] = way > 0 ? 0x41 : 0x59;
  M[N.speed] = -way * speed; M[N.speed_size] = speed; M[N.speed_frac] = way > 0 ? 0 : 0xFF;
  M[N.push] = M[N.manta_request] = M[N.anim_climbs] = M[N.manta_vy] = 0; M[N.manta_height] = 0x10;
}
function steer(rt, y) {
  const d = y - rt.M[N.manta_y], v = rt.M[N.manta_vy] << 24 >> 24;
  return d > 3 + v ? DOWN : d < v - 3 ? UP : 0;
}
// where the picture stands on the map, in pixels: its left edge over the map's, and the fine scroll
const mapX = M => ((M[N.map_pos] | M[N.map_pos_hi] << 8) + 7 >> 3) * 8 - M[N.fine_scroll];
function sprites(rt) {
  const { vic, M } = rt, s = [];
  for (let i = 0; i < 8; i++) {
    const x = vic[2 * i] | (vic[0x10] >> i & 1) << 8;
    s.push({ i, on: vic[0x15] >> i & 1, x, y: vic[2 * i + 1], sx: (x > 0x170 ? x - 512 : x) - 24, py: vic[2 * i + 1] - 98,
      shape: M[0x4BF8 + i], colour: vic[0x27 + i] & 15, mc: vic[0x1C] >> i & 1, wide: vic[0x1D] >> i & 1, tall: vic[0x17] >> i & 1,
      state: i < 6 ? M[N.enemy_state + i] & 14 : 0 });
  }
  return s;
}
// one sprite at x, y of a canvas, s pixels to a C64 pixel
function drawSprite(ctx, rt, q, x, y, s, colour) {
  const C64 = root.C64, d = rt.M.subarray(0x4000 + 64 * q.shape, 0x4000 + 64 * q.shape + 63), P = C64.PAL;
  const c = colour || P[q.colour];
  if (q.mc) C64.drawSpriteMC(ctx, d, x, y, s, c, P[rt.vic[0x25] & 15], P[rt.vic[0x26] & 15], q.wide + 1, q.tall + 1);
  else C64.drawSprite(ctx, d, x, y, s, c, q.wide + 1, q.tall + 1);
}

// The whole Dreadnought, 512 characters by 17, a canvas pixel to a C64 pixel, from the game's map.
// update() draws only the characters that have changed. clear leaves space transparent.
class Ship {
  constructor(rt, o = {}) {
    this.rt = rt; this.clear = !!o.clear;
    this.canvas = root.document.createElement('canvas'); this.canvas.width = 4096; this.canvas.height = 136;
    this.ctx = this.canvas.getContext('2d'); this.cell = this.ctx.createImageData(8, 8);
    this.seen = new Int32Array(17 * 512).fill(-1);
    this.rgb = root.C64.PAL.map(h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16)));
  }
  update() {
    const { M, vic } = this.rt, port = new Map();
    if (!(M[N.ports] & 0x80)) for (let k = 0; k <= M[N.ports]; k++)
      if (!(M[N.port_screen_col + k] & 0x80)) port.set((M[N.port_row + k] - 6) * 512 + (M[N.port_col_hi + k] << 8 | M[N.port_col + k]), M[N.port_colour_now]);
    for (let i = 0; i < 17 * 512; i++) {
      const code = M[0x8200 + i], col = port.has(i) ? port.get(i) & 15 : M[N.map_colour] & 15, key = code < 0x20 ? -2 : code << 4 | col;
      if (key === this.seen[i] && key >= 0) continue;
      this.seen[i] = key;
      this.glyph(code, col, vic);
      this.ctx.putImageData(this.cell, (i & 511) * 8, (i >> 9) * 8);
    }
  }
  glyph(code, col, vic) {
    const { M } = this.rt, d = this.cell.data, bg = M[N.playfield_bg] & 15, set = [bg, vic[0x22] & 15, vic[0x23] & 15, col & 7];
    for (let y = 0; y < 8; y++) {
      const b = M[0x7800 + 8 * code + y];
      for (let x = 0; x < 8; x++) {
        const v = col & 8 ? set[b >> (6 - (x & 6)) & 3] : b >> (7 - x) & 1 ? col & 7 : bg, o = (y * 8 + x) * 4, c = this.rgb[v];
        d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = this.clear && code === 0x20 ? 0 : 255;
      }
    }
  }
}

// The picture's three character layers apart, each 320 by 136 and clear where it has nothing: the
// stars, the Dreadnought, and the shots drawn into it.
function layers(rt) {
  const { M, vic } = rt, l = rt.layers = rt.layers || ['stars', 'hull', 'shots'].map(() => {
    const c = root.document.createElement('canvas'); c.width = 320; c.height = 136;
    const x = c.getContext('2d'); return { c, x, d: x.createImageData(320, 136) };
  });
  for (const q of l) q.d.data.fill(0);
  rt.rgb = rt.rgb || root.C64.PAL.map(h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16)));
  const bg = M[N.playfield_bg] & 15, set = [bg, vic[0x22] & 15, vic[0x23] & 15, 0], fine = M[N.fine_scroll] & 7;
  for (let r = 0; r < 17; r++) for (let c = 0; c < 39; c++) {
    const at = 0xF0 + r * 40 + c, code = M[0x4800 + at], col = rt.colour[at] & 15;
    if (code === 0x20) continue;
    const star = !(col & 8) && (code === 0x42 || code === 0x43), q = l[star ? 0 : code < 0x20 ? 2 : 1].d.data;
    set[3] = col & 7;
    for (let y = 0; y < 8; y++) {
      const b = M[0x7800 + 8 * code + y];
      for (let x = 0; x < 8; x++) {
        const px = c * 8 + fine + x; if (px > 319) continue;
        const v = col & 8 ? set[b >> (6 - (x & 6)) & 3] : b >> (7 - x) & 1 ? col & 7 : bg;
        if (star && v !== bg) continue;
        const o = ((r * 8 + y) * 320 + px) * 4, k = rt.rgb[v];
        q[o] = k[0]; q[o + 1] = k[1]; q[o + 2] = k[2]; q[o + 3] = 255;
      }
    }
  }
  return l.map(q => { q.x.putImageData(q.d, 0, 0); return q.c; });
}

// A scene on a page. o:
//   canvas, plate   the canvas, and the panel round it that holds the switches it looks for:
//                   [data-act=pause], [data-act=slow], [data-sound] (off until its button is pressed)
//   ram             the listing's memory
//   boot            what boot() takes, or a function that gives it, asked for again at each start
//   view            { x, y, w, h } of the game's picture (384 by 272) and scale; or null: draw() draws all
//   extra           rows of the canvas below that picture, for draw() to fill
//   slow            true to start in slow motion
//   picture         true to have s.pic, the whole picture, though view is null
//   each(s)         before each frame of the game's time: move the stick
//   after(s)        after it: look at what happened
//   draw(ctx, s)    over the picture, once for each picture shown
//   steer           true to let the reader fly: s.held has the bits of the pointer and the keys
//   aim             with view null: f(x, y), a place on the canvas (0 to 1 each way) as [x, y] in the
//                   playfield's pixels
// s: { rt, M, N, frame (since the start), held, restart(), paused, slow }. It runs only while it can be seen.
const PLAYFIELD = { x: 32, y: 83, w: 320, h: 136 };
function mount(o) {
  const cv = o.canvas, ctx = cv.getContext('2d'), plate = o.plate || cv.closest('.plate'), C64 = root.C64;
  const view = o.view === undefined ? Object.assign({ scale: 2 }, PLAYFIELD) : o.view;
  const pic = root.document.createElement('canvas'); pic.width = 384; pic.height = 272;
  const pctx = pic.getContext('2d'), img = pctx.createImageData(384, 272), px = new Uint32Array(img.data.buffer);
  const rgb = C64.PAL.map(h => 0xFF000000 | parseInt(h.substr(5, 2), 16) << 16 | parseInt(h.substr(3, 2), 16) << 8 | parseInt(h.substr(1, 2), 16));
  if (view) { cv.width = view.w * view.scale; cv.height = view.h * view.scale + (o.extra || 0); }
  const still = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const s = { rt: null, N, frame: 0, held: 0, paused: still, slow: !!o.slow, seen: false, canvas: cv, ctx, pic, view };
  let acc = 0, last = 0, picture = null, asked = 0;
  const sound = speaker(s);
  s.restart = () => {
    s.rt = boot(o.ram, typeof o.boot === 'function' ? o.boot(s) : o.boot);
    s.M = s.rt.M; s.frame = 0; acc = 0;
    if (o.start) o.start(s);
    sound.attach();
    step(); show();
  };
  function step() {
    const rt = s.rt;
    if (o.each) o.each(s); else if (o.steer) rt.stick(s.held);
    picture = rt.runFrame(); s.frame++;
    if (o.after) o.after(s);
    if (s.rt === rt) sound.frame();
  }
  function show() {
    if (view || o.picture) {
      const p = C64.renderFrame(picture).px;
      for (let i = 0; i < p.length; i++) px[i] = rgb[p[i]];
      pctx.putImageData(img, 0, 0);
      ctx.imageSmoothingEnabled = false;
      if (view) ctx.drawImage(pic, view.x, view.y, view.w, view.h, 0, 0, view.w * view.scale, view.h * view.scale);
    }
    if (o.draw) o.draw(ctx, s);
  }
  s.show = () => { if (s.rt) show(); };
  s.step = n => { for (let i = 0; i < (n || 1); i++) step(); show(); };
  function tick(now) {
    asked = 0;
    if (!s.seen) { last = 0; return; }
    if (!s.rt) s.restart();
    if (!s.paused) {
      acc += Math.min(200, now - (last || now)); last = now;
      const ms = FRAME_MS * (s.slow ? 8 : 1);
      let n = 0;
      while (acc >= ms && n < 8) { acc -= ms; n++; step(); }
      if (n === 8) acc = 0;
      if (n) show();
    } else last = now;
    want();
  }
  function want() { if (!asked && s.seen && !(s.paused && s.rt)) asked = root.requestAnimationFrame(tick); }
  const button = act => plate && plate.querySelector('[data-act=' + act + ']');
  const pause = button('pause'), slow = button('slow');
  s.pause = on => {
    s.paused = on; last = 0;
    if (pause) pause.textContent = on ? 'Play' : 'Pause';
    sound.hold(); want();
  };
  if (pause) { pause.addEventListener('click', () => s.pause(!s.paused)); pause.textContent = s.paused ? 'Play' : 'Pause'; }
  if (slow) slow.addEventListener('click', () => { s.slow = !s.slow; slow.setAttribute('aria-pressed', String(s.slow)); sound.hold(); });
  const sw = plate && plate.querySelector('[data-sound]');
  if (sw && root.Sound) root.Sound.attach(sw, sound.set, { widget: true });
  s.aim = o.aim;
  if (o.steer) hands(s);
  new root.IntersectionObserver(es => {
    s.seen = es[es.length - 1].isIntersecting; last = 0; sound.hold(); want();
  }, { threshold: 0.15 }).observe(cv);
  return s;
}

// The reader's hand on the stick: the pointer held on the picture pulls the Manta towards it, and
// the arrow keys and Space work while the picture has the focus.
function hands(s) {
  const cv = s.canvas, keys = new Set(), KEYS = { ArrowUp: UP, ArrowDown: DOWN, ArrowLeft: LEFT, ArrowRight: RIGHT, Space: FIRE };
  let at = null;
  cv.tabIndex = 0; cv.style.touchAction = 'none'; cv.style.cursor = 'crosshair';
  s.pressed = 0;                                   // what a page's own buttons hold down
  const place = e => { const r = cv.getBoundingClientRect(); at = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); place(e); if (s.paused) s.pause(false); });
  cv.addEventListener('pointermove', e => { if (at) place(e); });
  for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, () => { at = null; });
  cv.addEventListener('keydown', e => { const k = KEYS[e.code]; if (k && !e.metaKey && !e.ctrlKey && !e.altKey) { keys.add(k); e.preventDefault(); } });
  cv.addEventListener('keyup', e => { const k = KEYS[e.code]; if (k) { keys.delete(k); e.preventDefault(); } });
  cv.addEventListener('blur', () => keys.clear());
  Object.defineProperty(s, 'touched', { get: () => !!at || keys.size > 0 || s.pressed > 0 });
  Object.defineProperty(s, 'held', { set() {}, get() {
    let bits = s.pressed;
    for (const k of keys) bits |= k;
    if (at && s.rt) {
      const v = s.view, [x, y] = v ? [v.x + at[0] * cv.width / v.scale - 32, v.y + at[1] * cv.height / v.scale - 83] : s.aim(at[0], at[1]);
      const m = sprites(s.rt)[6];
      bits |= steer(s.rt, Math.max(98, Math.min(215, y + 98 - 10)));
      if (Math.abs(x - m.sx - 12) > 40) bits |= x > m.sx + 12 ? RIGHT : LEFT;
    }
    return bits;
  } });
}

// The scene's sound, off until its switch is pressed: each frame's writes to the sound chip go to
// the site's live queue in slices of two raster lines, as on the Play tab.
function speaker(s) {
  const SLICES = 156, SLICE = FRAME / SLICES, empty = () => Array.from({ length: SLICES }, () => []);
  let host = null, on = false, pending = new Map(), sent = 0;
  const api = {
    attach() {
      pending.clear(); sent = s.rt.shown + 1;
      const rt = s.rt;
      rt.onSid((r, v, t) => {
        if (!on || rt !== s.rt) return;
        const at = Math.floor(t / FRAME), f = Math.max(sent, at);
        let w = pending.get(f); if (!w) pending.set(f, w = empty());
        w[f === at ? Math.floor(t % FRAME / SLICE) : 0].push(r, v);
      });
      if (on && host) host.push([registers()]);
    },
    async set(want) {
      if (want && !on) { pending.clear(); sent = s.rt ? s.rt.shown + 1 : 0; }
      on = want;
      if (on && !host) {
        try { host = await root.C64Sid.host({ live: true, gain: 0.5, period: SLICE }); host.push([registers()]); } catch (e) { on = false; }
      }
      api.hold();
      return on;
    },
    frame() {
      if (!on || !host || s.slow) { pending.clear(); sent = s.rt.shown + 1; return; }
      for (; sent <= s.rt.shown; sent++) { host.push(pending.get(sent) || empty()); pending.delete(sent); }
    },
    hold() { if (host) { if (on && s.seen && !s.paused && !s.slow) host.ctx.resume(); else host.ctx.suspend(); } },
  };
  const registers = () => (s.rt ? Array.from(s.rt.sidw.subarray(0, 25)).reduce((a, v, i) => (a.push(i, v), a), []) : []);
  return api;
}

root.UridiumScene = { boot, load, place, steer, sprites, drawSprite, mapX, layers, Ship, mount, UP, DOWN, LEFT, RIGHT, FIRE, PLAYFIELD, FRAME_MS };
})(typeof window !== 'undefined' ? window : globalThis);
