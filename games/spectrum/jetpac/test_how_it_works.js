'use strict';
// The recordings How it works and Sound play, made again from the listing and held to the page's copy. Each
// is the game's own code run on the kit's 48K machine (kit/spectrum/machine.js) from the loader's
// hand-over, with the listing's bytes, the ROM's bytes Play carries (play.html, jp-data) and Play's
// stand-in for the ROM's interrupt routine (FRAMES moved on, its T-states taken, as test_play.js):
// - the sounds: every write to the ULA's port while the game plays, with the T-state of each call
//   of a sound routine (the laser $681E, the pick-up $6803, a part or pod landing $67FD, a bonus
//   item $6809, the engine $67ED, the explosions' sound record $6834), and for each sound the first
//   time it plays with no other sound near it: the speaker's edges (bit 4 of the port), as the
//   T-states between them. The take-off is every engine call while the rocket's record is type 10.
// - the frame: a moment of play with Jetman, a laser, aliens and an item on the move, the screen's
//   6,912 bytes and the records at $5D00-$5D87 as the game left them at the end of that frame.
// - the flights: for each of the eight waves, a game started on that level (at start_level $60A9,
//   as port/test/lib.js's atLevel does) and played by a seeded player that never fires; an alien
//   that touches Jetman is sent on (alien_hits_jetman $648D returns at once), so that he is not
//   killed and the aliens keep coming. Each pass: the frames it took, Jetman's type, x and y, and
//   each alien's type, x, y and colour; with the wave's pre-shifted alien pictures ($5E00-$5ECB)
//   and the screen with only the ledges on it, as draw_level ($60BA) leaves it.
// - the loading notes: the longest run of the speaker's edges in the events of the tape load that
//   How it works carries (tape-load-data; kit/spectrum/test_tapeload.js holds it to the tape).
//   node games/spectrum/jetpac/test_how_it_works.js           (check the pages)
//   node games/spectrum/jetpac/test_how_it_works.js --write   (write the recordings into the pages)
const path = require('path'), fs = require('fs');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const { Machine } = require(path.join(ROOT, 'kit/spectrum/machine.js'));
const g = game(__dirname);
const play = g.read('play.html');
const cost = JSON.parse(/^window\.JP_COST = ([\s\S]*?);\n<\/script>/m.exec(play)[1]);
const data = JSON.parse(/<script type="application\/json" id="jp-data">([^<]*)<\/script>/.exec(play)[1]);
const PASS = 0x6345;
const b64 = s => new Uint8Array(Buffer.from(s, 'base64'));
const enc = a => Buffer.from(a).toString('base64');

const L = g.listing();
const rom = new Uint8Array(0x4000);
for (const r of data.rom) rom.set(b64(r.bytes), r.from);
function gameMachine() {
  const ram = L.ram.slice();
  ram[0x5C36] = 0x00; ram[0x5C37] = 0x3C;
  ram[0x5C78] = 0x41; ram[0x5C79] = 0x83; ram[0x5C7A] = 0;
  const m = new Machine({ ram, rom, passAt: PASS, regs: { pc: 0x61E5, sp: 0x5FFC, iy: 0x5C3A, im: 1, iff1: 1, iff2: 1, i: 0x3F } });
  m.hooks[0x0038] = mm => {
    const r = mm.ram, v = (r[0x5C78] | r[0x5C79] << 8) + 1;
    r[0x5C78] = v & 255; r[0x5C79] = (v >> 8) & 255;
    if (v > 0xFFFF) r[0x5C7A] = (r[0x5C7A] + 1) & 255;
    mm.cpu.tstates += cost.irq || 0;
    mm.cpu.iff1 = mm.cpu.iff2 = 1; mm.ret();
    return false;
  };
  return m;
}
function makeRnd(seed) {
  let s = seed >>> 0 || 1;
  return n => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return Math.floor(s / 4294967296 * n); };
}
// a seeded player: 5 at the menu, then a move every 12 to 40 frames (left Z, right X, thrust Q,
// fire A, hover 1); fire left out when asked
function player(seed, fire = true) {
  const moves = [[], ['X'], ['Z'], ['Q'], ['Q', 'X'], ['Q', 'Z'], ['A'], ['A', 'Q'], ['A', 'X', 'Q'], ['A', 'Z'], ['1'], ['1', 'A'], ['Q'], ['Q', 'A']]
    .map(k => fire ? k : k.filter(x => x !== 'A'));
  const rnd = makeRnd(seed);
  let next = 40;
  return (f, m) => {
    if (f < 30) return;
    if (f < 36) { m.releaseAll(); m.press('5'); return; }
    const k = f % 400; if (f > 100 && k >= 200 && k < 206) m.press('5');   // after a game over
    if (f >= next) { m.releaseAll(); for (const key of moves[rnd(moves.length)]) m.press(key); next = f + 12 + rnd(29); }
  };
}

