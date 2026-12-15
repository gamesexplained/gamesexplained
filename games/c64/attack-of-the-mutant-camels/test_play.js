#!/usr/bin/env node
// Hold the Play tab's port of the whole game (reference/amc-core.js and its groups, amc-g*.js, loaded
// as play.html loads them) against the game's own code, in the kit's lockstep (kit/c64/lockstep.js),
// and its page runtime (reference/amc-play.js) against the game's pace.
//
// The game runs on the kit's C64 from the bytes in the committed listing, started at $1000 with the
// KERNAL banked in ($01 = $27, as the tape's loader leaves it), the KERNAL's bytes as the loader hands
// over (AmcPlay.HANDOVER, from work/entry.vsf) and CIA 1's timer A counting from $4025. The game's
// interrupt ends in the KERNAL's code at $EA31 (or, on the first title page, runs it from $EA34): two
// hooks run AmcCore.kernal there, the ROM's code as the port runs it, on the cpu they are given, and
// go on to the exit at $EA81 (port/check_kernal.js holds that copy against the ROM's own code). A pass is
// a turn of the main loop ($1500); memory, colour RAM and the registers written to the video chip
// and the SID are compared there, and at one in sixteen of the other checkpoints besides (the
// title, the debris, the hyperwarp).
//
// Two sessions, from fixed seeds, each with the stick moved at random in play and the fire button
// pressed now and then:
// - one player: collisions turned on with F5 and the start sector moved on twice with F3, then a
//   life lost to a collision (collision_sample set as the game's own sample would, $95), the pause
//   (the Commodore key with F1, then F1 again), two sectors cleared (the last camel's death
//   countdown set, $3A, $46, $69), each followed by the hyperwarp, its rockets and the arrival, and
//   the camels through at the scanner's end ($04C6), which ends the game; the title again, and a
//   second game, lost the same way;
// - two players (F1): lives lost in turn, a sector cleared between, then both players' lives set to
//   1, so that the game ends.
// Pokes go in at the start of a pass, where the game and the port hold the same value.
//
// The pace (the page and the machine see the same input at different moments, so the same play
// differs a little on each): the costs against the game's cycles on a session they were not fitted
// on, scene by scene, within 2 %; from $1000 to the first pass of play, with fire pressed at the same
// frame, in the same frame within 1 %; the passes in 1,000 frames of play from there, within 2 %;
// and the page alone, given both sessions' input, never stopping and meeting no stretch without a
// cost.
//   node games/c64/attack-of-the-mutant-camels/test_play.js [frames] [--cost]
// frames scales each session (default 1000). With --cost, the costs the page's clock runs on are
// fitted to the game's cycles and written into reference/amc-play.js (COST): see its header.
const path = require('path'), fs = require('fs'), ROOT = path.resolve(__dirname, '../../..');
const { Machine, loadListing } = require(path.join(ROOT, 'kit/c64/machine.js'));
const { Lockstep, describe } = require(path.join(ROOT, 'kit/c64/lockstep.js'));
const args = process.argv.slice(2);
const costAt = args.indexOf('--cost'), COSTING = costAt >= 0 && !!args.splice(costAt, 1);
const FRAMES = +args[0] || 1000;
let failed = 0;
const check = (name, ok) => { console.log((ok ? 'ok   ' : 'FAIL ') + name); if (!ok) failed++; };

// ---- the page's scripts, as play.html loads them
globalThis.C64Sid = null; globalThis.C64 = null;
require(path.join(ROOT, 'site/lib/collide.js'));
const page = fs.readFileSync(path.join(__dirname, 'play.html'), 'utf8');
const srcs = [...page.matchAll(/<script src="(reference\/amc-[^"]+\.js)"><\/script>/g)].map((x) => x[1]);
const onDisk = fs.readdirSync(path.join(__dirname, 'reference')).filter((f) => /^amc-g.*\.js$/.test(f)).sort().map((f) => 'reference/' + f);
check('play.html loads amc-core.js, every group in reference/ in order (' + onDisk.length + '), and amc-play.js',
  JSON.stringify(srcs) === JSON.stringify(['reference/amc-core.js', ...onDisk, 'reference/amc-play.js']));
const load = (f) => require(path.join(__dirname, f));
const Core = load('reference/amc-core.js');
const groups = onDisk.map(load);
const AmcPlay = load('reference/amc-play.js');
const RAM = loadListing(path.join(__dirname, 'listing.json'));
const { LINE, FRAME } = AmcPlay;

