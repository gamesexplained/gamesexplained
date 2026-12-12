'use strict';
// The Play page's machine (page/runtime.js) held to the game: the page's blocks run in node on the
// memory the page carries, beside the game on the 48K machine (lib.js) with the same keys.
// - Pace: from the hand-over, through the menu into play, and from moments of play, the frame on
//   which each pass begins on the page and on the machine. The page is handed the whole ROM and
//   the refresh register's values the game loaded, in order, so both play the same game, pass for
//   pass: what differs is only the time the page gives each stretch.
// - Every stretch the page meets has a cost (rt.missing empty).
// - The page reads none of the code it leaves out: run on the packed memory and on the whole, it
//   gives the same memory at every pass.
//   node t-page.js [passes] [state filter]   (default 400 from the hand-over, then 100 from each
//                                             of the held-back session's moments)
const fs = require('fs'), path = require('path');
const lib = require('./lib.js');
const { loadPort, SRC } = require('./port.js');
const { player } = require('./sessions.js');
const { READS_R } = require('./lockstep.js');
const { pack } = require('../scripts/pack-data.js');
loadPort();
require(path.join(SRC, '..', 'page', 'runtime.js'));
const { KLPage, KLPort } = globalThis;
const cost = JSON.parse(fs.readFileSync(path.join(SRC, '..', 'cost.json'), 'utf8'));
const ROM = lib.rom();

let fails = 0;
const fail = (...w) => { fails++; console.log('FAIL', ...w); };
const b64 = u => Buffer.from(u).toString('base64');

// The machine, its keys set per frame (frameKeys) and per pass (passKeys), recording the frame each
// pass begins on and the R values its LD A,Rs load
// (here: a moment saved at the pass loop's head, whose pass begins where it stands)
function machineRun(m, passes, frameKeys, passKeys, here) {
  const rs = [], at = [], mem = [];
  for (const a of READS_R) { const prev = m.hooks[a + 2]; m.hooks[a + 2] = mm => { rs.push(mm.cpu.a); return prev ? prev(mm) : false; }; }
  let n = 0;
  const f0 = m.frames;
  const begin = mm => { at.push(mm.frames - f0); mem.push(mm.ram.slice(0x4000)); passKeys(n++, mm); };
  if (here) begin(m);
  m.onPass = begin;
  for (let g = 0; n < passes && g < passes * 200; g++) { frameKeys(m.frames - f0, m); m.runFrames(1); }
  return { rs, at, mem };
}
// The page, given the same: the frame each pass begins on, and memory at each pass
function pageRun(data, start, passes, frameKeys, passKeys, rs, entry) {
  let ri = 0, n = 0;
  const at = [], mem = [], keys = { keys: new Set(), joy: 0, releaseAll() { this.keys.clear(); this.joy = 0; }, press(k) { this.keys.add(k); } };
  let rt = null;
  rt = KLPage.create({ data, cost, rom: ROM, onPass: () => {
    if (!rt) return;
    at.push(rt.frame - f0); mem.push(rt.M.slice(0x4000));
    passKeys(n++, keys); sync();
  } });
  const sync = () => { rt.input.keys = new Set(keys.keys); rt.input.joy = keys.joy; };
  rt.P.io.readR = () => (ri < rs.length ? rs[ri++] : 0);
  rt.restore(start, entry);
  const f0 = rt.frame;
  for (let g = 0; n < passes && g < passes * 200; g++) { frameKeys(rt.frame - f0, keys); sync(); rt.runFrame(); }
  return { at, mem, missing: [...rt.missing] };
}
// skip: the addresses the page leaves blank (the code it does not carry), from $4000
function compare(name, mach, page, passes, skip) {
  const n = Math.min(passes, mach.at.length, page.at.length);
  // the same game on both, or the times say nothing
  for (let k = 0; k < Math.min(n, mach.mem.length, page.mem.length); k++) {
    let a = 0;
    // the stack ($5B00-$5B9F) and the stack pointer draw_rows saves ($5BA9) are the game's own
    while (a < 0xC000 && (mach.mem[k][a] === page.mem[k][a] || (skip && skip[a + 0x4000]) || (a >= 0x1B00 && a <= 0x1BAA && !(a >= 0x1BA0 && a < 0x1BA9)))) a++;
    if (a < 0xC000) { fail(name + ': the page plays another game from pass ' + k + ' ($' + (a + 0x4000).toString(16) + ')'); return; }
  }
  if (n < passes) fail(name + ': only ' + n + ' passes (machine ' + mach.at.length + ', page ' + page.at.length + ')');
  const errs = [];
  for (let k = 1; k < n; k++) errs.push(page.at[k] - mach.at[k]);
  const last = errs.length ? errs[errs.length - 1] : 0, worst = errs.reduce((w, e) => Math.abs(e) > Math.abs(w) ? e : w, 0);
  const frames = mach.at[n - 1] || 1;
  console.log((Math.abs(last) / frames > 0.03 ? 'FAIL ' : 'ok   ') + name + ': pass ' + (n - 1) + ' at frame ' + mach.at[n - 1] + ' on the machine, ' +
    page.at[n - 1] + ' on the page (' + (last / frames * 100).toFixed(1) + '%); the furthest apart ' + worst + ' frames');
  if (Math.abs(last) / frames > 0.03) fails++;
  if (page.missing.length) fail(name + ': stretches with no cost: ' + page.missing.join(' '));
}

