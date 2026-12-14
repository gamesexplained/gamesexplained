// Bank 3: the islands. The map and the island screens, the list of times, the score each kind of
// vehicle earns, the islands' turn (their factories, their stocks, the enemy's progress across
// the archipelago), a new game's islands, the range frame on the view, the time-out screen and
// the steering from the keys and the pointer ($C000-$DA24). The game's starting state ($CFB6-
// $D7B5) is the copy at $B800 that setup keeps.
(function (root) {
'use strict';
const G = root.CCGroups = root.CCGroups || {};

G.bank3 = function (P) {
  const M = P.M, w = P.w, setw = P.setw;
  const B = 3;
  const def = (a, name, f) => P.def(a, name, f, B);
  const ix8 = (p, d) => (p + d) & 0xFFFF;
  const sx = v => (v & 0x80 ? v - 256 : v);
  const lo = (hl, l) => (hl & 0xFF00) | (l & 255);

  // shape_lines ($A793, main code): a list of lines drawn in the view's buffer by bank 0's line
  // ($FA8F): a count, then for each point two signed steps from the one before (from 0, 0); a
  // second step of $80 moves to the point without drawing, its real step after it. shape_from
  // ($A79A) starts from the point the caller gives, x in BC and y in the other set's BC.
  P.def(0xA793, 'shape_lines', r => P.shape_from({ iy: r.iy, bc: 0, bc_: 0 }));
  P.def(0xA79A, 'shape_from', r => {
    r = P.pairs(Object.assign({}, r));
    let iy = r.iy, u = r.bc & 0xFFFF, v = r.bc_ & 0xFFFF;
    let n = M[iy];
    iy = ix8(iy, 1);
    do {
      const u1 = (u + sx(M[iy])) & 0xFFFF;
      let d = M[ix8(iy, 1)];
      const move = d === 0x80;
      if (move) { iy = ix8(iy, 1); d = M[ix8(iy, 1)]; }
      const v1 = (v + sx(d)) & 0xFFFF;
      if (!move) P.far(0, 0xFA8F, { a: n, bc: u, de: u1, bc_: v, de_: v1 });
      u = u1; v = v1;
      iy = ix8(iy, 2);
      n = (n - 1) & 255;
    } while (n);
    return { iy, bc: u, bc_: v };
  });

  // damage_screen ($C000): The carrier's damage screen, each frame (screen 7, $87DD): the repair
  // screen instead when it is chosen ($B93A). The colours of the top rows and of the middle (by the
  // superstructure's state, $BB00), the title, the carrier's outline ($C067) and the areas of its
  // other seven systems coloured by their states ($BB01-$BB07, damage_colours); $B938 counts the
  // frames for a blink.
  def(0xC000, 'damage_screen', () => {
    if (M[0xB93A]) return P.repair_screen();
    M[0xB938] = (M[0xB938] + 2) & 255;
    M.fill(0x47, 0x6900, 0x692F);
    let a;
    const t = M[0xB938];
    if (t & 1) a = ((t >> 1) & 7) ? null : 0x47;
    else a = M[0xB939] === 0 ? 0x47 : null;
    if (a === null) a = P.state_colour({ a: M[0xBB00] }).a;
    M.fill(a, 0x692F, 0x6A20);
    M.fill(0x47, 0x6990, 0x69A8);
    P.text_list({ hl: 0xDFE4 });
    P.shape_lines({ iy: 0xC067 });
    return P.damage_colours({ hl: 0xBB01, de: 0xC123, c: 7 });
  });
  // state_colour ($C17E): A system's colour by its state: below $21 red ($42), below $43 yellow
  // ($46), else green ($04).
  def(0xC17E, 'state_colour', r => ({ a: r.a < 0x21 ? 0x42 : r.a < 0x43 ? 0x46 : 0x04 }));
  // damage_colours ($C18F): C systems' states from HL, each colouring the list of attribute cells at
  // DE (a count, then the cells); then the system being blinked ($B939, or $B938's count) white from
  // the lists at $C115.
  def(0xC18F, 'damage_colours', r => {
    let hl = r.hl, de = r.de, c = r.c;
    do {
      const a = P.state_colour({ a: M[hl] }).a;
      hl = ix8(hl, 1);
      let b = M[de];
      de = ix8(de, 1);
      do { M[w(de)] = a; de = ix8(de, 2); b = (b - 1) & 255; } while (b);
      c = (c - 1) & 255;
    } while (c);
    const t = M[0xB938];
    let a;
    if (t & 1) a = (t >> 1) & 7;
    else { if (M[0xB939] === 0xFF) return {}; a = M[0xB939] & 7; }
    if (!a) return {};
    let at = P.table_get({ hl: 0xC115, a: (a - 1) & 255 }).hl;
    let b = M[at];
    do { at = ix8(at, 1); M[w(at)] = 0x47; at = ix8(at, 1); b = (b - 1) & 255; } while (b);
    return {};
  });
  // repair_screen ($C1C7): The repair screen (chosen by icons $28 and $29, $B93A): its colours, the
  // names of the carrier's eight systems at $6259 (the texts from the pointer at $9978), the headings
  // ($E005 in bank 4), on each system's row the cell of its repair setting lit ($BB08 on: 2 high, 1
  // medium, 0 low, set by a click in the view at $EE33), and the frame ($C261).
  def(0xC1C7, 'repair_screen', () => {
    M.fill(0x42, 0x6900, 0x6919);
    M.fill(0x47, 0x6919, 0x6A08);
    M.fill(0x42, 0x6A08, 0x6A20);
    M.fill(0x47, 0x6906, 0x6911);
    for (let k = 0, hl = 0x692F; k < 10; k++, hl += 0x18) { M[hl] = 0x42; M[hl + 1] = 0x42; }
    let de = 0x6259, hl = w(0x9978);
    for (let k = 0; k < 8; k++) {
      hl = P.text_buffer({ a: 2, hl, de }).hl;
      de = (de + 0xC0) & 0xFFFF;
    }
    P.text_list({ hl: 0xE005 });
    for (let row = 0, at = 0x6956; row < 8; row++, at += 0x18) {
      for (let k = 0; k < 3; k++) { M[at + 3 * k] = 0x72; M[at + 3 * k + 1] = 0x72; }
    }
    for (let k = 0, at = 0x6956; k < 8; k++, at += 0x18) {
      const a = M[0xBB08 + k];
      const p = at + (a === 2 ? 0 : a === 1 ? 3 : 6);
      M[p] = 0x4A; M[p + 1] = 0x4A;
    }
    return P.shape_lines({ iy: 0xC261 });
  });

  // times_screen ($C30B): the times still to run ($BB10, 32 of them in seconds), the longest
  // first, up to ten, each as minutes:seconds and the name of its island; none, a line saying so
  // ($E031).
  def(0xC30B, 'times_screen', () => {
    P.view_attrs({ a: 0x47 });
    P.text_list({ hl: 0xADA2 });
    for (let k = 0; k < 0x20; k++) M[0xBB10 + k] &= 0x7F;
    let q = P.longest_time();
    if (q.zf) return P.text_list({ hl: 0xE031 });
    let iy = 0x6169, n = 0x0A;
    for (;;) {
      const hl = q.hl;
      M[hl] |= 0x80;
      const t = P.minutes({ a: q.a });
      M[0xADAE] = (t.c + 0x30) & 255;
      P.digits3({ a: t.a, de: 0xADAF });
      M[0xADAF] = 0x3A;
      P.text_buffer({ hl: 0xADAE, a: 1, de: iy });
      const s = P.far(4, 0xDCD3, { a: ((hl & 255) - 0x10 + 1) & 255, hl: 0xADB4, de: iy + 4 });
      P.text_buffer({ a: 1, hl: s.hl, de: iy + 4 });
      iy = (iy + 0xC0) & 0xFFFF;
      n--;
      if (!n) return {};
      q = P.longest_time();
      if (q.zf) return {};
    }
  });
  // longest_time ($C385): the largest of the times at $BB10 not yet listed (bit 7); a time of 0
  // is marked listed. Zero when none is left.
  def(0xC385, 'longest_time', () => {
    let c = 0, e = 0;
    for (let k = 0; k < 0x20; k++) {
      const hl = 0xBB10 + k, a = M[hl];
      if (a & 0x80) continue;
      if (!a) { M[hl] |= 0x80; continue; }
      if (a >= c) { c = a; e = hl & 255; }
    }
    return { a: c, zf: !c, hl: 0xBB00 | e };
  });
  // minutes ($C3A4): A seconds as C minutes and A seconds.
  def(0xC3A4, 'minutes', r => {
    let a = r.a, c = 0;
    while (a >= 0x3C) { c++; a -= 0x3C; }
    return { a, c };
  });
  // kill_score ($C3AF): The points for destroying the enemy vehicle at IX, by its kind (byte $0D)
  // from the table at $C3CE; the carrier (kind 1) counts only when it is the enemy's (bit 0 of $19)
  // and always scores (score_count); the others score through score_add, which gives nothing next to
  // one of our islands.
  def(0xC3AF, 'kill_score', r => {
    const ix = r.ix, kind = M[ix8(ix, 0x0D)];
    if (kind === 1 && !(M[ix8(ix, 0x19)] & 1)) return {};
    const hl = P.table_get({ hl: 0xC3CE, a: (kind - 1) & 255 }).hl;
    if (!hl) return {};
    if (kind === 1) return P.score_count({ hl });
    return P.score_add({ hl });
  });

  // islands_turn ($C3F6): bank 6 calls it each pass: the factories (production), the supplies
  // moving to the enemy's islands (supply_turn) when none is short, the network's pace
  // (network_turn), and, while the game runs ($BC02 bit 1 clear), the enemy's fleet
  // (fleet_turn) and its attacks (attack_turn).
  def(0xC3F6, 'islands_turn', r => {
    P.production(r);
    if (!M[0xB8EA]) P.supply_turn({});
    P.network_turn({});
    if (M[0xBC02] & 2) return {};
    P.fleet_turn({});
    return P.attack_turn({});
  });
  // production ($C410): every 15th call, each of the 32 islands that is working (bit 7 of its
  // byte 2 in the table at $BC00, 8 bytes each) and not finished (bit 5 of byte 5): a factory
  // (bit 0) or a mine (bit 1) uses up its stores (bytes 3, 4 and 5 when bit 5 of byte 3), and when
  // all are spent it stops; otherwise it fills them (fill_store), finishing a vehicle or a load
  // into its table at $BA00 (4 bytes each). The first eight factories wait while the stocks are
  // short (short_stock).
  def(0xC410, 'production', () => {
    if ((M[0xC4F8] = (M[0xC4F8] - 1) & 255)) return {};
    M[0xC4F8] = 0x0F;
    M[0xB8EA] = 0;
    let c = P.short_stock({}).cf ? 0xFF : 0;
    for (let k = 0; k < 0x20; k++) {
      const iy = 0xBC00 + k * 8, ix = 0xBA00 + k * 4;
      const a = M[iy + 2];
      if (!(a & 0x80)) continue;
      if (M[iy + 5] & 0x20) continue;
      let hl = iy + 2;
      let make = false;
      if (a & 1) {
        if (M[iy + 3] & 0x10) {
          const cin = 1;
          const cout = c & 1;
          c = ((c >> 1) | (cin << 7)) & 255;
          if (cout) continue;
          make = true;
        }
      } else if (a & 2) make = true;
      if (!make) {
        M[ix] = 0;
        hl = P.use_store({ hl }).hl;
        hl = P.use_store({ hl }).hl;
        let e = M[hl];
        if (M[iy + 3] & 0x20) { hl = P.use_store({ hl }).hl; e = M[hl]; hl--; }
        let v = e & M[hl];
        hl--;
        v &= M[hl];
        if (v & 0x40) M[iy + 2] &= 0x7F;
        continue;
      }
      if (M[ix] & 0x20) continue;
      let done = true;
      for (let n = 0; n < 2; n++) {
        const q = P.fill_store({ hl });
        hl = q.hl;
        if (q.zf) P.finished_note({ hl });
        if (!q.cf) { done = false; break; }
      }
      let e = 0;
      if (done) {
        e = M[hl];
        if (M[iy + 3] & 0x20) {
          const q = P.fill_store({ hl });
          hl = q.hl;
          if (q.zf) P.finished_note({ hl });
          if (!q.cf) done = false;
          else { e = M[hl]; hl--; }
        }
      }
      if (!done) {
        if (M[iy + 2] & 1) M[0xB8EA] = 1;
        const v = (M[ix + 1] - 4) & 255;
        M[ix + 1] = v;
        if ((v & 0x3F) < 0x14) M[ix] |= 0x20;
        continue;
      }
      let v = e & M[hl];
      hl--;
      v &= M[hl];
      if (!(v & 0x80)) continue;
      M[iy + 5] |= 0x20;
      if (!(M[iy + 2] & 1)) continue;
      M[ix + 2] &= 0x7F; M[ix] &= 0x7F;
      const kind = (M[iy + 2] >> 5) & 3;
      if (kind === 1) continue;
      if (kind === 2) M[ix + 2] |= 0x80;
      M[ix] |= 0x80;
    }
    return {};
  });
  // use_store ($C4F9): the next store byte: empty (low four bits 0) marks it spent (bit 6); a
  // half step (bit 7) is taken off first.
  def(0xC4F9, 'use_store', r => {
    const hl = lo(r.hl, r.hl + 1);
    const v = M[hl];
    if (v & 0x40) return { hl };
    if (!(v & 0x0F)) { M[hl] = v | 0x40; return { hl }; }
    M[hl] = v & 0x7F;
    if (v & 0x80) return { hl };
    M[hl] = (M[hl] - 1) & 255;
    return { hl };
  });
  // fill_store ($C50C): the next store byte filled a step: full (15) marks it done (bit 7, zero
  // flag); done already, carry; a half step held (bit 6) first.
  def(0xC50C, 'fill_store', r => {
    const hl = lo(r.hl, r.hl + 1);
    const v = M[hl];
    if (v & 0x80) return { hl, cf: true, zf: false };
    if ((v & 0x0F) === 0x0F) { M[hl] = v | 0x80; return { hl, cf: false, zf: true }; }
    if (v & 0x40) { M[hl] = v & ~0x40; return { hl, cf: false, zf: false }; }
    M[hl] = (v + 1) & 255;
    return { hl, cf: false, zf: !M[hl] };
  });
  // finished_note ($C523): a store finished on the island the carrier is at ($B908): the message
  // countdowns at $BD5E (a vehicle, store 3), $BD7E (store 4) or $BD1E set.
  def(0xC523, 'finished_note', r => {
    const l = r.hl & 255;
    if (((l >> 3) & 0x1F) !== M[0xB908]) return {};
    const k = l & 7;
    if (k === 3) M[0xBD5E] = 0xC8;
    else if (k === 4) M[0xBD7E] = 0xC8;
    else M[0xBD1E] = 0x1E;
    return {};
  });
  // short_stock ($C554): carry when any of the 19 stocks the enemy needs ($B83E = 2) has less in
  // hand ($B851) and on order ($B818) than its mark ($B82B).
  def(0xC554, 'short_stock', () => {
    for (let k = 0; k < 0x13; k++) {
      if (M[0xB83E + k] !== 2) continue;
      if (((M[0xB851 + k] + M[0xB818 + k]) & 255) < M[0xB82B + k]) return { cf: true };
    }
    return { cf: false };
  });
  // supply_turn ($C57B): twelve islands in turn ($B8E9 counts round the 32): a working island's
  // shipment ($BA00) counts down; when it is due, its goods move on a step, fill a stock the
  // network needs (find_stock), or go to the carrier's island ($BB3D) on the first island's
  // turn.
  def(0xC57B, 'supply_turn', () => {
    for (let n = 0; n < 0x0C; n++) {
      M[0xB8E9] = (M[0xB8E9] + 1) & 255;
      const k = M[0xB8E9] & 0x1F;
      const ix = 0xBA00 + k * 4, de = 0xBC00 + k * 8 + 2;
      const b = (0x20 - k) & 255;
      if (!(M[de] & 1)) continue;
      const a0 = M[ix];
      if (!(a0 & 0x80)) continue;
      if (a0 & 0x1F) { M[ix] = (a0 - 1) & 255; continue; }
      if (b & 0x20) { first_island(ix, b); continue; }
      if (M[ix + 2] & 0x80) {
        M[ix] = (a0 + 3) & 255;
        let v = M[ix + 1];
        if ((v & 0x3F) + 5 < 0x3F) { v = (v + 5) & 255; M[ix + 1] = v; }
        if ((v & 0x3F) >= 0x32) M[ix] |= 0x40;
        continue;
      }
      const a = (a0 + 0x1E) & 255;
      M[ix] = a;
      if (a & 0x60) continue;
      const q = P.find_stock({});
      if (!q.cf) {
        if (M[0xBB3D] === ((0x20 - b) & 255)) continue;
        if (!M[ix + 2]) continue;
        M[ix] |= 0x40;
        continue;
      }
      const need = M[P.add_a({ hl: 0xC781, a: q.a }).hl];
      if (((M[ix + 1] & 0x3F) - need) < 0) { M[ix] |= 0x20; continue; }
      M[ix + 1] = (M[ix + 1] - need) & 255;
      if ((M[ix + 1] & 0x3F) < 0x0F) M[ix] |= 0x20;
      deliver(ix, b, q);
    }
    return {};
  });
  const deliver = (ix, b, q) => {
    if (M[0xBB3D] === ((0x20 - b) & 255)) {
      const hl = P.add_a({ hl: 0xB818, a: q.a }).hl;
      if (M[hl] < 0x63) M[hl]++;
      return;
    }
    M[q.iy] = (M[q.iy] + 1) & 255;
    P.order({ a: (q.a + 1) & 255, ix });
  };
  const first_island = (ix, b) => {
    const a = (M[ix] + 6) & 255;
    M[ix] = a;
    const c = M[ix + 1];
    if ((c & 0x3F) + 5 < 0x3F) {
      const v = (c + 5) & 255;
      M[ix + 1] = v;
      if ((v & 0x3F) < 0x28) return;
    }
    if (P.random({}).a >= 0x0A) { M[ix] |= 0x40; return; }
    if (M[ix + 2] & 0x40) return;
    if (M[ix + 3] & 0x0F) return;
    const q = P.find_stock({});
    if (!q.cf) { M[ix] |= 0x40; return; }
    const need = M[P.add_a({ hl: 0xC781, a: q.a }).hl];
    M[ix + 1] = (M[ix + 1] - need) & 255;
    deliver(ix, b, q);
  };
  // find_stock ($C6AE): the next of the 19 stocks (searching back round from the last found,
  // $B864-$B86B and $B8EE) of the kind wanted 2, then 1, then 0 ($B83E) whose stock and order
  // are under its mark; carry, A its number and IY its order count ($B851 on).
  def(0xC6AE, 'find_stock', () => {
    let a = 0, iy = 0;
    for (let c = 2; c >= 0; c--) {
      let hl = w(0xB864), de = w(0xB866), ix = w(0xB86A), k = M[0xB8EE];
      iy = w(0xB868);
      for (let b = 0x13; b; b--) {
        k = (k - 1) & 255;
        if (k & 0x80) { hl = 0xB83D; de = 0xB850; ix = 0xB82A; iy = 0xB863; k = 0x12; } else {
          de = (de - 1) & 0xFFFF; hl = (hl - 1) & 0xFFFF; ix = (ix - 1) & 0xFFFF; iy = (iy - 1) & 0xFFFF;
        }
        a = M[de];
        if (a !== c) continue;
        a = (M[iy] + M[ix]) & 255;
        if (a < M[hl]) {
          setw(0xB864, hl); setw(0xB866, de); setw(0xB868, iy); setw(0xB86A, ix);
          M[0xB8EE] = k;
          return { cf: true, a: k, iy };
        }
      }
    }
    return { cf: false, a, iy };
  });
  // order ($C71B): goods A (1 up, bit 4 set for 16 up) on the island's order bytes ($BA02 and
  // $BA03): the first slot, else the second (bit 5 of byte 2 for the high one) when free, else the
  // third, and the island has work again (bit 6).
  def(0xC71B, 'order', r => {
    const ix = r.ix, d = r.a;
    if (!(M[ix + 2] & 0x1F)) { M[ix + 2] = d; return {}; }
    if (!(M[ix + 2] & 0x20) && !(M[ix + 3] & 0xF0)) {
      if (d & 0x10) M[ix + 2] |= 0x20;
      M[ix + 3] = (d << 4) & 255;
      return {};
    }
    M[ix] |= 0x40;
    M[ix + 3] = (d & 0x0F) | M[ix + 3];
    if (d & 0x10) M[ix + 2] |= 0x40;
    return {};
  });
  // find_drones ($C758): of the 19 objects at $BDA0 (32 bytes each), those alive (bit 0) whose
  // byte $0D is A: the first in HL, the second in DE; C counts them up to two, zero when none.
  def(0xC758, 'find_drones', r => {
    let c = 0, hl = r.hl, de = r.de;
    for (let k = 0, iy = 0xBDA0; k < 0x13; k++, iy += 0x20) {
      if (!(M[iy] & 1) || M[iy + 0x0D] !== r.a) continue;
      if (!(c & 1)) { c++; hl = iy; continue; }
      de = iy;
      c++;
      return { c, hl, de, zf: false };
    }
    return { a: c, c, hl, de, zf: !c };
  });
  // corner_drones ($C794): two drones placed 10 units from the island at $BD00 on one of its
  // diagonals (bit 3 of the island's entry at IY picks which), each given a thing by bank 6
  // ($E9FE) and set going ($DA9A) with its number $14 up.
  def(0xC794, 'corner_drones', r => {
    let regs = Object.assign({}, r, { hl: r.iy });
    const two = r.iy & 8 ? [[0x000A, 0xFFF6, 1], [0xFFF6, 0x000A, 3]] : [[0x000A, 0x000A, 0], [0xFFF6, 0xFFF6, 2]];
    for (const [de, bc, a] of two) regs = place(de, bc, a, regs);
    return regs;
  });
  const place = (de, bc, a, r) => {
    const q = P.far(6, 0xE9FE, Object.assign({}, r, { a, de, bc }));
    const iy = q.hl;
    M[iy + 1] = M[0xBD01];
    setw(iy + 2, (w(0xBD02) + de) & 0xFFFF);
    M[iy + 6] = M[0xBD06];
    const hl = (w(0xBD07) + bc) & 0xFFFF;
    setw(iy + 7, hl);
    const out = P.far(6, 0xDA9A, Object.assign({}, r, { a: 0x0F, b: bc >> 8, c: (a + 0x14) & 255, de, hl, iy }));
    return Object.assign({}, r, out, { iy });
  };
  // depth ($C7FD): bank 0's perspective division from the logarithm tables at $5D00 (low byte)
  // and $5E00 (high) and the power table at $5F00: HL = 2^(log L - log H) as a fraction, scaled
  // by the result's size, or 0 below, $FFFF over. The shift count is written into the JR at $C824
  // or $C839 that jumps into the run of ADD HL,HLs.
  def(0xC7FD, 'depth', r => {
    const h = r.h, l = r.l;
    const de = M[0x5D00 | l] | M[0x5E00 | l] << 8;
    const top = M[0x5E00 | h] + 8, carry = top > 0xFF ? 1 : 0;
    const x = ((((top & 255) << 8) | M[0x5D00 | h]) - de - carry) & 0xFFFF;
    if (x & 0x8000) return { hl: 0 };
    const e = (x >> 8) & 255;
    let hl = 0x100 | M[0x5F00 | (x & 255)];
    if (e < 8) {
      const a = (7 - e) & 255;
      M[0xC825] = a;
      hl = (hl << e) & 0xFFFF;
      return { hl: hl >> 8, a };
    }
    if (e > 0x0F) return { hl: 0xFFFF, a: (0x0F - e) & 255 };
    M[0xC83A] = 0x0F - e;
    return { hl: (hl << (e - 8)) & 0xFFFF, a: 0x0F - e };
  });

  // vehicles_screen ($C84B): the three Walruses' or Mantas' report (screen $880F): for each, its
  // number, its state (status_line) and what it carries.
  def(0xC84B, 'vehicles_screen', () => {
    P.view_attrs({ a: 0x46 });
    P.text_buffer2({ hl: 0xDCED });
    M.fill(0x47, 0x6900, 0x6909);
    M[0xAD2B] = (M[0xB753] + 0x80) & 255;
    P.vehicle_report({ a: 0x31, de: 0x6108 });
    P.vehicle_report({ a: 0x32, de: 0x6114 });
    return P.vehicle_report({ a: 0x33, de: 0x6528 });
  });
  // vehicle_report ($C87D): vehicle A ('1' to '3') of the kind on show: its name; its state (the
  // word from $CA09: in the hangar, on deck, out, lost...); its fuel (or for one away, the
  // figure at $B993/$B996); its fittings ($B800/$B80C, four each) as words ($CA12) or counts of
  // missiles and pods ($C99B); and its weight ($C9C3).
  def(0xC87D, 'vehicle_report', r => {
    let de = r.de;
    M[0xAD2D] = r.a;
    const k = (r.a - 0x31) & 255;
    de = P.report_line({ hl: 0xAD2B, de }).de;
    const kind = M[0xB753];
    let hl = P.add_a({ hl: kind === 3 ? 0xBB77 : 0xBB7A, a: k }).hl;
    M[0xC8EF] = M[hl];
    let c = kind >> 1;
    const iy = P.table_get({ hl: kind & 1 ? 0xBB69 : 0xBB70, a: k }).hl;
    let a = M[0xC8EF];
    if (!a) {
      a = M[iy + 0x1A];
      if (c & 1) a = !a ? 8 : a < 3 ? 0 : 7;
      else a = !a ? 6 : a >= 3 ? 5 : 0;
    }
    M[0xAD39] = M[P.add_a({ hl: 0xCA09, a }).hl];
    de = P.report_line({ hl: 0xAD33, de }).de;
    a = M[0xC8EF];
    if (a === 3) return {};
    if (a & 5) a = M[P.add_a({ hl: M[0xB753] === 3 ? 0xB993 : 0xB996, a: k }).hl];
    else a = M[iy + 0x1E];
    P.digits3({ a, de: 0xC9FD });
    hl = 0xC9FD;
    if (M[hl] === 0x30) { hl++; if (M[hl] === 0x30) hl++; }
    P.copy5({ hl, de: 0xAD3D });
    de = P.report_line({ hl: 0xAD3B, de }).de;
    if (M[0xC8EF] === 1) return {};
    const de0 = de;
    de = (de + 0x91) & 0xFFFF;
    c = (M[0xB753] & 4) * 2;
    hl = (c ? 0xB80C : 0xB800) + k * 4;
    M[0xC99B] = 0; M[0xC9C3] = 0;
    c = (c - 1) & 255;
    for (let b = 3; b; b--, hl = lo(hl, hl + 1)) {
      if (M[hl] === 0xFF) continue;
      a = (M[hl] + 1 + c) & 255;
      M[0xC9C3] = (M[0xC9C3] + M[P.table_add({ hl: 0xBB7E, a }).hl]) & 255;
      if (a >= 5 && a < 8) { M[0xC99B] = (M[0xC99B] + a - 4) & 255; continue; }
      if (a >= 8) {
        const x = a - 3;
        if (x >= 7) { M[0xC99B] = (M[0xC99B] + (x === 7 ? 1 : 3)) & 255; continue; }
        a = x;
      }
      M[0xAD39] = M[P.add_a({ hl: 0xCA12, a }).hl];
      de = P.report_line({ hl: 0xAD39, de }).de;
    }
    a = M[0xC99B];
    if (a) {
      if (!(M[0xC8EF] & 5) && (M[iy + 0x19] & 0x80)) a = (a - 1) & 255;
      M[0xAD44] = (a + 0x30) & 255;
      M[0xAD42] = ((M[0xB753] ^ 7) + 0x90) & 255;
      de = P.report_line({ hl: 0xAD42, de }).de;
    }
    P.digits3({ a: M[0xC9C3], de: 0xCA02 });
    hl = 0xCA02;
    for (let n = 0; n < 3 && M[hl] === 0x30; n++) hl++;
    P.copy7({ hl, de: 0xAD4E });
    return P.report_line({ hl: 0xAD46, de: de0 });
  });
  // report_line ($CA19): the text at HL in the buffer at DE, and DE a line ($90) on.
  def(0xCA19, 'report_line', r => {
    P.text_buffer({ a: 2, hl: r.hl, de: r.de });
    return { de: (r.de + 0x90) & 0xFFFF, hl: r.de };
  });

  // restore_state ($CA26): the game's starting state copied back to $B800 from $CFB6.
  def(0xCA26, 'restore_state', () => {
    M.copyWithin(0xB800, 0xCFB6, 0xCFB6 + 0x800);
    return { hl: 0xD7B6, de: 0xC000, bc: 0 };
  });
  // new_islands ($CA32): a new game: the starting state, then the carrier's target island ($BB3D,
  // 13 to 16 at random): it and the islands before it ours (new_island, kind $81), the rest the
  // enemy's ($82); the island after it, the first of the enemy's, given bits 5 and 7 of its byte 2
  // (bank 6 $E360), made the nearest ($B908) and the carrier started beside it (carrier_start)
  // and the enemy carrier's island and start (enemy_start); the enemy's progress ($B9A6) and the
  // 16 supply ships' waits; and our islands' working bits.
  def(0xCA32, 'new_islands', () => {
    P.restore_state({});
    const a = ((P.random({}).a & 3) + 0x0D) & 255;
    M[0xBB3D] = a;
    M[0xBB3B] = (a * 8) & 255;
    let ix = 0xBC00;
    ix = P.new_island({ ix, b: a + 1, c: 0x81, de: 8 }).ix;
    P.new_island({ ix, b: (0x20 - (a + 1)) & 255, c: 0x82, de: 8 });
    // B, the carrier's island (one past the last of ours), is kept across the far call
    const b = (M[0xBB3D] + 1) & 255;
    const q = P.far(6, 0xE360, { a: b, b, c: 2, de: 8, ix: 0xBC00 + 8 * 0x20 });
    M[q.hl] = (M[q.hl] & 0x9F) | 0xA0;
    M[0xB908] = b;
    M[0xB95A] = (b * 8) & 255;
    P.carrier_start({ a: b });
    const x = 0xBD20;
    M[x + 0x19] |= 0x60;
    M[x + 0x15] = 0x28;
    const e = ((P.random({}).a & 1) + 2 + M[0xBB3D]) & 255;
    M[0xB999] = e;
    P.enemy_start({ a: e });
    M[0xB9A6] = (P.random({}).a & 1) + 1;
    for (let k = 0; k < 0x10; k++) M[0xBA80 + k * 4] = P.random({}).a & 0x0F;
    for (let k = 0, iy = 0xBC08, x2 = 0xBA04; k < M[0xBB3D]; k++, iy += 8, x2 += 4) {
      M[x2 + 2] &= 0x7F; M[x2] &= 0x7F;
      const kind = (M[iy + 2] >> 5) & 3;
      if (kind === 1) continue;
      if (kind === 2) M[x2 + 2] |= 0x80;
      M[x2] |= 0x80;
    }
    return {};
  });
  // carrier_start ($CAF0): the carrier placed by island A's position (bytes 0 and 1 of its
  // entry, scaled by recip): its X ($B86D, and $BD21 with $B9B0 off it) and Z ($B870, $BD26) as
  // 24-bit sums, a random side picking the offsets and its heading ($BD2B); the waypoint list
  // ($B86C on) copied to $B89E.
  def(0xCAF0, 'carrier_start', r => {
    const at = 0xBC00 | ((r.a * 8) & 255);
    let q = P.recip({ h: M[at] });
    let s = 0xFFE4A8 + (q.c << 16 | q.de);
    setw(0xB86D, s & 0xFFFF); M[0xB86F] = (s >> 16) & 255;
    s = (s & 0xFFFFFF) + 0xFFB9B0;
    setw(0xBD21, s & 0xFFFF); M[0xBD23] = (s >> 16) & 255;
    const side = P.random({}).a & 0x80;
    q = P.recip({ h: M[lo(at, at + 1)] });
    s = (side ? 0xFFF448 : 0x000BB8) + (q.c << 16 | q.de);
    setw(0xB870, s & 0xFFFF); M[0xB872] = (s >> 16) & 255;
    s = (s & 0xFFFFFF) + (side ? 0xFFDCD8 : 0x002328);
    setw(0xBD26, s & 0xFFFF); M[0xBD28] = (s >> 16) & 255;
    M[0xBD2B] = side ? 0x2B : 0x55;
    M[0xB86C] = 2;
    P.copy6({ hl: 0xB86D, de: 0xB89E });
    M[0xB89D] = 1;
    return {};
  });
  // enemy_start ($CB68): the enemy carrier at island A: its X ($BD81 and $B9A0) and Z ($BD86 and
  // $B9A3), and a random heading bit ($BD8B).
  def(0xCB68, 'enemy_start', r => {
    const at = 0xBC00 | ((r.a * 8) & 255);
    let q = P.recip({ h: M[at] });
    const s = 0xFFE890 + (q.c << 16 | q.de);
    setw(0xBD81, s & 0xFFFF); setw(0xB9A0, s & 0xFFFF);
    M[0xBD83] = (s >> 16) & 255; M[0xB9A2] = (s >> 16) & 255;
    q = P.recip({ h: M[lo(at, at + 1)] });
    setw(0xBD86, q.de); setw(0xB9A3, q.de);
    M[0xBD88] = q.c; M[0xB9A5] = q.c;
    M[0xBD8B] = P.random({}).a & 0x80;
    return {};
  });
  // new_island ($CBA4): B islands from IX: each not already working gets a random kind (1 to 3,
  // 2 or 3 when the low bits are 0) and the owner C, and full stores.
  def(0xCBA4, 'new_island', r => {
    let ix = r.ix;
    for (let b = r.b; b; b = (b - 1) & 255) {
      if (!(M[ix + 2] & 0x80)) {
        const l = P.random({}).a;
        let a = l & 3;
        if (!a) a = l < 0xAA ? 3 : 2;
        const v = ((a << 5) | r.c) & 255;
        M[ix + 2] = (M[ix + 2] & 0x18) | v;
        M[ix + 3] = (M[ix + 3] & 0x20) | 0x9F;
        M[ix + 4] = 0x9F;
        M[ix + 5] = 0xBF;
      }
      ix = (ix + r.de) & 0xFFFF;
    }
    return { ix };
  });
  // keep_state ($CBDF): setup keeps the starting state, $B800 to $BFFF, at $CFB6.
  def(0xCBDF, 'keep_state', () => {
    M.copyWithin(0xCFB6, 0xB800, 0xC000);
    // the bytes the interrupt writes, as the LDIR read them on its way (an interrupt can come
    // during the copy, which takes 43,000 T-states)
    for (const a of [0xB93B, 0xB93C, 0xB950, 0xB951, 0xB952, 0xB953, 0xB955]) M[0xCFB6 + a - 0xB800] = P.irqByte(a);
    return { hl: 0xC000, de: 0xD7B6, bc: 0 };
  });

  // fleet_turn ($CBEB): every third call, the next of the 16 supply ships ($BA80, 4 bytes
  // each): one sailing (bit 7, not waiting) moves on a step every fourth time; at its island it
  // unloads (unload); else it steers for its target island (or the carrier's) through the
  // neighbours in the table at $BC06/$BC07 (a random nibble), marking its course.
  def(0xCBEB, 'fleet_turn', () => {
    if ((M[0xB98D] = (M[0xB98D] - 1) & 255)) return {};
    M[0xB98D] = 3;
    const k = M[0xB8ED] = (M[0xB8ED] + 1) & 0x0F;
    const ix = 0xBA80 + k * 4;
    if (!(M[ix] & 0x80)) return {};
    if (M[ix] & 0x40) return {};
    const t = M[ix + 1] = (M[ix + 1] - 0x40) & 255;
    if (t & 0xC0) return {};
    const c0 = M[ix] & 0x1F;
    const b = M[ix + 1] & 0x20 ? M[0xBB3D] : M[ix + 1] & 0x1F;
    const diff = (b - c0) & 255;
    if (!diff) return unload(ix, c0);
    if (diff === 0xFF || diff === 1) { M[ix] = (M[ix] & 0xE0) | b; return {}; }
    let hl = 0xBC00 | ((c0 * 8 + 6 + (diff & 0x80 ? 0 : 1)) & 255);
    const r = P.random({}).a;
    let a = M[hl];
    if (r & 1) a = (a << 4) & 255;
    const step = sx(a) >> 4;
    const c = ((M[ix] & 0x1F) + step) & 255;
    if (c === b) { M[ix] = (M[ix] & 0xE0) | b; return {}; }
    M[ix] = (M[ix] & 0xE0) | c;
    hl = (hl & 0xFF00) | (((hl & 0xF8) + 2) & 255);
    const b1 = (M[hl] >> 1) & 1;
    hl = 0xBC00 | ((c * 8 + 2) & 255);
    const a2 = (((M[hl] >> 1) & 1) + b1 + 1) & 255;
    M[ix + 1] |= ((a2 >> 2) | (a2 << 6)) & 255;
    return {};
  });
  // unload ($CC9D): the ship at IX at its island: an island of ours fights it off or is taken
  // (by the island's kind, through the table at $CD04 and the routines after it); one of the
  // enemy's takes its load.
  const unload = (ix, c0) => {
    const c = (c0 * 4) & 255;
    const hl = 0xBC00 | ((c * 2 + 2) & 255);
    const iy = 0xBA00 + c;
    const a = M[hl];
    const r = { ix, iy, hl, a };
    if (!(a & 0x80)) return P.ship_idle(r);
    if (!(a & 1)) return P.ship_ours(r);
    const kind = (a >> 5) & 3;
    M[0xCCF5] = kind;
    return P.dispatch(Object.assign(r, { hl: 0xCD04, a: kind }));
  };
  // ship_idle ($CCDF): the ship's fight lost (bit 5), its load gone (bit 7 of byte 2), or it
  // waits a turn.
  def(0xCCDF, 'ship_idle', r => {
    const { ix, iy } = r;
    if (M[ix] & 0x20) return ship_lost(r);
    if (M[ix + 2] & 0x80) return ship_spent(r);
    M[ix] &= ~0x40;
    return r;
  });
  const ship_lost = r => { const { ix, iy } = r; M[iy + 1] &= 0x7F; M[iy] &= ~0x40; M[ix] |= 0x40; return {}; };
  const ship_spent = r => { const { ix, iy } = r; M[iy + 1] &= ~0x40; M[iy] &= ~0x20; M[ix] |= 0x40; return {}; };
  const ship_wait = r => { M[r.ix] |= 0x40; return {}; };
  // ship_ours ($CCF6): at one of our islands not yet working: as ship_idle, and when the island
  // was a mine or a factory (bit 1) and the ship is whole, its stores are taken (take_island).
  def(0xCCF6, 'ship_ours', r => {
    P.ship_idle(r);
    if (!(r.a & 2)) return {};
    if (M[r.ix] & 0x20) return {};
    return P.take_island(r);
  });
  // ship_kind0 ($CD0C) to ship_kind3 ($CD93): at an enemy island, by its kind: the ship fought
  // (bit 5) hands its load over or waits; whole, it delivers (deliver_stores) or sails home
  // empty (ship_home).
  def(0xCD0C, 'ship_kind0', r => {
    const { ix, iy } = r;
    if (M[ix] & 0x20) {
      if (!(M[iy] & 0x40)) return ship_wait(r);
      const big = (M[iy + 1] & 0x3F) >= 0x28;
      const a = M[iy + 2] & 0x7F;
      if (!big) { if (!a) return P.ship_idle(r); return P.ship_load(r); }
      if (!a) return P.ship_unload(r);
      const q = P.random({}).a < 0x28;
      if (q) P.ship_load(r); else P.ship_unload(r);
      M[iy] |= 0x40;
      return {};
    }
    if (M[ix + 2] & 0x80) return P.ship_feed(r);
    return P.ship_home(r);
  });
  def(0xCD4B, 'ship_kind1', r => {
    const { ix } = r;
    if (M[ix] & 0x20) return ship_lost(r);
    if (!(M[ix + 2] & 0x80)) return P.ship_home(r);
    return P.ship_feed(r);
  });
  def(0xCD5B, 'ship_kind2', r => {
    const { ix, iy } = r;
    if (M[ix] & 0x20) { if (!(M[iy] & 0x40)) return ship_wait(r); return P.ship_unload(r); }
    if (!(M[ix + 2] & 0x80)) return P.ship_home(r);
    return P.ship_feed(r);
  });
  // ship_unload ($CD70): the island's goods (byte 1) taken on as the ship's load.
  def(0xCD70, 'ship_unload', r => {
    const { ix, iy } = r;
    M[ix + 2] = (M[iy + 1] & 0x3F) | 0x80;
    M[iy + 1] &= 0xC0;
    M[iy] &= ~0x40; M[iy + 1] &= 0x7F;
    M[ix] &= ~0x20; M[ix] |= 0x40;
    return {};
  });
  def(0xCD93, 'ship_kind3', r => {
    const { ix, iy } = r;
    if (M[ix] & 0x20) { if (!(M[iy] & 0x40)) return ship_wait(r); return P.ship_load(r); }
    if (!(M[ix + 2] & 0x80)) return P.ship_home(r);
    return P.ship_feed(r);
  });
  // ship_load ($CDA9): the island's orders (bytes 2 and 3) become the ship's, and the ship sails.
  def(0xCDA9, 'ship_load', r => {
    const { ix, iy } = r;
    M[ix + 2] = M[iy + 2]; M[ix + 3] = M[iy + 3];
    M[iy + 2] = 0; M[iy + 3] = 0;
    M[iy] &= ~0x40; M[iy + 1] &= 0x7F;
    M[ix + 1] |= 0x20;
    M[ix] &= ~0x20; M[ix] &= ~0x40;
    return {};
  });
  // ship_feed ($CDD2): the ship's load added to the island's (up to 63; 20 up stops its need),
  // then emptied (ship_empty).
  def(0xCDD2, 'ship_feed', r => {
    const { ix, iy } = r;
    if (!(M[iy] & 0x20)) return ship_wait(r);
    const e = M[iy + 1];
    let c = (M[ix + 2] & 0x3F) + (e & 0x3F);
    if (c >= 0x40) c = 0x3F;
    M[iy + 1] = (e & 0x80) | c;
    if (c >= 0x14) M[iy] &= ~0x20;
    M[iy + 1] &= ~0x40;
    return P.ship_empty(r);
  });
  // ship_home ($CE03): an empty ship with orders (bit 5 of byte 1) hands them to the stocks
  // (ship_orders) and empties.
  def(0xCE03, 'ship_home', r => {
    if (!(M[r.ix + 1] & 0x20)) return {};
    return P.ship_orders(r);
  });
  // ship_orders ($CE08): the ship's three orders (byte 2's low five bits, byte 3's two nibbles
  // with bits 5 and 6 of byte 2 as their fifth) each taken off the stock's order count and onto
  // the enemy's stock (stock_in).
  def(0xCE08, 'ship_orders', r => {
    const { ix } = r;
    P.stock_in({ a: M[ix + 2] & 0x1F });
    P.stock_in({ a: ((M[ix + 3] >> 4) & 0x0F) | (M[ix + 2] & 0x20 ? 0x10 : 0) });
    P.stock_in({ a: (M[ix + 3] & 0x0F) | (M[ix + 2] & 0x40 ? 0x10 : 0) });
    return P.ship_empty(r);
  });
  // ship_empty ($CE34): the ship's load and orders cleared, and it waits to sail again.
  def(0xCE34, 'ship_empty', r => {
    const { ix } = r;
    M[ix + 2] = 0; M[ix + 3] = 0;
    M[ix + 1] &= ~0x20; M[ix + 1] |= 0x40;
    M[ix] |= 0x60; M[ix] &= 0x7F;
    return {};
  });
  // stock_in ($CE51): goods A (1 up): one off the order count ($B851) and, unless take_island has
  // put a RET at $CE5B, one on the stock ($B818, up to 99).
  def(0xCE51, 'stock_in', r => {
    const a = (r.a - 1) & 255;
    if (a & 0x80) return {};
    const at = P.add_a({ hl: 0xB851, a }).hl;
    M[at] = (M[at] - 1) & 255;
    if (M[0xCE5B] === 0xC9) return {};
    const hl = P.add_a({ hl: 0xB818, a }).hl;
    if (M[hl] < 0x63) M[hl]++;
    return {};
  });
  // take_island ($CE68): an island of ours taken: the ship's load or orders lost without
  // reaching the stocks ($CE5B a RET meanwhile).
  def(0xCE68, 'take_island', r => {
    M[0xCE5B] = M[0xCE82];
    if (M[r.ix + 2] & 0x80) P.ship_empty(r); else P.ship_orders(r);
    M[0xCE5B] = M[0xCE83];
    return {};
  });

  // network_turn ($CE84): Every fifth call a countdown ($B9B2, longer as $B9B0 falls) to the next of
  // the enemy's islands (bit 1 of byte 2) whose need for supplies (bit 5 at $BA00) is up: the need
  // cleared and the island's stock made full (byte 1's low six bits).
  def(0xCE84, 'network_turn', () => {
    if ((M[0xB9B4] = (M[0xB9B4] - 1) & 255)) return {};
    M[0xB9B4] = 5;
    if ((M[0xB9B2] = (M[0xB9B2] - 1) & 255)) return {};
    M[0xB9B2] = ((((0x1F - M[0xB9B0]) & 255) * 4) + 0x64) & 255;
    let a = M[0xB9B3], c = (a + 1) & 255;
    let l = (a * 4) & 255, e = ((a * 4 + 1) * 2) & 255;
    for (let b = 0x20; b; b--) {
      if (M[0xBC00 | e] & 2) {
        const hl = 0xBA00 | l;
        M[hl] &= ~0x40;
        if (M[hl] & 0x20) {
          M[hl] &= ~0x20;
          M[(hl + 1) & 0xFFFF] |= 0x3F;
          M[0xB9B3] = c & 0x1F;
          return {};
        }
      }
      l = (l + 4) & 0x7F;
      e = (e + 8) & 255;
      c = (c + 1) & 255;
    }
    return {};
  });
  // attack_turn ($CED4): the next of the 32 islands in turn ($B8EB): an enemy one (bit 1 clear)
  // with a ship asked for (bits 5 and 6 at $BA00) not yet sent (bits 6 and 7 of byte 1): the
  // nearest free ship (free_ship), else a supply ship (supply_ship) or an idle loaded one
  // (loaded_ship), is sent to it.
  def(0xCED4, 'attack_turn', () => {
    const d = M[0xB8EB] = (M[0xB8EB] + 1) & 0x1F;
    const c0 = (d * 4) & 255;
    if (M[0xBC00 | ((c0 * 2 + 2) & 255)] & 2) return {};
    const ix = 0xBA00 + c0;
    let a = M[ix] & 0x60;
    if (!a) return {};
    const c = (a * 2) & 255;
    a = (M[ix + 1] & 0xC0) ^ c;
    if (!a) return {};
    let attack = false;
    if (a & 0x80) {
      if (((a * 2) & 255) & 0x80) attack = !!(P.random({}).a & 1);
      else attack = true;
    }
    if (!attack) {
      const q = P.loaded_ship({ d, c: c0 });
      if (q.e === 0xFF) return {};
      M[ix + 1] |= 0x40;
      const hl = 0xBA00 | q.c;
      M[hl] &= ~0x40;
      M[(hl + 1) & 0xFFFF] = d | 0x40;
      return {};
    }
    let q = P.free_ship({ d, c: c0 });
    if (q.e === 0xFF) q = P.supply_ship({ d, c: q.c });
    if (q.e === 0xFF) q = P.loaded_ship({ d, c: q.c });
    if (q.e === 0xFF) return {};
    M[ix + 1] |= 0x80;
    const hl = 0xBA00 | q.c;
    M[hl] |= 0x80; M[hl] &= ~0x40; M[hl] |= 0x20;
    M[hl + 1] = d | 0x40;
    M[hl + 2] = 0; M[hl + 3] = 0;
    return {};
  });
  // free_ship ($CF47), supply_ship ($CF67), loaded_ship ($CF8A): of the 16 ships at $BA80, the
  // nearest to island D (by number) that is free (bit 7 clear), waiting with goods (bits 5 and
  // 6), or sailing loaded (bits 7 and 6 of byte 0 as $C0, bit 7 of byte 2): C its place, E the
  // distance or $FF for none.
  const nearest = (d, c, ok) => {
    let e = 0xFF;
    for (let k = 0; k < 0x10; k++) {
      const l = 0x80 + k * 4;
      if (!ok(0xBA00 | l)) continue;
      let a = ((M[0xBA00 | l] & 0x1F) - d) & 255;
      if (a & 0x80) a = (-a) & 255;
      if (a < e) { e = a; c = l; }
    }
    return { e, c };
  };
  def(0xCF47, 'free_ship', r => nearest(r.d, r.c, hl => !(M[hl] & 0x80)));
  def(0xCF67, 'supply_ship', r => nearest(r.d, r.c, hl => (M[hl] & 0x60) === 0x60));
  def(0xCF8A, 'loaded_ship', r => nearest(r.d, r.c, hl => (M[hl] & 0xE0) === 0xC0 && (M[hl + 2] & 0x80)));

  // range_frame ($D7B6): On screen $0F (the Walrus's view) with the vehicle in control in a state
  // ($1A) below 2, the sides of the view blacked out to the range ($B901's low four bits, up to 12)
  // and the brackets ($D82D, $D850) drawn at its edges.
  def(0xD7B6, 'range_frame', () => {
    if (M[0xB755] !== 0x0F) return {};
    const ix = w(0xB8F9);
    if (M[ix8(ix, 0x1A)] >= 2) return {};
    let a = M[0xB901] & 0x0F;
    if (!a) return {};
    if (a >= 0x0D) a = 0x0C;
    const c = a, gap = (0x18 - 2 * a) & 255;
    P.range_sides({ hl: 0x6900, c, de: gap, a: 0x0C, af_: 0x47 << 8 });
    P.range_sides({ hl: 0x6000, c, de: gap, a: 0x60, af_: 0 });
    const x = (a * 8 - 6) & 255;
    P.shape_from({ iy: 0xD82D, bc: x, bc_: 2 });
    return P.shape_from({ iy: 0xD850, bc: ((0x60 - x) + 0x5F) & 255, bc_: 2 });
  });
  // range_sides ($D81C): A rows of the 24-byte-wide buffer at HL: C bytes at each end set to the
  // value in A' (DE the gap between).
  def(0xD81C, 'range_sides', r => {
    const v = (r.af_ >> 8) & 255;
    let hl = r.hl;
    for (let n = r.a; n; n = (n - 1) & 255) {
      for (let b = 0; b < r.c; b++) M[hl++] = v;
      hl += r.de;
      for (let b = 0; b < r.c; b++) M[hl++] = v;
    }
    return { hl, a: 0 };
  });
  // pause_screen ($D8A5): the game stopped by its timer (screen $8807): the line at $DDD5 until
  // S is pressed ($B951), which starts it again ($B93E, $B936); after, the message at $DD01.
  def(0xD8A5, 'pause_screen', () => {
    if (M[0xB93E]) return P.message_hold({ hl: 0xDD01 });
    P.text_buffer2({ hl: 0xDDD5 });
    if (P.irqByte(0xB951) !== 0x53) return {};
    M[0xB93E] = 1; M[0xB936] = 1;
    return {};
  });
  // repair_turn ($D8C6): Every 50th call (bank 6): the superstructure ($BB00) or the turret ($BB02)
  // below 30 starts the warning's timer ($BB27); the laser's heat ($B8F0) falls by 1; and one system
  // is repaired: going round the eight from where the last left off ($B8CE for the states, $B8D0 for
  // their repair settings), the first under 100 with the setting 2 (high), else 1, else 0, gains 1 to
  // 3 by the repair systems' own state (bits 5 and 6 of $BB07), to at most 100.
  def(0xD8C6, 'repair_turn', () => {
    if ((M[0xD93A] = (M[0xD93A] - 1) & 255)) return {};
    M[0xD93A] = 0x32;
    if (M[0xBB00] < 0x1E || M[0xBB02] < 0x1E) P.timer_at({ hl: 0xBB27 });
    let a = (M[0xB8F0] - 1) & 255;
    if (a & 0x80) a = 0;
    M[0xB8F0] = a;
    let hl = w(0xB8CE), de = w(0xB8D0);
    for (let c = 2; c >= 0; c--) {
      for (let b = 8; b; b--) {
        if (M[de] === c && M[hl] < 0x64) {
          de = (de & 0xFF00) | ((((de + 1) & 255) | 8) & ~0x10);
          setw(0xB8D0, de);
          let n = (M[0xBB07] >> 5) & 3;
          if (n !== 3) n++;
          let v = (n + M[hl]) & 255;
          if (v >= 0x65) v = 0x64;
          M[hl] = v;
          hl = (hl & 0xFF00) | (((hl + 1) & 255) & ~8);
          setw(0xB8CE, hl);
          return {};
        }
        de = (de & 0xFF00) | ((((de + 1) & 255) | 8) & ~0x10);
        hl = (hl & 0xFF00) | (((hl + 1) & 255) & ~8);
      }
    }
    return {};
  });
  // steer ($D93B): each pass, unless a message holds ($B990): the vehicle in control steered by
  // the pointer's keys ($B72C, $B72F through sign) when the pointer is up, or by the controls'
  // movement ($B743) or its rudder ($18, or the carrier's $BB36/$BB39): the turn ($B72F, or
  // $B8FB for a Manta) and pitch ($B72C, a Manta's) moved within limits by kind (a Walrus's
  // tighter with $B97D). A drone ($10) in the carrier's sight is moved instead.
  def(0xD93B, 'steer', () => {
    if (M[0xB990]) return {};
    // plug-in point (once): the rudder and the pitch move once a step
    if (!P.plug.once('steer')) return {};
    const ix = w(0xB8F9);
    let d, e;
    const keys = () => {
      if (!(M[ix8(ix, 0x19)] & 0x10)) return false;
      if (M[0xB753] === 2) return false;
      d = P.sign({ a: M[0xB72C] }).a;
      e = P.sign({ a: M[0xB72F] }).a;
      return true;
    };
    if (M[0xA76E] & 1) { if (!keys()) return {}; } else {
      if (M[0xB755] === 0x0F && M[0xB9B9] === 0xFF) {
        const iy = w(0xB9CA);
        if ((M[iy] & 1) && M[ix8(iy, 0x0D)] === 0x10) return drone_move(iy);
      }
      let pointer = M[0xB753] === 2;
      if (!pointer) {
        let a = M[ix8(ix, 0x18)];
        if (M[ix8(ix, 0x0D)] === 1) a = M[0xBB39] | M[0xBB36];
        d = a;
        if (!a) { e = P.sign({ a: M[0xB72F] }).a; } else pointer = true;
      }
      if (pointer) {
        const de = w(0xB743);
        if (!de) { if (!keys()) return {}; } else { d = de >> 8; e = de & 255; }
      }
    }
    let bc = 0x1CE4;
    if (M[ix8(ix, 0x0D)] === 1 && M[0xB753] !== 2) bc = M[0xB97D] ? 0x06FA : 0x0EF2;
    const b = bc >> 8, c = bc & 255;
    const clamp = (at, x) => {
      const a = ((-x) + M[at]) & 255;
      if (a & 0x80) M[at] = a < c ? (c + 1) & 255 : a;
      else M[at] = a >= b ? b - 1 : a;
    };
    clamp(M[0xB753] === 2 ? 0xB8FB : 0xB72F, e);
    if (M[0xB753] < 2) return {};
    clamp(0xB72C, d);
    return {};
  });
  const drone_move = iy => {
    const bc = w(0xB743);
    let c = bc & 255;
    const a = (c & 1) << 7;
    c = ((c & 0x80) | (c >> 1)) & 255;
    const s = M[iy + 0x0A] + a;
    M[iy + 0x0A] = s & 255;
    M[iy + 0x0B] = (c + M[iy + 0x0B] + (s > 0xFF ? 1 : 0)) & 255;
    M[iy + 0x09] = ((-(bc >> 8)) + M[iy + 0x09]) & 255;
    return {};
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