// ---- the game on the kit's C64
function machine() {
  const ram = RAM.slice();
  for (const [a, v] of AmcPlay.HANDOVER) ram[a] = v;
  const m = new Machine({ ram, pc: 0x1000, port: { dir: 0x2F, data: 0x27 }, cia: true, collide: true, passAt: 0x1500 });
  m.cpu.i = 0; m.cpu.sp = 0xF6;
  for (const [a, v] of [[0xDC02, 0xFF], [0xDC03, 0x00], [0xDC00, 0x7F], [0xDC04, 0x25], [0xDC05, 0x40], [0xDC0E, 0x11], [0xDC0D, 0x81]]) m.ioWrite(a, v);
  m.ioWrite(0xD011, 0x1B); m.ioWrite(0xD016, 0xC8); m.ioWrite(0xD018, 0x16);
  // the KERNAL's interrupt code from $EA31 (the clock, then the rest) and from $EA34, run on the cpu
  // given (a copy's, when the lockstep runs one on ahead), on to the exit at $EA81, which the
  // machine's own hook leaves by
  const K = Core.kernal;
  const env = (c) => ({ rd: (a) => c.rd(a & 0xFFFF), wr: (a, v) => c.wr(a & 0xFFFF, v & 255) });
  m.amcHooks = {
    0xEA31: (c) => { const e = env(c); c.cycles += K.udtim(e) + K.tail(e) - 22; c.pc = 0xEA81; return false; },
    0xEA34: (c) => { c.cycles += K.tail(env(c)) - 22; c.pc = 0xEA81; return false; },
  };
  for (const a of Object.keys(m.amcHooks)) m.hooks[a] = m.amcHooks[a];
  return m;
}
const port = () => Core.makePort(new Uint8Array(65536), groups);
{
  const P = port();
  check('the port has its own handler for each interrupt the game installs ($EA34, then $1AA8)', typeof P.irqs[0xEA34] === 'function' && typeof P.irqs[0x1AA8] === 'function');
}

