// What the pages' demonstrations share, on top of port/page/stage.js: the loop that runs each stage
// while it is on the screen, its picture drawn large with the page's own marks over it, its sound,
// an on-screen joystick, and the fighters' animations played as small figures. No page's own text.
//
//   FistUI.stage(el, opts)   a stage in <div class="fs" id=...>: opts as FistStage.create's, with
//     draw(g, st, k)   the page's marks, over the picture; k pixels to one of the C64's
//     drag(st, x, at)  a fighter dragged: x the fighter, at its place. Without it none can be
//     keys: true       the arrow keys and Space are the white fighter's stick while the picture has
//                      the focus; user(st) is called at the first press, or at a drag
//     start(st)        once, as it is ready
//   Returns { st, el, cv, slow } once it has been near the screen, through start.
//   FistUI.figure(cv, seq, { colour, left, direct })   an animation played in place, round and round
//   FistUI.seq(ram, m)       the way the game plays move m and comes back from it
//   FistUI.pad(el, S)        the joystick: nine directions and fire
(function (root) {
'use strict';
const PAL = root.C64 ? C64.PAL : [], RGB = PAL.map(h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16)));
const LEFT = 32, TOP = 75, W = 320, H = 160, FRAME_MS = 1000 * 19656 / 985248;
const still = root.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
const live = [];
const near = root.IntersectionObserver ? new IntersectionObserver(es => { for (const e of es) for (const v of live) if (v.el === e.target) v.near = e.isIntersecting; }, { rootMargin: '60px' }) : null;
function watch(v) { live.push(v); v.near = !near; if (near) near.observe(v.el); }

// ---- the loop: everything on the screen, a C64 frame at a time
let last = 0;
function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min(100, now - (last || now)); last = now;
  for (const v of live) {
    if (!v.near || v.paused || document.hidden) continue;
    v.acc = (v.acc || 0) + dt / (v.slow || 1);
    let n = 0;
    while (v.acc >= FRAME_MS && n < 4) { v.acc -= FRAME_MS; n++; v.step(); }
    if (n === 4) v.acc = 0;
    if (n) v.show();
  }
}
if (root.requestAnimationFrame) requestAnimationFrame(tick);

// ---- the sound: one stage at a time, its writes to the SID through the site's live queue
const SLICES = 156, SLICE = 19656 / SLICES;
const sound = { host: null, on: null, sent: 0, pending: new Map() };
async function soundFor(S, want) {
  if (!want) { if (sound.on === S) { sound.on = null; if (sound.host) sound.host.ctx.suspend(); } return false; }
  if (!root.C64Sid || !S.st) return false;
  if (sound.on && sound.on !== S && sound.on.sw) { const o = sound.on; sound.on = null; o.sw.set(false); }
  sound.pending.clear(); sound.sent = S.st.rt.shown + 1; sound.on = S;
  if (!sound.host) sound.host = await C64Sid.host({ live: true, gain: 0.5, filter: '6581', digi: 2, period: SLICE });
  await sound.host.ctx.resume();
  return true;
}
function hear(S) {
  S.st.rt.onSid((r, v, t) => {
    if (sound.on !== S) return;
    const at = Math.floor(t / 19656), f = Math.max(sound.sent, at);
    let w = sound.pending.get(f); if (!w) sound.pending.set(f, w = Array.from({ length: SLICES }, () => []));
    w[f === at ? Math.floor(t % 19656 / SLICE) : 0].push(r, v);
  });
}
function send(S) {
  if (sound.on !== S || !sound.host) return;
  for (; sound.sent <= S.st.rt.shown; sound.sent++) { sound.host.push(sound.pending.get(sound.sent) || Array.from({ length: SLICES }, () => [])); sound.pending.delete(sound.sent); }
}

