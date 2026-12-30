'use strict';
// The Play tab as it is published, on a clean checkout: the page's own port (its block
// port/src/mm.js) beside the game's own code, and the page's machine (port/page/runtime.js) with the
// pacing and the memory the page carries. The game runs on the kit's Spectrum
// (kit/spectrum/machine.js) from the committed listing, the ROM's font from rom-excerpt.json, at its
// entry ($8400), as the BASIC loader leaves it.
// - The lockstep (kit/spectrum/lockstep.js): memory compared at the start of every pass, through
//   the title screen and a game of random keys held for random times (left, right, jump, the
//   tune's switch, the pause), through the cheat typed and a tour of the caverns by its teleport,
//   with a Kempston interface, and through a tour that puts Willy on each item and then the portal
//   of every cavern in turn to the ending (port/test/scenarios.js).
// - The page alone through the same plans and the same tour: no frame throws, no stretch it meets
//   lacks a cost, and the page on the whole memory, its code not blanked, runs the same.
// - The pace: from the entry, ENTER on the title screen and the same keys at the start of each pass
//   on the game and on the page; the frame each pass starts in on the page within 3 % of the game's.
// - The sound: the page's beeper changes during play, the tune on.
// The port's own tests (port/test) hold the port to the game for much longer: 84,000 passes, every
// write to the beeper, and the pacing's fit.
//   node games/spectrum/manic-miner/test_play.js
const path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const { Machine } = require(path.join(ROOT, 'kit/spectrum/machine.js'));
const { Lockstep, describe } = require(path.join(ROOT, 'kit/spectrum/lockstep.js'));
const { randomPlayer, cheatTour } = require('./port/test/plans.js');
const { tour } = require('./port/test/scenarios.js');
const g = game(__dirname);
globalThis.window = globalThis;
const PAGE = 'play.html', page = g.read(PAGE);
for (const b of ['port/src/mm.js', 'port/page/runtime.js']) if (!page.includes('/* ' + b + ' */')) { console.log('FAIL: play.html has no ' + b); process.exit(1); }
const { MMPort } = g.run(PAGE, 'port/src/mm.js', 'MMPort');
const { MMPage } = g.run(PAGE, 'port/page/runtime.js', 'MMPage');
const cost = JSON.parse(/^window\.MM_COST = ([\s\S]*?);\n<\/script>/m.exec(page)[1]);
const data = JSON.parse(/<script type="application\/json" id="mm-data">([^<]*)<\/script>/.exec(page)[1]);
const excerpt = g.json('rom-excerpt.json');

let fails = 0;
const fail = (...w) => { fails++; console.log('FAIL', ...w); };
const FRAME = 69888, LOOP = 0x870E;

// the game at its entry, from the listing
const L = g.listing();
const ROM = new Uint8Array(16384);
ROM.set(Buffer.from(excerpt.hex, 'hex'), excerpt.from);
function machine(kempston) {
  const ram = new Uint8Array(65536);
  ram.set(L.ram.subarray(0x8000), 0x8000);
  ram.fill(0x38, 0x5800, 0x5B00);
  const m = new Machine({ ram, regs: { pc: 0x8400, sp: 0x752F }, passAt: LOOP, rom: ROM,
    romRanges: [[excerpt.from, excerpt.from + excerpt.hex.length / 2]] });
  m.joy = 0;
  if (kempston) { const pin = m.portIn.bind(m); m.portIn = p => ((p & 0xFF) === 0x1F ? m.joy & 0x1F : pin(p)); }
  return m;
}

