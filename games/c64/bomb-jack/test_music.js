'use strict';
// Holds music.html's two players, the game's own code as sid.js hands it to createDriver and
// createEffectDriver, against that code run on the kit's simulator directly over the listing's memory.
// Tunes: each of the six starters, then keep_tune_pointers ($0E7B), then play_music ($7448) twice a
// frame for 3,000 frames. Effects: sound_request ($7E34) set to 1-7, then play_sound_effect ($7E3E)
// once a frame until the effect ends. Every SID write is compared in order, frame by frame.
const path = require('path');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const kit = require(path.resolve(__dirname, '../../../kit/cpu/cpu6502.js')), { CPU } = kit;
const g = game(__dirname);
const { createDriver, BOMBJACK_TUNES } = g.run('music.html', 'createDriver', 'createDriver', 'BOMBJACK_TUNES');
const { createEffectDriver, BOMBJACK_EFFECTS } = g.run('music.html', 'createEffectDriver', 'createEffectDriver', 'BOMBJACK_EFFECTS');
const ram = g.listing('listing.json').ram;
// sid.js runs a driver in an AudioWorklet from the function's own source text (site/lib/sid.js, the
// driver's contract), so each driver is rebuilt here from its text alone: one that refers to
// anything outside itself fails here as it does on the page.
const alone = (fn) => new Function('return (' + fn.toString() + ');')();
const STARTS = [0x8400, 0x8C4F, 0x8D59, 0x8F25, 0x8FF5, 0x9119];
let bad = 0;
function machine(m, w) {
  return new CPU(m, { port: 0x35, io: {
    read: a => { if (a === 0xD40C) return 0; throw new Error('read ' + a.toString(16)); },
    write: (a, v) => { if (a >= 0xD400 && a <= 0xD418) w.push(a - 0xD400, v); else throw new Error('write ' + a.toString(16)); } } });
}
const FRAMES = 3000;
BOMBJACK_TUNES.forEach((name, n) => {
  const d = alone(createDriver)({ ram: ram.slice() }, kit), m = ram.slice();
  let w = []; const cpu = machine(m, w);
  d.init(n); cpu.call(STARTS[n], {}, { maxSteps: 1e6 }); cpu.call(0x0E7B, {}, { maxSteps: 1e6 });
  let gates = 0;
  for (let f = 0; f < FRAMES; f++) {
    const start = f === 0 ? w.slice() : []; w.length = 0;
    cpu.call(0x7448, {}, { maxSteps: 1e6 }); cpu.call(0x7448, {}, { maxSteps: 1e6 });
    d.play();
    const game = start.concat(w);
    const a = d.writes.join(','), b = game.join(',');
    if (a !== b) { console.log(`${name}: frame ${f} differs\n port ${a}\n game ${b}`); bad++; return; }
    for (let i = 0; i < game.length; i += 2) if ([4, 11, 18].includes(game[i]) && game[i + 1] & 1) gates++;
  }
  if (!gates) { console.log(`${name}: no note in ${FRAMES} frames`); bad++; return; }
  console.log(`${name}: ${FRAMES} frames agree, ${gates} gate writes`);
});
BOMBJACK_EFFECTS.forEach((name, n) => {
  const d = alone(createEffectDriver)({ ram: ram.slice() }, kit), m = ram.slice();
  let w = []; const cpu = machine(m, w);
  d.init(n); m[0x7E34] = n + 1;
  let f;
  for (f = 0; f < 1000 && d.playing(); f++) {
    w.length = 0;
    if (f + 1 > d.limit) m[0x7E34] = 0;
    cpu.call(0x7E3E, {}, { maxSteps: 1e6 });
    d.play();
    if (d.writes.join(',') !== w.join(',')) { console.log(`${name}: frame ${f} differs`); bad++; return; }
    if (d.playing() !== !(m[0x7E34] === 0 && m[0x7E35] === 0)) { console.log(`${name}: frame ${f}: the port and the game disagree on the end`); bad++; return; }
  }
  if (d.playing()) { console.log(`${name}: still playing after ${f} frames`); bad++; return; }
  console.log(`${name}: agrees, ends after ${f} frames`);
});
process.exit(bad ? 1 : 0);
