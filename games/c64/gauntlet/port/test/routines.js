'use strict';
// The music player alone against the disk's (kit/cpu/cpu6502.js), on tunes made at random: every
// command and every range of notes, most of which the three tunes on the disk never use. The game's
// copy at $E000 and the title's at $2001 each play the same made-up tunes as the port, and all of
// their state, and what they write to the SID, is compared after every frame.
//   node port/test/routines.js [tunes, default 300]
const path = require('path');
const lib = require('./lib.js');
const { CPU } = require(path.join(lib.REPO, 'kit/cpu/cpu6502.js'));
const { loadPort } = require('./port.js');
loadPort();
const TUNES = +(process.argv[2] || 300), TUNE = 0x6000;

// a stream: commands 1 to $21, a byte each, and notes. Marks and repeats come in pairs, so that no
// repeat goes back to where no mark was set, and no command stops the tune before its end
function stream(r, n) {
  const out = [];
  let marks = [false, false];
  const some = a => a[r(a.length)];
  for (let i = 0; i < n; i++) {
    for (let k = r(5); k--;) {
      const c = 1 + r(33);
      if (c === 30) continue;
      if (c === 17 || c === 19) marks[c === 19 ? 1 : 0] = true;
      if ((c === 16 && !marks[0]) || (c === 18 && !marks[1])) continue;
      if (c === 16) marks[0] = false; if (c === 18) marks[1] = false;
      const v = c === 16 || c === 18 ? 1 + r(3) : c === 5 ? some([r(100), 100 + r(6)]) : c === 7 ? some([r(12), 99 + r(5)]) : c === 8 ? r(4)
        : c === 15 ? r(6) : c === 21 ? r(256) : c === 25 ? r(3) : c === 26 ? some([0, 1, 12, 255, 244]) : c === 28 || c === 31 ? some([0, r(24)]) : c === 29 ? r(24) : some([0, r(256), r(8)]);
      out.push(c, v);
    }
    // a note, at times one that slides on from the last ($FF for its length)
    if (r(12) === 0) out.push(0x80 + r(0x5A), 0xFF);
    out.push(r(10) ? 0x80 + r(0x5A) : 0, 1 + r(12));
  }
  return out.concat([30, 0, 0, 255, 0, 255]);
}
function tune(r) {
  const s = [0, 1, 2].map(() => stream(r, 25)), base = 4, head = [s[0].length, s[0].length + s[1].length].flatMap(v => [v & 255, v >> 8]);
  return head.concat(...s, new Array(base).fill(0));
}
const COPIES = [
  { name: 'the game\'s', F: 'GauntletPort', N: 'GauntletNames', zp: 0x02, play: 0xE000, init: 0xE003, ram: () => lib.memory(), work: ['music_cmd_lo', 'music_cmd_hi'] },
  { name: 'the title\'s', F: 'GauntletFront', N: 'GauntletFrontNames', zp: 0xB0, play: 0x2001, init: 0x2004, ram: () => lib.frontMemory().ram, work: [0x2096, 0x2097] },
];
let fails = 0;
for (const c of COPIES) {
  const N = globalThis[c.N], index = new Map(require(c.play < 0x8000 ? '../../parts/front/listing.json' : '../../parts/game/listing.json').index.map(i => [i.n, i.a]));
  const skip = new Set(c.work.map(w => (typeof w === 'string' ? index.get(w) : w)));
  for (let z = 0; z < 256; z++) skip.add(z);
  for (let z = 0x100; z < 0x200; z++) skip.add(z);
  let frames = 0, bad = null;
  const seen = new Uint8Array(65536);
  for (let t = 1; t <= TUNES && !bad; t++) {
    const r = lib.rng(t * 7717), a = c.ram(), song = tune(r);
    a.set(song, TUNE);
    const b = a.slice(), sid = [[], []];
    const cpu = new CPU(a, { port: 0x35, io: { read: () => 0, write: (x, v) => { if (x >= 0xD400 && x < 0xD419) sid[0].push([x & 31, v]); } } });
    const P = globalThis[c.F].makePort(b, { sidWrite: (x, v) => sid[1].push([x, v & 255]) });
    const call = (pc, regs) => cpu.call(pc, regs, { executed: seen });
    call(c.init, { a: TUNE & 255, x: TUNE >> 8 });
    P.music_init(TUNE);
    for (let f = 0; f < 600; f++, frames++) {
      call(c.play, {}); P.music_play();
      for (let x = 0; x < 65536; x++) if (a[x] !== b[x] && !skip.has(x)) { bad = 'tune ' + t + ', frame ' + f + ', $' + x.toString(16) + ': ' + a[x].toString(16) + ' and ' + b[x].toString(16); break; }
      if (!bad && JSON.stringify(sid[0]) !== JSON.stringify(sid[1])) bad = 'tune ' + t + ', frame ' + f + ': the SID differs';
      if (bad || !a[N.music_on]) break;
      sid[0].length = sid[1].length = 0;
    }
  }
  if (bad) fails++;
  const code = require(c.play < 0x8000 ? '../../parts/front/listing.json' : '../../parts/game/listing.json').records.filter(q => q.t === 'code' && q.a >= c.play && q.a < c.play + 0x583);
  const left = code.filter(q => !seen[q.a]).map(q => q.a.toString(16));
  console.log((bad ? 'FAIL ' + bad : 'ok   ') + ' ' + c.name + ' music player: ' + TUNES + ' tunes, ' + frames + ' frames; instructions not run: ' + (left.join(' ') || 'none'));
}
process.exitCode = fails ? 1 : 0;
