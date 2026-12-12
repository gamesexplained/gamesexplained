// What the authored pages share (How it works, Discoveries, Graphics, Map): the port on a copy of
// the listing's memory, and the view buffer, the world map and the island pieces drawn on a canvas.
// It refers to nothing but ATPort and the port's groups.
(function (root) {
'use strict';
// The port on a copy of the memory the listing holds (Spectrum.load): the image the loader hands
// over, with the work areas that play fills ($5B00-$669F) at 0. readR() stands in for the refresh
// register, out(port, value, T) takes the port's writes to the chips.
function machine(L, o = {}) {
  const M = L.ram.slice();
  M[0] = 0xF3;
  const io = { in: o.in || (() => 0xFF), out: o.out || (() => {}), readR: o.readR || (() => (Math.random() * 128) | 0) };
  return { M, P: root.ATPort.makePort(M, io, {}) };
}
// A small seeded sequence for the pages' own choices (xorshift)
function seeded(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s; };
}
// The view buffer ($E000, 32 bytes to a line) on ctx: lines y0 to y0 + lines, byte columns c0 to
// c0 + cols, each pixel s x s, ink on paper
function drawBuffer(ctx, M, o) {
  const s = o.s || 2, x = o.x || 0, y = o.y || 0;
  ctx.fillStyle = o.paper; ctx.fillRect(x, y, o.cols * 8 * s, o.lines * s);
  ctx.fillStyle = o.ink;
  for (let l = 0; l < o.lines; l++) for (let c = 0; c < o.cols; c++) {
    const v = M[(0xE000 + (o.y0 + l) * 32 + o.c0 + c) & 0xFFFF];
    for (let b = 0; b < 8; b++) if (v & (0x80 >> b)) ctx.fillRect(x + (c * 8 + b) * s, y + l * s, s, s);
  }
}
// A picture in the game's own form, as draw_sprite ($8105) takes it (its width in bytes, its
// height in lines, then the lines), drawn by the port into a clear buffer, its middle at byte
// column 8 and its foot at line h; returns the buffer's box round it
function sprite(m, pic, h) {
  const { M, P } = m;
  M.fill(0, 0xE000, 0xE000 + 0x80 * 32);
  const wd = M[pic], ht = M[pic + 1];
  h = h === undefined ? ht + 1 : h;
  P.draw_sprite({ h, l: 0x80, de: pic });
  return { y0: h - ht + 1, lines: ht, c0: 16 - Math.ceil(wd / 2) - 1, cols: wd + 2, wd, ht };
}
// The four colours of the map's cells, as the scanner shows them ($AC8E): sea, then the three
// kinds of land, each the paper of its attribute
const CELL = ['#0000d7', '#00d700', '#d7d700', '#d7d7d7'];
// The world map at $5D00: 64 rows of 32 bytes, four 2-bit cells to a byte, the highest first
function cell(M, row, col) { return (M[0x5D00 + row * 32 + (col >> 2)] >> (6 - 2 * (col & 3))) & 3; }
function drawMap(ctx, M, s, x = 0, y = 0) {
  for (let r = 0; r < 64; r++) for (let c = 0; c < 128; c++) {
    ctx.fillStyle = CELL[cell(M, r, c)];
    ctx.fillRect(x + c * s, y + r * s, s, s);
  }
}
// An island piece: 8 rows of 2 bytes, 8 x 8 cells
function drawPiece(ctx, M, at, s, x, y) {
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const v = (M[at + 2 * r + (c >> 2)] >> (6 - 2 * (c & 3))) & 3;
    ctx.fillStyle = CELL[v];
    ctx.fillRect(x + c * s, y + r * s, s, s);
  }
}
// The 64 objects at $6500, 6 bytes each: kind (bits 0-2), enemy (bit 7), known (bit 6), the base
// the ATF stands on (bit 5); Y (0-1023, counted up from the map's foot), X (0-2047); strength.
// $FF is an empty slot and $FE one destroyed this sortie.
const KINDS = ['base', 'land force', 'sea force', 'comms base', 'factory'];
function objects(M) {
  const list = [];
  for (let i = 0; i < 64; i++) {
    const a = 0x6500 + 6 * i, t = M[a];
    if (t >= 0xFE) continue;
    list.push({ i, kind: t & 7, enemy: !!(t & 0x80), y: M[a + 1] | M[a + 2] << 8, x: M[a + 3] | M[a + 4] << 8, strength: M[a + 5] });
  }
  return list;
}
// where a point of the world is on the map drawn s pixels to a cell (16 units)
const mapX = (x, s) => (x / 16) * s, mapY = (y, s) => ((1023 - y) / 16) * s;
// Each kind's mark on the map: a base a square, a land force a triangle, a sea force a diamond, a
// comms base a circle, a factory a cross
function mark(ctx, kind, x, y, r) {
  ctx.beginPath();
  if (kind === 0) ctx.rect(x - r, y - r, 2 * r, 2 * r);
  else if (kind === 1) { ctx.moveTo(x, y - r * 1.2); ctx.lineTo(x + r * 1.15, y + r); ctx.lineTo(x - r * 1.15, y + r); ctx.closePath(); }
  else if (kind === 2) { ctx.moveTo(x, y - r * 1.3); ctx.lineTo(x + r * 1.3, y); ctx.lineTo(x, y + r * 1.3); ctx.lineTo(x - r * 1.3, y); ctx.closePath(); }
  else if (kind === 3) ctx.arc(x, y, r * 1.1, 0, 2 * Math.PI);
  else { const q = r * 0.45; ctx.moveTo(x - q, y - r); ctx.lineTo(x + q, y - r); ctx.lineTo(x + q, y - q); ctx.lineTo(x + r, y - q); ctx.lineTo(x + r, y + q);
    ctx.lineTo(x + q, y + q); ctx.lineTo(x + q, y + r); ctx.lineTo(x - q, y + r); ctx.lineTo(x - q, y + q); ctx.lineTo(x - r, y + q);
    ctx.lineTo(x - r, y - q); ctx.lineTo(x - q, y - q); ctx.closePath(); }
  ctx.fill(); ctx.stroke();
}
const FRIEND = '#ffffff', FOE = '#d70000';
const PLURAL = ['bases', 'land forces', 'sea forces', 'comms bases', 'factories'];
// The nearest copy of point b to point a on a world that wraps at 2048 x 1024
function nearest(a, b) {
  let x = b.x, y = b.y;
  if (x - a.x > 1024) x -= 2048; else if (a.x - x > 1024) x += 2048;
  if (y - a.y > 512) y -= 1024; else if (a.y - y > 512) y += 1024;
  return { x, y };
}
// A line from a to the nearest copy of b; when that copy is a world away, the other piece of
// the line too, from a world away to b, so that both ends show
function wrapLine(ctx, a, b, s) {
  const n = nearest(a, b);
  const seg = (p, q) => { ctx.beginPath(); ctx.moveTo(mapX(p.x, s), mapY(p.y, s)); ctx.lineTo(mapX(q.x, s), mapY(q.y, s)); ctx.stroke(); };
  seg(a, n);
  if (n.x !== b.x || n.y !== b.y) seg({ x: a.x + b.x - n.x, y: a.y + b.y - n.y }, b);
}
// A ring round a point of the map
function ring(ctx, x, y, r, colour, width = 2) {
  ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.setLineDash([]);
  ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.stroke();
}
// The shape inside which distance ($B976) is below d round point c: the larger of the two
// differences plus a quarter of the smaller, an octagon; drawn on the map, wrapping round
function reach(ctx, c, d, s, colour) {
  const pts = [];
  for (let k = 0; k < 360; k += 1) {
    const t = k * Math.PI / 180, ux = Math.cos(t), uy = Math.sin(t);
    const big = Math.max(Math.abs(ux), Math.abs(uy)), small = Math.min(Math.abs(ux), Math.abs(uy));
    const r = d / (big + small / 4);
    pts.push([c.x + r * ux, c.y + r * uy]);
  }
  const W = 128 * s, H = 64 * s;
  ctx.strokeStyle = colour; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  for (const dx of [-W, 0, W]) for (const dy of [-H, 0, H]) {
    ctx.beginPath();
    pts.forEach(([x, y], i) => { const px = mapX(x, s) + dx, py = mapY(y, s) + dy; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); });
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.setLineDash([]);
}
// The world: the map, and each object marked in its side's colour. o.only draws one kind; o.sides
// gives each object's side (true for the enemy) in place of the game's; o.split draws, for one
// kind, a line from its first object to each of the others (the shorter way round the world),
// rings that first object and fades the other kinds; o.rings: [[set of objects, colour]];
// o.objects: the objects to draw in place of those in memory; o.noMap leaves the map as it is
function drawWorld(ctx, M, s, o = {}) {
  if (!o.noMap) drawMap(ctx, M, s);
  const list = o.objects || objects(M);
  ctx.lineWidth = 1;
  let first = null;
  if (o.split !== undefined && o.split !== null) {
    const kind = list.filter(b => b.kind === o.split);
    first = kind[0];
    if (first) {
      ctx.lineWidth = 2; ctx.setLineDash([]);
      for (const b of kind.slice(1)) {
        ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 4; wrapLine(ctx, first, b, s);
        ctx.strokeStyle = '#ffd700'; ctx.lineWidth = 2; wrapLine(ctx, first, b, s);
      }
    }
  }
  for (const b of list) {
    if (o.only !== undefined && o.only !== null && b.kind !== o.only) continue;
    const enemy = o.sides ? o.sides.has(b.i) : b.enemy;
    const faded = o.split !== undefined && o.split !== null && b.kind !== o.split;
    ctx.globalAlpha = faded ? 0.35 : 1;
    ctx.fillStyle = enemy ? FOE : FRIEND; ctx.strokeStyle = '#000'; ctx.lineWidth = 1;
    mark(ctx, b.kind, mapX(b.x, s), mapY(b.y, s), s * (faded ? 0.6 : 0.9));
  }
  ctx.globalAlpha = 1;
  if (first) ring(ctx, mapX(first.x, s), mapY(first.y, s), s * 2.2, '#ffd700', 3);
  for (const [set, colour] of o.rings || []) for (const b of list) if (set.has(b.i)) ring(ctx, mapX(b.x, s), mapY(b.y, s), s * 1.9, colour, 2);
  return list;
}
// A kind's symbol as the DATABASE screen draws it ($B47C): 16 x 8 pixels, pixel size p
function drawSymbol(ctx, M, kind, x, y, p, ink) {
  ctx.fillStyle = ink;
  for (let l = 0; l < 8; l++) for (let c = 0; c < 2; c++) {
    const v = M[0xB47C + kind * 16 + l * 2 + c];
    for (let b = 0; b < 8; b++) if (v & (0x80 >> b)) ctx.fillRect(x + (c * 8 + b) * p, y + l * p, p, p);
  }
}
// The enemy's half of each kind as hand_half_to_enemy ($89A0) was meant to choose it: each
// object's total of its distances ($B976) to every object of its kind, the largest half by the
// game's own choice (the first of equal totals), with the port's distance
function meantSides(m) {
  const { M, P } = m, enemy = new Set();
  for (const [first, n] of [[0, 16], [16, 16], [32, 16], [48, 8], [56, 8]]) {
    const at = i => 0x6500 + 6 * i, wd = a => M[a] | M[a + 1] << 8;
    const total = [];
    for (let i = first; i < first + n; i++) {
      let t = 0;
      for (let j = first; j < first + n; j++) t = (t + P.distance({ args: [wd(at(j) + 1), wd(at(i) + 1), wd(at(j) + 3), wd(at(i) + 3)] }).hl) & 0xFFFF;
      total.push(t);
    }
    for (let k = n >> 1; k > 0; k--) {
      let best = 0, pick = 0;
      total.forEach((t, j) => { if (best < t) { best = t; pick = j; } });
      enemy.add(first + pick); total[pick] = 0;
    }
  }
  return enemy;
}
// One turn of the war between sorties, made of war_turn's ($CCF6) six calls in its order, with the
// ATF at its place ($FF0E, $FF10) and a sortie of clock counts ($FF72, one every 90 frames): the
// sides' totals first (count_forces, as the reports leave them). Returns the objects before and
// after, and which moved, were destroyed, changed sides or were built.
function warTurn(m, clock) {
  const { M, P } = m;
  const before = new Map(objects(M).map(b => [b.i, b]));
  P.count_forces({});
  M[0xFF72] = clock & 255; M[0xFF73] = clock >> 8;
  P.find_base_under_atf({});
  P.grow_strengths({});
  P.move_forces({});
  P.battles({});
  const fought = [];
  for (let i = 0; i < 64; i++) fought.push(M[0x6500 + 6 * i]);
  P.build_installations({});
  P.clear_base_mark({});
  const after = objects(M);
  const moved = [], destroyed = new Set(), changed = new Set(), built = new Set();
  for (const [i, a] of before) {
    if (fought[i] === 0xFF) destroyed.add(i);
    else if (!!(fought[i] & 0x80) !== a.enemy) changed.add(i);
  }
  for (const b of after) {
    if (fought[b.i] === 0xFF) { built.add(b.i); continue; }
    const a = before.get(b.i);
    if (a && (a.x !== b.x || a.y !== b.y)) moved.push([a, b]);
  }
  return { before: [...before.values()], after, moved, destroyed, changed, built };
}
// The distance ($B976) from the ATF's place to each object, for the interceptors' look ($94BF)
function distances(m) {
  const { M, P } = m, w = a => M[a] | M[a + 1] << 8;
  return objects(M).map(b => Object.assign({ d: P.distance({ args: [w(0x6500 + 6 * b.i + 1), w(0xFF10), w(0x6500 + 6 * b.i + 3), w(0xFF0E)] }).hl }, b));
}
// The landscape as the flight draws it: the ring of hills at $5B00 filled for a kind of land, then
// each frame the distance flown moved on by the speed (a row of the ring each 64, $8E0C), the grid
// worked out ($C190) and drawn as dots or lines ($C390) into the view's buffer
function landscape(m, terrain) {
  const { M, P } = m;
  M[0xFF1C] = terrain; M[0xFF4F] = 0; M[0xFF1D] = 0; M[0xFF1E] = 0x5B; M[0xFF0A] = 4; M[0xFF0C] = 0;
  P.fill_landscape({});
  return (speed, lines) => {
    let a = (M[0xFF0C] + speed) & 255;
    if (a & 0x40) { a &= 0x3F; M[0xFF1D] = (M[0xFF1D] - 8) & 255; }
    M[0xFF0C] = a; M[0xFF0B] = a >> 2;
    M[0xFF34] = lines ? 1 : 0;
    P.clear_view_buffer({});
    P.landscape_grid({});
    P.draw_landscape({});
    return M[0xBF3C] & 31;    // the buffer's first column that the view shows
  };
}
// The security check's sum for question q, step by step with the port's shift register ($EA4A)
function securityWorking(m, q) {
  const { M, P } = m;
  const lo = q & 255, hi = q >> 8, start = ((hi | lo) & 255) << 8 | lo;
  let steps = (~(3 * q)) & 255; steps = steps || 256;
  M[0xEA6C] = start & 255; M[0xEA6D] = start >> 8;
  for (let k = 0; k < steps; k++) P.shift_register({});
  const reg = M[0xEA6C] | M[0xEA6D] << 8, low = reg & 0x3FF;
  return { lo, hi, start, steps, reg, low, answer: low > 999 ? low - 32 : low };
}
// ---- sound

