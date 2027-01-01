'use strict';
// Compare the tile, crash and panel routines with their 6502 counterparts.
// Run this file directly with Node from any working directory.
const assert = require('assert');
const { CPU } = require('../../../kit/cpu/cpu6502.js');
const g = require('../../../kit/scripts/port_check.js').game(__dirname);
const { tilesPort } = g.run('play.html', 'port/tiles.js', 'tilesPort');
const { ram } = g.listing();
// Isolate calls out to the sprites, thump, delay, road and jumps. Stop at
// the handoff to the name entry screen, title or game over.
for (const a of [0x3c67, 0x110c, 0xc04, 0x11f0, 0x2aad, 0x2a58, 0x2a83, 0x2f23]) ram[a] = 0x60;
const game = ram.slice(), port = ram.slice(), cpu = new CPU(game, { port: 0x34 });
const io = {
  call(a, count) {
    if (a === 0xc04) {
      assert.equal(count, 20);
      return [];
    }
    assert([0x3c67, 0x110c, 0x11f0, 0x2aad].includes(a));
  },
  effect(n) { assert.equal(n, port[0xb108]); },
  sid(a, n) { port[a] = n; }
};
const routines = tilesPort(port, io);
let checks = 0;
function compare(a, label) {
  game.set(port);
  cpu.call(a, { p: 0x24, sp: 255 });
  const out = routines[a]();
  const ret = out?.next ? out.next().value : out;
  // Stack, banking registers and the VIC scroll write are outside the
  // game's RAM state. Compare the tile pointers in zero page separately.
  for (const [from, to] of [[0xfb, 0xff], [512, 0xd016], [0xd017, 65536]]) {
    if (!Buffer.compare(game.subarray(from, to), port.subarray(from, to))) continue;
    for (let i = from; i < to; i++) if (game[i] !== port[i]) {
      assert.equal(port[i], game[i], 'at $' + a.toString(16) + ', ' + label + ': $' +
        i.toString(16) + ' has ' + port[i] + ', expected ' + game[i]);
    }
  }
  checks++;
  return ret;
}
const bcd = n => ((n / 10 | 0) << 4) + n % 10;
let seed = 0x1986;
function pick(n) {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return (seed >>> 8) % n;
}
function prepare(course) {
  port.set(ram);
  port[0x3abe] = course ? 0x8c : 0x8a;
  port[0x35ce] = pick(2);
  port[0x35be] = pick(3);
  port[0x36f4] = port[0x36f5] = 1;
  port.set([96, 0, 96, 0, 24, 1, 80, 80, 160], 0x36f7);
  port[0x35fd] = pick(5);
  port[0x35b1] = pick(256);
  port[0x35b0] = bcd(pick(100));
  port[0x35c5] = pick(256);
  port[0x35c6] = pick(3);
  port[0x359b] = 0;
  const base = port[0x35ce] ? 0xe000 : 0xe400;
  return { paper: base + 5 * 40 + 8, rider: base + 15 * 40 + 31 + port[0x259b + port[0x35fd]] };
}
const targets = [0, 0x10, 0x51, 0x63, 0x69, 0x9d, 0xdc, 0x3a, 0x3e, 0x92, 0xe5, 0x86,
  0x8f, 0xf3, 0xf4, 0xf5, 0xf6, 0xf8, 0xfb, 0x20, 0x47];
for (const course of [false, true]) {
  for (const top of targets) for (const below of targets) for (let flags = 0; flags < 4; ++flags) {
    const { paper } = prepare(course);
    port[paper] = top; port[paper + 40] = below;
    port[0x371c] = flags & 1; port[0x371f] = flags >> 1;
    compare(0x1f8b, [course, top, below, flags]);
  }
  for (let tile = 0; tile < 256; ++tile) for (let mode = 0; mode < 8; mode++) {
    const { rider } = prepare(course);
    port[rider] = tile;
    port[rider + 1] = mode === 2 ? 0x2c : 0;
    port[0x2a91] = mode ? 0 : 255;
    port[0x359b] = +(mode === 1);
    port[0x359d] = +(mode === 3);
    port[0x359e] = +(mode === 4);
    port[0x358b] = +(mode === 5);
    port[0x3590] = +(mode === 6);
    port[0x35ad] = mode;
    const over = compare(0x1f8b, [course, tile, mode]);
    if (!course && !mode) assert.equal(!!over, [0x70, 0xf2, 0x9c, 0xfc, 0xfd, 0xfe].includes(tile));
  }
}
for (let i = 0; i < 1000; i++) {
  port.set(ram);
  for (let j = 0; j < 3; j++) {
    port[0x2a92 + j] = bcd(pick(100));
    port[0x2a9e + j] = pick(3) ? port[0x2a92 + j] : bcd(pick(100));
  }
  port[0x35a2] = pick(2); port[0x35a3] = bcd(i % 81);
  port[0x35a4] = i % 2 ? 16 : pick(17);
  port[0x35a8] = pick(2); port[0x3593] = pick(2);
  port[0xb109] = pick(2);
  port[0x35b1] = pick(256); port[0x35b2] = pick(3);
  compare(0x272c, i); compare(0x2812, i); compare(0x27bc, i); compare(0x27d8, i);
  const record = Buffer.compare(port.slice(0x2a92, 0x2a95), port.slice(0x2a9e, 0x2aa1)) > 0;
  assert.equal(compare(0x29fe, i), record);
  port[0x35fe] = pick(25);
  port[0x3599] = pick(2);
  port[0x3598] = port[0x35c5] + pick(2);
  for (let j = 0; j <= 20; ++j) port[0x35ff + j] = pick(2);
  compare(0x1175, i); compare(0x1134, i);
}
port.set(ram);
port[0x35aa] = port[0x35ab] = 0;
for (let i = 0; i < 4; i++) compare(0x28b2, i);
for (let i = 0; i < 8; i++) compare(0x286b, i);
compare(0x2914, 'start');
compare(0x29a6, 'first life');
compare(0x29a6, 'last spare');
console.log(checks + ' tile, crash, delivery and panel cases agree with the 6502');
