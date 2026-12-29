'use strict';
// Holds the Music tab's player (block bm-music in music.html) to the game's own sound code on the
// kit's 6502 over A Fete Worse than Death's listing. The game's side asks for each tune as the game
// does, with request_tune ($1A97) and sound_mode 2, then runs play_sound ($1A44) once a frame, as the
// raster interrupt does; every SID write the page's player makes must be the game's, frame by frame.
// Tunes $0F and $10 must end, every other must still be playing after 3,000 frames, and every tune
// must sound on all three voices. The driver's bytes ($F180-$FFD7) must be the same in both
// adventures, since the page says so and plays only one.
const path = require('path');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const kit = require(path.resolve(__dirname, '../../../kit/cpu/cpu6502.js')), { CPU } = kit;
const g = game(__dirname);
const music = g.run('music.html', 'bm-music', 'createDriver', 'BM_TUNES');
const alone = f => new Function('return (' + f.toString() + ');')();
const createDriver = alone(music.createDriver);
const L = g.listing('parts/fete/listing.json'), ram = L.ram;
const B = g.listing('parts/bird/listing.json').ram;
let bad = 0;
for (let a = 0xF180; a < 0xFFD8; a++) if (B[a] !== ram[a]) { console.log(`the driver differs between the adventures at $${a.toString(16)}`); bad++; break; }
music.BM_TUNES.forEach(([tune, name], n) => {
  const d = createDriver({ ram, tunes: music.BM_TUNES }, kit); d.init(n);
  const m = ram.slice(), w = [];
  const cpu = new CPU(m, { port: 0x35, io: { read: () => 0, write: (a, v) => { if (a >= 0xD400 && a < 0xD800) { a &= 0x1F; if (a < 25) w.push(a, v); } } } });
  m[L.sym('sound_mode')] = 2;
  cpu.call(L.sym('request_tune'), { a: tune }, { maxSteps: 1e6 });
  const heard = [0, 0, 0], ends = tune === 0x0F || tune === 0x10;
  let f;
  for (f = 0; f < 3000; f++) {
    w.length = 0; cpu.call(L.sym('play_sound'), {}, { maxSteps: 1e6 }); d.play();
    if (d.writes.join(',') !== w.join(',')) { console.log(`${name}: frame ${f} differs`); bad++; return; }
    for (let i = 0; i < w.length; i += 2) if (w[i] % 7 === 4 && w[i] < 21 && (w[i + 1] & 1)) heard[Math.floor(w[i] / 7)] = 1;
    if (!d.playing()) break;
  }
  if (ends !== !d.playing()) { console.log(`${name}: ${ends ? 'never ended' : 'ended at frame ' + f}`); bad++; return; }
  if (heard.join('') !== '111') { console.log(`${name}: voices heard ${heard.join('')}`); bad++; return; }
  console.log(`${name}: agrees with the game for ${f + 1} frames, all three voices`);
});
process.exit(bad ? 1 : 0);