// ---- the lockstep: the page's port beside the game. A poke writes the game's memory and the port's
// alike at the start of a pass, after the compare (the tour's moves of Willy).
function lockstep(name, { plan, poke }, passes, kempston = false) {
  const m = machine(kempston);
  const P = MMPort.makePort(new Uint8Array(65536), null);
  const ls = new Lockstep({ machine: m, port: P, program: p => p.program('begin'), checkpoints: MMPort.CHECKPOINTS,
    entry: 0x8400, stack: [0x9C00, 0x9CFF], passAt: LOOP });
  const put = (a, v) => { m.ram[a] = v & 255; P.M[a] = v & 255; };
  let pass = 0, last = -1, ending = 0;
  const apply = (frame, atPass) => {
    if (atPass && poke) poke({ pass, frame, M: m.ram, put });
    const w = plan({ pass, frame, M: m.ram }) || {};
    m.releaseAll(); for (const k of w.keys || []) m.press(k);
    m.joy = w.joy || 0;
  };
  const r = ls.run({ passes, onPass(n) {
    pass = n; apply(m.frames, true);
    if (last === 19 && m.ram[0x8407] === 0) ending++;
    last = m.ram[0x8407];
  }, onFrame(f) { apply(f, false); } });
  if (!r.ok || r.diverged) fail('lockstep ' + name + ': ' + describe(r));
  else console.log('ok   lockstep ' + name + ': ' + describe(r) + ', cavern ' + m.ram[0x8407] + ' at the end' + (ending ? ', the ending ' + ending + ' time' + (ending > 1 ? 's' : '') : ''));
}
lockstep('random keys', { plan: randomPlayer(1) }, 1000);
lockstep('the cheat and its teleport', { plan: cheatTour(2) }, 900);
lockstep('Kempston', { plan: randomPlayer(101, { kempston: true }) }, 500, true);
lockstep('the tour of the items and portals', tour({ seed: 1 }), 1650);

// ---- the page alone: the same plans, and the tour with its pokes, through the ending. Beside it the
// same page on the whole 32 KB the tape loads, its code not blanked: the memory outside the code
// and the clock the same at every frame, so the port reads nothing of what the page leaves out.
const full = { ...data, ram: Buffer.from(L.ram.subarray(data.from)).toString('base64') };
const CODE = [0x85CC, 0x9D00];
function pageAlone(name, scene, frames, untilEnding = false) {
  // each page has its own plan and pokes, the same scene made again
  const make = d => {
    const { plan, poke } = scene();
    const o = { pass: 0, plan };
    o.rt = MMPage.create({ data: d, cost, onCheckpoint(cp) {
      if (cp !== LOOP) return;
      o.pass++;
      if (poke) poke({ pass: o.pass, M: o.rt.M, put: (a, v) => { o.rt.M[a] = v & 255; } });
    } });
    return o;
  };
  const one = make(data), other = make(full), rt = one.rt;
  let threw = null, last = -1, ending = 0, f = 0, apart = null;
  const caverns = new Set();
  const part = (M, from, to) => Buffer.from(M.buffer, M.byteOffset + from, to - from);
  const same = () => rt.t === other.rt.t &&
    Buffer.compare(part(rt.M, 0, CODE[0]), part(other.rt.M, 0, CODE[0])) === 0 &&
    Buffer.compare(part(rt.M, CODE[1], 0x10000), part(other.rt.M, CODE[1], 0x10000)) === 0;
  for (; f < frames && !threw && !apart && !(untilEnding && ending); f++) {
    for (const o of [one, other]) {
      const w = o.plan({ pass: o.pass, frame: f, M: o.rt.M }) || {};
      o.rt.input.keys = new Set(w.keys || []); o.rt.input.joy = w.joy || 0;
      try { o.rt.runFrame(); } catch (e) { threw = e; fail('page ' + name + (o === other ? ' on the whole memory' : '') + ', frame ' + f + ': ' + e.message); break; }
    }
    if (!threw && !same()) { apart = f; fail('page ' + name + ': frame ' + f + ' differs from the page on the whole memory'); }
    const c = rt.M[0x8407];
    caverns.add(c);
    if (last === 19 && c === 0) ending++;
    last = c;
  }
  if (untilEnding && !ending) fail('page ' + name + ': no ending in ' + frames + ' frames');
  if (rt.missing.size) fail('page ' + name + ': stretches with no cost: ' + [...rt.missing].join(', '));
  if (!threw && !apart && !rt.missing.size) console.log('ok   page ' + name + ': ' + f + ' frames, ' + one.pass + ' passes, ' + caverns.size + ' caverns' + (ending ? ' and the ending' : '') + ', every stretch costed, the same as on the whole memory');
}
pageAlone('random keys', () => ({ plan: randomPlayer(1) }), 5000);
pageAlone('the cheat and its teleport', () => ({ plan: cheatTour(2) }), 6000);
pageAlone('the tour to the ending', () => tour({ seed: 1 }), 20000, true);

