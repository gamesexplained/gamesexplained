'use strict';
// The page's pacing, measured on the game: the game from the loader's hand-over on the kit's C64
// (test/lib.js), played by the scripted input (test/lib.js script) with several seeds, each
// instruction's cycles put down to the routine of the port it belongs to. The port has a routine
// for each label it calls by name, so a routine's own cycles are those from its label to its RTS,
// the routines it calls left out: a JSR to a label begins one, a jump or a branch to another label
// at the same depth of the stack moves on to that one (a tail call), one back to the routine's own
// label is a turn of the call under way, and the stack climbing above where one began ends it. An
// interrupt begins the handler's routine (irq_entry), its seven cycles of entry with it, and the
// main program's routines stand still until its RTI. The cycles the video chip takes from the
// processor are left out: the page's clock adds them as the beam passes (page/runtime.js).
// Writes cost.json: each routine's mean cycles a time it is entered (call), and the main program's
// own between two checkpoints (seg); the music driver's are counted on its 6502 core as it runs
// on the page, so its routines cost nothing here. A routine whose cost follows the work it is
// given, as the port counts it (P.N, or P.NI in an interrupt), is fitted by least squares as its
// own cycles and each count's, the game's counted where its loop begins (COUNTS). A routine costed
// by its mean whose longest call is more than 1,000 cycles over it is named: on the page that call
// runs short, and its work wants counting.
//   node time-routines.js [out.json] [frames] [seeds]
const fs = require('fs'), path = require('path');
const lib = require('../test/lib.js');
const { loadPort } = require('../test/port.js');

const JP = loadPort();
const P = JP.makePort(new Uint8Array(65536), {});
const GENERATOR = Object.getPrototypeOf(function* () {}).constructor;
const SOUND = new Set(['start_tune', 'music_play']);
const S = JSON.parse(fs.readFileSync(path.join(lib.GAME, 'symbols.json'), 'utf8'));
const at = new Map();
for (const s of S.symbols) if (typeof P[s.name] === 'function' && s.address >= 0x8000) at.set(s.address, s.name);
// the main program's own code, whose cycles between two checkpoints are the stretch's (seg); the
// title's wait for fire (credits_screen) takes what time the game gives it, and is left out, and the
// restart's delay loop is in its stretch, which the page pays where the port yields it ({ cycles })
const main = new Set(['cold_start', 'main_loop', 'restore_checkpoint']);
// the work counted, at the instruction each turn of its loop begins with
// (decode_map_to_buffer, a generator the page does not charge by its call, always decodes eight
// rows: its cycles go to the rows)
const COUNTS = { creature_screen_position: { map_rows: 0x9E85 }, animate_charset: { groups: [0xB9A0, 0xBA00, 0xBA60, 0xBAC0, 0xBB20] },
  decode_map_to_buffer: { rows: 0x898F },
  // the search made (the buffer not being decoded), a creature found in the map, and each of its
  // sprites put in a slot; each slot looked at for free ones, for one holding it already and for the
  // next free one; each record looked at for an object's
  spawn_creatures: { scans: 0x9C0C, found: 0x9C4E, filled: 0x9D4D, free_looks: 0x9C7F, held_looks: 0x9C95, slot_looks: 0x9D2D, object_looks: 0x9E3A },
  // a slot holding a creature, the creature's first sprite, and that sprite across (the ninth bit
  // set); each test of a safe place passed
  despawn_far_creatures: { typed: 0xA03D, slot_checks: 0xA044, hi_checks: 0xA04C },
  checkpoint_if_safe: { safe_tests: [0xBC8F, 0xBC99, 0xBCA4, 0xBCAA, 0xBCB0, 0xBCB6, 0xBCBC, 0xBCC4] } };
// the routines that are generators only for a wait at the game's end (for its tune to finish): the
// page charges each call its median, which is a call that does not wait
const GEN_MEDIAN = new Set(['game_won_check', 'game_over_check', 'decode_if_asked']);
const ROWS_ONLY = new Set(['decode_map_to_buffer']);
// the main program's polling loops, whose turns the page's clock runs a line at a time: the pause,
// waiting for fire or RUN/STOP ($8BAB-$8BBA); their cycles are left out of the stretch
const POLL = a => a >= 0x8BAB && a <= 0x8BBA;
const countAt = new Map();
for (const [name, c] of Object.entries(COUNTS)) for (const [k, a] of Object.entries(c)) for (const x of [].concat(a)) countAt.set(x, [name, k]);
const samples = new Map();
const CP = new Set(P.CHECKPOINTS);

