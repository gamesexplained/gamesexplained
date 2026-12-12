// Mindfighter's parser ($778B-$798F): the typed line cut into phrases at a conjunction or a stop,
// each phrase's words looked up by their first five letters in the story's vocabulary ($9617) and
// sorted into the sentence's flags: the verb ($8CB4), the first noun and its adjective ($8CB5,
// $8CB6), the adverb ($8CB7), the preposition ($8CBE), the second noun and its adjective ($8CBF,
// $8CC0), and the noun "IT" stands for ($8CC1, $8CC2). F(-2) holds what the phrase has found so
// far: bit 0 the words are those between quotes, 1 a verb, 2 a noun, 3 both nouns, 5 an adverb, 7
// an adjective for the noun being filled. $8BC6 is where the next phrase starts, $8BC8 the
// quoted words (PARSE).
(function (root) {
'use strict';
const G = root.MFGroups = root.MFGroups || {};

G.parse = function (P) {
  const M = P.M, w = P.w, setw = P.setw;
  const X = n => (0x8C93 + n) & 0xFFFF;
  const bit = (a, n) => (M[a] >> n) & 1;
  const set = (a, n) => { M[a] |= 1 << n; };
  const res = (a, n) => { M[a] &= ~(1 << n) & 255; };
  // $7975: past the spaces; $797D: a letter or a digit
  const skip = hl => { while (M[hl] === 0x20) hl = (hl + 1) & 0xFFFF; return hl; };
  P.ALNUM = a => (a >= 0x30 && a < 0x3A) || (a >= 0x41 && a < 0x5B);

  // $778B: the next phrase parsed, from the line typed (a new one when the last has run out);
  // true (the game's carry) when nothing was understood or the time ran out. sp is the stack
  // pointer at $778B: an icon's sentence leaves the line from three calls below it (P.iconSp).
  P.PARSE_LINE = function* (sp) {
    for (;;) {
      let z = true, hl = 0;
      if (bit(X(-1), 2)) { hl = w(0x8BC6); z = M[hl] === 0x0D; }
      if (z) {
        P.iconSp = (sp - 6) & 0xFFFF;              // PUSH AF, CALL $7E8F, then $7FB2's CALL $87A4
        const r = yield* P.INPUT_LINE();
        if (!r.entered) { res(X(-1), 2); return true; }
        hl = r.hl;
      }
      setw(0x8BC6, hl);
      setw(0x8BC8, 0);
      const r = yield* P.PARSE_FROM(hl, 0, z);
      if (r !== 'again') return r;
    }
  };
  // $777F's way in, for the quoted words: d 1
  P.PARSE = function* (d) {
    for (;;) {
      const r = yield* P.PARSE_FROM(w(0x8BC8), d, true);
      if (r !== 'again') return r;
      return yield* P.PARSE_LINE((P.isp() - 4) & 0xFFFF);   // $72C2's PUSH BC and CALL $777F
    }
  };
  // $77A9: the phrase at hl; a new line (z) forgets the verb and adverb, a phrase after "AND"
  // keeps them. Gives true, false, or 'again' when the line ran out with a phrase still owed
  P.PARSE_FROM = function* (hl, d, z) {
    M[X(-2)] = d;
    if (z) { M[0x8CB4] = 0xFF; M[0x8CB7] = 0xFF; }
    setw(0x8CB5, 0xFFFF);
    setw(0x8CBE, 0xFFFF);
    M[0x8CC0] = 0xFF;
    const fail = () => { res(X(-1), 2); return true; };
    // $77C9: to the first word
    for (;;) {
      hl = skip(hl);
      const a = M[hl];
      if (a === 0x22) return fail();
      if (P.ALNUM(a)) break;
      if (a === 0x0D) {
        if (!bit(X(-1), 2)) return fail();
        res(X(-1), 2);
        return 'again';
      }
      hl = (hl + 1) & 0xFFFF;
    }
    let L = 0x77EC;
    for (;;) {
      switch (L) {
        case 0x77EC: {
          const r = P.WORD(hl);
          hl = r.hl;
          if (r.a) { L = P.CLASSIFY(r.a, r.type); break; }
          L = 0x77F3; break;
        }
        case 0x77F3: {
          const a = M[hl];
          if (P.ALNUM(a)) { L = 0x77EC; break; }
          if (a !== 0x22 || bit(X(-2), 0)) { L = 0x781D; break; }
          if (w(0x8BC8)) return fail();
          hl = (hl + 1) & 0xFFFF;
          setw(0x8BC8, hl);
          for (;;) {
            const c = M[hl];
            if (c === 0x0D) return fail();
            hl = (hl + 1) & 0xFFFF;
            if (c === 0x22) break;
          }
          hl = skip(hl);
          L = 0x77F3; break;
        }
        case 0x781D: {                                   // the phrase has ended
          set(X(-1), 2);
          setw(bit(X(-2), 0) ? 0x8BC8 : 0x8BC6, hl);
          if (M[hl] === 0x0D) res(X(-1), 2);
          if (!bit(X(-2), 1)) {
            // no verb: a preposition (or a noun) below 20, a direction, is taken for one; a
            // noun alone keeps the last verb
            let a = M[0x8CBE];
            if (a < 0x14) { M[0x8CB4] = a; return false; }
            a = M[0x8CB5];
            if (a === 0xFF) return fail();
            if (a >= 0x14) return false;
            M[0x8CB4] = a;
            return false;
          }
          if (!bit(X(-2), 5)) M[0x8CB7] = 0xFF;
          P.REMEMBER_IT(0x8CBF);
          P.REMEMBER_IT(0x8CB5);
          return false;
        }
        default:                                         // CLASSIFY's way back: the next word
          if (L === 0x781D) break;
          L = 0x77EC;
      }
    }
  };
  // $786A: a noun of 50 or more (an object's) remembered for "IT", with its adjective
  P.REMEMBER_IT = function (at) {
    const e = M[at];
    if (e === 0xFF || e < 0x32) return;
    setw(0x8CC1, w(at));
  };
  // $7879: word e of type t put in its place in the sentence; gives $781D for a conjunction (the
  // phrase ends), else the next word
  P.CLASSIFY = function (e, t) {
    const f = X(-2);
    if (t === 5) return 0x781D;
    if (t === 0) { if (!bit(f, 1)) { M[X(33)] = e; set(f, 1); } return 0x77EC; }
    if (t === 1) { if (!bit(f, 5)) { M[X(36)] = e; set(f, 5); } return 0x77EC; }
    if (t === 4) { if (M[0x8CBE] === 0xFF) M[X(43)] = e; return 0x77EC; }
    if (bit(f, 3)) return 0x77EC;
    const slot = bit(f, 2) ? 0x8CBF : 0x8CB5;
    if (t === 6) {                                       // a pronoun: the noun remembered
      const a = M[0x8CC1];
      if (a === 0xFF) return 0x77EC;
      e = a;
      M[slot + 1] = M[0x8CC2];
    } else if (t !== 2) {                                // an adjective
      if (bit(f, 7)) return 0x77EC;
      M[slot + 1] = e;
      set(f, 7);
      return 0x77EC;
    }
    // a noun: the first, or a second unless it is the first again with nothing to tell them apart
    if (!bit(f, 2)) M[slot] = e;
    else if (M[0x8CB5] !== e) { set(f, 3); M[slot] = e; }
    else {
      const adj2 = M[slot + 1];
      if (!(adj2 === 0xFF || adj2 === M[X(35)] || M[0x8CB6] === 0xFF)) { set(f, 3); M[slot] = e; }
    }
    set(f, 2);
    res(f, 7);
    return 0x77EC;
  };
  // $7925: the word at hl: its first five letters ($8B8A, inverted) looked up in the vocabulary;
  // gives { a its number (0 for none), type, hl past it and the spaces after }
  P.WORD = function (hl) {
    for (let i = 0; i < 5; i++) M[0x8B8A + i] = 0xDF;
    let de = 0x8B8A, n = 5;
    for (; n; n--) {
      const a = M[hl];
      if (!P.ALNUM(a)) break;
      M[de++] = ~a & 255;
      hl = (hl + 1) & 0xFFFF;
    }
    if (!n) {
      for (;;) { const c = P.ALNUM(M[hl]); hl = (hl + 1) & 0xFFFF; if (!c) break; }
      hl = (hl - 1) & 0xFFFF;
    }
    hl = skip(hl);
    let bc = w(0x9617);
    for (;;) {
      res(X(-1), 5);
      let p = 0x8B8A;
      for (let d = 5; d; d--) {
        const a = M[bc];
        if (!a) return { a: 0, hl };
        if (a !== M[p]) set(X(-1), 5);
        bc = (bc + 1) & 0xFFFF; p++;
      }
      if (!bit(X(-1), 5)) return { a: M[bc], type: M[(bc + 1) & 0xFFFF], hl };
      bc = (bc + 2) & 0xFFFF;
    }
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
