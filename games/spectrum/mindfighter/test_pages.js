'use strict';
// The pages' reader of the story (the block mf-story, the same on every page that carries it: How
// it works, Discoveries, Maps and Graphics) held to the engine's own routines, run on the kit's
// Z80 (kit/spectrum/z80.js) over the committed listings: the engine's (parts/engine) with each
// part's database at $9600 (parts/part-1 to part-4).
// - The text: every place, message, system message and object of every part, read by PRINT_TEXT
//   ($7E51) with CHAR_BODY ($81D2) and OBJ_NAME ($7990) stood in for, gives the characters the page
//   reads, in VERBOSE and, for the places, in BRIEF, where the page marks the stop.
// - The word wrap and the font: every one of those texts without the object character printed by
//   PRINT_TEXT itself into a window of 40 columns by 23 rows; the screen's 5,888 bytes of bitmap
//   are the page's rows drawn with its glyphs, pixel for pixel.
// - The pictures: every picture of every part's list ($961F), and of each 128K file of pictures
//   the Graphics page carries (at $C000, as the engine pages it in), decoded by PIC_SEARCH ($86E2)
//   into the buffer at $8E93: the 1,792 bytes are the page's.
// - The exits: CONNECTION ($7765) for every place of every part and every word of the vocabulary
//   goes where the page's list of exits says, and finds none where the list has none.
// - The words: WORD ($7925) on every word of each part's vocabulary, as typed in full and cut to
//   three letters, gives the number the page's lookup gives.
// - The parser: PARSE_FROM ($77A9) on lines made of each part's words, phrase by phrase, leaves
//   the sentence the page's parse gives.
// - The processes: every entry of every process, as the page reads it, is the listing's.
//   node games/spectrum/mindfighter/test_pages.js
const path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const { CPU } = require(path.join(ROOT, 'kit/spectrum/z80.js'));
const g = game(__dirname);
const wl = require('./port/test/wl.js');
if (!wl.haveRoms()) {
  if (process.env.KIT_REQUIRE_TOOLS) { console.log('FAIL: the engine prints through the ROM SkoolKit carries, and SkoolKit is not installed'); process.exit(1); }
  console.log('SKIP: the engine prints through the ROM SkoolKit carries; install SkoolKit (kit/INSTALL.md)');
  process.exit(0);
}
const ROM = wl.rom48();

const PAGES = ['how-it-works.html', 'discoveries.html', 'levels.html', 'graphics.html'];
const { pages } = g.sameBlock('mf-story', ...PAGES);
for (const p of PAGES) if (!pages.includes(p)) { console.log('FAIL: ' + p + ' carries no mf-story block'); process.exit(1); }
const { MFStory: S } = g.run('graphics.html', 'mf-story', 'MFStory');

let fails = 0, checks = 0;
const fail = (...w) => { fails++; if (fails < 20) console.log('FAIL', ...w); };
const hex = v => '$' + v.toString(16).toUpperCase().padStart(4, '0');
const X = n => (0x8C93 + n) & 0xFFFF;

