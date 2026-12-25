'use strict';
// What the pages' running pictures say, checked without a browser: the machine a page starts from the
// listing (yar-stage) against what the emulator showed and against each claim beside a picture.
// - the video registers it writes in a frame, line by line, as frame.py recorded them in VICE from
//   the first bout and the sixth (24 December 2026);
// - the four attacks that never land, and land with their bytes set;
// - a bonus life for passing 20,000 and 120,000, and none for 100,000;
// - Buchu's flight, always at the first height; the list of sixteen throws, in its order;
// - the first round and the fourth, byte for byte the same;
// - a tap of fire and right for one frame, taken at every place of the count as sold, and missed with
//   the second reading of the stick taken out;
// - Star, who throws once for each blow and never before the first;
// - the attack list the page draws, in the order the game takes it.
const path = require('path'), assert = require('assert');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const g = game(__dirname); g.lib('cpu6502'); g.lib('sid'); g.lib('c64'); g.lib('c64-machine');
g.sameBlock('yar-stage');
const { YAR } = g.run('discoveries.html', 'yar-stage', 'YAR');
const L = g.listing(), V = YAR.V;

const LINES = {
  0: [[75, 0xD021, 0x0F], [75, 0xD022, 0x00], [75, 0xD023, 0x0C], [114, 0xD021, 0x0E], [256, 0xD021, 0x00], [256, 0xD022, 0x01], [256, 0xD023, 0x0A]],
  5: [[74, 0xD021, 0x0E], [75, 0xD022, 0x05], [75, 0xD023, 0x08], [76, 0xD018, 0x0F], [106, 0xD021, 0x0B], [129, 0xD021, 0x0E], [137, 0xD021, 0x00], [138, 0xD022, 0x00], [138, 0xD023, 0x09], [161, 0xD021, 0x0D], [162, 0xD023, 0x0C], [177, 0xD021, 0x0E], [193, 0xD021, 0x08], [194, 0xD023, 0x0E], [256, 0xD021, 0x00], [256, 0xD022, 0x01], [256, 0xD023, 0x0A], [256, 0xD018, 0x0D]],
};
for (const o of [0, 5]) {
  const m = YAR.bout(L, o), rec = m.screen(); m.runFrames(3); rec.frame();
  // the recording keeps the writes that change a register, and a colour's lower four bits are the colour
  const F = rec.frame(), now = Object.assign({}, F.vic), seen = [];
  for (const [line, , a, v] of F.writes) if (a === 0xD018 || a >= 0xD021 && a <= 0xD023) { if (now[a - 0xD000] !== v) seen.push([line, a, v]); now[a - 0xD000] = v; }
  assert.deepStrictEqual(seen.map(w => [w[1], w[2]].join()), LINES[o].map(w => [w[1], w[2]].join()), 'the frame of opponent ' + o);
  seen.forEach((w, i) => assert(Math.abs(w[0] - LINES[o][i][0]) <= 1, `opponent ${o}: line ${w[0]}, ${LINES[o][i][0]} in VICE`));
}

const DEAD = [0x14, 0x15, 0x16, 0x1A], APART = { 0x14: 16, 0x15: 16, 0x16: 14, 0x1A: 15, 0x18: 14 };
for (const fixed of [false, true]) for (const mv of [...DEAD, 0x18]) {
  let t = 0, landed = false;
  const m = YAR.bout(L, 1, { skip: [0xAFD3], poke: fixed ? r => { for (const d of DEAD) r[0x1B29 + d] = 1; } : null, onPass(m) {
    const r = m.ram; if (!landed) { r[V.x] = 58; r[V.oppX] = 58 + APART[mv]; r[V.oppPause] = 20; r[V.oppMove] = 0; }
    if (r[V.oppHurt]) landed = true;
    m.joy = 0x1F & ~(t >= 14 && t < 26 ? mv : 0); t++;
  } });
  m.runPasses(50);
  assert.strictEqual(landed, fixed || mv === 0x18, `move ${mv} ${fixed ? 'mended' : 'as sold'}`);
}

for (const [from, life] of [[0x0199, 1], [0x0999, 0], [0x1199, 1]]) {
  let t = 0;
  const m = YAR.bout(L, 0, { skip: [0xB178], onPass(m) { const r = m.ram; if (t < 30) { r[V.oppPause] = 20; r[V.oppX] = 74; r[V.oppMove] = 0; r[V.x] = 60; } m.joy = 0x1F & ~(t > 5 && t < 17 ? 24 : 0); t++; } });
  m.ram[V.score] = 0; m.ram[V.score + 1] = from & 255; m.ram[V.score + 2] = from >> 8; m.ram[V.band] = from >> 8 & 2; m.ram[V.lives] = 2;
  m.runPasses(50);
  assert.strictEqual(m.ram[V.score + 1], 4, 'the kick scored 500'); assert.strictEqual(m.ram[V.lives], 2 + life, 'from ' + from.toString(16) + '00');
}

