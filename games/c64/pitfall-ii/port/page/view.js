// A demonstration on a page: the game running from a place in the cavern (page/stage.js) at the C64's
// speed while it is on the screen, drawn from above (page/draw.js) or as the game's own screen. Harry
// plays the scene's script until the reader takes him over, with the arrows and Space once the picture
// has the focus, or the buttons under it.
//
//   const v = PFView.mount(element, scene)
//     scene    the stage's scene (col, row, x, h, state, ...), and
//       title    what the picture shows, for a reader who hears the page
//       size     [w, h] in the game's pixels: a part of the cavern, which follows Harry; at [x, y] holds
//                it to one place, or at(st) gives it
//       screen   true for the game's own screen in place of that, crop [x, y, w, h] of its 384 by 272
//       steer    false for a scene the reader does not steer; hint, the line on how to
//       script   f(st, v): the stick for the next frame while the reader has not taken over
//       tick     f(st, v) before each frame; draw  f(ctx, st, v, k) over the picture, in the cavern's
//                pixels (the screen's, for a screen), k the canvas pixels to one of them
//       picture  f(idx, w, h, st, v), colour numbers, for a picture of the scene's own
//       begin    f(st, v) when the scene opens and after v.restart(); controls  f(v), its buttons, once
//       back     f(st): true when the scene should start again by itself, a second and a half later
//   v.st, v.restart(change), v.button(label, f), v.choice(labels, at, f), v.pop(x, y, text), v.say(html),
//   v.speed (frames for one), v.slow (its opposite), v.map (the whole cavern), v.world (its creatures), v.run(n) for a test
//   PFView.map(canvas, o)    the whole cavern, small, its creatures moving: o.stage() a stage whose Harry
//                it marks, o.pick(col, row, x, h) when the reader chooses a place, o.draw over it
//   PFView.pane(canvas, { x, y, w, h })   a piece of the cavern, its creatures moving
//   PFView.icon(canvas, { shapes, colour, every, tall, back })   a figure moving in a table
(function (root) {
'use strict';
const doc = root.document, D = root.PFDraw, S = root.PFStage;
const RGB = root.C64.PAL.map(h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16)));
const INK = new Uint32Array(256);                    // a colour number's pixel; 255 is clear
RGB.forEach(([r, g, b], c) => { INK[c] = (255 << 24 | b << 16 | g << 8 | r) >>> 0; });
const FRAME_MS = 1000 * 19656 / 985248;
const still = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
let shared = null;

// what the page's scenes share: the stock, the cavern's picture and the creatures of every band
function load() {
  if (!shared) shared = root.C64.load('listing.json').then(L => {
    const stock = S.stock({ ram: L.ram, cost: root.PF_COST });
    return { ram: L.ram, stock, whole: D.cavern(stock.mem), world: S.cavern(stock), clock: 0 };
  });
  return shared;
}
const worldAt = (sh, n) => { if (sh.clock !== n) { sh.clock = n; sh.world.tick(n); sh.world.M[0x59] = n & 255; } return sh.world.things; };
function paint(cv, w, h, idx) {                      // colour numbers on a small canvas
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; cv.img = null; }
  const ctx = cv.getContext('2d'), img = cv.img || (cv.img = ctx.createImageData(w, h)), px = new Uint32Array(img.data.buffer);
  for (let i = 0; i < idx.length; i++) px[i] = INK[idx[i]];
  ctx.putImageData(img, 0, 0);
}

// ---- a scene's sound: its writes to the SID, a frame's as the frame is shown
function voice() {
  let host = null, on = false, writes = [];
  return {
    hear(st, now) { st.rt.onSid((r, x) => { if (on && now() === st) writes.push(r, x); }); },
    async set(want, st) {
      on = want; writes = [];
      if (on && !host) {
        try { host = await root.C64Sid.host({ live: true, gain: 0.5 }); } catch (e) { on = false; }
        if (host && st()) host.push([Array.from(st().rt.sidw.subarray(0, 25)).flatMap((x, r) => [r, x])]);
      }
      if (host) { if (on) host.ctx.resume(); else host.ctx.suspend(); }
      return on;
    },
    frame() { if (on && host) host.push([writes]); writes = []; },
    skip() { writes = []; },
    hold(quiet) { if (host && on) { if (quiet) host.ctx.suspend(); else host.ctx.resume(); } },
    get on() { return on; },
  };
}