// The engine's routine at addr, CALLed on mem (the 48K ROM below it: the text's routines compute
// a row's screen address with CL-ADDR, $0E9E), with stand-ins: { address: fn(cpu) } run in place
// of the instruction there, returning as from a CALL, and watches: { address: fn(cpu) } run as
// the instruction there is reached
function call(mem, addr, regs, stand = {}, watch = {}, max = 3e6) {
  mem.set(ROM, 0);
  const cpu = new CPU(mem, { io: { in: () => 0xFF, out: () => {} } });
  const r = Object.assign({ sp: 0x6070, iy: 0x5C3A, ix: 0x8C93, iff1: 0, iff2: 0, im: 1 }, regs, { pc: addr });
  for (const [k, h, l] of [['hl', 'h', 'l'], ['bc', 'b', 'c'], ['de', 'd', 'e']]) if (r[k] !== undefined) { r[h] = r[k] >> 8; r[l] = r[k] & 255; delete r[k]; }
  cpu.setRegs(r);
  cpu.sp = (cpu.sp - 2) & 0xFFFF; mem[cpu.sp] = 0xFE; mem[cpu.sp + 1] = 0xFF;
  const top = cpu.sp;
  for (let n = 0; !(cpu.pc === 0xFFFE && cpu.sp === ((top + 2) & 0xFFFF)); n++) {
    const s = stand[cpu.pc];
    if (s) { s(cpu); cpu.pc = mem[cpu.sp] | mem[(cpu.sp + 1) & 0xFFFF] << 8; cpu.sp = (cpu.sp + 2) & 0xFFFF; continue; }
    if (watch[cpu.pc]) watch[cpu.pc](cpu);
    cpu.step();
    if (n > max) throw new Error('the routine at ' + hex(addr) + ' ran too long, at ' + hex(cpu.pc));
  }
  return cpu;
}

const engine = g.listing('parts/engine/listing.json');
const parts = [1, 2, 3, 4].map(n => S.memory(engine, g.listing('parts/part-' + n + '/listing.json')));

// the state LOAD_PART and a new game leave the text in: tokens on when the part has them, the
// object and bold characters copied, bold off, the wrap on, no cursor, no printer
function textState(M) {
  M[X(-3)] = S.w(M, 0x9609) ? 0x04 : 0;
  M[0x8C8D] = M[0x9602]; M[0x8C8E] = M[0x9603];
  M[X(40)] = 0; M[X(-4)] = 0; M[X(29)] = 0; M[X(-1)] = 0;
}

// --- the text, character by character, and on the screen: PRINT_TEXT itself, in a window of 40
// columns by 23 rows from the screen's top, its first column; CHAR_BODY watched for the characters
// it is given, OBJ_NAME stood in for
function print(M, a, isPlace, brief) {
  const m = M.slice();
  textState(m);
  if (isPlace) m[X(-1)] |= 0x80;
  if (brief) m[X(29)] |= 0x20;
  m.fill(0, 0x4000, 0x5B00);
  m[0x8C83] = 40; m[0x8C84] = 23; m[0x8C85] = 0; m[0x8C86] = 0; m[0x8C87] = 0; m[0x8C88] = 0;
  m[0x8C7F] = 0x00; m[0x8C80] = 0x40; m[0x8C81] = 255; m[0x8C89] = 0x40;
  m[0x8B9B] = 0; m[0x8BC4] = 0x9C; m[0x8BC5] = 0x8B;
  const got = [];
  call(m, 0x7E51, { hl: a }, { 0x7990: () => got.push('obj') }, { 0x81D2: cpu => got.push(cpu.a) });
  call(m, 0x8318, {});           // FLUSH_WORD: the last word, held back until what is printed next
  return { got, m };
}
// the page's stream as CHAR_BODY gets it: in VERBOSE the first $0D of a place is a space; in BRIEF
// the text ends there
function pageStream(items, brief) {
  const out = [];
  for (const c of items.stream) {
    if (c === 'brief') { if (brief) break; out.push(0x20); } else out.push(c);
  }
  return out;
}
const texts = [];
parts.forEach((M, i) => {
  const kinds = [['place', S.place, M[0x9605]], ['message', S.message, M[0x9606]], ['system message', S.sysmess, M[0x9607]], ['object', S.object, M[0x9604]]];
  for (const [kind, at, n] of kinds) for (let k = 0; k < n; k++) texts.push({ part: i + 1, M, kind, k, a: at(M, k) });
});
let printed = 0;
for (const t of texts) {
  const { M, kind, a } = t, isPlace = kind === 'place';
  const items = S.text(M, a, isPlace);
  const run = print(M, a, isPlace, false);
  const game = run.got;
  const page = pageStream(items, false);
  checks++;
  if (JSON.stringify(game) !== JSON.stringify(page)) fail('part ' + t.part + ', ' + kind + ' ' + t.k + ' (' + hex(a) + '): the engine prints ' + JSON.stringify(game.slice(0, 12)) + '..., the page ' + JSON.stringify(page.slice(0, 12)));
  if (isPlace) {
    const g2 = print(M, a, true, true).got;
    checks++;
    if (JSON.stringify(g2) !== JSON.stringify(pageStream(items, true))) fail('part ' + t.part + ', place ' + t.k + ' in BRIEF: the page stops elsewhere');
  }
  // the screen, for a text with no object's name in it that fits the window
  if (items.some(it => it.obj)) continue;
  const rows = S.rows(items, 40);
  if (rows.length > 23) continue;
  const bm = new Uint8Array(256 * 192);
  rows.forEach((r, y) => r.forEach((ch, x) => S.plot(bm, M, x, y, ch.c, ch.bold)));
  let bad = -1;
  for (let y = 0; y < 184 && bad < 0; y++) for (let x = 0; x < 256; x++) {
    const v = (run.m[0x4000 | ((y & 0xC0) << 5) | ((y & 7) << 8) | ((y & 0x38) << 2) | (x >> 3)] >> (7 - (x & 7))) & 1;
    if (v !== bm[y * 256 + x]) { bad = y; break; }
  }
  checks++; printed++;
  if (bad >= 0) fail('part ' + t.part + ', ' + kind + ' ' + t.k + ': the screen differs from the page\'s rows from pixel line ' + bad + ' (row ' + (bad >> 3) + ': "' + (rows[bad >> 3] || []).map(c => String.fromCharCode(c.c)).join('') + '")');
}
console.log('the text: ' + texts.length + ' texts of the four parts read as PRINT_TEXT reads them, the places in BRIEF too');
console.log('the word wrap and the font: ' + printed + ' of them, those without an object\'s name, printed by PRINT_TEXT on the screen: the page\'s rows drawn in its glyphs');