{ // Buchu, some hundreds of flights
  const at = {}; let n = 0;
  const m = YAR.bout(L, 0, { onPass(m) { const r = m.ram; r[V.energy] = r[V.oppEnergy] = 15; if (!r[V.special]) { r[V.x] = 50; r[V.oppX] = 130; r[V.oppPause] = 9; r[V.hurt] = 0; } else r[0xA052] = 1; } });
  m.hooks[0xB1F5] = () => { at[m.cpu.a] = (at[m.cpu.a] || 0) + 1; n++; };
  m.runPasses(12000);
  assert(n > 150, n + ' flights'); assert.deepStrictEqual(Object.keys(at), ['196']);
}

for (const o of [1, 4, 6]) { // the throws' places in the list, one after another
  const seen = [];
  const m = YAR.bout(L, o, { onPass(m) { const r = m.ram; r[V.energy] = r[V.oppEnergy] = 15; if (!r[V.hurt] && !r[V.special]) { const x = r[V.oppX] > 74 ? r[V.oppX] - 46 : r[V.oppX] + 46; r[V.x] = Math.max(11, Math.min(137, x)); } if (o === 1 && !r[V.starWait]) r[V.starWait] = 30; if (seen[seen.length - 1] !== r[V.listAt]) seen.push(r[V.listAt]); } });
  m.runPasses(4000);
  assert(seen.length > 18, YAR.NAMES[o] + ' threw ' + (seen.length - 1) + ' times');
  seen.forEach((v, i) => assert.strictEqual(v, i % 16));
}

for (const o of [0, 3, 7, 9]) { // round one and round four under the same stick
  const stick = n => [0, 8, 8, 24, 0, 4, 18, 8, 17, 0, 4, 4, 8, 24, 10, 0][Math.floor(n / 16) % 16];
  const [a, b] = [0, 3].map(round => { let n = 0; const m = YAR.bout(L, o, { onPass(m) { m.ram[V.energy] = m.ram[V.oppEnergy] = 15; m.ram[0xA07F] = round; m.joy = 0x1F & ~stick(n++); } }); m.runPasses(1500); return m; });
  for (let k = 0xA003; k < 0xA095; k++) if (k !== 0xA07F) assert.strictEqual(a.ram[k], b.ram[k], YAR.NAMES[o] + ' $' + k.toString(16));
}

{ // the attack list: twelve entries, begun at the second, gone round from the first
  const seen = [];
  const m = YAR.bout(L, 6, { onPass(m) { const r = m.ram; r[V.energy] = r[V.oppEnergy] = 15; r[V.hurt] = 0; r[V.repeat] = 0; r[V.x] = Math.max(11, Math.min(137, r[V.oppX] + (r[V.oppX] > 74 ? -14 : 14))); if (r[V.attackStep] !== (seen.length ? seen[seen.length - 1] : 0)) seen.push(r[V.attackStep]); } });
  m.runPasses(3000);
  assert(seen.length > 14, seen.join()); seen.forEach((v, i) => assert.strictEqual(v, (i + 1) % 12, seen.join()));
}
for (const [hold, k, want] of [[1, 0, 10], [1, 1, 0], [3, 0, 10], [3, 1, 4], [6, 0, 10], [6, 1, 10]]) { // the stick, with and without its wait
  let taps = 0, kicks = 0, t = 0, was = 0;
  const m = YAR.bout(L, 0, { skip: k ? [0xB178, 0xB980] : [0xB178], onPass(m) {
    const r = m.ram; r[V.energy] = r[V.oppEnergy] = 15; r[V.oppX] = 130; r[V.oppPause] = 20; r[V.oppMove] = 0;
    t = (t + 1) % 71; if (t === 20) { r[0xA050] = taps % 5; taps++; was = 0; r[V.x] = 58; }
    if (r[V.move] === 0x18 && !was) { was = 1; kicks++; }
    m.joy = 0x1F & ~(t >= 20 && t < 20 + hold ? 24 : 0);
  } });
  m.runPasses(710); assert.deepStrictEqual([taps, kicks], [10, want], `${hold} frames, ${k ? 'with the wait' : 'as sold'}`);
}
{ // Star: nothing before a blow, one star for each
  let blow = false, n = 0; const at = [];
  const m = YAR.bout(L, 1, { onPass(m) { const r = m.ram; r[V.energy] = r[V.oppEnergy] = 15; if (!r[V.hurt] && !r[V.special]) r[V.x] = r[V.oppX] > 74 ? r[V.oppX] - 46 : r[V.oppX] + 46; if (blow) { blow = false; r[V.starWait] = 30; r[V.oppHurt] = 1; } if (at[at.length - 1] !== r[V.listAt]) at.push(r[V.listAt]); } });
  m.runPasses(1000); assert.deepStrictEqual(at, [0], 'Star throws before any blow');
  for (let i = 1; i <= 4; i++) { blow = true; m.runPasses(700); assert.strictEqual(at.length, i + 1, 'one star for blow ' + i); }
}
console.log('ok - the pages\' machine draws its frames as the emulator did, and does what each picture says');
