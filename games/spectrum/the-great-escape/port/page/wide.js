/* port/page/wide.js */
// The Play page's wide view: the picture the game would draw were its window somewhere else on the
// map at the same moment, for as much of the camp round the window as the screen has room for.
//
// The page keeps a copy of the machine from each pass of the main loop, taken where the pass has
// moved everyone, scrolled its window and is about to draw the characters and items over it
// ($9DAB). A piece of the wide picture is drawn on that copy by the game's own routines, as the
// pass would draw it with its window standing there: the map's tiles drawn into the window buffer
// ($A7C9, $A8A2), as the game draws the camp from nothing when the hero comes out of a door
// ($B2FC), the items near it marked ($DB9E), and the characters in the slots and the items drawn
// over the tiles, behind the scenery in front of them ($B866). The piece is the window buffer, 24
// tiles by 17, read back; the copy is set back before the next piece, and nothing done to it
// reaches the game. At the window's own place the piece is the buffer the pass draws.
//
// The pass has slots for the hero and seven others, given to those near its window. Everyone
// else outdoors is brought in on the copy, seven at a time, once a copy, and drawn by every piece
// he falls in as he came out ("The characters out of play", below).
//
// Indoors the game draws the whole room in its window buffer and never scrolls, so the wide view
// has nothing to add round the room. At night the three searchlights are drawn where they stand
// after the pass has moved them ($ADBD), with the shape the game draws them with ($AF3E), in the
// window's colour attributes: yellow ink in a light, the night's blue elsewhere.
//
//   const wide = TGWide.create()
//   wide.snap(rt, old)     the copy of the page's machine (page/runtime.js) as it stands, at $9DAB:
//                          { t, M }; old, a copy no longer wanted, lends it its memory
//   wide.drawn(snap, rt)   once the pass has copied its window to the screen ($9DB1): the window
//                          as the screen shows it, noted on the copy: view { x, y, half, lines },
//                          the map position (x, y) where the pass scrolled it, half when the screen
//                          starts half a byte into the buffer ($A7C8), lines the lines it starts
//                          down ($A7C7); room, colour (the window's attribute, $AB6A) and t, the
//                          clock's time
//   wide.lights(snap, rt)  once the pass has moved the searchlights ($9DBF): their places, noted
//                          on the copy, or the one place of the light that has the hero
//   wide.render(snap, x, y, w, h, out, anchor)
//                          the picture w by h pixels from (x, y) on the map, in its pixels (tile
//                          column c, row r at 8c, 8r; the screen's window starts at 8 x view.x +
//                          (half ? 4 : 8), 8 x view.y + lines): a byte a pixel, 0 paper, 1 ink, 2
//                          off the camp, 3 ink lit by a searchlight; out, if given, is filled
//                          rather than a new array; anchor { x, y }, for the tests, lays the grid
//                          of pieces from that map position rather than from the window's
//   wide.piece(snap, x, y) the window buffer drawn with the window at map position (x, y): 24 bytes
//                          a line for 136 lines, or null where no piece can stand
//   wide.restore(snap)     the copy's machine (wide.P, wide.M) set to the snap, for the tests
(function (root) {
'use strict';
// the window buffer: 24 tiles by 17, 24 bytes a line, 136 lines, at $F290
const COLS = 24, ROWS = 17, PW = COLS * 8, PH = ROWS * 8, BUF = 0xF290;
// the camp: 54 supertiles of 4 tiles across, rows 1 to 34 of the map counted from $BCB8 (row 0 is
// the end of a routine); the window's map position runs from 0 to $C0 across and 0 to $7C down
const CAMP = { x0: 0, x1: 216 * 8, y0: 4 * 8, y1: 140 * 8 }, MAX_X = 0xC0, MAX_Y = 0x7C;
// the searchlights: three of seven bytes from $AD29, the place of the one that has the hero at
// $AE76, its state at $81BD ($1F while it has him), the shape at $AF3E, 16 rows of 16 bits
const LIGHTS = 0xAD29, CAUGHT = 0xAE76, LIGHT_STATE = 0x81BD, SHAPE = 0xAF3E;

function create() {
  const TGE = root.TGE;
  const M = new Uint8Array(0x10000);
  // the copy's chips: no key down, the beeper and the delays doing nothing
  const P = TGE.create(M, { in: () => 0xFF, out() {}, spend() {} });
  const word = a => M[a] | M[a + 1] << 8;
  const SLOTS = 0x8000, SLOT = 0x20, RECORDS = 0x7612, ITEMS = 0x76C9, N = COLS * PH;

  function restore(s) { M.set(s.M); }
  function snap(rt, old) {
    const s = old && old.M ? old : { M: new Uint8Array(0x10000) };
    s.M.set(rt.M);
    s.t = rt.t;
    s.view = null; s.lights = null; s.room = rt.M[0x68A0];
    s.pieces = new Map(); s.groups = null;
    return s;
  }
  function drawn(s, rt) {
    const R = rt.M;
    s.view = { x: R[0x81BB], y: R[0x81BC], half: R[0xA7C8] ? 1 : 0, lines: (R[0xA7C7] / 24) | 0 };
    s.room = R[0x68A0];
    s.colour = R[0xAB6A];
    s.t = rt.t;
  }
  function lights(s, rt) {
    const R = rt.M;
    if (!R[0xA146] || R[0x68A0]) { s.lights = []; return; }
    if (R[LIGHT_STATE] === 0x1F) { s.lights = [{ x: R[CAUGHT], y: R[CAUGHT + 1] }]; return; }
    s.lights = [0, 1, 2].map(i => ({ x: R[LIGHTS + 7 * i], y: R[LIGHTS + 7 * i + 1] }));
  }
  // the shape's 256 cells, a byte each, 1 where the light is yellow
  function shape(S) {
    const c = new Uint8Array(256);
    for (let r = 0; r < 16; r++) for (let k = 0; k < 16; k++) c[r * 16 + k] = (S[SHAPE + 2 * r + (k >> 3)] >> (7 - (k & 7))) & 1;
    return c;
  }

  // The characters out of play. The pass has seven slots besides the hero's, given to those
  // within reach of its window; everyone else outdoors stands in his record ($7612, seven bytes:
  // number, room, place in units of 8). They are brought in on the copy once for each copy, and
  // every piece draws them as they came out, so that a man who stands across two pieces is the
  // same man in both. Those whose place would meet someone already on the map (bump: within 4
  // across and along, 24 in height) are left out, as bring_in leaves them out; the rest are
  // brought in seven at a time (spawn, $C4E0) in slots given up, with the random numbers ($C41A)
  // as they stood at the copy, each slot starting him afresh: facing up the map in his first
  // picture, with no input before the one his route gives him, so that his first frame is
  // chosen for him ($B6C2). A slot given up keeps its last character's frame and picture, and
  // would draw him in them. Each then takes the frame of his animation the pass gives everyone
  // ($B5CE), and his slot is kept. Someone whose picture would fall in the window's own buffer is
  // left out: the pass had no slot for him there, and the screen shows the pass.
  function groups(s) {
    if (s.groups) return s.groups;
    s.groups = [];
    if (s.room) return s.groups;
    restore(s);
    const near = (mine, other) => { const hi = (other + 4) & 0xFFFF; return mine === hi || (mine < hi && mine >= ((hi - 8) & 0xFFFF)); };
    const meets = (a, b) => near(a[0], b[0]) && near(a[1], b[1]) && Math.abs(a[2] - b[2]) < 0x18;
    const taken = [];
    for (let sl = SLOTS; sl < SLOTS + 8 * SLOT; sl += SLOT) if (!(M[sl + 1] & 0x80)) taken.push([word(sl + 0x0F), word(sl + 0x11), M[sl + 0x13]]);
    const recs = [];
    for (let k = 0, rec = RECORDS; k < 26; k++, rec += 7) {
      if ((M[rec] & 0x40) || M[rec + 1] !== 0) continue;
      const at = [M[rec + 2] * 8, M[rec + 3] * 8, (M[rec + 4] * 8) & 0xFF];
      if (taken.some(t => meets(at, t))) continue;
      taken.push(at); recs.push(rec);
    }
    const canon = word(0xC41A), men = [];
    for (let i = 0; i < recs.length; i += 7) {
      restore(s);
      for (let sl = SLOTS + SLOT; sl < SLOTS + 8 * SLOT; sl += SLOT) { M[sl] = 0xFF; M[sl + 1] = 0xFF; }
      const got = [];
      for (const rec of recs.slice(i, i + 7)) {
        let sl = SLOTS + SLOT;
        while (M[sl] !== 0xFF) sl += SLOT;
        M[0xC41A] = canon & 0xFF; M[0xC41B] = canon >> 8;
        M[sl + 0x0D] = 0; M[sl + 0x17] = 0;
        P.spawn(rec);
        if (M[sl] === 0xFF) continue;
        M[sl + 0x0D] |= 0x80; M[sl + 0x0E] = 0;
        got.push(sl);
      }
      let saved = got.map(sl => M.slice(sl, sl + SLOT));
      try { P.animate_all(); saved = got.map(sl => M.slice(sl, sl + SLOT)); }
      catch (e) { if (e !== TGE.RESTART) throw e; }        // he would catch the hero: as he came in
      men.push(...saved);
    }
    // where each picture falls: columns from x / 8, a byte more for its shift, and lines from y,
    // its width and height from the frame of its sprite set ($81B7 x 6 from the set at +$15)
    const vx = M[0x81BB], vy = M[0x81BC] * 8, box = m => {
      const def = ((m[0x15] | m[0x16] << 8) + ((m[0x17] * 6) & 0xFF)) & 0xFFFF;
      const x = (m[0x18] | m[0x19] << 8) >> 3, y = m[0x1A] | m[0x1B] << 8;
      return { x0: x, x1: x + s.M[def] + 1, y0: y, y1: y + s.M[def + 1] };
    };
    const out = men.map(m => ({ m, b: box(m) }))
      .filter(({ b }) => b.x1 <= vx || b.x0 >= vx + COLS || b.y1 <= vy || b.y0 >= vy + PH)
      .sort((p, q) => p.b.y0 - q.b.y0 || p.b.x0 - q.b.x0);
    // drawn seven at a time, those nearest each other together, so that one in front of another
    // is drawn in front of him
    for (let i = 0; i < out.length; i += 7) {
      const g = out.slice(i, i + 7);
      s.groups.push({ men: g.map(e => e.m), x0: Math.min(...g.map(e => e.b.x0)), x1: Math.max(...g.map(e => e.b.x1)), y0: Math.min(...g.map(e => e.b.y0)), y1: Math.max(...g.map(e => e.b.y1)) });
    }
    return s.groups;
  }

  // the window buffer with the window at (x, y), drawn on the copy as the pass would
  function piece(s, x, y) {
    const key = x + ',' + y;
    if (s.pieces.has(key)) return s.pieces.get(key);
    let out = null;
    const v = s.view;
    if (x === v.x && y === v.y) {
      // the window's own place: the sprites drawn over the buffer the pass has scrolled ($B866)
      restore(s);
      P.draw_sprites();
      out = M.slice(BUF, BUF + N);
    } else if (!s.room && x >= 0 && x <= MAX_X && y >= 0 && y <= MAX_Y) {
      // elsewhere outdoors: the map drawn whole there ($A7C9, $A8A2), as when the hero comes out
      // of a door ($B2FC); the items near it marked ($DB9E); the characters in the slots drawn
      // as the pass moved them, with the items, behind the scenery in front of them
      const at = () => { restore(s); M[0x81BB] = x; M[0x81BC] = y; };
      at();
      P.copy_map_view(); P.redraw_map();
      const tiles = M.slice(BUF, BUF + N), mark = () => { M[0x81BB] = x; M[0x81BC] = y; P.mark_nearby_items(); };
      mark();
      P.draw_sprites();
      out = M.slice(BUF, BUF + N);
      // then the men out of play whose pictures fall in it, seven at a time in the slots, laid
      // over the picture where nothing was drawn: the bytes a sprite left as they were, found by
      // drawing the same sprites again over the tiles turned inside out
      const near = groups(s).filter(g => g.x1 > x && g.x0 < x + COLS && g.y1 > y * 8 && g.y0 < y * 8 + PH);
      if (near.length) {
        at();
        for (let i = 0; i < N; i++) M[BUF + i] = tiles[i] ^ 0xFF;
        mark();
        P.draw_sprites();
        const bare = new Uint8Array(N);
        for (let i = 0; i < N; i++) bare[i] = out[i] === tiles[i] && M[BUF + i] === (tiles[i] ^ 0xFF) ? 1 : 0;
        for (const g of near) {
          at();
          M.set(tiles, BUF);
          for (let hl = ITEMS, b = 16; b; b--, hl += 7) M[hl] &= 0x3F;
          M[SLOTS + 7] &= 0x7F;
          for (let k = 0; k < 7; k++) {
            const sl = SLOTS + SLOT * (k + 1);
            if (k < g.men.length) M.set(g.men[k], sl); else { M[sl] = 0xFF; M[sl + 1] = 0xFF; }
          }
          P.draw_sprites();
          for (let i = 0; i < N; i++) if (bare[i] && M[BUF + i] !== tiles[i]) { out[i] = M[BUF + i]; bare[i] = 0; }
        }
      }
    }
    s.pieces.set(key, out);
    return out;
  }

  function render(s, x, y, w, h, out, anchor) {
    const pic = out || new Uint8Array(w * h);
    pic.fill(2);
    const v = s.view;
    if (!v) return pic;
    const ax = anchor ? anchor.x : v.x, ay = anchor ? anchor.y : v.y;
    // the pieces' grid: piece (i, j) is the map from tile (ax + 24i, ay + 17j), drawn from a
    // window standing there or, past the edge of where the window can stand, from the nearest
    // place it can, so that every tile of the camp is drawn with the window round it
    const i0 = Math.floor((x - ax * 8) / PW), i1 = Math.floor((x + w - 1 - ax * 8) / PW);
    const j0 = Math.floor((y - ay * 8) / PH), j1 = Math.floor((y + h - 1 - ay * 8) / PH);
    const indoors = !!s.room;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const tx = ax + COLS * i, ty = ay + ROWS * j;
      // the part of the picture this piece covers, in map pixels, inside the camp
      let px0 = Math.max(x, tx * 8), px1 = Math.min(x + w, tx * 8 + PW);
      let py0 = Math.max(y, ty * 8), py1 = Math.min(y + h, ty * 8 + PH);
      if (!indoors) { px0 = Math.max(px0, CAMP.x0); px1 = Math.min(px1, CAMP.x1); py0 = Math.max(py0, CAMP.y0); py1 = Math.min(py1, CAMP.y1); }
      else {
        // indoors only what the screen shows of the buffer: the rest is the room's edge or whatever
        // the buffer last held
        const sx = v.x * 8 + (v.half ? 4 : 8), sy = v.y * 8 + v.lines;
        px0 = Math.max(px0, sx); px1 = Math.min(px1, sx + 184); py0 = Math.max(py0, sy); py1 = Math.min(py1, sy + 128);
      }
      if (px0 >= px1 || py0 >= py1) continue;
      const wx = indoors ? tx : Math.max(0, Math.min(MAX_X, tx)), wy = indoors ? ty : Math.max(0, Math.min(MAX_Y, ty));
      const b = piece(s, wx, wy);
      if (!b) continue;
      for (let py = py0; py < py1; py++) {
        const row = (py - wy * 8) * COLS, o = (py - y) * w - x;
        for (let px = px0; px < px1; px++) {
          const bx = px - wx * 8;
          pic[o + px] = (b[row + (bx >> 3)] >> (7 - (bx & 7))) & 1;
        }
      }
    }
    // the searchlights, in the cells of the screen as the window's place on it sets them out
    if (!indoors && s.lights && s.lights.length) {
      const cells = shape(s.M);
      const ox = v.x * 8 + (v.half ? 4 : 8) - 8, oy = v.y * 8 + v.lines;
      for (const l of s.lights) {
        const lx = ox + 8 * (l.x - v.x), ly = oy + 8 * (l.y - v.y);
        for (let r = 0; r < 16; r++) for (let k = 0; k < 16; k++) {
          if (!cells[r * 16 + k]) continue;
          const cx = lx + 8 * k - x, cy = ly + 8 * r - y;
          for (let yy = Math.max(0, cy); yy < Math.min(h, cy + 8); yy++) {
            for (let xx = Math.max(0, cx), o = yy * w; xx < Math.min(w, cx + 8); xx++) if (pic[o + xx] === 1) pic[o + xx] = 3;
          }
        }
      }
    }
    return pic;
  }

  return { snap, drawn, lights, piece, render, restore, P, M };
}
root.TGWide = { create, COLS, ROWS, CAMP };
})(typeof window !== 'undefined' ? window : globalThis);
// end of port/page/wide.js
