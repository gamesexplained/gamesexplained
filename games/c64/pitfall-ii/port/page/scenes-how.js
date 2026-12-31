// The demonstrations of How it works, each a scene for page/view.js. ../../test_stages.js plays them
// in node and holds each to what the page says of it.
(function (root) {
'use strict';
const S = root.PFScenes = root.PFScenes || {}, G = root.PFStage;
const label = (...a) => root.PFView && root.PFView.label(...a);
const LEFT = 4, RIGHT = 8, UP = 1, DOWN = 2, FIRE = 16;
const num = n => n.toLocaleString('en-GB');
S.num = num;

// ---- the trip home
S.CROSSES = [[0, 0], [7, 4], [3, 7], [0, 13], [2, 26], [5, 26]];
S.home = {
  title: 'Harry floating back to the last cross he touched, over the cavern', size: [480, 176], steer: false, calm: true, score: 40000,
  col: 2, row: 12, x: 0x60, h: 0, state: 24, cross: [3, 7],
  begin(st) { this.from = st.score(); this.trip = 0; this.trail = []; },
  tick(st) { this.was = st.score(); },
  after(st, v) {
    const a = st.harry(), now = st.score();
    if (now < this.was) { this.trip++; if (this.trip % 6 === 0) this.trail.push([a.x + 12, a.y + 11]); }
    const flashing = st.M[0xA5] > 0 && a.state === 24;
    if (a.state === 24) v.say(flashing ? 'Hit: he stands and flashes for 128 frames, which cost him nothing.' : 'Floating home: <b>' + num(this.trip) + '</b> frames so far, <b>' + num(this.from - now) + '</b> points gone.');
    else v.say('Back at the cross after <b>' + num(this.trip) + '</b> frames: <b>' + num(this.from - now) + '</b> points gone.');
  },
  draw(ctx, st, v, k) {
    ctx.fillStyle = '#ffe36b'; for (const [x, y] of this.trail) ctx.fillRect(x - 1, y - 1, 2, 2);
    label(ctx, v.x0 + v.w - 8, v.y0 + 20, String(st.score()), '#fff', 16, 'right');
  },
  // the reader's place for the hit, or another cross
  hit(v, col, row, x, h) { v.restart({ col, row, x, h, state: 24 }); },
};

// ---- the beam
S.beam = {
  title: 'The game\'s screen as the beam draws it, with the interrupt stopped below a line the reader sets', screen: true, steer: false, col: 0, row: 5, x: 0x68, again: false, sound: false, line: 58, sweep: true,
  frame(f, v) { return Object.assign({}, f, { writes: f.writes.filter(w => w[0] <= v.scene.line) }); },
  tick(st) { if (this.sweep && st.frames % 2 === 0) { this.line = this.line >= 246 ? 58 : this.line + 1; if (this.oninput) this.oninput(this.line); } },
  // the bands whose sprites the interrupt has set by the line, and where it put them
  bands(st) {
    const M = st.M, out = [];
    for (let b = 0; b < 5; b++) {
      const at = G.bandLine(M, b);
      if (at < 0 || at > this.line) continue;
      out.push({ line: at, things: st.things().filter(t => { const y = t.y - st.lineY(0); return y > at && y <= at + 48; }).map(t => ({ sprite: t.kind ? 6 : 7, x: t.x - 320 * M[0x4E] + 32, y: t.y - st.lineY(0) - 16 })) });
    }
    return out;
  },
  draw(ctx, st, v, k) {
    const set = this.bands(st);
    for (const b of set) for (const t of b.things) { ctx.strokeStyle = t.sprite === 6 ? '#ff8a7a' : '#ffe36b'; ctx.lineWidth = 0.8; ctx.strokeRect(t.x, t.y, 24, 21); label(ctx, t.x + 12, t.y - 2, String(t.sprite), ctx.strokeStyle, 8); }
    ctx.fillStyle = '#58ff7a'; ctx.fillRect(v.x0, this.line - 16, v.w, 0.8);
    v.say('Line ' + this.line + ': the interrupt has set sprites 6 and 7 for <b>' + set.length + '</b> of the bands on the screen.');
  },
};

// ---- the two screens
S.scroll = {
  title: 'The game\'s two screens side by side while Harry climbs a ladder', size: [664, 200], steer: false, calm: true, world: false, sound: false, again: false, scale: 2,
  col: 3, row: 9, x: 0x56, h: 0x10, state: 25,
  begin(st) {
    st.way = UP; st.block = null; st.jobs = 0;
    const copy = st.P.copy_block; st.P.copy_block = () => { copy(); st.block = (st.M[0x56] | st.M[0x57] << 8) + 1; };
    for (let i = 0; i < 150; i++) st.frame(this.script(st));      // both screens filled, as they are in play
  },
  script(st) { const r = st.harry(); if (r.row <= 7) st.way = DOWN; if (r.row >= 12) st.way = UP; return st.way; },
  picture(idx, w, h, st) {
    const M = st.M, front = st.P.buffer_of(M[0x4E]) ? 0x7C00 : 0x7800; idx.fill(12);
    [0x7800, 0x7C00].forEach((at, i) => { for (let r = 0; r < 25; r++) for (let c = 0; c < 40; c++) root.PFDraw.glyph(idx, w, 344 * i + 8 * c, 8 * r, M, M[at + 40 * r + c], 10, 0, h); });
    st.front = front;
  },
  draw(ctx, st, v) {
    const M = st.M, a = st.harry(), fine = M[0x1E] & 7;
    [0x7800, 0x7C00].forEach((at, i) => {
      const x = 344 * i, on = at === st.front;
      if (on) { ctx.strokeStyle = '#58ff7a'; ctx.lineWidth = 2; ctx.strokeRect(x + 1, fine + 1, 318, 190); const y = a.y - st.lineY(55) + fine; ctx.fillStyle = '#5ed14a'; ctx.fillRect(x + a.x - 320 * a.col + 8, y, 8, 20); label(ctx, x + 8, 16 + fine, 'on show', '#58ff7a', 10, 'left'); }
      else {
        label(ctx, x + 8, 16, 'being filled', '#ffe36b', 10, 'left');
        if (st.block >= at && st.block < at + 1000) { const row = Math.round((st.block - at) / 40); ctx.fillStyle = 'rgba(255,227,107,.28)'; ctx.fillRect(x, 8 * row, 320, 48); ctx.strokeStyle = '#ffe36b'; ctx.lineWidth = 1; ctx.strokeRect(x + .5, 8 * row + .5, 319, 47); }
      }
    });
  },
};

// ---- Harry's thirty states: [name, shapes, what leads where, the place it is shown at, the stick there]
const FLOOR = { col: 3, row: 5, x: 0x1C }, POOL = { col: 3, row: 2, x: 0x50, h: 0x24 }, SHAFT = { col: 2, row: 9, x: 0x56, h: 0x20 }, AIR = { col: 4, row: 20, x: 0x50, h: 0x10 };
const RUNG = { col: 3, row: 8, x: 0x56 };
S.STATES = [
  ['standing', [0x42], 'Fire jumps, right walks, left turns him round, up or down takes a ladder. With no floor under him he falls.', FLOOR, 0],
  ['standing', [0x43], 'The mirror of 0.', FLOOR, 0],
  ['jumping on the spot', [0x38], 'Lands standing. Left or right in the first two frames makes it a running jump.', FLOOR, 0],
  ['jumping on the spot', [0x39], 'The mirror of 2.', FLOOR, 0],
  ['walking', [0x3A, 0x3C, 0x3E, 0x40], 'A pixel every second frame. Fire makes a running jump, a hole a fall, and the screen\'s edge the next screen, unless a wall is there.', FLOOR, RIGHT],
  ['walking', [0x3B, 0x3D, 0x3F, 0x41], 'The mirror of 4.', Object.assign({}, FLOOR, { x: 0x90 }), LEFT],
  ['running jump', [0x38], 'The jump\'s arc and a pixel forward every second frame. A wall turns him back the other way in the air.', FLOOR, RIGHT],
  ['running jump', [0x39], 'The mirror of 6.', Object.assign({}, FLOOR, { x: 0x90 }), LEFT],
  ['swimming', [0x48, 0x4A, 0x4C, 0x4E], 'Floats up to the surface and bobs there. Down sinks him.', POOL, RIGHT],
  ['swimming', [0x49, 0x4B, 0x4D, 0x4F], 'The mirror of 8.', POOL, LEFT],
  ['stepping down onto a ladder', [0x44], 'Seven frames, then on the ladder or at its head.', { col: 3, row: 8, x: 0x50 }, DOWN],
  ['stepping down onto a ladder', [0x45], 'The mirror of 10.', { col: 3, row: 8, x: 0x5A }, DOWN],
  ['stepping up onto a ladder', [0x46], 'One frame: Harry moves to the ladder\'s middle.', { col: 3, row: 9, x: 0x50 }, UP],
  ['stepping up onto a ladder', [0x46], 'The same as 12.', { col: 3, row: 9, x: 0x5A }, UP],
  ['falling', [0x38, 0x42], 'Straight down, a pixel a frame. Into water he swims; onto a floor he lands, 100 points poorer.', SHAFT, 0],
  ['falling', [0x39, 0x43], 'The mirror of 14.', SHAFT, 0],
  ['falling forward', [0x38], 'After a running jump: a pixel down every frame and one forward every second.', Object.assign({}, SHAFT, { x: 0x40 }), 0],
  ['falling forward', [0x39], 'The mirror of 16.', Object.assign({}, SHAFT, { x: 0x70 }), 0],
  ['riding a balloon', [0x50], 'Rises every frame with up held, every second frame with the stick let go, every fourth with down.', AIR, 0],
  ['riding a balloon', [0x51], 'The mirror of 18.', AIR, 0],
  ['climbing out of the water', [0x46], 'One frame: from the surface onto a ladder.', { col: 7, row: 28, x: 0x56, h: 0x26 }, UP],
  ['climbing out of the water', [0x46], 'The same as 20.', { col: 7, row: 28, x: 0x56, h: 0x26 }, UP],
  ['out of the river onto the bank', [0x38], 'One frame: up to the bank, into a running jump.', { col: 5, row: 3, x: 0x81, h: 0x26 }, RIGHT],
  ['out of the river onto the bank', [0x39], 'The mirror of 22.', { col: 2, row: 2, x: 0x2B, h: 0x26 }, LEFT],
  ['hit by a creature', [0x42, 0x00], '128 frames still, then a flight back to the last cross at 7 points a frame.', FLOOR, 0],
  ['on a ladder', [0x46, 0x47], 'Four pixels every eighth frame, up or down.', { col: 3, row: 9, x: 0x56, h: 0x10 }, UP],
  ['stepping off a ladder', [0x38], 'From the ladder\'s head to the floor, walking on.', { col: 3, row: 9, x: 0x56, h: 0x29 }, RIGHT],
  ['stepping off a ladder', [0x39], 'The mirror of 26.', { col: 3, row: 9, x: 0x56, h: 0x29 }, LEFT],
  ['at the head of a ladder', [0x42], 'Waist high in the floor. Down takes the ladder, right steps off, left turns him.', { col: 3, row: 9, x: 0x56, h: 0x29 }, 0],
  ['at the head of a ladder', [0x43], 'The mirror of 28.', { col: 3, row: 9, x: 0x56, h: 0x29 }, 0],
];
S.states = {
  title: 'Harry in the cavern, his state named as it changes', size: [320, 128], calm: true, world: false, col: 3, row: 5, x: 0x40, cross: [3, 7], taken: [[3, 5]], pick: 0,
  show(v, n) { const [, , , at] = S.STATES[n]; this.pick = n; v.place(Object.assign({ h: 0 }, at, { state: n })); this.since = v.st.frames; },
  begin(st, v) { this.since = 0; this.seen = this.seen || new Set(); this.last = -1; },
  script(st) { const n = st.frames - this.since; return n < 90 ? S.STATES[this.pick][4] : 0; },
  after(st, v) {
    const s = st.ran;
    if (s === undefined || s === this.last) return;
    this.last = s; this.seen.add(s);
    if (this.onstate) this.onstate(s, this.seen);
  },
};

// ---- the jump
S.jump = {
  title: 'Harry jumping, with the path of his feet', size: [320, 104], calm: true, world: false, col: 0, row: 3, x: 0x50, at: [0, 200], kind: 0,
  controls(v) { v.choice(['On the spot', 'While walking', 'Turned into a running jump'], 0, i => { this.kind = i; v.restart(); }); },
  begin(st) { st.path = []; st.top = 0; st.jumps = 0; },
  script(st) {
    const n = st.frames % 110, a = st.harry();
    if (this.kind === 1) { if (a.hx > 0x88) st.way = LEFT; if (a.hx < 0x24) st.way = RIGHT; return (st.way || RIGHT) | (n >= 20 && n < 24 ? FIRE : 0); }
    if (this.kind === 2) { if (a.hx > 0x80 && n === 0) st.way = LEFT; if (a.hx < 0x2C && n === 0) st.way = RIGHT; return n >= 20 && n < 24 ? FIRE | (n > 20 ? st.way || RIGHT : 0) : 0; }
    return n >= 20 && n < 24 ? FIRE : 0;
  },
  after(st) {
    const a = st.harry(), up = [2, 3, 6, 7].includes(a.state);
    if (up && !st.up) { st.path = []; st.top = 0; st.jumps++; }
    st.up = up;
    if (up) { const p = [a.x + 12, a.y + 20], q = st.path[st.path.length - 1]; if (!q || q[0] !== p[0] || q[1] !== p[1]) st.path.push(p); st.top = Math.max(st.top, a.h); st.step = 15 - (st.M[0xA4] & 0x7F); }
  },
  draw(ctx, st, v) {
    ctx.fillStyle = '#ffe36b'; for (const [x, y] of st.path) ctx.fillRect(x - 0.8, y - 0.8, 1.6, 1.6);
    if (st.path.length) label(ctx, v.x0 + 60, v.y0 + 18, st.top + ' pixels up', '#ffe36b', 9, 'left');
    // the arc's sixteen steps, the one in use lit
    const M = st.M;
    for (let i = 0; i < 16; i++) { const d = M[0xA3D7 + 15 - i] << 24 >> 24, x = v.x0 + 200 + 7 * i, on = st.up && i === st.step; ctx.fillStyle = on ? '#fff' : d > 0 ? '#5ed14a' : d < 0 ? '#ff8a7a' : '#9a9a9a'; if (d) ctx.fillRect(x, v.y0 + 14 - (d > 0 ? 4 * d : 0), 5, 4 * Math.abs(d)); else ctx.fillRect(x, v.y0 + 13.5, 5, 1); }
  },
};

// ---- the creatures
S.CREATURES = [
  { name: 'Scorpion', kind: 1, place: { col: 1, row: 3, x: 0x28 }, text: 'Crawls a pixel every second frame, and turns to face Harry while he is near the floor of its band.' },
  { name: 'Bat', kind: 2, place: { col: 0, row: 9, x: 0x70 }, text: 'Crosses from left to right a pixel a frame, bobbing, and comes back in at the left.' },
  { name: 'Condor', kind: 5, place: { col: 0, row: 6, x: 0x28 }, text: 'Starts at the right and flies left, bobbing more slowly than a bat. At the left edge it turns, and from then on it goes only right.' },
  { name: 'Frog', kind: 6, place: { col: 0, row: 2, x: 0x20 }, text: 'Leaps over the ladder and back. Its place comes straight from the clock, so it never misses a beat.' },
  { name: 'Eel', kind: 7, place: { col: 5, row: 3, x: 0x70, h: 0x24, state: 8 }, text: 'Crosses the water under the surface. Its colour is picked at random between black and white.' },
];
S.creatures = {
  title: 'Harry in the band of the creature chosen', size: [320, 112], col: 1, row: 3, x: 0x28, cross: [1, 3], pick: 0, hint: 'Steer Harry past it: hold a button, or click the picture and use the arrow keys and Space.',
  controls(v) { v.choice(S.CREATURES.map(c => c.name), 0, i => { this.pick = i; const p = S.CREATURES[i].place; v.restart(Object.assign({ h: 0, state: 0 }, p, { cross: [p.col, p.row] })); }); },
  begin(st, v) { st.path = []; st.hits = 0; v.say(S.CREATURES[this.pick].text); },
  script(st) { const c = S.CREATURES[this.pick]; if (c.kind !== 1) return 0; const n = st.frames % 500; return n > 60 && n < 170 ? RIGHT | (n > 80 && n < 84 ? FIRE : 0) : n > 300 && n < 410 ? LEFT | (n > 320 && n < 324 ? FIRE : 0) : 0; },
  after(st, v) {
    const c = S.CREATURES[this.pick], t = st.things().find(k => k.kind === c.kind && k.row === c.place.row), s = st.harry().state;
    if (t) { st.path.push([t.x + 12, t.y + 11]); if (st.path.length > 260) st.path.shift(); }
    if (s === 24 && st.was !== 24) st.hits++;
    st.was = s;
  },
  draw(ctx, st) { ctx.fillStyle = 'rgba(255,227,107,.75)'; st.path.forEach(([x, y], i) => { if (i % 4 === 0) ctx.fillRect(x - 0.8, y - 0.8, 1.6, 1.6); }); },
};

// ---- the balloon shaft
S.shaft = {
  title: 'The balloon shaft: a bat that crosses the screen above Harry comes back as a balloon', size: [320, 208], col: 4, row: 14, x: 0x24, cross: [3, 7],
  begin(st, v) { st.rode = 0; st.start = st.harry().row; st.burst = false; this.note = ''; },
  script(st) {
    const a = st.harry();
    if (a.state === 18 || a.state === 19) return UP;
    const b = st.things().find(t => t.kind === 3 && t.y < a.y);
    return b && a.x - b.x < 18 && a.x - b.x > -4 ? FIRE : 0;
  },
  after(st, v) {
    const a = st.harry(), on = a.state === 18 || a.state === 19, above = st.things().some(t => t.kind === 3);
    if (on) { st.rode++; st.high = a.row; }
    v.say(on ? 'He has the balloon, and rises.' : st.rode ? (a.state === 24 ? 'A creature burst it, and another sent him home.' : 'The balloon has burst.') : above ? 'The bat has come back in at the left as a balloon.' : 'A bat crosses the band above him.');
  },
  back: st => st.rode > 0 && (st.harry().state < 2 || st.harry().state === 24),
};
})(typeof window !== 'undefined' ? window : globalThis);