const KEYS = { ArrowUp: 1, ArrowDown: 2, ArrowLeft: 4, ArrowRight: 8, Space: 16 };
const PAD = [[4, '←', 'Left'], [8, '→', 'Right'], [1, '↑', 'Up'], [2, '↓', 'Down'], [16, 'Jump', 'Jump']];
const views = [];
function mount(el, scene) {
  const steer = scene.steer !== false, [w, h] = scene.screen ? (scene.crop || [32, 39, 320, 192]).slice(2) : scene.size || [320, 144];
  const K = scene.scale || Math.max(2, Math.round(900 / w));
  el.classList.add('pv');
  el.innerHTML = '<div class="pv-bar"></div><div class="pv-pic"><canvas role="img"></canvas><p class="pv-wait">Opening the cavern…</p></div><div class="pv-pad"></div><p class="pv-say" aria-live="polite"></p>';
  const q = s => el.querySelector(s), bar = q('.pv-bar'), cv = q('canvas'), wait = q('.pv-wait'), pad = q('.pv-pad'), said = q('.pv-say');
  cv.width = w * K; cv.height = h * K; cv.setAttribute('aria-label', scene.title || 'Harry in the cavern');
  const small = doc.createElement('canvas'), idx = new Uint8Array(w * h), ctx = cv.getContext('2d');
  const v = { el, cv, scene, bar, k: K, w, h, st: null, speed: 1, slow: 1, seen: false, touched: false, pops: [], held: 0, x0: 0, y0: 0, still: 0 };
  const sound = voice();

  v.button = (label, f, pressed) => {
    const b = doc.createElement('button');
    b.type = 'button'; b.textContent = label;
    if (pressed !== undefined) b.setAttribute('aria-pressed', String(pressed));
    b.onclick = () => { v.moved = true; if (v.st) f(b); };
    bar.insertBefore(b, bar.querySelector('.pv-last'));
    return b;
  };
  v.choice = (labels, at, f) => {
    const all = labels.map((label, i) => v.button(label, () => { v.chosen(i); f(i); }, i === at));
    v.chosen = i => all.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    return all;
  };
  v.say = t => { if (said.innerHTML !== t) said.innerHTML = t; };
  v.pop = (x, y, text, colour = '#fff') => v.pops.push({ x, y, text, colour, at: v.st.frames });
  v.restart = change => {
    if (!v.sh) return;
    if (change) Object.assign(scene, change);
    v.st = S.create(v.sh.stock, scene);
    v.pops = []; v.touched = false; v.held = 0; v.still = 0; v.snap = true;
    sound.hear(v.st, () => v.st);
    if (scene.begin) scene.begin(v.st, v);
    draw();
  };
  // Harry somewhere else in the same scene
  v.place = o => { v.touched = false; v.still = 0; v.st.place(o); v.snap = true; draw(); };
  const step = quiet => {
    const st = v.st;
    if (scene.tick) scene.tick(st, v);
    const bits = v.touched || v.held ? v.held : scene.script ? scene.script(st, v) || 0 : 0;
    v.bits = bits;
    st.frame(bits);
    if (scene.after) scene.after(st, v);
    if (quiet) sound.skip(); else sound.frame();
    if (scene.back && scene.back(st, v)) { if (++v.still > 75) v.restart(); } else v.still = 0;
  };
  v.run = (n, until) => { let i = 0; for (; i < n; i++) { step(true); if (until && until(v.st)) break; } draw(); return i; };

  function look(st) {                                // the view's corner: held, or following Harry
    if (scene.at) return typeof scene.at === 'function' ? scene.at(st, v) : scene.at;
    const a = st.harry(), want = [Math.max(0, Math.min(S.WIDE - w, a.x + 12 - w / 2)), Math.max(0, Math.min(S.TALL - h, a.y + 12 - h / 2))];
    if (v.snap) { v.snap = false; return want; }
    const near = (from, to, slack) => (to > from + slack ? to - slack : to < from - slack ? to + slack : from);
    return [near(v.x0, want[0], w / 6), near(v.y0, want[1], h / 6)];
  }
  function draw() {
    const st = v.st;
    if (!st) return;
    if (scene.picture) scene.picture(idx, w, h, st, v);
    else if (scene.screen) {
      const [cx, cy] = scene.crop || [32, 39], F = root.C64.renderFrame((scene.frame || (f => f))(st.last || st.rt.lastFrame(), v));
      for (let y = 0; y < h; y++) idx.set(F.px.subarray((y + cy) * F.w + cx, (y + cy) * F.w + cx + w), y * w);
      v.x0 = cx; v.y0 = cy;
    } else {
      [v.x0, v.y0] = look(st).map(Math.round);
      const clock = st.M[0x27], own = st.M[0x4E], first = S.lineY(st.M, S.bandLine(st.M, 0));
      const rest = scene.world === false ? [] : worldAt(v.sh, clock).filter(t => t.col !== own || t.y < first - 24 || t.y > first + 5 * 48);
      D.scene(idx, w, h, v.x0, v.y0, v.sh.whole, st, scene.hold ? [] : rest);
    }
    paint(small, w, h, idx);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false;
    ctx.drawImage(small, 0, 0, cv.width, cv.height);
    ctx.setTransform(K, 0, 0, K, -K * v.x0, -K * v.y0);
    if (scene.draw) scene.draw(ctx, st, v, K);
    v.pops = v.pops.filter(p => st.frames - p.at < 70);
    for (const p of v.pops) { const age = (st.frames - p.at) / 70; ctx.globalAlpha = Math.min(1, 2.5 * (1 - age)); label(ctx, p.x, p.y - 14 * age, p.text, p.colour, w / 40); }
    ctx.globalAlpha = 1;
  }
  v.draw = draw;

  // ---- the reader's hand
  const take = bits => { if (bits) v.touched = true; v.moved = true; v.held = bits; };
  if (steer) {
    cv.tabIndex = 0;
    cv.addEventListener('keydown', e => { if (!v.st || !KEYS[e.code] || e.metaKey || e.ctrlKey || e.altKey) return; e.preventDefault(); take(v.held | KEYS[e.code]); });
    cv.addEventListener('keyup', e => { if (!KEYS[e.code]) return; e.preventDefault(); v.held &= ~KEYS[e.code]; });
    cv.addEventListener('blur', () => { v.held = 0; });
    for (const [bit, text, name] of PAD) {
      const b = doc.createElement('button'); b.type = 'button'; b.textContent = text; b.setAttribute('aria-label', name); b.dataset.bit = bit;
      const up = () => { v.held &= ~bit; };
      b.addEventListener('pointerdown', e => { e.preventDefault(); if (!v.st) return; b.setPointerCapture(e.pointerId); take(v.held | bit); });
      for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, up);
      b.addEventListener('keydown', e => { if ((e.code === 'Enter' || e.code === 'Space') && v.st) { e.preventDefault(); take(v.held | bit); } });
      b.addEventListener('keyup', up); b.addEventListener('contextmenu', e => e.preventDefault());
      pad.appendChild(b);
    }
    pad.insertAdjacentHTML('beforeend', '<span class="pv-hint">' + (scene.hint || 'Hold a button, or click the picture and use the arrow keys and Space.') + '</span>');
  }

  // ---- its place in the page: opened when it comes near, run while it is seen
  const last = doc.createElement('span'); last.className = 'pv-last'; bar.appendChild(last);
  if (scene.again !== false) { const b = doc.createElement('button'); b.type = 'button'; b.textContent = 'Start again'; b.dataset.act = 'again'; b.onclick = () => { v.moved = true; v.restart(); }; last.appendChild(b); }
  if (scene.sound !== false && root.Sound) {
    const b = doc.createElement('button'); b.type = 'button'; b.setAttribute('data-sound', ''); b.setAttribute('aria-pressed', 'false'); b.textContent = '🔊 Sound'; last.appendChild(b);
    root.Sound.attach(b, on => sound.set(on, () => v.st), { widget: true });
  }
  if (scene.controls) scene.controls(v);
  let acc = 0, before = 0;
  // began: when this turn of all the page's scenes began. Once the turn has taken 40 ms the frames still
  // owed are dropped, so a slow machine sees a slower Harry, not a stuck page
  v.loop = (now, began) => {
    if (!v.seen || !v.st || v.broken || (still && !v.moved)) { before = now; return; }
    acc += Math.min(100, now - (before || now)) / v.slow; before = now;
    let n = 0;
    try {
      while (acc >= FRAME_MS) { acc -= FRAME_MS; for (let k = 0; k < v.speed; k++) step(k > 0); n++; if (acc >= FRAME_MS && performance.now() - began > 40) acc = 0; }
      if (n) draw();
    } catch (e) { v.broken = true; wait.hidden = false; wait.textContent = 'The scene stopped: ' + e.message; console.error(e); }
  };
  let opened = false;
  const open = async () => {
    try { v.sh = await load(); v.whole = v.sh.whole; v.restart(); wait.hidden = true; el.dataset.ready = '1'; if (scene.ready) scene.ready(v); } catch (e) { wait.textContent = 'Nothing to show: ' + e.message + '.'; console.error(e); }
  };
  new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting && !opened) { opened = true; open(); } }, { rootMargin: '400px' }).observe(el);
  new IntersectionObserver(es => { for (const e of es) { v.seen = e.isIntersecting; sound.hold(!v.seen); } }, { threshold: 0.15 }).observe(cv);
  views.push(v); scene.view = v;
  return v;
}

