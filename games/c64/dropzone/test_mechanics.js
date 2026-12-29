// Dropzone's page mechanics against the game's own 6502 routines on listing.json.
// Score: every X, score/carry boundaries and 500 deterministic random cases. Pointer-selecting
// subroutines are returned from immediately; the page discloses that it does not show their
// sprite-pointer side effects. Sprite copies: all 32 sequence entries on both paths, covering
// all eight chunks. Title icons: all 256 frame bytes on both paths, with the play snapshot's eight gap bytes installed
// from the page's verified excerpt. Panel: all 256 inputs and all 84 stores per input. Title construction:
// every transpose and page-copy write, in order, against the original routines and title snapshot.
// Run: node games/c64/dropzone/test_mechanics.js
const path = require('path'), crypto = require('crypto'), ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const g = game(__dirname);
g.lib('cpu6502');
const { CPU } = globalThis.C64Cpu;
const QUIET = { read: () => 0, write: () => {} };
const PORT = { port: { dir: 0x2F, data: 0x35 }, io: QUIET };
const L = g.listing();
const { DZ_MECH } = g.run('graphics.html', 'dz-mech-data', 'DZ_MECH');
const { DZ_FRAMES, dzCompareFrame } = g.run('graphics.html', 'dz-frames', 'DZ_FRAMES', 'dzCompareFrame');
g.sameBlock('dz-mech-data');
g.sameBlock('dz-frames');
const S = g.run('how-it-works.html', 'dz-score', 'dzScoreAward', 'dzScoreSet', 'dzScoreText', 'dzBcdByte', 'dzBcdValue');
const C = g.run('graphics.html', 'dz-sprite-copy', 'dzSpriteCopy');
const I = g.run('graphics.html', 'dz-title-icons', 'dzTitleIconWrites');
const P = g.run('graphics.html', 'dz-panel', 'dzPanel');
const T = g.run('how-it-works.html', 'dz-title-construction', 'dzTransposeColumns', 'dzCopyTitlePages');
const F = g.run('graphics.html', 'dz-frame-memory', 'dzFrameMemory');
let checks = 0;
function fail(message) { throw new Error(message); }
function ok(condition, message) { if (!condition) fail(message); checks++; }
function equal(actual, expected, message) { ok(Object.is(actual, expected), `${message}: got ${actual}, expected ${expected}`); }
function hex(a) { return '$' + a.toString(16).toUpperCase().padStart(4, '0'); }
function cpu(mem) { return new CPU(mem, PORT); }
function compareRanges(a, b, ranges, message) {
  for (const [lo, hi] of ranges) for (let at = lo; at <= hi; at++) if (a[at] !== b[at])
    fail(`${message} at ${hex(at)}: ${a[at]} != ${b[at]}`);
  checks++;
}

// ---- Score, including decimal carry and the lives/bombs counters.
function scoreCase(score, x, preset, lives, bombs, label) {
  const original = L.ram.slice(), ported = L.ram.slice();
  S.dzScoreSet(original, score); S.dzScoreSet(ported, score);
  original[0xB8D4] = S.dzBcdByte(preset); original[0xB8D5] = S.dzBcdByte(Math.floor(preset / 100));
  ported[0xB8D4] = original[0xB8D4]; ported[0xB8D5] = original[0xB8D5];
  original[0xB8B4] = ported[0xB8B4] = lives; original[0xB8B5] = ported[0xB8B5] = bombs;
  const processor = cpu(original);
  processor.call(0x38E9, { a: 0, x, y: 0x5A, d: 0, c: 0 }, { maxSteps: 10000,
    hooks: { 0x389F(cpu) { cpu.rts(); }, 0x38AF(cpu) { cpu.rts(); } } });
  S.dzScoreAward(ported, x, DZ_MECH.scoreTable);
  const where = `${label}, score=${score}, X=${hex(x)}, preset=${preset}, lives=${lives}, bombs=${bombs}`;
  compareRanges(original, ported, [[0xB829, 0xB82C], [0xBB20, 0xBB26], [0xB8D4, 0xB8D5], [0xB896, 0xB896], [0xB8B4, 0xB8B5]], where);
  equal(processor.x, x, where + ' preserves X'); equal(processor.y, 0x5A, where + ' preserves Y');
}
for (let x = 0; x < 256; x++) scoreCase(0, x, 150, 2, 3, 'all X');
const scores = [0, 1, 9, 10, 50, 99, 100, 150, 999, 1000, 9999, 10000, 99999, 100000, 999999, 1000000, 9999999];
const codes = [0, 1, 2, 5, 6, 7, 8, 9, 11, 0x80, 0x0C, 0x7F, 0xFF];
for (const score of scores) for (const x of codes) scoreCase(score, x, 9999, 2, 3, 'boundary');
for (const lives of [0, 0x7F, 0x80, 0xFF]) for (const bombs of [0, 0x7F, 0x80, 0xFF])
  for (const score of [9999, 10000, 99999, 999999]) scoreCase(score, 0x80, 9999, lives, bombs, 'counter boundary');
