/* mf-story */
// Mindfighter's story as the SWAN engine reads it, for the pages that show it (How it works,
// Discoveries, Maps, Graphics): one part's memory from the listings, its texts, its words, its
// exits and its pictures, and the game's six-pixel font. Every page carries the same block
// (port/page/story.js, put in by port/scripts/build-pages.js), and test_pages.js holds each
// reader to the engine's own routine run on the kit's Z80 over the listings.
//   MFStory.memory(engine, part)  64 KB: the engine's listing with the part's database at $9600
//                                 over it (Spectrum.load's results)
//   MFStory.text(M, a, place)     the text at a as the engine prints it (PRINT_TEXT $7E51): a list
//                                 of { c, bold } characters (tok when a token's string gave
//                                 it), { nl } new lines, { obj } where the
//                                 object's name goes and, in a place's text (place true), { brief }
//                                 where BRIEF stops; raw, the bytes read; stream, what CHAR_BODY
//                                 ($81D2) is given, 'obj' and 'brief' where they come
//   MFStory.token(M, c)           the string token c ($80 up) stands for in the part's table
//   MFStory.rows(items, width)    the characters laid out in rows as the word wrap lays them
//                                 (FLUSH_WORD $8318, PUT_CHAR_B $82DA): a list of rows of { c, bold }
//   MFStory.place(M, n), message(M, n), sysmess(M, n), object(M, n): where each text starts
//   MFStory.words(M)              the vocabulary ($9617): { word, num, type, a }
//   MFStory.word(M, s)            what WORD ($7925) makes of s: { num, type } or null
//   MFStory.parse(M, line)        the typed line cut into phrases as PARSE_LINE ($778B) and
//                                 PARSE_FROM ($77A9) cut it: for each, its words and the sentence
//                                 it leaves (verb, adverb, noun1, adj1, prep, noun2, adj2, 255 for
//                                 none), how the verb came (typed, carried from the phrase before,
//                                 a direction, none) and failed when nothing was understood
//   MFStory.entries(M, p)         process p ($960B): its entries, each { verb, noun, a, condacts:
//                                 [{ op, name, args }] }, the condacts read to the $FF that ends them
//   MFStory.exits(M, n)           place n's exits ($9615, CONNECTION $7765): [[word, place], ...]
//   MFStory.pictures(M, from)     the list of pictures at from (the part's at w($961F), or the
//                                 128's at $C000): { num, a, length, markers }
//   MFStory.picture(M, entry)     the picture decoded as PIC_SEARCH ($86E2) decodes it: 28 bytes
//                                 by 64 lines, every line left to right
//   MFStory.placePicture(M, n)    the picture place n asks for (PLACE_PICTURES $6BA4)
//   MFStory.glyph(M, c, bold)     the eight rows of character c ($20-$7F), six pixels in bits 7-2
//   MFStory.plot(bm, M, col, row, c, bold)  draws a character into bm, a 256 x 192 bitmap of 0
//                                 and 1, at a six-pixel column and a character row
//   MFStory.screen(M, pic, rows)  a place's screen on arrival: the frame, the picture and the
//                                 text's rows (below), as { bm, attrs }
(function (root) {
'use strict';
const w = (M, a) => M[a & 0xFFFF] | M[(a + 1) & 0xFFFF] << 8;
const TYPES = ['verb', 'adverb', 'noun', 'adjective', 'preposition', 'conjunction', 'pronoun'];

function memory(engine, part) {
  const M = engine.ram.slice();
  for (let a = 0x9600; a < 0x10000; a++) if (part.has[a]) M[a] = part.ram[a];
  return M;
}
const entry = (M, table, n) => w(M, w(M, table) + 2 * n);
const place = (M, n) => entry(M, 0x960F, n);
const message = (M, n) => entry(M, 0x9611, n);
const sysmess = (M, n) => entry(M, 0x9613, n);
const object = (M, n) => entry(M, 0x960D, n);

// PRINT_TEXT: each byte inverted, to the one that inverts to $0A. In a place's text the first $0D
// ends it in BRIEF and is a space otherwise; any other $0D is a new line. The object character ($9602) stands
// for the object's name, the bold character ($9603) turns bold on and off, and a byte of $80 up
// is a token when the part has a token table ($9609): token $80 + k is the table's string k + 1,
// each ended by a byte with bit 7 set.
function text(M, a, isPlace) {
  const out = [], raw = [], stream = [];
  const objc = M[0x9602], boldc = M[0x9603], tokens = w(M, 0x9609);
  let bold = false, brief = isPlace;
  const body = (c, tok) => {
    stream.push(c);
    if (c === boldc) bold = !bold; else if (c === 0x0D) out.push({ nl: true }); else out.push(tok ? { c, bold, tok } : { c, bold });
  };
  const char = c => {
    if (c >= 0x80 && tokens) {
      let t = tokens;
      for (let k = c - 0x7F; k; k--) { let v; do { v = M[t++]; } while (!(v & 0x80)); }
      for (;;) { const v = M[t++]; body(v & 0x7F, true); if (v & 0x80) return; }
    }
    body(c);
  };
  for (;; a++) {
    raw.push(M[a]);
    const c = ~M[a] & 255;
    if (c === 0x0A) break;
    if (c === 0x0D && brief) { brief = false; out.push({ brief: true }); stream.push('brief'); }
    else if (c === objc) { out.push({ obj: true }); stream.push('obj'); }
    else char(c);
  }
  out.raw = raw; out.stream = stream;
  return out;
}

// token $80 + k's string, as PRINT_TEXT reads the table at $9609
function token(M, c) {
  let t = w(M, 0x9609), s = '';
  if (!t) return null;
  for (let k = c - 0x7F; k; k--) { let v; do { v = M[t++]; } while (!(v & 0x80)); }
  for (;;) { const v = M[t++]; s += String.fromCharCode(v & 0x7F); if (v & 0x80) return s; }
}

// The word wrap: letters are held back as a word; a space prints the word, on a new row when it
// would not fit on this one (unless the row is empty), then itself. A word that fills the row
// exactly, or a space that fills it, takes the spaces after it, up to the next letter. A word of
// 40 letters is printed as it stands. A new line ends the word and starts a row, unless the last
// character filled one.
// In a place's text, { brief } is a space, as VERBOSE prints it.
function rows(items, width) {
  width = width || 40;
  const out = [[]];
  let word = [], skip = false, wrapped = false;
  const put = ch => {
    out[out.length - 1].push(ch);
    wrapped = false;
    if (out[out.length - 1].length === width) { out.push([]); wrapped = true; return true; }
    return false;
  };
  const flush = () => {
    if (!word.length) return;
    const room = width - out[out.length - 1].length;
    if (room === word.length) skip = true;
    else if (room < word.length && out[out.length - 1].length) { out.push([]); }
    for (const ch of word) put(ch);
    word = [];
  };
  for (let it of items) {
    if (it.obj) it = { c: 0x5F, bold: false };
    if (it.brief) it = { c: 0x20, bold: false };
    if (it.nl) {
      flush();
      if (!wrapped) out.push([]);
      wrapped = false;
      continue;
    }
    if (it.c === 0x20) {
      if (skip) continue;
      flush();
      if (skip) continue;
      if (put(it)) skip = true;
      continue;
    }
    if (word.length === 40) flush();
    skip = false;
    word.push(it);
  }
  flush();
  if (!out[out.length - 1].length) out.pop();
  return out;
}

function words(M) {
  const out = [];
  for (let a = w(M, 0x9617); M[a]; a += 7) {
    let s = '';
    for (let i = 0; i < 5; i++) s += String.fromCharCode(~M[a + i] & 0x7F);
    out.push({ word: s.replace(/ +$/, ''), num: M[a + 5], type: TYPES[M[a + 6]] || String(M[a + 6]), a });
  }
  return out;
}
// WORD: the first five letters, padded with spaces, matched against the vocabulary in its order
function word(M, s) {
  const key = (s.toUpperCase() + '     ').slice(0, 5);
  for (const v of words(M)) if ((v.word + '     ').slice(0, 5) === key) return { num: v.num, type: v.type, word: v.word };
  return null;
}
// The parser. WORD's lookup, then CLASSIFY ($7879) puts each word in its place: the first verb,
// the first adverb, the first preposition, a noun (the first, then a second one), an adjective
// before it, a pronoun as the noun REMEMBER_IT ($786A) kept. A conjunction or any mark that is
// not a letter or a digit ends the phrase. A new line forgets the verb and the adverb; a phrase
// after the first keeps them. With no verb of its own, a phrase takes a preposition or a noun
// numbered below 20 (a direction) as its verb, and with neither it keeps the verb it has.
// Words between quotes are the speech, passed over here.
function parse(M, line) {
  const s = [];
  for (const ch of line.toUpperCase()) { const c = ch.charCodeAt(0); if (c >= 0x20 && c < 0x5B) s.push(c); }
  s.push(0x0D);
  const alnum = a => (a >= 0x30 && a < 0x3A) || (a >= 0x41 && a < 0x5B);
  const skip = i => { while (s[i] === 0x20) i++; return i; };
  const st = { verb: 255, adverb: 255, it: 255, itAdj: 255 };
  const phrases = [];
  let pos = 0, more = false, speech = false, first = true;
  for (let guard = 0; guard < 64; guard++) {
    let z = true;
    if (more) z = s[pos] === 0x0D;
    if (z && !first) break;
    first = false;
    const ph = { words: [], verb: 255, adverb: 255, noun1: 255, adj1: 255, prep: 255, noun2: 255, adj2: 255, how: 'none', failed: false };
    let f = 0, hl = pos;
    if (z) { st.verb = 255; st.adverb = 255; }
    const fail = () => { ph.failed = true; more = false; phrases.push(ph); };
    let start = true, end = false, again = false;
    for (;;) {
      hl = skip(hl);
      const a = s[hl];
      if (a === 0x22) { fail(); end = true; break; }
      if (alnum(a)) break;
      if (a === 0x0D) { if (!more) { fail(); end = true; } else { more = false; again = true; } break; }
      hl++;
    }
    if (end || again) break;
    const carried = st.verb;
    for (;;) {
      // WORD
      let key = '', j = hl;
      while (key.length < 5 && alnum(s[j])) key += String.fromCharCode(s[j++]);
      if (key.length === 5) while (alnum(s[j])) j++;
      const typed = String.fromCharCode(...s.slice(hl, j));
      hl = skip(j);
      const r = typed ? word(M, key) : null;
      let stop = false;
      if (r && r.num) {
        const t = TYPES.indexOf(r.type), e = r.num;
        const used = { text: typed, num: e, type: r.type, used: true };
        ph.words.push(used);
        if (t === 5) stop = true;
        else if (t === 0) { if (!(f & 2)) { st.verb = e; f |= 2; } else used.used = false; }
        else if (t === 1) { if (!(f & 0x20)) { st.adverb = e; f |= 0x20; } else used.used = false; }
        else if (t === 4) { if (ph.prep === 255) ph.prep = e; else used.used = false; }
        else if (f & 8) used.used = false;
        else {
          const second = !!(f & 4);
          let n = e, isNoun = t === 2;
          if (t === 6) {
            if (st.it === 255) { used.used = false; n = null; }
            else { n = st.it; if (second) ph.adj2 = st.itAdj; else ph.adj1 = st.itAdj; isNoun = true; used.stands = n; }
          } else if (!isNoun) {
            if (f & 0x80) used.used = false;
            else { if (second) ph.adj2 = e; else ph.adj1 = e; f |= 0x80; }
          }
          if (isNoun && n !== null) {
            if (!(f & 4)) ph.noun1 = n;
            else if (ph.noun1 !== n) { f |= 8; ph.noun2 = n; }
            else {
              const adj2 = ph.adj2;
              if (!(adj2 === 255 || adj2 === ph.adj1 || ph.adj1 === 255)) { f |= 8; ph.noun2 = n; }
              else used.used = false;
            }
            f |= 4; f &= ~0x80;
          }
        }
        if (!stop) continue;
      } else if (typed) ph.words.push({ text: typed, unknown: true });
      if (!stop) {
        const a = s[hl];
        if (alnum(a)) continue;
        if (a === 0x22 && !speech) {
          // the speech between quotes, once
          let k = hl + 1, ok = false;
          for (; s[k] !== 0x0D; k++) if (s[k] === 0x22) { ok = true; k++; break; }
          if (!ok) { fail(); end = true; break; }
          speech = true;
          ph.speech = String.fromCharCode(...s.slice(hl + 1, k - 1));
          hl = skip(k);
          if (alnum(s[hl])) continue;
          if (s[hl] === 0x22) { fail(); end = true; break; }
        } else if (a === 0x22) { fail(); end = true; break; }
      }
      // the phrase has ended
      more = s[hl] !== 0x0D;
      pos = hl;
      if (!(f & 2)) {
        if (ph.prep < 0x14) { st.verb = ph.prep; ph.how = 'direction'; }
        else if (ph.noun1 === 255) { fail(); end = true; break; }
        else if (ph.noun1 < 0x14) { st.verb = ph.noun1; ph.how = 'direction'; }
        else ph.how = carried === 255 ? 'none' : 'carried';
      } else {
        ph.how = 'typed';
        if (!(f & 0x20)) st.adverb = 255;
        for (const [n, a] of [[ph.noun2, ph.adj2], [ph.noun1, ph.adj1]]) if (n !== 255 && n >= 0x32) { st.it = n; st.itAdj = a; }
      }
      ph.verb = st.verb; ph.adverb = st.adverb;
      phrases.push(ph);
      break;
    }
    if (end) break;
    if (!more) break;
  }
  return phrases;
}

// The condacts: each one's name and how many bytes follow it ($FF ends an entry's list)
const CONDACTS = 'AT 1,NOTAT 1,ATGT 1,ATLT 1,PRESENT 1,ABSENT 1,WORN 1,NOTWORN 1,CARRIED 1,NOTCARR 1,CHANCE 1,ZERO 1,NOTZERO 1,EQ 2,GT 2,LT 2,ADJECT1 1,ADVERB 1,,DESC 0,QUIT 0,END 0,DONE 0,OK 0,ANYKEY 0,SAVE 0,LOAD 0,TURNS 0,SCORE 0,,DROPALL 0,AUTOG 0,AUTOD 0,AUTOW 0,AUTOR 0,PAUSE 1,TIMEOUT 0,GOTO 1,MESSAGE 1,REMOVE 1,GET 1,DROP 1,WEAR 1,DESTROY 1,CREATE 1,SWAP 2,PLACE 2,SET 1,CLEAR 1,PLUS 2,MINUS 2,LET 2,NEWLINE 0,PRINT 1,SYSMESS 1,ISAT 2,COPYOF 2,COPYOO 2,COPYFO 2,COPYFF 2,LISTOBJ 0,,RAMSAVE 0,RAMLOAD 1,,,,,PREP 1,NOUN2 1,ADJECT2 1,ADD 2,SUB 2,PARSE 0,LISTAT 1,PROCESS 1,SAME 2,MES 1,,NOTEQ 2,NOTSAME 2,,,,,DOALL 1,,,ISNOTAT 2,WEIGH 2,PUTIN 2,TAKEOUT 2,NEWTEXT 0,,WEIGHT 1,RANDOM 1,,,,,WHATO 0,,PUTO 1,NOTDONE 0,AUTOP 1,AUTOT 1,MOVE 1,,ISATF 2,COPYIF 2,COPYFI 2,MESF 1,SETB 2,CLEARB 2,BSET 2,BCLEAR 2,ISNOTATF 2,OOPSAVE 0,OOPS 1,GRAPHICS 0,TEXT 0,PART 1,NOTURN 0,TSAVE 0,TLOAD 0'
  .split(',').map(x => { const [name, n] = x.split(' '); return name ? { name, n: +n } : null; });
function entries(M, p) {
  const out = [];
  for (let e = w(M, w(M, 0x960B) + 2 * p); M[e]; e += 4) {
    const a = w(M, e + 2), list = [];
    for (let c = a; M[c] !== 0xFF && list.length < 64;) {
      const d = CONDACTS[M[c]];
      if (!d) { list.push({ op: M[c], name: '?' + M[c], args: [] }); c++; continue; }
      list.push({ op: M[c], name: d.name, args: [...M.subarray(c + 1, c + 1 + d.n)] });
      c += 1 + d.n;
    }
    out.push({ verb: M[e], noun: M[e + 1], a, condacts: list });
  }
  return out;
}

function exits(M, n) {
  const out = [];
  for (let a = entry(M, 0x9615, n); M[a] !== 0xFF; a += 2) out.push([M[a], M[a + 1]]);
  return out;
}

// Each picture: its number, the length to the next, three bytes, how many marker bytes (0: the
// 1,792 bytes stored whole) and the markers; then the data, where a marker is followed by how many
// times it is repeated. $FF ends the list.
function pictures(M, from) {
  const out = [];
  for (let a = from === undefined ? w(M, 0x961F) : from; M[a] !== 0xFF; a = (a + w(M, a + 1)) & 0xFFFF) {
    const n = M[a + 3];
    out.push({ num: M[a], a, length: w(M, a + 1), markers: [...M.subarray(a + 4, a + 4 + n)] });
    if (out.length > 255) break;
  }
  return out;
}
// The data, run-length decoded into 28 x 64 bytes, then every other line from the second reversed
// byte by byte, as the engine stores it ($8743)
function picture(M, e) {
  const buf = new Uint8Array(0x700), n = M[e.a + 3];
  let s = e.a + 8, d = 0, runs = 0;
  if (!n) buf.set(M.subarray(s, s + 0x700));
  else {
    while (d < 0x700) {
      const v = M[s++];
      buf[d++] = v;
      let run = false;
      for (let k = n; k; k--) if (v === M[e.a + 3 + k]) { run = true; break; }
      if (!run) continue;
      runs++;
      for (let k = (M[s++] - 1) & 255; k && d < 0x700; k--) buf[d++] = v;
    }
  }
  for (let line = 1; line < 64; line += 2) buf.set(buf.slice(line * 28, line * 28 + 28).reverse(), line * 28);
  buf.runs = runs; buf.read = s - e.a;
  return buf;
}
const placePicture = (M, n) => M[0x6BA4 + n];

function glyph(M, c, bold) { const a = 0x5F7C + (bold ? 0x300 : 0) + c * 8; return M.subarray(a, a + 8); }
function plot(bm, M, col, row, c, bold) {
  const g = glyph(M, c, bold), x0 = col * 6;
  for (let y = 0; y < 8; y++) for (let x = 0; x < 6; x++) bm[(row * 8 + y) * 256 + x0 + x] = (g[y] >> (7 - x)) & 1;
}

// A place's screen as the game leaves it on arrival: the frame of user-defined graphic $92 ($668C)
// round rows 0 to 9 and columns 0 to 29 in the frame's colours ($8BD2), the picture (pic, 1,792
// bytes, or none) in rows 1 to 8 from the second column in the picture's ($8BDE), and the text's
// rows from row 13 to the screen's last, in the text window's colours ($8BF4). Gives { bm, attrs }:
// 256 x 192 pixels of 0 and 1, and 768 attribute bytes.
function screen(M, pic, textRows) {
  const bm = new Uint8Array(256 * 192), attrs = new Uint8Array(768);
  const colour = a => M[a] | M[a + 1] << 3 | M[a + 3] << 6;
  attrs.fill(colour(0x8BF4));
  const cell = (cx, cy) => {
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) bm[(cy * 8 + y) * 256 + cx * 8 + x] = (M[0x668C + y] >> (7 - x)) & 1;
    attrs[cy * 32 + cx] = colour(0x8BD2);
  };
  for (let cx = 0; cx < 30; cx++) { cell(cx, 0); cell(cx, 9); }
  for (let cy = 1; cy < 9; cy++) { cell(0, cy); cell(29, cy); }
  for (let y = 0; y < 64; y++) for (let x = 0; x < 224; x++) bm[(8 + y) * 256 + 8 + x] = pic ? (pic[y * 28 + (x >> 3)] >> (7 - (x & 7))) & 1 : 0;
  for (let cy = 1; cy < 9; cy++) for (let cx = 1; cx < 29; cx++) attrs[cy * 32 + cx] = colour(0x8BDE);
  (textRows || []).slice(0, 11).forEach((r, y) => r.forEach((ch, x) => plot(bm, M, x, 13 + y, ch.c, ch.bold)));
  return { bm, attrs };
}

root.MFStory = { memory, text, token, rows, place, message, sysmess, object, words, word, parse, entries, CONDACTS, exits, pictures, picture, placePicture, glyph, plot, screen, TYPES, w };
})(typeof window !== 'undefined' ? window : globalThis);
