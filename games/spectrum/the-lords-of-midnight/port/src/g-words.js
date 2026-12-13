// The sentences about places, directions, time and lords ($F848-$FA30, $FBD2-$FC69, $FD04): the
// names of squares and domains, "He stands at ..., looking ... to ...", the hours left, a lord's name
// and title, and the lords' records copied to and from the working copy at $FF60.
(function (root) {
'use strict';
const G = root.LOMGroups = root.LOMGroups || {};

G.words = function (P) {
  const M = P.M, def = P.def, w = P.w, setw = P.setw;

  // say_domain: " <Domain>", with "the" for the Moon, the Lost and the Targ (domains 7, 32, 57)
  def(0xF879, 'say_domain', () => {
    const a = M[0xFF17];
    if (a === 0x07 || a === 0x20 || a === 0x39) P.append({ a: 0 });
    P.append_capital();
    return P.append({ a: M[0xFF17] });
  });
  // say_place: the name of the square read last
  def(0xF848, 'say_place', () => {
    if (M[0xFF18] !== 0) {
      P.terrain_plural();
      if (M[0xFF45] === 0) P.append({ a: 0x53 });
      let a = M[0xFF15];
      if (a === 0x0E) a++;
      P.append_plural({ a: (a + 0x41) & 255 });
      P.say_inline({ at: 0xF8D3 });
      return P.say_domain();
    }
    let a = P.terrain_plural().a;
    if (a === 0x03) {                                         // a henge: <Domain>henge
      P.append_capital(); P.append({ a: M[0xFF17] });
      return P.append_joined({ a: 0x44 });
    }
    if (a === 0x09) {                                         // Lake <Domain>
      P.say_inline({ at: 0xF8A2 });
      return P.append({ a: M[0xFF17] });
    }
    if (a === 0x0A) {                                         // the Frozen Wastes
      P.say_inline({ at: 0xF8AB });
      return P.append_s();
    }
    if (a === 0x0E) { a++; M[0xFF45] = a; }
    const b = (a + 0x41) & 255;
    P.append({ a: 0 });
    P.append_capital();
    P.append_plural({ a: b });
    P.append({ a: 0x40 });
    return P.say_domain();
  });
  // say_direction: the direction $FF29, with a capital
  def(0xF94D, 'say_direction', () => {
    const t = 0xF96B + ((M[0xFF29] << 1) & 255);
    const d = M[t], e = M[t + 1];
    P.append_capital();
    P.append({ a: d });
    if (e === 0) return {};
    return P.append_joined({ a: e });
  });
  // say_stands: "He stands <at> <place>, looking <direction> [to <place>]."
  def(0xF8DC, 'say_stands', () => {
    P.say_inline({ at: 0xF8DF });
    M[0xFF13] = M[0xFF27]; M[0xFF14] = M[0xFF28];
    P.read_map();
    const b = M[0xFF17], c = M[0xFF18], d = M[0xFF15];
    P.append({ a: M[0xF93D + d] });
    P.say_place();
    P.append_comma();
    P.append({ a: 0x5B });
    P.say_direction();
    M[0xFF13] = M[0xFF4A]; M[0xFF14] = M[0xFF4B];
    P.read_map();
    if (M[0xFF17] !== b || M[0xFF18] !== c || M[0xFF15] !== d) {
      P.append({ a: 0x5C });
      P.say_place();
    }
    return P.append_stop();
  });
  // say_time: the time of day from the half hours left ($FF46)
  def(0xF97B, 'say_time', () => {
    let a = M[0xFF46];
    if (a < 1) { P.say_inline({ at: 0xF9C6 }); return {}; }
    const b = a & 1;
    a >>= 1;
    if (a === 8) { P.say_inline({ at: 0xF9CE }); return {}; }
    let c = a;
    if (b !== 0) { c = (c + 1) & 255; P.say_inline({ at: 0xF996 }); }
    M[0xFF45] = (c - 1) & 255;
    P.append({ a: (0x62 + c) & 255 });
    P.append_plural({ a: 0x62 });
    P.say_inline({ at: 0xF9AC });
    M[0xFF45] = M[0xFF45] === 0 ? 1 : 0;
    return P.append_plural({ a: 0x6D });
  });
  // find_ahead: from the place $FF27 in the direction $FF29, the next square ($FF4C) and the one he
  // looks at ($FF4A), the first that is not plains, at most three squares on
  def(0xF9D3, 'find_ahead', () => {
    M[0xFF13] = M[0xFF27]; M[0xFF14] = M[0xFF28];
    const t = 0xFA31 + ((M[0xFF29] << 1) & 255);
    M[0xFF4E] = M[t]; M[0xFF4F] = M[t + 1];
    M[0xFF52] = 0;
    for (;;) {
      M[0xFF13] = (M[0xFF13] + M[0xFF4E]) & 255;
      M[0xFF14] = (M[0xFF14] + M[0xFF4F]) & 255;
      if (M[0xFF52] === 0) { M[0xFF4C] = M[0xFF13]; M[0xFF4D] = M[0xFF14]; }
      P.read_map();
      if (M[0xFF15] !== 0x0F) break;
      M[0xFF52] = (M[0xFF52] + 1) & 255;
      if (M[0xFF52] === 3) break;
    }
    M[0xFF4A] = M[0xFF13]; M[0xFF4B] = M[0xFF14];
    return {};
  });

  // say_name: the lord's name ($FF64), with a capital
  def(0xFC2D, 'say_name', () => { P.append_capital(); return P.append({ a: M[0xFF64] }); });
  def(0xFC36, 'say_the', () => P.append({ a: 0 }));
  // say_name_the: "<Name> the <Title>", the title the word A
  def(0xFC3A, 'say_name_the', r => {
    P.say_name(); P.say_the(); P.append_capital();
    return P.append({ a: r.a });
  });
  // say_name_title: the name and title by the title kind ($FF65)
  def(0xFBD2, 'say_name_title', () => {
    const k = M[0xFF65];
    if (k === 0) return P.say_name_the({ a: 0x7E });
    if (k === 1) return P.say_name();
    if (k === 2) return P.say_name_the({ a: 0x7A });
    if (k === 3) return P.say_name_the({ a: 0x7B });
    if (k === 4) { P.say_name_the({ a: 0x7D }); return P.append_joined({ a: 0x79 }); }
    if (k === 5) return P.say_name_the({ a: 0x7C });
    if (k < 0x0A) { P.say_inline({ at: 0xFC1B }); return P.say_name(); }
    if (k === 0x0A) { P.say_the(); P.say_name(); P.append({ a: 0x40 }); return P.say_name(); }
    P.say_inline({ at: 0xFBF6 });
    return P.say_name();
  });

  // lord_address: lord $FF57's record ($6C00 + 32 n), and the working copy at $FF60
  const lordAddress = () => (0x6C00 + (M[0xFF57] << 5)) & 0xFFFF;
  def(0xFC48, 'lord_address', () => ({ a: M[0xFF57], hl: lordAddress(), de: 0xFF60 }));
  // load_lord: lord $FF57's record into the working copy
  def(0xFC61, 'load_lord', () => {
    const hl = lordAddress();
    for (let k = 0; k < 32; k++) M[0xFF60 + k] = M[(hl + k) & 0xFFFF];
    return {};
  });
  // store_lord: the working copy back over lord $FF57's record, when $FF57 is below 32
  def(0xFC5B, 'store_lord', () => {
    if (M[0xFF57] >= 0x20) return {};
    const de = lordAddress();
    for (let k = 0; k < 32; k++) M[(de + k) & 0xFFFF] = M[0xFF60 + k];
    return {};
  });
  // load_lord_here: the lord at entry $DBF3 of the list at the place ($DAEB)
  def(0xFD04, 'load_lord_here', () => {
    M[0xFF57] = M[0xDAEB + M[0xDBF3]];
    return P.load_lord();
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
