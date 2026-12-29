#!/usr/bin/env node
// Holds the sound players on How it works to the game's own driver in listing.json.
// - The bytes the page embeds are the listing's, $C000-$CE32.
// - Every register write of every tune and effect, frame by frame and with its cycle, against
//   music_init $C000 or sfx_start $CA78 and then music_tick $C135 called on the kit's 6502. The
//   driver is made from its source text alone, as the AudioWorklet makes it.
// - Each sound lasts as long as the game's: the losing-a-life tune and the effects end when the
//   driver clears its flag, and the other three tunes repeat from the frame and with the period
//   the page gives the player.
//   node games/c64/solomons-key/test_sound.js
'use strict';
const path = require('path'), vm = require('vm'), assert = require('assert');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const C64Cpu = require(path.join(ROOT, 'kit/cpu/cpu6502.js'));
const g = game(__dirname), ram = g.listing().ram;
const { createDriver: named } = g.run('how-it-works.html', 'sk-sound', 'createDriver');
const createDriver = vm.runInNewContext('(' + named + ')', {});
const P = g.run('how-it-works.html', 'sk-tunes', 'SK_TUNES', 'SK_LOOPS', 'SK_SFX', 'SK_DRIVER');
const bytes = Uint8Array.from(Buffer.from(P.SK_DRIVER, 'base64'));
assert.deepStrictEqual([...bytes], [...ram.slice(0xC000, 0xCE33)], 'the embedded driver is the listing\'s');

// the game's own sound: every frame's writes as text, and the frame it ends on (-1: it goes on)
function original(start, flag, t, frames) {
  const m = ram.slice(); m[0xC12D] = m[0xC12E] = 0;
  m[2] = 0x88;   // the game's value as the game-over tune opens (facts.md, "Sound")
  let w = [], at = 0, end = -1;
  const out = [], cpu = new C64Cpu.CPU(m, { port: 0x35, io: {
    read: (a) => { throw new Error('the driver read $' + a.toString(16)); },
    write: (a, v) => w.push([a - 0xD400, v, cpu.cycles - at].join()) } });
  cpu.call(start, { a: t, x: 0, y: 0 });
  for (let f = 0; f < frames && end < 0; f++) {
    if (f) { w = []; at = cpu.cycles; }
    cpu.call(0xC135, { a: 0, x: 0, y: 0 });
    out.push(w.join(' '));
    if (!m[flag]) end = f;
  }
  return { out, end };
}

function check(name, start, stopped, t, loop) {
  const frames = loop ? loop.from + 3 * loop.period : 1000;
  const want = original(start, stopped, t, frames);
  const d = createDriver({ bytes, start, stopped }, C64Cpu); d.init(t);
  want.out.forEach((o, f) => {
    assert(d.playing(), name + ' stops before frame ' + f);
    d.play();
    const got = d.times.map((c, i) => [d.writes[2 * i], d.writes[2 * i + 1], c].join()).join(' ');
    assert.strictEqual(got, o, name + ', frame ' + f);
  });
  if (loop) {
    assert(want.end < 0 && d.playing(), name + ' goes on');
    // the writes alone: a frame's cycles depend on the driver's other counters
    const w = want.out.map((o) => o.replace(/,\d+(?= |$)/g, ''));
    for (let f = loop.from + loop.period; f < frames; f++) assert.strictEqual(w[f], w[f - loop.period], name + ' repeats at frame ' + f);
  } else {
    assert(want.end >= 0 && !d.playing(), name + ' ends');
  }
  d.init(t); d.play(); d.stop();
  assert(!d.playing() && ![4, 11, 18].some((r) => d.sid[r] & 1), name + ' stops when asked');
  return want.end < 0 ? 'repeats every ' + (loop.period / 50).toFixed(1) + ' s' : ((want.end + 1) / 50).toFixed(2) + ' s';
}
assert.strictEqual(P.SK_TUNES.length, 4); assert.strictEqual(P.SK_SFX.length, 14);
P.SK_TUNES.forEach((n, t) => console.log('ok  ', n + ':', check(n, 0xC000, 0xC12D, t, P.SK_LOOPS[t])));
P.SK_SFX.forEach((n, t) => console.log('ok  ', n + ':', check(n, 0xCA78, 0xC12E, t, null)));
