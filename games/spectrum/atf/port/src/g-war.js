// The war: a new world of islands and the 64 objects placed on it ($876C), half of each kind
// handed to the enemy; a new game and a new sortie's resets; the strengths totalled for the
// reports ($7219); and the war's turn between sorties ($CD08-$D440): strengths grow, the land and
// sea forces move on the map of cells, the battles are fought, each side builds; the end of the
// war ($D48C) and its last screen ($D4A8). $E000-$E03F are the war's working bytes and $E100-$E8FF
// the map of the two sides, as in the game.
(function (root) {
'use strict';
const G = root.ATGroups = root.ATGroups || {};

G.war = function (P) {
  const M = P.M, w = P.w, setw = P.setw;
  const HL = r => (r.hl !== undefined ? r.hl : ((r.h & 255) << 8 | (r.l & 255)));
  const DE = r => (r.de !== undefined ? r.de : ((r.d & 255) << 8 | (r.e & 255)));
  const rnd = () => P.random_byte({}).a;
  const step = () => P.random_step({}).a;
  const parityEven = v => { let n = 0; for (; v; v &= v - 1) n++; return !(n & 1); };

  // --- a new game, a new sortie

  // new_game ($66A0): the flight's variables, the terrain under the ATF and its colours, the
  // landscape ring, no stores, the start of the object scan, the base to take off from
  P.def(0x66A0, 'new_game', function (r) {
    setw(0xFF1D, 0x5B00);
    M[0xFF0A] = 4; M[0xFF0B] = 0; M[0xFF0C] = 0; M[0xFF0D] = 0;
    M[0xAF0A] = 0xFF;
    M[0xFF16] = 0; M[0xFF17] = 0; M[0xFF18] = 0; M[0xFF19] = 0; M[0xFF20] = 0; M[0xFF1A] = 0;
    M[0xFF25] = 1; M[0xFF34] = 1;
    M[0xFF21] = 0;
    M[0xAF09] = 0xFF;
    P.terrain_under_atf({});
    M[0xFF1C] = M[0xFF1F];
    M[0x66EE] = M[0xFF1F];
    let a = M[(0xC8B7 + ((M[0x66EE] << 24) >> 24)) & 0xFFFF];
    M[0xC8B6] = a;
    M[0x864D] = a;
    a = (a + 0x40) & 255;
    for (let k = 1; k <= 9; k++) M[0x864D + k] = a;
    M[0xFF36] = 0; M[0xFF37] = 0; M[0xFF38] = 0;
    M[0xFF4F] = 2;
    P.fill_landscape({});
    setw(0xFF3C, 0x6500);
    M[0xFF3E] = 0;
    M.fill(0xFF, 0xFF3F, 0xFF49);
    M[0xFF58] = 0; M[0xFF59] = 0; M[0xFF5D] = 0; M[0xFF74] = 0; M[0xFF27] = 0;
    M[0xFF62] = 0xFF; M[0xFF63] = 0xFF;
    setw(0xFF12, w(0xFF0E));
    setw(0xFF14, w(0xFF10));
    return { hl: w(0xFF10) };
  });

  // new_mission ($6758): destroyed objects freed, the sortie's gains and losses cleared, the
  // damage figures back to 100, and the flight's other counters and switches reset
  P.def(0x6758, 'new_mission', function (r) {
    for (let k = 0; k < 0x40; k++) if (M[0x6500 + 6 * k] === 0xFE) M[0x6500 + 6 * k] = 0xFF;
    M.fill(0, 0x6680, 0x669E);
    M[0xBBB4] = 3;
    M[0xBBB3] = 0; M[0xBBB5] = 0; M[0xFF24] = 0; M[0xFF5F] = 0;
    M[0xAB1D] = (M[0xFF18] - 1) & 255;
    M[0xAF08] = 0x1F; M[0xAF07] = 0x1F;
    const a = (M[0xFF0D] + 1) & 255;
    M[0xAF0A] = a; M[0xAF0B] = a;
    M[0xFF26] = 0x80;
    setw(0xFF22, 0xFFFF);
    M[0xFF35] = 0;
    M[0xAF09] = 0xFF;
    M[0xA720] = 0; M[0xA721] = 0; M[0xFF77] = 0; M[0xFF52] = 0;
    M[0xFF39] = 1;
    M.fill(0, 0x9FA9, 0x9FC9);
    M[0xFF4F] = 2;
    M[0xFF50] = 0; M[0xFF79] = 0;
    M[0x9764] = 0; M[0x976D] = 0; M[0x9776] = 0; M[0x977F] = 0;
    M.fill(0, 0xFF7A, 0xFF9A);
    M[0x99BE] = 0;
    M[0xA1A0] = 0; M[0xA1A6] = 0; M[0xA1AC] = 0; M[0xA1B2] = 0;
    M[0xFF28] = 0x64; M[0xFF29] = 0x64; M[0xFF2A] = 0x64; M[0xFF2B] = 0x64;
    M[0xFF76] = 0; M[0xFF19] = 0;
    setw(0xFF08, 0x5C00); setw(0xFF06, 0x5C00);
    return {};
  });

  // --- the islands

  // clear_scratch ($6A4D): $E000-$E3FF, here the record of the pieces used
  P.def(0x6A4D, 'clear_scratch', function (r) {
    M.fill(0, 0xE000, 0xE400);
    return { hl: 0xE3FF, de: 0xE400, b: 0, c: 0 };
  });
  // copy_map_piece ($6A35): 8 rows of 2 bytes from IY to the map at HL
  P.def(0x6A35, 'copy_map_piece', function (r) {
    let hl = HL(r), iy = r.iy;
    const h0 = hl;
    for (let k = 0; k < 8; k++) {
      M[hl] = M[iy]; iy = (iy + 1) & 0xFFFF; hl = (hl + 1) & 0xFFFF;
      M[hl] = M[iy]; iy = (iy + 1) & 0xFFFF; hl = (hl + 0x1F) & 0xFFFF;
    }
    return { hl: h0, iy, b: 0 };
  });
  // a free place on the map for an island: a corner whose area of rows x bytes is all sea, its
  // row below rowLimit (a try, when tries are counted) and its byte below byteLimit; undefined on
  // the 256th try
  const areaFree = (hl, rows, bytes) => {
    let a = 0;
    for (let k = 0; k < rows; k++, hl += 32) for (let j = 0; j < bytes; j++) a |= M[hl + j];
    return !a;
  };
  const place = (rowMask, rowLimit, byteLimit, rows, bytes, counted) => {
    if (counted) M[0x6A34] = 0;
    for (;;) {
      if (counted) { M[0x6A34] = (M[0x6A34] + 1) & 255; if (!M[0x6A34]) return undefined; }
      const row = rnd() & rowMask;
      if (row >= rowLimit) continue;
      let a;
      do a = rnd() & 0x1F; while (a >= byteLimit);
      const hl = 0x5D00 + row * 32 + a;
      if (areaFree(hl, rows, bytes)) return hl;
    }
  };
  // make_islands ($6830): two large islands of 4 x 4 pieces ($FB05), four medium of 2 x 2
  // ($FA05) and twelve small of one ($F905), each on open sea; a medium or small one not placed in
  // 256 tries starts the whole map again
  P.def(0x6830, 'make_islands', function (r) {
    again: for (;;) {
      M.fill(0, 0x5D00, 0x6500);
      P.clear_scratch({});
      for (let n = 0; n < 2; n++) {
        let hl = place(0x1F, 0x1C, 0x17, 0x24, 10, false) + 0x41;
        let iy = 0xFB05, ix = 0xE000;
        for (let i = 0; i < 4; i++) {
          for (let j = 0; j < 4; j++) {
            let e;
            for (;;) { e = rnd() & 0x30; const a = M[ix + e]; M[ix + e] = 0xFF; if (!a) break; }
            P.copy_map_piece({ hl, iy: iy + e });
            hl += 2;
            iy += 0x40; ix += 0x40;
          }
          hl += 0xF8;
        }
      }
      P.clear_scratch({});
      for (let n = 0; n < 4; n++) {
        let hl = place(0x3F, 0x2C, 0x1B, 0x14, 6, true);
        if (hl === undefined) continue again;
        hl += 0x41;
        const piece = (slot, add) => {
          for (;;) {
            const e = ((rnd() & 0x30) + add) & 255;
            const a = M[slot + e];
            M[slot + e] = 0xFF;
            if (!a) return e;
          }
        };
        P.copy_map_piece({ hl, iy: 0xFA05 + piece(0xE000, 0) }); hl += 2;
        P.copy_map_piece({ hl, iy: 0xFA05 + piece(0xE040, 0x40) }); hl += 0xFE;
        P.copy_map_piece({ hl, iy: 0xFA05 + piece(0xE080, 0x80) }); hl += 2;
        P.copy_map_piece({ hl, iy: 0xFA05 + piece(0xE0C0, 0xC0) });
      }
      P.clear_scratch({});
      for (let n = 0; n < 0x0C; n++) {
        let hl = place(0x3F, 0x34, 0x1D, 0x0C, 4, true);
        if (hl === undefined) continue again;
        let e;
        for (;;) { e = rnd() & 0xF0; const a = M[0xE000 + e]; M[0xE000 + e] = 0xFF; if (!a) break; }
        P.copy_map_piece({ hl: hl + 0x41, iy: 0xF905 + e });
      }
      return {};
    }
  });

  // --- a new war

  // position_taken ($88CE): carry when an object stands at Y = HL, X = DE
  P.def(0x88CE, 'position_taken', function (r) {
    const hl = HL(r), de = DE(r);
    for (let ix = 0x6500; ix < 0x6680; ix += 6) if (w(ix + 1) === hl && w(ix + 3) === de) return { cf: true, hl, de };
    return { cf: false, hl, de };
  });
  // too_close_to_kind ($8900): carry when Y = HL, X = DE is under 100 from any of the 16 slots
  // from $8947
  P.def(0x8900, 'too_close_to_kind', function (r) {
    const hl = HL(r), de = DE(r);
    setw(0x894B, hl); setw(0x8949, de);
    let p = w(0x8947);
    for (let b = 0; b < 0x10; b++, p = (p + 6) & 0xFFFF) {
      const d = P.distance({ args: [w(p + 1), hl, w(p + 3), de] }).hl;
      if (d < 0x64) return { cf: true, hl, de };
    }
    return { cf: false, hl, de };
  });
  // store_object ($894D): type A, known, at Y = HL, X = DE, strength 128
  P.def(0x894D, 'store_object', function (r) {
    const ix = r.ix;
    M[ix] = (r.a | 0x40) & 255;
    setw(ix + 1, HL(r)); setw(ix + 3, DE(r));
    M[ix + 5] = 0x80;
    return {};
  });
  // random_point ($8965): X = 32 x (0-63) + 8, Y = 32 x (0-31) + 8, and the terrain there
  P.def(0x8965, 'random_point', function (r) {
    const de = ((rnd() & 0x3F) << 5) + 8;
    const hl = ((rnd() & 0x1F) << 5) + 8;
    const t = P.terrain_at({ hl, de });
    return { a: t.a, hl, de };
  });
  // hand_half_to_enemy ($89A0): of the B objects at IX, half go to the enemy, those with the
  // largest totals first, at strength 16 x the rating + 128. Each object's total was meant to be
  // its distances to all the others of its kind, but distance ($B976) takes its return address
  // into IX, so after the first the object's point is read from the code at $89E3: Y $815B,
  // X $198A, the same for every object. The totals differ only by the distance to the kind's
  // first object, and the enemy gets the half farthest from it.
  P.def(0x89A0, 'hand_half_to_enemy', function (r) {
    setw(0x8A87, 0x8A89);
    M[0x8A80] = r.b & 255;
    setw(0x8A83, r.ix);
    const n = M[0x8A80];
    for (let i = 0, ix0 = r.ix; i < n; i++, ix0 += 6) {
      let iy = w(0x8A83), ix = ix0;
      setw(0x8A81, 0);
      for (let j = 0; j < n; j++, iy += 6) {
        const d = P.distance({ args: [w(iy + 1), w(ix + 1), w(iy + 3), w(ix + 3)] }).hl;
        ix = 0x89E3;
        setw(0x8A81, w(0x8A81) + d);
      }
      const p = w(0x8A87);
      setw(p, w(0x8A81));
      setw(0x8A87, p + 2);
    }
    for (let k = M[0x8A80] >> 1; k > 0; k--) {
      setw(0x8A85, 0);
      M[0x8A7E] = 0;
      for (let j = 0, p = 0x8A89; j < M[0x8A80]; j++, p += 2) {
        const t = w(p);
        if (w(0x8A85) < t) { setw(0x8A85, t); M[0x8A7F] = M[0x8A7E]; }
        M[0x8A7E] = (M[0x8A7E] + 2) & 255;
      }
      const idx = M[0x8A7F];
      const o = (w(0x8A83) + ((idx * 3) & 255)) & 0xFFFF;
      M[o] = (M[o] | 0x80) & ~0x40 & 255;
      M[o + 5] = ((M[0xFF51] << 4) | 0x80) & 255;
      setw(0x8A89 + idx, 0);
    }
    return {};
  });
  // new_war ($876C): ANALYZING WAR DATA; the islands; 16 bases, 16 land forces, 16 sea forces
  // (on sea), 8 comms bases and 8 factories at free points of the 32-unit grid, each 100 from the
  // others of its kind (the factories from the comms bases too); a war not placed, an object in
  // 256 tries, is built again; then half of each kind to the enemy, and the ATF at the first
  // friendly base
  P.def(0x876C, 'new_war', function (r) {
    again: for (;;) {
      P.print_text({ hl: 0x8AA9 });
      P.make_islands({});
      M.fill(0xFF, 0x6500, 0x6680);
      let ix = 0x6500;
      for (const [kind, n, sea] of [[0, 16, false], [1, 16, false], [2, 16, true], [3, 8, false], [4, 8, false]]) {
        if (kind !== 4) setw(0x8947, ix);
        for (let k = 0; k < n; k++, ix += 6) {
          M[0x899F] = 0;
          let p;
          for (;;) {
            M[0x899F] = (M[0x899F] + 1) & 255;
            if (!M[0x899F]) continue again;
            do p = P.random_point({}); while (sea ? p.a !== 0 : p.a === 0);
            if (P.position_taken({ hl: p.hl, de: p.de }).cf) continue;
            if (P.too_close_to_kind({ hl: p.hl, de: p.de }).cf) continue;
            break;
          }
          P.store_object({ a: kind, ix, hl: p.hl, de: p.de });
        }
      }
      P.hand_half_to_enemy({ b: 0x10, ix: 0x6500 });
      P.hand_half_to_enemy({ b: 0x10, ix: 0x6560 });
      P.hand_half_to_enemy({ b: 0x10, ix: 0x65C0 });
      P.hand_half_to_enemy({ b: 0x08, ix: 0x6620 });
      P.hand_half_to_enemy({ b: 0x08, ix: 0x6650 });
      let b = 0, o = 0x6500;
      while (M[o] & 0xBF) { o = (o + 6) & 0xFFFF; b = (b + 1) & 255; }
      setw(0xFF10, w(o + 1));
      setw(0xFF0E, w(o + 3));
      M[0xFF3B] = b; M[0xFF3F] = b;
      return {};
    }
  });

  // make_small_map ($CAC3): the computer's map at $CBF6, a pixel for each 2 x 2 cells all land,
  // 64 x 32, then each row squeezed to 56 pixels
  P.def(0xCAC3, 'make_small_map', function (r) {
    let ix = 0x5D00, hl = 0xCBF6;
    const land = (v, s) => { let c = 0; if ((v >> s) & 3) c++; if ((v >> (s + 2)) & 3) c++; return c; };
    for (let row = 0; row < 0x20; row++) {
      for (let k = 0; k < 8; k++) {
        let d = 0;
        for (let j = 0; j < 4; j++, ix++) {
          d = ((d << 1) | (land(M[ix], 4) + land(M[ix + 0x20], 4) === 4 ? 1 : 0)) & 255;
          d = ((d << 1) | (land(M[ix], 0) + land(M[ix + 0x20], 0) === 4 ? 1 : 0)) & 255;
        }
        M[hl++] = d;
      }
      ix += 0x20;
    }
    let src = 0xCBF7, dst = 0xCBF6;
    for (let row = 0; row < 0x20; row++) {
      let h = 7, l = 0xFE;
      for (; h > 0; h--) {
        const v = M[src];
        M[dst] = (M[dst] & l) | (v >> h);
        M[src] = (v << (8 - h)) & 255;
        src++; dst++;
        l = (l << 1) & 255;
      }
      src++; dst++;
    }
    return {};
  });

  // --- the strengths

  // sum_strength ($7242): over the objects of type C (bit 6 ignored), L = the sum of strength / 16
  // + 8, held at 255; H = how many
  P.def(0x7242, 'sum_strength', function (r) {
    let l = 0, h = 0;
    for (let ix = 0x6500; ix < 0x6680; ix += 6) {
      const a = M[ix];
      if (a === 0xFF || (a & 0xBF) !== (r.c & 255)) continue;
      l = Math.min(0xFF, l + (M[ix + 5] >> 4) + 8);
      h++;
    }
    return { l, h, hl: h << 8 | l };
  });
  // count_forces ($7219): each kind's friendly then enemy total into $FF64-$FF6D; the comms bases'
  // and the factories' doubled, held at 255
  P.def(0x7219, 'count_forces', function (r) {
    let c = 0;
    for (let k = 0; k < 10; k++) {
      M[0xFF64 + k] = P.sum_strength({ c }).l;
      const a = c ^ 0x80;
      c = a & 0x80 ? a : a + 1;
    }
    for (let k = 0; k < 4; k++) { const v = M[0xFF6A + k] << 1; M[0xFF6A + k] = v > 0xFF ? 0xFF : v; }
    return {};
  });

  // --- the war's turn

  // scale ($CD8E): H x L / 256, rounded, in A and H
  const scale = (h, l) => { const p = h * l; return ((p >> 8) + ((p >> 7) & 1)) & 255; };
  P.def(0xCD8E, 'scale', function (r) {
    const a = scale(r.h & 255, r.l & 255);
    return { a, h: a };
  });
  const dbl = a => Math.min(0xFF, a * 2);
  // side_gain ($CD71): a side's gain from its comms total L and factories' H, at least 8
  P.def(0xCD71, 'side_gain', function (r) {
    const a = scale(dbl(r.h & 255), scale(M[0xE000], dbl(r.l & 255)));
    return { a: a < 8 ? 8 : a };
  });
  // grow_strengths ($CD08): every object's strength up by its side's gain, held at 255; the factor
  // from the sortie's length, and the enemy's extra by the rating
  P.def(0xCD08, 'grow_strengths', function (r) {
    const t = Math.min(w(0xFF72), 0xFF);
    M[0xE000] = M[0xCDAA + (t >> 3)];
    const l = P.side_gain({ l: M[0xFF6A], h: M[0xFF6C] }).a;
    const h = (P.side_gain({ l: M[0xFF6B], h: M[0xFF6D] }).a + M[0xCDCA + M[0xFF51]]) & 255;
    for (let ix = 0x6500; ix < 0x6680; ix += 6) {
      if (M[ix] === 0xFF) continue;
      M[ix + 5] = Math.min(0xFF, (M[ix] & 0x80 ? h : l) + M[ix + 5]);
    }
    return {};
  });

  // cells_from_coordinates ($D034), coordinates_from_cells ($D062)
  P.def(0xD034, 'cells_from_coordinates', function (r) {
    for (let ix = 0x6500; ix < 0x6680; ix += 6) {
      if (M[ix] === 0xFF) continue;
      M[ix + 1] = P.world_to_square({ hl: w(ix + 1) }).a;
      M[ix + 3] = P.world_to_square({ hl: w(ix + 3) }).a;
    }
    return {};
  });
  P.def(0xD062, 'coordinates_from_cells', function (r) {
    for (let ix = 0x6500; ix < 0x6680; ix += 6) {
      if (M[ix] === 0xFF) continue;
      setw(ix + 1, (M[ix + 1] << 4) | 8);
      setw(ix + 3, (M[ix + 3] << 4) | 8);
    }
    return {};
  });
  // side_map_address ($CEC6): the map of the two sides at Y = L, X = H; the cell's mask in A
  const sideMap = (y, x) => 0xE100 + ((((y << 2) & 255) << 3)) + (x >> 2);
  P.def(0xCEC6, 'side_map_address', function (r) {
    const x = r.h & 255;
    return { hl: sideMap(r.l & 255, x), a: M[0xD249 + (x & 3)] };
  });
  // mark_sides ($CE8F): the map cleared and every object's cell marked, 01 friendly, 11 enemy
  P.def(0xCE8F, 'mark_sides', function (r) {
    M.fill(0, 0xE100, 0xE900);
    for (let ix = 0x6500; ix < 0x6680; ix += 6) {
      if (M[ix] === 0xFF) continue;
      const x = M[ix + 3], hl = sideMap(M[ix + 1], x);
      let a = M[0xD249 + (x & 3)];
      if (!(M[ix] & 0x80)) a &= 0x55;
      M[hl] |= a;
    }
    return {};
  });
  // distance_score ($D099): 4 x the larger of the two distances + the smaller, the X distance
  // wrapping at 128 cells and the Y at 64; the last sum's carry holds it at 255
  const sabs = v => (v & 0x80 ? (-v) & 255 : v);
  const rrca = v => ((v >> 1) | ((v & 1) << 7)) & 255;
  const dscore = (h, l, d, e) => {
    const dx = rrca(sabs(((h << 1) - (d << 1)) & 255));
    const dy = rrca(rrca(sabs(((l << 2) - (e << 2)) & 255)));
    const m = dy >= dx ? dy : dx;
    let a = (m * 3 + dy) & 255;
    a += dx;
    return a > 0xFF ? 0xFF : a;
  };
  P.def(0xD099, 'distance_score', function (r) {
    return { a: dscore(r.h & 255, r.l & 255, r.d & 255, r.e & 255) };
  });
  // terrain_of_cell ($D1FD): the terrain (0-3) of the cell at X = H, Y = L, the map's rows from
  // the south
  const terrainOf = (x, y) => {
    const hl = 0x5D00 + (((((~y) & 0x3F) << 2) & 255) << 3) + (x >> 2);
    return (M[hl] >> (2 * (3 - (x & 3)))) & 3;
  };
  P.def(0xD1FD, 'terrain_of_cell', function (r) { return { a: terrainOf(r.h & 255, r.l & 255) }; });
  // move_cost ($D234): crossing terrain A, for a land force ($E006 above $10) or a sea force
  P.def(0xD234, 'move_cost', function (r) {
    return { a: M[(M[0xE006] < 0x11 ? 0xD27B : 0xD277) + (r.a & 255)] };
  });
  const addScore = v => setw(0xE02A, w(0xE02A) + v);
  P.def(0xCEEB, 'kind_preference', function (r) {
    addScore(M[(M[0xE006] < 0x11 ? 0xD272 : 0xD26D) + (M[0xE00A] & 7)]);
    return {};
  });
  P.def(0xCF0C, 'distance_term', function (r) {
    addScore(dscore(M[0xE003], M[0xE001], M[0xE00D], M[0xE00B]));
    return {};
  });
  P.def(0xCF2A, 'strength_term', function (r) {
    const comms = M[M[0xE000] & 0x80 ? 0xFF6B : 0xFF6A];
    let a = 0x80;
    if (comms >= 0x20) {
      const d = M[0xE005] - M[0xE00F];
      a = M[0xD24D + ((d < 0 ? -d : d) >> 3)];
      if (d >= 0) a = (~a) & 255;
    }
    addScore(a);
    return {};
  });
  P.def(0xCF69, 'random_term', function (r) {
    addScore(step() & 0x3F);
    return {};
  });
  // plot_path ($D0C2): the line from the mover's cell to the target's, each moved by -1, 0, +1 or
  // 0 at random, the short way round
  const OFF = a => M[0xD287 + (a & 3)];
  P.def(0xD0C2, 'plot_path', function (r) {
    M[0xE01B] = M[0xE003];
    M[0xE01A] = M[0xE001];
    M[0xE01D] = (M[0xE00D] + OFF(step())) & 0x7F;
    M[0xE01C] = (M[0xE00B] + OFF(step())) & 0x3F;
    const axis = (from, to, half, full, dAt, sAt) => {
      let a, s;
      if (from < to) { a = to - from; s = 1; if (a >= half) { a = full - a; s = 0xFF; } }
      else { a = from - to; s = 0xFF; if (a >= half) { a = full - a; s = 1; } }
      M[dAt] = a & 255; M[sAt] = s;
    };
    axis(M[0xE01B], M[0xE01D], 0x40, 0x80, 0xE015, 0xE017);
    M[0xE019] = M[0xE015];
    axis(M[0xE01A], M[0xE01C], 0x20, 0x40, 0xE014, 0xE016);
    M[0xE018] = M[0xE014];
    if (M[0xE015] >= M[0xE014]) { M[0xE01E] = M[0xE015]; M[0xE018] = M[0xE015] >> 1; }
    else { M[0xE01E] = M[0xE014]; M[0xE019] = M[0xE014] >> 1; }
    return {};
  });
  // path_step ($D1A8): a step along the line
  P.def(0xD1A8, 'path_step', function (r) {
    let s = M[0xE015] + M[0xE019];
    M[0xE019] = s & 255;
    if (s > 0xFF || M[0xE014] < (s & 255)) {
      M[0xE019] = ((s & 255) - M[0xE014]) & 255;
      M[0xE01B] = (M[0xE01B] + M[0xE017]) & 0x7F;
    }
    s = M[0xE014] + M[0xE018];
    M[0xE018] = s & 255;
    if (s > 0xFF || M[0xE015] < (s & 255)) {
      M[0xE018] = ((s & 255) - M[0xE015]) & 255;
      M[0xE01A] = (M[0xE01A] + M[0xE016]) & 0x3F;
    }
    return {};
  });
  // mark_mover ($D01B): the force's cell marked on the map of the two sides
  P.def(0xD01B, 'mark_mover', function (r) {
    const x = M[0xE003], hl = sideMap(M[0xE001], x);
    let a = M[0xD249 + (x & 3)];
    if (!(M[0xE000] & 0x80)) a &= 0x55;
    M[hl] |= a;
    return {};
  });
  // move_towards ($CF79): along the line, cell by cell, until the target's cell, half its strength
  // spent on the terrain's costs, or a cell of the other side; a cell its kind cannot cross is
  // passed over, and a cell of its own side passed through
  P.def(0xCF79, 'move_towards', function (r) {
    {
      const x = M[0xE003], hl = sideMap(M[0xE001], x);
      M[hl] &= (~M[0xD249 + (x & 3)]) & 255;
    }
    M[0xE032] = M[0xE005] >> 1;
    M[0xE034] = 0;
    const t = w(0xE02C);
    for (let k = 0; k < 6; k++) M[0xE00A + k] = M[t + k];
    P.plot_path({});
    for (;;) {
      M[0xE01E] = (M[0xE01E] - 1) & 255;
      if (!M[0xE01E]) break;
      P.path_step({});
      const x = M[0xE01B], y = M[0xE01A];
      M[0xE036] = P.terrain_of_cell({ h: x, l: y }).a;
      M[0xE034] = (M[0xE034] + P.move_cost({ a: M[0xE036] }).a) & 255;
      if (M[0xE032] < M[0xE034]) break;
      if (!M[(M[0xE006] < 0x11 ? 0xD283 : 0xD27F) + M[0xE036]]) continue;
      const v = M[sideMap(y, x)] & M[0xD249 + (x & 3)];
      if (v) {
        const enemyCell = parityEven(v);
        if (!(M[0xE000] & 0x80)) { if (enemyCell) break; continue; }
        if (!enemyCell) break;
        continue;
      }
      M[0xE003] = x;
      M[0xE001] = y;
    }
    return P.mark_mover({});
  });
  // move_forces ($CDD2): each land and sea force moves towards the enemy object with the lowest
  // score (kind, distance, strengths, a random 0-63; equals settled at random), the base the ATF
  // is on left out
  P.def(0xCDD2, 'move_forces', function (r) {
    P.cells_from_coordinates({});
    P.mark_sides({});
    let ix = 0x6560;
    for (let n = 0x20; n > 0; n--, ix += 6) {
      M[0xE006] = n;
      if (M[ix] === 0xFF) continue;
      setw(0xE028, 0xFFFF);
      for (let k = 0; k < 6; k++) M[0xE000 + k] = M[ix + k];
      for (let iy = 0x6500, m = 0x40; m > 0; m--, iy += 6) {
        M[0xE010] = m;
        const a = M[iy];
        if (a === 0xFF || (a & 0x20) || !((M[0xE000] ^ a) & 0x80)) continue;
        for (let k = 0; k < 6; k++) M[0xE00A + k] = M[iy + k];
        setw(0xE02A, 0);
        P.kind_preference({}); P.distance_term({}); P.strength_term({}); P.random_term({});
        const best = w(0xE028), score = w(0xE02A);
        if (best < score) continue;
        if (best === score && !(step() & 1)) continue;
        setw(0xE028, score);
        setw(0xE02C, iy);
      }
      if (w(0xE028) === 0xFFFF) continue;
      P.move_towards({});
      M[ix + 3] = M[0xE003];
      M[ix + 1] = M[0xE001];
    }
    return {};
  });

  // count_side_gain ($D422), count_side_loss ($D427): the side and kind in A, held at 255
  const countSide = (a, loss) => {
    const hl = (a & 0x80 ? 0x6694 : 0x668A) + (((a & 7) << 1) & 255) + loss;
    M[hl] = M[hl] === 0xFF ? 0xFF : M[hl] + 1;
    return { hl };
  };
  P.def(0xD422, 'count_side_gain', function (r) { return countSide(r.a & 255, 0); });
  P.def(0xD427, 'count_side_loss', function (r) { return countSide(r.a & 255, 1); });
  // find_nearest_enemy ($D37F): the nearest enemy object in range that the attacker at IX can
  // hit (its power from $D473 not 0), equals settled at random, the ATF's base left out
  P.def(0xD37F, 'find_nearest_enemy', function (r) {
    const ix = r.ix;
    M[0xE00C] = 0xFF;
    setw(0xE00A, 0xE100);
    const kind = M[ix] & 7;
    setw(0xE014, 0xD473 + kind * 5);
    for (let iy = 0x6500, b = 0; b < 0x40; b++, iy += 6, setw(0xE00A, w(0xE00A) + 1)) {
      const a = M[iy];
      if (a === 0xFF || (a & 0x20) || !((a ^ M[ix]) & 0x80)) continue;
      const power = M[(w(0xE014) + (a & 7)) & 0xFFFF];
      if (!power) continue;
      M[0xE012] = power;
      const ds = dscore(M[ix + 3], M[ix + 1], M[iy + 3], M[iy + 1]) >> 2;
      M[0xE010] = ds;
      if (M[0xD441 + (M[ix] & 7)] < ds) continue;
      if (M[0xE00C] < ds) continue;
      if (M[0xE00C] === ds && !(step() & 1)) continue;
      M[0xE00C] = ds;
      M[0xE004] = M[0xE012];
      setw(0xE00E, w(0xE00A));
    }
    return {};
  });
  // battles ($D28B): every object attacks the nearest enemy it can hit, spending half its
  // strength; the damage, that half x 248-255 x its power x the fall-off with distance, all in
  // 256ths. Then each object loses the damage done to it and what it spent: a force at 0 is
  // destroyed, an installation destroyed or, at even odds, taken by the other side at 128
  P.def(0xD28B, 'battles', function (r) {
    M.fill(0, 0xE100, 0xE140);
    setw(0xE008, 0xE100);
    for (let ix = 0x6500, b = 0; b < 0x40; b++, ix += 6, setw(0xE008, w(0xE008) + 1)) {
      if (M[ix] === 0xFF) continue;
      P.find_nearest_enemy({ ix });
      if (M[0xE00C] === 0xFF) continue;
      const e = (M[0xD46E + (M[ix] & 7)] + M[0xE00C] - 1) & 255;
      M[0xE002] = M[0xD446 + e];
      const s = M[ix + 5];
      const half = (s >> 1) + (s & 1);
      M[0xE000] = half;
      let hl = w(0xE008);
      M[hl] = Math.min(0xFF, M[hl] + half);
      const rr = ((step() & 7) + 0xF8) & 255;
      M[0xE006] = rr;
      let a = scale(half, rr);
      a = scale(a, M[0xE004]);
      a = scale(a, M[0xE002]);
      hl = w(0xE00E);
      M[hl] = Math.min(0xFF, M[hl] + a);
    }
    for (let ix = 0x6500, iy = 0xE100; ix < 0x6680; ix += 6, iy++) {
      if (M[ix] === 0xFF) continue;
      const v = M[ix + 5] - M[iy];
      M[ix + 5] = v & 255;
      if (v > 0) continue;
      const kind = M[ix] & 7;
      if (kind === 1 || kind === 2 || (step() & 1)) {
        P.count_side_loss({ a: M[ix] });
        M[ix] = 0xFF;
        continue;
      }
      const t = M[ix];
      P.count_side_loss({ a: t });
      const b2 = (t ^ 0x80) & 0xBF;
      const a = ((((b2 >> 1) | ((b2 & 1) << 7)) & 0x40) | b2) ^ 0x40;
      M[ix] = a;
      P.count_side_gain({ a });
      M[ix + 5] = 0x80;
    }
    return {};
  });

  // build_installations ($7EFE): fewer tries as the war goes on (a random byte under 16 x the
  // turns, up to 15, builds nothing); two for the allies, the rating / 2 + 2 for the enemy; then
  // the objects' cells back to coordinates
  P.def(0x7EFE, 'build_installations', function (r) {
    let a = M[0xFF74];
    if (a !== 0x0F) { a++; M[0xFF74] = a; }
    if (!(rnd() < ((a << 4) & 255))) {
      for (let b = 2; b > 0; b--) P.friendly_builds({});
      for (let b = ((M[0xFF51] >> 1) + 2) & 255; b > 0; b--) P.enemy_builds({});
    }
    return P.coordinates_from_cells({});
  });
  // a try at building for the side $40 (allies) or $80 (enemy), going on when a random byte is
  // below its factories' strength: an empty slot from a random place (its place sets the kind),
  // then up to five random cells of the right terrain at least 8 from every object
  const build = (side, strength) => {
    M[0xE000] = side;
    if (rnd() >= strength) return {};
    let c = rnd() & 0x3F, ix = 0x6500 + 6 * c, found = false;
    for (let b = 0; b < 0x40; b++) {
      if (M[ix] === 0xFF) { found = true; break; }
      ix += 6; c++;
      if (c & 0x40) { c = 0; ix = 0x6500; }
    }
    if (!found) return {};
    let kind = c >> 4;
    if (kind === 3) kind += (c >> 3) & 1;
    M[0xE002] = kind;
    M[0xE004] = 5;
    for (;;) {
      M[0xE004] = (M[0xE004] - 1) & 255;
      if (M[0xE004] === 0xFF) return {};
      let x, y;
      for (;;) {
        x = rnd() & 0x7F;
        y = rnd() & 0x3F;
        const land = terrainOf(x, y) !== 0;
        if (land ? M[0xE002] !== 2 : M[0xE002] === 2) break;
      }
      M[ix + 3] = x; M[ix + 1] = y;
      let near = false;
      for (let iy = 0x6500; iy < 0x6680; iy += 6) {
        if (M[iy] === 0xFF) continue;
        if (dscore(x, y, M[iy + 3], M[iy + 1]) < 8) { near = true; break; }
      }
      if (near) continue;
      const a = M[0xE002] | M[0xE000];
      M[ix] = a;
      M[ix + 5] = 0x80;
      return P.count_side_gain({ a });
    }
  };
  P.def(0x7F31, 'friendly_builds', function (r) { return build(0x40, M[0xFF6C]); });
  P.def(0x7F3C, 'enemy_builds', function (r) { return build(0x80, M[0xFF6D]); });

  // --- the end of the war

  // war_over ($D48C): 2 when the allies have no land or sea forces, 1 when the enemy has none
  P.def(0xD48C, 'war_over', function (r) {
    if (!(M[0xFF66] | M[0xFF68])) return { a: 2 };
    if (!(M[0xFF67] | M[0xFF69])) return { a: 1 };
    return { a: 0, zf: true };
  });
  // side_total ($D513): bases, land and sea forces over 4, comms bases and factories over 8,
  // from every other byte at HL, quartered and eighthed in place
  P.def(0xD513, 'side_total', function (r) {
    let hl = HL(r), a = 0;
    for (let k = 0; k < 3; k++, hl += 2) { M[hl] >>= 2; a = (a + M[hl]) & 255; }
    for (let k = 0; k < 2; k++, hl += 2) { M[hl] >>= 3; a = (a + M[hl]) & 255; }
    return { a, hl };
  });
  // game_over ($D4A8): GAME OVER, the score, the winner and by how much (the winner's total less
  // the loser's: under 64 MARGINAL, under 128 STRATEGIC, more OVERWHELMING: of the top two bits,
  // both set reads as the second alone), 32 frames, and fire
  P.def(0xD4A8, 'game_over', function* (r) {
    const won = r.a & 255;
    P.print_text({ hl: 0xD52D });
    P.print_number_word({ hl: w(0xFF5B), cf: true });
    P.print_text({ hl: won === 1 ? 0xD59F : 0xD5A2 });
    const c0 = P.side_total({ hl: 0xFF64 }).a;
    const b0 = P.side_total({ hl: 0xFF65 }).a;
    const [b, c] = won === 2 ? [b0, c0] : [c0, b0];
    let a = b >= c ? b - c : 0;
    a &= 0xC0;
    if (parityEven(a)) a &= 0x80;
    P.print_text({ hl: 0xD557 + (a >> 2) });
    P.print_text({ hl: won === 1 ? 0xD587 : 0xD58F });
    P.print_text({ hl: 0xD596 });
    for (let b = 0x20; b > 0; b--) yield { halt: true };
    return yield* P.wait_report_fire({});
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