const own = new Map(), times = new Map(), seg = new Map();
const add = (map, k, v) => map.set(k, (map.get(k) || 0) + v);
const per = new Map(), longest = new Map();
function close(f) {
  add(own, f.name, f.c);
  if (!(longest.get(f.name) >= f.c)) longest.set(f.name, f.c);
  if (COUNTS[f.name]) { if (!samples.has(f.name)) samples.set(f.name, []); samples.get(f.name).push([f.c, f.n || {}]); }
  if (!per.has(f.name)) per.set(f.name, []);
  if (per.get(f.name).length < 4000) per.get(f.name).push(f.c);
}

// seed a number: the scripted session; 'paths': the session through every way in and out of play
// (scripts/paths.js)
function measure(seed, frames) {
  const m = lib.boot();
  const input = seed === 'paths' ? null : lib.script(frames, seed), drive = seed === 'paths' ? require('./paths.js').driver() : null;
  const stack = [];
  let last = m.cpu.cycles, stolen = 0, seen = 0, entry = 0, top = null, lastCp = null, segOwn = 0, prev = 0;
  const catchUp = m.dmaCatchUp;
  m.dmaCatchUp = function () { const c = this.cpu.cycles; catchUp.call(this); stolen += this.cpu.cycles - c; };
  const take = m.take;
  m.take = function (v) { const c = this.cpu.cycles; const r = take.call(this, v); entry += this.cpu.cycles - c; return r; };
  const inIrq = () => stack.some(f => f.irq);
  const executed = new Proxy({}, { set(t, k) {
    const a = +k, cpu = m.cpu, sp = cpu.sp;
    let dt = cpu.cycles - last - (stolen - seen) - entry;
    last = cpu.cycles; seen = stolen;
    if (top) { top.c += dt; if (main.has(top.name) && !inIrq() && !POLL(prev)) segOwn += dt; }
    prev = a;
    while (stack.length && stack[stack.length - 1].sp < sp) close(stack.pop());
    top = stack[stack.length - 1] || null;
    const name = at.get(a);
    const counted = countAt.get(a);
    if (counted && top && top.name === counted[0]) { top.n = top.n || {}; top.n[counted[1]] = (top.n[counted[1]] || 0) + 1; }
    if (entry) {
      const f = { name: name || 'irq', sp, c: entry, irq: true };
      stack.push(f); top = f; add(times, f.name, 1);
      entry = 0;
      return true;
    }
    if (name !== undefined && !(top && top.sp === sp && top.name === name)) {
      const irq = top ? top.irq : false;
      if (top && top.sp === sp) close(stack.pop());
      const f = { name, sp, c: 0, irq };
      stack.push(f); top = f; add(times, name, 1);
    }
    if (CP.has(a) && !inIrq()) {
      if (lastCp !== null) add(seg, lastCp.toString(16) + '>' + a.toString(16), segOwn), add(seg, '#' + lastCp.toString(16) + '>' + a.toString(16), 1);
      lastCp = a; segOwn = 0;
    }
    return true;
  } });
  const run = m.cpu.run;
  m.cpu.run = function (o) { return run.call(this, Object.assign({}, o, { executed })); };
  for (let f = 0; f < frames; f++) {
    if (drive) {
      const d = drive(f, m.ram);
      for (const [a, v] of d.poke) m.ram[a] = v;
      m.joy = 0x1F & ~d.joy; m.releaseAll(); for (const k of d.keys) m.press(k);
    } else m.joy = 0x1F & ~input[f];
    m.runFrames(1);
  }
  while (stack.length) close(stack.pop());
}

const out = process.argv[2], frames = +(process.argv[3] || 8000), seeds = +(process.argv[4] || 3);
const PATHS = 6000;
const t0 = Date.now();
for (let s = 1; s <= seeds; s++) measure(s, frames);
measure('paths', PATHS);

