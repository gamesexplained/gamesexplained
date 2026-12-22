'use strict';
// Holds music.html's player. Each of the five tunes runs through the page's driver, rebuilt from its
// source text alone as sid.js's AudioWorklet rebuilds it, on the title's listing, and through the
// tune's start routine and play_music ($84E3) called directly on the same memory; both must write
// the same SID registers frame by frame for 3,000 frames (or until the tune ends), every voice must
// gate on, and the page and the game must agree on when voices_on ($801E) falls to 0.
const path = require('path');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const kit = require(path.resolve(__dirname, '../../../kit/cpu/cpu6502.js')), { CPU } = kit;
const g = game(__dirname);
const block = g.run('music.html', 'as-tunes', 'createDriver', 'AS_TUNES');
const createDriver = new Function('return (' + block.createDriver.toString() + ');')();
const ram = g.listing('parts/title/listing.json').ram;
let bad = 0;
const fail = m => { console.log(m); bad++; };
block.AS_TUNES.forEach(([entry, name], n) => {
  const d = createDriver({ ram, tunes: block.AS_TUNES }, kit);
  const m = ram.slice(), w = [];
  const cpu = new CPU(m, { port: 0x35, io: { read: () => 0,
    write: (a, v) => { if (a >= 0xD400 && a < 0xD800) { a &= 0x1F; if (a < 25) w.push(a, v); } } } });
  d.init(n); cpu.call(entry, {}, { maxSteps: 1e6 });
  const heard = [0, 0, 0];
  let f;
  for (f = 0; f < 3000; f++) {
    d.play(); cpu.call(0x84E3, {}, { maxSteps: 1e6 });
    const a = d.writes.join(','), b = w.join(',');
    if (a !== b) return fail(`${name}: frame ${f} differs\n page ${a}\n game ${b}`);
    for (let i = 0; i < w.length; i += 2) if (w[i] % 7 === 4 && w[i] < 21 && (w[i + 1] & 1)) heard[Math.floor(w[i] / 7)] = 1;
    w.length = 0;
    if (d.playing() !== (m[0x801E] !== 0)) return fail(`${name}: frame ${f}: the player and the game disagree on the end`);
    if (!d.playing()) break;
  }
  if (heard.join('') !== '111') return fail(`${name}: voices heard ${heard.join('')}, want 111`);
  console.log(`${name}: agrees with the game for ${f + 1} frames, all three voices`);
});
if (bad) { console.log(`${bad} check(s) failed`); process.exit(1); }
console.log('the player agrees with the game');