// ---- the input. A script is asked once a frame for the stick and the keys, given where the two
// stand (title: on the title page's loop; play: in the main loop), and once a pass for its pokes.
const WAYS = [0x1F, 0x1E, 0x1D, 0x1B, 0x17, 0x0F, 0x0E, 0x0D, 0x0B, 0x07, 0x16, 0x15];
const F1 = 4, F3 = 5, F5 = 6, CBM = 61;
// the last camel standing dies: the death countdown of a live camel, with one camel left
function lastCamel(R) {
  for (let x = 1; x <= 6; x++) if (R[0x22E7 + x] !== 0xFF) return [[0x69, 1], [0x46, x], [0x3A, 2]];
  return null;
}
function script(kind, seed) {
  const rnd = () => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296;
  let j = 0x1F, tf = 0, pf = 0, titles = 0, games = 0;
  const st = { kind, events: new Set(), titles: 0, games: 0, deaths: 0, sectors: 0, pending: null, tag: '' };
  const want = (tag, pokes) => { if (!st.events.has(tag) && !st.pending) { st.pending = pokes; st.tag = tag; } };
  // where: 'title' on the title's loop, 'pause' in the pause, 'play' in the main loop, 'warp' in the
  // hyperwarp, '' elsewhere (the logo, a death, the turn's sweep)
  st.frame = function (R, where) {
    const out = { joy: 0x1F, keys: [] };
    if (where === 'title') {
      if (tf === 0) { titles++; st.titles = titles; }
      tf++; pf = 0;
      const first = titles === 1;
      if (kind === 'one' && first) {
        if (tf >= 20 && tf < 30) out.keys.push(F5);
        else if (tf >= 45 && tf < 55) out.keys.push(F3);
        else if (tf >= 70 && tf < 80) out.keys.push(F3);
        else if (tf >= 100 && tf < 110) out.joy = 0x0F;
      } else if (kind === 'two' && first) {
        if (tf >= 20 && tf < 30) out.keys.push(F1);
        else if (tf >= 40 && tf < 50) out.keys.push(F5);
        else if (tf >= 70 && tf < 80) out.keys.push(0x3C);             // SPACE starts a game too
      } else if (tf >= 30 && tf < 40) out.joy = 0x0F;
      return out;
    }
    if (tf) { tf = 0; games++; st.games = games; }
    if (where === 'pause') {                       // the frames of the pause count on, and only F1 is pressed
      pf++; st.events.add(games + ':pause');
      if (pf >= 740 && pf < 750) out.keys.push(F1);
      return out;
    }
    if (where !== 'play' && where !== 'warp') return out;
    pf++;
    if (pf % 9 === 0) j = WAYS[Math.floor(rnd() * WAYS.length)];
    out.joy = j;
    if (where === 'warp') return out;
    const g = games + ':';
    if (kind === 'one') {
      if (pf >= 250) want(g + 'crash', [[0x95, 1]]);
      if (pf >= 700 && pf < 710) { out.keys.push(CBM, F1); out.joy = 0x1F; }
      if (pf >= 710 && pf < 740) out.joy = 0x1F;
      if (pf >= 740 && pf < 750) { out.keys.push(F1); out.joy = 0x1F; }
      if (pf >= 900 && games === 1) want(g + 'sector1', 'camel');
      if (pf >= 1500 && games === 1) want(g + 'sector2', 'camel');
      if (pf >= 2100) want(g + 'through', [[0x04C6, 0x24]]);
    } else {
      for (let k = 1; k <= 4; k++) if (pf >= k * 450) want(g + 'crash' + k, [[0x95, 1]]);
      if (pf >= 1000) want(g + 'sector', 'camel');
      if (pf >= 2000) want(g + 'last', [[0x6C, 1], [0x6D, 1]]);
      if (pf >= 2050) want(g + 'crash5', [[0x95, 1]]);
      if (pf >= 2300) want(g + 'crash6', [[0x95, 1]]);
    }
    return out;
  };
  // the pending pokes, at a pass's start
  st.pass = function (R) {
    if (!st.pending) return null;
    const p = st.pending === 'camel' ? lastCamel(R) : st.pending;
    return p;
  };
  st.done = function () {
    if (/crash|through/.test(st.tag)) st.deaths++;
    if (/sector/.test(st.tag)) st.sectors++;
    st.events.add(st.tag); st.pending = null; st.tag = '';
  };
  return st;
}
// where the lockstep stands, by its last checkpoint
const WARP = new Set([0x25CF, 0x264A, 0x26AD, 0x2746]);
const whereAt = (last) => (last === 0x2C2B ? 'title' : last === 0x2EA6 ? 'pause' : last >= 0x1500 && last <= 0x1530 ? 'play' : WARP.has(last) ? 'warp' : '');
const scene = (to) => (to === 0x2C2B ? 'title' : to >= 0x1500 && to <= 0x1530 ? 'play' : to === 0x1E2D ? 'death' : WARP.has(to) ? 'warp' : 'other');

// ---- the costs, gathered while the lockstep runs when --cost is given. A stretch's cycles, beyond
// its delays and polls, are fitted as a base for the stretch ('k:' and its two checkpoints) and a cost
// for each call of one of P's routines in it ('f:' and its name), at least 0. The normal equations
// are added up as the stretches come, sparse.
const fit = { idx: new Map(), G: [], h: [] };
// the interrupt's cost by its vector, fitted the same way on each stretch's interrupt cycles
const irqFit = { G: {}, h: {}, cycles: 0, n: 0 };
function irqSample(by, cycles) {
  for (const [a, x] of Object.entries(by)) {
    irqFit.h[a] = (irqFit.h[a] || 0) + x * cycles;
    const g = irqFit.G[a] = irqFit.G[a] || {};
    for (const [b, y] of Object.entries(by)) g[b] = (g[b] || 0) + x * y;
    if (a !== 'tick') irqFit.n += x;
  }
  irqFit.cycles += cycles;
}
function irqSolve() {
  const v = Object.keys(irqFit.h).sort(), A = v.map((a) => v.map((b) => irqFit.G[a][b] || 0)), y = v.map((a) => irqFit.h[a]);
  for (let i = 0; i < v.length; i++) {                 // Gauss-Jordan on the small normal equations
    const d = A[i][i];
    for (let j = 0; j < v.length; j++) A[i][j] /= d;
    y[i] /= d;
    for (let r = 0; r < v.length; r++) if (r !== i) { const f = A[r][i]; for (let j = 0; j < v.length; j++) A[r][j] -= f * A[i][j]; y[r] -= f * y[i]; }
  }
  const out = { all: Math.round(irqFit.cycles / Math.max(1, irqFit.n)) };
  v.forEach((a, i) => { out[a] = Math.round(y[i]); });
  return out;
}
const irqModelled = (cost, by) => {
  let t = 0;
  for (const [a, x] of Object.entries(by)) t += x * (cost['@irq'][a] !== undefined ? cost['@irq'][a] : a === 'tick' ? 0 : cost['@irq'].all);
  return t;
};
const fv = (name) => {
  let i = fit.idx.get(name);
  if (i === undefined) { i = fit.idx.size; fit.idx.set(name, i); fit.G.push(new Map()); fit.h.push(0); }
  return i;
};
const ends = new Map();
function sample(key, calls, r) {
  const to = key.split('>')[1];
  const e = ends.get(to) || { n: 0, r: 0, calls: {} };
  e.n++; e.r += r;
  for (const [f, c] of Object.entries(calls || {})) e.calls[f] = (e.calls[f] || 0) + c;
  ends.set(to, e);
  const row = [[fv('k:' + key), 1]];
  for (const [f, c] of Object.entries(calls || {})) if (c) row.push([fv('f:' + f), c]);
  for (const [i, a] of row) {
    fit.h[i] += a * r;
    const g = fit.G[i];
    for (const [j, b] of row) g.set(j, (g.get(j) || 0) + a * b);
  }
}
// the cycles the page gives a stretch, beyond its delays, polls and interrupts
const modelled = (cost, key, calls) => {
  const c = cost['@yield'][key], e = cost['@to'][key.split('>')[1]];
  let t = c !== undefined ? c : e !== undefined ? e : LINE;
  for (const [f, n] of Object.entries(calls || {})) t += n * (cost['@fn'][f] || 0);
  return t;
};

