'use strict';
// Holds music.html's two players, the game's own sound driver on the kit's 6502 as sid.js hands it
// to createDriver and createEffectDriver, against the same routines run directly on the kit's
// simulator over the listing's memory, called as the game calls them: tunes 0-2 as wait_music_end
// ($91A9) plays them, tune 3 as irq_title ($9669), tune 4 as main_loop ($A40D) with music_tick
// ($BF0B) every second frame, and each effect stored in $0150 with the music off. Every SID write
// is compared in order, frame by frame, and both must agree on when a tune ends. Each tune must
// also sound on all three voices, and each effect on voice 2.
const path = require('path');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const kit = require(path.resolve(__dirname, '../../../kit/cpu/cpu6502.js')), { CPU } = kit;
const g = game(__dirname);
const music = g.run('music.html', 'renegade-music', 'createDriver', 'RG_TUNES');
const effects = g.run('music.html', 'renegade-effects', 'createEffectDriver', 'RG_EFFECTS');
const { RG_TUNES } = music, { RG_EFFECTS } = effects;
// sid.js's AudioWorklet rebuilds each driver from its source text alone, so the drivers are rebuilt
// the same way here: one that reads a page global fails in this test as it would in the browser.
const alone = f => new Function('return (' + f.toString() + ');')();
const createDriver = alone(music.createDriver), createEffectDriver = alone(effects.createEffectDriver);
const ram = g.listing().ram;
let bad = 0;
function machine() {
  const m = ram.slice(), w = [], sid = new Uint8Array(32);
  const cpu = new CPU(m, { port: 0x35, io: { read: () => 0,
    write: (a, v) => { if (a >= 0xD400 && a < 0xD800) { a = (a - 0xD400) & 0x1F; sid[a] = v; w.push(a, v); } else throw new Error('write ' + a.toString(16)); } } });
  return { m, w, sid, cpu, run: a => cpu.call(a, {}, { maxSteps: 1e6 }) };
}
function check(name, d, n, start, frame, ended, frames, voices) {
  const G = machine(); start(G); d.init(n);
  const heard = [0, 0, 0];
  for (let f = 0; f < frames; f++) {
    if (f) G.w.length = 0;   // frame 0 keeps the writes of the start, as the player does
    frame(G, f); d.play();
    const a = d.writes.join(','), b = G.w.join(',');
    if (a !== b) { console.log(`${name}: frame ${f} differs\n port ${a}\n game ${b}`); bad++; return; }
    for (let i = 0; i < G.w.length; i += 2) if (G.w[i] % 7 === 1 && G.w[i] < 21 && G.w[i + 1]) heard[Math.floor(G.w[i] / 7)] = 1;
    const over = ended(G.m, f);
    if (d.playing() === over) { console.log(`${name}: frame ${f}: the player and the game disagree on the end`); bad++; return; }
    if (over) break;
  }
  const want = voices.join('');
  if (heard.join('') !== want) { console.log(`${name}: voices heard ${heard.join('')}, want ${want}`); bad++; return; }
  console.log(`${name}: agrees with the game, voices ${heard.join('')}`);
}
RG_TUNES.forEach(([tune, tempo, how], n) => check(`Tune ${tune}`, createDriver({ ram, tunes: RG_TUNES }, kit), n,
  G => { G.run(0xC156); G.m[0x39] = 1; G.cpu.call(0xBF1B, { a: tune, x: tempo }, { maxSteps: 1e6 }); },
  (G, f) => { if (how === 'jingle') { G.run(0xB989); G.run(0xBF74); } else if (how === 'title') { G.run(0xBF74); G.run(0xB989); } else { G.run(0xB989); if (!(f & 1)) G.run(0xBF0B); } },
  (m, f) => how === 'play' ? false : m[0x0152] === 0, how === 'play' ? 4200 : 3000, [1, 1, 1]));
RG_EFFECTS.forEach(([fx], n) => check(`Effect $${fx.toString(16)}`, createEffectDriver({ ram, effects: RG_EFFECTS }, kit), n,
  G => { G.run(0xC156); G.m[0x39] = 0; G.m[0x0150] = fx; },
  (G, f) => { G.run(0xB989); if (!(f & 1)) G.run(0xBF74); if (f === 74) for (const r of [4, 11, 18]) G.w.push(r, G.sid[r] & 0xFE); },
  (m, f) => f >= 74, 75, [0, 1, 0]));
process.exit(bad ? 1 : 0);