// ---- the pace: from the entry, ENTER held from frame 100 until the game starts, then the same keys
// at the start of each pass on both (an action from a table, by the pass's number)
function pace(passes) {
  const r = require('./port/test/plans.js').rng(7);
  const acts = [[], ['O'], ['P'], ['SPACE'], ['O', 'SPACE'], ['P', 'SPACE'], ['H']];
  const table = [];
  while (table.length < passes + 1) { const a = acts[Math.floor(r() * acts.length)], n = a[0] === 'H' ? 1 : 1 + Math.floor(r() * 12); for (let i = 0; i < n; i++) table.push(a); }
  // the game
  const m = machine(false), game = [];
  m.onPass = mm => { game.push(mm.cpu.tstates / FRAME); mm.releaseAll(); for (const k of table[game.length]) mm.press(k); };
  while (!game.length && m.frames < 3000) { if (m.frames >= 100) m.press('ENTER'); m.runFrames(1); }
  while (game.length < passes && m.frames < 20000) m.runFrames(1);
  // the page
  const pg = [];
  const rt = MMPage.create({ data, cost, onCheckpoint(cp, t) {
    if (cp !== LOOP) return;
    pg.push(t / FRAME);
    rt.input.keys = new Set(table[pg.length]);
  } });
  while (!pg.length && rt.frame < 3000) { rt.input.keys = new Set(rt.frame >= 100 ? ['ENTER'] : []); rt.runFrame(); }
  while (pg.length < passes && rt.frame < 20000) rt.runFrame();
  if (pg.length < passes || game.length < passes) return fail('pace: ' + game.length + ' passes on the game, ' + pg.length + ' on the page');
  let worst = 0, at = 0;
  for (const p of [10, 50, 100, 200, 400, passes - 1]) {
    const e = (pg[p] - pg[0] - (game[p] - game[0])) / (game[p] - game[0]);
    if (Math.abs(e) > Math.abs(worst)) { worst = e; at = p; }
  }
  const msg = 'pace: the first pass at frame ' + pg[0].toFixed(1) + ' on the page, ' + game[0].toFixed(1) + ' on the game; pass ' + (passes - 1) +
    ' ' + (pg[passes - 1] - pg[0]).toFixed(1) + ' frames after it on the page, ' + (game[passes - 1] - game[0]).toFixed(1) +
    ' on the game; the furthest apart ' + (worst * 100).toFixed(2) + ' % at pass ' + at;
  if (Math.abs(worst) > 0.03 || Math.abs(pg[0] - game[0]) > 0.05 * game[0]) fail(msg); else console.log('ok   ' + msg);
}
pace(600);

// ---- the sound: the tune plays through the beeper in play
{
  const rt = MMPage.create({ data, cost });
  let edges = 0;
  rt.onBeep(() => edges++);
  for (let f = 0; f < 600; f++) { rt.input.keys = new Set(f >= 100 && f < 110 ? ['ENTER'] : []); rt.runFrame(); }
  if (edges < 1000) fail('sound: ' + edges + ' changes of the beeper in 600 frames');
  else console.log('ok   sound: ' + edges + ' changes of the beeper in the first 600 frames');
}