// ---- one lockstep session
function session(name, kind, seed, frames, pace) {
  const m = machine(), P = port(), input = script(kind, seed);
  P.io.live = () => m.cpu.a;
  // the interrupts the port's handlers ran in each stretch, by the vector they came through
  // (and the camel's walk, every sixteenth of the game's), and the KERNAL's cycles they returned
  const irqN = {}, irqWrapped = {};
  let irqPrev = {}, irqK = 0;
  for (const [a, f] of Object.entries(P.irqs)) {
    irqWrapped[a] = function () {
      irqN[a] = (irqN[a] || 0) + 1;
      if (+a === 0x1AA8 && P.M[0x45] === 1) irqN.tick = (irqN.tick || 0) + 1;
      const k = f.apply(this, arguments); irqK += k; return k;
    };
  }
  let n = 0, compared = 0, held = new Set(), ls = null;
  ls = new Lockstep({
    machine: m, port: P, program: (p) => p.program(), passAt: 0x1500, entry: 0x1000,
    checkpoints: [...P.checkpoints], irqs: irqWrapped, hooks: m.amcHooks, chips: ['colour', 'vic', 'sid'], maxFrames: 1500,
    irqBytes: [0x45, 0xA2, 0xC5, 0x028D, 0x38],
    timing: (t) => {
      const w = P.waited; P.waited = 0;
      const k = AmcPlay.stretch(t.from, t.to), r = t.cycles - w - t.polls * LINE;
      const by = {};
      for (const a of Object.keys(irqN)) if (irqN[a] - (irqPrev[a] || 0)) by[a === 'tick' ? a : (+a).toString(16)] = irqN[a] - (irqPrev[a] || 0);
      irqPrev = Object.assign({}, irqN);
      const kc = irqK; irqK = 0;
      if (COSTING) { sample(k, t.calls, r); irqSample(by, t.irqCycles - kc); }
      if (pace) {
        if (pace.cost['@yield'][k] === undefined && pace.cost['@to'][k.split('>')[1]] === undefined) pace.missing.add(k);
        const s = scene(t.to), p = pace.per[s] = pace.per[s] || { page: 0, game: 0 };
        p.page += modelled(pace.cost, k, t.calls) + w + t.polls * LINE + kc + irqModelled(pace.cost, by);
        p.game += t.cycles + t.irqCycles;
      }
      if ((t.to >= 0x1500 && t.to <= 0x1530) || n++ % 16) return;
      compared++;
      const d = ls.compare();
      if (d) { ls.res.diffs.push(Object.assign({ pass: ls.passes, frame: m.frames, cycle: m.cpu.cycles, at: t.to }, d)); ls.res.ok = false; ls.stopped = true; }
    },
  });
  const t0 = Date.now();
  const r = ls.run({
    passes: 1e9,
    onFrame: (f, g) => {
      if (f >= frames) { ls.stopped = true; return; }
      // the frames the game ran through before the stop just reached (the logo's, say, which the
      // port runs without a yield) are given as frames of no scene
      const o = input.frame(g.ram, f >= ls.syncFrame ? whereAt(ls.last) : '');
      g.joy1 = o.joy;
      for (const k of held) if (!o.keys.includes(k)) { g.release(k); held.delete(k); }
      for (const k of o.keys) if (!held.has(k)) { g.press(k); held.add(k); }
    },
    onPass: (p, g) => {
      const pokes = input.pass(g.ram);
      if (!pokes || !pokes.every(([a]) => g.ram[a] === P.M[a])) return;
      for (const [a, v] of pokes) g.ram[a] = P.M[a] = v;
      input.done();
    },
  });
  check(`${name}: ${m.frames} frames, ${r.passes} passes of the main loop, memory and chips the same at every pass and ${compared} other checkpoints; ` +
    `${input.games} games, ${input.titles} title pages, ${input.deaths} lives lost by force, ${input.sectors} sectors cleared, ${(Date.now() - t0) / 1000 | 0} s`,
    r.ok && m.frames >= frames);
  if (!r.ok) console.log(describe(r));
  return input;
}

