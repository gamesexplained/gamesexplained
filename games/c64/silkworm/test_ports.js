#!/usr/bin/env node
// Holds the pages' ported rules and scenes to the game's own code in listing.json.
// - sw-choose: the attack for every wave, step and random draw, against choose_attacks with
//   random_number ($7F0D) made to answer each value in turn.
// - sw-land: the characters of every wave's background and the ground, with its colours, against the
//   screens and colour RAM the running game builds.
// - sw-effects and sw-guns: the register writes of the effects against the game's play_effect and
//   update_effects called in the same order; the firing effect opens no gate, all others do.
// - The scenes (sw-goose, sw-mine, sw-life, sw-gunship, sw-cut, sw-end) end as the pages say.
// - sw-ghost: the recorded moves write into make_heli_bullet and stop the processor.
//   node games/c64/silkworm/test_ports.js
'use strict';
const path = require('path'), assert = require('assert');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const C64Cpu = require(path.join(ROOT, 'kit/cpu/cpu6502.js'));
const g = game(__dirname);
g.lib('c64');
globalThis.C64Machine = require(path.join(ROOT, 'kit/c64/machine.js'));
const ram = g.listing().ram;
for (const b of ['sw-game', 'sw-draw', 'sw-ui', 'sw-names', 'sw-land']) g.sameBlock(b);
const { silk } = g.run('discoveries.html', 'sw-game', 'silk');
globalThis.silk = silk;

{ // the choice of an attack
  const { chosen } = g.run('how-it-works.html', 'sw-choose', 'chosen');
  const mem = ram.slice(); let want = 0, cases = 0;
  const cpu = new C64Cpu.CPU(mem, { port: 0x35 });
mem[0x7F0D] = 0xA9; mem[0x7F0F] = 0x60;             // random_number answers want
  for (let w = 0; w < 11; w++) for (let step = 0; step < 83; step++) for (want = 0; want < 4; want++) {
    mem[0xFF] = w; mem[0x0AF0] = step; mem[0x7D92] = 0xFF; mem[0x7D93] = 0xFE; mem[0x7DA6] = 0; mem[0x7DA7] = 0;
    mem[0x7F0E] = want; cpu.call(0x7DDC, {}, { maxSteps: 5000 });
    assert.strictEqual(mem[0x7D92], chosen(ram, w, step, want), `wave ${w + 1}, step ${step}, draw ${want}`); cases++;
  }
  assert.strictEqual(cases, 3652);
}

{ // the landscapes
  const { landscape } = g.run('levels.html', 'sw-land', 'landscape');
  for (let n = 0; n < 11; n++) {
    const m = silk.start(ram, n, 'heli'), l = landscape(ram, n); silk.safe(m);
    for (let i = 0; i < 700; i++) { silk.calm(m); m.runFrames(1); }
    let ok = 1e9;
    for (const s of [0xC000, 0xC400]) for (let o = 0; o < l.len * 4; o++) { let bad = 0; for (let r = 0; r < 16; r++) for (let c = 2; c < 37; c++) if (m.ram[s + (3 + r) * 40 + c] !== l.back(c + o, r)) bad++; ok = Math.min(ok, bad); }
    assert.strictEqual(ok, 0, 'background of wave ' + (n + 1));
    ok = 1e9;
    for (const s of [0xC000, 0xC400]) for (let o = 0; o < 140; o++) { let bad = 0; for (let r = 0; r < 4; r++) for (let c = 2; c < 37; c++) if (m.ram[s + (19 + r) * 40 + c] !== l.groundCell(c + o, r)[0]) bad++; ok = Math.min(ok, bad); }
    assert.strictEqual(ok, 0, 'ground of wave ' + (n + 1));
    ok = 1e9;
    for (let o = 0; o < 140; o++) { let bad = 0; for (let r = 0; r < 4; r++) for (let c = 2; c < 37; c++) if ((m.colour[(19 + r) * 40 + c] & 15) !== (l.groundCell(c + o, r)[1] & 15)) bad++; ok = Math.min(ok, bad); }
    assert.strictEqual(ok, 0, 'ground colours of wave ' + (n + 1));
  }
}

{ // the sound effects
  const { createEffects } = g.run('how-it-works.html', 'sw-effects', 'createEffects');
  const { createGuns } = g.run('discoveries.html', 'sw-guns', 'createGuns');
  const D = { bytes: ram.slice(0x4AE7, 0x4BFC), events: [...Array(11).keys()].map((e) => ({ effects: [e, (e + 3) % 11] })) };
  for (let t = 0; t < 11; t++) {
    const mem = ram.slice(), log = [];
    const cpu = new C64Cpu.CPU(mem, { port: 0x35, io: { read: (a) => mem[a], write: (a, v) => { if (a >= 0xD400 && a < 0xD419) log.push(a - 0xD400, v); } } });
    const E = createEffects(D, C64Cpu); E.init(t);
    for (const e of D.events[t].effects) cpu.call(0x4B78, { a: e, x: 0, y: 0 });
    for (let f = 0; f < 70; f++) { cpu.call(0x4BCA, {}); E.play(); assert.deepStrictEqual(E.writes, log.splice(0), `effect ${t}, frame ${f}`); }
    assert.strictEqual(ram[0x4B57 + t] & 1, t === 10 ? 0 : 1, 'gate of effect ' + t);
  }
  const G = createGuns(D, C64Cpu); G.init(0);
  for (let f = 0; f < 80; f++) { G.play(); for (let i = 0; i < G.writes.length; i += 2) if ([4, 11, 18].includes(G.writes[i])) assert.strictEqual(G.writes[i + 1] & 1, 0, 'the guns open a gate'); }
}