// text with a dark edge, readable over any picture
function label(ctx, x, y, text, colour = '#fff', size = 9, align = 'center') {
  ctx.font = '700 ' + size + 'px "IBM Plex Mono",monospace'; ctx.textAlign = align; ctx.lineJoin = 'round';
  ctx.lineWidth = size / 3; ctx.strokeStyle = '#000'; ctx.strokeText(text, x, y); ctx.fillStyle = colour; ctx.fillText(text, x, y);
}

// ---- the whole cavern, small
const maps = [];
function map(cv, o = {}) {
  const k = o.scale || 0.5, m = { cv, o, seen: false, n: 0 };
  cv.width = S.WIDE * k; cv.height = S.TALL * k;
  const ctx = cv.getContext('2d'), base = doc.createElement('canvas'), cut = new Map();
  // the cavern stands still under its creatures: drawn once, and each figure and strip of water kept too
  const piece = (key, w, h, f) => { let c = cut.get(key); if (!c) { const idx = new Uint8Array(w * h).fill(255); f(idx); c = doc.createElement('canvas'); paint(c, w, h, idx); cut.set(key, c); } return c; };
  m.draw = (n = m.n) => {
    if (!m.sh) return;
    m.n = n;
    const M = m.sh.world.M, things = worldAt(m.sh, n);
    if (!base.width || base.width !== cv.width) {
      const full = doc.createElement('canvas'); paint(full, S.WIDE, S.TALL, m.sh.whole);
      base.width = cv.width; base.height = cv.height; base.getContext('2d').drawImage(full, 0, 0, cv.width, cv.height);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(base, 0, 0);
    ctx.setTransform(k, 0, 0, k, 0, 0); ctx.imageSmoothingEnabled = k < 1;
    for (const [row, col, r] of D.surfaces(M)) ctx.drawImage(piece('w' + [row, col, r, (n & 0x38)], 320, 8, i => { for (let y = 0; y < 8; y++) i.set(m.sh.whole.subarray((48 * row + 8 * r + y) * S.WIDE + 320 * col, (48 * row + 8 * r + y) * S.WIDE + 320 * col + 320), y * 320); D.water(i, 320, 320 * col, 48 * row + 8 * r, 8, M, n); }), 320 * col, 48 * row + 8 * r);
    if (!o.things || o.things()) for (const t of things) ctx.drawImage(piece([t.shape, t.colour, t.tall], 24, t.tall ? 42 : 21, i => D.sprite(i, 24, t.tall ? 42 : 21, 0, 0, M, t.shape, t.colour, t.tall)), t.x, t.y);
    if (o.draw) o.draw(ctx, m, k);
    const st = o.stage && o.stage();
    if (st) { const a = st.harry(), r = 40 + 6 * Math.sin(n / 6); ctx.lineWidth = 3 / k * 0.8; ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.arc(a.x + 12, a.y + 11, r, 0, 7); ctx.stroke(); ctx.fillStyle = '#58ff7a'; ctx.beginPath(); ctx.arc(a.x + 12, a.y + 11, 7, 0, 7); ctx.fill(); }
  };
  if (o.pick) {
    cv.classList.add('pv-pick');
    const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * S.WIDE, (e.clientY - r.top) / r.height * S.TALL]; };
    cv.addEventListener('click', e => { const [x, y] = at(e); if (m.sh) o.pick(...m.where(x, y), x, y); });
  }
  // a point of the picture as a place: column, the map row whose floor is the next one below, harry_x, and
  // his height over that floor with the point at his waist
  m.where = (x, y) => {
    const col = Math.max(0, Math.min(7, Math.floor(x / 320))), row = Math.max(0, Math.min(28, Math.floor(y / 48) - 2));
    return [col, row, Math.max(0x13, Math.min(0x9A, Math.round((x - 320 * col + 12) / 2))), Math.max(0, Math.min(0x2F, 48 * (row + 3) - Math.round(y) - 10))];
  };
  let opened = false;
  new IntersectionObserver(es => { for (const e of es) { m.seen = e.isIntersecting; if (e.isIntersecting && !opened) { opened = true; load().then(sh => { m.sh = sh; m.draw(); cv.dataset.ready = '1'; if (o.ready) o.ready(m); }, e => { if (o.fail) o.fail(e); console.error(e); }); } } }, { rootMargin: '200px' }).observe(cv);
  maps.push(m);
  return m;
}

