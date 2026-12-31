// The demonstrations of Discoveries, each on a stage of its own (stage.js), which runs the port. Three
// of them play a moment of ordinary play again: a level begun with chance from a seed, and the stick.
(function (root) {
'use strict';
const S = root.QixStage, { UP, DOWN, LEFT, RIGHT, FIRE } = S;
const { FULL, PITCH, arrow, dot, lines, drawn, RACE } = root.QixHow;
const AMBER = '#ffb347', CYAN = '#4fd1ff', CORAL = '#ff6b5a', PALE = '#f4f1e8';
const HALF = Object.assign({}, FULL, { s: 2 }), LOW = Object.assign({}, PITCH, { s: 2 });
const MOMENTS = {
  ghost: { level: 7, seed: 923, sticks: [[17, 98], [0, 163], [17, 14]], skip: 100, slow: [258, 10], end: 276 },
  jump: { level: 8, seed: 484, sticks: [[17, 2], [1, 72], [4, 80], [2, 70], [0, 28], [4, 2], [17, 24]], skip: 210, slow: [264, 8], end: 300 },
  slip: { level: 9, seed: 44, sticks: [[17, 2], [1, 54], [4, 132], [0, 34], [8, 2], [17, 42]], skip: 214, slow: [252, 8], end: 290 },
};
const stay = st => { st.P.wait_two = function* () { for (;;) yield { frames: 1 }; }; return st; };
const TRAIL = [0x021E, 0x0228, 0x0232, 0x023C], TRAIL2 = [0x0246, 0x0250, 0x025A, 0x0264];
const slot = (st, i, T = TRAIL) => T.map(a => st.M[a + i]);
// how much of a listed line of the trail is on the map
function shown(st, [x1, y1, x2, y2]) {
  const n = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1), 1); let on = 0;
  for (let k = 0; k <= n; k++) { const x = Math.round(x1 + (x2 - x1) * k / n), y = Math.round(y1 + (y2 - y1) * k / n); if ([0, 1, -1].some(d => st.at(x + d, y) === 2 || st.at(x, y + d) === 2)) on++; }
  return on / (n + 1);
}
const unseen = st => [0, 1, 2, 3, 4, 5, 6, 7].map(i => slot(st, i)).filter(l => l.every(v => v) && shown(st, l) < 0.4);
const px = (v, x) => (2 * x + 1 - v.x) * v.s, py = (v, y) => (y - v.y + .5) * v.s;
const line = (c, v, [x1, y1, x2, y2]) => { c.beginPath(); c.moveTo(px(v, x1), py(v, y1)); c.lineTo(px(v, x2), py(v, y2)); c.stroke(); };

// ---- a slow line with fire let go for a moment
function tap(t) {
  const st = stay(S.create(t.ram, { seed: 7 })), M = st.M, snd = S.sound(t.q('sound')); st.onSid = v => snd.push(v);
  let go = null, off = 0, held = false, first = true, n = 0, left = 0, flick = [];
  const full = (() => { const r = stay(S.create(t.ram, { seed: 7 })); set(r); const g = drawn(r, RACE.middle, () => true); r.skip(() => { r.stick = 0; return false; }, 0); for (let i = 0; i < 1500 && r.state !== 'wait_two'; i++) r.frame(g()); return r.score; })();
  function set(q) { q.on = null; q.level(1, { colours: 16, pattern: 3 }); Object.assign(q.cast, { qix: false, enemies: false, fuse: false, timer: false }); q.qix(1, 20, 30, 30, 42); q.vic[0x15] = 1; q.put(47, 198); q.on = s => { if (s === 'fill_done' || s === 'level_end') return 'wait_two'; }; }
  const setup = () => { set(st); n = 0; left = 0; flick = []; go = drawn(st, RACE.middle, () => off <= 0 && !held); };
  const b = t.q('let'); b.addEventListener('pointerdown', () => { held = true; first = false; if (st.state === 'wait_two') setup(); }); for (const e of ['pointerup', 'pointercancel']) root.addEventListener(e, () => { held = false; });
  b.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { held = true; first = false; } }); b.addEventListener('keyup', () => { held = false; });
  b.addEventListener('click', () => { first = false; off = Math.max(off, 8); });
  setup();
  return { st, full, get fast() { return !!(M[0x23] & 0x80); }, frame() {
    n++; if (off > 0) off--; if (first && n === 130) off = 8;
    const lit = !held && off <= 0;
    if (st.state !== 'wait_two') { if (!lit && st.marker.drawing) flick.push([st.marker.x, st.marker.y]); st.frame(go()); } else { st.frame(0); if (++left > 200) setup(); }
    st.draw(t.ctx, FULL);
    for (const [x, y] of flick) dot(t.ctx, px(FULL, x), py(FULL, y), 6, CORAL);
    t.q('fire').textContent = lit ? 'held' : 'let go'; t.q('as').textContent = M[0x23] & 0x80 || (st.state === 'wait_two' && st.score < full) ? 'fast' : 'slow';
    t.q('pts').textContent = st.score ? st.score.toLocaleString('en') : '-'; t.q('full').textContent = full.toLocaleString('en');
  } };
}

