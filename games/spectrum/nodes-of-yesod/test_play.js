'use strict';
// Verification test for Nodes of Yesod 128K play.html port against parts/main/listing.json.
// Run: node games/spectrum/nodes-of-yesod/test_play.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const g = game(__dirname);
globalThis.window = globalThis;

const PAGE = 'play.html';
const page = g.read(PAGE);
g.run(PAGE, 'port/src/core.js', 'NOYPort');
const P = globalThis.NOYPort;
assert(P, 'NOYPort must be exported by play.html');

const world = JSON.parse(/<script type="application\/json" id="noy-data">([^<]*)<\/script>/.exec(page)[1]);
const audio = JSON.parse(/<script type="application\/json" id="noy-audio">([^<]*)<\/script>/.exec(page)[1]);

// Load parts/main/listing.json into a 64KB RAM image for direct byte verification
const listing = JSON.parse(fs.readFileSync(path.join(__dirname, 'parts/main/listing.json'), 'utf8'));
const mem = new Uint8Array(65536);
for (const r of listing.records) {
  if (r.b) for (let i = 0; i < r.b.length; i++) mem[r.a + i] = r.b[i];
}

// 1. Verify all 256 rooms match room_template_map ($B500-$B5FF) and room_flags_map ($B600-$B6FF)
assert.strictEqual(world.rooms.length, 256, 'must have 256 rooms');
for (let r = 0; r < 256; r++) {
  assert.strictEqual(world.rooms[r].tmpl, mem[0xB500 + r], `room $${r.toString(16)} template mismatch`);
  assert.strictEqual(world.rooms[r].flags, mem[0xB600 + r], `room $${r.toString(16)} flags mismatch`);
}
console.log('ok: all 256 rooms match main listing.json ($B500-$B6FF)');

// 2. Verify Monolith entrance rooms ($8733-$8736) and Teleporter rooms ($837F-$8384)
const monoRom = [mem[0x8733], mem[0x8734], mem[0x8735], mem[0x8736]];
assert.deepStrictEqual(P.MONO_ENTRANCES, monoRom, 'Monolith entrance rooms must match $8733-$8736');
const tpRom = [mem[0x837F], mem[0x8380], mem[0x8381], mem[0x8382], mem[0x8383], mem[0x8384]];
assert.deepStrictEqual(P.TELEPORTERS, tpRom, 'Teleporter rooms must match $837F-$8384');
console.log('ok: Monolith entrances ($8733-$8736) and Teleporters ($837F-$8384) match ROM');

// 3. Verify 32 alchiems (8 per color) + 6 extra lives placed strictly in the 48 $B600 bit-7 rooms
const st = P.createGame(world, 5);
assert.strictEqual(st.items.size, 38, 'must place 32 alchiems + 6 extra lives = 38 items');
const colorCounts = [0, 0, 0, 0];
let lifeCount = 0;
for (const [roomId, item] of st.items.entries()) {
  assert((mem[0xB600 + roomId] & 0x80) !== 0, `item placed in non-eligible room $${roomId.toString(16)}`);
  if (item.kind === 'alchiem') colorCounts[item.color]++;
  else if (item.kind === 'life') lifeCount++;
}
assert.deepStrictEqual(colorCounts, [8, 8, 8, 8], 'must place 8 alchiems of each color');
assert.strictEqual(lifeCount, 6, 'must place 6 extra lives');
console.log('ok: 32 alchiems (8x4) + 6 extra lives placed in 48 eligible rooms');

// 4. Verify gravity sticks ($0200 ticks, start 4, refill to 4 on extra life, lives cap at 9)
assert.strictEqual(st.gsticks, 4);
assert.strictEqual(P.dropGravityStick(st), true);
assert.strictEqual(st.gsticks, 3);
assert.strictEqual(st.gstickTimer, 0x0200);
for (let i = 0; i < 12; i++) P.collectLife(st);
assert.strictEqual(st.lives, 9, 'lives must cap at 9 ($A213)');
assert.strictEqual(st.gsticks, 4, 'extra life must refill gravity sticks to 4 ($A22A)');
console.log('ok: gravity stick timer ($0200), refill (4), and lives cap (9)');

// 5. Verify fall-damage physics ($20 = 32 ticks splat, low-grav $16/$26, updraft $66)
const stPhys = P.createGame(world, 0);
stPhys.room = 0x16; // low-gravity shaft
const y0 = stPhys.y;
P.stepFall(stPhys, true);
assert.strictEqual(stPhys.y - y0, 3, 'low-gravity shaft $16 must fall 3 px/step');
stPhys.room = 0x66; // updraft somersault shaft
stPhys.fallTicks = 25;
assert.strictEqual(P.stepFall(stPhys, true), 'somersault');
assert.strictEqual(stPhys.fallTicks, 0, 'updraft room $66 must reset fall counter');
stPhys.room = 0x10; // standard cavern
stPhys.fallTicks = 32;
assert.strictEqual(P.stepFall(stPhys, false), 'splat', '32-tick fall must splat');
assert.strictEqual(stPhys.lives, 2);
console.log('ok: gravity zones ($16/$26, $66) and 32-tick splat threshold');

// 6. Verify 99% completion cap ($951F-$95AD: floor(256/4) + 26 + 9 = 99%)
const stMax = P.createGame(world, 3);
stMax.visited.fill(1);
stMax.alchiems[stMax.targetColor] = 8;
stMax.won = true;
stMax.lives = 9;
assert.strictEqual(P.completionPercent(stMax), 99, 'maximum completion must be capped at 99%');
console.log('ok: completion formula caps at 99% (64 + 26 + 9)');

// 7. Verify embedded 128K AY audio payload is present and non-empty
assert(audio.ingame && audio.ingame.n > 1000, 'embedded 128K AY ingame tune must be present');
console.log('ok: embedded 128K AY audio payload valid');
console.log('ALL TESTS PASSED');