// The beeper's changes [[T, level], ...], T on the 48K's clock (69,888 to a frame) from the sound's
// start, as the site's model of the beeper plays them (SpectrumAY.live, whose frame is the 128's
// 70,908): samples at rate, with tail seconds of silence after the last change
function renderEdges(edges, rate, tail = 0.3) {
  const F48 = 69888, F128 = 70908;
  const last = edges.length ? edges[edges.length - 1][0] : 0;
  const nf = Math.ceil(last / F48) + 1 + Math.ceil(tail * 50);
  const frames = Array.from({ length: nf }, () => []);
  for (const [T, v] of edges) { const f = Math.floor(T / F48); frames[f].push(Math.min(F128 - 1, Math.round((T - f * F48) * F128 / F48)), 16, v); }
  const L = root.SpectrumAY.live(rate);
  L.push(frames, Infinity);
  const out = new Float32Array(Math.ceil(nf * rate * F128 / 3546900));
  L.render(out, out.length);
  return out;
}
// The 128's sound chip from a recording of one call of the game's driver a frame ([[reg, value,
// ...], ...]), through the same model
function renderCalls(calls, rate, tail = 0.3) {
  const frames = calls.map(c => { const f = []; for (let k = 0; k + 1 < c.length; k += 2) f.push(0, c[k], c[k + 1]); return f; });
  for (let k = Math.ceil(tail * 50); k > 0; k--) frames.push([]);
  const L = root.SpectrumAY.live(rate);
  L.push(frames, Infinity);
  const out = new Float32Array(Math.ceil(frames.length * rate * 70908 / 3546900));
  L.render(out, out.length);
  return out;
}
// One player for a page: play(samples) stops what plays and starts the new sound; stop()
let audio = null, playing = null;
function play(make, onEnd) {
  stop();
  audio = audio || new (root.AudioContext || root.webkitAudioContext)();
  audio.resume();
  const data = make(audio.sampleRate), buf = audio.createBuffer(1, data.length, audio.sampleRate);
  buf.getChannelData(0).set(data);
  const src = audio.createBufferSource(), gain = audio.createGain();
  gain.gain.value = 0.5;
  src.buffer = buf; src.connect(gain); gain.connect(audio.destination);
  src.onended = () => { if (playing === src) { playing = null; if (onEnd) onEnd(); } };
  playing = src; src.start();
  return data.length / audio.sampleRate;
}
function stop() { if (playing) { const p = playing; playing = null; try { p.stop(); } catch (e) { /* stopped already */ } } }