// ---- the pattern of the claims and the tune at the level's end
function tunes(t) {
  const st = stay(S.create(t.ram, { seed: 3 })), mu = S.create(t.ram), snd = S.sound(t.q('sound')); let k = -1, playing = false, n = 0;
  mu.level(1); const V = [0, 0, 0], reg = new Uint8Array(32);
  const show = i => { k = i; st.on = null; st.level(2, { colours: 17, pattern: i, qix: [62, 170, 72, 185] }); st.cut(1, 150, [[RIGHT, 56], [UP, 100], [LEFT, 99]]); st.cut(135, 150, [[LEFT, 56], [UP, 100], [RIGHT, 99]], true); Object.assign(st.cast, { enemies: false, fuse: false, timer: false }); st.qix(1, 60, 100, 72, 120); st.vic[0x15] = 1; t.pressed('tune', i); };
  const tile = S.create(t.ram), sw = [...t.el.querySelectorAll('canvas[data-p]')];
  for (const c of sw) { const i = +c.dataset.p, v = { x: 30, y: 60, w: 64, h: 40, s: 1 }; tile.level(1, { colours: 17, pattern: i, qix: [100, 20, 110, 30] }); tile.cut(1, 150, [[RIGHT, 56], [UP, 100], [LEFT, 99]]); c.width = 64; c.height = 40; tile.draw(c.getContext('2d'), v); }
  t.press('tune', v => { if (playing && k === +v) { playing = false; snd.push([24, 0]); t.pressed('tune', -1); return; } show(+v); mu.tune(k); reg.fill(0); playing = true; n = 0; snd.start(); });
  show(4); t.pressed('tune', -1);
  return { st, mu, get tune() { return k; }, get playing() { return playing; }, frame() {
    st.M[0x1E] = 0; st.frame(0);
    if (playing) { n++; const w = mu.tuneFrame(); if (!w) { playing = false; t.pressed('tune', -1); } else { snd.push(w); for (let i = 0; i < w.length; i += 2) reg[w[i]] = w[i + 1]; } }
    const c = t.ctx; st.draw(c, FULL);
    for (let v = 0; v < 3; v++) {
      const f = reg[7 * v] | reg[7 * v + 1] << 8, on = playing && reg[7 * v + 4] & 1 && f; V[v] += ((on ? Math.max(.12, Math.min(1, (Math.log2(f) - 8) / 8)) : 0) - V[v]) * .35;
      c.fillStyle = [AMBER, CYAN, CORAL][v]; const h = V[v] * 150; if (h > 2) c.fillRect((56 + 8 + 82 + v * 14) * 3, (188 + 4) * 3 - h, 30, h);
    }
    t.q('say').innerHTML = playing ? 'Playing tune ' + k + ', ' + (n / 50).toFixed(0) + ' seconds in. <b>This is what ends a level with this pattern.</b>' : 'Choose a pattern to hear the tune it stands for.';
  } };
}

