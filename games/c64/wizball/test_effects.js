#!/usr/bin/env node
// Holds the sound-effect player on the Sound tab (sound.html, block wiz-effects) to the game's own
// code in listing.json, run on the kit's 6502.
// - The page's 26 records are the listing's bytes from $3C5F, and the buttons play each one once.
//   The game's table at $BACA reaches 25 of them: its entry 10 points at effect 11's record.
// - Every register write of every button, frame by frame and in order. The game's side asks for the
//   effect as the game does (start_sound_effect $4553, or the routine that keeps the siren, the
//   explosion or the hum going) and then runs sound_frame $B90C with no music playing.
// - The hum's numbers are what the game's random routine gives in this run, with CIA 2's timer B
//   counting the run's cycles. --random prints them.
// - The driver is made from its source text alone, as the AudioWorklet makes it.
//   node games/c64/wizball/test_effects.js
'use strict';
const path = require('path'), vm = require('vm'), assert = require('assert');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const { CPU } = require(path.join(ROOT, 'kit/cpu/cpu6502.js'));
const g = game(__dirname), ram = g.listing().ram;
const { WIZ_EFFECTS: D, createEffects: named } = g.run('sound.html', 'wiz-effects', 'WIZ_EFFECTS', 'createEffects');
const createEffects = vm.runInNewContext('(' + named + ')', {});
const FRAME = 312 * 63, UNUSED = 10;

assert.strictEqual(D.records.length, 26);
assert.strictEqual(D.records.join(''), Buffer.from(ram.slice(0x3C5F, 0x3C5F + 26 * 24)).toString('hex'), 'the records are the listing\'s');
const word = (a) => ram[a] | ram[a + 1] << 8;
for (let n = 0; n < 26; n++) assert.strictEqual(word(0xBACA + 2 * n), 0x3C5F + 24 * (n === UNUSED ? 11 : n), 'table entry ' + n);
const single = D.buttons.map((b) => b[1]).filter((n) => typeof n === 'number');
assert.deepStrictEqual([...single, 24].sort((a, b) => a - b), [...Array(26).keys()], 'a button for each record');

// the game's side: request(frame) before each frame's sound
function original(what) {
  const m = ram.slice(), drawn = [];
  let w = [];
  const cpu = new CPU(m, { port: 0x35, io: {
    read(a) {
      if (a !== 0xDD06) throw new Error('read $' + a.toString(16));
      return 0xFFFF - cpu.cycles & 0xFF;
    },
    write(a, v) { if (a < 0xD400 || a > 0xD418) throw new Error('write $' + a.toString(16)); w.push(a - 0xD400, v); },
  } });
  m.fill(0, 0x0400, 0x0460);
  m[0xB8F1] = m[0xB8F2] = 0; m[0xB94D] = 0; m[0x45CE] = 0; m[0x45CF] = 15;   // no music, volume 15
  m[0xB254] = 0; cpu.call(0xBA82);                          // adjust_firing_volume, no key pressed
  const hooks = { 0x753F: (c) => { drawn.push(c.a); } };    // random's RTS
  const ask = (n) => cpu.call(0x4553, { y: n }, { hooks });
  if (what === UNUSED) { m[0xBACA + 20] = 0x4F; m[0xBACB + 20] = 0x3D; }     // the table mended
  if (what === 'siren') { m[0xA9A5] = 0; m[0xA9A6] = 11; m[0xA9A7] = 1; m[0xA9A8] = 0; }
  m[0x7DF3] = 0;
  return { drawn, slots: m, frame(f) {
    w = [];
    cpu.cycles = f * FRAME;
    if (what === 'siren') cpu.call(0xA974);
    else if (what === 'hum') { cpu.pc = 0x7DF7; cpu.run({ until: 0x7E09, hooks }); }
    else if (what === 'explosion') { if (!f) { cpu.pc = 0x7DC6; cpu.run({ until: 0x7DD5 }); } }
    else if (!f) {
      if (what === 0) m[0xBB03] = 0x10;                     // the alternation's turn for effect 0
      ask(what);
    }
    cpu.call(0xB90C);
    return w;
  }, silence() { w = []; cpu.call(0xBAAD); return w; } };
}

if (process.argv.includes('--random')) {
  const o = original('hum');
  for (let f = 0; f < 1020; f++) o.frame(f);
  console.log(o.drawn.join(', '));
  process.exit();
}

D.buttons.forEach(([name, what], t) => {
  const o = original(what), d = createEffects(D);
  d.init(t);
  let f = 0, heard = false;
  for (; d.playing() && f < 2000; f++) {
    d.play();
    const ended = !d.playing() && typeof what === 'string';
    assert.deepStrictEqual([...d.writes], ended ? o.silence() : o.frame(f), name + ', frame ' + f);
    for (let r = 0; r < 21; r += 7) if (d.sid[r + 4] & 1 && d.sid[r + 4] & 0xF0 && (d.sid[r] | d.sid[r + 1])) heard = true;
  }
  assert(!d.playing() && heard, name + ' sounds and ends');
  for (const a of [0x0402, 0x0403, 0x0422, 0x0423, 0x0442, 0x0443]) assert.strictEqual(o.slots[a], 0, name + ': the game\'s voices are done too');
  assert(![4, 11, 18].some((r) => d.sid[r]), name + ' ends silent');
  if (what === 'hum') assert.deepStrictEqual([...D.random], o.drawn, 'the hum\'s numbers are the game\'s');
  d.init(t); d.play(); d.stop();
  assert(!d.playing() && ![4, 11, 18].some((r) => d.sid[r]), name + ' stops when asked');
  console.log('ok  ', name + ':', (f / 50.12).toFixed(2) + ' s');
});
