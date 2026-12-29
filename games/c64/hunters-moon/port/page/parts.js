// What the pages' demonstrations share beside the lab (page/lab.js): the joystick under a picture, the
// sound switch, and the small pictures of single things that stand in tables and captions.
//
//   HunterParts.stick(box, lab, { fire, canvas, ways })
//     box     where the pad's buttons go; canvas takes the arrow keys and Space once it has the focus
//     latch   true: a direction stays pushed until another is, or fire is let go, for a stick that
//             has to be held while fire is pressed
//     fire    false for a pad without a fire button; ways the directions it has, all eight by default
//   HunterParts.sound(button, () => lab)  the widget's sound switch (site/lib/sound.js). Returns push(),
//             called after each frame with its writes
//   HunterParts.tiles(ram, root)   draws every <canvas data-tile="..."> under root, and animates those
//             the game animates at the game's rate. The names:
//     brick:n   worker type n's brick      gate:n   level type n's gate
//     cell:n    a cell of type n           shot:h   a shot, by its heading
//     ship:h        the ship at heading h (0 to 15); blast its explosion, coming round again
//     icon:n        the title's sprite n (decimal)
//     starcell, crumble, spore, worker, dark (a darkcell level's starcell)
//             data-level="n" (1 to 128) gives the colours, level 1's by default; data-scale the size
//   HunterParts.pointer(canvas, f, up)   f(x, y, down) for a press, a click or a drag over a canvas, in
//             its own pixels; up() as it ends
//   HunterParts.small(canvas, view, k)   the world a view (page/lab.js) holds, k x k pixels to one
//   HunterParts.levelColours(ram, n)  the three colours of level n (0 to 127), as colour numbers
(function (root) {
'use strict';
const ARROWS = ['↖', '↑', '↗', '→', '↘', '↓', '↙', '←'], NAMES = ['up and left', 'up', 'up and right', 'right', 'down and right', 'down', 'down and left', 'left'];
const BITS = [0x05, 0x01, 0x09, 0x08, 0x0A, 0x02, 0x06, 0x04], SPOT = [0, 1, 2, 5, 8, 7, 6, 3];

function stick(box, lab, o = {}) {
  const ways = o.ways || [0, 1, 2, 3, 4, 5, 6, 7], held = new Set(), keys = new Set(), HOLD = 110;
  box.classList.add('hm-pad');
  const show = () => {
    let bits = 0;
    for (const w of held) bits |= w === 'fire' ? 0x10 : BITS[w];
    for (const k of keys) bits |= k;
    lab.stick = 0x1F & ~bits;
    for (const b of box.querySelectorAll('button')) b.setAttribute('aria-pressed', String(held.has(b.dataset.way === 'fire' ? 'fire' : +b.dataset.way)));
  };
  const button = (way, text, label) => {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.way = way; b.textContent = text; b.setAttribute('aria-label', label); b.setAttribute('aria-pressed', 'false');
    const key = way === 'fire' ? 'fire' : way;
    let at = 0;
    // a press lasts long enough for the game to read it, which it does once in four frames
    const up = () => { if (o.latch && way !== 'fire') return; setTimeout(() => { if (o.latch) held.clear(); else held.delete(key); show(); }, Math.max(0, HOLD - (performance.now() - at))); };
    const down = () => { if (o.latch && way !== 'fire') { const was = held.has(key); held.clear(); if (was) return; } held.add(key); };
    b.onpointerdown = e => { at = performance.now(); down(); show(); try { b.setPointerCapture(e.pointerId); } catch (x) { /* a made-up pointer */ } };
    b.onpointerup = b.onpointercancel = b.onlostpointercapture = up;
    b.onkeydown = e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { at = performance.now(); down(); show(); } };
    b.onkeyup = b.onblur = () => { if (held.has(key)) up(); };
    b.oncontextmenu = e => e.preventDefault();
    return b;
  };
  const grid = document.createElement('div');
  grid.className = 'hm-steer';
  for (let c = 0; c < 9; c++) {
    const w = SPOT.indexOf(c);
    grid.appendChild(w >= 0 && ways.includes(w) ? button(w, ARROWS[w], 'Push the stick ' + NAMES[w]) : document.createElement('span'));
  }
  box.appendChild(grid);
  if (o.fire !== false) { const f = button('fire', 'Fire', 'Fire'); f.className = 'hm-fire'; box.appendChild(f); }
  if (o.canvas) {
    const KEY = { ArrowUp: 1, ArrowDown: 2, ArrowLeft: 4, ArrowRight: 8, ' ': 0x10 };
    o.canvas.tabIndex = 0;
    o.canvas.addEventListener('keydown', e => { const k = KEY[e.key]; if (!k || e.ctrlKey || e.metaKey || e.altKey) return; e.preventDefault(); keys.add(k); show(); });
    o.canvas.addEventListener('keyup', e => { const k = KEY[e.key]; if (k) { keys.delete(k); show(); } });
    o.canvas.addEventListener('blur', () => { keys.clear(); show(); });
  }
  show();
  return { show };
}

function sound(button, get) {
  let host = null, on = false;
  const S = root.C64Sid;
  if (!root.Sound || !S) { if (button) button.hidden = true; return () => {}; }
  const regs = lab => Array.from(lab.sid.subarray(0, 25)).reduce((a, v, i) => (a.push(i, v), a), []);
  root.Sound.attach(button, async want => {
    on = want;
    if (on && !host) { try { host = await S.host({ live: true, gain: 0.5 }); } catch (e) { host = null; on = false; } }
    if (host) { if (on) { host.push([regs(get())]); host.ctx.resume(); } else host.ctx.suspend(); }
    return on;
  }, { widget: true });
  return () => { if (on && host) host.push([get().writes.slice()]); };
}

function levelColours(ram, n) { const b = 0xE000 + 64 * n; return [ram[b + 1] >> 4, ram[b + 1] & 15, ram[b + 5] & 0x40 ? 4 : 1]; }

function tiles(ram, top) {
  const L = root.HunterLab, N = root.HunterNames, C = L.colours();
  // a worker's character as a level has it, once the game has drawn it
  let white = null;
  const worker = () => (white = white || L.create({ ram }).level(0).M.slice(0x7800 + 8 * 0x19, 0x7800 + 8 * 0x1A));
  const all = [...(top || document).querySelectorAll('canvas[data-tile]')].map(el => {
    const [kind, arg] = el.dataset.tile.split(':'), n = +arg, one = ['cell', 'shot', 'spore', 'worker'].includes(kind);
    const w = one ? (kind === 'shot' ? 16 : 8) : kind === 'blast' ? 48 : 24, h = one ? 8 : kind === 'blast' ? 42 : kind === 'icon' || kind === 'ship' ? 21 : 24, s = +(el.dataset.scale || 2);
    el.width = w; el.height = h; el.style.width = w * s + 'px'; el.style.height = h * s + 'px';
    const ctx = el.getContext('2d'), img = ctx.createImageData(w, h), out = new Uint32Array(img.data.buffer);
    const cols = [0, ...levelColours(ram, +(el.dataset.level || 1) - 1).map(c => C[c])];
    const CS = N.chars_c0 - 8 * 0xC0, ch = (c, x, y) => L.glyph(out, w, h, ram, CS + 8 * c, x, y, cols);
    const nine = (at, across = true) => { for (let k = 0; k < 9; k++) { const a = k % 3 * 8, b = (k / 3 | 0) * 8; L.glyph(out, w, h, ram, at + 8 * k, across ? a : b, across ? b : a, cols); } };
    const noise = new Uint8Array(8);
    const draw = t => {
      out.fill(C[0]);
      if (kind === 'brick') nine(CS + 8 * ram[N.type_bricks + n]);
      else if (kind === 'ship') [2, 1, 0].forEach(k => L.sprite(out, w, h, ram.subarray(0x4000 + 64 * ram[N.heading_frames + 4 * n + k], 0x403F + 64 * ram[N.heading_frames + 4 * n + k]), 0, 0, [ram[N.respray_a], 1, ram[N.respray_b]][k], null));
      else if (kind === 'blast') { const f = t % 25 / 1.5 | 0, c = Math.random() < 0.5 ? [4, 2, 1] : [8, 9, 7]; if (f < 10) for (let k = 0; k < 4; k++) L.sprite(out, w, h, ram.subarray(0x5600 + 64 * (4 * f + k), 0x563F + 64 * (4 * f + k)), (k & 1) * 24, (k >> 1) * 21, c[0], [c[1], c[2]]); }
      else if (kind === 'icon') L.sprite(out, w, h, ram.subarray(0x4000 + 64 * n, 0x403F + 64 * n), 0, 0, 12, [11, 1]);
      else if (kind === 'starcell') nine(0xC000 + 72 * (t % 6));
      else if (kind === 'dark') nine(CS + 8 * 0x5D);
      else if (kind === 'gate') { const a = ram[N.anim_lo + n] | ram[N.anim_hi + n] << 8; if (a) nine(a + 72 * (t % 6)); }
      else if (kind === 'crumble') { const f = t % 14; if (f < 6) nine(CS + 8 * ram[N.crumble_frames + f], false); else if (f > 8) nine(CS + 8 * ram[N.type_bricks + (n || 2)]); }
      else if (kind === 'cell') ch(n + 10, 0, 0);
      else if (kind === 'worker') L.glyph(out, w, h, worker(), 0, 0, 0, cols);
      else if (kind === 'spore') { for (let y = 0; y < 8; y++) noise[y] = Math.random() * 256 & (y % 7 ? 0xFF : 0x3C); L.glyph(out, w, h, noise, 0, 0, 0, cols); }
      else if (kind === 'shot') { ch(ram[N.shot_chars_a + n], 0, 0); ch(ram[N.shot_chars_b + n], 8, 0); }
      ctx.putImageData(img, 0, 0);
    };
    draw(0);
    return ['starcell', 'gate', 'crumble', 'spore', 'blast'].includes(kind) ? { el, draw } : null;
  }).filter(Boolean);
  let t = 0, n = 0;
  if (all.length) {
    // the ones on the screen, a picture every fourth frame
    const seen = new Set(root.IntersectionObserver ? [] : all);
    if (root.IntersectionObserver) { const io = new IntersectionObserver(es => es.forEach(e => { const a = all.find(x => x.el === e.target); if (e.isIntersecting) seen.add(a); else seen.delete(a); })); all.forEach(a => io.observe(a.el)); }
    setInterval(() => { t++; seen.forEach(a => a.draw(t)); }, 4000 * 63 * 312 / 985248);
  }
}
const button = (box, text, f) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.onclick = () => f(b); box.appendChild(b); return b; };
const press = (b, on) => b.setAttribute('aria-pressed', String(!!on));
const wrap = (v, n) => ((v % n) + n) % n;
function pointer(cv, f, up) {
  let down = false;
  const at = e => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left) * cv.width / b.width, (e.clientY - b.top) * cv.height / b.height]; };
  cv.addEventListener('pointerdown', e => { down = true; try { cv.setPointerCapture(e.pointerId); } catch (x) { /* a made-up pointer */ } f(...at(e), true); });
  cv.addEventListener('pointermove', e => { if (down) f(...at(e), false); });
  for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, () => { if (down && up) up(); down = false; });
}
// a level's whole world into a small canvas, k x k of its pixels to one: v a view that has it
function small(canvas, v, k) {
  const C = root.HunterLab.colours(), w = 1024 / k, h = 512 / k, x = canvas.getContext('2d');
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  const im = x.createImageData(w, h), o = new Uint32Array(im.data.buffer);
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
    let q = 255;
    for (let i = 0; i < k * k && q === 255; i++) q = v.world[(r * k + (i / k | 0)) * 1024 + c * k + i % k];
    o[r * w + c] = q === 255 ? C[0] : C[q];
  }
  x.putImageData(im, 0, 0);
}
root.HunterParts = { button, press, wrap, pointer, small, stick, sound, tiles, levelColours, ARROWS };
})(typeof window !== 'undefined' ? window : globalThis);