// ---- moments of ordinary play again
function moment(t, name, view, fix) {
  const o = MOMENTS[name]; let st, wait = 0, hold = 0;
  const w = { o, get st() { return st; }, restart() { st = S.replay(t.ram, o, fix); hold = 0; wait = 0; }, done: false,
    step() { if (st.at0 >= o.end) { w.done = true; if (++hold > 170) { w.done = false; w.restart(); } return false; } if (st.at0 >= o.slow[0] && ++wait % o.slow[1]) return false; st.next(); return true; } };
  w.restart(); return w;
}
function ghost(t) {
  const w = moment(t, 'ghost', PITCH, null); let on = true, wiped = null; const kill = { x: 67, y: 195 };
  t.press('lines', (v, b) => { on = !on; b.setAttribute('aria-pressed', String(on)); }); t.press('again', () => w.restart());
  return { w, get st() { return w.st; }, unseen: () => unseen(w.st), frame() {
    // the line the next step wipes, while the life goes on: the last of them is the one that kills
    if (w.st.state === 'level_loop') { const l = slot(w.st, w.st.M[0xB5]); if (shown(w.st, l) < 0.4) wiped = l; }
    w.step(); const st = w.st, c = t.ctx, v = PITCH; st.draw(c, v);
    const alive = st.at0 > 259, l = alive && !w.done ? unseen(st) : [];
    if (w.done && wiped) { lines(c, CORAL, 4); line(c, v, wiped); }
    if (on && l.length) { lines(c, CORAL, 3); c.setLineDash([3, 9]); for (const q of l) line(c, v, q); c.setLineDash([]); }
    if (w.done) { lines(c, PALE, 4); c.beginPath(); c.arc(px(v, kill.x), py(v, kill.y), 24, 0, 7); c.stroke(); }
    t.q('say').innerHTML = w.done ? '<b>Dead, with the Qix a third of the field away.</b> The red line is the one the game had just wiped. It was not on the screen, and yours lay across it.' : alive ? 'A new life. The game remembers <b>' + l.length + '</b> lines that you cannot see. Each step of the Qix wipes one.' : st.state === 'level_loop' ? 'The Qix is about to take a life.' : 'A life is lost, and the Qix\'s trail goes from the screen.';
  } };
}
function jump(t) {
  let at = null, was = null; const w = moment(t, 'jump', PITCH, null); t.press('again', () => { at = null; was = null; w.restart(); });
  return { w, get st() { return w.st; }, get jumped() { return at; }, frame() {
    if (w.st.at0 < 230) at = null;
    const M = w.st.M; was = [M[0x0287], M[0x0289], M[0x0288], M[0x028A]];
    const did = w.step(), st = w.st, c = t.ctx, v = PITCH, N = st.M, now = [N[0x0287], N[0x0289], N[0x0288], N[0x028A]];
    if (did && Math.abs(now[0] - was[0]) + Math.abs(now[1] - was[1]) > 25 && st.at0 > 230) at = [was, now];
    st.draw(c, v);
    const old = slot(st, N[0xB5]);
    if (!at && old.every(x => x)) { lines(c, AMBER, 3); line(c, v, old); }
    if (at) { const [a, b] = at, m = q => [px(v, (q[0] + q[2]) / 2), py(v, (q[1] + q[3]) / 2)], [x, y] = m(a), [X, Y] = m(b); c.setLineDash([10, 8]); arrow(c, x, y, X - x, Y - y, CORAL, 4); c.setLineDash([]); lines(c, AMBER, 4); line(c, v, b); }
    t.q('say').innerHTML = at ? '<b>Back eight steps.</b> The Qix is on its oldest line again, and runs on from there.' : 'The amber line is the oldest of the eight. The Qix is heading for the corner of the claimed box.';
  } };
}
function slip(t) {
  const right = st => { const f = st.P.qix2_check_line, M = st.M; st.P.qix2_check_line = () => { const a = M[0x028A]; M[0x028A] = M[0x028E]; f(); M[0x028A] = a; }; };
  const cv = t.el.querySelectorAll('canvas.qs-c'), ctx = [t.ctx, S.screen(cv[1], LOW)], w = [moment(t, 'slip', LOW, null), moment(t, 'slip', LOW, right)];
  let test = null; t.press('again', () => { test = null; w.forEach(q => q.restart()); });
  return { w, get test() { return test; }, apart() { const q = w.map(m => [0, 1, 2, 3].map(i => m.st.M[0x028B + i]).join()); return q[0] !== q[1]; }, frame() {
    if (w[0].st.at0 < 220) test = null;
    const M = w[0].st.M, was = [M[0x028B], M[0x028D], M[0x028C], M[0x028E], M[0x028A]], before = this.apart();
    w.forEach(q => q.step());
    if (!before && this.apart() && !test) test = was;
    w.forEach((q, i) => {
      const c = ctx[i], v = LOW, N = q.st.M; q.st.draw(c, v);
      for (const [a, col] of [[0x0287, 'rgba(255,255,255,.55)'], [0x028B, AMBER]]) { lines(c, col, 3); c.beginPath(); c.arc(px(v, (N[a] + N[a + 1]) / 2), py(v, (N[a + 2] + N[a + 3]) / 2), 40, 0, 7); c.stroke(); }
      if (test) { lines(c, i ? CYAN : CORAL, 3); c.setLineDash([6, 6]); const y = i ? test[3] : test[4]; c.beginPath(); c.moveTo(0, py(v, y)); c.lineTo(v.w * v.s, py(v, y)); c.stroke(); c.setLineDash([]); }
    });
    t.q('say').innerHTML = test ? '<b>They part here.</b> The dashed line is the height at which each one tests the move: ' + test[4] + ' in the game, which is where the first Qix is, and ' + test[3] + ' when the line is read correctly.' : 'The same play twice, so far without a difference. The second Qix has the amber ring.';
  } };
}