// --- the pictures
const files = (() => {
  const page = g.read('graphics.html');
  const m = /<script type="application\/json" id="mf-banks">([^<]*)<\/script>/.exec(page);
  if (!m) { fail('graphics.html carries no 128K pictures (mf-banks)'); return {}; }
  return JSON.parse(m[1]);
})();
let pics = 0;
function checkPictures(M, from, what) {
  for (const e of S.pictures(M, from)) {
    const m = M.slice();
    call(m, 0x86E2, { ix: from, c: e.num, a: 0 }, {});
    const mine = S.picture(M, e);
    let bad = -1;
    for (let i = 0; i < 0x700; i++) if (m[0x8E93 + i] !== mine[i]) { bad = i; break; }
    checks++; pics++;
    if (bad >= 0) fail(what + ', picture ' + e.num + ': the buffer differs at byte ' + bad);
  }
}
parts.forEach((M, i) => {
  checkPictures(M, S.w(M, 0x961F), 'part ' + (i + 1));
  const name = 'MINDF00' + i + '.B';
  if (!files[name]) { fail('graphics.html carries no ' + name); return; }
  const m = M.slice();
  m.set(Uint8Array.from(Buffer.from(files[name], 'base64')).subarray(0, 0x4000), 0xC000);
  checkPictures(m, 0xC000, name + ' at $C000');
});
console.log('the pictures: ' + pics + ' decoded by PIC_SEARCH, byte for byte the page\'s');

// --- the exits
let exits = 0;
parts.forEach((M, i) => {
  const vocab = [...new Set(S.words(M).map(v => v.num))];
  for (let p = 0; p < M[0x9605]; p++) {
    const list = S.exits(M, p);
    for (const v of vocab) {
      const m = M.slice();
      m[X(33)] = v;
      const cpu = call(m, 0x7765, { a: p });
      const hit = list.find(([wd]) => wd === v);
      const got = cpu.f & 1 ? cpu.a : null;
      checks++; exits++;
      if ((hit ? hit[1] : null) !== got) fail('part ' + (i + 1) + ', place ' + p + ', word ' + v + ': CONNECTION gives ' + got + ', the page ' + (hit ? hit[1] : null));
    }
  }
});
console.log('the exits: ' + exits + ' places and words through CONNECTION, each where the page\'s list says');

