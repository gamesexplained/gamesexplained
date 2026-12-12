'use strict';
// The paths play seldom reaches, each forced from the hand-over by an edit made to the game's memory
// and the port's alike before the first instruction, then played by sessions.js's player in the
// lockstep (lockstep.js) until the war ends or the passes run out:
//   lost        Luxor and Morkin dead: the first night ends the war, Doomdark's victory
//   xajorkith   Morkin dead and Xajorkith (stronghold 96) Doomdark's: his victory
//   ushgarak    Ushgarak (stronghold 6) held by the Free: their victory
//   crown       Morkin carrying the Ice Crown at Lake Mirrow (x 9, y 18): the Crown destroyed
//   ring        Luxor dead with the Moon Ring: it drops, his lords fall out of command, and Morkin,
//               on the same square, can take it up
//   gard        the four at the Citadel of Gard with its lord: recruiting the lord and his men,
//               standing men on guard
//   wolves      Luxor among wolves, carrying Wolfslayer, Morkin among dragons
//   select      every lord on the player's side, so that select's list runs to its second column
// The cassette holds a game saved at the hand-over, so that the end of the war can load it. Then it
// lists the port's routines no scenario called.
//   node scenarios.js [passes] [name ...]
const lib = require('./lib.js');
const ls = require('./lockstep.js');
const { player, caller } = require('./sessions.js');

const LORD = i => 0x6C00 + 32 * i;
const at = (M, i, x, y) => { M[LORD(i)] = x; M[LORD(i) + 1] = y; };
const MAP = (x, y) => 0x6FC0 + (y << 6) + x;
const SCENARIOS = {
  lost: M => { M[LORD(0) + 0x13] = 0; M[LORD(1) + 0x13] = 0; },
  xajorkith: M => { M[LORD(1) + 0x13] = 0; M[0x6774 + 2 * 96] &= ~3; },
  ushgarak: M => { M[0x6774 + 2 * 6] = (M[0x6774 + 2 * 6] & ~3) | 1; },
  crown: M => { at(M, 1, 9, 18); M[LORD(1) + 0x1E] = 14; },
  ring: M => { M[LORD(0) + 0x13] = 0; },
  gard: M => { for (let i = 0; i < 4; i++) at(M, i, 10, 56); },
  wolves: M => {
    M[MAP(12, 41)] = (M[MAP(12, 41)] & 15) | 0x10; M[LORD(0) + 0x1E] = 12;
    at(M, 1, 13, 41); M[MAP(13, 41)] = (M[MAP(13, 41)] & 15) | 0x20;
  },
  select: M => { for (let i = 4; i < 32; i++) M[LORD(i) + 6] = 1; },
};

// run one scenario: { ok, passes, frames, day, over, calls }
function scenario(name, passes, seed = 7, night = 12) {
  const out = ls.run({ timing: s => { for (const [k, v] of Object.entries(s.calls || {})) calls[k] = (calls[k] || 0) + v; } });
  const calls = {};
  // the cassette holds the game as the hand-over has it, saved, so that the end of the war can load
  const block = { flag: 0xFF, bytes: out.m.ram.slice(0x676E, 0x676E + 0x1892) };
  out.m.tape.block = { flag: 0xFF, bytes: block.bytes.slice() };
  out.P.io.tape.block = { flag: 0xFF, bytes: block.bytes.slice() };
  SCENARIOS[name](out.m.ram);
  SCENARIOS[name](out.P.M);
  const pl = player(lib.makeRnd(seed), { saves: true, night });
  const res = out.ls.run({ passes, stopOnDiff: true,
    onFrame: (fr, mm, l) => {
      if (mm.cpu.pc === lib.GET_KEY) pl.wait = caller(mm);
      pl.frame(fr, mm);
      if (pl.over || mm.frames > 400000) l.stopped = true;
    } });
  return { res, m: out.m, calls, over: pl.over };
}

module.exports = { SCENARIOS, scenario };

if (require.main === module) {
  const passes = +(process.argv[2] || 150);
  const names = process.argv.length > 3 ? process.argv.slice(3) : Object.keys(SCENARIOS);
  const all = {};
  let bad = 0;
  for (const n of names) {
    const t = Date.now();
    let r;
    try { r = scenario(n, passes); } catch (e) { bad++; console.log(n + ': ' + String(e.stack || e).split('\n').slice(0, 8).join('\n  ')); continue; }
    for (const [k, v] of Object.entries(r.calls)) all[k] = (all[k] || 0) + v;
    if (!r.res.ok) bad++;
    console.log(n + ' (' + (Date.now() - t) + ' ms, ' + r.m.frames + ' frames, day ' + (r.m.ram[0x676E] | r.m.ram[0x676F] << 8) +
      (r.over ? ', the war over and nothing on the tape' : '') + ', war state ' + r.m.ram[0x8FF7] + '/' + r.m.ram[0x8FF8] + '): ' + ls.describe(r.res).split('\n').join('\n  '));
  }
  const P = require('./port.js').loadPort().makePort(new Uint8Array(65536), {});
  const never = Object.values(P.CODE).filter(k => !all[k]);
  console.log('routines never called in these runs: ' + (never.length ? never.join(' ') : 'none'));
  process.exitCode = bad ? 1 : 0;
}