// ---- the sounds
function sounds() {
  const m = gameMachine(), log = [];
  m.ulaLog = [];
  const at = (name) => mm => { log.push({ t: mm.cpu.tstates, name, a: mm.cpu.a, rocket: mm.ram[0x5D30] }); return false; };
  m.hooks[0x681E] = at('laser'); m.hooks[0x6803] = at('pickup'); m.hooks[0x67FD] = at('part');
  m.hooks[0x6809] = at('bonus'); m.hooks[0x67ED] = at('engine'); m.hooks[0x6834] = at('start');
  const p = player(31);
  let launched = 0;
  m.onPass = mm => {
    // a rocket sent up every 300 passes: half way, the one on the pad with Jetman alive is built
    // and fuelled, and he goes up in it at the end (port/test's sessions do the same)
    const M = mm.ram, n = mm.passes;
    if (M[0x5D30] === 9 && (M[0x5D00] & 0x3F)) {
      if (n % 300 === 150) { M[0x5D34] = 3; M[0x5D35] = 6; }
      if (n % 300 === 299 && M[0x5D35] === 6) { M[0x5D30] = 10; M[0x5D00] = 0; M[0x5DF1] = (M[0x5DF1] + 1) & 255; launched++; }
    }
    return false;
  };
  for (let f = 0; f < 12000; f++) { p(f, m); m.runFrames(1); }
  // what each call is: the explosions' record is the rising sound for A = 0 and the low one for 1
  const named = log.map(e => Object.assign({}, e, { name: e.name === 'start' ? (e.a ? 'low' : 'rising') : e.name === 'engine' && e.rocket === 10 ? 'takeoff' : e.name }));
  const FR = m.FRAME, ula = m.ulaLog;
  function edges(t0, t1) {
    const out = [];
    let level = null, last = t0;
    for (const [t, v] of ula) {
      if (t < t0 || t > t1) continue;
      const b = (v >> 4) & 1;
      if (b === level) continue;
      out.push([t - last, b]); last = t; level = b;
    }
    return out;
  }
  const out = {}, gap = 2 * FR;
  for (const want of ['laser', 'pickup', 'part', 'bonus', 'rising', 'low', 'takeoff']) {
    for (let i = 0; i < named.length && !out[want]; i++) {
      const e = named[i];
      if (e.name !== want) continue;
      let t0 = e.t, t1;
      if (want === 'takeoff') {
        let j = i; while (j + 1 < named.length && named[j + 1].name === 'takeoff') j++;
        t1 = named[j].t + FR;
      } else t1 = e.t + (want === 'rising' || want === 'low' ? 5 * FR : FR);
      const near = named.filter(o => o !== e && o.t > t0 - gap && o.t < t1 + gap && !(want === 'takeoff' && o.name === 'takeoff'));
      if (near.length) continue;
      const ed = edges(t0, t1);
      if (ed.length < 4) continue;
      // trim to the last edge, and start at the first
      const first = ed[0][0]; ed[0][0] = 0;
      out[want] = { edges: ed, at: t0 + first };
    }
  }
  // the laser held down for a second: a game started, Jetman's wait over, then fire held for 50
  // frames with the aliens' records emptied each frame, so that nothing else sounds
  const h = gameMachine();
  h.ulaLog = [];
  let calls = 0;
  for (const a of [0x6803, 0x67FD, 0x6809, 0x67ED, 0x6834]) h.hooks[a] = () => { calls++; return false; };
  for (let f = 0; f < 40; f++) { if (f >= 30 && f < 36) h.press('5'); else h.releaseAll(); h.runFrames(1); }
  for (let f = 0; f < 400 && (h.ram[0x5DD7] || !(h.ram[0x5D00] & 0x3F)); f++) h.runFrames(1);
  const calm = () => { for (let a = 0x5D50; a < 0x5D80; a += 8) h.ram[a] = 0; };
  calm(); h.runFrames(4); calm();
  const t0 = h.cpu.tstates, c0 = calls;
  h.press('A');
  for (let f = 0; f < 50; f++) { calm(); h.runFrames(1); }
  h.releaseAll();
  const held = [];
  let level = null, last = null;
  for (const [t, v] of h.ulaLog) {
    if (t < t0) continue;
    const b = (v >> 4) & 1;
    if (b === level) continue;
    held.push([last === null ? 0 : t - last, b]); last = t; level = b;
  }
  if (calls === c0) out.fire = { edges: held, at: t0 };
  return { out, launched };
}