const S1 = session('one player', 'one', 7, FRAMES * 6);
check('the one-player session reached each of its events: ' + [...S1.events].join(', '), S1.events.size >= 6 && S1.games >= 2);
const S2 = session('two players', 'two', 11, FRAMES * 6);
check('the two-player session reached each of its events and the title page again: ' + [...S2.events].join(', '), S2.events.size >= 8 && S2.titles >= 2);

if (COSTING) {
  // least squares by coordinate descent on the normal equations, the routines' costs kept at 0 or more
  const names = [...fit.idx.keys()], d = names.length, w = new Float64Array(d);
  const G = fit.G.map((g) => [...g]);
  for (let it = 0; it < 4000; it++) {
    let moved = 0;
    for (let i = 0; i < d; i++) {
      let g = -fit.h[i], gii = 0;
      for (const [j, a] of G[i]) { g += a * w[j]; if (j === i) gii = a; }
      if (!gii) continue;
      let x = w[i] - g / gii;
      if (names[i][0] === 'f' && x < 0) x = 0;
      moved = Math.max(moved, Math.abs(x - w[i])); w[i] = x;
    }
    if (moved < 1e-3) break;
  }
  const cost = { '@yield': {}, '@to': {}, '@fn': {}, '@irq': irqSolve() };
  names.forEach((nm, i) => {
    if (nm[0] === 'k') cost['@yield'][nm.slice(2)] = Math.round(w[i]);
    else if (Math.round(w[i])) cost['@fn'][nm.slice(2)] = Math.round(w[i]);
  });
  for (const [to, e] of ends) {
    let r = e.r;
    for (const [f, c] of Object.entries(e.calls)) r -= c * (cost['@fn'][f] || 0);
    cost['@to'][to] = Math.round(r / e.n);
  }
  const sorted = (o) => Object.fromEntries(Object.keys(o).sort().map((k) => [k, o[k]]));
  for (const k of ['@yield', '@to', '@fn']) cost[k] = sorted(cost[k]);
  const file = path.join(__dirname, 'reference/amc-play.js');
  const src = fs.readFileSync(file, 'utf8');
  const out = src.replace(/  const COST = .*;\n/, '  const COST = ' + JSON.stringify(cost) + ';\n');
  check('the costs written into reference/amc-play.js: ' + Object.keys(cost['@yield']).length + ' stretches, ' + Object.keys(cost['@fn']).length + ' routines, an interrupt ' + Object.entries(cost['@irq']).map(([a, c]) => (a === 'all' ? 'on average' : a === 'tick' ? 'the walk' : '$' + a.toUpperCase()) + ' ' + c).join(', ') + ' cycles', out !== src || src.includes(JSON.stringify(cost)));
  fs.writeFileSync(file, out);
  delete require.cache[require.resolve(file)];
}