// ---- the Fuse on level 10 and on level 11
function fuse(t) {
  const cv = t.el.querySelectorAll('canvas.qs-c'), ctx = [t.ctx, S.screen(cv[1], LOW)], snd = S.sound(t.q('sound'));
  const side = [10, 11].map(lv => ({ lv, st: stay(S.create(t.ram, { seed: 9 })) })); side[1].st.onSid = v => snd.push(v); let n = 0;
  const way = [[UP | FIRE, 4], [UP, 80], [0, 46], [RIGHT, 90], [DOWN, 300]];
  const setup = () => { n = 0; for (const s of side) { const st = s.st; st.on = null; st.level(s.lv, { colours: 17 }); Object.assign(st.cast, { qix: false, enemies: false, fuse: true, timer: false }); st.qix(1, 14, 24, 24, 34); st.vic[0x15] = 1; s.dead = s.home = 0; st.on = q => { if (q === 'life_lost') { s.dead = n; return 'wait_two'; } if (q === 'fill_done' || q === 'level_end') { s.home = n; return 'wait_two'; } }; } };
  setup(); t.press('again', setup);
  return { side, frame() {
    n++; let k = n, i = 0; while (i < way.length && k > way[i][1]) k -= way[i++][1];
    const stick = i < way.length ? way[i][0] : 0;
    side.forEach((s, j) => { s.st.frame(s.dead || s.home ? 0 : stick); s.st.draw(ctx[j], LOW); if (s.dead) { const m = s.st.marker; lines(ctx[j], CORAL, 4); ctx[j].beginPath(); ctx[j].arc(px(LOW, m.x), py(LOW, m.y), 20, 0, 7); ctx[j].stroke(); } t.q('say' + j).innerHTML = s.dead ? '<b>Caught, still moving.</b>' : s.home ? '<b>Home, with a claim.</b>' : s.st.M[0x155B] ? (stick ? 'Still burning, two pixels to the marker\'s one.' : 'The marker stops, and the Fuse burns.') : n < 86 ? 'Drawing.' : stick ? 'The marker moves, and the Fuse is out.' : 'The marker stops.'; });
    if (n > 420) setup();
  } };
}

// ---- lives kept back
function lives(t) {
  const st = stay(S.create(t.ram, { seed: 5 })), M = st.M; let n = 0, lost = 0, go = false;
  const next = () => M[0x1F90] | M[0x1F91] << 8 | M[0x1F92] << 16, set = (a, v) => { M[a] = v; M[a + 1] = v >> 8; M[a + 2] = v >> 16; };
  const setup = () => { st.on = null; st.level(6, { colours: 17 }); M[0x026E] = 5; set(0x1560, 163200); set(0x1F90, 50000); st.P.draw_status(); Object.assign(st.cast, { enemies: false, fuse: false, timer: false, qix: true }); st.vic[0x15] = 1; n = lost = 0; st.on = s => { if (s === 'life_lost') { lost++; n = 0; } if (s === 'level_loop') n = 0; }; };
  setup(); t.press('lose', () => { go = true; });
  return { st, next, get lost() { return lost; }, get lives() { return M[0x026E]; }, frame() {
    n++; if (st.state === 'level_loop') st.vic[0x15] |= 1;
    if (st.state === 'level_loop' && (go || n > 110)) { go = false; M[0x1E] = 0x80; }
    if (lost > 5 && st.state === 'level_loop') setup();
    st.frame(st.state === 'level_loop' ? UP | FIRE : 0); st.draw(t.ctx, FULL);
    const own = Math.max(0, Math.floor((st.score - next()) / 50000) + 1);
    lines(t.ctx, AMBER, 4); t.ctx.strokeRect((262 + 8) * 3, 0 * 3 + 4, 60 * 3, 14 * 3);
    t.q('lost').textContent = lost; t.q('left').textContent = M[0x026E]; t.q('kept').textContent = own; t.q('next').textContent = next().toLocaleString('en');
  } };
}