// ---- the other tabs: How it works, Sound, Caverns, Graphics and Discoveries draw and play with the same
// port, and the page code they share (port/page/view.js). Every copy of each block is the same, and
// the files here are the copies (port/scripts/embed.js puts them in). What they show comes out of
// the port on the listing: the tunes as the game's routines play them, the scenes as it runs them.
{
  const fs = require('fs');
  for (const [block, file] of [['port/src/mm.js', 'port/src/mm.js'], ['port/page/view.js', 'port/page/view.js']]) {
    const { text, pages } = g.sameBlock(block);
    const own = '/* ' + block + ' */\n' + fs.readFileSync(path.join(__dirname, file), 'utf8').replace(/<\/script/gi, '<\\/script');
    if (text.trim() !== own.trim()) fail(block + ': the pages\' copy differs from ' + file + ' (node port/scripts/embed.js)');
    else console.log('ok   ' + block + ': the same in ' + pages.join(', '));
  }
  const { MMView } = g.run('how-it-works.html', 'port/page/view.js', 'MMView');
  const mem = MMView.memory(L.ram, excerpt);
  const title = MMView.titleTune(mem);
  const secs = title.T / 3.5e6;
  if (title.notes.length !== 95 || Math.abs(secs - 20.25) > 0.1) fail('title tune: ' + title.notes.length + ' notes in ' + secs.toFixed(2) + ' s');
  else console.log('ok   title tune: 95 notes, ' + title.edges.length + ' changes of the beeper, ' + secs.toFixed(2) + ' s');
  // the scenes the Sound tab plays: each ends as the game would
  const at = (row, col) => P => { const M = P.M, a = 0x5C00 + row * 32 + col; M[0x8068] = row * 16; M[0x806C] = a & 255; M[0x806D] = a >> 8; M[0x806B] = 0; M[0x8069] = 0; };
  const portal = P => { const M = P.M; for (let a = 0x8075; M[a] !== 0xFF; a += 5) M[a] = 0; const c = M[0x80B0] | M[0x80B1] << 8;
    M[0x8068] = ((c - 0x5C00) >> 5) * 16; M[0x806C] = c & 255; M[0x806D] = c >> 8; M[0x806B] = 0; };
  // with a pass run first, every frame shows the cavern: none keeps the title screen's middle third
  const titleMid = MMView.title(mem).slice(0x4800, 0x5000).join();
  for (const [name, n, opts, go] of [['fall', 0, { warm: 1, passes: 30, before: at(4, 5) }, 'MANDEAD'], ['air bonus', 0, { warm: 1, passes: 3, before: portal }, 'NXSHEET'],
    ['the ending', 19, { warm: 1, passes: 3, before: portal }, 'NXSHEET']]) {
    const r = MMView.scene(mem, n, opts);
    const titled = r.frames.filter(f => f.screen.slice(0x800, 0x1000).join() === titleMid).length;
    if (r.go !== go || r.edges.length < 100 || titled) fail('scene ' + name + ': ' + r.go + ', ' + r.edges.length + ' changes of the beeper, ' + titled + ' frames of the title screen');
    else console.log('ok   scene ' + name + ': ends in ' + go + ', ' + r.edges.length + ' changes of the beeper, ' + (r.T / 3.5e6).toFixed(2) + ' s');
  }
  // the Discoveries tab's drop: walking off the ledge at row 7, column 2 of Central Cavern lands, jumping off it kills
  const drop = jump => { let out = 'none', last = 0; MMView.scene(mem, 0, { passes: 60, keys: k => jump && k < 1 ? ['SPACE', 'P'] : ['P'], before: at(7, 2),
    each: (P, k, g2) => { const a = P.M[0x806B]; if (out === 'none' && g2 === 'MANDEAD') out = 'dies at ' + last; else if (out === 'none' && last >= 2 && a === 0) out = 'lands at ' + last; if (a >= 2 && a !== 0xFF) last = a; } }); return out; };
  const walk = drop(false), jump = drop(true);
  if (walk !== 'lands at 10' || jump !== 'dies at 14') fail('drop: walking off ' + walk + ', jumping off ' + jump);
  else console.log('ok   drop: walking off the ledge ' + walk + ', jumping off it ' + jump);
}

if (fails) { console.log(fails + ' failed'); process.exit(1); }
console.log('all passed');