// ---- a stage
const need = 'This demonstration reads the game’s bytes and the site’s shared scripts: open the page from the built site.';
let ramP = null;
const ram = () => ramP || (ramP = C64.load('listing.json').then(G => G.ram));
function stage(el, o) {
  const cv = el.querySelector('canvas') || el.insertBefore(document.createElement('canvas'), el.firstChild);
  const k = o.k || 3, top = o.top === undefined ? TOP : o.top, h = o.h || H;
  cv.width = W * k; cv.height = h * k; cv.className = 'fs-cv';
  const S = { el, cv, k, st: null, slow: 1, paused: true, sw: null, F: null };
  if (typeof C64 === 'undefined' || typeof FistPort === 'undefined') { el.insertAdjacentHTML('beforeend', '<p class="fx-need">' + need + '</p>'); return S; }
  const g = cv.getContext('2d'), off = document.createElement('canvas'); off.width = W; off.height = h;
  const og = off.getContext('2d'), img = og.createImageData(W, h);
  S.show = () => {
    if (!S.F) return;
    const p = C64.renderFrame(S.F).px, d = img.data;
    for (let y = 0, q = 0; y < h; y++) for (let x = 0, i = (y + top) * 384 + LEFT; x < W; x++, i++, q += 4) { const c = RGB[p[i]]; d[q] = c[0]; d[q + 1] = c[1]; d[q + 2] = c[2]; d[q + 3] = 255; }
    og.putImageData(img, 0, 0);
    g.imageSmoothingEnabled = false; g.drawImage(off, 0, 0, W * k, h * k);
    if (o.draw) o.draw(g, S.st, k);
  };
  S.step = () => { S.F = S.st.frame(); send(S); };
  const bar = el.querySelector('.fs-bar') || el.appendChild(Object.assign(document.createElement('div'), { className: 'fs-bar' }));
  const pause = bar.appendChild(Object.assign(document.createElement('button'), { type: 'button', className: 'fx-btn fs-pause', textContent: 'Pause' }));
  const setPause = p => { S.paused = p; pause.textContent = p ? 'Run' : 'Pause'; pause.setAttribute('aria-pressed', String(p)); if (p) soundFor(S, false), S.sw && S.sw.on && S.sw.set(false); };
  pause.onclick = () => setPause(!S.paused);
  if (o.sound !== false && root.Sound) {
    const b = bar.appendChild(Object.assign(document.createElement('button'), { type: 'button', className: 'fx-btn', textContent: '🔊 Sound' }));
    b.setAttribute('data-sound', ''); b.setAttribute('aria-pressed', 'false');
    S.sw = Sound.attach(b, on => soundFor(S, on), { widget: true });
  }
  // the machine is made as the picture comes near the screen
  const io = near ? new IntersectionObserver(async es => {
    if (!es.some(e => e.isIntersecting)) return;
    io.disconnect(); await go();
  }, { rootMargin: '500px' }) : null;
  async function go() {
    try {
      S.st = FistStage.create(await ram(), o).boot();
      hear(S);
      if (o.start) o.start(S.st, S);
      S.F = S.st.frame(); S.show();
      setPause(!!still);
      watch(S);
      el.dataset.ready = '1';
    } catch (e) { console.error(e); el.insertAdjacentHTML('beforeend', '<p class="fx-need">' + need + '</p>'); }
  }
  if (io) io.observe(el); else go();
  S.touched = false;
  const user = () => { if (S.paused && S.st) setPause(false); if (!S.touched) { S.touched = true; if (o.user) o.user(S.st, S); } };
  S.user = user;
  if (o.drag) {
    let who = -1, dx = 0;
    const at = e => { const r = cv.getBoundingClientRect(); return ((e.clientX - r.left) / r.width * W - 12) / 2; };
    cv.style.touchAction = 'pan-y'; cv.style.cursor = 'grab';
    cv.addEventListener('pointerdown', e => {
      if (!S.st) return;
      const x = at(e), d = [0, 1].map(i => Math.abs(S.st.x(i) - x));
      who = d[0] < d[1] ? 0 : 1; if (d[who] > 26) { who = -1; return; }
      dx = S.st.x(who) - x; cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing'; user();
    });
    cv.addEventListener('pointermove', e => { if (who >= 0) o.drag(S.st, who, Math.max(4, Math.min(0x90, at(e) + dx))); });
    const drop = () => { who = -1; cv.style.cursor = 'grab'; };
    cv.addEventListener('pointerup', drop); cv.addEventListener('pointercancel', drop);
  }
  if (o.keys) {
    cv.tabIndex = 0;
    const KEYS = { ArrowUp: 1, ArrowDown: 2, ArrowLeft: 4, ArrowRight: 8, ' ': 16, x: 16, X: 16 };
    let held = 0;
    S.setStick = v => { held = v; if (!S.st) return; S.st.free = S.st.free || []; S.st.free[0] = held !== 0; S.st.stick[0] = 0x1F ^ held; if (held) user(); if (S.onStick) S.onStick(held); };
    cv.addEventListener('keydown', e => { const b = KEYS[e.key]; if (!b || e.ctrlKey || e.metaKey || e.altKey) return; e.preventDefault(); if (!(held & b)) S.setStick(held | b); });
    cv.addEventListener('keyup', e => { const b = KEYS[e.key]; if (b) { e.preventDefault(); S.setStick(held & ~b); } });
    cv.addEventListener('blur', () => S.setStick(0));
    cv.addEventListener('pointerdown', () => cv.focus({ preventScroll: true }));
  }
  return S;
}
// the middle of a fighter standing at place x, and the floor under his feet, in the picture's pixels
const mid = x => 2 * x + 12, FLOOR = 134;
// words over the picture, in a box dark enough to read them on any backdrop
function say(g, text, x, y, k, colour, size) {
  g.font = '700 ' + Math.round((size || 9) * k) + 'px Lato, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const w = g.measureText(text).width / 2 + 5 * k, h = (size || 9) * k * 0.85;
  x = Math.max(w + 2, Math.min(g.canvas.width - w - 2, x * k)); y *= k;
  g.fillStyle = 'rgba(35,38,45,.86)'; g.beginPath(); if (g.roundRect) g.roundRect(x - w, y - h, 2 * w, 2 * h, 3 * k); else g.rect(x - w, y - h, 2 * w, 2 * h); g.fill();
  g.fillStyle = colour || '#fff'; g.fillText(text, x, y + k * 0.4);
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
}

