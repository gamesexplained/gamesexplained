#!/usr/bin/env node
// Hold the Gameplay tab's crossing-the-streams widget (GBStreams in reference/ghostbusters-page.js)
// to the game's code and to what the page says about it. The widget runs the game's own routines
// on the kit's 6502 over the committed listing, so this checks what the page adds around them:
// - the memory it builds: the cold start's sprites and letters, byte for byte the recorded frame's;
// - the character ROM excerpt it carries: the same 1,016 bytes the Play tab carries;
// - the rule the page states and the readout it shows (sb.test()): over every height difference
//   the street allows, gaps 0-60 and three places on the street, men facing each other cross the
//   streams exactly when the gap is below $2A less a quarter of the height difference, on either
//   side of each other, and men facing the same way or away from each other never do;
// - a man who is walking is never tested, and the test comes as soon as he stands;
// - the crossed streams: 64 frames of streams alone, then both men slimed, the backpacks empty,
//   message 8 in the panel (YOU CROSSED THE STREAMS, with the game's '!' for '('), and the Slimer
//   off the top of the screen;
// - the Discoveries stance: two men facing the same way, side by side, never cross the streams and
//   hold the Slimer low; in whole busts played through the game's states with the stick, men walked
//   in facing the same way are pushed to 22 pixels apart without a crossing, and the trap catches;
// - the frame it draws puts each man's sprite where the page's pointer looks for him.
// - the moving picture: every pass draws a different picture from the one before, though an earlier
//   picture comes back, which is why streams-browser.js counts pictures rather than compare two looks.
//   node games/c64/ghostbusters/test_streams.js
const path = require('path'), assert = require('assert'), crypto = require('crypto');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const g = game(__dirname);
g.lib('cpu6502', 'c64');
const { C64Cpu: CPU, C64 } = globalThis;
const { GBStreams } = g.run('reference/ghostbusters-page.js', 'GBStreams', 'GBStreams');
const page = g.read('reference/ghostbusters-page.js');
const FRAMES = JSON.parse(page.match(/^ {2}const FRAMES = (\{.*\});$/m)[1]);
const F = FRAMES.beams, image = g.listing().ram;
const bytes = s => Uint8Array.from(Buffer.from(s, 'base64'));
let checks = 0;

// the memory: the cold start alone, before the frame's screen goes on top
{
  const sb = GBStreams.make(image, CPU, { ...F, ram: [] });
  for (const r of F.ram) {
    if (!(r.a >= 0x4000 && r.a < 0x5400) && !(r.a >= 0x5800 && r.a < 0x5A00)) continue;   // sprites, letters
    const b = bytes(r.b);
    for (let i = 0; i < b.length; i++) assert.strictEqual(sb.M[r.a + i], b[i], `cold start: $${(r.a + i).toString(16)}`);
    checks += b.length;
  }
  const play = g.read('play.html').match(/GB_CHARROM = '([^']+)'/)[1];
  assert.strictEqual(GBStreams.CHARROM, play, 'the character ROM excerpt is the Play tab\'s');
  checks++;
}

const sb = GBStreams.make(image, CPU, F), M = sb.M;

// the crossing rule, one pass from two men standing in the firing pose
let cases = 0, crossings = 0;
for (let dy = 0; dy <= 0xC8 - 0xAA; dy++) {
  for (const x1 of [0x20, 0x44, 0x60]) {
    for (let gap = 0; gap <= 60; gap++) {
      const x2 = x1 + gap;
      if (x2 > 0x8C) continue;
      const y1 = 0xAA, y2 = 0xAA + dy;
      const limit = 0x2A - (dy >> 2);
      // [left man faces, right man faces, which man is on the left], and whether the rule tests it
      for (const [fl, fr, swap, tested] of [[0, 1, false, true], [0, 1, true, true], [0, 0, false, false],
        [1, 1, false, false], [1, 0, false, false], [1, 0, true, false]]) {
        if (swap && gap === 0) continue;                         // the same place: man 1 counts as the left one
        const m1 = swap ? [x2, y2] : [x1, y1], m2 = swap ? [x1, y1] : [x2, y2];
        const f1 = swap ? fr : fl, f2 = swap ? fl : fr;
        sb.start({ m1, m2, f1, f2 });
        const shown = sb.test();
        sb.pass();
        const want = tested && gap < limit;
        assert.strictEqual(sb.mode === 'freeze', want,
          `dy ${dy}, x ${x1}, gap ${gap}, faces ${fl}${fr}${swap ? ' swapped' : ''}: crossed ${sb.mode === 'freeze'}, rule ${want}`);
        assert.strictEqual(shown.crossed, want, `the readout, dy ${dy}, gap ${gap}, faces ${fl}${fr}`);
        assert.strictEqual(shown.facing, tested, `the readout's facing, faces ${fl}${fr}${swap ? ' swapped' : ''}`);
        cases++; if (want) crossings++;
      }
    }
  }
}
checks += cases;

