'use strict';
// Holds music.html's players against the game's own code on the kit's 6502 over the listing's
// memory. The tune and effect drivers are rebuilt from their source text alone, as sid.js's
// AudioWorklet rebuilds them, and every SID write they make, frame by frame, is compared with the
// same calls made directly: music_start ($8010) then music_pace ($7EAB) each frame for a tune;
// music_stop, two frames, effects_on and sound_effect ($801F) then music_pace for an effect. Both
// must agree on when a tune or an effect ends; tunes 1 and 2 must end, every tune must sound on all
// three voices and every effect on the first two. The repaired tune 0 (pattern 10's bytes in place
// of pattern 11's seven damaged ones) must bring all three voices round together: each voice's
// track position wraps on the same frame. The speech decoder, v8Speech, is held against
// speech_play ($C000) run with CIA 2's timer A modelled: the same bits, in order, the same block
// volumes, and V8_SPEECH_CYCLES within one cycle of the measured mean time between bits.
const path = require('path');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const kit = require(path.resolve(__dirname, '../../../kit/cpu/cpu6502.js')), { CPU } = kit;
const g = game(__dirname);
const music = g.run('music.html', 'v8-music', 'createDriver', 'V8_TUNES');
const effects = g.run('music.html', 'v8-effects', 'createEffectDriver', 'V8_EFFECTS');
const speech = g.run('music.html', 'v8-speech', 'v8Speech', 'V8_SPEECH_CYCLES');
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
    G.run(0x7EAB); d.play();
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
music.V8_TUNES.forEach(([tune, , mended], n) => check(`Tune ${tune}${mended ? ' repaired' : ''}`, createDriver({ ram, tunes: music.V8_TUNES }, kit), n,
  G => { if (mended) for (let i = 20; i < 27; i++) G.m[0x88B0 + i] = G.m[0x8908 + i]; G.w.push(24, 15); G.run(0x8010, { a: tune }); }, m => tune !== 0 && m[0x8529] === 0x80, tune ? 3000 : 6000, tune !== 0, '111'));
effects.V8_EFFECTS.forEach(([fx], n) => check(`Effect ${fx}`, createEffectDriver({ ram, effects: effects.V8_EFFECTS }, kit), n,
  G => { G.run(0x8013); G.run(0x7EAB); G.run(0x7EAB); G.run(0x8016); G.run(0x801F, { a: fx }); }, m => m[0x8537] === 0xFF, 3000, true, '110'));
for (const word of [1, 2]) {
  const m = ram.slice(), bits = [], cyc = [], vols = [];
  let load = 0;
  const timer = () => (0xFFFF - (cpu.cycles - load)) & 0xFFFF;
  const cpu = new CPU(m, { port: 0x35, io: {
    read: a => a === 0xDD04 ? timer() & 0xFF : a === 0xDD05 ? timer() >> 8 : 0,
    write: (a, v) => {
      if (a === 0xDD0E && (v & 0x10)) load = cpu.cycles;
      if (a === 0xD404) { bits.push(v === 0x49 ? 1 : 0); cyc.push(cpu.cycles); }
      if (a === 0xD418 && v) vols.push(v & 15);
    } } });
  cpu.call(0x8D43, {}, { maxSteps: 1e7 });            // swap_speech: the samples to $9000, as say_word finds them
  m[0x97] = word; m[0xFD] = 0;                         // the word, and no attenuation, as say_word sets them
  cpu.call(0xC000, {}, { maxSteps: 1e8 });
  const d = speech.v8Speech(ram, word), mean = (cyc[cyc.length - 1] - cyc[0]) / (cyc.length - 1);
  if (d.bits.join('') !== bits.join('')) { console.log(`Word ${word}: bits differ (${d.bits.length} decoded, ${bits.length} played)`); bad++; continue; }
  if (d.vols.join(',') !== vols.join(',')) { console.log(`Word ${word}: volumes differ\n page ${d.vols.join(',')}\n game ${vols.join(',')}`); bad++; continue; }
  if (Math.abs(mean - speech.V8_SPEECH_CYCLES) > 1) { console.log(`Word ${word}: ${mean.toFixed(2)} cycles a bit, page says ${speech.V8_SPEECH_CYCLES}`); bad++; continue; }
  console.log(`Word ${word}: ${bits.length} bits and ${vols.length} volumes agree with speech_play, ${mean.toFixed(2)} cycles a bit`);
}
{
  const m = ram.slice(); for (let i = 20; i < 27; i++) m[0x88B0 + i] = m[0x8908 + i];
  const wraps = [[], [], []], last = [-1, -1, -1];
  const cpu = new CPU(m, { port: 0x35, io: { read: () => 0, write: () => {} } });
  cpu.call(0x8010, { a: 0 }, { maxSteps: 1e6 });
  for (let f = 0; f < 17000; f++) { cpu.call(0x7EAB, {}, { maxSteps: 1e6 });
    for (let v = 0; v < 3; v++) { const p = m[0x84FF + v]; if (last[v] > 2 && p < last[v]) wraps[v].push(f); last[v] = p; } }
  const w = wraps.map(x => x.join(','));
  if (w[0] !== w[1] || w[1] !== w[2] || wraps[0].length < 2) { console.log(`Repaired tune 0: voices wrap at ${w.join(' | ')}`); bad++; }
  else console.log(`Repaired tune 0: all three voices come round together, at frames ${w[0]}`);
}
process.exit(bad ? 1 : 0);
