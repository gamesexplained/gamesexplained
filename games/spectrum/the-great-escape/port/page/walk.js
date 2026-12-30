/* port/page/walk.js */
// People drawn on the pages' picture of the camp and its rooms, and moments of play read back from
// a recording. It uses tgWindow and tgRoom (tg-map) and tgFrame and tgPixels (tg-sprites), and is
// written again from the listing; test_walk.js holds it to the game's own window, pixel for pixel.
//
//   tgPlay(b64)       a recording of play: [{ room, wx, wy, half, lines, people }], one for each
//                     pass of the game's main loop. room is 0 outdoors; (wx, wy) is the window's
//                     top left tile ($81BB), half and lines how far into its buffer the screen
//                     starts ($A7C8, $A7C7); people are the eight slots ($8000), the hero first,
//                     each null or { set, frame, x, y, h }: his pictures, the one shown, and his
//                     place. pokes is how many of the recording's poke, the bytes of the
//                     rooms' descriptions the game changed ([address, value]), are in by then.
//   tgAt(p)           where a person's picture falls on the camp, in pixels (screen_pos, $B729)
//   tgScene(M, s, bg) the window of moment s: 184 by 128 bytes, 1 for ink, 0 for paper; bg, if
//                     given, is the window's buffer without people, from tgBack
//   tgStamp(M, p, room, put)  person p's picture, masked by the scenery in front of him: put(x, y,
//                     ink) for each pixel he covers
const TG_SETS = [0xCE2E, 0xCEA6, 0xCED6, 0xCE76, 0xCE22, 0xCE28];
function tgAt(p) { return { x: (p.y + 0x200 - p.x) * 2, y: 0x800 - p.x - p.y - p.h }; }

// the scenery's masks ($E55F on), each a width and then cells, a run being a count with bit 7 set
// and the cell: unrolled once into { w, cells }
const tgMaskCache = new WeakMap();
function tgMaskShape(M, n) {
  let all = tgMaskCache.get(M);
  if (!all) tgMaskCache.set(M, all = []);
  if (all[n]) return all[n];
  let a = M[0xEBC5 + 2 * n] | M[0xEBC6 + 2 * n] << 8;
  const w = M[a++], cells = [];
  while (cells.length < w * 32 && a < 0xEA7C) {
    if (M[a] & 0x80) { for (let k = M[a] & 0x7F; k; k--) cells.push(M[a + 1]); a += 2; } else cells.push(M[a++]);
  }
  return all[n] = { w, cells };
}
// the pieces of scenery that can hide somebody: outdoors 59 at $EC01, indoors the room's own from
// the 47 at $EA7C, by the numbers in its description (setup_room, $6A35)
function tgPieces(M, room) {
  if (!room) return Array.from({ length: 59 }, (_, k) => M.subarray(0xEC01 + 8 * k, 0xEC09 + 8 * k));
  let a = M[0x6BAB + 2 * room] | M[0x6BAC + 2 * room] << 8;
  a += 1; a += M[a] ? 4 * M[a] + 1 : 1;
  return Array.from({ length: M[a] }, (_, k) => Uint8Array.of(...M.subarray(0xEA7C + 7 * M[a + 1 + k], 0xEA83 + 7 * M[a + 1 + k]), 0x20));
}
// mask_sprite ($B916): the pixels of person p that scenery covers. A piece hides him when he
// stands beyond its three places.
function tgStamp(M, p, room, put) {
  const f = tgFrame(M, p.set, p.frame & 0x7F), at = tgAt(p), w = f.wb * 8;
  const px = tgPixels(M, f.pic, f.mask, f.wb, f.h, !!(p.frame & 0x80));
  const X = room ? p.x : (p.x + 4) >> 3, Y = room ? p.y : p.y >> 3, H = room ? p.h : p.h >> 3;
  const cx = at.x >> 3, cy = at.y >> 3, over = [];
  for (const q of tgPieces(M, room)) {
    if (cx - 1 >= q[2] || cx + 3 < q[1] || cy - 1 >= q[4] || cy + 4 < q[3]) continue;
    if (X <= q[5] || Y < q[6] || (H ? H - 1 : 0) >= q[7]) continue;
    over.push(q);
  }
  for (let y = 0; y < f.h; y++) for (let x = 0; x < w; x++) {
    const v = px[y * w + x];
    if (!v) continue;
    const sx = at.x + x, sy = at.y + y, c = sx >> 3, r = sy >> 3;
    let hidden = false;
    for (const q of over) {
      if (c < q[1] || c > q[2] || r < q[3] || r > q[4]) continue;
      const m = tgMaskShape(M, q[0]), t = m.cells[(r - q[3]) * m.w + c - q[1]];
      if (t && !((M[0x8218 + 8 * t + (sy & 7)] >> (7 - (sx & 7))) & 1)) { hidden = true; break; }
    }
    if (!hidden) put(sx, sy, v === 1 ? 1 : 0);
  }
}
// the order people are drawn in (next_drawable, $B89C): the furthest back first
function tgOrder(people) {
  const left = people.filter(Boolean), out = [];
  while (left.length) {
    let bx = 0, by = 0, sel = -1;
    left.forEach((p, i) => { if (p.x + 4 >= bx && p.y + 4 >= by) { sel = i; bx = p.x; by = p.y; } });
    out.push(left.splice(sel, 1)[0]);
  }
  return out;
}
function tgBack(M, s) { return s.room ? tgRoom(M, s.room) : tgWindow(M, s.wx, s.wy); }
function tgScene(M, s, bg) {
  const b = bg || tgBack(M, s), out = new Uint8Array(184 * 128), ox = s.half ? 4 : 8, oy = s.lines;
  for (let y = 0; y < 128; y++) for (let x = 0; x < 184; x++) { const X = x + ox; out[y * 184 + x] = (b[(y + oy) * 24 + (X >> 3)] >> (7 - (X & 7))) & 1; }
  const x0 = s.wx * 8 + ox, y0 = s.wy * 8 + oy;
  for (const p of tgOrder(s.people)) tgStamp(M, p, s.room, (x, y, v) => {
    if ((x -= x0) >= 0 && x < 184 && (y -= y0) >= 0 && y < 128) out[y * 184 + x] = v;
  });
  return out;
}

