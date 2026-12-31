// The demonstrations' frames on a page: each a canvas that shows a part of the stage's picture
// (port/page/stage.js), large, with the page's own marks over it, and the buttons beside it. A show
// runs only while it is on the screen, at the game's 60 frames a second, and starts its scene again
// when it is over. Its sound is off until its own switch is pressed (site/lib/sound.js).
//
//   const show = SpyShow.mount(box, { view, make, over, after, loop, speed, still })
//     box      the element round it: a canvas, and any of button[data-sound], button[data-again], .ss-pad
//     view     [x, y, wide, high] of the screen's 320 by 200, or a function of st; SpyShow.VIEW has some
//     make(ram)     the scene: returns SpyStage.create(ram, ...)
//     over(c, st)   draws over the picture, in the screen's pixels less the view's corner
//     after(st)     once a tick, for the text beside it
//     picture(st, px)  what to draw in place of the screen: 320 by 200 colour numbers
//     loop     frames to rest before the scene starts again (120); 0, it stays as it ended
//     speed()  the game's frames for each of the page's (1); 0.1 is a tenth of the pace
//     pad      the spy whose stick the box's .ss-pad and the keyboard hold: 0 or 1
//   show.again()   the scene from its start      show.st   the scene under way
(function (root) {
'use strict';
const S = root.SpyStage, K = 3, MS = 1000 * 263 * 65 / 1022727;
const VIEW = { white: [0, 0, 232, 100], black: [0, 100, 232, 100], all: [0, 0, 320, 200], top: [0, 0, 320, 100], trapulator: [232, 8, 88, 90] };
const RGB = root.C64 ? root.C64.PAL.map(h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16))) : [];
let ram = null;
const listing = () => (ram = ram || root.C64.load('listing.json').then(d => d.ram));
const shows = [];
let last = 0, going = false;
function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min(200, now - (last || now)); last = now;
  for (const s of shows) if (s.seen && s.st && !s.dead) s.run(dt);
}
const paint = (img, px) => { const d = img.data; for (let i = 0, o = 0; i < px.length; i++, o += 4) { const c = RGB[px[i]]; d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255; } };

function mount(box, o) {
  if (typeof box === 'string') box = document.getElementById(box);
  const cv = box.querySelector('canvas'), ctx = cv.getContext('2d'), small = document.createElement('canvas'), sctx = small.getContext('2d');
  small.width = 320; small.height = 200;
  const img = sctx.createImageData(320, 200), px = new Uint8Array(320 * 200);
  const show = { st: null, seen: false, dead: false, acc: 0, rest: 0, again, run, draw, box, held: 0 };
  let making = false, memory = null;
  function fail(e) {
    show.dead = true; console.error(e);
    const p = document.createElement('p'); p.className = 'svs-miss'; p.textContent = 'This demonstration stopped: ' + e.message + '. Reloading the page starts it again.';
    cv.after(p);
  }
  function build() {
    if (making || show.dead) return;
    making = true;
    listing().then(m => { memory = m; making = false; again(); if (!going) { going = true; requestAnimationFrame(tick); } }).catch(fail);
  }
  function again() {
    if (!memory) { build(); return; }
    try { show.st = o.make(memory, show); show.acc = show.rest = 0; sound.attach(show.st); draw(); } catch (e) { fail(e); }
  }
  function run(dt) {
    const st = show.st, speed = o.speed ? o.speed() : 1;
    let n = 0;
    try {
      show.acc += Math.min(dt, 120) * speed;
      const most = Math.max(4, Math.ceil(8 * speed));
      while (show.acc >= MS && n < most) {
        show.acc -= MS; n++;
        if (st.data.done || st.ended) {
          if (o.loop === 0) { show.acc = 0; if (!st.ended) { st.frame(); sound.frame(); } break; }
          if (++show.rest > (o.loop || 120)) { again(); return; }
          if (st.ended) continue;
        }
        if (o.pad !== undefined) { if (show.held) st.stop(); if (st.idle) st.stick[o.pad] = show.held; }
        st.frame(); sound.frame();
      }
      if (n >= most) show.acc = 0;
      if (n) draw();
    } catch (e) { fail(e); }
  }
  function draw() {
    const st = show.st;
    if (!st) return;
    const v = typeof o.view === 'function' ? o.view(st) : o.view || VIEW.white;
    if (cv.width !== v[2] * K || cv.height !== v[3] * K) { cv.width = v[2] * K; cv.height = v[3] * K; }
    if (o.picture) o.picture(st, px); else st.picture(px);
    paint(img, px); sctx.putImageData(img, 0, 0);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false;
    ctx.drawImage(small, v[0], v[1], v[2], v[3], 0, 0, cv.width, cv.height);
    ctx.setTransform(K, 0, 0, K, 0, 0);
    if (o.over) { ctx.save(); ctx.translate(-v[0], -v[1]); o.over(ctx, st); ctx.restore(); }
    if (o.after) o.after(st);
  }
  const sound = show.sound = makeSound(show);
  const sb = box.querySelector('[data-sound]');
  if (sb) root.Sound.attach(sb, sound.set, { widget: true });
  const ab = box.querySelector('[data-again]');
  if (ab) ab.addEventListener('click', again);
  if (o.pad !== undefined) pad(box, cv, show);
  if (root.IntersectionObserver) new IntersectionObserver(es => { show.seen = es[es.length - 1].isIntersecting; sound.hold(); if (show.seen && !show.st) build(); }, { rootMargin: '80px' }).observe(cv);
  else { show.seen = true; build(); }
  shows.push(show);
  return show;
}

