// The screens between sorties. The war reports ($7273-$79B4): GAINS AND LOSSES after a sortie,
// the INTELLIGENCE map, which names the enemy's installations found and types its report a
// character every second frame, and STATUS, a bar for each side's strength in each kind of
// target; each is drawn with the interrupts off (P.iff, which the page's clock reads) and then
// waits for fire. And the arming screen ($8AD1-$8D2F), where the stores are loaded.
(function (root) {
'use strict';
const G = root.ATGroups = root.ATGroups || {};

G.report = function (P) {
  const M = P.M, w = P.w, setw = P.setw;
  const HL = r => (r.hl !== undefined ? r.hl : ((r.h & 255) << 8 | (r.l & 255)));
  const npl = hl => P.npl(hl);
  P.iff = true;

  // report_screen ($791E): the screen cleared, white, a rule across row 1, and across row 22 too
  // unless carry is set
  P.def(0x791E, 'report_screen', function (r) {
    const cf = !!(r.cf || (r.f & 1));
    P.clear_screen({});
    P.print_text({ hl: 0x7A9B });
    P.set_print_position({ hl: 0x0100 });
    P.draw_rule({});
    if (cf) return { cf: true };
    P.set_print_position({ hl: 0x1600 });
    return P.draw_rule({});
  });
  // draw_rule ($793D): 42 of the rule's character $61
  P.def(0x793D, 'draw_rule', function (r) {
    for (let b = 0x2A; b > 0; b--) P.print_character({ a: 0x61 });
    return { b: 0 };
  });
  // divide_by_6 ($795B): B = A / 6, C = A mod 6
  P.def(0x795B, 'divide_by_6', function (r) {
    const a = r.a & 255;
    return { b: Math.floor(a / 6), c: a % 6, a: a % 6 };
  });
  // kind_symbol_text ($7966): HL = $7AA1 + 4 x A, the symbol of kind A
  P.def(0x7966, 'kind_symbol_text', function (r) {
    return { hl: (0x7AA1 + ((r.a * 4) & 255)) & 0xFFFF };
  });
  // divide_by_100 ($79A6): HL = HL / 100, DE = the remainder
  P.def(0x79A6, 'divide_by_100', function (r) {
    const hl = HL(r);
    return { hl: Math.floor(hl / 100), de: hl % 100, b: 0, c: 100 };
  });
  // print_two_digits ($7987): A in two places, a space before a digit below 10
  P.def(0x7987, 'print_two_digits', function (r) {
    const a = r.a & 255;
    if (a >= 10) return P.print_number_byte({ a, cf: false });
    P.print_character({ a: 0x20 });
    return P.print_character({ a: a + 0x30 });
  });
  // print_spaces ($799C): B spaces
  P.def(0x799C, 'print_spaces', function (r) {
    let b = r.b & 255;
    do { P.print_character({ a: 0x20 }); b = (b - 1) & 255; } while (b);
    return { b: 0 };
  });
  // print_kind_symbol ($78FB): the symbol of kind B in green (A = 0) or red, a space, then white
  P.def(0x78FB, 'print_kind_symbol', function (r) {
    P.print_text({ hl: (r.a & 255) ? 0x7A95 : 0x7A98 });
    P.print_text({ hl: P.kind_symbol_text({ a: r.b & 255 }).hl });
    P.print_character({ a: 0x20 });
    return P.print_text({ hl: 0x7A9E });
  });
  // next_report_row ($78F0): the report's position ($7CF6) a row down
  P.def(0x78F0, 'next_report_row', function (r) {
    const hl = (w(0x7CF6) + 0x100) & 0xFFFF;
    setw(0x7CF6, hl);
    return P.set_print_position({ hl });
  });
  // print_row_of_5 ($7384): five numbers from HL, each after its kind's symbol (C = 1 red)
  P.def(0x7384, 'print_row_of_5', function (r) {
    let hl = HL(r);
    for (let b = 0; b < 5; b++, hl = (hl + 1) & 0xFFFF) {
      P.print_kind_symbol({ a: r.c & 255, b });
      P.print_two_digits({ a: M[hl] });
      P.print_spaces({ b: 2 });
    }
    return { hl, b: 5 };
  });
  // print_pairs_of_5 ($73A1): five pairs from HL, a row each
  P.def(0x73A1, 'print_pairs_of_5', function (r) {
    let hl = HL(r);
    for (let b = 0; b < 5; b++) {
      P.print_kind_symbol({ a: r.c & 255, b });
      P.print_spaces({ b: 8 });
      P.print_two_digits({ a: M[hl] }); hl = (hl + 1) & 0xFFFF;
      P.print_spaces({ b: 10 });
      P.print_two_digits({ a: M[hl] }); hl = (hl + 1) & 0xFFFF;
      P.next_report_row({});
    }
    return { hl, b: 5 };
  });

  // wait_report_fire ($7972): 16 frames, then fire, with the click
  P.def(0x7972, 'wait_report_fire', function* (r) {
    for (let b = 0x10; b > 0; b--) yield { halt: true };
    for (;;) {
      yield { cp: 0x7977 };
      P.read_controls({});
      if (M[0xFF1B] & 1) break;
    }
    M[0xFF58] |= 2;
    return {};
  });

  // mission_report ($7273): GAINS AND LOSSES. The targets the ATF destroyed, the war's gains and
  // losses on each side, the interceptors shot down, the ATF's damage from the sum of its four
  // figures, and the performance, (the enemy's targets less the allies' lost, at least 0, plus a
  // quarter of the interceptors) x half the damage figures' sum, which adds 100 to 500 to the score
  P.def(0x7273, 'mission_report', function* (r) {
    yield { halt: true }; yield { halt: true };
    P.iff = false;
    P.swap_report_glyphs({});
    P.report_screen({ cf: true });
    P.print_text({ hl: 0x7AB9 });
    P.print_text({ hl: 0x7BA0 });
    P.set_print_position({ hl: 0x0302 }); P.print_row_of_5({ hl: 0x6680, c: 1 });
    P.set_print_position({ hl: 0x0402 }); P.print_row_of_5({ hl: 0x6685, c: 0 });
    setw(0x7CF6, 0x0C08); P.set_print_position({ hl: 0x0C08 }); P.print_pairs_of_5({ hl: 0x668A, c: 0 });
    setw(0x7CF6, 0x1308); P.set_print_position({ hl: 0x1308 }); P.print_pairs_of_5({ hl: 0x6694, c: 1 });
    P.set_print_position({ hl: 0x0609 });
    const kills = M[0xFF79];
    if (kills >= 0x64) { P.print_number_byte({ a: kills, cf: true }); P.print_character({ a: 0x20 }); }
    else P.print_two_digits({ a: kills });
    P.set_print_position({ hl: 0x0817 });
    const sum = M[0xFF28] + M[0xFF29] + M[0xFF2A] + M[0xFF2B];
    const damage = sum ? P.divide_by_100({ hl: sum }).hl + 1 : 0;
    P.print_text({ hl: 0x7C46 + (damage << 4) });
    P.set_print_position({ hl: 0x0917 });
    let a = 0;
    for (let k = 0; k < 5; k++) a = (a + M[0x6680 + k] - M[0x6685 + k]) & 255;
    if (a & 0x80) a = 0;
    a = (a + (M[0xFF79] >> 2)) & 255;
    let hl = ((sum >> 1) * a) & 0xFFFF;
    if (hl >= 0x0801) hl = 0x0800;
    const v = (hl >> 8) & 0x0E;
    P.print_text({ hl: 0x7CA6 + (v << 3) });
    setw(0xFF5B, w(0xFF5B) + 100 * ((v >> 1) + 1));
    P.swap_report_glyphs({});
    P.iff = true;
    return yield* P.wait_report_fire({});
  });

  // --- the intelligence map

  // identify_nearest ($77D3): the enemy object nearest the ATF not yet known (the last of equals),
  // marked known (bit 6); its kind in A, $FF for none
  P.def(0x77D3, 'identify_nearest', function (r) {
    setw(0x7834, 0xFFFF);
    for (let b = 0, ix = 0x6500; b < 0x40; b++, ix += 6) {
      if (!(M[ix] & 0x80) || (M[ix] & 0x40)) continue;
      const d = P.distance({ args: [w(ix + 1), w(0xFF10), w(ix + 3), w(0xFF0E)] }).hl;
      if (w(0x7834) < d) continue;
      setw(0x7836, ix); setw(0x7834, d);
    }
    if ((M[0x7834] & M[0x7835]) === 0xFF) return { a: 0xFF, zf: true };
    const hl = w(0x7836);
    M[hl] |= 0x40;
    return { a: M[hl] & 7, hl };
  });
  // identify_targets ($77B9): one, and a second when the friendly comms bases' total is 64 or more
  P.def(0x77B9, 'identify_targets', function (r) {
    M[0x77D2] = 0xFF;
    M[0x77D1] = P.identify_nearest({}).a;
    if (!(M[0xFF6A] & 0xC0)) return { a: 0, zf: true };
    M[0x77D2] = P.identify_nearest({}).a;
    return {};
  });
  // copy_installation_name ($7674): the name of kind A - 1, 10 characters, to DE
  P.def(0x7674, 'copy_installation_name', function (r) {
    const c = (((r.a - 1) & 255) * 10) & 255;
    let de = r.de !== undefined ? r.de : (r.d << 8 | r.e);
    for (let k = 0; k < 10; k++, de = (de + 1) & 0xFFFF) M[de] = M[0x7687 + c + k];
    return { hl: 0x7687 + c + 10, de, b: 0, c: 0 };
  });
  // clear_map_colours ($76D1): rows 2 to 18 white on blue
  P.def(0x76D1, 'clear_map_colours', function (r) {
    M.fill(0x4F, 0x5840, 0x5A60);
    return { hl: 0x5A5F, de: 0x5A60, b: 0, c: 0 };
  });
  // next_character_row ($76DF)
  const nextRow = hl => {
    hl = (hl + 0x20) & 0xFFFF;
    if (!(hl & 0xE0)) hl = (hl + 0x700) & 0xFFFF;
    return hl;
  };
  P.def(0x76DF, 'next_character_row', function (r) { return { hl: nextRow(HL(r)) }; });
  // map_byte_pixels ($76EC): a map byte's four cells, two pixels each, B the top line, C the second
  P.def(0x76EC, 'map_byte_pixels', function (r) {
    let a = r.a & 255, b = r.b & 255, c = r.c & 255;
    for (let k = 0; k < 4; k++, a >>= 2) {
      c = (c >> 2) | M[0x7717 + (a & 3)];
      b = (b >> 2) | M[0x771B + (a & 3)];
    }
    return { b, c, a: 0, hl: HL(r) };
  });
  const OP = { 0xB1: (m, c) => m | c, 0xA9: (m, c) => m ^ c, 0xA1: (m, c) => m & c };
  const op = (code, m, c) => OP[code](m, c);
  const attrOf = hl => 0x5800 + (((hl >> 11) & 3) << 8) + (hl & 255);
  const enterHeld = () => !(P.io.in(0xBFFE) & 1);

  // intelligence_map ($73CD): the installations to name; the world map, two pixels to a cell;
  // then, each pass, the enemy's objects plotted (the allies' every eighth pass, and coloured by
  // side while ENTER is held), the ATF's position, the key's symbols flashed, two frames, the
  // report's next character, until fire. The operands of the plotting's OR/XOR ($7508, $750E),
  // the ATF's OR/AND and NOP/CPL ($7585, $7582) and the colours ($752E, $7538) are rewritten as
  // it goes, as the game's own code is.
  P.def(0x73CD, 'intelligence_map', function* (r) {
    for (let k = 0; k < 4; k++) yield { halt: true };
    P.identify_targets({});
    P.iff = false;
    P.swap_report_glyphs({});
    P.report_screen({ cf: false });
    P.print_text({ hl: 0x7ADC });
    P.swap_report_glyphs({});
    P.iff = true;
    P.clear_map_colours({});
    let hl = 0x4440, ix = 0x5D00;
    for (let row = 0; row < 0x40; row++) {
      let p = hl;
      for (let k = 0; k < 0x20; k++, ix++, p = (p + 1) & 0xFFFF) {
        const o = P.map_byte_pixels({ a: M[ix], hl: p });
        M[p] = o.b;
        M[npl(p)] = o.c;
      }
      hl = npl(npl(hl));
    }
    let script = 0x7796;
    if (M[0x77D1] !== 0xFF) {
      P.copy_installation_name({ a: (M[0x77D1] + 1) & 255, de: 0x7728 });
      script = 0x771F;
      let a = 0;
      if (M[0x77D2] !== 0xFF) { P.copy_installation_name({ a: (M[0x77D2] + 1) & 255, de: 0x7763 }); a = 1; }
      M[0x775A] = a;
    }
    setw(0x76CB, script);
    M[0x7508] = M[0x750E] = M[0x7585] = 0xB1;
    M[0x7582] = 0;
    M[0x76CA] = 0;
    for (;;) {
      M[0x752E] = 0x64; M[0x7538] = 0x52;
      if (!enterHeld()) {
        M[0x752E] = 0x4F; M[0x7538] = 0x4F;
        P.clear_map_colours({});
        P.print_text({ hl: 0x7B2C });
        M[0x5AE5] = 0x47; M[0x5AEC] = 0x47; M[0x5AF1] = 0x47;
      } else {
        P.print_text({ hl: 0x7B43 });
        M[0x5AE5] = 0x64; M[0x5AEC] = 0x52; M[0x5AF1] = 0x5B;
      }
      for (let n = 0, ix = 0x6500; n < 0x40; n++, ix += 6) {
        const t = M[ix];
        if (t === 0xFF || t === 0xFE) continue;
        if (!(t & 0x80) && M[0x76CA]) continue;
        let p = 0x4440;
        const y = (0x7E - ((P.world_to_square({ hl: w(ix + 1) }).a * 2) & 255)) & 255;
        for (let k = y >> 3; k > 0; k--) p = nextRow(p);
        for (let k = y & 7; k > 0; k--) p = npl(p);
        const x = P.world_to_square({ hl: w(ix + 3) }).a;
        const c = 0xC0 >> (2 * (x & 3));
        p = (p + (x >> 2)) & 0xFFFF;
        M[p] = op(M[0x7508], M[p], c);
        p = npl(p);
        M[p] = op(M[0x750E], M[p], c);
        const at = attrOf(p);
        if (M[at] === 0x5B) continue;
        if (M[0x76CA] & 4) { if (M[ix] & 0x80) M[at] = M[0x7538]; }
        else if (!(M[ix] & 0x80)) M[at] = M[0x752E];
      }
      if (!M[0x76CA]) {
        let p = 0x4440;
        let b = (0x7E - ((P.world_to_square({ hl: w(0xFF10) }).a * 2) & 255)) & 255;
        do { p = npl(p); b = (b - 1) & 255; } while (b);
        const x = P.world_to_square({ hl: w(0xFF0E) }).a;
        let c = 0xF0 >> (x & 3);
        p = (p + (x >> 2)) & 0xFFFF;
        const top = p;
        if (M[0x7582] === 0x2F) c = (~c) & 255;
        for (let k = 0; k < 4; k++) { M[p] = op(M[0x7585], M[p], c); p = npl(p); }
        if (enterHeld()) M[attrOf(top)] = 0x5B;
      }
      M[0x53EC] ^= 0x18; M[0x54EC] ^= 0x18;
      if (!M[0x76CA]) {
        M[0x53E5] ^= 0x18; M[0x54E5] ^= 0x18;
        for (let k = 0; k < 4; k++) M[0x52F1 + (k << 8)] ^= 0x3C;
      }
      M[0x76CA] = (M[0x76CA] + 1) & 7;
      M[0x7508] = M[0x750E] = 0xA9;
      if (!M[0x76CA]) {
        if (M[0x7585] === 0xA1) { M[0x7585] = 0xB1; M[0x7582] = 0; }
        else { M[0x7585] = 0xA1; M[0x7582] = 0x2F; }
      }
      yield { halt: true }; yield { halt: true };
      if (M[0x76D0]) M[0x76D0]--;
      else {
        setw(0xF2DF, w(0x76CD));
        for (;;) {
          const a = M[w(0x76CB)];
          if (!a) break;
          if (a === 0x01) { P.next_report_character({}); continue; }
          if (a === 0x0A) M[0x76D0] = 0x0A;
          else if (a === 0x14 || a === 0x15) P.set_print_position({ hl: a << 8 });
          else if (a === 0x02) P.print_text({ hl: 0x76B9 });
          else { P.print_character({ a }); M[0xFF58] |= 2; }
          P.next_report_character({});
          setw(0x76CD, w(0xF2DF));
          break;
        }
      }
      P.read_controls({});
      if (M[0xFF1B] & 1) { M[0xFF58] |= 2; return {}; }
    }
  });
  // next_report_character ($7655)
  P.def(0x7655, 'next_report_character', function (r) {
    const hl = (w(0x76CB) + 1) & 0xFFFF;
    setw(0x76CB, hl);
    return { hl };
  });

  // status_report ($7838): WAR REPORT - STATUS, ten bars of 22 cells, six steps to a cell: each
  // kind's friendly then enemy strength from $FF64, (strength / 2 + 5) steps, none for 0
  P.def(0x7838, 'status_report', function* (r) {
    yield { halt: true }; yield { halt: true };
    P.iff = false;
    P.swap_report_glyphs({});
    P.report_screen({ cf: false });
    P.print_text({ hl: 0x7B56 });
    P.print_text({ hl: 0x7B7A });
    setw(0x7CF6, 0x0507);
    setw(0x7CF9, 0xFF64);
    M[0x7CF8] = 0;
    for (;;) {
      P.set_print_position({ hl: w(0x7CF6) });
      const n = M[0x7CF8];
      P.print_text({ hl: n & 1 ? 0x7A95 : 0x7A98 });
      P.print_text({ hl: P.kind_symbol_text({ a: n >> 1 }).hl });
      P.print_character({ a: 0x20 });
      P.print_character({ a: 0x69 });
      const s = M[w(0x7CF9)];
      const d = P.divide_by_6({ a: s ? (s >> 1) + 5 : 0 });
      let b = d.b;
      for (let k = 0; k < b; k++) P.print_character({ a: 0x68 });
      if (d.c) { b++; P.print_character({ a: d.c + 0x62 }); }
      let rest = (0x16 - b) & 255;
      for (; rest > 0; rest--) P.print_character({ a: 0x62 });
      P.print_character({ a: 0x6A });
      setw(0x7CF9, w(0x7CF9) + 1);
      let hl = (w(0x7CF6) + 0x100) & 0xFFFF;
      if (n & 1) hl = (hl + 0x100) & 0xFFFF;
      setw(0x7CF6, hl);
      M[0x7CF8] = n + 1;
      if (n + 1 >= 0x0A) break;
    }
    P.swap_report_glyphs({});
    P.iff = true;
    return yield* P.wait_report_fire({});
  });
  // --- the arming screen

  // free_weight ($8B49): 6,000 kg less 50 a cannon magazine, 125 an ASRAAM, 250 a Maverick and 100
  // a unit of fuel, kept at $8C8C and printed
  P.def(0x8B49, 'free_weight', function (r) {
    const load = (M[0xFF36] * 50 + M[0xFF37] * 125 + M[0xFF38] * 250 + M[0xFF21] * 100) & 0xFFFF;
    const hl = (6000 - load) & 0xFFFF;
    setw(0x8C8C, hl);
    P.print_text({ hl: 0x8DE6 });
    return P.print_number_word({ hl, cf: false });
  });
  // arming_controls ($8B97): up and down choose the store ($8C8B), with the click; right adds one
  // when its weight is free (up to 20), left takes one off; the chosen row highlighted
  P.def(0x8B97, 'arming_controls', function (r) {
    const a = P.read_controls({}).a;
    let click = false;
    if (a & 4) { M[0x8C8B] = (M[0x8C8B] + 1) & 3; click = true; }
    else if (a & 2) { M[0x8C8B] = (M[0x8C8B] - 1) & 3; click = true; }
    else if (a & 8) {
      const s = M[0x8C8B];
      if (s !== 3) {
        M[0x8BE8] = s; M[0x8BF0] = s;
        if (w(0x8C8C) >= w(0x8C8E + 2 * s)) {
          const at = (0xFF36 + ((M[0x8BE8] << 24) >> 24)) & 0xFFFF;
          if (M[at] !== 0x14) M[(0xFF36 + ((M[0x8BF0] << 24) >> 24)) & 0xFFFF] = M[at] + 1;
        }
      } else if (w(0x8C8C) >= 0x64 && M[0xFF21] !== 0x14) M[0xFF21]++;
    } else if (a & 0x10) {
      const s = M[0x8C8B];
      if (s !== 3) {
        M[0x8C21] = s; M[0x8C28] = s;
        const at = (0xFF36 + ((M[0x8C21] << 24) >> 24)) & 0xFFFF;
        if (M[at]) M[(0xFF36 + ((M[0x8C28] << 24) >> 24)) & 0xFFFF] = M[at] - 1;
      } else if (M[0xFF21]) M[0xFF21]--;
    }
    if (click) M[0xFF58] |= 2;
    let ix = 0x5842;
    const row = v => { for (let b = 0; b < 9; b++, ix++) { M[ix] = v; M[ix + 0x20] = v; } ix += 0x57; };
    const s = M[0x8C8B];
    for (let c = 0; c < s; c++) row(0x46);
    row(0x68);
    for (let c = 3 - s; c > 0; c--) row(0x46);
    return {};
  });
  // draw_store_bars ($8C94): a block for each magazine, missile or unit of fuel, two to a byte
  const storeBar = (hl, a) => {
    const col = c => { for (let k = 0; k < 8; k++) M[hl + (k << 8)] = c; };
    if (!a) { col(0); return; }
    col(0x0E); hl = (hl & 0xFF00) | ((hl + 1) & 255); a--;
    for (;;) {
      if (!a) { col(0); return; }
      if (a === 1) { col(0xE0); return; }
      col(0xEE); hl = (hl & 0xFF00) | ((hl + 1) & 255); a -= 2;
    }
  };
  P.def(0x8C94, 'draw_store_bars', function (r) {
    storeBar(0x404B, M[0xFF36]); storeBar(0x40AB, M[0xFF37]);
    storeBar(0x480B, M[0xFF38]); storeBar(0x486B, M[0xFF21]);
    return {};
  });
  // draw_bar_frames ($8CEC): the bars' rows coloured, and their frames
  P.def(0x8CEC, 'draw_bar_frames', function (r) {
    for (let x = 0; x < 0x0B; x++) for (let k = 0; k < 4; k++) M[0x586B + x + 0x60 * k] = 0x46;
    for (const hl0 of [0x416B, 0x41CB, 0x492B, 0x498B]) {
      let hl = hl0;
      const at = (v, u) => { M[hl] = v; M[hl + 0x100] = u; };
      at(0x0F, 0x08);
      for (let b = 0; b < 9; b++) { hl = (hl & 0xFF00) | ((hl + 1) & 255); at(0xFF, 0x88); }
      hl = (hl & 0xFF00) | ((hl + 1) & 255);
      at(0xF8, 0x88);
    }
    return {};
  });
  // arming ($8AD1): the sortie's resets, then the stores loaded a delay at a time, until fire;
  // with no fuel, NO FUEL and the alarm for 8 delays
  P.def(0x8AD1, 'arming', function* (r) {
    P.new_mission({});
    if (M[0xFF21] & 0x80) M[0xFF21] = 0;
    P.print_text({ hl: 0xB07C });
    M[0x8C8B] = 0;
    P.clear_view({ a: 0x42 });
    P.print_text({ hl: 0x8D63 });
    P.draw_bar_frames({});
    for (;;) {
      P.delay({});
      yield { cp: 0x8AF8, tstates: P.DELAY_T };
      P.free_weight({});
      P.arming_controls({});
      P.draw_store_bars({});
      P.switches({});
      yield* P.computer({});
      P.fuel_gauge({});
      if (!(M[0xFF1B] & 1)) continue;
      if (M[0xFF21]) break;
      P.print_text({ hl: 0x8DEC });
      M[0xFF58] |= 0x20;
      for (let b = 8; b > 0; b--) { P.delay({}); yield { tstates: P.DELAY_T }; }
      P.print_text({ hl: 0x8DC6 });
    }
    M[0xFF58] |= 2;
    P.clear_view({ a: 0 });
    P.colour_view({});
    setw(0xFF72, 0);
    M[0xFF75] = 1;
    return {};
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