{ // the scenes
  const count = (m, t) => { let n = 0; for (let i = 3; i < 25; i++) if (silk.type(m, i) === t) n++; return n; };
  const until = (m, f, max) => { for (let i = 0; i < max; i++) { m.runFrames(1); if (f(m)) return i; } return -1; };
  const { goose } = g.run('how-it-works.html', 'sw-goose', 'goose');
  let whole = false;
  let m = goose(ram, true); assert(until(m, (x) => { whole = whole || count(x, 0x43) > 0; return count(x, 0x42); }, 700) > 0); m.runFrames(4); assert.strictEqual(count(m, 0x42), 2); assert(!whole, 'broken before it is whole');
  m = goose(ram, false); assert(until(m, (x) => count(x, 0x42), 1200) > 0); m.runFrames(4); assert.strictEqual(count(m, 0x42), 1);
  m = goose(ram, true, 'both'); assert(until(m, (x) => count(x, 0x42), 700) > 0); m.runFrames(4); assert.strictEqual(count(m, 0x42), 4, 'two tokens for each of two players');
  m = goose(ram, false, 'both'); assert(until(m, (x) => count(x, 0x42), 1200) > 0); m.runFrames(4); assert.strictEqual(count(m, 0x42), 2);
  const { mine } = g.run('how-it-works.html', 'sw-mine', 'mine');
  m = mine(ram, true); assert(until(m, (x) => x.ram[0x35AB], 500) > 0, 'the cloud raises the shield'); const up = until(m, (x) => !x.ram[0x35AB], 400); assert(up > 240 && up < 262, 'for about 250 frames');
  m = mine(ram, false); assert(until(m, (x) => count(x, 0x0D) >= 4, 500) > 0, 'the shot cloud is a smart bomb'); assert.strictEqual(m.ram[0x35AB], 0);
  const { life } = g.run('discoveries.html', 'sw-life', 'life');
  for (const on of [false, true]) { m = life(ram, on); m.runFrames(420); assert(m.ram[0x66CF] >= 5); assert.strictEqual(m.ram[0x4F16], on ? 2 : 1); }
  const { gunship } = g.run('discoveries.html', 'sw-gunship', 'gunship');
  const height = (hold) => { const x = gunship(ram); x.hold = hold; x.runFrames(800); return silk.y(x, silk.find(x, 8)); };
  const up1 = height(4), rest = height(0), down = height(8); assert(up1 < rest && rest < down, 'left is up and right is down');
  const { permanent } = g.run('discoveries.html', 'sw-perm', 'permanent');
  for (const [n, kept] of [[5, 0], [10, 1]]) { m = permanent(ram, n); m.runFrames(600); assert(m.lost && silk.type(m, 1) === 1 && m.ram[0x4F16] === 2); assert.strictEqual(m.ram[0x2F1F], kept, n + ' tokens'); }
  const { turret } = g.run('discoveries.html', 'sw-turret', 'turret');
  m = turret(ram, true); m.runFrames(1500); assert(m.shot && m.seen === 1 && m.tries > 10, 'a shot turret keeps the others away');
  m = turret(ram, false); m.runFrames(1500); assert(!m.shot && m.seen > 1 && m.tries === 0, 'one that leaves does not');
  const { cutBoss } = g.run('discoveries.html', 'sw-cut', 'cutBoss');
  m = cutBoss(ram); m.runFrames(300); assert.strictEqual(count(m, 0x3F), 3); assert.strictEqual(silk.y(m, 1), 100);
  const { ending } = g.run('discoveries.html', 'sw-end', 'ending');
  m = ending(ram); let top = 0; assert(until(m, (x) => { const s = parseInt(x.ram[0x66CF].toString(16) + x.ram[0x66CE].toString(16).padStart(2, '0'), 10); if (s > top) top = s; return top > 3000 && s === 0; }, 3000) > 0, 'the title returns'); assert(top > 3030 && top < 3200, 'after 303,000 points');
}

{ // the crash
  const { ghost, move, MOVES } = g.run('discoveries.html', 'sw-ghost', 'ghost', 'move', 'MOVES');
  const m = ghost(ram); let first = 0, stopped = 0;
  try { for (let i = 0; i < MOVES.length; i++) { move(m, i); m.runFrames(12); if (!first && m.ram[0x6E8A] !== 0x3C) first = i; } } catch (e) { assert.match(e.message, /^JAM/); stopped = 1; }
  assert(first > 1890, 'a bullet writes into make_heli_bullet'); assert(stopped, 'the processor stops');
}
console.log('silkworm: the choice of attacks, eleven landscapes, the effects, the scenes and the crash hold');