// The unused noise at $CA9A, which the game never calls: bit 0 of each of the ROM's bytes from
// $0000 to $0FFF to the speaker (the level high for a 0 bit), each held for 4 x the address's
// high byte turns of a DJNZ (256 for $00xx), each change stamped at the end of its OUT. bits holds those 4,096 bits, eight to a byte, the
// first in bit 0; e is the byte at $FF5A (the border colour, bit 4 clear). Returns its changes of
// the beeper's level as [[T, level], ...] from the DI, and its length in T-states.
function unusedNoise(bits, e = 0) {
  const edges = [];
  let T = 4 + 10 + 13 + 4 + 7 + 4, level = (e >> 4) & 1;
  for (let hl = 0; hl < 0x1000; hl++) {
    const bit = (bits[hl >> 3] >> (hl & 7)) & 1;
    T += 4 + 12 + (bit ? 7 + 4 : 12);
    const v = bit ? (e >> 4) & 1 : 1;
    T += 11;
    if (v !== level) { edges.push([T, v]); level = v; }
    const b = ((hl >> 8) * 4) & 255 || 256;
    T += 4 + 7 + 4 + 4 + 4 + b * 13 - 5 + 6 + 4 + 7 + 12;
  }
  return { edges, T: T - 5 + 4 + 10 };
}
// ---- the game's sounds, recorded from the port on a copy of the memory