// ---- the figures: poses put together from the game's cells as its sprite builder does it
const poses = new Map();
function pose(M, f, colour, left, direct) {
  const key = [f, colour, left ? 1 : 0, direct ? 1 : 0].join();
  let c = poses.get(key);
  if (c) return c;
  c = document.createElement('canvas'); c.width = 72; c.height = 63;
  const g = c.getContext('2d'), im = g.createImageData(72, 63), col = [null, RGB[0], RGB[colour], RGB[10]];
  for (let s = 0; s < 9; s++) {
    const cell = M[0x7AE0 + s * 79 + f];
    if (!cell) continue;
    const base = (direct ? 0xC000 : 0x8000) + 64 * cell, sx = (s % 3) * 24, sy = Math.floor(s / 3) * 21;
    dot(im, 72, M, base, sx, sy, col, left ? 71 : -1);
  }
  g.putImageData(im, 0, 0); poses.set(key, c);
  return c;
}
// one multicolour sprite into an image w wide; turn, the column its picture is turned round, or -1
function dot(im, w, M, base, sx, sy, col, turn) {
  for (let r = 0; r < 21; r++) for (let q = 0; q < 12; q++) {
    const v = (M[base + r * 3 + (q >> 2)] >> (6 - 2 * (q & 3))) & 3;
    if (!v) continue;
    for (let i = 0; i < 2; i++) { let x = sx + q * 2 + i; if (turn >= 0) x = turn - x; const o = ((sy + r) * w + x) * 4; im.data[o] = col[v][0]; im.data[o + 1] = col[v][1]; im.data[o + 2] = col[v][2]; im.data[o + 3] = 255; }
  }
}
function sprite(M, base, colour) {
  const c = document.createElement('canvas'); c.width = 24; c.height = 21;
  const g = c.getContext('2d'), im = g.createImageData(24, 21);
  dot(im, 24, M, base, 0, 0, [null, RGB[0], RGB[colour], RGB[10]], -1); g.putImageData(im, 0, 0);
  return c;
}
const s8 = v => (v << 24) >> 24;
function steps(M, m) {
  const w = a => M[a] | M[a + 1] << 8, out = [];
  for (let a = w(0x7720 + 2 * m); a < w(0x7722 + 2 * m); a += 4) out.push([M[a], M[a + 1], s8(M[a + 2]), s8(M[a + 3])]);
  return out;
}
// A move as [ticks, frame, dx, dy] from standing and back to it: a held pose is held and then
// played backwards, the low moves start from the crouch and go back to it
function seq(M, m) {
  const f = steps(M, m), back = s => s.slice().reverse().map(([t, p, x, y]) => [t, p, -x, -y]), rest = [[26, 0, 0, 0]];
  if (m === 1) return [[50, 0, 0, 0]];
  const held = M[N().move_end_kind + m] === 0, pause = [[14, f[f.length - 1][1], 0, 0]];
  const body = m === 0x15 ? back(f) : held && m < 0x19 ? f.concat(pause, back(f)) : f;
  if ([7, 0x0A, 0x10].includes(m)) { const c = steps(M, 4); return rest.concat(c, body, back(c)); }
  if (m === 0x11) { const t = steps(M, 0x12); return rest.concat(t, f, pause, back(steps(M, 0x15))); }
  if (m >= 0x16) return rest.concat(body, [[36, f[f.length - 1][1], 0, 0]]);
  return m === 2 || m === 3 ? body : rest.concat(body);
}
const N = () => root.FistNames;
function figure(cv, M, list, o = {}) {
  const k = o.k || 2, w = cv.width = (o.w || 148) * k, h = cv.height = (o.h || 102) * k, g = cv.getContext('2d');
  const total = list.reduce((a, s) => a + s[0], 0);
  let xs = [0], ys = [0], x = 0, y = 0;
  for (const s of list) { x += s[0] * s[2]; y += s[0] * s[3]; xs.push(x); ys.push(y); }
  const lo = Math.min(...xs), hi = Math.max(...xs), wrap = o.wrap, sgn = o.left ? -1 : 1;
  const F = { el: cv, t: 0, i: 0, n: 0, x: 0, y: 0, paused: !!still };
  F.step = () => { const s = list[F.i]; F.x += s[2]; F.y += s[3]; if (++F.n >= s[0]) { F.n = 0; F.i++; if (F.i >= list.length) { F.i = 0; if (!wrap) F.x = F.y = 0; if (o.end) o.end(); } } F.t++; };
  F.show = () => {
    g.fillStyle = o.bg || '#edf171'; g.fillRect(0, 0, w, h); g.imageSmoothingEnabled = false;
    const mx = wrap ? 0 : -(lo + hi);
    let px = (w / k - 72) / 2 + sgn * (F.x * 2 + mx); const py = h / k - 70 + F.y * 2;
    if (wrap) { const r = w / k + 72; px = ((px + 72) % r + r) % r - 72; }
    const f = list[F.i][1], im = pose(M, f, o.colour === undefined ? 1 : o.colour, o.left, o.direct);
    g.drawImage(im, Math.round(px) * k, py * k, 72 * k, 63 * k);
    if (o.mark && f === o.mark) { g.fillStyle = '#d04a3a'; g.fillRect(0, h - 4 * k, w, 4 * k); }
    if (o.after) o.after(g, F, k);
  };
  F.total = total; F.show();
  watch(F);
  return F;
}