// The scene's writes to the sound chip, handed to the site's live queue as each frame is shown, in
// slices of two raster lines, as on the Play tab
function makeSound(show) {
  const FRAME = 263 * 65, SLICES = 131, SLICE = FRAME / SLICES, blank = () => Array.from({ length: SLICES }, () => []);
  let host = null, on = false, pending = new Map(), sent = 0, rt = null;
  const regs = () => { const w = []; for (let r = 0; r < 25; r++) w.push(r, rt.sidw[r]); return w; };
  const hold = () => { if (host) { if (on && show.seen) host.ctx.resume(); else host.ctx.suspend(); } };
  return {
    hold, get host() { return host; },
    attach(st) {
      rt = st.rt; pending.clear(); sent = rt.shown + 1;
      const mine = rt;
      rt.onSid((r, v, t) => {
        if (!on || rt !== mine) return;
        const at = Math.floor(t / FRAME), f = Math.max(sent, at);
        let w = pending.get(f); if (!w) pending.set(f, w = blank());
        w[f === at ? Math.min(SLICES - 1, Math.floor(t % FRAME / SLICE)) : 0].push(r, v);
      });
      if (host) host.push([regs()]);
    },
    async set(want) {
      on = want;
      if (on && rt) { pending.clear(); sent = rt.shown + 1; }
      if (on && !host) {
        try { host = await root.C64Sid.host({ live: true, gain: 0.5, period: SLICE, ntsc: true }); } catch (e) { on = false; return false; }
      }
      if (on && rt) host.push([regs()]);
      hold();
      return on;
    },
    frame() { if (!on || !host) return; for (; sent <= rt.shown; sent++) { host.push(pending.get(sent) || blank()); pending.delete(sent); } },
  };
}

// A stick to hold: the box's .ss-pad gets five buttons, and the arrow keys and Space work while the
// picture or the pad has the focus
const WAYS = [['up', 1, '▲'], ['left', 4, '◀'], ['fire', 16, 'Fire'], ['right', 8, '▶'], ['down', 2, '▼']], KEYS = { ArrowUp: 1, ArrowDown: 2, ArrowLeft: 4, ArrowRight: 8, Space: 16 };
function pad(box, cv, show) {
  const el = box.querySelector('.ss-pad'), down = new Map(), bits = () => { let b = 0; for (const v of down.values()) b |= v; show.held = b; for (const t of el ? el.children : []) t.classList.toggle('ss-press', !!(b & +t.dataset.bit)); };
  if (el) for (const [name, bit, label] of WAYS) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'ss-' + name; b.dataset.bit = bit; b.textContent = label; b.setAttribute('aria-label', name === 'fire' ? 'Fire' : 'Stick ' + name);
    b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); down.set(name, bit); bits(); });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, () => { down.delete(name); bits(); });
    el.append(b);
  }
  cv.tabIndex = 0;
  box.addEventListener('keydown', e => { const v = KEYS[e.code]; if (!v || e.target.closest('select, .svs-bar') || e.metaKey || e.ctrlKey || e.altKey) return; e.preventDefault(); down.set(e.code, v); bits(); });
  box.addEventListener('keyup', e => { if (down.delete(e.code)) { e.preventDefault(); bits(); } });
  box.addEventListener('focusout', () => { for (const k of Object.keys(KEYS)) down.delete(k); bits(); });
}