let random = 0xD20B31E5;
function rnd() { random ^= random << 13; random ^= random >>> 17; random ^= random << 5; return random >>> 0; }
for (let i = 0; i < 500; i++) scoreCase(rnd() % 10000000, rnd() & 0xFF, rnd() % 10000, rnd() & 0xFF, rnd() & 0xFF, 'random ' + i);
equal(S.dzScoreText((() => { const m = new Uint8Array(0x10000); S.dzScoreSet(m, 150); return m; })()), '    150', 'seven-digit panel formatting');
console.log(`ok: score ${checks} assertions`);

// ---- Sprite copies: every one of the 32 sequence entries on both paths. The sequence repeats
// and reorders the eight chunks, so the test derives each entry's chunk from its actual pointer.
equal(DZ_MECH.spriteStream.bytes.length, 56, 'sprite stream length');
equal(DZ_MECH.spriteStream.bytes.join(), Array.from(L.ram.slice(0x9CC4, 0x9CFC)).join(), 'sprite stream bytes');
let spriteCases = 0; const coveredChunks = new Set();
for (let sequence = 0; sequence < 32; sequence++) for (const pathName of ['A', 'B']) {
  const y = sequence * 2, pointer = L.ram[0x9C84 + y] | L.ram[0x9C85 + y] << 8, chunk = (pointer - 0x9CC4) / 7;
  ok(Number.isInteger(chunk) && chunk >= 0 && chunk < 8, `sequence ${sequence} points into the eight-chunk stream`);
  coveredChunks.add(chunk);
  const original = L.ram.slice(), ported = L.ram.slice();
  original[0xB822] = pathName === 'A' ? 1 : 0;
  const processor = cpu(original); processor.call(0x9C2F, { y }, { maxSteps: 1000 });
  const writes = C.dzSpriteCopy(ported, chunk, pathName, DZ_MECH.spriteStream.bytes);
  const base = pathName === 'A' ? 0x50C0 : 0x5240, first = pathName === 'A' ? 6 : 8;
  equal(writes.length, 7, `sprite sequence ${sequence} path ${pathName} write count`);
  writes.forEach((write, i) => {
    equal(write.address, base + first + 3 * i, `sprite sequence ${sequence} path ${pathName} address ${i}`);
    equal(write.source, pointer + i, `sprite sequence ${sequence} path ${pathName} source ${i}`);
  });
  compareRanges(original, ported, [[base, base + 0x3F]], `sprite sequence ${sequence} path ${pathName}`);
  for (let steps = 0; steps <= 7; steps++) {
    const partial = L.ram.slice(), got = C.dzSpriteCopy(partial, chunk, pathName, DZ_MECH.spriteStream.bytes, steps);
    equal(got.length, steps, `sprite partial ${sequence}/${pathName}/${steps}`);
  }
  spriteCases++;
}
equal(coveredChunks.size, 8, 'all eight sprite chunks covered');
console.log(`ok: ${spriteCases} sequence/path sprite copies and every partial prefix`);

// ---- Title icons: install the page's play-snapshot excerpt over the listing's eight-byte gap.
const iconBase = L.ram.slice(), iconData = DZ_MECH.titleIcons;
iconBase.set(iconData.bytes, iconData.source); iconBase.set(iconData.sourceOffsets, 0x88C5); iconBase.set(iconData.copyOffsets, 0x88C9);
let iconCases = 0, iconWrites = 0;
for (let frame = 0; frame < 256; frame++) for (const path of [0, 1]) {
  const original = iconBase.slice(), expected = I.dzTitleIconWrites(iconBase, frame, path), actual = [];
  original[0x40] = frame; original[0xB908] = path;
  const processor = cpu(original), wrx = processor.wrx;
  processor.wrx = function(address, value) { if (address >= 0x4000) actual.push({ address, value }); return wrx.call(this, address, value); };
  processor.call(0x88F6, {}, { maxSteps: 10000, writes: new Uint8Array(65536) });
  equal(actual.length, expected.length, `title frame ${frame} path ${path} write count`);
  for (let i = 0; i < expected.length; i++) {
    equal(actual[i].address, expected[i].address, `title frame ${frame} path ${path} write ${i} address`);
    equal(actual[i].value, expected[i].value, `title frame ${frame} path ${path} write ${i} value`);
  }
  iconCases++; iconWrites += actual.length;
}
equal(iconWrites, 2304, 'title writes over all active cases');
console.log(`ok: ${iconCases} title-icon cases, ${iconWrites} writes`);