// ---- the pace
{
  const AP = COSTING ? load('reference/amc-play.js') : AmcPlay;
  const pace = { cost: AP.COST, per: {}, missing: new Set() };
  session('the pace session, its costs held against the game', 'one', 29, FRAMES * 6, pace);
  const rows = [];
  let worst = 0;
  for (const s of ['title', 'play', 'death', 'warp']) {
    const p = pace.per[s];
    if (!p) { rows.push(s + ' not reached'); worst = Infinity; continue; }
    const e = p.page / p.game - 1;
    worst = Math.max(worst, Math.abs(e));
    rows.push(`${s} ${(e * 100).toFixed(2)} %`);
  }
  check('the costs against the game\'s cycles, scene by scene, page/game - 1: ' + rows.join(', ') +
    (pace.missing.size ? '; no cost for ' + [...pace.missing].slice(0, 8).join(', ') : ''), worst < 0.02 && !pace.missing.size);

  // the start, on the machine and on the page: fire from frame 200 to 210, then the stick left alone;
  // the frame the first pass of play begins, and the passes in the 1,000 frames after it. The page's
  // pass is counted once its clock has paid the stretch that leads to it.
  const m = machine();
  const S = AP.create({ M: RAM.slice(), groups });
  let gameAt = -1, pageAt = -1, gamePasses = 0, pagePasses = 0, f = 0, pendingAt = -1;
  const h = m.hooks[0x1500];
  m.hooks[0x1500] = (c) => { if (gameAt < 0) gameAt = f; else if (f < gameAt + 1000) gamePasses++; return h ? h(c) : false; };
  const S2p = AP.create({ M: RAM.slice(), groups, onYield: (y) => { if (y && y.cp === 0x1500) pendingAt = 1; } });
  for (f = 0; f < 3000 && (gameAt < 0 || f < gameAt + 1000 || pageAt < 0 || f < pageAt + 1000); f++) {
    const joy = f >= 200 && f < 210 ? 0x0F : 0x1F;
    m.joy1 = joy; S2p.joy = joy;
    m.runFrames(1);
    const before = S2p.yields;
    while (S2p.clock < (f + 1) * FRAME) {
      pendingAt = -1;
      S2p.step();
      if (pendingAt > 0) { if (pageAt < 0) pageAt = f; else if (f < pageAt + 1000) pagePasses++; }
    }
    if (S2p.yields === before) continue;
  }
  check(`from $1000 to the first pass of play: frame ${pageAt} on the page, ${gameAt} on the machine`, gameAt > 0 && pageAt > 0 && Math.abs(pageAt / gameAt - 1) < 0.01);
  check(`passes in the 1,000 frames after it: ${pagePasses} on the page, ${gamePasses} on the machine`, gamePasses > 0 && Math.abs(pagePasses / gamePasses - 1) < 0.02);

  // the page alone
  const SOAK = Math.max(8000, FRAMES * 8), missing = new Set(), C = AP.COST;
  const watch = (o) => new Proxy(o, { get: (t, k) => { if (typeof k === 'string' && !(k in t)) missing.add(k); return t[k]; } });
  for (const kind of ['one', 'two']) {
    let stopped = '', last = 0;
    const P2 = AP.create({ M: RAM.slice(), groups, cost: { '@yield': watch(C['@yield']), '@irq': C['@irq'], '@to': C['@to'], '@fn': C['@fn'] },
      onYield: (y) => { if (y && y.cp !== undefined) last = y.cp; } });
    const input = script(kind, 31);
    for (let g = 0; g < SOAK && !stopped; g++) {
      const o = input.frame(P2.M, whereAt(last));
      P2.joy = o.joy; P2.keys.clear(); for (const k of o.keys) P2.keys.add(k);
      const pk = input.pass(P2.M);
      if (pk && last === 0x1530) { for (const [a, v] of pk) P2.M[a] = v; input.done(); }
      try { P2.run((g + 1) * AP.FRAME); } catch (e) { stopped = `at frame ${g}: ${e.message}`; }
    }
    check(`the page alone over ${SOAK} frames with the ${kind === 'one' ? 'one player' : 'two players'}' input: ${input.games} games, ${input.deaths} lives lost by force, ${input.sectors} sectors cleared, ` +
      (stopped ? 'stopped ' + stopped : 'never stopped'), !stopped);
  }
  const bare = [...missing].filter((k) => C['@to'][k.split('>')[1]] === undefined);
  check(`every stretch the page met alone has a cost (${missing.size} pairs of checkpoints by the cost of the stretches ending at the second)` + (bare.length ? ': none for ' + bare.slice(0, 12).join(', ') : ''), bare.length === 0);
}
process.exit(failed ? 1 : 0);
