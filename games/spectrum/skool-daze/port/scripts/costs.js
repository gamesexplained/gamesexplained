'use strict';
// The Play page's pacing (cost.json), measured on the game's own code (kit/cpu/profile.js): the
// whole port beside the game (test/lockstep.js) from the game's start in each way the sessions play
// it (sessions.js) and from the moments of play in work/states, every instruction the game runs
// giving its cycles to the routine whose code it is. The page charges each routine of the port its
// own cycles a call (call), and for a routine whose work varies with a count the port keeps (P.N),
// a share a call and a share for each of the count (n), fitted on the stretches by least squares,
// none below zero. The main program's own code between two checkpoints is a stretch's (seg: the
// median of its cycles, by the checkpoints it runs between), and the interrupt's the median of its
// cycles (irq). The wait for FRAMES at $67BF-$67C8 is left out: the page's clock waits for itself.
// The sound effects are priced at nothing a call: the page times them by their own T-states (P.T),
// as the game's loops take them, stretched where the code runs in the lower 16 KB, whose bytes the
// processor waits for while the ULA draws the paper. sound gives, for each sound, how much slower
// its loops run while the paper is drawn than in the border (k): the sounds' cycles on the game
// against the port's P.T over the same calls, R = u (f/k + 1 - f) for f, the share of a frame the
// paper takes, as for a sound that starts anywhere in the frame.
//   node costs.js [out.json] [passes] [state filter]
// cost.json was made, from the game folder, with
//   node port/scripts/costs.js port/cost.json 3000 -p0
const fs = require('fs'), path = require('path');
const { run } = require('../test/lockstep.js');
const lib = require('../test/lib.js');
const { Profiler, routines, perCall } = require(path.join(lib.ROOT, 'kit/cpu/profile.js'));

const SOUNDS = ['ring_bell', 'play_tune', 'play_opening_tune', 'play_term_tune', 'play_shields_tune', 'play_au_clair',
  'shield_sound', 'hit_sound', 'jump_sound', 'buzz', 'click', 'knocked_sound', 'sweep', 'pellet_sound', 'give_lines',
  'give_lines_776F'];

// the sounds that play the same loop, pooled: the tunes (play_tune's notes at $7E17) and the lines'
// two sounds
const group = name => (name.startsWith('play_') ? 'tunes' : name.startsWith('give_lines') ? 'give_lines' : name);

function measure(o) {
  const table = routines(path.join(lib.GAME, 'listing.json'));
  const rows = [], irqs = [];
  let prof = null, port = null, snd = {}, depth = 0;
  const out = run(Object.assign({}, o, {
    onPort: (P, m) => {
      port = P;
      // each sound's T-states as the port counts them (P.T), by the sound called at the top
      for (const name of SOUNDS) {
        const f = P[name];
        if (typeof f !== 'function') continue;
        P[name] = function (r) {
          if (depth++) { try { return f.call(this, r); } finally { depth--; } }
          P.T = 0;
          try { return f.call(this, r); } finally { depth--; snd[name] = (snd[name] || 0) + P.T; }
        };
      }
      prof = new Profiler({ machine: m, inInterrupt: () => m.cpu.pc < 0x4000, routines: table, port: P,
        place: cpu => (cpu.pc >= 0x67BF && cpu.pc <= 0x67C8 ? null : undefined) });
    },
    timing: s => {
      const p = prof.take(), calls = {}, N = {};
      for (const [k, v] of Object.entries(s.calls)) if (Object.values(port.CODE).includes(k)) calls[k] = v;
      for (const k of Object.keys(port.N)) if (port.N[k]) { N[k] = port.N[k]; port.N[k] = 0; }
      rows.push({ from: s.from, to: s.to, calls, self: p.self, N, snd });
      snd = {};
      if (s.irqs) irqs.push(s.irqTstates / s.irqs);
    },
  }));
  prof.detach();
  return { rows, irqs, ok: out.res.ok, passes: out.res.passes, P: port };
}

// least squares for y = a x + b n over rows, a and b not below zero
function fit2(pts) {
  let sxx = 0, sxn = 0, snn = 0, sxy = 0, sny = 0;
  for (const [x, n, y] of pts) { sxx += x * x; sxn += x * n; snn += n * n; sxy += x * y; sny += n * y; }
  const det = sxx * snn - sxn * sxn;
  let a = det ? (sxy * snn - sny * sxn) / det : 0, b = det ? (sny * sxx - sxy * sxn) / det : 0;
  if (a < 0 || !det) { a = 0; b = snn ? sny / snn : 0; }
  if (b < 0) { b = 0; a = sxx ? sxy / sxx : 0; }
  return [Math.max(0, a), Math.max(0, b)];
}