// a man walking into the danger zone is tested only when he stands
{
  sb.start();
  sb.moveTo(0, 0x70, 0xBE);                                       // man 2 is at $74
  let walked = 0;
  while (sb.mode === 'streams' && walked < 200) {
    const standing = (M[0x30] & 0xFE) === 0x16 && M[0xAA] === M[0xBA];
    sb.pass(); walked++;
    if (sb.mode === 'freeze') assert(M[0xAA] === 0x70 && M[0xBA] === 0x70, 'the test came where he stopped');
    else assert(!standing || M[0xAC] - M[0xAA] >= 0x2A, 'a standing man inside the limit was tested');
  }
  assert.strictEqual(sb.mode, 'freeze', 'he crossed the streams when he stopped');
  assert(walked > 20, 'he walked there');
  checks++;
}

// the crossed streams
{
  let n = 0;
  while (sb.mode === 'freeze') { sb.pass(); n++; }
  assert.strictEqual(n, 64, 'the streams alone for 64 frames');
  assert.strictEqual(M[0x30], 0x18, 'man 1 slimed'); assert.strictEqual(M[0x31], 0x18, 'man 2 slimed');
  assert.strictEqual(M[0x3E], 0, 'the backpacks empty');
  const text = [];
  for (let i = 0; M[0xE900 + i] !== 0xFF; i++) text.push(M[0xE900 + i]);
  const asText = a => String.fromCharCode(...a.map(v => v === 0 ? 32 : v < 32 ? 64 + v : v));
  assert(asText(text).startsWith('YOU CROSSED THE STREAMS((( FORTUNATELY'), 'message 8: ' + asText(text));
  // the game's character $28 is the '!' of the Activision glyphs ($36A4), not the ROM's '('
  assert.deepStrictEqual([...M.subarray(0x5800 + 0x28 * 8, 0x5800 + 0x29 * 8)], [0x18, 0x18, 0x18, 0x18, 0, 0, 0x18, 0x18]);
  let shown = '', k = 0;
  while ((sb.mode !== 'over' || !shown.includes('STREAMS(((')) && k < 2000) {
    sb.pass(); k++;
    shown = asText([...M.subarray(0x5770, 0x5798)]);
  }
  assert(shown.includes('STREAMS((('), 'the message scrolls along the panel');
  assert.strictEqual(sb.mode, 'over'); assert.strictEqual(M[0xA8], 0); assert.strictEqual(M[0xA9], 0);
  checks += 5;
}

// the frame: man k's sprite where sb.box(5 + k) says, in the picture C64.renderFrame draws
{
  sb.start();
  for (let i = 0; i < 4; i++) sb.pass();
  const colourMem = bytes(F.colour);
  const base = C64.renderFrame({ ...sb.frameNow(), colourMem });
  for (const k of [0, 1]) {
    const keep = M[0x57F8 + 5 + k], b = sb.box(5 + k), was = M.slice(0x7FC0, 0x8000);
    M.fill(0xFF, 0x7FC0, 0x7FFF);                                 // a solid shape, for its outline
    const Fr = sb.frameNow(); M[0x57F8 + 5 + k] = 0xFF;
    const r = C64.renderFrame({ ...Fr, colourMem });
    M.set(was, 0x7FC0); M[0x57F8 + 5 + k] = keep;
    let x0 = 999, y0 = 999, x1 = -1, y1 = -1;
    for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) if (r.px[y * r.w + x] !== base.px[y * r.w + x]) {
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    }
    assert.deepStrictEqual([x0, y0, x1 - x0 + 1, y1 - y0 + 1], [b.x, b.y, b.w, b.h], `man ${k + 1}'s box`);
    checks++;
  }
}

