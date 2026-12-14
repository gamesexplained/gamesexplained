// Bank 0's work for the panel: the figures under the view (heading, x and z, one each frame in
// turn), what a click in the view does on each page, and the thing under the sight.
(function (root) {
'use strict';
const G = root.CCGroups = root.CCGroups || {};

G.bank0panel = function (P) {
  const M = P.M, w = P.w, setw = P.setw;
  const def = (a, name, f) => P.def(a, name, f, 0);
  const at = (ix, k) => (ix + k) & 0xFFFF;
  const abs8 = a => (a & 0x80 ? (-a) & 255 : a);
  const lowInc = (hl, k) => (hl & 0xFF00) | ((hl + k) & 255);

  // show_figure ($FA89): the text at HL put on the screen at DE (text_screen, with the pointer
  // off the screen meanwhile).
  const show = (hl, de) => P.call_no_pointer(0xACA6, { hl, de });
  // signed_digits ($FA59): HL as a sign and digits at $AD8C ("+" or "-" over the first digit).
  def(0xFA59, 'signed_digits', r => {
    let hl = r.hl & 0xFFFF, sign = 0x2B;
    if (hl & 0x8000) { hl = (-hl) & 0xFFFF; sign = 0x2D; }
    P.digits5({ hl, de: 0xAD8C });
    M[0xAD8C] = sign;
    return { hl: 0xAD8C, a: sign };
  });
  // figure_heading ($FA09): the heading of the vehicle in control (with the Manta's sight's own
  // turn, $BB4F, on its page $0A) in degrees (scale_1_4), three digits at $9D62.
  def(0xFA09, 'figure_heading', () => {
    const ix = w(0xB8F9);
    let hl = w(at(ix, 0x0A));
    if (M[0xB755] === 0x0A) hl = (hl + w(0xBB4F)) & 0xFFFF;
    P.digits5({ hl: P.scale_1_4({ hl }).hl, de: 0xAD86 });
    return show(0xAD88, 0x9D62);
  });
  // figure_x ($FA30) and figure_z ($FA45): the middle bytes of its x and z, signed, at $9062 and
  // $9086.
  def(0xFA30, 'figure_x', () => {
    const ix = w(0xB8F9);
    return show(P.signed_digits({ hl: w(at(ix, 2)) }).hl, 0x9062);
  });
  const figureZ = () => {
    const ix = w(0xB8F9);
    return show(P.signed_digits({ hl: w(at(ix, 7)) }).hl, 0x9086);
  };
  // figures ($FA3F): all three.
  def(0xFA3F, 'figures', () => { P.figure_heading({}); P.figure_x({}); return figureZ(); });
  // figures_turn ($F9EE): on the first page of a section, one figure each frame in sixteen: the
  // count at $B92F down to 0, 5 or 10.
  def(0xF9EE, 'figures_turn', () => {
    if (M[0xB754]) return {};
    const a = (M[0xB92F] - 1) & 0x0F;
    M[0xB92F] = a;
    if (!a) return P.figure_heading({});
    if (a === 5) return P.figure_x({});
    if (a === 10) return figureZ();
    return {};
  });

  // view_click ($EDE9): a click in the view, by section ($B753) and page ($B754). Which branch
  // a page other than the first takes hangs on the carry left by the test of the section against
  // 2: on the carrier's section (1) page 3 is the factory and the others the damage list's
  // repairs; elsewhere every page past the first is the vehicles' fitting page.
  def(0xEDE9, 'view_click', () => {
    const s = M[0xB753];
    if (!s) return {};
    if (s === 2) return mapClick();
    const pg = M[0xB754];
    if (pg === 1) return orderClick();
    if (s !== 1) return fitClick();
    if (pg === 3) return factoryClick();
    return repairClick();
  });
  // repairs (on the damage list): a click on a row (y $28-$67, eight rows) in one of three
  // columns (x $90-$9F, $A8-$B7, $C0-$CF) sets that system's repair priority ($BB08) to 2, 1 or 0.
  const repairClick = () => {
    if (M[0xB93A] !== 1) return {};
    const y = M[0xB732];
    if (y < 0x28 || y >= 0x68) return {};
    const c = ((y - 0x28) >> 3) & 7;
    const x = M[0xB731];
    let b;
    if (x < 0x90) return {};
    if (x < 0xA0) b = 2;
    else if (x < 0xA8) return {};
    else if (x < 0xB8) b = 1;
    else if (x < 0xC0 || x >= 0xD0) return {};
    else b = 0;
    M[0xBB08 + c] = b;
    return P.sfx_click({});
  };
  // orderClick: on the first page of the carrier's or a vehicle's section (one that is out), a
  // click on the map is a place to go: the pointer's place from the map's middle ($80, $40),
  // added to the map's corner ($B945, $B947) and scaled up by its zoom ($B944), each turned to
  // 24 bits (recip_hl) as the vehicle's next waypoint, its slot marked 1.
  const orderClick = () => {
    if (M[0xB753] !== 1) {
      M[0xB943] = ((M[0xB753] === 3 ? M[0xBB4D] : M[0xBB4E]) - 1) & 255;
      if (!P.vehicle_ready({}).cf) return {};
    }
    P.sfx_click({});
    const e = (M[0xB731] - 0x80) & 255, c = (-(M[0xB732] - 0x40)) & 255;
    const sx = v => (v & 0x80 ? 0xFF00 | v : v);
    let de = (w(0xB947) + sx(c)) & 0xFFFF, hl = (w(0xB945) + sx(e)) & 0xFFFF;
    for (let b = ((~M[0xB944]) & 7) + 1; b; b--) { hl = (hl << 1) & 0xFFFF; de = (de << 1) & 0xFFFF; }
    const put = (p, q) => {
      p = lowInc(p, 1); M[p] = q.de & 255;
      p = lowInc(p, 1); M[p] = q.de >> 8;
      p = lowInc(p, 1); M[p] = q.c & 255;
      return p;
    };
    const q1 = P.recip_hl({ hl });
    let p = P.vehicle_slots({}).hl;
    M[p] = 1;
    p = put(p, q1);
    put(p, P.recip_hl({ hl: de }));
    return {};
  };
  // fitClick: a vehicle section's fitting page: the arrows (x $28-$37 and $40-$4F, y $20-$2F) step
  // the fitting shown ($BB5B for a Manta, four; $BB5C for a Walrus, eight); x $58-$67 sends the
  // vehicle's fittings home; the fuel gauge (x $98-$9F) sets the fuel to take; the slots
  // (fitSlot) take the fitting shown.
  const fitClick = () => {
    if (M[0xB754] === 4) return {};
    const y = M[0xB732];
    if (y < 0x20) return {};
    if (y >= 0x42) return fitSlot();
    const x0 = M[0xB731];
    if (x0 >= 0x98 && x0 < 0xA0) return fuelClick(y);
    if (y >= 0x30) return fitSlot();
    const x = M[0xB731];
    const step = d => {
      P.sfx_click({});
      if (M[0xB753] === 4) M[0xBB5B] = (M[0xBB5B] + d) & 3;
      else M[0xBB5C] = (M[0xBB5C] + d) & 7;
      return {};
    };
    if (x < 0x28) return {};
    if (x < 0x38) return step(1);
    if (x < 0x40) return {};
    if (x < 0x50) return step(-1);
    if (x < 0x58) return {};
    if (x >= 0x68) return fitSlot();
    P.vehicles_home({ a: 0 });
    return P.sfx_click({});
  };
  // fuelClick ($F005): the fuel gauge: the height clicked ($41 less y) as the fuel wanted, when it
  // differs from what the vehicle's record ($B8D2 or $B8D5) holds: bank 6's $E368 moves it.
  const fuelClick = c => {
    if (c > 0x41) return {};
    const a = 0x41 - c;
    if (a === 0x21) return {};
    P.sfx_click({});
    const manta = M[0xB753] !== 3;
    const hl = P.add_a({ hl: manta ? 0xB8D5 : 0xB8D2, a: ((manta ? M[0xBB96] : M[0xBB95]) - 1) & 255 }).hl;
    const d = (a - M[hl]) & 255;
    if (!d) return {};
    return P.far(6, 0xE368, { a: d, c: a, hl });
  };
  // fitSlot ($EF1B): one of the vehicle's three slots (x $A0-$AF the middle one, 1; $B0-$BF the
  // first, 0; $C0-$CF the last, 2; y within the slot's box): when empty ($FF) it takes the
  // fitting shown, if the slot can carry it (a Walrus: fittings 1-4 in slot 1, 5-8 in slot 2; a
  // Manta: its weapons, 8 and 9, in any slot, its others in slot 0), the stores hold one, and
  // the load stays under the vehicle's limit ($4C for a Manta, $C9 for a Walrus). The slot's
  // address, the fitting and the new load are written into the code that finishes ($EFD2,
  // $EFD5, $EFD7); the new load is shown in a message.
  const fitSlot = () => {
    const x = M[0xB731];
    if (x < 0xA0) return {};
    let c, de;
    if (x < 0xB0) { c = 1; de = 0x6050; } else if (x < 0xC0) { c = 0; de = 0x4838; } else if (x >= 0xD0) return {};
    else { c = 2; de = 0x6050; }
    const y = M[0xB732];
    if (y < (de & 255) || y >= de >> 8) return {};
    const slot = P.add_a({ hl: w(0xB90E), a: c }).hl;
    setw(0xEFD2, slot);
    const manta = M[0xB753] === 4;
    if (!manta && !c) return {};
    P.sfx_click({});
    if (M[slot] !== 0xFF) return P.message({ hl: 0xDEA9 });
    let f = P.far(6, 0xE6D0, {}).a & 255;
    M[0xEFD5] = f;
    const b = c;
    let limit;
    if (manta) {
      limit = 0x4C;
      f = (f + 8) & 255;
      if (f < 0x0A && b) return P.message({ hl: 0xDEDB });
    } else {
      limit = 0xC9;
      if (((f - 1) & 7) < 4) { if (b !== 1) return P.message({ hl: 0xDED4 }); }
      else if (b !== 2) return P.message({ hl: 0xDECC });
    }
    const st = P.table_add({ hl: 0xBB7D, a: f }).hl;
    if (!M[st]) return P.message({ hl: 0xDEB3 });
    const load = lowInc(w(0xB90E), 3);
    const a = (M[lowInc(st, 1)] + M[load]) & 255;
    M[0xEFD7] = a;
    if (a >= limit) return P.message({ hl: 0xDEBA });
    M[load] = a;
    M[st] = (M[st] - 1) & 255;
    M[w(0xEFD2)] = M[0xEFD5];
    P.digits3({ a: M[0xEFD7], de: 0xEFFE });
    let hl = 0xEFFE, n = 7;
    M[0xB911] = 0x30;
    if (M[hl] === 0x30) { n--; hl++; if (M[hl] === 0x30) { n--; hl++; } }
    for (let k = 0; k < n; k++) M[0xAD7F + k] = M[hl + k];
    return P.message({ hl: 0xAD72 });
  };
  // mapClick ($F031): on the map's first page, a click sets the place the vehicle at $BB53 is to
  // go ($B967, two bytes each), unless it is within 4 of the other's.
  const mapClick = () => {
    if (M[0xB754] !== 1) return {};
    P.sfx_click({});
    const e = (-(M[0xB732] - 0x40)) & 255, d = (M[0xB731] - 0x80) & 255;
    const c = (M[0xBB53] - 1) & 255;
    const o = P.table_add({ hl: 0xB967, a: c ^ 1 }).hl;
    if (abs8((M[o] - e) & 255) < 4 && abs8((M[o + 1] - d) & 255) < 4) return P.message({ hl: 0xE2F3 });
    const p = P.table_add({ hl: 0xB967, a: c }).hl;
    M[p] = e; M[(p + 1) & 0xFFFF] = d;
    return {};
  };
  // factoryClick ($F079): the factory page, once the carrier has a factory ($B8DC 2 or more).
  // The grid's cells (x $28-$3F the first column, $88-$9F the second; ten rows from y $19) name
  // the items: with $B8DC 2, a click sets the item's priority ($B83E) by where in the cell it
  // fell; with 3, it picks the item ($B970), and the cell $13 (x below or from $94) moves its
  // count ($B82B) up or down; otherwise it makes one: the factory must be free ($B908 against
  // $BB3D) and the queue short ($B971), the stores' total under $FB, the item's parts there
  // ($B818; for the drones, bank 4's spares_count), and fewer than 99 made.
  const factoryClick = () => {
    const f = M[0xB8DC];
    if (f < 2) return {};
    const x = M[0xB731];
    let c = 0;
    if (x < 0x28) return {};
    if (x >= 0x40) { c = 0x0A; if (x < 0x88 || x >= 0xA0) return {}; }
    const y = (M[0xB732] - 0x19) & 0x1FF;
    if (y > 0xFF || y >= 0x50) return {};
    const a = ((y >> 3) & 0x0F) + c;
    if (a === 0x13) {
      if (f !== 3) return {};
      P.sfx_click({});
      const d = M[0xB731] >= 0x94 ? 0xFF : 1;
      const hl = P.add_a({ hl: 0xB82B, a: M[0xB970] }).hl;
      const v = (M[hl] + d) & 255;
      if (v & 0x80 || v >= 0x64) return {};
      M[hl] = v;
      return {};
    }
    P.sfx_click({});
    const item = a;
    if (f === 2) {
      const x2 = M[0xB731];
      const b = x2 < 0x30 ? 2 : x2 < 0x38 ? 1 : x2 < 0x40 ? 0 : x2 < 0x90 ? 2 : x2 < 0x98 ? 1 : 0;
      M[P.add_a({ hl: 0xB83E, a: item }).hl] = b;
      return {};
    }
    if (f === 3) { M[0xB970] = item; return {}; }
    if (M[0xB908] !== M[0xBB3D]) return P.message({ hl: 0xE07E });
    if (M[0xB971] >= 0x10) return P.message({ hl: 0xE088 });
    let sum = 0;
    for (let k = 0; k < 0x13; k++) sum = (sum + M[w(0xAA07 + 2 * k)]) & 255;
    if (sum >= 0xFB) return P.message({ hl: 0xE1FC });
    if ((item === 0x0E || item === 0x0F) && !P.far(4, 0xD86C, { a: item, c: item }).cf) return P.message({ hl: 0xE2C7 });
    const parts = P.add_a({ hl: 0xB818, a: item }).hl;
    if (!M[parts]) return P.message({ hl: 0xE05A });
    const made = P.table_get({ hl: 0xAA07, a: item }).hl;
    if (M[made] >= 0x63) return P.message({ hl: 0xE064 });
    M[made] = (M[made] + 1) & 255;
    M[parts] = (M[parts] - 1) & 255;
    return {};
  };

  // sight_pick ($C62C): the thing in the sight. The tree's things, nearest first, each one that
  // can be picked (not debris, shots, islands or guns, and a carrier only the enemy's; never the
  // vehicle in control) has its middle projected and its size ($FDC5 by kind, over its depth,
  // plus 8) tested against the sight's place ($B9BB, $B9BD): the first one within it ends the
  // search (the stack put back as on entry, $FE42), with A $FF and $B9BF the thing, $B9C1 its
  // kind. Zero flag when none was.
  def(0xC62C, 'sight_pick', () => {
    if (!M[0xB722]) return { zf: true, a: 0 };
    let found = false;
    const test = node => {
      const ix = w(lowInc(node, 4));
      setw(0xB9BF, ix);
      const kind = M[at(ix, 0x0D)];
      M[0xB9C1] = kind;
      if (kind === 8 || kind === 0x0D || kind === 0 || kind === 2) return;
      if (kind === 1 && !(M[at(ix, 0x19)] & 1)) return;
      if (w(0xB8F9) === ix) return;
      for (let k = 0; k < 6; k++) M[0x7800 + k] = M[at(ix, 0x0F + k)];
      const size = P.divide({ hl: P.table_get({ hl: 0xFDC5, a: kind }).hl, de: w(0x7804) }).hl;
      const r = (size + 8) & 0xFFFF;
      P.project_7800({ b: 1 });
      const away = v => { v &= 0xFFFF; return v & 0x8000 ? (-v) & 0xFFFF : v; };
      if (away(w(0x7800) - w(0xB9BB)) >= r) return;
      const dy = away(w(0x7802) - w(0xB9BD));
      if (dy >= r) return;
      found = true;
    };
    const visit = node => {
      const near = M[node + 2];
      if (near && visit(0x7900 | near)) return true;
      test(node);
      if (found) return true;
      const far = M[node + 3];
      return !!(far && visit(0x7900 | far));
    };
    visit(0x7900);
    return found ? { a: 0xFF, zf: false, cf: true } : { zf: true };
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
