// Sprites and actors ($A98E-$ACF0): a sprite drawn into the view's buffer at its place along the
// street, cut at the view's edges, whole bytes or shifted half a byte, masked (with the background
// it covers saved first) or copied; the saved backgrounds put back; the free list of actor records.
//
// A sprite's entry in the table at $BB8C is four bytes: its address, its height in character rows
// and its width in bytes (bit 7 of the width a mark the game flips when it mirrors it).
(function (root) {
'use strict';
const G = root.DDGroups = root.DDGroups || {};
G.sprite = function (P) {
  const M = P.M, w = P.w, setw = P.setw;
  const ROW = 0x22;                    // the buffer's bytes to a line
  const A98E = 0xA98E, A990 = 0xA990, A991 = 0xA991;

  // draw_sprite_clipped ($A992): actor ix's sprite (+$0B; +$0C its mask), at its place along the
  // street (+5, +7) seen from the player's, on line +9 of the buffer. Mode a: 0 masked, the
  // background saved to the list at $7A48 first; 1 copied. A990 says which edge cut it (1 left, 2
  // right); BB88 is the mask's address, BB8A its lines, BB8B the bytes drawn of each
  P.def(0xA992, 'draw_sprite_clipped', (a, ix) => {
    M[A991] = a;
    if (a !== 1) { P.sprite_header(M[ix + 0x0C]); setw(0xBB88, w(0xB12D)); }
    P.sprite_header(M[ix + 0x0B]);
    const ent = 0xBB8C + 4 * M[ix + 0x0B];
    const width = M[ent + 3] & 0x7F;
    M[0xBB8B] = width;
    setw(A98E, width);
    const h = M[ent + 2] & 0x7F;
    M[0xBB8A] = ((h << 3) & 255) | ((h >> 6) & 1);
    let spr = w(0xB12D);
    const hd = M[0xB160];
    let hl, de;
    if (hd & 1) { hl = w(0xB15A); de = w(ix + 5); } else { hl = w(0xB15C); de = w(ix + 7); }
    if (!(hd & 2)) [hl, de] = [de, hl];
    hl = (hl - de + 0x20 - width) & 0xFFFF;
    const e = hl & 255;
    let col;
    if (hl & 0x8000) {
      // off the left edge: the sprite and its mask start that many bytes in
      M[A990] = 1;
      let bc = ((~hl & 0xFFFF) + 2) & 0xFFFF;
      bc = ((bc >> 1) | (bc & 0x8000)) & 0xFFFF;
      setw(0xBB88, (w(0xBB88) + bc) & 0xFFFF);
      spr = (spr + bc) & 0xFFFF;
      M[0xBB8B] = (M[0xBB8B] - (bc & 255)) & 255;
      col = 0;
    } else {
      M[A990] = 0;
      let h2 = ((hl >> 1) | (hl & 0x8000)) & 0xFFFF;
      h2 = (h2 - 0x20) & 0xFFFF;
      const r = (h2 + width) & 0xFFFF;
      if (!(r & 0x8000)) { M[0xBB8B] = (M[0xBB8B] - (r & 255)) & 255; M[A990] = 2; }
      col = (e & 0xFE) >> 1;
    }
    let buf = (M[ix + 9] * ROW + col + 0x5E69) & 0xFFFF;
    const mode = M[A991];
    if (mode === 0) {
      let c = M[0xBB8B];
      if ((e & 1) && !(M[A990] & 2)) c = (c + 1) & 255;
      P.save_list_append(buf, c);
    }
    if (mode === 0) return (e & 1) ? P.draw_masked_nibble(buf, spr) : drawMasked(buf, spr);
    if (mode === 1) return (e & 1) ? P.copy_sprite_nibble(buf, spr) : P.copy_sprite_bytes(buf, spr);
    throw new Error('draw_sprite_clipped: mode ' + mode + ', which the game never uses');
  });
  // save_list_append ($AA7D): the background under the sprite, c bytes by BB8A lines from the
  // buffer at hl, added to the end of the list at $7A48 (address, width, height, the bytes), and
  // the list's end marked
  P.def(0xAA7D, 'save_list_append', (hl, c) => {
    let p = 0x7A48;
    while (M[p] | M[p + 1]) {
      p = (p + M[p + 3] * (M[p + 2] || 256)) & 0xFFFF;
      p = (p + 4) & 0xFFFF;
    }
    setw(p, hl); M[p + 2] = c; M[p + 3] = M[0xBB8A];
    let d = p + 4, a = M[0xBB8A];
    do {
      for (let k = 0; k < (c || 65536); k++) M[(d++) & 0xFFFF] = M[(hl + k) & 0xFFFF];
      hl = (hl + ROW) & 0xFFFF;
      a = (a - 1) & 255;
    } while (a);
    M[d & 0xFFFF] = 0; M[(d + 1) & 0xFFFF] = 0;
  });
  // $AAEF: masked, whole bytes: buffer AND mask OR sprite
  const drawMasked = (buf, spr) => {
    let mask = w(0xBB88);
    for (let c = M[0xBB8A]; ;) {
      let h = buf, d = mask, s = spr;
      for (let b = M[0xBB8B]; ;) {
        M[h] = (M[d] & M[h]) | M[s];
        h = (h + 1) & 0xFFFF; d = (d + 1) & 0xFFFF; s = (s + 1) & 0xFFFF;
        b = (b - 1) & 255; if (!b) break;
      }
      spr = (spr + w(A98E)) & 0xFFFF; mask = (mask + w(A98E)) & 0xFFFF; buf = (buf + ROW) & 0xFFFF;
      c = (c - 1) & 255; if (!c) break;
    }
  };
  // draw_masked_nibble ($AB21): masked, shifted half a byte right: each byte of mask and sprite
  // takes the low half of the one before (RRD, and RLD to put it back), and a last half byte after
  P.def(0xAB21, 'draw_masked_nibble', (buf, spr) => {
    let mask = w(0xBB88);
    const width = M[0xBB8B];
    for (let c = M[0xBB8A]; ;) {
      let d = buf, s = spr, m = mask;
      const clipL = M[A990] & 1;
      let cs = 0, cm = 0x0F;
      if (clipL) { cs = M[(s - 1) & 0xFFFF]; cm = M[(m - 1) & 0xFFFF]; }
      let edge = true;
      if (!clipL || width) {
        let b = width;
        do {
          const mv = M[m], ms = ((cm & 15) << 4) | (mv >> 4);
          cm = (cm & 0xF0) | (mv & 0x0F);
          const sv = M[s], ss = ((cs & 15) << 4) | (sv >> 4);
          cs = (cs & 0xF0) | (sv & 0x0F);
          M[d] = (M[d] & ms) | ss;
          m = (m + 1) & 0xFFFF; s = (s + 1) & 0xFFFF; d = (d + 1) & 0xFFFF;
          b = (b - 1) & 255;
        } while (b);
        if (M[A990] & 2) edge = false;
      }
      if (edge) M[d] = (M[d] & (((cm << 4) & 0xF0) | 0x0F)) | ((cs << 4) & 0xFF);
      spr = (spr + w(A98E)) & 0xFFFF; buf = (buf + ROW) & 0xFFFF; mask = (mask + w(A98E)) & 0xFFFF;
      c = (c - 1) & 255; if (!c) break;
    }
  });
  // copy_sprite_bytes ($AB9C): copied, whole bytes
  P.def(0xAB9C, 'copy_sprite_bytes', (buf, spr) => {
    const c = M[0xBB8B];
    for (let b = M[0xBB8A]; ;) {
      for (let k = 0; k < (c || 65536); k++) M[(buf + k) & 0xFFFF] = M[(spr + k) & 0xFFFF];
      buf = (buf + ROW) & 0xFFFF; spr = (spr + w(A98E)) & 0xFFFF;
      b = (b - 1) & 255; if (!b) break;
    }
  });
  // copy_sprite_nibble ($ABBE): copied, shifted half a byte right, the buffer's own half bytes kept
  // at both ends
  P.def(0xABBE, 'copy_sprite_nibble', (buf, spr) => {
    const width = M[0xBB8B];
    for (let c = M[0xBB8A]; ;) {
      let d = buf, s = spr;
      let cc = M[d] >> 4;
      const clipL = M[A990] & 1;
      let edge = true;
      if (clipL) cc = M[(s - 1) & 0xFFFF];
      if (!clipL || width) {
        let b = width;
        do {
          const sv = M[s];
          M[d] = ((cc & 15) << 4) | (sv >> 4);
          cc = (cc & 0xF0) | (sv & 0x0F);
          s = (s + 1) & 0xFFFF; d = (d + 1) & 0xFFFF;
          b = (b - 1) & 255;
        } while (b);
        if (M[A990] & 2) edge = false;
      }
      if (edge) M[d] = (M[d] & 0x0F) | ((cc << 4) & 0xF0);
      buf = (buf + ROW) & 0xFFFF; spr = (spr + w(A98E)) & 0xFFFF;
      c = (c - 1) & 255; if (!c) break;
    }
  });
  // restore_one ($AC13): one entry of the save list at hl put back; the address after it
  P.def(0xAC13, 'restore_one', hl => {
    let de = w(hl);
    const c = M[hl + 2];
    let a = M[hl + 3];
    hl += 4;
    do {
      for (let k = 0; k < (c || 65536); k++) M[(de + k) & 0xFFFF] = M[(hl++) & 0xFFFF];
      de = (de + ROW) & 0xFFFF;
      a = (a - 1) & 255;
    } while (a);
    return hl;
  });
  // restore_saved_backgrounds ($AC2D): every entry put back, the newest first, and the list emptied
  P.def(0xAC2D, 'restore_saved_backgrounds', () => {
    const list = [];
    let hl = 0x7A48;
    while (M[hl] | M[hl + 1]) {
      list.push(hl);
      let n = M[hl + 2] || 256;
      const e = M[hl + 3];
      hl += 4;
      while (n--) hl = (hl + e) & 0xFFFF;
    }
    for (let k = list.length - 1; k >= 0; k--) P.restore_one(list[k]);
    setw(0x7A48, 0);
  });
  // abs_difference ($AC5A): |hl - de|, the difference taken as signed
  P.def(0xAC5A, 'abs_difference', (hl, de) => {
    const r = (hl - de) & 0xFFFF;
    return r & 0x8000 ? (-r) & 0xFFFF : r;
  });
  // screen_addresses ($AC66): the pixel line (ix+0) and column (ix+1) as a screen address (hl) and
  // its square of colour (de)
  P.def(0xAC66, 'screen_addresses', ix => {
    const y = M[ix], x = M[ix + 1];
    const l = ((y << 2) & 0xE0) | (x >> 3);
    const third = (y >> 6) & 3;
    return { hl: 0x4000 + (((third << 3) | (y & 7)) << 8) + l, de: 0x5800 + (third << 8) + l };
  });
  // alloc_actor ($AC93): a record from the free list ($B12B), cleared and put at the head of the
  // active list ($B133); 0 when there is none
  P.def(0xAC93, 'alloc_actor', () => {
    if (!M[0xB12C]) return 0;
    const ix = w(0xB12B);
    setw(0xB12B, w(ix));
    for (let k = 0; k < 15; k++) M[ix + k] = M[0x5C92 + k];
    setw(ix, w(0xB133));
    setw(0xB133, ix);
    return ix;
  });
  // free_actor ($ACC0): record ix back to the free list, and the record before it (prev, which
  // the game keeps on the stack) linked past it
  P.def(0xACC0, 'free_actor', (ix, prev) => {
    const next = w(ix);
    setw(ix, w(0xB12B));
    setw(0xB12B, ix);
    setw(prev, next);
  });
  // sprite_header ($ACDD): sprite l's entry copied to $B12D-$B130
  P.def(0xACDD, 'sprite_header', l => {
    const e = 0xBB8C + 4 * (l & 255);
    for (let k = 0; k < 4; k++) M[0xB12D + k] = M[e + k];
    return e + 3;
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