// the moving picture, as the page draws it, over the Slimer's whole route: up, back down the way it
// came, then left and right along one line. Every pass draws a different picture from the one
// before, so the browser check (streams-browser.js) counts the pictures the page shows in a second
// to see it move. Comparing two looks is not enough: the route goes back on itself, so a picture
// comes back that was drawn earlier, and two looks can match while the streams and Slimer move.
{
  sb.start();
  const colourMem = bytes(F.colour), keep = {}, first = new Map();
  let last = null, back = null;
  for (let i = 0; i < 200; i++) {
    const key = crypto.createHash('sha1').update(C64.renderFrame({ ...sb.frameNow(), colourMem, keep }).px).digest('hex');
    assert.notStrictEqual(key, last, `pass ${i} draws the picture of the pass before`);
    if (first.has(key) && i - first.get(key) >= 50 && !back) back = [first.get(key), i];
    if (!first.has(key)) first.set(key, i);
    last = key;
    sb.pass();
  }
  assert(back, 'a picture comes back a second or more after it was first drawn');
  checks += 201;
}

// Discoveries: both men facing left, side by side (GBStreams.SIDE). The streams never cross, the
// Slimer is sent straight down and stays low, and a step to the right turns the left man round
{
  sb.start(GBStreams.SIDE);
  let low = 0;
  for (let i = 0; i < 1500; i++) {
    sb.pass();
    assert.strictEqual(sb.mode, 'streams', 'side by side, the streams never cross');
    if (M[0xA9] >= 0x68) low++;
  }
  const t = sb.test();
  assert(!t.facing && !t.away && !t.walking && t.gap < t.limit, 'the readout: the same way, inside the limit');
  assert(low > 1350, `the Slimer low in ${low} of 1500 passes`);
  sb.moveTo(0, 0x78, 0xBE);
  for (let i = 0; i < 20 && sb.mode === 'streams'; i++) sb.pass();
  assert.strictEqual(sb.mode, 'freeze', 'the left man turns to face the other, and the streams cross');
  checks += 3;
}