// ---- a piece of the cavern as it lives, w by h from (x, y), with no Harry in it: o { x, y, w, h }
const panes = [];
function pane(cv, o) {
  const p = { cv, o, on: false, idx: new Uint8Array(o.w * o.h) };
  cv.width = o.w; cv.height = o.h;
  p.draw = n => { const t = worldAt(p.sh, n); D.scene(p.idx, o.w, o.h, o.x, o.y, p.sh.whole, null, t, p.sh.world.M); paint(cv, o.w, o.h, p.idx); };
  new IntersectionObserver(es => { for (const e of es) p.on = e.isIntersecting; }, { rootMargin: '50px' }).observe(cv);
  load().then(sh => { p.sh = sh; p.draw(0); cv.dataset.ready = '1'; }).catch(() => {});
  panes.push(p);
  return p;
}

// ---- small figures
const icons = [];
function icon(cv, what) {
  const i = { cv, what, on: false }; icons.push(i); near.observe(cv);
  load().then(sh => { icons.mem = sh.stock.mem; drawIcon(i, 0); }).catch(() => {});
  return cv;
}
const near = new IntersectionObserver(es => { for (const e of es) { const i = icons.find(k => k.cv === e.target); if (i) i.on = e.isIntersecting; } }, { rootMargin: '100px' });
function drawIcon({ cv, what }, n) {
  const w = 24, h = what.tall ? 42 : 21, idx = new Uint8Array(w * h).fill(what.back || 0), M = icons.mem;
  const colour = typeof what.colour === 'function' ? what.colour(n) : what.colour === undefined ? 5 : what.colour;
  const shape = typeof what.shapes === 'function' ? what.shapes(n) : what.shapes[Math.floor(n / (what.every || 8)) % what.shapes.length];
  D.sprite(idx, w, h, 0, 0, M, shape, colour, what.tall);
  paint(cv, w, h, idx);
}
let frame = -1;
root.requestAnimationFrame(function loop(now) {
  root.requestAnimationFrame(loop);
  const began = performance.now(), f = Math.floor(now / FRAME_MS);
  for (const v of views) v.loop(now, began);
  if (still || f === frame) return;
  for (const p of panes) if (p.on && p.sh) p.draw(f);
  if (f >> 1 !== frame >> 1) { for (const m of maps) if (m.seen && m.sh) m.draw(f); }
  frame = f;
  if (icons.mem) for (const i of icons) if (i.on) drawIcon(i, f);
});
root.PFView = { mount, map, pane, icon, load, label, paint, views, maps, INK, RGB };
})(typeof window !== 'undefined' ? window : globalThis);