// ---- the frame
function frame() {
  const m = gameMachine(), p = player(7);
  // the rocket put together as each game begins, as it is once both parts are in: three parts
  // ($5D34), the two records that held them emptied, and one pod of fuel in; then the game's own
  // build_rocket ($6EF9) called with A = $18, as a part's landing calls it ($659C), so that the
  // pictures of a falling item ($5ECC) are the fuel pod's
  m.onPass = mm => {
    const M = mm.ram, c = mm.cpu;
    if (M[0x5D30] === 9 && M[0x5D34] === 1 && M[0x5D38] === 4 && M[0x5D3E] === 16) {
      M[0x5D34] = 3; M[0x5D35] = 1; M[0x5D38] = 0; M[0x5D40] = 0;
      c.sp = (c.sp - 2) & 0xFFFF; M[c.sp] = PASS & 255; M[c.sp + 1] = PASS >> 8;
      c.a = 0x18; c.pc = 0x6EF9;
    }
    return false;
  };
  for (let f = 0; f < 20000; f++) {
    p(f, m); m.runFrames(1);
    const M = m.ram;
    if (f < 600 || !(M[0x5D00] & 0x3F) || M[0x5DD7]) continue;
    let aliens = 0, lasers = 0;
    for (let a = 0x5D50; a < 0x5D80; a += 8) if (M[a] && (M[a] & 0x3F) !== 8 && M[a + 1] > 16 && M[a + 1] < 232) aliens++;
    for (let a = 0x5D08; a < 0x5D28; a += 8) if (M[a]) lasers++;
    // the rocket built and partly fuelled, a fuel pod on its way and a bonus item out
    const items = M[0x5D38] === 4 && M[0x5D3E] === 0x18 && M[0x5D40] === 14 && M[0x5D35] > 0;
    if (aliens >= 3 && lasers >= 1 && items && M[0x5D30] === 9 && (M[0x5D00] & 0x3F) === 1)
      return { f, screen: enc(M.subarray(0x4000, 0x5B00)), records: enc(M.subarray(0x5D00, 0x5D88)), level: M[0x5DF0] };
  }
  return null;
}

// ---- the flights
function flight(level, passes) {
  const m = gameMachine(), p = player(100 + level, false);
  m.hooks[0x60A9] = mm => {
    const Lv = mm.ram[0x5DF0];
    if ((Lv & 7) === 0 && Lv < 8 && level) { mm.ram[0x5DF0] = level; if (level & 3) mm.cpu.pc = 0x60B0; }
    return false;
  };
  m.hooks[0x648D] = mm => { mm.ret(); return false; };
  let ledges = null, gfx = null, rows = [], lastFrames = 0, started = false;
  m.onPass = mm => {
    const M = mm.ram;
    if (!ledges && M[0x5DF0] === level) {
      ledges = M.slice(0x4000, 0x5B00); gfx = M.slice(0x5E00, 0x5ECC);
    }
    if (!started) { if (ledges) for (let a = 0x5D50; a < 0x5D80; a += 8) if (M[a]) started = true; if (!started) { lastFrames = mm.frames; return false; } }
    const row = [mm.frames - lastFrames, M[0x5D00], M[0x5D01], M[0x5D02]];
    for (let a = 0x5D50; a < 0x5D80; a += 8) row.push(M[a], M[a + 1], M[a + 2], M[a + 3]);
    rows.push(row); lastFrames = mm.frames;
    return rows.length >= passes;
  };
  for (let f = 0; f < 20000 && rows.length < passes; f++) { p(f, m); m.runFrames(1); }
  return { level, ledges: enc(ledges), gfx: enc(gfx), passes: enc(Uint8Array.from(rows.flat())) };
}

