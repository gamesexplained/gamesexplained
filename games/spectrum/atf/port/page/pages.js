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
// The world: the map, and each object marked in its side's colour. o.only draws one kind; o.sides
// gives each object's side (true for the enemy) in place of the game's; o.split draws, for one
// kind, a line from its first object to each of the others
function drawWorld(ctx, M, s, o = {}) {
  drawMap(ctx, M, s);
  const list = objects(M);
  ctx.lineWidth = 1;
  if (o.split !== undefined) {
    const kind = list.filter(b => b.kind === o.split), first = kind[0];
    if (first) for (const b of kind.slice(1)) {
      ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(mapX(first.x, s), mapY(first.y, s)); ctx.lineTo(mapX(b.x, s), mapY(b.y, s)); ctx.stroke();
    }
    ctx.setLineDash([]);
  }
  for (const b of list) {
    if (o.only !== undefined && o.only !== null && b.kind !== o.only) continue;
    const enemy = o.sides ? o.sides.has(b.i) : b.enemy;
    ctx.fillStyle = enemy ? FOE : FRIEND; ctx.strokeStyle = '#000';
    mark(ctx, b.kind, mapX(b.x, s), mapY(b.y, s), s * 0.9);
  }
  return list;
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
root.ATPages = { machine, seeded, drawBuffer, sprite, CELL, cell, drawMap, drawPiece, KINDS, objects, mapX, mapY, mark, drawWorld, meantSides, FRIEND, FOE, renderEdges, renderCalls, play, stop, unusedNoise };
})(typeof window !== 'undefined' ? window : globalThis);