// ---- a backdrop, unpacked from the game's bytes by its own two unpackers (port/page/rules.js), 320 x 96
function scene(cv, M, n, upTo) {
  const m = new Uint8Array(65536), order = FIST.unpackBitmap(M, n, m), g = cv.getContext('2d'), im = g.createImageData(320, 96);
  FIST.unpackColour(M, n, m);
  let seen = null;
  if (upTo !== undefined && upTo < order.length) { seen = new Uint8Array(65536); for (let i = 0; i < upTo; i++) seen[order[i]] = 1; }
  for (let y = 0; y < 96; y++) for (let x = 0; x < 160; x++) {
    const row = 5 + (y >> 3), col = x >> 2, a = 0xE000 + row * 320 + col * 8 + (y & 7), sc = m[0xCC00 + row * 40 + col];
    const v = (m[a] >> (6 - 2 * (x & 3))) & 3, c = seen && !seen[a] ? RGB[12] : RGB[v === 0 ? 1 : v === 1 ? sc >> 4 : v === 2 ? sc & 15 : m[0xD800 + row * 40 + col] & 15];
    for (let i = 0; i < 2; i++) { const o = (y * 320 + x * 2 + i) * 4; im.data[o] = c[0]; im.data[o + 1] = c[1]; im.data[o + 2] = c[2]; im.data[o + 3] = 255; }
  }
  g.putImageData(im, 0, 0);
  return order.length;
}

