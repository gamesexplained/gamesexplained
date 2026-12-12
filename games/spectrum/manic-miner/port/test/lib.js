'use strict';
// What the port's tests share: the game on the kit's Spectrum (kit/spectrum/machine.js), built from
// the committed listing (the 32 KB the tape loads at $8000) and the ROM's font from
// rom-excerpt.json, stopped at the game's entry ($8400); the port beside it in the lockstep
// (kit/spectrum/lockstep.js); and the input a session gives, pass by pass and frame by frame.
//   const lib = require('./lib.js');
//   const r = lib.session({ plan, passes, kempston, poke }).run();
const fs = require('fs'), path = require('path');
const GAME = path.resolve(__dirname, '../..'), ROOT = path.resolve(GAME, '../../..');
const { Machine, loadListing } = require(path.join(ROOT, 'kit/spectrum/machine.js'));
const { Lockstep, describe } = require(path.join(ROOT, 'kit/spectrum/lockstep.js'));
globalThis.window = globalThis;
require(path.join(GAME, 'port/src/mm.js'));
const { makePort, CHECKPOINTS, LOOP } = globalThis.MMPort;

const excerpt = JSON.parse(fs.readFileSync(path.join(GAME, 'rom-excerpt.json'), 'utf8'));
const ROM = new Uint8Array(16384);
ROM.set(Buffer.from(excerpt.hex, 'hex'), excerpt.from);
const ROM_RANGES = [[excerpt.from, excerpt.from + excerpt.hex.length / 2]];
const LISTING = loadListing(path.join(GAME, 'listing.json'));

// The machine at the game's entry, as the BASIC loader's RANDOMIZE USR 33792 leaves it: the 32 KB
// at $8000, the screen as the loader left it (mm1's white attributes), the stack where BASIC had it.
// A Kempston interface on port $1F when kempston is set: its bits are joy.bits, 0 when nothing is
// held, so the game finds it.
function machine({ kempston = false, contention = true } = {}) {
  const ram = new Uint8Array(65536);
  ram.set(LISTING.subarray(0x8000), 0x8000);
  ram.fill(0x38, 0x5800, 0x5B00);
  const m = new Machine({ ram, regs: { pc: 0x8400, sp: 0x752F }, passAt: LOOP, rom: ROM, romRanges: ROM_RANGES, contention });
  m.joy = { bits: 0 };
  if (kempston) {
    const portIn = m.portIn.bind(m);
    m.portIn = port => ((port & 0xFF) === 0x1F ? m.joy.bits & 0x1F : portIn(port));
  }
  return m;
}

// A session: the machine from the entry and the port beside it. plan(ctx) gives the keys (a list of
// machine.js KEY names) and the joystick's bits for each look: ctx is { pass, frame, M (the game's
// memory), title (true before the first pass of a game) }. Input changes at each yield where the
// game and the port stand at the same place.
function session({ plan = () => ({ keys: [] }), kempston = false, contention = true, maxFrames = 1200, timing, poke, stopOnDiff = true, wrap, onOut } = {}) {
  const m = machine({ kempston, contention });
  const P = makePort(new Uint8Array(65536), null);
  if (wrap) wrap(P);
  const ls = new Lockstep({
    machine: m, port: P, program: p => p.program('begin'), checkpoints: CHECKPOINTS, entry: 0x8400,
    stack: [0x9C00, 0x9CFF], passAt: LOOP, maxFrames, timing,
  });
  if (onOut) { const o = P.io.out.bind(P.io); P.io.out = (port, v, T) => { onOut(port, v, T); return o(port, v); }; }
  let pass = 0;
  // a poke writes the game's memory and the port's alike, at the start of a pass, after the compare
  const put = (a, v) => { m.ram[a] = v & 255; P.M[a] = v & 255; };
  const apply = (frame, atPass) => {
    if (poke && atPass) poke({ pass, frame, M: m.ram, put, m });
    const want = plan({ pass, frame, M: m.ram, m }) || { keys: [] };
    m.releaseAll();
    for (const k of want.keys || []) m.press(k);
    m.joy.bits = want.joy || 0;
  };
  return {
    m, P, ls,
    run(passes) {
      return ls.run({
        passes, stopOnDiff,
        onPass(n) { pass = n; apply(m.frames, true); },
        onFrame(f) { apply(f, false); },
      });
    },
  };
}

const { rng } = require('./plans.js');
module.exports = { GAME, ROOT, machine, session, rng, describe, ROM, ROM_RANGES, LISTING, makePort, CHECKPOINTS, LOOP };