// whole busts through the game's own states $19-$1F, the men walked into place with the stick and
// planted with fire, then the stick pushed to close the gap. Men walked in facing the same way are
// brought together until 11 apart (22 pixels) and never cross the streams; the trap still catches
// the Slimer, fired as soon as it is low. Men facing each other cross when the stick closes the gap
let busts = 0;
{
  const H = { 0x19: 0x852B, 0x1A: 0x8562, 0x1B: 0x859B, 0x1C: 0x86A0, 0x1D: 0x8704, 0x1E: 0x875B, 0x1F: 0x8794 };
  const L = 0xFB, R = 0xF7, U = 0xFE, D = 0xFD, NONE = 0xFF, FIRE = 0xEF;
  const bust = (p, seed) => {
    const M = image.slice(), IO = new Uint8Array(0x1000), CHAR = new Uint8Array(0x1000);
    CHAR.set(bytes(GBStreams.CHARROM), 8);
    for (let i = 0; i < F.vic.length; i++) IO[i] = F.vic[i];
    const cpu = new CPU.CPU(M, { port: { dir: 0x2F, data: 0x37 }, io: { read: a => IO[a - 0xD000], write: (a, v) => { IO[a - 0xD000] = v; } }, rom: { char: CHAR } });
    cpu.pc = 0x6000; cpu.run({ until: 0x619A, maxSteps: 3e6 });
    for (const r of F.ram) M.set(bytes(r.b), r.a);
    const STOP = { 0x8D8D: () => true, 0x6FEC: () => true, 0x861E: () => true };
    cpu.pc = 0x84B5; cpu.run({ until: 0x84D3 });
    M[0x3E] = 0x99; M[0x3D] = 3; M[0x11] = 0x10; M[0x6D] = 0;
    M[0xAA] = M[0xBA] = 0x58; M[0xAB] = M[0xBB] = 0xBE; cpu.call(0x9A16, {}, { hooks: STOP });   // the trap down
    M[0xA8] = M[0xB8] = 0x5C; M[0xA9] = M[0xB9] = 0x50;
    M[0xC8 + M[0x6E]] |= 0x0C; M[0x7C] = 0xFF;                   // a Slimer in the building
    M[0x3A] = 0x19; M[0x06] = seed & 255; M[0x09] = seed >> 8;
    let crossed = false;
    const frame = stick => {
      M[0x09] = (M[0x09] + 1) & 255; M[0x33] = stick;
      cpu.pc = 0x8ED4; cpu.run({ until: 0x8EDE });                // irq_game's random byte
      cpu.call(H[M[0x3A]], {}, { hooks: STOP });
      if (cpu.pc === 0x861E) crossed = true;
    };
    // man k walks to (x, y), his last step towards `face` (1 left, 0 right), and is planted
    const place = (k, x, y, face) => {
      const t = 0xBA + 2 * k, at = () => M[0xAA + 2 * k] === M[t] && M[0xAB + 2 * k] === M[t + 1];
      const pre = face ? x + 6 : x - 6;
      for (let i = 0; i < 300 && M[t] !== pre; i++) frame(M[t] < pre ? R : L);
      for (let i = 0; i < 300 && M[t + 1] !== y; i++) frame(M[t + 1] < y ? D : U);
      for (let i = 0; i < 300 && !at(); i++) frame(NONE);
      for (let i = 0; i < 300 && M[t] !== x; i++) frame(M[t] < x ? R : L);
      for (let i = 0; i < 300 && !at(); i++) frame(NONE);
      frame(FIRE); frame(NONE);
    };
    place(0, p.x1, 0xBE, p.f1); place(1, p.x2, 0xC2, p.f2);
    assert.strictEqual(M[0x3A], 0x1B, 'both men planted, the streams on');
    assert.deepStrictEqual([M[0x30], M[0x31]], [0x16 | p.f1, 0x16 | p.f2], 'each faces the way he last walked');
    for (let i = 0; i < 120 && !crossed; i++) frame(M[0xBC] > M[0xBA] ? L : R);
    const gap = Math.abs(M[0xBC] - M[0xBA]);
    let out = crossed ? 'crossed' : 'no catch';
    for (let i = 0; i < 2000 && out === 'no catch'; i++) {
      if (M[0x3A] === 0x1E) out = 'caught';
      else if (M[0x3A] === 0x1D) out = 'missed';
      else frame(M[0x3A] === 0x1B && M[0xA9] >= 0x6C ? FIRE : NONE);
      if (crossed) out = 'crossed';
    }
    busts++;
    return { gap, out };
  };
  for (const [f1, f2, x1, x2] of [[1, 1, 0x50, 0x70], [0, 0, 0x50, 0x70]]) {
    const outs = {};
    for (let seed = 1; seed < 40000; seed += 3999) {
      const r = bust({ x1, x2, f1, f2 }, seed);
      assert.strictEqual(r.gap, 11, 'the stick brings men facing the same way to 11 apart');
      outs[r.out] = (outs[r.out] || 0) + 1;
    }
    assert(!outs.crossed && outs.caught > 0, `facing ${f1 ? 'left' : 'right'}: ${JSON.stringify(outs)}`);
    checks += 11;
  }
  const r = bust({ x1: 0x50, x2: 0x7C, f1: 0, f2: 1 }, 1);
  assert(r.out === 'crossed' && r.gap < 0x2A, 'men facing each other cross when the stick closes the gap');
  checks++;
}

console.log(`OK - crossing the streams: ${cases} standing pairs (${crossings} crossed), a walk, the crossed streams, men side by side, ${busts} whole busts, the memory, the frame and the moving picture; ${checks} checks`);