// --- the words
let looked = 0;
parts.forEach((M, i) => {
  for (const v of S.words(M)) for (const s of [v.word, v.word.slice(0, 3)]) {
    const m = M.slice();
    const at = 0x89F0;
    for (let k = 0; k < s.length; k++) m[at + k] = s.charCodeAt(k);
    m[at + s.length] = 0x0D;
    const cpu = call(m, 0x7925, { hl: at });
    const mine = S.word(M, s);
    checks++; looked++;
    if ((mine ? mine.num : 0) !== cpu.a) fail('part ' + (i + 1) + ', "' + s + '": WORD gives ' + cpu.a + ', the page ' + (mine ? mine.num : 0));
  }
});
console.log('the words: ' + looked + ' looked up by WORD, each the number the page finds');

// --- the parser: lines made of each part's words (some cut to five letters or fewer, some
// unknown), with conjunctions, marks, quotes and pronouns, parsed by PARSE_FROM ($77A9) phrase
// by phrase as PARSE_LINE ($778B) calls it; each phrase's sentence flags and whether it failed
// are the page's (S.parse). PARSE_LINE would type a new line at INPUT_LINE ($7E8F): there the
// line is used up.
let seed = 7;
const rnd = n => { seed = (seed * 1103515245 + 12345) >>> 0; return (seed >>> 8) % n; };
const AGAIN = {};
let parsed = 0;
parts.forEach((M, i) => {
  const vocab = S.words(M);
  const lines = ['examine the cobwebs then go north', 'get key and the knife', 'north', 'examine jeans, ring', 'x', 'get all. drop it', 'say "hello" to man', 'in', '', ',,', 'why me', 'get it', '"hello"', 'and'];
  for (let k = 0; k < 400; k++) {
    const n = 1 + rnd(7), parts_ = [];
    for (let j = 0; j < n; j++) {
      const r = rnd(20);
      if (r < 12) { const v = vocab[rnd(vocab.length)]; parts_.push(rnd(4) ? v.word : v.word.slice(0, 1 + rnd(5))); }
      else if (r < 14) parts_.push(['THE', 'XYZZY', 'GO', 'A', 'TO'][rnd(5)]);
      else if (r < 16) parts_.push([',', '.', ', ', '. ', '!'][rnd(5)]);
      else if (r < 18) parts_.push(['AND', 'THEN', 'IT', 'THEM'][rnd(4)]);
      else if (r < 19) parts_.push('"' + ['HELLO', 'RUN AWAY', ''][rnd(3)] + '"');
      else parts_.push(String(rnd(100)));
    }
    lines.push(parts_.join(rnd(3) ? ' ' : ''));
  }
  for (const line of lines) {
    const page = S.parse(M, line);
    const m = M.slice();
    const at = 0x89F0, text = line.toUpperCase().split('').filter(c => c.charCodeAt(0) >= 0x20 && c.charCodeAt(0) < 0x5B);
    text.forEach((c, k) => { m[at + k] = c.charCodeAt(0); });
    m[at + text.length] = 0x0D;
    m[X(-1)] &= ~4; m[0x8CC1] = 0xFF; m[0x8CC2] = 0xFF; m[0x8BC8] = 0; m[0x8BC9] = 0;
    const got = [];
    let hl = at, z = true;
    for (let k = 0; k < 64; k++) {
      let cpu;
      try {
        cpu = call(m, 0x77A9, { hl, d: 0, f: z ? 0x40 : 0 }, {}, { 0x778B: () => { throw AGAIN; }, 0x7E8F: () => { throw AGAIN; } });
      } catch (e) { if (e === AGAIN) break; throw e; }
      const failed = !!(cpu.f & 1);
      got.push(failed ? { failed } : { failed, verb: m[0x8CB4], adverb: m[0x8CB7], noun1: m[0x8CB5], adj1: m[0x8CB6], prep: m[0x8CBE], noun2: m[0x8CBF], adj2: m[0x8CC0] });
      if (failed || !(m[X(-1)] & 4)) break;
      hl = m[0x8BC6] | m[0x8BC7] << 8;
      z = m[hl] === 0x0D;
      if (z) break;
    }
    checks++; parsed++;
    const mine = page.map(p => p.failed ? { failed: true } : { failed: false, verb: p.verb, adverb: p.adverb, noun1: p.noun1, adj1: p.adj1, prep: p.prep, noun2: p.noun2, adj2: p.adj2 });
    if (JSON.stringify(mine) !== JSON.stringify(got)) fail('part ' + (i + 1) + ', "' + line + '": PARSE_FROM gives ' + JSON.stringify(got) + ', the page ' + JSON.stringify(mine));
  }
});
console.log('the parser: ' + parsed + ' lines through PARSE_FROM, phrase by phrase the page\'s sentences');