// A machine whose writes to the ports are kept: the beeper's changes of level as [[T, level], ...]
// (rec.edges, T the port's count of T-states), and the sound chip's register writes as
// [register, value, ...] for the frame being recorded (rec.frame). noise is the missile's noise
// table, which the game works out from the ROM (ATSound.noiseTable), for the page's data
function soundMachine(L, noise) {
  const rec = { edges: [], frame: [], reg: 0, level: 0 };
  const m = machine(L, { out: (port, v, T) => {
    if ((port & 0xFF) === 0xFE) { const l = (v >> 4) & 1; if (l !== rec.level) { rec.edges.push([T, l]); rec.level = l; } }
    else if ((port & 0xFFFF) === 0xFFFD) rec.reg = v & 15;
    else if ((port & 0xFFFF) === 0xBFFD) rec.frame.push(rec.reg, v);
  } });
  if (noise) m.P.NOISE = noise;
  m.rec = rec;
  return m;
}
// The title tune on the 128K's sound chip once through: play_ay_tune's frames ($E26B) from the
// start ($E4BD bit 7) until the tune asks to start again. Returns the register writes, a frame each
function tuneChip(L) {
  const m = soundMachine(L), { M, P } = m, calls = [];
  M[0xE4BD] |= 0x82;
  for (let f = 0; f < 10000; f++) {
    m.rec.frame = [];
    P.ay_frame({ hl: 0xE4BD });
    if (f > 0 && (M[0xE4BD] & 0x80)) break;
    calls.push(m.rec.frame);
  }
  return calls;
}
// The title tune on the beeper once through ($ED2F), with no key pressed: its edges and length in
// T-states. The interrupt's own time between the notes is left out
function tuneBeeper(L) {
  const m = soundMachine(L), g = m.P.beeper_tune_once({});
  m.P.T = 0;
  while (!g.next().done) { /* every yield is a stretch of time, already counted in P.T */ }
  return { edges: m.rec.edges, T: m.P.T };
}
// One effect, asked for by its bit in $FF58 and played a frame at a time from the interrupt
// ($C96A), on the beeper (chip false) or the sound chip ($7CFB), until it has ended or for o.frames
// frames: the beeper's edges, or the chip's writes a frame each. o.thrust sets $FF20 for the engine
function effect(L, noise, bit, chip, o = {}) {
  const m = soundMachine(L, noise), { M, P } = m, calls = [];
  Object.assign(M, { [0xFF57]: chip ? 2 : 1, [0xFF59]: 0, [0xFF58]: bit, [0xFF5A]: 0, [0xFF20]: o.thrust || 0 });
  P.T = 0;
  let quiet = 0;
  for (let f = 0; f < 500; f++) {
    if (o.frames ? f >= o.frames : quiet >= 3) break;
    P.T = Math.max(P.T, f * 69888);
    m.rec.frame = [];
    P.beeper_effects({});
    calls.push(m.rec.frame);
    if (!M[0xFF59]) quiet++;
  }
  return chip ? calls : { edges: m.rec.edges, T: P.T };
}
// ---- the loading picture

