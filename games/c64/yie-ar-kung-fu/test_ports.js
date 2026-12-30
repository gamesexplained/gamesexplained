#!/usr/bin/env node
// Holds the pages' ported rules and scenes to the game's own code in listing.json.
// - yk-reach and yk-verdict: where each attack reaches a standing opponent, against the blows that
//   land on the running game, with the four wrong bytes as released and corrected.
// - The leaping punch and the rising kick are tested 17 and 18 lines up, and at that height touch
//   nobody in any pose an opponent takes on the ground; the leaping punch would at 16.
// - The mirrored ground kick, the bonus lives, the second round and the times on the Stages page.
// - Two kicks in a row, the list of throws, Buchu's flight and the points of a PERFECT.
// - yk-sound: the register writes of every tune and effect against sound_call, called as the game does.
//   node games/c64/yie-ar-kung-fu/test_ports.js
'use strict';
const path = require('path'), assert = require('assert');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const C64Cpu = require(path.join(ROOT, 'kit/cpu/cpu6502.js'));
const g = game(__dirname);
g.lib('c64');
globalThis.C64Machine = require(path.join(ROOT, 'kit/c64/machine.js'));
const ram = g.listing().ram;
for (const b of ['yk-game', 'yk-attacks', 'yk-duel', 'yk-draw', 'yk-pose', 'yk-ui']) g.sameBlock(b);
const HOW = 'how-it-works.html', DIS = 'discoveries.html';
const run = (page, block, ...ids) => Object.assign(globalThis, g.run(page, block, ...ids));
run(HOW, 'yk-game', 'yk'); run(HOW, 'yk-attacks', 'ATTACKS', 'DEAD', 'practice', 'away'); run(HOW, 'yk-reach', 'reach');
run(HOW, 'yk-verdict', 'verdict', 'contact'); run(HOW, 'yk-duel', 'duel'); run(DIS, 'yk-life', 'life', 'score');
run('sound.html', 'yk-sound', 'createDriver'); run('sound.html', 'yk-tunes', 'TUNES', 'EFFECTS', 'TAPE', 'LOOPS');
run(HOW, 'yk-ask', 'ask', 'ASK'); run(DIS, 'yk-throwing', 'throwing', 'sixteen'); run(DIS, 'yk-dive', 'dive'); run(DIS, 'yk-twice', 'twice');

