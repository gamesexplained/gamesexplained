#!/usr/bin/env node
// Holds the pages' rules and the sound player to the game's own code in listing.json.
// - led-fuel: how far a tank lasts, at each speed on each stage, against scroll_road, run_schedule
//   and burn_fuel run together.
// - led-frogs: which turns of the stick shake the frogs off, against player_normal.
// - led-softek: which keys bring the version message, against show_version with the keyboard's lines.
// - The two endings: pick_ending_message for every state of the rival, and how long he keeps it.
// - led-sound: every write to the sound chip of every tune, setting and effect in 1,500 frames.
//   node games/c64/led-storm/test_rules.js
'use strict';
const assert = require('assert');
const { g, make, begin, RAM } = require('./harness.js');
{ // 54 drives in which nothing is collected
  const { ledFuel } = g.run('how-it-works.html', 'led-fuel', 'ledFuel');
  for (let st = 0; st < 9; st++) for (let v = 1; v <= 6; v++) {
    const S = make(st), r = S.ram; let dead = false, steps = 0;
    S.call(0x192D); r[0x66E] = r[0x1DDD] = 0; for (let i = 1; i < 10; i++) r[0x66E + i] = 1;
    S.hooks[0x4E72] = () => { throw new Error('out of fuel'); };
    while (!dead && !r[0x41]) { r[0x17] = v; S.call(0x3DC6); if (r[0x41]) { steps++; break; } S.call(0x1D09); try { S.call(0x1DD3); } catch (e) { if (e.message !== 'out of fuel') throw e; dead = true; } steps++; }
    const p = ledFuel(st, v, 0);
    assert.deepStrictEqual([p.ok, p.steps, p.left], [!dead, steps, dead ? 0 : r[0x26]], `stage ${st + 1}, speed ${v}`);
  }
}
{ // the stick turned at random, with frogs on the car
  const { frogCounter } = g.run('how-it-works.html', 'led-frogs', 'frogCounter');
  let x = 7, thrown = 0; const rnd = () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return x >>> 0; };
  for (let run = 0; run < 60; run++) {
    const S = make(0), r = S.ram, c = frogCounter(); let off = false;
    r[0x59] = r[0x5A] = r[0x5B] = 0; S.hooks[0x2971] = (q) => { off = true; q.rts(); }; S.hooks[0x228E] = (q) => q.rts();
    for (let t = 0, dir = 0; t < 120; t++) {
      if (rnd() % (1 + run % 7) === 0) dir = [0, 4, 8][rnd() % 3];
      r[0x58] = 3; r[0x28] = dir; off = false; S.call(0x2265); const got = c.step(dir);
      assert.strictEqual(got, off, `turn ${run}, step ${t}`); if (off) { thrown++; break; }
    }
  }
  assert(thrown > 15 && thrown < 60);
}
{ // all 64 ways to hold the six keys
  const { seenKeys, SOFTEK } = g.run('discoveries.html', 'led-softek', 'seenKeys', 'SOFTEK');
  for (let set = 0; set < 64; set++) {
    const down = Object.keys(SOFTEK).filter((k, i) => set >> i & 1), S = make(0); let shown = false;
    S.key = (a) => { // the lines of port A that are low pull every line they are joined to
      let A = ~a & 255, B = 0; for (let n = 0; n < 6; n++) for (const k of down) { const [p, q] = SOFTEK[k]; if (A >> p & 1) B |= 1 << q; if (B >> q & 1) A |= 1 << p; }
      return ~B & 255; };
    S.hooks[0x49A0] = (c) => { shown = true; c.rts(); }; S.hooks[0x8F03] = (c) => c.rts();
    S.call(0x8ED0); assert.strictEqual(shown, seenKeys(new Set(down)).size === 6, down.join(''));
  }
}
{ // who has won, and for how long the blue car counts as just gone
  for (let state = 0; state < 0x14; state++) { const S = make(8); S.hooks[0x1522] = (c) => c.rts(); S.hooks[0x49D9] = (c) => c.rts(); S.ram[0x321F] = state; S.call(0x150A); assert.strictEqual(S.ram[0x155E], state === 0x0A ? 2 : 0); }
}
{ // a flag gate, moved by the game's own steps from the right edge of its world to off the left one
  const { gateScores } = g.run('discoveries.html', 'led-gate', 'gateScores');
  for (const down of [0xBF, 0xC0, 0xF0]) {
    const S = begin(1), r = S.ram; let won = false; S.hooks[0x2BB1] = (c) => { won = true; c.rts(); };
    assert.strictEqual(r[0x686], 0x56, "the car's place"); r[0x68B] = 255; r[0x697] = 0; r[0x6A3] = down;
    for (let flag = 255; flag > -60; flag--) { won = false; S.call(0x2A47, { x: 5 }); assert.strictEqual(won, gateScores((0x56 - flag) * 2, down), `flag at ${flag}`); S.call(0x310A, { x: 5, a: 1 }); }
  }
  const shape = RAM[0xF82 + 0x3C] | RAM[0xFEC + 0x3C] << 8; assert.strictEqual(RAM[shape + 5] * 2, 184, 'the right flag');
}
{ // the sound player
  g.lib('sid', 'cpu6502'); const { CPU } = C64Cpu;
  const { createDriver, LED_TUNES, LED_FILTER, LED_EFFECTS } = g.run('sound.html', 'led-sound', 'createDriver', 'LED_TUNES', 'LED_FILTER', 'LED_EFFECTS');
  const page = g.read('sound.html').match(/const mem = (\[\[.*?\]\])\.map/)[1], mem = new Function('g', 'return ' + page)(g.listing()).map(([a, b]) => [a, b.slice()]);
  const tunes = [...LED_TUNES, ...LED_FILTER, ...LED_EFFECTS], Z = { a: 0, x: 0, y: 0 }; let writes = 0;
  tunes.forEach((u, t) => {
    const m = RAM.slice(), regs = new Uint8Array(25); let w = [];
    const cpu = new CPU(m, { port: 0x35, io: { read() { return 0; }, write(a, v) { if (a >= 0xD400 && a < 0xD419) { regs[a - 0xD400] = v; w.push(a - 0xD400, v); } } } });
    const call = (a, r) => cpu.call(a, { ...Z, ...r }, { hooks: { 0x4999: (c) => c.rts(), 0x4B22: (c) => c.rts() }, maxSteps: 2e5 });
    m[0x3DC5] = u.base || 0xB7; call(0x3DAA); call(0x6809, { x: u.effect == null ? u.tune : 1 });
    if (u.phrase) { call(0x68C4); regs.fill(0, 0, 14); m[0xD0] = m[0xD1] = 0; m[0x7A] = 0; m[0x7B] = 0x9C; m[0x7E] = 1; for (let i = 0; i < 4; i++) { m[0x9C00 + 3 * i] = 0x8A; m[0x9C01 + 3 * i] = 0xA9; m[0x9C02 + 3 * i] = 0x89; } m[0x9C0C] = 0x86; }
    if (u.effect != null) { call(0x68C4); regs.fill(0, 7, 21); m[0xD0] = m[0xD1] = m[0xD2] = 0; m[0x6899] = u.effect; }
    const d = createDriver({ mem, tunes }, C64Cpu); d.init(t); assert.deepStrictEqual([...d.sid], [...regs], u.name);
    for (let f = 0; f < 1500; f++) { w = []; call(0x68C4); d.play(); assert.deepStrictEqual([...d.writes], w, `${u.name}, frame ${f}`); writes += w.length / 2; }
  });
  assert(writes > 50000);
}
console.log('ok: fuel, frogs, keys, endings and the sound player follow the game');
