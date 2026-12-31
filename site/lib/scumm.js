// The rooms and costumes of a SCUMM game on the Commodore 64, drawn as the game draws them, from the
// bytes of its disks (kit/scumm/game.py reads the resources out). For versions 0 (Maniac Mansion)
// and 1 (Zak McKracken), which pack and draw a room the same way and an actor's costume each its own
// way. No dependencies: the pictures are colour numbers, and a page takes the colours from C64.PAL.
// Exposes Scumm (window.Scumm on a page; globalThis.Scumm in node).
//
// Ported from the two games' own code. The addresses below are Maniac Mansion's in v0 and Zak
// McKracken's in v1; the decoder is at the same place in both. test_rooms.js and test_costumes.js in
// each game's folder run this file beside that code, stream by stream and frame by frame, and
// kit/scumm/test_scumm_draw.js checks it on resources written by hand.
//
// Rooms
// Scumm.bytes(s)       the bytes of a base64 string, as a Uint8Array.
// Scumm.decoder(b, p)  decode_start ($0104) and decode_byte ($0122) on the bytes b from index p. The
//   stream's first four bytes are its commonest; the function returned gives the next byte each
//   call. A code byte below $40 is followed by that many bytes plus one, copied; $40 to $7F repeat
//   the byte after it (code & $3F) + 1 times; $80 and over repeat common byte (code >> 5) & 3,
//   (code & $1F) + 1 times.
// Scumm.roomCells(room, drawn)  the room's screen. room holds the room's size in cells, its streams in
//   base64 as they lie in its resource, and its objects:
//     { w, h, cs, pic, col, mask, mch, mn, objs }: the character set, the characters, the colours,
//       the mask, and the mask characters, of which mn bytes are decoded after a two-byte size;
//     objs[i] is [number, name, x, y, width, height, parent, parent state, drawn at the start,
//       picture]: x to height in cells, parent the place in objs of the object it depends on,
//       counted from 1 (0: none), the parent state 1 when that object must be drawn, 0 when it must
//       not, and the picture a stream in base64.
//   drawn[i] says whether object i has bit 7 of its state set. Returns { w, h, cs, chr, col, mask,
//   mch, shown }: the character set (2,048 bytes), the character, colour and mask character of each
//   cell row by row (the streams hold them a column at a time), the mask characters, and shown[i],
//   true for each object whose picture was drawn. Objects are drawn from the last to the first, each
//   one whose state has bit 7 set and whose parent, and the parent's parent, are in the states they
//   need; each picture is decoded a row at a time, its characters, then its colours, then its mask,
//   and every cell it covers is replaced.
// Scumm.roomPixels(c, room)  the picture of c, which roomCells gave, 8 pixels to a column and a row:
//   { w, h, px } with a colour number from 0 to 15 for each pixel. room also holds bg, c1 and c2, its
//   background and shared colours. Multicolour text mode, as the games set the chip: a cell whose
//   colour has bit 3 set is four double-wide pixels to a byte, 00 the background ($D021), 01 and 10
//   the shared colours ($D022, $D023) and 11 the cell's colour less 8; any other cell is eight
//   pixels, 1 in the cell's colour and 0 the background.
//
// Costumes
// Both versions draw an actor's eight limbs in order into a sprite column three bytes wide, each byte
// four double-wide pixels: 0 shows what is behind, and the game gives 1, 2 and 3 their colours.
// Scumm.word(D, i)     the two-byte number at D[i], low byte first.
//
// Scumm.v0: D is the costume resource with its four-byte header. Its parts are counted from byte 9: a
//   word at 5 the limbs' commands, a word at 7 the animations, eight bytes each, and byte 4 how far the
//   high bytes of the pictures' addresses lie from byte 9 (the low bytes start at 2).
// v0.state()           a sprite slot as set_up_actor ($3927) leaves it: for each limb its frame, where
//   its run of pictures starts in the commands, the animation it plays, the one it is asked for, the
//   times left to play it, the times asked for, and whether it is mirrored.
// v0.start(D, st, n, repeats)  set_limb_animations ($25FF): animation n for the actor, repeats times
//   more ($FF: for ever). Its byte for a limb is $FF to leave the limb alone, or the limb's own
//   animation, with bit 7 for a picture drawn mirrored.
// v0.step(D, st)       one pass of animate_actor ($2504) without the mouth: each limb starts the
//   animation it is asked for (start_limb_animation, $258E), then goes on to its next picture
//   (step_limb, $2526), back to the first at the end of the run for as many times as were asked for,
//   and holds the last after that.
// v0.drawLimbs(D, st, foot)  draw_limbs ($2356) into a cleared column, the actor's foot at row foot.
//   Returns 256 rows of three bytes, of which the game draws rows up to $90.
// v0.picture(D, st, l)  where in D the picture limb l shows is.
// v0.drawPicture(D, p, foot, col, mirror)  draw_limb_picture ($1E91): the picture at D + p: width in
//   bytes, height, X offset, Y offset, a byte that is never used, how far up the next limb starts, and
//   its rows. Returns how far up the next limb starts, or null when the picture lies off the column.
//
// Scumm.v1: D is the costume resource past its four-byte header (what costume_pointer, $1F30, points
//   $DD/$DE at): byte 0 the number of the last animation, byte 1 $57, a word at 2 the frame list, a
//   word at 4 + 2 * limb each limb's table of pictures, a word at $14 + 2 * animation each animation;
//   every offset from D.
// v1.state()           a walk slot's animation state as take_walk_slot ($299B) leaves it, all $FF:
//   { frame, first, last, anim }, eight limbs each (the game's $FC3A, $FC42, $FC4A and $FC52). A frame
//   of $FF is a limb not drawn; bit 7 of a frame is a limb that plays once.
// v1.start(D, st, anim)  start_animation ($208A), for an actor already facing the animation's
//   direction: $F8 to $FB only turn the actor (turn_limbs, $2138, which has nothing to turn here), a
//   number past the costume's last does nothing, and any other is started by start_animation_limbs
//   ($20E2): for each limb the animation's mask byte names (bit 7 for limb 0), its first frame ($FF
//   hides it) and a byte with the count of frames after the first and, in bit 7, play once.
// v1.drawLimbs(D, st, foot, mirror)  draw_limbs ($1DFE) into a cleared column, the actor's foot at row
//   foot, facing left when mirror. Each limb moves on a frame and is drawn (draw_limb, $1E57): a
//   looping limb goes back to its first frame after its last, a limb that plays once holds its last.
//   Returns { col, animating, sound }: col is 128 rows of three bytes (rows from 128 up are never
//   drawn), animating the number of limbs still changing, sound the number whose frame asks for the
//   actor's sound.
// v1.drawPicture(D, p, foot, col, mirror)  draw_limb_picture ($1946): the picture at D + p, its header
//   width (bytes), height, X offset, Y offset and the next picture's X and Y move, then its bytes a
//   column at a time in runs.
globalThis.Scumm = (function () {
  'use strict';
  function bytes(s) {
    const t = atob(s), b = new Uint8Array(t.length);
    for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i);
    return b;
  }
  function decoder(b, p) {
    const common = [b[p], b[p + 1], b[p + 2], b[p + 3]];
    let at = p + 4, left = 0, repeat = false, value = 0;
    return function next() {
      if (left) left--;
      else {
        const c = b[at++];
        if (c < 0x40) { left = c; repeat = false; }
        else if (c < 0x80) { left = c & 0x3F; value = b[at++]; repeat = true; }
        else { left = c & 0x1F; value = common[(c >> 5) & 3]; repeat = true; }
      }
      return repeat ? value : b[at++];
    };
  }
  function roomCells(room, drawn) {
    const w = room.w, h = room.h, n = w * h;
    const take = (s, len, from) => { const d = decoder(bytes(s), from || 0), o = new Uint8Array(len); for (let i = 0; i < len; i++) o[i] = d(); return o; };
    const byColumn = (s) => { const c = take(s, n), o = new Uint8Array(n); for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) o[y * w + x] = c[x * h + y]; return o; };
    const cs = take(room.cs, 2048), chr = byColumn(room.pic), col = byColumn(room.col), mask = byColumn(room.mask);
    const mch = take(room.mch, room.mn, 2), shown = room.objs.map(() => false);
    for (let i = room.objs.length - 1; i >= 0; i--) {
      if (!drawn[i]) continue;
      let k = i, ok = true;
      while (room.objs[k][6]) {
        const parent = room.objs[k][6] - 1;
        if (!!drawn[parent] !== !!room.objs[k][7]) { ok = false; break; }
        k = parent;
      }
      if (!ok) continue;
      const [, , ox, oy, ow, oh] = room.objs[i];
      if (!ow || !oh) continue;
      const d = decoder(bytes(room.objs[i][9]), 0);
      for (const layer of [chr, col, mask])
        for (let y = 0; y < oh; y++) for (let x = 0; x < ow; x++) {
          const v = d();
          if (ox + x < w && oy + y < h) layer[(oy + y) * w + ox + x] = v;
        }
      shown[i] = true;
    }
    return { w, h, cs, chr, col, mask, mch, shown };
  }
  function roomPixels(c, room) {
    const W = c.w * 8, H = c.h * 8, px = new Uint8Array(W * H);
    for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) {
      const ch = c.chr[y * c.w + x], co = c.col[y * c.w + x] & 15;
      for (let r = 0; r < 8; r++) {
        const b = c.cs[ch * 8 + r], o = (y * 8 + r) * W + x * 8;
        if (co & 8) {
          const pal = [room.bg & 15, room.c1 & 15, room.c2 & 15, co & 7];
          for (let p = 0; p < 4; p++) px[o + 2 * p] = px[o + 2 * p + 1] = pal[(b >> (6 - 2 * p)) & 3];
        } else for (let p = 0; p < 8; p++) px[o + p] = (b >> (7 - p)) & 1 ? co & 7 : room.bg & 15;
      }
    }
    return { w: W, h: H, px };
  }
  const word = (D, i) => D[i] | D[i + 1] << 8;
  // For each byte of a picture, its four pixels the other way round, and the bits of the column that
  // its transparent pixels (00) leave showing
  const MIRROR = new Uint8Array(256), KEEP = new Uint8Array(256);
  for (let b = 0; b < 256; b++) {
    let m = 0, k = 0;
    for (let q = 0; q < 4; q++) { const p = (b >> (2 * q)) & 3; m |= p << (6 - 2 * q); if (!p) k |= 3 << (2 * q); }
    MIRROR[b] = m; KEEP[b] = k;
  }

  // Version 0's costumes
  const v0 = (function () {
    function state() {
      const f = (v) => new Uint8Array(8).fill(v);
      return { frame: f(0), start: f(0), anim: f(0xFF), wanted: f(0xFF), left: f(0), repeats: f(0), mirror: f(0), current: 0xFF };
    }
    function start(D, st, n, repeats) {
      if (n === st.current) return;
      st.current = n;
      const at = 9 + word(D, 7) + ((n << 3) & 0xFF);
      for (let l = 0; l < 8; l++) {
        const a = D[at + l];
        if (a === 0xFF) continue;
        const m = a & 0x80;
        st.wanted[l] = a & 0x7F;
        if (st.mirror[l] !== m) st.anim[l] = 0xFF;
        st.mirror[l] = m; st.repeats[l] = repeats;
      }
    }
    function step(D, st) {
      const cmds = 9 + word(D, 5);
      for (let l = 0; l < 8; l++) {
        if (st.wanted[l] !== 0xFF && st.wanted[l] !== st.anim[l]) {
          st.anim[l] = st.wanted[l]; st.left[l] = st.repeats[l];
          st.start[l] = D[cmds + ((D[cmds + l] + st.anim[l]) & 0xFF)];
          st.frame[l] = 0;
        }
        st.frame[l]++;
        if (D[cmds + ((st.start[l] + st.frame[l]) & 0xFF)] !== 0xFF) continue;
        if (st.left[l]) { if (st.left[l] !== 0xFF) st.left[l]--; st.frame[l] = 0; }
        else { st.frame[l]--; st.wanted[l] = st.anim[l] = 0xFF; st.current = 0xFF; }
      }
    }
    function picture(D, st, l) {
      const cmds = 9 + word(D, 5), t = D[9 + D[cmds + ((st.start[l] + st.frame[l]) & 0xFF)]];
      return 9 + (D[9 + t + 2] | D[9 + t + D[4]] << 8);
    }
    function drawPicture(D, p, foot, col, mirror) {
      const w = D[p], h = D[p + 1], xo = D[p + 2], END = 0x91;
      if (w + xo > 3) throw new Error('fatal error 4: a picture ' + w + ' wide at ' + xo);
      let row = (foot - D[p + 3]) & 0xFF, last = (row + h) & 0xFF, at = p + 6;
      if (last > END) { if (row > END) return null; last = END; }
      else if (row > END) { at += w * (257 - row); row = 1; if (last < row) return null; }
      for (; row !== last; row = (row + 1) & 0xFF) for (let x = 0; x < w; x++) {
        const v = mirror ? MIRROR[D[at++]] : D[at++], i = row * 3 + (mirror ? 2 - xo - x : xo + x);
        col[i] = (col[i] & KEEP[v]) | v;
      }
      return D[p + 5];
    }
    function drawLimbs(D, st, foot) {
      const col = new Uint8Array(256 * 3);
      let up = 0;
      for (let l = 0; l < 8; l++) {
        foot = (foot - up) & 0xFF;
        const u = drawPicture(D, picture(D, st, l), foot, col, st.mirror[l]);
        if (u !== null) up = u;
      }
      return col;
    }
    return { state, start, step, picture, drawPicture, drawLimbs };
  })();

  // Version 1's costumes
  const v1 = (function () {
    function state() {
      const f = () => new Uint8Array(8).fill(0xFF);
      return { frame: f(), first: f(), last: f(), anim: f() };
    }
    function start(D, st, anim) {
      if ((anim & 0xFC) === 0xF8 || anim > D[0]) return;
      const def = word(D, ((anim << 1) & 0xFF) + 0x14);
      let mask = D[def], y = 0;
      for (let x = 0; ; x++) {
        if (mask & 0x80) {
          const first = D[def + ++y];
          st.first[x] = st.frame[x] = first;
          if (first !== 0xFF) {
            const c = D[def + ++y];
            if (c & 0x80) st.frame[x] |= 0x80;
            st.last[x] = ((c & 0x7F) + first) & 0xFF;
          }
          st.anim[x] = anim;
        }
        mask = (mask << 1) & 0xFF;
        if (!mask) return;
      }
    }
    function drawPicture(D, p, foot, col, mirror) {
      const w = D[p], h = D[p + 1], xo = D[p + 2], yo = D[p + 3];
      if (!w || !h || xo + w > 3) throw new Error('fatal error 7: a picture of width ' + w + ', height ' + h + ' at X ' + xo);
      const top = (foot - yo - 1) & 0xFF, bottom = (top + h) & 0xFF;
      if (bottom > 0x89) { if (top > 0x80) return; } else if (top > 0x80 && bottom < 1) return;
      let c = mirror ? 2 - xo : xo, at = p + 6, row = top, left = h, cols = w;
      const step = mirror ? -1 : 1;
      const put = (v) => { if (row < 0x80) { const b = mirror ? MIRROR[v] : v, i = row * 3 + c; col[i] = (col[i] & KEEP[b]) | b; } };
      for (;;) {
        const code = D[at++], n = (code & 0x7F) || 256, run = code & 0x80, v = run ? D[at++] : 0;
        for (let k = 0; k < n; k++) {
          if (!run) put(D[at++]);
          else if (v) put(v);
          row = (row + 1) & 0xFF;
          if (--left === 0) {
            if (--cols === 0) return;
            row = top; left = h; c += step;
          }
        }
      }
    }
    function drawLimbs(D, st, foot, mirror) {
      const col = new Uint8Array(128 * 3), frames = word(D, 2);
      let x = 0, y = foot, mx = 0, my = 0, animating = 0, sound = 0;
      for (let l = 0; l < 8; l++) {
        const f = st.frame[l];
        if (f === 0xFF) continue;
        const once = f & 0x80, cur = f & 0x7F, last = st.last[l];
        let next;
        if (!once) {
          next = cur >= last ? st.first[l] : cur + 1;
          if (st.first[l] !== last) animating++;
        } else if (cur === last) next = cur;
        else { next = cur + 1; animating++; }
        st.frame[l] = (next | once) & 0xFF;
        const e = D[frames + (next & 0xFF)];
        if (e & 0x80) sound++;
        const pic = word(D, word(D, 4 + 2 * l) + ((e << 1) & 0xFF));
        x = (x + mx) & 0xFF; y = (y - my) & 0xFF;          // place_next_picture ($1F0D)
        mx = D[pic + 4]; my = D[pic + 5];
        drawPicture(D, pic, y, col, mirror);
      }
      return { col, animating, sound };
    }
    return { state, start, drawPicture, drawLimbs };
  })();

  return { bytes, decoder, roomCells, roomPixels, word, v0, v1 };
})();