// --- the processes: every entry of every process of every part, read by the page (S.entries),
// is the entry the part's listing comments: its verb and noun, and its condacts with their
// numbers, to the $FF that ends them
let entriesRead = 0;
parts.forEach((M, i) => {
  const words = new Map();
  for (const v of S.words(M)) { const k = v.type + ' ' + v.num; if (!words.has(k)) words.set(k, v.word); }
  const comments = new Map();
  for (const r of JSON.parse(require('fs').readFileSync(path.join(__dirname, 'parts/part-' + (i + 1) + '/listing.json'), 'utf8')).records) {
    const mm = /^Process (\d+), entry (\d+) \(([^,]+), ([^)]+)\): (.*); \$FF ends the list$/.exec(r.c || '');
    if (mm) comments.set(mm[1] + '/' + mm[2], mm);
  }
  for (let p = 0; p < 256; p++) {
    const t = S.w(M, S.w(M, 0x960B) + 2 * p);
    if (p > 0 && (t < 0x9600 || t >= 0x10000)) break;
    const list = S.entries(M, p);
    list.forEach((e, k) => {
      const c = comments.get(p + '/' + k);
      checks++; entriesRead++;
      if (!c) { fail('part ' + (i + 1) + ', process ' + p + ', entry ' + k + ': the listing has no comment for it'); return; }
      const mine = e.condacts.map(x => [x.name, ...x.args].join(' ')).join(', ');
      const cut = c[5].endsWith(' ...') ? c[5].slice(0, -4) : null;
      if (cut ? !mine.startsWith(cut) : mine !== c[5]) fail('part ' + (i + 1) + ', process ' + p + ', entry ' + k + ': the listing reads ' + c[5] + ', the page ' + mine);
      const vw = e.verb === 255 ? 'any verb' : (words.get('verb ' + e.verb) || words.get('noun ' + e.verb) || words.get('preposition ' + e.verb) || String(e.verb));
      if (c[3] !== vw && !(e.verb !== 255 && c[3] !== 'any verb')) fail('part ' + (i + 1) + ', process ' + p + ', entry ' + k + ': verb ' + e.verb + ', the listing ' + c[3]);
      if ((e.noun === 255) !== (c[4] === 'any noun')) fail('part ' + (i + 1) + ', process ' + p + ', entry ' + k + ': noun ' + e.noun + ', the listing ' + c[4]);
    });
  }
});
console.log('the processes: ' + entriesRead + ' entries, each the listing\'s, condact for condact');

console.log(fails ? 'FAIL: ' + fails + ' of ' + checks : 'ok: ' + checks + ' checks');
process.exitCode = fails ? 1 : 0;