// ---- the bonus for parting two Qix
function split(t) {
  const st = stay(S.create(t.ram, { seed: 2 })), M = st.M; let size = 'middle', splits = 1, slow = true;
  const SIZE = { small: [[UP, 16], [RIGHT, 22], [DOWN, 999]], middle: [[UP, 44], [RIGHT, 40], [DOWN, 999]], large: [[UP, 90], [RIGHT, 80], [DOWN, 999]] };
  let got = 0, want = 0, bar = 0;
  const show = () => {
    st.on = null; st.level(3, { colours: 9 }); st.qix(1, 20, 20, 32, 30); st.qix(2, 24, 40, 36, 34); Object.assign(st.cast, { enemies: false, fuse: false, timer: false });
    M[0x0291] = splits; let plain = 0; const f = st.P.score_fill; st.P.score_fill = () => { plain = st.P.word(0x70) >> 1; if (slow) plain *= 2; return f(); };
    const s0 = st.score; st.cut(35, 198, SIZE[size], !slow); st.P.score_fill = f; got = st.score - s0; want = plain * 2 ** splits; st.vic[0x15] = 1; bar = 0;
    for (const [k, v] of [['size', size], ['splits', splits], ['how', slow ? 'slow' : 'fast']]) t.pressed(k, v);
    t.q('got').textContent = got.toLocaleString('en'); t.q('want').textContent = want.toLocaleString('en');
  };
  t.press('size', v => { size = v; show(); }); t.press('splits', v => { splits = +v; show(); }); t.press('how', v => { slow = v === 'slow'; show(); });
  show();
  return { st, get got() { return got; }, get want() { return want; }, frame() { bar = Math.min(1, bar + .03); const top = Math.max(want, got, 1); M[0x1E] = 0; st.frame(0); st.draw(t.ctx, HALF); t.q('gotbar').style.width = got / top * 100 * bar + '%'; t.q('wantbar').style.width = want / top * 100 * bar + '%'; } };
}

// ---- the memory as it is played over
function memory(t) {
  const st = S.create(t.ram), M = st.M, cv = t.el.querySelectorAll('canvas.qs-c'), mc = cv[1].getContext('2d'), snd = null; cv[1].width = cv[1].height = 512;
  const has = new Uint8Array(65536); let bot = null, n = 0, over = 0;
  for (const [a, b] of [[0x0800, 0x1160], [0x1180, 0x1FE8], [0x4000, 0x5D51], [0x6000, 0xB6A8], [0xB800, 0xBC39], [0xBD00, 0xC853], [0xCA00, 0xE000]]) has.fill(1, a, b);
  const total = has.reduce((a, b) => a + b, 0), img = new ImageData(256, 256), d = new Uint32Array(img.data.buffer), rgb = (r, g, b) => (0xFF000000 | b << 16 | g << 8 | r) >>> 0;
  const again = root.QixHow.endless(st, 5, { colours: 17 }); bot = S.box(st, { deep: 70, wide: 70 });
  return { st, total, get over() { return over; }, frame() {
    st.frame(bot()); again(); st.draw(t.ctx, HALF);
    if (n++ % 5) return;
    over = 0;
    for (let a = 0; a < 65536; a++) { const v = M[a]; if (has[a]) { if (v !== t.ram[a]) { over++; d[a] = rgb(150 + (v >> 2), 60 + (v >> 3), 50); } else d[a] = rgb(20 + (v >> 3), 60 + (v >> 2), 100 + (v >> 1)); } else d[a] = v ? rgb(70 + (v >> 1), 66 + (v >> 1), 60 + (v >> 1)) : rgb(24, 26, 32); }
    S.blit(mc, img, 256, 256, 0, 0, 2);
    t.q('over').textContent = over.toLocaleString('en'); t.q('total').textContent = total.toLocaleString('en');
  } };
}