const passes = +(process.argv[2] || 400), filter = process.argv[3] || 's6-p0';
// From the hand-over: 0 held at frames 100-109, then the sessions' player
{
  const frameKeys = (f, k) => { if (f >= 100 && f < 110) { k.releaseAll(); k.press('0'); } else if (f === 110) k.releaseAll(); };
  const mk = () => { const input = player(lib.makeRnd(1)); return (n, k) => input(n, k); };
  const mach = machineRun(lib.boot(), passes, frameKeys, mk());
  const data = pack().state, whole = pack({ whole: true }).state;
  const page = pageRun(data, data, passes, frameKeys, mk(), mach.rs, P => P.program('entry'));
  compare('from the hand-over', mach, page, passes, pack().blank);
  // the packed memory against the whole, pass by pass
  const pw = pageRun(whole, whole, Math.min(passes, 200), frameKeys, mk(), mach.rs, P => P.program('entry'));
  const { blank } = pack();
  let bad = 0;
  for (let k = 0; k < Math.min(page.mem.length, pw.mem.length) && !bad; k++) {
    for (let a = 0; a < 0xC000; a++) if (!blank[a + 0x4000] && page.mem[k][a] !== pw.mem[k][a]) { fail('pass ' + k + ': $' + (a + 0x4000).toString(16) + ' differs on the packed memory'); bad++; break; }
  }
  if (!bad) console.log('ok   the packed memory gives the same game as the whole for ' + Math.min(page.mem.length, pw.mem.length) + ' passes');
}
// From moments of play the fit never saw
for (const f of lib.states(filter)) {
  const s = lib.readState(f);
  const m = lib.restore(s);
  if (m.cpu.pc !== lib.PASS_AT) continue;
  const n = Math.min(passes, 100);
  const mk = () => { const input = player(lib.makeRnd(7)); return (k, kk) => input(k, kk); };
  const mach = machineRun(m, n, () => {}, mk(), true);
  const st = Object.assign({}, s, { ram: b64(lib.restore(s).ram.subarray(0x4000)), from: 0x4000 });
  const page = pageRun(pack().state, st, n, () => {}, mk(), mach.rs, P => P.program('pass'));
  compare(f, mach, page, n);
}
console.log(fails ? fails + ' failed' : 'all ok');
process.exitCode = fails ? 1 : 0;
