'use strict';
// Holds music.html's players against the game's own code on the kit's 6502 over the listing's
// memory. The tune and effect drivers are rebuilt from their source text alone, as sid.js's
// AudioWorklet rebuilds them, and every SID write they make, frame by frame, is compared with the
// same calls made directly: start_tune ($A865) then music_frame ($A999) each frame for a tune;
// start_effect ($AF73) then music_frame for an effect, with the music off. Both must agree on when
// an effect ends; every effect must end, the tunes must not, tunes must sound on all three voices,
// effect 24 on voice 2 alone and every other effect on voices 1 and 3.
const path = require('path');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const kit = require(path.resolve(__dirname, '../../../kit/cpu/cpu6502.js')), { CPU } = kit;
const g = game(__dirname);
const music = g.run('music.html', 'io-music', 'createDriver', 'IO_TUNES');
const effects = g.run('music.html', 'io-effects', 'createEffectDriver', 'IO_EFFECTS');
const alone = f => new Function('return (' + f.toString() + ');')();
const createDriver = alone(music.createDriver), createEffectDriver = alone(effects.createEffectDriver);
const ram = g.listing().ram;
let bad = 0;
function machine() {
  const m = ram.slice(), w = [];
  const cpu = new CPU(m, { port: 0x35, io: { read: () => 0,
    write: (a, v) => { if (a >= 0xD400 && a < 0xD800) { a &= 0x1F; if (a < 25) w.push(a, v); } } } });
  return { m, w, cpu, run: (a, r) => cpu.call(a, r || {}, { maxSteps: 1e6 }) };
}
function check(name, d, n, start, ended, frames, mustEnd, voices) {
  const G = machine(); start(G); d.init(n);
  const heard = [0, 0, 0];
  let f;
  for (f = 0; f < frames; f++) {
    if (f) G.w.length = 0;
    G.run(0xA999); d.play();
    const a = d.writes.join(','), b = G.w.join(',');
    if (a !== b) { console.log(`${name}: frame ${f} differs\n port ${a}\n game ${b}`); bad++; return; }
    for (let i = 0; i < G.w.length; i += 2) if (G.w[i] % 7 === 4 && G.w[i] < 21 && (G.w[i + 1] & 1)) heard[Math.floor(G.w[i] / 7)] = 1;
    const over = ended(G.m);
    if (d.playing() === over) { console.log(`${name}: frame ${f}: the player and the game disagree on the end`); bad++; return; }
    if (over) break;
  }
  if (mustEnd && f >= frames) { console.log(`${name}: never ended`); bad++; return; }
  if (heard.join('') !== voices) { console.log(`${name}: voices heard ${heard.join('')}, want ${voices}`); bad++; return; }
  console.log(`${name}: agrees with the game for ${f + (f < frames ? 1 : 0)} frames, voices ${heard.join('')}`);
}
music.IO_TUNES.forEach(([tune], n) => check(`Tune ${tune}`, createDriver({ ram, tunes: music.IO_TUNES }, kit), n,
  G => { G.m[0xA991] = 0; G.m[0xA992] = 0; G.m[0xAA8B] = 15; G.run(0xA865, { a: tune }); }, () => false, 6000, false, '111'));
effects.IO_EFFECTS.forEach(([fx], n) => check(`Effect ${fx}`, createEffectDriver({ ram, effects: effects.IO_EFFECTS }, kit), n,
  G => { G.m[0xA990] = 0; G.m[0xA991] = 0; G.m[0xA992] = 0; G.w.push(24, 15); G.run(0xAF73, { a: fx }); }, m => !m[0xA991] && !m[0xA992], 20000, true, fx === 24 ? '010' : '101'));
const used = new Set(effects.IO_EFFECTS.map(e => e[0]));
if (used.size !== 25) { console.log(`the effect list holds ${used.size} different effects, want all 25`); bad++; }
if (bad) { console.log(`${bad} check(s) failed`); process.exit(1); }
console.log('all players agree with the game');