// ---- the effect the game never asks for
const SOUNDS = [[2, 'Effect 2, never played', CORAL], [5, 'The alarm', AMBER], [9, 'A life lost', CYAN], [1, 'A game begins', '#9be28f']];
function effects(t) {
  const st = S.create(t.ram), snd = S.sound(t.q('sound')); st.level(1); let k = -1, i = 0, live = false;
  const curves = SOUNDS.map(([e]) => { const reg = new Uint8Array(32), out = []; for (let f = 0; f < 110; f++) { const w = st.effect(f ? undefined : e); for (let j = 0; j < w.length; j += 2) reg[w[j]] = w[j + 1]; const any = [0, 1, 2].some(v => st.M[0xB81E + v] & 0x80); out.push([0, 1, 2].map(v => (any && reg[7 * v + 4] & 1 ? reg[7 * v] | reg[7 * v + 1] << 8 : 0))); } return out; });
  t.press('fx', v => { k = SOUNDS.findIndex(s => s[0] === +v); i = 0; live = true; snd.start(); });
  return { st, curves, get playing() { return live; }, frame() {
    if (live) { const w = st.effect(i ? undefined : SOUNDS[k][0]); snd.push(w); if (++i >= 110) live = false; }
    const c = t.ctx, W = t.cv.width, h = t.cv.height / 4; c.fillStyle = '#0c0f14'; c.fillRect(0, 0, W, 4 * h);
    SOUNDS.forEach(([, name, col], r) => {
      c.fillStyle = '#1b2430'; c.fillRect(0, r * h + h - 1, W, 1); c.fillStyle = r === k && live ? PALE : '#9aa3ad'; c.font = '20px Lato, sans-serif'; c.fillText(name, 14, r * h + 28);
      curves[r].forEach((f, x) => f.forEach((q, v) => { if (!q) return; const y = r * h + h - 8 - (Math.log2(q) - 7) / 9 * (h - 16); c.globalAlpha = r === k && live && x > i ? .3 : 1; c.fillStyle = col; c.fillRect(250 + x * 6.2, y, 5, 4); }));
      c.globalAlpha = 1; if (r === k && live) { c.fillStyle = PALE; c.fillRect(250 + i * 6.2, r * h + 4, 2, h - 8); }
    });
  } };
}

// ---- the crash screen
function crash(t) {
  const st = stay(S.create(t.ram, { seed: 8 })), M = st.M, view = { x: 0, y: 0, w: 320, h: 200, s: 2, dx: 64, dy: 72 }; let n = 0, down = false;
  const bot = [S.box(st, { deep: 50, wide: 50 })];
  const setup = () => { n = 0; down = false; st.on = null; st.level(2, { colours: 17 }); st.on = s => { if (s === 'life_lost') M[0x026E] = 3; if (s === 'fatal_error') down = true; }; };
  setup(); t.press('again', setup);
  return { st, get down() { return down; }, frame() {
    n++; if (n >= 200 && !down) M[0x83] = 0;               // a Sparx with no direction to go in
    if (n > 900) setup();
    st.frame(down ? 0 : bot[0]());
    const c = t.ctx, W = 768, H = 544, pal = root.C64.PAL;
    for (let y = 0; y < 272; y++) { const l = y + 16; c.fillStyle = down ? pal[l < 256 ? l & 15 : 15] : pal[0]; c.fillRect(0, y * 2, W, 2); }
    st.draw(c, view);
    t.q('say').innerHTML = down ? '<b>ERROR and a number, ADDRS and an address.</b> A programmer could look up both. You can only switch off.' : 'A game in play. In a moment one Sparx loses its direction.';
  } };
}
root.QixDiscoveries = { tap, tunes, ghost, jump, slip, fuse, lives, split, memory, effects, crash, MOMENTS, unseen, FULL, PITCH, HALF, LOW };
})(typeof window !== 'undefined' ? window : globalThis);