// the whole camp on a canvas of its own, 1,728 by 1,088, rows 1 to 34 of the map, its ink in colour
// rgb on black
function tgCampCanvas(M, rgb) {
  const c = document.createElement('canvas'); c.width = 1728; c.height = 1088;
  const x = c.getContext('2d'), img = x.createImageData(1728, 1088), d = img.data;
  for (let ty = 4; ty < 140; ty++) for (let tx = 0; tx < 216; tx++) {
    const t = tgMapTile(M, tx, ty);
    for (let i = 0; i < 8; i++) for (let k = 0; k < 8; k++) {
      const o = (((ty - 4) * 8 + i) * 1728 + tx * 8 + k) * 4, on = (t[i] >> (7 - k)) & 1;
      for (let j = 0; j < 3; j++) d[o + j] = on ? rgb[j] : 0;
      d[o + 3] = 255;
    }
  }
  x.putImageData(img, 0, 0);
  return c;
}

// A recording is bytes, base64: how many moves the two lists hold, the moves (a person's picture
// and his steps in x, y and height; the window's steps, its half and its lines), then what changes
// from pass to pass:
//   0-223    slot v / 28, rounded down, makes move v % 28
//   224      the window makes the move the next byte names
//   225      a slot filled: slot, set, frame, x, y (two bytes each), height
//   226      a slot emptied: slot
//   227      the window placed: room, wx, wy, half and lines
//   228      a byte of the rooms' descriptions: address (two bytes), value
//   229      the end of a pass, and as many more the same as the next two bytes say
//   230-255  the end of a pass, and v - 230 more the same
function tgPlay(b64) {
  const b = Uint8Array.from(atob(b64), c => c.charCodeAt(0)), s8 = v => (v > 127 ? v - 256 : v);
  let i = 2;
  const moves = [], views = [], out = [], poke = [];
  for (let k = 0; k < b[0]; k++, i += 4) moves.push([b[i], s8(b[i + 1]), s8(b[i + 2]), s8(b[i + 3])]);
  for (let k = 0; k < b[1]; k++, i += 4) views.push([s8(b[i]), s8(b[i + 1]), b[i + 2], b[i + 3]]);
  let s = { room: 0, wx: 0, wy: 0, half: 0, lines: 0, people: Array(8).fill(null), pokes: 0 };
  const people = (k, p) => { s.people = s.people.slice(); s.people[k] = p; };
  while (i < b.length) {
    const v = b[i++];
    if (v < 224) {
      const k = Math.floor(v / 28), p = s.people[k], m = moves[v % 28];
      people(k, { set: p.set, frame: m[0], x: p.x + m[1], y: p.y + m[2], h: p.h + m[3] });
    } else if (v === 224) {
      const m = views[b[i++]];
      s.wx += m[0]; s.wy += m[1]; s.half = m[2]; s.lines = m[3];
    } else if (v === 225) {
      people(b[i], { set: TG_SETS[b[i + 1]], frame: b[i + 2], x: b[i + 3] | b[i + 4] << 8, y: b[i + 5] | b[i + 6] << 8, h: b[i + 7] }); i += 8;
    } else if (v === 226) people(b[i++], null);
    else if (v === 227) { s.room = b[i]; s.wx = b[i + 1]; s.wy = b[i + 2]; s.half = b[i + 3] >> 7; s.lines = b[i + 3] & 0x7F; i += 4; }
    else if (v === 228) { poke.push([b[i] | b[i + 1] << 8, b[i + 2]]); s.pokes = poke.length; i += 3; }
    else {
      let n = v - 230;
      if (v === 229) { n = b[i] | b[i + 1] << 8; i += 2; }
      for (; n >= 0; n--) out.push(s);
      s = Object.assign({}, s);
    }
  }
  out.poke = poke;
  return out;
}
// end of port/page/walk.js
