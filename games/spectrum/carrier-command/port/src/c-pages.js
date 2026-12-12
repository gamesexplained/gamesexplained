// The panel's sections and pages: choosing one, drawing its boxes and gauges, and the vehicle
// buttons each page offers ($90F4-$952C).
(function (root) {
'use strict';
const G = root.CCGroups = root.CCGroups || {};

G.pages = function (P) {
  const M = P.M, w = P.w, setw = P.setw;
  const inc8 = (hl, d) => (hl & 0xFF00) | ((hl + d) & 255);

  // section_icon ($90F4): icons 8 to 12 choose the section ($B753, 0 to 4). The view's colours
  // made cyan, the left column's frames redrawn with the new section's icon lit, the right
  // column's frames and its five icons (from the table at $9144, ten bytes a section), then the
  // page the section was last on ($B7C7 for the first, made 2 again each time; $B8D8 up for the
  // others).
  P.def(0x90F4, 'section_icon', r => {
    let a = (r.a - 8) & 255;
    if (a === M[0xB753]) return { zf: true };
    if (!a) M[0xB7C7] = 2;
    P.view_cyan({});
    P.icon_frame({ hl: 0x5821, b: 5 });
    M[0xB753] = a;
    P.icon_light({ a: (a + 8) & 255 });
    P.icon_frame({ hl: 0x583D, b: 5 });
    a = M[0xB753];
    P.draw_icons_right({ hl: 0x9144 + ((a * 10) & 255) });
    const hl = a ? P.add_a({ hl: 0xB8D7, a }).hl : 0xB7C7;
    return P.page_icon({ a: M[hl] });
  });
  // page_icon ($9176): page A of the section ($B754), its icon ($0D up) lit. The pair's number,
  // section times five plus page ($B755), picks what is drawn; nothing when it is the one showing.
  // The first five (the carrier's own pages) show the 3D view: one of three states cleared, the
  // sound icon ($11) lit or not as $B949 (sound on) says, the icon list $8533, bank 6's frame ($EA4E). The
  // others draw their boxes from the table at $9209, then the vehicle buttons, the gauges, the
  // page's extras, and the page's own routine from the table at $9231.
  P.def(0x9176, 'page_icon', r => {
    M[0xB754] = r.a;
    P.icon_light({ a: (r.a + 0x0D) & 255 });
    const a = (M[0xB753] * 5 + M[0xB754]) & 255;
    if (a === M[0xB755]) return { zf: true };
    M[0xB755] = a;
    if (a < 5) {
      if (a === 2) M[0xB93E] = 0; else if (a > 2) M[0xB763] = 0; else M[0xB954] = 0;
      if (M[0xB949]) P.icon_light({ a: 0x11 }); else P.icon_unlight({ a: 0x11 });
      setw(0xB93F, 0x8533);
      P.far(6, 0xEA4E, {});
      P.view_out({});
      return P.clear_view({});
    }
    P.far(6, 0xEA4E, {});
    M.fill(0, 0x7900, 0x7A00);
    const k = (a - 5) & 255;
    const q = P.draw_boxes({ hl: P.table_get({ hl: 0x9209, a: k }).hl });
    setw(0xB93F, w(q.hl));
    P.vehicle_buttons({});
    P.page_gauge({});
    P.page_extras({});
    P.view_out({});
    P.dispatch({ hl: 0x9231, a: k });
    return P.clear_view({});
  });
  // The pages' own routines ($9259-$92E0), by the table at $9231.
  P.def(0x9208, 'page_none', () => ({}));
  P.def(0x9259, 'page_carrier_weapons', () => {
    P.take_control_carrier();
    P.jump(0xFA3F, {});
    return P.weapon_lights({ a: M[0xBD39] >> 2 });
  });
  P.def(0x926B, 'page_926B', () => P.icon_light({ a: (M[0xBB5D] + 0x36) & 255 }));
  P.def(0x9273, 'page_9273', () => {
    if (M[0xB93A] === 1) return P.icon_light({ a: 0x29 });
    return P.jump(0x98DB, { a: (M[0xB939] + 0x20) & 255 });
  });
  P.def(0x9286, 'page_9286', () => P.jump(0x9D62, { a: (M[0xB8DC] + 0x38) & 255 }));
  P.def(0x928E, 'page_928E', () => {
    P.take_control_carrier();
    P.jump(0xFA3F, {});
    const a = (M[0xBD39] >> 2) & 3;
    if (!a) return { zf: true };
    return P.icon_light({ a: a + 0x3C });
  });
  P.def(0x92A5, 'page_92A5', () => P.jump(0x9B10, { a: (M[0xBB53] + 0x2D) & 255 }));
  for (const [a, from, carrier] of [[0x92AD, 0xBB6F], [0x92B3, 0xBB4D], [0x92B9, 0xBB95], [0x92BF, 0xBB52, 0x8000],
    [0x92CE, 0xBB76], [0x92D4, 0xBB4E], [0x92DA, 0xBB96], [0x92E0, 0xBB51, 0]]) {
    P.def(a, 'page_' + a.toString(16).toUpperCase(), () => {
      if (carrier !== undefined) { P.take_control_carrier(); setw(0xB904, carrier); }
      return P.vehicle_button({ a: M[from] });
    });
  }
  // vehicle_buttons ($92EF): On the Walrus's and Manta's pages (sections 3 and 4 on every page but 4,
  // and section 2 on its page 1, the radar page), the numbered buttons' outlines ORed into the buffer
  // from $72F0: three buttons, or two for section 2.
  P.def(0x92EF, 'vehicle_buttons', () => {
    const s = M[0xB753];
    if (s < 2) return { cf: true };
    let c = 3;
    if (s === 2) { if (M[0xB754] !== 1) return { zf: false }; c = 2; } else if (M[0xB754] === 4) return { zf: true };
    let hl = 0x6124, de = 0x72F0;
    for (; c; c--) {
      let at = hl;
      for (let b = 5; b; b--) { M[at] |= M[de]; de = inc8(de, 1); at = (at + 0x100) & 0xFFFF; }
      hl = inc8(hl, 3);
    }
    return { hl, de, b: 0, c: 0 };
  });
  // take_control_carrier ($931C): the vehicle under control let go, and the carrier ($BD20) taken.
  P.def(0x931C, 'take_control_carrier', () => {
    P.release_control();
    setw(0xB8F9, 0xBD20);
    M[0xBB4C] = 1;
    return { a: 1, hl: 0xBD20 };
  });
  // release_control ($932B): when a vehicle is under control ($BB4C), let go; one that is moving
  // (its byte $0D not 1; $0A, or its byte $1A set) loses bit 1 of its first byte.
  P.def(0x932B, 'release_control', () => {
    if (!M[0xBB4C]) return { zf: true };
    M[0xBB4C] = 0;
    const ix = w(0xB8F9), a = M[(ix + 0x0D) & 0xFFFF];
    if (a === 1) return { zf: true };
    if (a !== 0x0A && !M[(ix + 0x1A) & 0xFFFF]) return { zf: true };
    M[ix] &= ~2;
    return { ix };
  });
  // page_gauge ($934C): on pages $11 and $16 (the Walrus's and Manta's fuel), a gauge: a scale
  // line, the vehicle's name ($AD31 Walrus, $AD2F Manta) drawn into the buffer, and a bar eight
  // bytes long of the fuel ($BB34, $BB35) times 0.66: whole bytes $FF, one part byte, the rest the
  // dither $55, three rows deep.
  P.def(0x934C, 'page_gauge', () => {
    const page = M[0xB755];
    if (page !== 0x11 && page !== 0x16) return { zf: false };
    let hl = 0x60B3;
    for (let b = 8; b; b--) { M[hl] = 0x88; M[hl + 0x100] = 0x88; hl = inc8(hl, 1); }
    M[hl] = 0x80; M[hl + 0x100] = 0x80;
    M[0xA6A9] = 0x10;
    const walrus = M[0xB753] === 3;
    const d = walrus ? M[0xBB34] : M[0xBB35];
    P.text_screen({ hl: walrus ? 0xAD31 : 0xAD2F, de: 0xA291 });
    M[0xA6A9] = 0;
    const a = ((d >> 1) + (d >> 3) + (d >> 5) - (d >> 6)) & 255;
    hl = 0x63B3;
    const bar = (v, n) => { for (; n; n--) { M[hl] = v; M[hl + 0x100] = v; M[hl + 0x200] = v; hl = inc8(hl, 1); } };
    let e = (a >> 3) & 7;
    if (e) bar(0xFF, e);
    if (a & 7) { bar(((0xFF00 >> (a & 7)) & 255) | 0x55, 1); e++; }
    if (8 - e) bar(0x55, 8 - e);
    return { hl };
  });
  // page_extras ($93D6): the first two pages of each section: more boxes (the table at $940A,
  // four a page), the labels from $B6CA in the buffer for the carrier's sections, then the page's
  // routine from the table at $941A.
  P.def(0x93D6, 'page_extras', () => {
    if (M[0xB754] >= 2) return { cf: false };
    const a = (M[0xB754] * 4 + M[0xB753] - 1) & 255;
    P.draw_boxes({ hl: P.table_get({ hl: 0x940A, a }).hl });
    if (a < 4) {
      M[0xA6A9] = 0x10;
      P.text_list_screen({ hl: 0xB6CA });
      M[0xA6A9] = 0;
    }
    return P.dispatch({ hl: 0x941A, a });
  });
  // The extras' routines ($9473-$94D3): scales and marks ORed into the buffer, and the number of
  // the screen's pointer zones ($B90B).
  const zones = a => { M[0xB90B] = a; return { a }; };
  P.def(0x9473, 'extras_9473', () => {
    let hl = 0x6823;
    for (let c = 5; c; c--) { for (let b = 5; b; b--) { M[hl] = 0x47; hl = inc8(hl, 1); } hl = (hl + 0x1B) & 0xFFFF; }
    P.extras_94E6();
    P.column({ hl: 0x82B8 });
    return zones(0x0B);
  });
  P.def(0x9496, 'extras_9496', () => zones(0));
  P.def(0x9499, 'extras_9499', () => {
    P.ticks({ hl: 0x633A });
    P.column({ hl: 0x7E00 });
    return zones(4);
  });
  P.def(0x94A9, 'extras_94A9', () => { P.extras_94EC(); return zones(3); });
  P.def(0x94B0, 'extras_94B0', () => {
    P.extras_94E6();
    P.column({ hl: 0x6AEC });
    return zones(0x13);
  });
  P.def(0x94BD, 'extras_94BD', () => {
    P.ticks({ hl: 0x6339 });
    P.column_at({ hl: 0x6AEE, de: 0x6359 });
    P.extras_94D3();
    return zones(0x60);
  });
  P.def(0x94D3, 'extras_94D3', () => {
    P.ticks({ hl: 0x633B });
    P.column_at({ hl: 0x6ACE, de: 0x653B });
    return zones(0x40);
  });
  P.def(0x94E6, 'extras_94E6', () => { P.ticks({ hl: 0x6336 }); return P.extras_94EC(); });
  P.def(0x94EC, 'extras_94EC', () => {
    P.ticks({ hl: 0x633A });
    P.ticks({ hl: 0x6338 });
    P.column({ hl: 0x6ACC });
    return P.column({ hl: 0x7E1A });
  });
  // ticks ($9503): a scale down the buffer from HL: four marks of 3 with a 1 halfway between,
  // four rows apart, and a 7 at the end.
  P.def(0x9503, 'ticks', r => {
    let hl = r.hl;
    const down = n => { for (; n; n--) hl = P.next_row({ hl }).hl; };
    for (let c = 4; c; c--) { M[hl] = 3; down(4); M[hl] = 1; down(4); }
    M[hl] = 7;
    return { hl, b: 0, c: 0 };
  });
  // column ($951D): a picture one byte wide ORed down the buffer: its place (a word), its height,
  // then its bytes, at HL; column_at ($9521) the height and bytes at HL, the place in DE.
  const column = (src, dest) => {
    let b = M[src], hl = dest, de = src;
    do {
      de = inc8(de, 1);
      M[hl] |= M[de];
      hl = P.next_row({ hl }).hl;
      b = (b - 1) & 255;
    } while (b);
    return { hl, de, b: 0 };
  };
  P.def(0x951D, 'column', r => column(inc8(r.hl, 2), M[r.hl] | M[inc8(r.hl, 1)] << 8));
  P.def(0x9521, 'column_at', r => column(r.hl, r.de));
};
})(typeof window !== 'undefined' ? window : globalThis);