// ---- marks the pages draw over a picture
const font = (n, w = 700) => w + ' ' + n + 'px "IBM Plex Mono", ui-monospace, monospace';
function label(c, text, x, y, o = {}) {
  c.font = font(o.size || 7); c.textBaseline = 'middle';
  const w = c.measureText(text).width + 6, h = (o.size || 7) + 4, left = o.align === 'right' ? x - w : o.align === 'middle' ? x - w / 2 : x;
  c.fillStyle = o.bg || '#fff0c2'; c.fillRect(left, y - h / 2, w, h);
  c.fillStyle = o.ink || '#2f3136'; c.fillText(text, left + 3, y + 0.5);
}
function box(c, x, y, w, h, colour = '#ffd23f', width = 1) { c.strokeStyle = colour; c.lineWidth = width; c.strokeRect(x, y, w, h); }
// where a spy stands on the screen, by the game's own reckoning: his feet
const at = (st, x) => ({ x: 2 * st.M[st.V.screen_x + x], y: st.M[st.V.screen_y + x] + 13 });
// the screen's column of a place in a room, a across and z deep, by the game's tables of perspective
function column(st, a, z) { const R = st.M, n = Math.abs(a), t = R[0x1E0D + n] | R[0x1E27 + n] << 8, d = R[t + z]; return 2 * (57 + (a < 0 ? -d : d)); }
// the box on the screen of piece i of the furniture of the room spy x is in; and of room r's, in the
// room's own 200 by 72
function furniture(st, x, i) { const [a, b, w, h] = piece(st, st.M[st.V.room + x], i); return [a + 16, b + st.M[st.V.floor + x] - st.M[st.T.floor_line] + 16, w, h]; }
function piece(st, r, i) {
  const { M, T } = st, at = st.rec(r), sg = v => (v & 0x80 ? v - 256 : v), type = M[at + M[T.rec_furn_type + i]], f = M[T.furniture_rec_lo + type] | M[T.furniture_rec_hi + type] << 8, n = M[f + 3];
  const a = sg(M[at + M[T.rec_furn_across + i]]), z = M[at + M[T.rec_furn_depth + i]];
  return [2 * (column(st, a, z) / 2 + sg(M[T.object_shape_dx + n]) & 0xFC) - 16, z + M[T.floor_line] + sg(M[T.object_shape_dy + n]) - 16, 8 * M[T.object_shape_width + n], M[T.object_shape_height + n] + 1];
}
// one of the object shapes (draw_shape's: furniture, doors, traps going off) on a small canvas, in a room's colours
function shape(R, n, k = 2, bg = null) {
  const a = R[0x09B3 + n] | R[0x09E7 + n] << 8, w = R[0x0A1B + n], h = R[0x0A4F + n] + 1, cv = document.createElement('canvas'), c = cv.getContext('2d'), P = root.C64.PAL;
  cv.width = 8 * w * k; cv.height = h * k; cv.className = 'ss-icon';
  if (bg) { c.fillStyle = bg; c.fillRect(0, 0, cv.width, cv.height); }
  for (let r = 0; r < h; r++) for (let i = 0; i < w; i++) for (let p = 0; p < 4; p++) { const v = R[a + r * w + i] >> (6 - 2 * p) & 3; if (v) { c.fillStyle = P[[0, 1, 10, 0][v]]; c.fillRect((8 * i + 2 * p) * k, r * k, 2 * k, k); } }
  return cv;
}
// a sprite of the game's, by its packed shape's number, on a small canvas: k pixels a pixel
function sprite(R, n, colour, k = 2) {
  const a = R[0x152A + n] | R[0x153D + n] << 8, w = R[0x1550 + n], rows = R[0x1563 + n], cv = document.createElement('canvas'), c = cv.getContext('2d'), P = root.C64.PAL;
  cv.width = 8 * w * k; cv.height = rows * k; cv.className = 'ss-icon';
  for (let r = 0; r < rows; r++) for (let i = 0; i < w; i++) for (let p = 0; p < 4; p++) { const v = R[a + r * w + i] >> (6 - 2 * p) & 3; if (v) { c.fillStyle = P[v === 1 ? 1 : v === 2 ? colour : 0]; c.fillRect((8 * i + 2 * p) * k, r * k, 2 * k, k); } }
  return cv;
}
// what a spy holds, as the sprite beside him: object o of the game's
function held(R, o, k) { const c = R[0x14A0 + o], at = R[0x14D8 + c] | R[0x14E6 + c] << 8; return sprite(R, c + 5, R[at + 2] & 15, k); }
// A plan of rooms, each drawn as the game draws it and the spies' own as their monitors show them now:
// const plan = SpyShow.plan(at)     at(r) the room's place, [column, row], or null to leave it out
//   plan.draw(c, st, { x, y, w, gap, live })   the rooms w pixels wide, from (x, y), over the canvas's own scale
//   plan.box(r)     room r's [x, y, w, h] as last drawn
function plan(at) {
  const kept = new Map(), px = new Uint8Array(200 * 72), full = new Uint8Array(320 * 200);
  const surface = () => { const cv = document.createElement('canvas'); cv.width = 200; cv.height = 72; const c = cv.getContext('2d'); return { cv, c, img: c.createImageData(200, 72), key: '' }; };
  const lives = [surface(), surface()];
  let g = null;
  function still(st, r) {
    const a = st.rec(r), key = st.M.subarray(a, a + 41).join();
    let k = kept.get(r); if (!k) kept.set(r, k = surface());
    if (k.key !== key) { k.key = key; paint(k.img, S.roomPicture(st, r, px)); k.c.putImageData(k.img, 0, 0); }
    return k.cv;
  }
  function live(st, x) {                           // the monitor spy x is on, when it shows his room
    const { M, V } = st, host = M[V.host] & 0x80 ? x : M[V.host];
    if (M[V.stun + x] || M[V.on_map + x] || M[V.airport] || M[V.finished + x] || M[V.recopy + host]) return null;
    const k = lives[x], d = k.img.data, y0 = host ? 112 : 16;
    for (let y = 0, o = 0; y < 72; y++) for (let i = 0; i < 200; i++, o += 4) { const c = RGB[full[(y0 + y) * 320 + 16 + i]]; d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255; }
    k.c.putImageData(k.img, 0, 0);
    return k.cv;
  }
  const where = r => { const p = at(r); return p && [g.x + p[0] * (g.w + g.gap), g.y + p[1] * (g.h + g.gap), g.w, g.h]; };
  return {
    box: where,
    draw(c, st, o) {
      const { M, V } = st, n = M[V.last_room] + 1;
      g = { x: o.x || 0, y: o.y || 0, w: o.w || 100, h: (o.w || 100) * 0.36, gap: o.gap === undefined ? 10 : o.gap };
      if (o.live !== false) st.picture(full);
      const shown = {};
      if (o.live !== false) for (const x of [0, 1]) if (!(o.only !== undefined && o.only !== x)) { const cv = live(st, x); if (cv) shown[M[V.room + x]] = cv; }
      c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
      for (let r = 0; r < n; r++) {                // the doors between, under the rooms
        const a = where(r); if (!a) continue;
        st.links(r).forEach((l, s) => { const t = l & 0x7F; if (l === 0xFF || t <= r || s > 3) return; const b = where(t); if (!b) return; c.strokeStyle = l & 0x80 ? '#2a8a4a' : '#8a8780'; c.lineWidth = Math.max(3, g.w / 18); c.beginPath(); c.moveTo(a[0] + g.w / 2, a[1] + g.h / 2); c.lineTo(b[0] + g.w / 2, b[1] + g.h / 2); c.stroke(); });
      }
      for (let r = 0; r < n; r++) { const a = where(r); if (a) c.drawImage(shown[r] || still(st, r), ...a); }
    },
  };
}
// one of the five things, i: the briefcase as a spy carries it, the others as the lights on his trapulator
const thing = (R, i, k) => (i ? sprite(R, i - 1, R[0x149A + i - 1] & 15, k) : held(R, 0x0A, k));
root.SpyShow = { plan, thing, mount, listing, VIEW, label, box, at, font, sprite, held, shape, column, furniture, piece, paint, RGB, shows };
})(typeof window !== 'undefined' ? window : globalThis);