// The loading picture as the tape brings it in, from port/data/loading.json: the tape's own bytes,
// each turned over and XORed with the high byte of its address as it lands ($E017). The screen is
// black until its colours arrive, because the loader has set every colour cell to black ink on
// black paper. The border is the loader's: at every edge of the tape's signal it moves the border
// on to the next of the eight colours ($E0C6), so a byte, 16 edges, starts on the same colour as
// the one before it. Plays from the picture's first byte when the canvas comes into view.
function loadingPlayer({ canvas, again, skip, status, data, border = 16 }) {
  const S = root.Spectrum, tape = S.unbase64(data.tape), n = tape.length;
  const picture = new Uint8Array(n), before = new Uint8Array(n);
  for (let k = 0; k < n; k++) picture[k] = tape[k] ^ 0xFF ^ ((0x4000 + k) >> 8);
  const ends = S.tapeTimes(tape, data.bit0, data.bit1), END = ends[n - 1], TPS = 3.5e6;
  const RGB = S.PAL.map(c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)));
  // the edges of the byte arriving at T-state t that have passed, or -1 once the picture is in
  const edges = t => {
    const k = S.bytesIn(ends, t);
    if (k >= n) return -1;
    let at = k ? ends[k - 1] : 0, e = 0;
    for (; e < 16; e++) { const p = (tape[k] >> (7 - (e >> 1))) & 1 ? data.bit1 : data.bit0; if (at + p > t) break; at += p; }
    return e;
  };
  const ctx = canvas.getContext('2d');
  canvas.style.imageRendering = 'pixelated';
  const paint = t => {
    const got = S.bytesIn(ends, t), img = S.screenPixels(S.partLoaded(before, picture, got), { borderColour: 0, border });
    if (got < n) {
      const { width, height, data: px } = img, frame = Math.floor(t / 69888) * 69888;
      for (let y = 0; y < height; y++) {
        const line = frame + (64 - border + y) * 224, inside = y >= border && y < border + 192;
        for (let x = 0; x < width; x++) {
          if (inside && x === border) x += 256;
          const e = edges(line + (x - border) / 2), v = RGB[e < 0 ? 0 : e & 7], o = (y * width + x) * 4;
          px[o] = v[0]; px[o + 1] = v[1]; px[o + 2] = v[2];
        }
      }
    }
    if (canvas.width !== img.width) canvas.width = img.width;
    if (canvas.height !== img.height) canvas.height = img.height;
    const id = ctx.createImageData(img.width, img.height); id.data.set(img.data); ctx.putImageData(id, 0, 0);
    return got;
  };
  let t0 = 0, raf = 0;
  const tick = now => {
    const t = Math.max(0, now - t0) / 1000 * TPS, got = paint(t);
    if (status) status.textContent = got < n ? Math.floor(t / TPS) + ' s, ' + got.toLocaleString('en-GB') + ' of ' + n.toLocaleString('en-GB') + ' bytes' : '';
    raf = got < n ? requestAnimationFrame(tick) : 0;
  };
  const go = () => { cancelAnimationFrame(raf); t0 = performance.now(); raf = requestAnimationFrame(tick); };
  const done = () => { cancelAnimationFrame(raf); raf = 0; paint(END); if (status) status.textContent = ''; };
  if (again) again.addEventListener('click', go);
  if (skip) skip.addEventListener('click', done);
  paint(0);
  if (typeof IntersectionObserver !== 'undefined') {
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); go(); } }, { threshold: 0.4 });
    io.observe(canvas);
  } else go();
  return { go, skip: done, picture, seconds: END / TPS };
}
root.ATPages = { machine, seeded, drawBuffer, sprite, CELL, cell, drawMap, drawPiece, KINDS, PLURAL, objects, mapX, mapY, mark, ring, reach, nearest, drawWorld, drawSymbol, warTurn, distances, landscape, securityWorking, meantSides, FRIEND, FOE, renderEdges, renderCalls, play, stop, unusedNoise, loadingPlayer, soundMachine, tuneChip, tuneBeeper, effect };
})(typeof window !== 'undefined' ? window : globalThis);