const model = { call: {}, seg: {} };
const rows = [];
for (const [name, c] of own) {
  if (name === 'irq') continue;
  const n = times.get(name) || 1, f = P[name];
  const gen = f instanceof GENERATOR;
  const v = per.get(name) || [];
  const mean = c / n, sd = Math.sqrt(v.reduce((s, x) => s + (x - mean) ** 2, 0) / Math.max(1, v.length));
  rows.push({ name, n, mean, sd, total: c, gen });
  if (!gen && !SOUND.has(name) && mean > 0) model.call[name] = Math.round(mean * 10) / 10;
  if (GEN_MEDIAN.has(name)) { const o = v.slice().sort((a, b) => a - b); model.call[name] = o[o.length >> 1]; }
}
// the routines that follow their work: own cycles and each count's, by non-negative least squares
// (coordinate descent on the normal equations, every term kept at zero or above)
function fit(rows, keys) {
  const n = keys.length + 1, G = Array.from({ length: n }, () => new Float64Array(n)), h = new Float64Array(n);
  for (const [c, cnt] of rows) {
    const v = [1].concat(keys.map(k => cnt[k] || 0));
    for (let i = 0; i < n; i++) { h[i] += v[i] * c; for (let j = 0; j < n; j++) G[i][j] += v[i] * v[j]; }
  }
  const x = new Float64Array(n);
  for (let it = 0; it < 200000; it++) {
    let moved = 0;
    for (let i = 0; i < n; i++) {
      if (!G[i][i]) continue;
      let r = h[i];
      for (let j = 0; j < n; j++) if (j !== i) r -= G[i][j] * x[j];
      const v = Math.max(0, r / G[i][i]);
      moved = Math.max(moved, Math.abs(v - x[i]));
      x[i] = v;
    }
    if (moved < 1e-7) break;
  }
  return Array.from(x);
}
for (const [name, rs] of samples) {
  const keys = Object.keys(COUNTS[name]);
  if (ROWS_ONLY.has(name)) {
    const c = rs.reduce((s, [v]) => s + v, 0), n = rs.reduce((s, [, cnt]) => s + (cnt[keys[0]] || 0), 0);
    model.call['#' + keys[0]] = Math.round(c / n * 100) / 100;
    console.log(name + ': ' + model.call['#' + keys[0]] + ' cycles a ' + keys[0] + ', over ' + rs.length + ' calls');
    continue;
  }
  const x = fit(rs, keys);
  model.call[name] = Math.round(Math.max(0, x[0]) * 10) / 10;
  keys.forEach((k, i) => { model.call['#' + k] = Math.round(Math.max(0, x[i + 1]) * 100) / 100; });
  console.log(name + ': ' + model.call[name] + ' cycles and ' + keys.map(k => model.call['#' + k] + ' a ' + k).join(', ') + ', over ' + rs.length + ' calls');
}
for (const r of rows) {
  if (r.gen || SOUND.has(r.name) || COUNTS[r.name] || longest.get(r.name) - r.mean <= 1000) continue;
  console.log('NOTE: ' + r.name + ' is costed by its mean, ' + r.mean.toFixed(1) + ' cycles, and its longest call took ' + longest.get(r.name));
}
model.call['#sound'] = 1;
model.call['#irq'] = Math.round((own.get('irq_entry') || 0) / (times.get('irq_entry') || 1) * 10) / 10;
for (const [k, c] of seg) if (k[0] !== '#') { const v = c / seg.get('#' + k); if (v > 0) model.seg[k] = Math.round(v * 10) / 10; }
rows.sort((a, b) => b.total - a.total);
console.log(seeds + ' sessions of ' + frames + ' frames in ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s');
for (const r of rows.slice(0, 50)) console.log(r.name.padEnd(28) + String(r.n).padStart(9) + ' times' + r.mean.toFixed(1).padStart(10) + ' mean' + r.sd.toFixed(1).padStart(10) + ' sd' + (r.total / 1e6).toFixed(2).padStart(9) + 'M' + (r.gen ? '  (waits)' : ''));
if (out) { fs.writeFileSync(out, JSON.stringify(model) + '\n'); console.log('wrote ' + out + ': ' + Object.keys(model.call).length + ' routines, ' + Object.keys(model.seg).length + ' stretches'); }
