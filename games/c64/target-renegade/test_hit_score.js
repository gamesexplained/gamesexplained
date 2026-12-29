'use strict';
// Holds the Gameplay tab's scoring: score_and_react_to_enemy_hit ($A0F3) takes one health point and
// adds the type's score from $A0AD; draw_player_held_object ($8C82) takes one health point itself and
// then enters at $A0F9 with 5, so a held weapon's hit takes two and scores 500 whatever the type.
// Runs both on the kit's 6502 for every type and starting health.
const path = require('path'), assert = require('assert');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const { CPU } = require(path.resolve(__dirname, '../../../kit/cpu/cpu6502.js'));
const ram = game(__dirname).listing('parts/resident/listing.json').ram;
const scores = [100, 200, 200, 100, 300, 300, 400, 500, 800];
let n = 0;
for (let type = 0; type < 9; type++) for (let health = 0; health < 16; health++) {
  for (const weapon of [false, true]) {
    const m = new Uint8Array(ram);
    m[0x63C] = health; m[0x663] = type; m[0x201] = 0; m[0x202] = 0;
    const cpu = new CPU(m, { port: 0x35, io: { read: () => 0, write: () => {} } });
    if (weapon) {
      // as $8D45-$8D60 does: skip at zero health, else take one and score 5
      if (health === 0) continue;
      m[0x63C] = health - 1;
      cpu.call(0xA0F9, { a: 5, x: 1, y: type }, { maxSteps: 200000 });
    } else cpu.call(0xA0F3, { x: 1 }, { maxSteps: 200000 });
    const got = ((m[0x202] >> 4) * 10 + (m[0x202] & 15)) * 10000 + ((m[0x201] >> 4) * 10 + (m[0x201] & 15)) * 100;
    assert.equal(got, weapon ? 500 : scores[type], `type ${type} health ${health} ${weapon ? 'weapon' : 'blow'}`);
    assert.equal(m[0x63C], Math.max(0, health - (weapon ? 2 : 1)), `health after, type ${type} from ${health}`);
    n++;
  }
}
console.log(`PASS: ${n} hits score and take health as the Gameplay tab says`);