// ---- Panel: all inputs, first Y, read count and every displayed byte.
let panelStores = 0;
for (let value = 0; value < 256; value++) {
  const original = L.ram.slice(); original[0xF47F] = value; original[0xB91C] = 0xFF;
  const indices = [], processor = cpu(original);
  processor.call(0x3652, {}, { maxSteps: 10000, hooks: { 0x367B(cpu) { indices.push(cpu.y); } } });
  const expected = P.dzPanel(value, DZ_MECH.panelTable);
  equal(indices.length, 28, `panel ${value} read count`); equal(indices[0], expected.firstY, `panel ${value} first Y`);
  for (let x = 0; x < 28; x++) for (let row = 0; row < 3; row++) {
    const address = [0xBB4E, 0xBB76, 0xBB9E][row] + x;
    equal(original[address], expected.rows[row][x], `panel ${value} row ${row} cell ${x} at ${hex(address)}`); panelStores++;
  }
  equal(new Set(expected.rows[0]).size, 26, `panel ${value} row 0 distinct codes`);
  equal(new Set(expected.rows[1]).size, 26, `panel ${value} row 1 distinct codes`);
  equal(new Set(expected.rows[2]).size, 26, `panel ${value} row 2 distinct codes`);
}
equal(panelStores, 21504, 'panel compared stores');
console.log(`ok: 256 panel inputs, ${panelStores} stores`);

// ---- Title construction: every transpose and page-copy write against the original routines.
{
  const original = L.ram.slice(), ported = L.ram.slice();
  original.fill(0, 0xF800, 0x10000); ported.fill(0, 0xF800, 0x10000);
  original[0x41] = 0; original[0x4A] = 0x40; original[0x4B] = 0xF9;
  const processor = cpu(original), actual = [], originalWrite = processor.wrx;
  processor.wrx = function(address, value) {
    if (address >= 0xF940 && address < 0xFA80) actual.push({ address, value });
    return originalWrite.call(this, address, value);
  };
  processor.call(0x845D, {}, { maxSteps: 10000, writes: new Uint8Array(65536), hooks: { 0x8483(cpu) { cpu.rts(); } } });
  const expected = T.dzTransposeColumns(ported);
  equal(actual.length, 200, 'title transpose original write count'); equal(expected.length, 200, 'title transpose port write count');
  for (let i = 0; i < expected.length; i++) {
    equal(actual[i].address, expected[i].address, `title transpose write ${i} address`);
    equal(actual[i].value, expected[i].value, `title transpose write ${i} value`);
  }
  compareRanges(original, ported, [[0xF940, 0xFA7F]], 'title transpose destination');
  ok(Buffer.from(ported.slice(0xF940, 0xFA80)).equals(Buffer.from(DZ_MECH.titleConstruction.transpose.expected, 'base64')), 'title transpose matches all 320 title-snapshot bytes');
}
{
  const original = L.ram.slice(), ported = L.ram.slice();
  original.fill(0, 0xF800, 0x10000); ported.fill(0, 0xF800, 0x10000);
  const processor = cpu(original), actual = [], originalWrite = processor.wrx;
  processor.wrx = function(address, value) {
    if (address >= 0xFA80 && address <= 0xFEFF) actual.push({ address, value });
    return originalWrite.call(this, address, value);
  };
  processor.call(0x8483, {}, { maxSteps: 20000, writes: new Uint8Array(65536) });
  const expected = T.dzCopyTitlePages(ported);
  equal(actual.length, 1280, 'title page-copy original write count'); equal(expected.length, 1280, 'title page-copy port write count');
  for (let i = 0; i < expected.length; i++) {
    equal(actual[i].address, expected[i].address, `title page-copy write ${i} address`);
    equal(actual[i].value, expected[i].value, `title page-copy write ${i} value`);
  }
  for (const page of DZ_MECH.titleConstruction.pages) {
    compareRanges(original, ported, [[page.destination, page.destination + 255]], `title page ${hex(page.destination)}`);
    ok(Buffer.from(ported.slice(page.destination, page.destination + 256)).equals(Buffer.from(page.expected, 'base64')), `title page ${hex(page.destination)} matches all 256 title-snapshot bytes`);
  }
}
equal(DZ_MECH.titleConstruction.transpose.copiedStretch.bytes, 135, 'title transpose copied-stretch length');
console.log('ok: 40 transpose slices / 200 writes and five title pages / 1280 writes');