// does an attack land from this distance, on the running game
function lands(move, n, d, fixed) {
  const m = practice(ram, move, d, fixed, n);
  for (let i = 0; i < 88; i++) { m.runFrames(1); if (m.landed) return true; }
  return false;
}
{ // reach, at the edges of each window and beside them
  let cases = 0;
  for (const n of [1, 4, 5, 9]) for (const [name, , move] of ATTACKS) {
    const v = []; for (let d = 6; d < 45; d++) v.push([d, verdict(ram, move, n, d)]);
    const on = v.filter((x) => ['lands', 'ignored', 'meets'].includes(x[1])).map((x) => x[0]);
    const ds = on.length ? [on[0] - 1, on[0], on[on.length - 1], on[on.length - 1] + 1].filter((d) => d > 6) : [15, 25, 32];
    for (const d of ds) {
      const got = verdict(ram, move, n, d), touches = contact(ram, move, n, d) === 'lands';
      assert.strictEqual(lands(move, n, d, true), touches, `${name}, opponent ${n}, ${d} steps, corrected`);
      assert.strictEqual(lands(move, n, d, false), got === 'lands', `${name}, opponent ${n}, ${d} steps, as released`);
      cases += 2;
    }
  }
  assert(cases > 150);
}
{ // the two that pass over, against every move each opponent makes with his feet on the ground
  const near = [0, 3, 5, 6, 7], all = [...near, 9, 10, 11, 13], MOVES = [near, all, all, all, [0, 3, 5, 9, 10, 11], near, near, near, near, [...all, 14]];
  for (const move of [0x19, 0x06]) for (let n = 0; n < 10; n++) for (const t of MOVES[n]) {
    for (const up of [17, 18]) assert.strictEqual(reach(ram, move, n, t, up).length, 0, `move ${move}, opponent ${n}, his move ${t}`);
  }
  for (const n of [4, 6]) assert(reach(ram, 0x06, n, 0, 16).length > 0, 'the leaping punch, one line lower');
  for (let n = 0; n < 10; n++) assert.strictEqual(reach(ram, 0x19, n, 0, 13).length, 0, 'the rising kick, four lines lower');
  assert(reach(ram, 0x19, 4, 0, 12).length > 0, 'the rising kick, five lines lower');
  const m = practice(ram, 0x06, 32, false, 4), ups = [];
  m.hooks[0xA515] = () => { ups.push(0xC4 - m.ram[0xA091]); return false; };
  m.runFrames(88); assert.deepStrictEqual(ups, [17, 18]);
}
{ // mirrored_moves: every direction but one is the stick with left and right swapped
  for (const left of [false, true]) {
    const m = practice(ram, 0x16, 12, false, 1), seen = new Set(); m.left = left;
    let hit = 0; for (let i = 0; i < 88; i++) { m.runFrames(1); seen.add(m.ram[0xA03F]); hit = hit || m.landed; }
    assert(seen.has(left ? 0x12 : 0x16) && !seen.has(left ? 0x16 : 0x12)); assert.strictEqual(!!hit, left);
  }
}
{ // the lives
  for (const [n, from, perfect, more] of [[0, 19700, false, 1], [0, 99700, false, 0], [1, 10000, true, 0], [1, 0, true, 1]]) {
    const m = life(ram, n, from, perfect); m.runFrames(perfect ? 560 : 200);
    assert.strictEqual(m.ram[0xA080] - m.before, more, `from ${from}`); assert(score(m) >= from + (perfect ? 20000 : 500));
  }
}
{ // the second round is the first again
  for (let n = 0; n < 10; n++) {
    const a = duel(ram, n), b = duel(ram, n); b.ram[0xA07F] = 1;
    for (let i = 0; i < 500; i++) { a.runFrames(1); b.runFrames(1); }
    for (let k = 0xA003; k < 0xA095; k++) if (k !== 0xA07F) assert.strictEqual(a.ram[k], b.ram[k], `opponent ${n}, ${k.toString(16)}`);
  }
}
{ // the times on the Stages page
  const IDLE = JSON.parse(require('fs').readFileSync(path.join(__dirname, 'levels.html'), 'utf8').match(/const IDLE = (\[.*?\]);/)[1]);
  IDLE.forEach((want, n) => { const m = yk.start(ram, n); let k = 0; yk.each(m, () => { k++; }); for (let i = 0; i < 1700 && !m.ram[0xA072]; i++) m.runFrames(1); assert.strictEqual(k, want, `opponent ${n}`); });
}
{ // two blows that meet: they land as released, and cancel when the opponent's move is looked up
  run(DIS, 'yk-meet', 'meet');
  for (const fixed of [false, true]) { const m = meet(ram, fixed); let hit = 0, star = 0; for (let i = 0; i < 88; i++) { m.runFrames(1); hit |= m.landed; star |= m.star; } assert.deepStrictEqual([hit, star], fixed ? [0, 1] : [1, 0]); }
  // no working attack of Oolong's finds a mark in the first four rows
  for (let n = 0; n < 4; n++) for (const [, , move] of ATTACKS) if (!DEAD.includes(move) && move !== 0x19 && move !== 0x06) assert.strictEqual(ram[0x10CC + n * 256 + ram[0x1A99 + move]], 0);
}
{ // the guard of the Club, Tonfun and Blues holds with the lookup put right, and the Chain alone gains by the mistake
  const clash = (move, n, d, theirs) => [false, true].map((fixed) => {
    const m = practice(ram, move, d, false, n), before = m.onPass; let star = 0;
    if (fixed) [0xAE, 0x41, 0xA0, 0xEA].forEach((b, i) => { m.ram[0xA64D + i] = b; });
    m.onPass = () => { const s = before(); m.ram[0xA041] = theirs; return s; };
    m.hooks[0xA6DF] = () => { star = 1; return false; };
    for (let i = 0; i < 60; i++) m.runFrames(1);
    return star;
  });
  for (const [move, n, d] of [[0x0A, 5, 20], [0x18, 8, 18], [0x18, 9, 18]]) assert.deepStrictEqual(clash(move, n, d, 0), [1, 1], 'guard of ' + n);
  for (const [move, theirs, d] of [[0x18, 11, 14], [0x0A, 9, 15], [0x0A, 10, 16]]) assert.deepStrictEqual(clash(move, 4, d, theirs), [1, 0], 'the Chain throwing, move ' + theirs);
}
{ // the dead attacks against things in flight: the ankle kick and Star's star; the lunge punch and the heights of stars and fans
  run(HOW, 'yk-attacks', 'swat');
  const m = swat(ram); for (let i = 0; i < 130; i++) m.runFrames(1);
  assert.strictEqual(m.swatted, 1); assert.strictEqual(m.ram[0x0381], 0x15);
  const lunge = 0xC4 + ram[0x1AB9 + ram[0x1A99 + 0x15] * 4];
  for (const y of [...ram.slice(0xB175, 0xB178), ...ram.slice(0xA8ED, 0xA8F0)]) assert(Math.abs(lunge - y) > 4);
}
{ // the strip on How it works: with nothing landing the list goes round, when the blows land it stands still
  for (const n of [1, 5]) for (const miss of [true, false]) {
    const m = duel(ram, n, null, miss); let moves = 0, was = m.ram[0xA033];
    for (let i = 0; i < 500; i++) { m.runFrames(1); if (m.ram[0xA033] !== was) { moves++; was = m.ram[0xA033]; } }
    assert(miss ? moves > 1 : moves < 2, `opponent ${n}: ${moves}`);
  }
}
{ // two kicks in a row: the stick is not read while the first lasts, and one frame is enough when it is over
  for (const [when, want] of [['early', 0], ['late', 1], ['hold', 1], ['same', 0]]) {
    const m = ask(ram, when); let flew = 0; for (let i = 0; i < 90; i++) { m.runFrames(1); flew |= m.flew; }
    assert.strictEqual(flew, want, when); if (when === 'same') assert.strictEqual(m.kicks, 1, 'the second roundhouse');
    if (when === 'early') { const read = m.log.map((f) => f.read); assert(read[10]); assert(read.slice(11, 24).every((x) => !x), 'read during the attack'); assert(read.slice(25, 60).every((x) => x), 'read after it'); }
  }
  const was = ASK.late; ASK.late = [28, 29]; const m = ask(ram, 'late'); let flew = 0; for (let i = 0; i < 90; i++) { m.runFrames(1); flew |= m.flew; } ASK.late = was;
  assert(flew, 'a tap of one frame');
  for (const [, , move] of ATTACKS) {                             // held: only the flying ones go again
    const h = yk.start(ram, 0); let took = 0; yk.skip(h, 0xB293); yk.skip(h, 0xA7C9);
    h.hooks[0xBB99] = () => { if (h.cpu.a === move) took++; return false; };
    yk.each(h, () => { yk.full(h); h.ram[0xA092] = 36; h.ram[0xA094] = 128; yk.stick(h, move); }); h.runFrames(100);
    assert.strictEqual(took > 1, [0x11, 0x19, 0x06].includes(move), 'held, move ' + move);
  }
}
{ // the throws go down the list one by one, from the top, and Star waits for a blow
  for (const n of [1, 4, 6]) {
    const m = throwing(ram, n), seen = [m.ram[0xAC92]];
    for (let i = 0; i < 4500; i++) { m.runFrames(1); if (m.ram[0xAC92] !== seen[seen.length - 1]) seen.push(m.ram[0xAC92]); }
    assert(seen.length > 18, `${n}: ${seen.length}`); seen.forEach((v, i) => assert.strictEqual(v, (seen[0] + i) % 16));
  }
  assert.strictEqual(sixteen(ram, 1).join(), 'low,high,middle,low,high,low,middle,high,low,middle,high,middle,high,low,high,low');
  const m = yk.start(ram, 1); yk.each(m, () => { const r = m.ram; r[0xA070] = r[0xA071] = 15; r[0xA092] = Math.max(11, Math.min(137, r[0xA094] + (r[0xA094] > 74 ? -46 : 46))); r[0xA068] = 0; });
  const at = m.ram[0xAC92]; for (let i = 0; i < 800; i++) m.runFrames(1); assert.strictEqual(m.ram[0xAC92], at, 'Star throws before any blow');
  const kept = ram.slice(); kept[0xAC92] = 7; assert.strictEqual(yk.start(kept, 1).ram[0xAC92], 7, 'a new game keeps the place in the list');
}
{ // what a duck does about each height of Star's and the Chain's throws, from three distances, and a jump about a star
  const hit = (n, place, bits, apart) => {
    const from = ram.slice(); from[0xAC92] = (place + 15) % 16;
    const m = yk.start(from, n); let given = false, hurt = false, thrown = false;
    m.hooks[0xB0DA] = () => { hurt = true; return false; };        // test_missile: the star is on him
    yk.each(m, () => {
      const r = m.ram; r[0xA070] = r[0xA071] = 15;
      if (!r[0xA068] && !r[0xA07A] && !r[0xA045]) { r[0xA092] = 60; r[0xA094] = 60 + apart; }
      if (n === 1 && !given && m.passes > 20) { given = true; r[0xA044] = 30; r[0xA067] = 1; }
      if (r[0xAC92] === place) thrown = true;
      if (n === 4 && thrown && r[0xA068]) hurt = true;             // his chain
      yk.stick(m, bits !== 1 || thrown ? bits : 0);
    });
    for (let i = 0; i < 300 && !hurt && !(thrown && m.ram[0xAC92] !== place); i++) m.runFrames(1);
    assert(thrown, `opponent ${n} threw`); return hurt;
  };
  for (const apart of [30, 46, 70]) for (const [n, ducked] of [[1, { high: false, middle: false, low: true }], [4, { high: false, middle: true, low: true }]])
    for (const h of ['high', 'middle', 'low']) {
      const place = (sixteen(ram, n).indexOf(h) + 1) % 16, what = `opponent ${n}, ${h}, ${apart} steps`;
      assert.strictEqual(hit(n, place, 0, apart), true, what + ', standing'); assert.strictEqual(hit(n, place, 2, apart), ducked[h], what + ', ducking');
      if (n === 1) assert.strictEqual(hit(n, place, 1, apart), false, what + ', jumping');
    }
}
{ // Buchu's flight: the game's own choice is always the first height; the page's scene flies at the line asked for
  const m = yk.start(ram, 0), at = {}; let flights = 0;
  yk.each(m, () => { const r = m.ram; r[0xA070] = r[0xA071] = 15; if (!r[0xA07A]) { r[0xA092] = 50; r[0xA094] = 130; r[0xA048] = 9; r[0xA068] = 0; } else r[0xA052] = 1; });
  m.hooks[0xB1F5] = () => { at[m.cpu.a] = 1; flights++; return false; };
  for (let i = 0; i < 8000; i++) m.runFrames(1);
  assert(flights > 100, flights + ' flights'); assert.deepStrictEqual(Object.keys(at), ['196']);
  for (const line of [196, 176, 204]) { const d = dive(ram, line); let seen = 0; for (let i = 0; i < 90; i++) { d.runFrames(1); if (d.ram[0xA07A] && d.ram[0xA093] === line) seen++; } assert(seen > 5, 'line ' + line); }
}
{ // the last blow's points go in twice
  for (const [how, blow, bonus, total] of [['sweep', 500, 10500, 17700], ['flying', 2000, 12000, 20700], ['fixed', 500, 10000, 17200]]) {
    const m = twice(ram, how); for (let i = 0; i < 700 && !m.over; i++) m.runFrames(1);
    assert.deepStrictEqual([m.blow, m.bonus, score(m)], [blow, bonus, total], how);
  }
}
{ // the tape's tune, against its own driver called as the loader calls it, and the tunes that go round
  const tape = Uint8Array.from(Buffer.from(TAPE, 'base64')); assert.strictEqual(tape.length, 0xD00);
  TUNES.forEach(([name, call], t) => {
    const loop = LOOPS[call[0]]; if (!loop) return;
    const E = createDriver({ bytes: ram.slice(0x8000, 0x9E00), tape, calls: TUNES.map((x) => x[1]) }, C64Cpu); E.init(t);
    const mem = new Uint8Array(65536); mem.set(tape, 0xA000); let log = [];
    const cpu = new C64Cpu.CPU(mem, { port: 0x35, io: { read: (a) => mem[a], write: (a, v) => { if (a >= 0xD400 && a < 0xD419) log.push(a - 0xD400, v); } } });
    if (call[0] === 'tape') { log.push(24, 15); cpu.call(0xA000, {}); }
    const heard = [];
    for (let f = 0; f < loop.from + 2 * loop.period; f++) {
      E.play(); heard.push(E.writes.join());
      if (call[0] === 'tape') { cpu.call(0xA04E, {}); assert.deepStrictEqual(E.writes, log, `the tape, frame ${f}`); log = []; }
    }
    for (let f = loop.from; f < loop.from + loop.period; f++) assert.strictEqual(heard[f], heard[f + loop.period], `${name} goes round at ${f}`);
  });
}
{ // the sound
  const calls = [...TUNES, ...EFFECTS].map((t) => t[1]).filter((c) => c[0] !== 'tape'), D = { bytes: ram.slice(0x8000, 0x9E00), calls };
  calls.forEach(([cmd, every], t) => {
    const mem = ram.slice(), log = [];
    const cpu = new C64Cpu.CPU(mem, { port: 0x35, io: { read: (a) => mem[a], write: (a, v) => { if (a >= 0xD400 && a < 0xD419) log.push(a - 0xD400, v); } } });
    const call = (y, x) => cpu.call(0x8000, { a: 0, x: x || 0, y }, { maxSteps: 20000 });
    const E = createDriver(D, C64Cpu); E.init(t); mem[0xB7] = 0;
    call(2); call(8, 7); call(6, 0x0F); call(cmd);
    let gates = 0;
    for (let f = 0; f < 600 && E.playing(); f++) {
      if (f && every && f % every === 0 && f / every < calls[t][2]) call(cmd);
      call(0); E.play(); assert.deepStrictEqual(E.writes, log.splice(0), `sound ${t}, frame ${f}`); call(4);
      for (let i = 0; i < E.writes.length; i += 2) if ([4, 11, 18].includes(E.writes[i]) && E.writes[i + 1] & 1) gates++;
    }
    assert(gates > 0, `sound ${t} is heard`);
  });
}
console.log('yie-ar-kung-fu: the pages agree with the game');