// the ROM's BEEPs of the BASIC loader: the edges less than 30 ms apart that make the longest run
function loadingNotes() {
  const ev = JSON.parse(/<script type="application\/json" id="tape-load-data">([^<]*)<\/script>/.exec(g.read('how-it-works.html'))[1]).events;
  const runs = [];
  let t = 0, level = null, run = null;
  for (let i = 0; i < ev.length; i += 3) {
    t += ev[i];
    if (ev[i + 1] !== 0) continue;
    const b = (ev[i + 2] >> 4) & 1;
    if (b === level) continue;
    level = b;
    if (!run || t - run.last > 0.03 * 3.5e6) { run = { last: t, edges: [[0, b]] }; runs.push(run); }
    else { run.edges.push([t - run.last, b]); run.last = t; }
  }
  return runs.reduce((a, r) => (r.edges.length > a.edges.length ? r : a), { edges: [] }).edges;
}

const made = { sounds: sounds().out, frame: frame(), flights: [0, 1, 2, 3, 4, 5, 6, 7].map(l => flight(l, 300)) };
// every wave starts on the same screen of ledges: the page keeps it once
made.ledges = made.flights[0].ledges;
for (const f of made.flights) { if (f.ledges !== made.ledges) made.ledges = null; }
if (made.ledges) for (const f of made.flights) delete f.ledges;
let fails = 0;
const fail = (...w) => { fails++; console.log('FAIL', ...w); };
for (const k of ['laser', 'fire', 'pickup', 'part', 'bonus', 'rising', 'low', 'takeoff'])
  if (!made.sounds[k]) fail('no clean recording of the ' + k + ' sound');
  else console.log(k + ': ' + made.sounds[k].edges.length + ' edges, ' + (made.sounds[k].edges.reduce((s, e) => s + e[0], 0) / 3.5e6).toFixed(3) + ' s');
if (!made.frame) fail('no moment of play with Jetman, a laser, three aliens and an item');
else console.log('the frame: frame ' + made.frame.f + ', level ' + made.frame.level);
for (const fl of made.flights) console.log('wave ' + (fl.level + 1) + ': ' + (b64(fl.passes).length / 28) + ' passes');

if (process.env.HW_DUMP) fs.writeFileSync(process.env.HW_DUMP, JSON.stringify(made));
// Sound carries the sounds, and How it works the rest
const { sounds: made_sounds, ...rest } = made;
made_sounds.loading = { edges: loadingNotes() };
console.log('loading: ' + made_sounds.loading.edges.length + ' edges');
for (const [PAGE, part] of [['sound.html', { sounds: made_sounds }], ['how-it-works.html', rest]]) {
const json = JSON.stringify(part);
const html = fs.readFileSync(path.join(__dirname, PAGE), 'utf8');
const re = /(<script type="application\/json" id="hw-data">)([^<]*)(<\/script>)/;
if (process.argv.includes('--write')) {
  if (!re.test(html)) { console.log('FAIL: ' + PAGE + ' has no hw-data block'); process.exit(1); }
  fs.writeFileSync(path.join(__dirname, PAGE), html.replace(re, (_, a, b, c) => a + json + c));
  console.log('wrote the recordings into ' + PAGE + ' (' + json.length + ' characters)');
} else {
  const m = re.exec(html);
  if (!m) fail(PAGE + ' has no hw-data block');
  else if (m[2] !== json) fail(PAGE + ': the recordings differ from the ones the listing makes now (run with --write)');
  else console.log(PAGE + ': the recordings are the ones the listing makes');
}
}
console.log(fails ? fails + ' check(s) failed' : 'all How it works recordings hold');
process.exitCode = fails ? 1 : 0;