function build(all, gens) {
  const rows = all.flatMap(r => r.rows), irqs = all.flatMap(r => r.irqs);
  const pc = perCall(rows);
  const call = {}, n = {};
  for (const [k, v] of Object.entries(pc.call)) if (!gens.has(k)) call[k] = SOUNDS.includes(k) ? 0 : v;
  // a label the port enters only at a later entry of its own (<label>_<HEX>): its cycles a call of
  // that entry, added to the entry's
  const counts = {};
  for (const r of rows) for (const [k, v] of Object.entries(r.calls)) counts[k] = (counts[k] || 0) + v;
  for (const [k, v] of Object.entries(pc.uncharged)) {
    const alt = Object.keys(counts).filter(c => c.startsWith(k + '_') && /^[0-9A-F]{4}$/.test(c.slice(k.length + 1)));
    const n = alt.reduce((s, c) => s + counts[c], 0);
    if (!n || SOUNDS.includes(k)) continue;
    for (const c of alt) call[c] = Math.round(((call[c] || 0) + v / n) * 10) / 10;
    delete pc.uncharged[k];
  }
  // a count's share: the routine's own cycles in each stretch against its calls and the count
  const counted = new Set(rows.flatMap(r => Object.keys(r.N)));
  for (const k of counted) {
    if (SOUNDS.includes(k) || !(k in call)) continue;
    const pts = rows.filter(r => r.calls[k]).map(r => [r.calls[k], r.N[k] || 0, r.self[k] || 0]);
    if (pts.length < 10) continue;
    const [a, b] = fit2(pts);
    call[k] = Math.round(a * 10) / 10; n[k] = Math.round(b * 10) / 10;
  }
  // the main program's own code, by stretch
  const by = {};
  for (const r of rows) {
    let c = 0;
    for (const g of gens) c += r.self[g] || 0;
    const key = (r.from < 0 ? 'start' : r.from.toString(16)) + '>' + r.to.toString(16);
    (by[key] = by[key] || []).push(c);
  }
  const median = a => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
  const seg = {};
  for (const [k, v] of Object.entries(by)) seg[k] = median(v);
  // each sound's slowing in the paper, from the stretches that played it and no other
  const F = 192 * 224 / 69888, sums = {};
  for (const r of rows) {
    const names = Object.keys(r.snd);
    if (names.length !== 1) continue;
    let R = 0;
    for (const s of SOUNDS) R += r.self[s] || 0;
    const t = sums[group(names[0])] = sums[group(names[0])] || [0, 0, 0];
    t[0] += r.snd[names[0]]; t[1] += R; t[2]++;
  }
  const sound = {}, soundSeen = {};
  for (const [k, [u, R, c]] of Object.entries(sums)) {
    if (!u || !R) continue;
    const kk = F / (u / R - 1 + F);
    soundSeen[k] = { calls: c, ratio: Math.round(R / u * 1000) / 1000, k: Math.round(kk * 1000) / 1000 };
    if (kk > 1.005 && isFinite(kk)) for (const name of SOUNDS) if (group(name) === k) sound[name] = Math.round(kk * 1000) / 1000;
  }
  return { irq: Math.round(median(irqs)), seg, call, n, sound, uncharged: pc.uncharged, soundSeen };
}

if (require.main === module) {
  const out = process.argv[2], passes = +(process.argv[3] || 1500), filter = process.argv[4] || '-p0';
  // (a filter of 'none' measures only the games from the start)
  const runs = ['play1', 'names', 'stick', 'cursor', 'demo'].map(session => ({ session, passes }))
    .concat((filter === 'none' ? [] : lib.states(filter)).map(state => ({ state, passes: Math.ceil(passes / 3), session: state.split('-')[0] })));
  const all = [];
  let gens = null;
  for (const o of runs) {
    const t = Date.now();
    const r = measure(o);
    gens = gens || r.P.GEN;
    all.push(r);
    console.log((o.state || 'boot:' + o.session) + ': ' + r.passes + ' passes, ' + r.rows.length + ' stretches' + (r.ok ? '' : ', NOT in step') + ' (' + (Date.now() - t) + ' ms)');
  }
  const cost = build(all, gens);
  const un = Object.entries(cost.uncharged).filter(([, v]) => v > 1000);
  delete cost.uncharged;
  console.log('the sounds, the game\'s cycles against the port\'s count: ' + JSON.stringify(cost.soundSeen));
  delete cost.soundSeen;
  if (un.length) console.log('cycles no call paid for: ' + un.map(([k, v]) => k + ' ' + v).join(', '));
  if (out) fs.writeFileSync(out, JSON.stringify(cost, null, 0) + '\n');
  console.log('the interrupt ' + cost.irq + ' T-states; ' + Object.keys(cost.call).length + ' routines priced, ' + Object.keys(cost.seg).length + ' stretches');
}

module.exports = { measure, build, SOUNDS };
