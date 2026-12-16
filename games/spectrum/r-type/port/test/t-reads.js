'use strict';
// Which bytes the page does not carry does the port read? The page's machine (page/runtime.js) on
// the memory the page carries (scripts/pack-data.js), its memory watched: a read of a byte the page
// blanked, before anything has written it, is counted. Such a read is a byte the page must keep
// (pack-data.js, WORKED_OUT, or an address port/src names). From the hand-over with seeded players,
// and from a moment of play on each level (work/level-N-play.json), where the map of characters
// shown ($8100-$837F) and the back screen ($6000-$77FF), which play writes over the code that was
// there at the hand-over, are left out.
//   node test/t-reads.js [frames]
const fs = require('fs'), path = require('path'), vm = require('vm');
const lib = require('./lib.js');
const { loadPort } = require('./port.js');
const { pack } = require('../scripts/pack-data.js');
loadPort(new Uint8Array(65536), {});
// the page's machine with its memory behind a proxy that counts the reads (READS) of a byte the
// page does not hold, and has not written since
const READS = new Map();
const src = fs.readFileSync(path.join(lib.GAME, 'port/page/runtime.js'), 'utf8')
  .replace('  const M = new Uint8Array(0x10000);', `  const RAW = new Uint8Array(0x10000), WR = new Uint8Array(0x10000);
  let heldRef = null;
  const M = new Proxy(RAW, {
    get(t, p) {
      if (typeof p === 'string' && p !== '' && !isNaN(+p)) { const i = +p; if (heldRef && !heldRef[i] && !WR[i]) READS.set(i, (READS.get(i) || 0) + 1); return t[i]; }
      const v = t[p]; return typeof v === 'function' ? v.bind(t) : v;
    },
    set(t, p, v) { if (!isNaN(+p)) { t[+p] = v; WR[+p] = 1; } else t[p] = v; return true; },
  });`)
  .replace('const held = new Uint8Array(0x10000);', 'const held = new Uint8Array(0x10000); heldRef = held;')
  .replace('    M.fill(0); held.fill(0);', '    M.fill(0); held.fill(0); WR.fill(0);')
  .replace('      M.set(bytes.subarray(0, de), ix);', '      M.set(bytes.subarray(0, de), ix); WR.fill(0, ix, ix + de);');
if (!/heldRef = held/.test(src) || !/WR.fill\(0, ix/.test(src)) throw new Error('t-reads: page/runtime.js has changed; the watch no longer fits it');
const box = { globalThis: {}, Math, Uint8Array, Set, Map, Buffer, Proxy, Error, Object, String, Number, Array, JSON, isNaN, READS, atob: s => Buffer.from(s, 'base64').toString('binary') };
box.globalThis = box; box.RTPort = globalThis.RTPort; box.RTGroups = globalThis.RTGroups;
vm.runInNewContext(src, box);
const { RTPage } = box;
const cost = require(path.join(lib.GAME, 'port/cost.json'));
const packed = pack({});
const N = +process.argv[2] || 6000;
const hex = n => '$' + n.toString(16).toUpperCase().padStart(4, '0');
let fails = 0;
function report(what, R, err, leaveOut) {
  const r = [...READS.entries()].filter(([a]) => a >= 0x5B00 && a < 0xFF80 && !(leaveOut && leaveOut(a))).sort((x, y) => x[0] - y[0]);
  const at = String.fromCharCode(R.M[0x719C]);
  if (err || r.length) { fails++; console.log('FAIL ' + what + ' (level ' + at + '): ' + (err || '') + ' ' + r.slice(0, 30).map(([a, n]) => hex(a) + ' x' + n).join(', ')); }
  else console.log(what + ': ' + N + ' frames, on to level ' + at + ', no read of a byte the page leaves out');
}
const drive = (R, seed) => {
  const pl = lib.player(seed);
  for (let f = 0; f < N; f++) {
    pl(f, { press: x => R.input.keys.add(x), releaseAll: () => R.input.keys.clear(), set joy(v) { R.input.joy = v; }, get joy() { return R.input.joy; } });
    try { R.runFrame(); } catch (e) { return e.message; }
  }
  return '';
};
for (const seed of [1, 2, 3]) {
  READS.clear();
  const R = RTPage.create({ data: packed.state, cost });
  report('from the hand-over, seed ' + seed, R, drive(R, seed));
}
const played = a => (a >= 0x8100 && a < 0x8380) || (a >= 0x6000 && a < 0x7800);
for (let level = 1; level <= 8; level++) {
  READS.clear();
  const s = JSON.parse(fs.readFileSync(path.join(lib.WORK, 'level-' + level + '-play.json'), 'utf8'));
  const R = RTPage.create({ data: packed.state, cost });
  const ram = Buffer.from(s.ram, 'base64');
  R.restore({ ram: ram.subarray(ram.length - 0xC000).toString('base64'), from: 0x4000, blank: packed.state.blank.concat(packed.state.levels[level - 1].blank),
    border: s.border, tstates: s.cpu.tstates, iff1: s.cpu.iff1 }, P => P.program(0x8649));
  report('level ' + level + ', from a moment of play', R, drive(R, 10 + level), played);
}
console.log(fails ? 'FAIL: ' + fails : 'ok');
process.exitCode = fails ? 1 : 0;
