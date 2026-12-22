'use strict';
// Holds music.html's player against the game's own code on the kit's 6502 over the listings'
// memory. The driver is rebuilt from its source text alone, as sid.js's AudioWorklet rebuilds it,
// and every SID write it makes, frame by frame, is compared with the same calls made directly:
// play_tune from $6603 with X = the tune, then music_frame ($66B4) each frame, over the engine's
// memory with the stage file's bytes $7800-$BFFF laid over it. Both must agree on when a tune
// ends (music_playing, $7099, back to 0); tunes 1, 2, 3 and the ending must end within their
// frames, the stage tunes and the title must still be playing after two minutes, and every tune
// must sound on all three voices.
const path = require('path');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const kit = require(path.resolve(__dirname, '../../../kit/cpu/cpu6502.js')), { CPU } = kit;
const g = game(__dirname);
const music = g.run('music.html', 'bc-music', 'createDriver', 'BC_TUNES', 'bcMemories');
const createDriver = new Function('return (' + music.createDriver.toString() + ');')();
const E = g.listing('parts/engine/listing.json');
const mems = music.bcMemories(E, { 'stage-3': g.listing('parts/stage-3/listing.json'), 'stages-4-5': g.listing('parts/stages-4-5/listing.json') });
// Frames each tune that ends must end within, measured on the game's code: tune 1, 2, 3, ending.
const ENDS = { 'engine 1': 370, 'engine 2': 144, 'engine 3': 1638, 'stages-4-5 6': 2736 };
let bad = 0;
music.BC_TUNES.forEach(([part, tune, label], n) => {
  const d = createDriver({ mems, tunes: music.BC_TUNES }, kit);
  const m = mems[part].slice(), w = [];
  m.fill(0, 0x90, 0x100);
  const cpu = new CPU(m, { port: 0x35, io: { read: () => 0,
    write: (a, v) => { if (a >= 0xD400 && a < 0xD800) { a &= 0x1F; if (a < 25) w.push(a, v); } } } });
  cpu.call(0x6603, { x: tune }, { maxSteps: 1e6 });
  d.init(n);
  const want = ENDS[`${part} ${tune}`], frames = want ? want + 50 : 6000, heard = [0, 0, 0];
  let f, ended = -1;
  for (f = 0; f < frames; f++) {
    if (f) w.length = 0;
    cpu.call(0x66B4, {}, { maxSteps: 1e6 }); d.play();
    const a = d.writes.join(','), b = w.join(',');
    if (a !== b) { console.log(`${label}: frame ${f} differs\n port ${a}\n game ${b}`); bad++; return; }
    for (let i = 0; i < w.length; i += 2) if (w[i] < 21 && w[i] % 7 === 4 && (w[i + 1] & 1)) heard[Math.floor(w[i] / 7)] = 1;
    const over = m[0x7099] === 0;
    if (d.playing() === over) { console.log(`${label}: frame ${f}: the player and the game disagree on the end`); bad++; return; }
    if (over) { ended = f; break; }
  }
  if (want && ended !== want) { console.log(`${label}: ended at frame ${ended}, want ${want}`); bad++; return; }
  if (!want && ended >= 0) { console.log(`${label}: ended at frame ${ended}, but it should loop`); bad++; return; }
  if (heard.join('') !== '111') { console.log(`${label}: voices heard ${heard.join('')}, want 111`); bad++; return; }
  console.log(`${label}: agrees with the game for ${f + (ended >= 0 ? 1 : 0)} frames, ${ended >= 0 ? 'ends' : 'still playing'}, all three voices`);
});
if (bad) { console.log(`FAILED: ${bad} tune(s)`); process.exit(1); }
console.log('OK - every tune agrees with the game\'s driver');
