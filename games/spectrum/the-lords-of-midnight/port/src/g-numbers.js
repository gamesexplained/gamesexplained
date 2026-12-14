// The numbers and the army reports ($DFA8-$E296): a number of men written out in words ("one
// thousand two hundred and fifty"), a level from a pair of opposites ("utterly tired"), the think
// page's account of a lord's army and of his last battle.
(function (root) {
'use strict';
const G = root.LOMGroups = root.LOMGroups || {};

G.numbers = function (P) {
  const M = P.M, def = P.def;

  // divide: HL by A, a bit at a time over 16 bits, as the game's restoring division does it
  def(0xE179, 'divide', r => {
    const c = r.a & 255;
    let hl = r.hl & 0xFFFF, a = 0, cy = 0;
    for (let b = 16; b > 0; b--) {
      const t = hl * 2 + cy;
      hl = t & 0xFFFF; cy = t >> 16;
      a = ((a << 1) | cy) & 255;
      if (a < c) cy = 0; else { a = (a - c) & 255; cy = 1; }
    }
    hl = (hl * 2 + cy) & 0xFFFF;
    return { hl, a, b: 0, c };
  });
  def(0xE177, 'div10', r => P.divide({ hl: r.hl, a: 0x0A }));
  // split_digits: HL's five decimal digits, units first, at $FF58-$FF5C
  def(0xE18B, 'split_digits', r => {
    let hl = r.hl & 0xFFFF, o;
    for (let k = 0; k < 5; k++) { o = P.div10({ hl }); hl = o.hl; M[0xFF58 + k] = o.a; }
    return o;
  });
  // say_digit: the word for the digit A, one to nine (token 98 + A)
  def(0xE1DF, 'say_digit', r => P.append({ a: (r.a + 0x62) & 255 }));
  def(0xE1DE, 'say_units', r => P.say_digit({ a: r.c }));
  // say_teens: ten to nineteen for the unit C
  def(0xE1EB, 'say_teens', r => {
    const c = r.c & 255;
    P.append({ a: M[0xE20E + c] });
    if (((c - 3) & 0x80) !== 0) return {};                   // RET M after CP $03
    if (c === 8) { P.say_inline({ at: 0xE206 }); return {}; }
    return P.append_joined({ a: 0xB8 });
  });
  // the unit after a tens word, joined on with a hyphen
  const unitAfter = c => {
    if (c === 0) return {};
    P.say_inline({ at: 0xE1DA });
    return P.say_units({ c });
  };
  def(0xE1E4, 'say_twenty', r => { P.append({ a: 0xB9 }); return unitAfter(r.c & 255); });
  // say_two_digits: tens B and units C as words
  def(0xE1AA, 'say_two_digits', r => {
    const b = r.b & 255, c = r.c & 255;
    if (b === 0) return P.say_units({ c });
    if (b === 1) return P.say_teens({ c });
    if (b === 2) return P.say_twenty({ c });
    P.append({ a: M[0xE218 + ((b - 3) & 255)] });
    if (b !== 8) P.append_char({ a: 0x74 });
    P.append_char({ a: 0x79 });
    return unitAfter(c);
  });
  // say_number: HL in words, and the plural flag set for all but exactly one
  def(0xE21F, 'say_number', r => {
    P.split_digits({ hl: r.hl });
    M[0xFF45] = 1;
    const c = M[0xFF5B], b = M[0xFF5C], e = M[0xFF58], d = M[0xFF59];
    const h = (M[0xFF5A] + b + c) & 255, l = (e + d) & 255;
    const a = (l + h) & 255;
    if (a === 0) return P.append({ a: 0xBC });
    if (a === 1 && e === 1) M[0xFF45] = 0;
    if (h !== 0) {
      if (((b + c) & 255) !== 0) {
        P.say_two_digits({ b, c });
        P.append({ a: 0xBB });
      }
      if (M[0xFF5A] !== 0) {
        P.say_digit({ a: M[0xFF5A] });
        P.append({ a: 0xBA });
      }
      if (l === 0) return {};
      P.append({ a: 0x87 });
    }
    return P.say_two_digits({ c: M[0xFF58], b: M[0xFF59] });
  });
  // say_has_have: "have" after a plural, "has" after one
  def(0xE286, 'say_has_have', () => P.append({ a: M[0xFF45] !== 0 ? 0xBD : 0x8A }));

  // times5: the records count men in fives
  def(0xE0A3, 'times5', r => ({ hl: (r.hl * 5) & 0xFFFF }));
  def(0xE0B5, 'say_men', r => P.say_number({ hl: P.times5({ hl: r.hl }).hl }));
  // say_count: "none" for 0, or five times A
  def(0xE0A9, 'say_count', r => {
    if ((r.a & 255) === 0) return P.append({ a: 0xCC });
    return P.say_men({ hl: r.a & 255 });
  });
  def(0xE093, 'say_men_word', r => { P.append({ a: r.a }); return P.append_s(); });
  def(0xE08B, 'say_warriors', r => { P.say_men({ hl: r.a & 255 }); return P.say_men_word({ a: 0xC5 }); });
  def(0xE099, 'say_riders', r => { P.say_men({ hl: r.a & 255 }); return P.say_men_word({ a: 0xC4 }); });
  // say_level: a level 0-7 from a pair of opposites, C the low word and B the high
  def(0xE0BB, 'say_level', r => {
    const a = r.a & 255;
    let b = r.b & 255;
    if (a < 5) b = r.c & 255;
    let c = 0xD1;
    if (a === 0 || a === 7) {
      // utterly
    } else if (a === 1 || a === 6) c += 1;
    else if (a === 3) c += 3;
    else if (a === 4) c += 2;
    else c = -1;
    if (c >= 0) P.append({ a: c });
    return P.append({ a: b });
  });
  // say_energy: energy / 16 as a level, tired to invigorated, and "and cannot continue" at 0
  def(0xE0E7, 'say_energy', r => {
    const a = r.a & 255;
    P.say_level({ a: a >> 4, b: 0xD6, c: 0xD5 });
    if (a !== 0) return {};
    P.say_inline({ at: 0xE0FE });
    return {};
  });
  // say_army: "<name> commands <n> warriors and <n> riders." and how tired each kind is
  def(0xE103, 'say_army', () => {
    P.say_name_title();
    P.append({ a: 0xD7 });
    P.append_s();
    let d = 0, e = 0x87;
    if (M[0xFF68] !== 0) d += 1;
    if (M[0xFF6A] !== 0) d += 2;
    if (d !== 0 && d !== 3) e = 0xCE;
    P.say_warriors({ a: M[0xFF6A] });
    P.append({ a: e });
    P.say_riders({ a: M[0xFF68] });
    P.append_stop();
    if (d === 0) return {};
    if (d !== 1) {
      P.say_inline({ at: 0xE150 });
      P.say_energy({ a: M[0xFF6B] });
      P.append_stop();
    }
    if (d === 2) return {};
    P.say_inline({ at: 0xE167 });
    P.say_energy({ a: M[0xFF69] });
    return P.append_stop();
  });
  // battle_report: "In the battle of <domain>, ..." with what he lost, slew and who won
  def(0xDFA8, 'battle_report', () => {
    P.say_inline({ at: 0xDFAB });
    M[0xFF17] = M[0xFF6C];
    P.say_domain();
    P.append_comma();
    let b = 0;
    if (M[0xFF68] === 0 && M[0xFF6D] === 0) b += 1;
    if (M[0xFF6A] === 0 && M[0xFF6E] === 0) b += 2;
    M[0xDBFB] = b;
    if (b !== 3) {
      P.say_name();
      P.append({ a: 0x07 });
      if (M[0xDBFB] !== 1) {
        P.say_riders({ a: M[0xFF6D] });
        if (M[0xDBFB] !== 2) P.append({ a: 0x87 });
      }
      if (M[0xDBFB] !== 2) P.say_warriors({ a: M[0xFF6E] });
      P.append_stop();
    }
    P.say_name();
    P.say_inline({ at: 0xE019 });
    P.say_count({ a: M[0xFF6F] });
    P.say_inline({ at: 0xE025 });
    const s = M[0xDBFB];
    if (s !== 3) {
      if (s !== 1) {
        P.say_inline({ at: 0xE03A });
        P.say_count({ a: M[0xFF70] });
        P.append_stop();
      }
      if (M[0xDBFB] !== 2) {
        P.say_inline({ at: 0xE054 });
        P.say_count({ a: M[0xFF71] });
        P.append_stop();
      }
    }
    if (M[0xFF72] !== 0) {
      P.say_inline({ at: 0xE06E });
      P.append({ a: M[0xFF72] });
      return P.append_exclamation();
    }
    P.say_inline({ at: 0xE081 });
    return {};
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
