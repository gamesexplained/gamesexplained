// Drawing the street ($917B-$A016): one column of the view built from the scenery records, the
// doors' numbers and the shop signs written into their sprites, sprites mirrored, the keyboard read,
// the inventory panel, picking up and dropping, and the player drawn over the scene with the
// background under him kept.
//
// The view is built in a buffer at $5E68, $22 bytes to a line, one byte-wide column at a time
// (draw_view_column). Each column is the first sprite of the scenery that covers it: the street's
// records list sprites by width from the column's place along the street, and the first one that
// reaches the column has its slice of one byte XORed into the buffer.
(function (root) {
'use strict';
const G = root.DDGroups = root.DDGroups || {};
G.draw = function (P) {
  const M = P.M, w = P.w, setw = P.setw;
  const ROW = 0x22;
  // three RLAs of a value below $80, with no carry in: a shift by three, bit 6 coming round
  const rla3 = x => ((x << 3) | ((x >> 6) & 1)) & 255;
  const REV = new Uint8Array(256);
  for (let k = 0; k < 256; k++) { let r = 0; for (let b = 0; b < 8; b++) if (k & (1 << b)) r |= 0x80 >> b; REV[k] = r; }
  const copy = (s, d, n) => { for (let k = 0; k < n; k++) M[(d + k) & 0xFFFF] = M[(s + k) & 0xFFFF]; };

  // xor_sprite_to_buffer ($917B): sprite ix+2's slice for the column, XORed into it with its
  // bottom hl lines above the buffer's foot: the slice is the sprite's byte at the distance
  // between its place along the street (ix+0) and the player's, from its left or right edge as the
  // player walks
  P.def(0x917B, 'xor_sprite_to_buffer', (hl, ix) => {
    setw(0x5BE0, hl);
    P.sprite_header(M[ix + 2]);
    const bottom = (w(0x5BE0) + rla3(M[0xB12F] & 0x7F)) & 0xFFFF;
    const t = 0x50 - bottom;
    if (t < 0) return;
    setw(0x968F, (t * ROW + w(0x968D)) & 0xFFFF);
    const pos = M[0xB160] & 1 ? w(0xB15A) : w(0xB15C);
    const diff = P.abs_difference(pos, w(ix));
    const width = M[0xB130] & 0x7F;
    let r;
    if (M[0xB162] === 2) r = (width + diff - 0x22) & 0xFFFF;
    else {
      // SBC HL,DE with the borrow of the subtraction before it still in the carry
      const s = diff - width;
      r = (0x20 - (s & 0xFFFF) - (s < 0 ? 1 : 0)) & 0xFFFF;
    }
    xorSlice(r >> 1);
  });
  // $91E9: byte col of each line of the sprite in $B12D-$B130 XORed down the column from $968F
  function xorSlice(col) {
    let src = (w(0xB12D) + col) & 0xFFFF, dst = w(0x968F);
    const width = M[0xB130] & 0x7F;
    let n = rla3(M[0xB12F] & 0x7F);
    P.count('srow', n || 256);
    do {
      M[dst] ^= M[src];
      dst = (dst + ROW) & 0xFFFF; src = (src + width) & 0xFFFF;
      n = (n - 1) & 255;
    } while (n);
  }

  // object_in_view ($921B): whether record ix, a wide, misses the column: carry set when it does.
  // The record's place less a (and the carry the caller left, which the game does not clear) and
  // that plus 2a are its ends, against the column's ends at $9689 and $968B
  P.def(0x921B, 'object_in_view', (a, ix, cin = 0) => {
    const de = ((w(ix) & 0x7FFF) - a - cin) & 0xFFFF;
    let s = de + a, cy;
    s &= 0xFFFF;
    s += a; cy = s > 0xFFFF ? 1 : 0; s &= 0xFFFF;
    if (w(0x9689) - s - cy >= 0) return true;
    return w(0x968B) - de - 1 < 0;
  });

  // draw_door_number ($9240): the number a (below 100) drawn into the door sprite $92's plate, its
  // digits from the half-width font at $BED8: the ones in the low half of each byte, the tens
  // shifted up beside them, or the ones alone moved to the middle when there are no tens
  P.def(0x9240, 'draw_door_number', (a, hl) => {
    let tens = 0;
    while (a >= 10) { a -= 10; tens++; }
    const ones = a;
    let src = (w(0xBED8) + (ones >> 1)) & 0xFFFF;
    for (let k = 0; k < 8; k++) {
      let v = M[src];
      if (!(ones & 1)) v >>= 4;
      M[0x5BE0 + k] = v & 0x0F;
      src = (src + 5) & 0xFFFF;
    }
    if (!tens) {
      for (let k = 0; k < 8; k++) { const v = M[0x5BE0 + k]; M[0x5BE0 + k] = ((v << 2) | (v >> 6)) & 255; }
    } else {
      src = (w(0xBED8) + (tens >> 1)) & 0xFFFF;
      for (let k = 0; k < 8; k++) {
        let v = M[src];
        if (tens & 1) v = (v << 4) & 255;
        M[0x5BE0 + k] = (((v & 0xF0) << 1) & 255) | M[0x5BE0 + k];
        src = (src + 5) & 0xFFFF;
      }
    }
    P.sprite_header(hl & 255);
    let d = (w(0xB12D) + 0x52) & 0xFFFF;
    for (let k = 0; k < 8; k++) { M[d] = M[0x5BE0 + k]; d = (d + 5) & 0xFFFF; }
  });

  // draw_scenery_column ($92E5): the scenery record at ix drawn in the column: its list of items
  // walked, each a sprite as wide as its entry says, until one covers the column; that one is drawn
  // (with what goes with it: a door's number, a sign's text, a lamp's actor) and the column ends.
  //
  // The record: its place (+0, bit 15 set for a short record), an offset (+2), its length (+3),
  // and for a long record a door number and its step (+4) and two lists counted in the nibbles of
  // +5 (door numbers and signs), then the items. An item below $80 is a code: $0n a gap n wide,
  // $10 the next sprite mirrored, $2n the items after it n times over, $6n a floor slot n; $FF a
  // gap $1C wide, or the column filled when it covers it; $DD and over a list of the table at
  // $B2CE, walked as a subroutine.
  const EXIT = 1, RET = 0;
  P.def(0x92E5, 'draw_scenery_column', ix => {
    const simple = M[ix + 1] & 0x80;
    if (!simple) {
      let a = M[ix + 4], b = 2;
      if (a & 0x80) { a = (-a) & 255; b = 0xFE; }
      M[0x92D4] = (a - b) & 255; M[0x92D5] = b;
      setw(0x92DD, ix + 5);
      setw(0x92DF, ix + 5 + (M[ix + 5] >> 4));
    }
    let de = w(ix) & 0x7FFF;
    const hd = M[0xB160];
    let hl = hd & 1 ? w(0xB15A) : w(0xB15C);
    if (hd & 2) [hl, de] = [de, hl];
    const dir = M[0xB162];
    if (dir !== 2) [hl, de] = [de, hl];
    hl = (hl - de) & 0xFFFF;
    const e = M[ix + 2];
    if (dir !== 2) hl = (0x20 - ((hl - e) & 0xFFFF)) & 0xFFFF;
    else hl = (hl + e - 0x22) & 0xFFFF;
    setw(0x92D6, hl >> 1);
    M[0x92D8] = 0;
    let c, skip;
    if (simple) { c = (M[ix + 3] - 4) & 255; skip = 4; }
    else { c = (M[ix + 3] - 6) & 255; skip = (M[ix + 5] >> 4) + (M[ix + 5] & 15) + 6; }
    items((ix + skip) & 0xFFFF, 1, c);
  });
  // $93AB: the items from ix, b times over the ones a $2n code marked, c of them in all. EXIT
  // when the column is done (LD SP,($92D2) in the game), RET when the list runs out
  function items(ix, b, c) {
    // a $6n code leaves its PUSH BC on the stack: a list that then ran out would return through it
    let pushed = 0;
    const ret = () => {
      if (pushed) throw new Error('draw_scenery_column: a list ran out after a $6n code, which the game never meets');
      return RET;
    };
    for (;;) {
      const a = M[ix];
      P.count('item');
      if (!(a & 0x80)) {
        const hi = a & 0xF0, lo = a & 0x0F;
        if (hi === 0x00) {
          const t = w(0x92D6) - lo;
          if (t < 0) return EXIT;
          setw(0x92D6, t);
        } else if (hi === 0x10) {
          M[0x92D8] = 0x80;
          ix = (ix + 1) & 0xFFFF;
          c = (c - 1) & 255;
          if (c) continue;
          return ret();
        } else if (hi === 0x20) {
          b = lo;
          c = (c - 1) & 255;
          if (!c) return ret();
          ix = (ix + 1) & 0xFFFF;
          setw(0x92D9, ix); M[0x92DB] = c; M[0x92DC] = b;
          continue;
        } else if (hi === 0x60) {
          M[0x92E1] = lo;
          setw(0x92E3, w(0x92D6));
          pushed++;
        } else return EXIT;
      } else if (a === 0xFF) {
        const t = w(0x92D6) - 0x1C;
        if (t >= 0) setw(0x92D6, t);
        else {
          let p = w(0x968D);
          for (let k = 0; k < 0x50; k++) { M[p] = 0xFF; p = (p + ROW) & 0xFFFF; }
          return EXIT;
        }
      } else if (a >= 0xDD) {
        const sub = w(0xB2CE + 2 * (a - 0xDD));
        const s9 = w(0x92D9), sb = w(0x92DB);
        if (from93EB(sub, M[sub]) === EXIT) return EXIT;
        setw(0x92DB, sb); setw(0x92D9, s9);
      } else {
        if (a < 0x82) setw(0x92DF, w(0x92DF) + 1);
        else if (a >= 0x92 && a < 0x96) {
          M[0x92D4] = (M[0x92D4] + M[0x92D5]) & 255;
          setw(0x92DD, w(0x92DD) + 1);
        }
        const wb = M[(0xBB8F + 4 * a) & 0xFFFF];
        const t = w(0x92D6) - (wb & 0x7F);
        if (t < 0) { drawItem(ix, wb); return EXIT; }
        setw(0x92D6, t);
      }
      // $93E9: the repeat counted down, then the next item
      b = (b - 1) & 255;
      if (b) { ix = w(0x92D9); c = M[0x92DB]; continue; }
      b = 1; M[0x92D8] = 0;
      c = (c - 1) & 255;
      if (!c) return ret();
      ix = (ix + 1) & 0xFFFF;
    }
  }
  // $93EB, the subroutine lists' entry: c counts the list's own first byte
  function from93EB(ix, c) {
    M[0x92D8] = 0;
    c = (c - 1) & 255;
    if (!c) return RET;
    return items((ix + 1) & 0xFFFF, 1, c);
  }
  // $93F7: item ix covers the column: its sprite turned to face the way the item says, what goes
  // with its kind done, then its slice drawn ($9434)
  function drawItem(ix, wb) {
    if ((M[0x92D8] ^ wb) & 0x80) P.mirror_sprite(M[ix]);
    const a = M[ix];
    if (a < 0x82) { sign(ix, w(0x92DF), 1); }
    else if (a < 0x86) { shopSign(ix); }
    else if (a === 0x8F) { sign(ix, (w(0xB168) + 10) & 0xFFFF, 2); }
    else if (a >= 0x92 && a < 0x96) { door(ix); }
    else if (a === 0x9E) { flag(0x10); }
    else if (a === 0xC6) { lamp(); }
    else if (a >= 0xA4 && a < 0xA6) { flag(M[0x92E1]); }
    slice(ix);
  }
  // $9434: the item's slice XORed into the column, its foot at a height its kind sets
  function slice(ix) {
    const a = M[ix];
    let base;
    if (a === 0x9B) base = 0x0AA0;
    else if (a < 0x8F) base = 0x0660;
    else if (a < 0x92) base = 0x0220;
    else if (a < 0xC1) base = 0x0880;
    else if (a < 0xC9) base = 0x0440;
    else base = 0x0880;
    let b = M[(0xBB8E + 4 * a) & 0xFFFF] & 0x7F;
    do { base = (base - 0x110) & 0xFFFF; b = (b - 1) & 255; } while (b);
    setw(0x968F, (base + w(0x968D)) & 0xFFFF);
    P.sprite_header(a);
    xorSlice(w(0x92D6));
  }
  // $9615, $961C: a street sign's text drawn into its sprite, and the column's colour set
  function sign(ix, hl, b) {
    P.draw_street_sign(M[ix], hl, b);
    if (M[0x92D6] !== 7) M[(w(0x968D) - 0x44) & 0xFFFF] = 0x38;
  }
  // $952E: a shop's sign, three rows of three letters from the texts at $B0F9, written into sprite
  // $42 in the game's small font
  function shopSign(ix) {
    const col = M[0x92D6];
    if (col === 0 || col === 4) return;
    const k = M[ix] - 0x82;
    let text = 0xB0F9 + 9 * k;
    let spr = (w(0xBD94) + 0x29) & 0xFFFF;
    for (let row = 0; row < 3; row++) {
      for (let c = 0; c < 3; c++) {
        let g = (0xFC00 + 8 * M[text + c]) & 0xFFFF, d = (spr + c) & 0xFFFF;
        for (let i = 0; i < 8; i++) { M[d] = M[g]; g = (g + 1) & 0xFFFF; d = (d + 5) & 0xFFFF; }
      }
      text += 3;
      spr = (spr + 0x28) & 0xFFFF;
    }
  }
  // $95A8: a door. At its middle column its number goes on its plate (the first kind, when the
  // street numbers its doors), and the door is added to the six the player can reach ($B182, a
  // place, its kind and its byte of the record's list) unless it is there already
  function door(ix) {
    if (M[0x92D6] !== 2) return;
    if (M[ix] === 0x92 && M[0x92D4]) P.draw_door_number(M[0x92D4], 0x0092);
    const de = (w(0x9689) + 1) & 0xFFFF;
    for (let p = 0xB182; p < 0xB19A; p += 4) if (M[p] === (de & 255) && M[p + 1] === de >> 8) return;
    let hl;
    if (M[0xB162] === 2) { for (let k = 0x13; k >= 0; k--) M[0xB186 + k] = M[0xB182 + k]; hl = 0xB182; }
    else { copy(0xB186, 0xB182, 0x14); hl = 0xB196; }
    setw(hl, de);
    M[hl + 2] = M[ix];
    M[hl + 3] = M[w(0x92DD)];
  }
  // $9641: a lamp's actor, which lights it by night
  function lamp() {
    const jx = P.alloc_actor();
    if (!jx) return;
    const hl = (w(0x9689) + 1) & 0xFFFF;
    setw(jx + 5, hl); setw(jx + 7, hl);
    setw(jx + 3, 0x8D9F);
    M[jx + 2] = 0xA2; M[jx + 0x0B] = 0xA2;
    M[jx + 0x0A] = M[0xB160];
  }
  // $9674, $9685: the column's flag byte, above the buffer, marked
  function flag(a) {
    const p = (w(0x968D) - ROW) & 0xFFFF;
    M[p] |= a;
  }

  // draw_view_column ($969A): the column at hl of the buffer, from the street's tables at ix (four
  // of them, one for each way the player can face): cleared, its colour set, the kerbs and the
  // pavement's edges drawn, any doorway's frame, then the scenery and an item lying there.
  //
  // $96E7-$96EC are six bytes of the routine's own code that it keeps three registers in: on its
  // next call they run as CALL M,$04FF and three NOPs, and the call is never taken (the sign flag
  // is clear there)
  P.def(0x969A, 'draw_view_column', (hl, ix) => {
    setw(0x968D, hl);
    let p = (hl - ROW) & 0xFFFF;
    for (let k = 0; k < 0x51; k++) { M[p] = 0; p = (p + ROW) & 0xFFFF; }
    M[(hl - 0x44) & 0xFFFF] = M[0xB17B];
    const hd = M[0xB160];
    ix = (ix + ((((hd << 1) & 255) << 1 | hd >> 7) & 255)) & 0xFFFF;
    const pos = hd & 1 ? w(0xB15A) : w(0xB15C);
    setw(0x9689, pos + w(ix));
    setw(0x968B, pos + w(ix + 2));
    M[0x9692] = 0; M[0x9696] = 0xCA;
    // the kerbs on the two sides: the first record of each side's list that reaches the column
    let rh = 4, rd = 2, rb = 0x10;
    for (let pass = 0; pass < 2; pass++) {
      setw(0x96E7, rh); setw(0x96E9, rd); setw(0x96EB, rb);
      M[0x9691] = M[0x9692]; M[0x9692] = 0;
      const bc = (w(0x9689) + 2) & 0xFFFF;
      let jx, de;
      if (M[0xB160] & 1) { jx = w(0xB174); de = w(0xB15C); } else { jx = w(0xB176); de = w(0xB15A); }
      const a = M[0xB160];
      de = a === 1 || a === 2 ? (de + w(0x96E7)) & 0xFFFF : (de - w(0x96E7)) & 0xFFFF;
      for (;; jx = (jx + 12) & 0xFFFF) {
        const d = w(jx) - bc, lim = w(0x96E9);
        if (d >= 0) { if (d - lim >= 0) break; }
        else if (((d & 0xFFFF) + lim) & 0x8000) continue;
        if (w(jx + 2) >= de) continue;
        if (w(jx + 4) <= de) continue;
        setw(0x9694, w(jx));
        M[0x9692] = 1;
        P.xor_sprite_to_buffer(w(0x96EB), 0x9694);
        break;
      }
      M[0x9696] = 0xCC; rh = 0xFFFC; rd = 4; rb = 0;
    }
    doorway();
    // the scenery: the street's records, then the two at $B1AA and $B1B4
    let jx = w(0xB172), draw = 0;
    while (M[jx] | M[jx + 1]) {
      if (!P.object_in_view(M[jx + 2], jx, 0)) { draw = jx; break; }
      jx = (jx + M[jx + 3]) & 0xFFFF;
    }
    if (!draw) {
      if (!P.object_in_view(M[0xB1AC], 0xB1AA, 0)) draw = 0xB1AA;
      else if (!P.object_in_view(M[0xB1B6], 0xB1B4, 1)) draw = 0xB1B4;
    }
    if (draw) P.draw_scenery_column(draw);
    floorItem();
  });
  // $97B9: the doorway the player faces, from the street's list at $B165: its frame's edges ($BEC4,
  // $BEC0) where they fall in this column, and the pavement's edge beside it
  function doorway() {
    const de = M[0xB160] & 1 ? w(0xB15C) : w(0xB15A);
    let jx = w(0xB165), bc = 0, found = false;
    for (;; jx = (jx + 12) & 0xFFFF) {
      const v = w(jx);
      if (v > de) break;
      if (v < de) continue;
      bc = (w(0x9689) + 1) & 0xFFFF;
      const x2 = w(jx + 2);
      if (x2 >= bc) continue;
      setw(0xBB88, bc - x2);
      const x4 = w(jx + 4);
      if (x4 < bc) continue;
      setw(0xBB8A, x4 - bc);
      found = true;
      break;
    }
    if (!found) {
      if (M[0x9692] || M[0x9691]) edge();
      return;
    }
    const c = ((bc & 255) >> 1) & 1;
    if (!M[0x9692]) xor8((w(0xBEC4) + c) & 0xFFFF, (w(0x968D) + 0x990) & 0xFFFF);
    if (!M[0x9691] && w(0xBB8A) >= 2 && w(0xBB88) >= 2) xor8((w(0xBEC0) + c) & 0xFFFF, (w(0x968D) + 0x770) & 0xFFFF);
    let h;
    const a8a = w(0xBB8A);
    if (a8a < 4) h = (a8a - 4) & 0xFFFF;
    else {
      const b88 = w(0xBB88);
      if (b88 > 4) return;
      h = (4 - b88) & 0xFFFF;
    }
    setw(0x9694, h + w(0x9689) + 1);
    edge();
  }
  // $98AF: the pavement's edge, sprite $CB, at the place in $9694
  function edge() {
    M[0x9696] = 0xCB;
    P.xor_sprite_to_buffer(8, 0x9694);
  }
  function xor8(de, hl) {
    for (let k = 0; k < 8; k++) { M[hl] ^= M[de]; hl = (hl + ROW) & 0xFFFF; de = (de + 2) & 0xFFFF; }
  }
  // $98F7: an item lying in the column's floor slot (the flag byte's low nibble, a slot of the
  // street's list at $B170), drawn on the pavement at the place the slot's $6n code noted
  function floorItem() {
    const slot = M[(w(0x968D) - ROW) & 0xFFFF] & 0x0F;
    if (!slot) return;
    const item = M[(w(0xB170) + slot) & 0xFFFF];
    if (!item) return;
    const spr = M[P.item_record(item)];
    M[0x92E1] = spr;
    const wb = M[P.sprite_header(spr)] & 0x7F;
    let a = ((-wb) + 5) & 255;
    a = (-(a >> 1)) & 255;
    a = (a + M[0x92E3]) & 255;
    if (a >= wb) return;
    M[0x92D6] = a;
    let b = M[0xB12F] & 0x7F, h = 0x550;
    do { h = (h - 0x110) & 0xFFFF; b = (b - 1) & 255; } while (b);
    setw(0x968F, (h + w(0x968D)) & 0xFFFF);
    xorSlice(M[0x92D6]);
  }

  // mirror_sprite ($9955): sprite l turned to face the other way, in place: each line's bytes
  // swapped end for end with their bits reversed, and the mark in bit 7 of its width flipped
  P.def(0x9955, 'mirror_sprite', l => {
    const e = 0xBB8C + 4 * (l & 255);
    let de = w(e), rows = M[e + 2] & 0x7F;
    M[e + 3] ^= 0x80;
    const width = M[e + 3] & 0x7F;
    setw(0x5BE0, width);
    const half = (width >> 1) + (width & 1);
    M[0x5BE2] = half;
    P.count('mbyte', 8 * (rows || 256) * (half || 256));
    do {
      for (let line = 0; line < 8; line++) {
        const next = (de + width) & 0xFFFF;
        let hl = next, b = half;
        do {
          hl = (hl - 1) & 0xFFFF;
          const a = M[de], c = M[hl];
          M[de] = REV[c]; M[hl] = REV[a];
          de = (de + 1) & 0xFFFF;
          b = (b - 1) & 255;
        } while (b);
        de = next;
      }
      rows = (rows - 1) & 255;
    } while (rows);
  });

  // read_keyboard_rows ($99AF): the eight half-rows of the keyboard, $7FFE first, into $B128 down
  // to $B121
  P.def(0x99AF, 'read_keyboard_rows', () => {
    let hl = 0xB128, e = 0x80, b = 0x7F;
    for (;;) {
      M[hl] = P.io.in((b << 8) | 0xFE);
      e >>= 1;
      if (!e) return;
      hl--;
      b = (b + e) & 255;
    }
  });
  // read_controls ($99C4): the keys as eight bits in $B129 (each a pair of keys mirrored across
  // the keyboard: bit 2 A,D,F with J,L; bit 3 S,G with H,K; and so on), their sum added to the
  // seed at $B11E, and ENTER's state in $B12A. With a joystick ($B120 set) the byte itself
  P.def(0x99C4, 'read_controls', () => {
    const j = M[0xB120];
    if (j) { M[0xB129] = j; M[0xB12A] = 0; return; }
    P.read_keyboard_rows();
    const r = k => M[0xB121 + k];
    let b = 0;
    if (((r(1) & 0x15) | (r(6) & 0x0A)) ^ 0x1F) b |= 0x04;
    if (((r(1) & 0x0A) | ((r(6) | 1) & 0x15)) ^ 0x1F) b |= 0x08;
    if (((r(0) & 0x0A) | (r(7) & 0x14)) ^ 0x1E) b |= 0x02;
    if (((r(0) & 0x14) | (r(7) & 0x0A)) ^ 0x1E) b |= 0x01;
    if (((r(2) & 0x0A) | (r(5) & 0x15)) ^ 0x1F) b |= 0x40;
    if (((r(2) & 0x15) | (r(5) & 0x0A)) ^ 0x1F) b |= 0x20;
    if ((r(3) ^ r(4)) & 0x1E) b |= 0x80;
    if (!(r(0) & r(7) & r(3) & r(4) & 1)) b |= 0x10;
    M[0xB129] = b;
    M[0xB11E] = (M[0xB11E] + b) & 255;
    M[0xB12A] = (r(6) & 1) ^ 1;
  });

  // xor_sprite_cell ($9A7E): the sprite in $B12D-$B130 XORed into the buffer at line b, pixel c
  // (to the half byte: a sprite at a column of four pixels is shifted by half a byte as it goes)
  P.def(0x9A7E, 'xor_sprite_cell', (b, c) => {
    M[0xB130] &= 0x7F;
    M[0xB12F] = (M[0xB12F] << 3) & 0xF8;
    let hl = (b * ROW + (c >> 3) + 0x5E69) & 0xFFFF;
    let de = w(0xB12D);
    const width = M[0xB130];
    let lines = M[0xB12F];
    do {
      let d = hl, p = 0, n = width;
      if (!(c & 4)) {
        do { M[d] ^= M[de]; de = (de + 1) & 0xFFFF; d = (d + 1) & 0xFFFF; n = (n - 1) & 255; } while (n);
      } else {
        do {
          const s = M[de];
          M[d] ^= ((p << 4) | (s >> 4)) & 255;
          p = s & 0x0F;
          de = (de + 1) & 0xFFFF; d = (d + 1) & 0xFFFF; n = (n - 1) & 255;
        } while (n);
        M[d] ^= (p << 4) & 0xF0;
      }
      hl = (hl + ROW) & 0xFFFF;
      lines = (lines - 1) & 255;
    } while (lines);
  });

  // build_sign_text ($9AEE): the words of a sign, b of them from hl, as text at $5B01 with its
  // length in $5B00: a byte below $80 a word of the word list, one above it a letter, spaces ($7B)
  // between them
  P.def(0x9AEE, 'build_sign_text', (hl, b) => {
    let de = 0x5B00, a = 0;
    for (;;) {
      M[de] = a; de = (de + 1) & 0xFFFF;
      const ch = M[hl];
      if (ch & 0x80) {
        M[de] = ch & 0x7F; de = (de + 1) & 0xFFFF;
        M[0x5B00] = (M[0x5B00] + 1) & 255;
        a = M[0x5B00];
      } else {
        const r = P.find_word(ch);
        a = (M[0x5B00] + r.c) & 255;
        M[0x5B00] = a;
        const n = r.c || 0x10000;
        copy(r.hl, de, n);
        de = (de + n) & 0xFFFF;
      }
      hl = (hl + 1) & 0xFFFF;
      b = (b - 1) & 255;
      if (!b) return;
      a = (a + 1) & 255;
      M[0x5B00] = a;
      a = 0x7B;
    }
  });
  // draw_street_sign ($9B21): the sign's text centred in twelve letters and written into sprite a,
  // two letters to a byte in the game's narrow font at $BEE0, six lines from its tenth byte
  P.def(0x9B21, 'draw_street_sign', (a, hl, b) => {
    P.build_sign_text(hl, b);
    let de = 0x5B0C;
    let n = (5 - (M[0x5B00] >> 1)) & 255;
    if (n) do { M[de] = 0x7B; de = (de + 1) & 0xFFFF; n = (n - 1) & 255; } while (n);
    const c = M[0x5B00];
    if (c) { copy(0x5B01, de, c); de = (de + c) & 0xFFFF; }
    for (let k = 0; k < 7; k++) { M[de] = 0x7B; de = (de + 1) & 0xFFFF; }
    P.sprite_header(a);
    let spr = (w(0xB12D) + 9) & 0xFFFF;
    let ix = 0x5B0C;
    for (let k = 12; k; k--) {
      const ch = M[ix];
      let g = ((((ch - 0x61) & 0xFE) * 4) + w(0xBEE0)) & 0xFFFF;
      let p = spr;
      for (let i = 0; i < 6; i++) {
        g = (g + 1) & 0xFFFF;
        let v = M[g];
        if (ch & 1) v = ((v >> 4) | (v << 4)) & 255;
        M[p] = ((M[p] << 4) | (v & 0x0F)) & 255;
        p = (p + 8) & 0xFFFF;
      }
      ix++;
      if (k & 1) spr = (spr + 1) & 0xFFFF;
    }
  });

  // draw_char_nibble ($9B9E): character a drawn at hl+de half a byte in, a line every bc bytes:
  // capitals and digits from the ROM's font, small letters from the game's at $FC00
  P.def(0x9B9E, 'draw_char_nibble', (a, hl, de, bc) => {
    let p = (hl + de) & 0xFFFF;
    let g = (a * 8 + (a < 0x60 ? 0x3C00 : 0xFC00)) & 0xFFFF;
    for (let k = 0; k < 8; k++) {
      const v = M[g];
      M[p] = (M[p] & 0xF0) | (v >> 4);
      const q = (p + 1) & 0xFFFF;
      M[q] = ((v & 0x0F) << 4) | (M[q] & 0x0F);
      p = (p + bc) & 0xFFFF;
      g = (g + 1) & 0xFFFF;
    }
  });
  // draw_frame_piece ($9BCE): sprite l copied to the screen at pixel line b, column c, a row of
  // character squares at a time, their colour set to a first when a is not nought
  P.def(0x9BCE, 'draw_frame_piece', (l, bc, a) => {
    M[0x9BCD] = a;
    M[0xBB88] = bc >> 8; M[0xBB89] = bc & 255;
    const e3 = P.sprite_header(l);
    M[0xBB8B] = M[e3] & 0x7F;
    M[0xBB8A] = M[e3 - 1] & 0x7F;
    let src = w(0xB12D);
    let rows = M[0xBB8A];
    do {
      const { hl: scr, de: attr } = P.screen_addresses(0xBB88);
      const fill = M[0x9BCD];
      if (fill) {
        let b = M[0xBB8B], d = attr;
        do { M[d] = fill; d = (d + 1) & 0xFFFF; b = (b - 1) & 255; } while (b);
      }
      let s = scr;
      for (let k = 0; k < 8; k++) {
        const n = M[0xBB8B] || 0x10000;
        copy(src, s, n);
        src = (src + n) & 0xFFFF;
        s = (s + 0x100) & 0xFFFF;
      }
      M[0xBB88] = (M[0xBB88] + 8) & 255;
      rows = (rows - 1) & 255;
    } while (rows);
  });

  // draw_inventory_panel ($9C46): the three things carried, moved up over any empty slot, and the
  // panel printed under the view: the bank balance when there is one, the money (a star by it
  // when it is selected), and each thing's name, a star by the selected one. A selected thing's
  // description, when its name runs on to one, is shown in the window at the top
  P.def(0x9C46, 'draw_inventory_panel', () => {
    setw(0x9C44, 0);
    P.CHAN_OPEN(1);
    let c = 1, hl = 0xB14F;
    for (let de = 0xB14F; de < 0xB152; de++) if (M[de]) { M[hl++] = M[de]; c++; }
    while (hl < 0xB152) M[hl++] = 0;
    if (M[0xB152] >= c) M[0xB152] = 0;
    for (let k = 0; k < 5; k++) copy(0x5C92, 0x5A60 + 0x20 * k, 0x13);
    P.print_inline(0x9C8E);
    if (!P.all_zero(0x9C98)) {
      P.print_inline(0x9CA0);
      P.print_bcd(0xB0D7);
      P.print_inline(0x9CB3);
    }
    const t = M[0xB178];
    if (t === 5 || t === 9) { M[0xB152] = 0; P.print_inline(0x9CC9); }
    P.print_inline(0x9CCF);
    P.print_char(M[0xB152] ? 0x20 : 0x2A);
    P.print_bcd(0xB153);
    const t2 = M[0xB178];
    if (t2 === 9 || t2 === 5) P.print_inline(0x9CF5); else P.print_inline(0x9D02);
    let d = M[0xB152], e = 4, ix = 0xB14E;
    for (;;) {
      ix++;
      if (e >= 7) break;
      const it = M[ix];
      if (!it) break;
      let s = P.item_name(it);
      e++;
      P.RST10(0x16); P.RST10(e); P.RST10(0);
      if (M[ix] & 0x80) P.print_inline(0x9D3C); else P.print_char(0x20);
      d = (d - 1) & 255;
      P.print_char(d ? 0x20 : 0x2A);
      s = P.print_string(s);
      if (P.last === 0x5E || d) continue;
      setw(0x9C44, s);
    }
    const more = w(0x9C44);
    if (more) P.show_text_window(more);
  });
  // show_item ($9D73): item a's picture drawn on the pavement at the player's feet, at the floor
  // slot under him, then the panel
  P.def(0x9D73, 'show_item', a => {
    P.sprite_header(M[P.item_record(a)]);
    let hl = 0x5E55, c = 0x0F;
    while (M[hl] & 0x0F) { c = (c - 1) & 255; hl--; }
    let x = (((-((M[0xB130] & 0x7F) >> 1)) + 2 + c) << 3) & 0xF8;
    const p = M[0xB160] & 1 ? 0xB15A : 0xB15C;
    if (M[p] & 1) x = (x - 4) & 255;
    const y = (0x28 - rla3(M[0xB12F] & 0x7F)) & 255;
    P.xor_sprite_cell(y, x);
    P.draw_inventory_panel();
  });
  // pick_up ($9DC1): the thing in the floor slot under the player ($5E56: both its flag bytes
  // must name the slot) picked up. In the bank the balance is taken out; in the gaming house a
  // stake on the board is taken back, but not while the dice roll. Elsewhere into the first of
  // the three slots, unless they are full
  P.def(0x9DC1, 'pick_up', () => {
    const v = w(0x5E56);
    const a = (v & 255) & (v >> 8) & 0x0F;
    if (!a) return;
    const hl = (w(0xB170) + a) & 0xFFFF;
    if (!M[hl]) return;
    const t = M[0xB178];
    let it;
    if (t === 9 || t === 5) {
      let de;
      if (t === 9) de = 0xB0D7;
      else { if (M[0xB11D]) return; de = (a * 4 + 0xB0EA) & 0xFFFF; }
      P.bcd_add_capped(0xB153, de);
      copy(0x5C92, de, 4);
      it = M[hl]; M[hl] = 0;
    } else {
      if (M[0xB151]) { P.show_message(0x9E13); return; }
      it = M[hl]; M[hl] = 0;
      setw(0xB150, w(0xB14F));
      M[0xB14F] = it;
      M[0xB152] = (M[0xB178] ^ 1) ? 1 : 0;
    }
    P.BEEPER(5, 0x02EE);
    P.show_item(it);
  });
  // drop ($9E51): the selected thing put in the floor slot under the player, if it is free. In the
  // bank 1000 crowns are paid in, and in the gaming house the stake ($B0EC) is put on the board;
  // either leaves item 1, a purse, on the floor
  P.def(0x9E51, 'drop', () => {
    const t = M[0xB178];
    let src;
    if (t === 9 || t === 5) {
      if (t === 9) setw(0xB0EC, 0x1000);
      else if (M[0xB11D]) return;
      const v = w(0x5E56);
      if (!((v & 255) & (v >> 8) & 0x0F)) return;
      if (P.bcd_subtract_de(0xB153, w(0xB0EC))) return;
      const dst = t === 9 ? 0xB0D7 : ((M[0x5E56] & 0x0F) * 4 + 0xB0EA) & 0xFFFF;
      P.bcd_add_de(dst, w(0xB0EC));
      M[0x9DC0] = 1;
      src = 0x9DC0;
    } else {
      const sel = M[0xB152];
      if (!sel) return;
      // the game writes 1 here through HL, which holds $1000 on this path: the ROM keeps nothing
      src = (0xB14E + sel) & 0xFFFF;
      if (!M[src]) return;
    }
    const v = w(0x5E56);
    const slot = (v & 255) & (v >> 8) & 0x0F;
    if (!slot) return;
    const fl = (w(0xB170) + slot) & 0xFFFF;
    if (M[fl]) {
      const t2 = M[0xB178];
      if (t2 !== 9 && t2 !== 5) return;
      P.BEEPER(5, 0x0190);
      P.draw_inventory_panel();
      return;
    }
    const it = M[src];
    M[fl] = it; M[src] = 0;
    M[0xB152] = 1;
    P.BEEPER(5, 0x0190);
    P.show_item(it);
  });
  // select_next ($9EF6): the next thing (or the money) selected
  P.def(0x9EF6, 'select_next', () => { M[0xB152] = (M[0xB152] + 1) & 255; P.draw_inventory_panel(); });

  // draw_scene_with_player ($9F13) and draw_scene_pose ($9F16): the location's routine and the
  // actors run, then the characters and the player (pose a, $B131) drawn over the scene, the
  // characters behind him or in front as the view faces. The player is masked in: the 4 bytes by
  // $38 lines under him are kept at $5B00 first, his mask (the table at $9EFD) and his picture
  // turned to the way he walks
  P.def(0x9F13, 'draw_scene_with_player', () => P.draw_scene_pose(M[0xB131]));
  P.def(0x9F16, 'draw_scene_pose', a => {
    M[0xB131] = a;
    P.run_location_and_actors();
    if (!(M[0xB160] & 2)) P.draw_characters();
    const pose = M[0xB131];
    if (pose) {
      for (let k = 0; k < 0x38; k++) copy(0x60DB + k * ROW, 0x5B00 + 4 * k, 4);
      const mask = M[0x9EFD + pose];
      M[0x9F12] = mask;
      if (pose !== 0x12 && pose !== 0x13) {
        const facing = (M[0xB162] << 6) & 0x80;
        if ((facing ^ M[P.sprite_header(pose)]) & 0x80) P.mirror_sprite(pose);
        if ((facing ^ M[P.sprite_header(mask)]) & 0x80) P.mirror_sprite(mask);
      }
      P.sprite_header(pose);
      setw(0xBB88, w(0xB12D));
      P.sprite_header(mask);
      M[0xBB8A] = rla3(M[0xB12F] & 0x7F);
      M[0xBB8B] = M[0xB130] & 0x7F;
      let de = w(0xB12D), hl = 0x60DB, ix = w(0xBB88);
      if (M[0xBB8B] === 2) hl++;
      let lines = M[0xBB8A];
      do {
        let b = M[0xBB8B], d = hl;
        do {
          M[d] = (M[de] & M[d]) | M[ix];
          d = (d + 1) & 0xFFFF; de = (de + 1) & 0xFFFF; ix = (ix + 1) & 0xFFFF;
          b = (b - 1) & 255;
        } while (b);
        hl = (hl + ROW) & 0xFFFF;
        lines = (lines - 1) & 255;
      } while (lines);
    }
    if (M[0xB160] & 2) P.draw_characters();
  });
  // restore_under_player ($9FE6): the scene put back as it was before the characters and the
  // player were drawn, in the order they went on
  P.def(0x9FE6, 'restore_under_player', () => {
    if (M[0xB160] & 2) P.restore_saved_backgrounds();
    if (M[0xB131]) for (let k = 0; k < 0x38; k++) copy(0x5B00 + 4 * k, 0x60DB + k * ROW, 4);
    if (!(M[0xB160] & 2)) P.restore_saved_backgrounds();
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