// ---- Frame excerpts: exact hashes, trimmed sizes, no ROM, and recorded pointers.
for (const [kind, hash, bytes, runs] of [['play', 'fe342baa085607f677d245416064e3f22b6d700332e1f0215feb623010a5ec75', 3931, 35], ['hof', 'e8158df1ff5b20914a9e41dca3f652526c2f20e5044a0a2ed506fa1f0faf48c9', 2989, 19]]) {
  const frame = DZ_FRAMES[kind], memory = F.dzFrameMemory(frame);
  equal(crypto.createHash('sha256').update(JSON.stringify(frame)).digest('hex'), hash, kind + ' frame SHA-256');
  equal(frame.ram.length, runs, kind + ' RAM run count');
  equal(frame.ram.reduce((sum, region) => sum + Buffer.from(region.b, 'base64').length, 0), bytes, kind + ' base64 byte count');
  equal(Array.from(memory.has).reduce((sum, value) => sum + value, 0), bytes, kind + ' trimmed RAM bytes');
  ok(!Object.hasOwn(frame, 'charrom'), kind + ' contains no character ROM');
}
const play = F.dzFrameMemory(DZ_FRAMES.play), hof = F.dzFrameMemory(DZ_FRAMES.hof);
equal(Array.from(play.mem.slice(0xBBF8, 0xBC00)).map(v => v.toString(16)).join(','), 'f0,f2,f5,f8,f4,f4,fa,f9', 'play bank-2 sprite pointers');
equal(DZ_MECH.playPointers.bank1.pointers.join(','), '0,0,0,0,73,108,0,108', 'play bank-1 sprite pointers');
equal(DZ_MECH.playPointers.slots['5B00'].zeroBytes, 63, 'bank-1 $5B00 is recorded zeroes, not a gap');
equal(Array.from(hof.mem.slice(0xF3F8, 0xF3FD)).map(v => v.toString(16)).join(','), '8b,8c,8d,8e,8f', 'HoF sprite pointers');
equal(DZ_MECH.panelDifferences.length, 25, 'panel font difference count');
equal(DZ_MECH.panelDifferenceGlyphs.length, 15, 'panel affected glyph count');
equal(DZ_MECH.panelDifferenceGlyphs.reduce((sum, glyph) => sum + glyph.differences.length, 0), 25, 'panel glyph differences cover every changed byte');
equal(DZ_MECH.scoreGlyphs.length, 3, 'observed score glyph pairs');
equal(DZ_MECH.soundCopies.length, 4, 'verified sound copy count');
equal(DZ_MECH.titleAwards.length, 9, 'title award rows');
equal(DZ_MECH.bakedFont.glyphs.length, 40, 'baked title-row glyph count');
equal(DZ_MECH.hofAlternative.storeCount, 80, 'alternative HoF setup store count');
equal(Object.keys(DZ_MECH.titleGlyphs).length, 32, 'title glyph excerpt count');
const tiny = { lines: 312, capture: {}, writes: [] }, tinyRGBA = new Uint8Array(9 * 4);
for (let i = 0; i < 9; i++) tinyRGBA.set([1, 2, 3, 255], i * 4);
let compared = dzCompareFrame(tiny, { w: 9, h: 1, line0: 16, px: new Uint8Array(9) }, tinyRGBA, 9, 1);
equal(compared.different, 0, 'comparison majority match'); equal(compared.match, 9, 'comparison match count');
const mismatched = new Uint8Array(9); mismatched[8] = 3;
compared = dzCompareFrame(tiny, { w: 9, h: 1, line0: 16, px: mismatched }, tinyRGBA, 9, 1);
equal(compared.different, 1, 'comparison real mismatch'); equal(compared.match, 8, 'comparison mismatch match count');
tiny.writes = [[16, 14, 0xD020, 0]];
compared = dzCompareFrame(tiny, { w: 9, h: 1, line0: 16, px: mismatched }, tinyRGBA, 9, 1);
equal(compared.different, 0, 'grey dot is not a drawing error'); equal(compared.grey, 1, 'grey dot counted separately');
tiny.writes = [[16, 14, 0xD016, 0]];
compared = dzCompareFrame(tiny, { w: 9, h: 1, line0: 16, px: mismatched }, tinyRGBA, 9, 1);
equal(compared.different, 0, 'mid-line window is not a drawing error'); equal(compared.near, 1, 'mid-line pixel counted separately');
console.log(`ok: frame excerpts and data; ${checks} total assertions`);