// The judge drawn into backdrop n, with the two sprites that raise his flag for the winner (0 white,
// 1 red, none: null), as show_judge_decision puts them there; a crop of w x h round him, on g at 0, 0
function judge(g, M, n, winner, k, w, h) {
  const c = document.createElement('canvas'); c.width = 320; c.height = 160;
  const q = c.getContext('2d'), sc = document.createElement('canvas'); sc.width = 320; sc.height = 96; scene(sc, M, n);
  q.fillStyle = '#edf171'; q.fillRect(0, 0, 320, 160); q.drawImage(sc, 0, 0);
  const N_ = N(), ptr = M[N_.judge_sprite_ptrs + n], x = (M[N_.judge_x_lo + n] | (M[N_.scene_sprite67_xmsb + n] & 0x40 ? 256 : 0)) - 24, y = M[N_.scene_sprite6_y + n] + 1 - 91;
  if (winner !== null) {
    const low = ptr === 0x5C;
    q.drawImage(sprite(M, 0xC000 + 0x51 * 64, winner + 1), x + (low ? -2 : 4), y + (low ? 6 : 0));
    q.drawImage(sprite(M, 0xC000 + ptr * 64, 12), x, y);
  }
  const cx = Math.max(0, Math.min(320 - w, x + 12 - w / 2)), cy = Math.max(0, Math.min(160 - h, y + 14 - h / 2));
  g.imageSmoothingEnabled = false; g.drawImage(c, cx, cy, w, h, 0, 0, w * k, h * k);
}

// ---- the joystick
function pad(el, S) {
  const D = [['↖', 5], ['↑', 1], ['↗', 9], ['←', 4], ['●', 0], ['→', 8], ['↙', 6], ['↓', 2], ['↘', 10]];
  const NAME = { 5: 'up and left', 1: 'up', 9: 'up and right', 4: 'left', 0: 'centre', 8: 'right', 6: 'down and left', 2: 'down', 10: 'down and right' };
  el.setAttribute('data-own-look', ''); el.classList.add('fs-pad');
  let dir = 0, fire = false;
  const grid = el.appendChild(Object.assign(document.createElement('div'), { className: 'fs-dirs' })), bs = [];
  for (const [a, b] of D) {
    const e = grid.appendChild(Object.assign(document.createElement('button'), { type: 'button', textContent: a }));
    e.setAttribute('aria-label', 'Stick ' + NAME[b]); bs.push([e, b]);
    const down = ev => { ev.preventDefault(); if (e.setPointerCapture && ev.pointerId !== undefined) e.setPointerCapture(ev.pointerId); dir = b; send_(); };
    const up = () => { if (dir === b) { dir = 0; send_(); } };
    e.addEventListener('pointerdown', down); e.addEventListener('pointerup', up); e.addEventListener('pointercancel', up);
    e.addEventListener('keydown', ev => { if ((ev.key === 'Enter' || ev.key === ' ') && !ev.repeat) down(ev); });
    e.addEventListener('keyup', ev => { if (ev.key === 'Enter' || ev.key === ' ') up(); });
    e.addEventListener('contextmenu', ev => ev.preventDefault());
  }
  const f = el.appendChild(Object.assign(document.createElement('button'), { type: 'button', className: 'fs-fire', textContent: 'FIRE' }));
  f.setAttribute('aria-pressed', 'false');
  f.onclick = () => { fire = !fire; send_(); };
  function send_() { S.setStick(dir | (fire && dir ? 16 : 0)); show(dir | (fire ? 16 : 0)); }
  function show(v) { for (const [e, b] of bs) e.classList.toggle('on', b === (v & 15)); const on = !!(v & 16) || fire; f.classList.toggle('on', on); f.setAttribute('aria-pressed', String(on)); }
  S.onStick = v => show(v | (fire ? 16 : 0));
  show(0);
}
const MOVES = { 1: 'stand', 2: 'walk forward', 3: 'walk back', 4: 'crouch', 5: 'jump', 6: 'high punch', 7: 'low punch', 8: 'somersault back', 9: 'somersault forward',
  0x0A: 'foot sweep', 0x0B: 'low kick', 0x0C: 'middle kick', 0x0D: 'high kick', 0x0E: 'flying kick', 0x0F: 'back kick', 0x10: 'back sweep', 0x11: 'spinning kick', 0x12: 'turn round',
  0x13: 'low block', 0x14: 'high block', 0x15: 'back from the spinning kick', 0x16: 'fall backwards', 0x17: 'bow', 0x18: 'middle punch', 0x19: 'winner’s bow', 0x1A: 'fall forwards', 0x1B: 'double over' };
const cap = s => s[0].toUpperCase() + s.slice(1);
root.FistUI = { stage, figure, seq, steps, pose, sprite, scene, judge, pad, say, mid, FLOOR, MOVES, cap, ram, PAL, BLOWS: [0x0E, 0x11, 6, 7, 0x0D, 0x0F, 0x10, 0x18, 0x0A, 0x0B, 0x0C], live };
})(typeof window !== 'undefined' ? window : globalThis);
