'use strict';
// Holds music.html's players. The loading tune: the page's driver, rebuilt from its source text
// alone as sid.js's AudioWorklet rebuilds it, runs the bytes the page carries (A7's $C000-$CBFF,
// whose SHA-256 is pinned below) for 20,000 frames; the tune must sound on all three voices and
// never stop. The effects: each of the ten runs through the page's driver on the engine's listing
// and through play_effect ($BD1B) and run_effects ($BD72) called directly; both must write the same
// SID registers frame by frame, gate a voice on, and end (every step at $BD10-$BD12 back to 16)
// within 40 frames.
const path = require('path');
const crypto = require('crypto');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const kit = require(path.resolve(__dirname, '../../../kit/cpu/cpu6502.js')), { CPU } = kit;
const g = game(__dirname);
const tuneBlock = g.run('music.html', 'sh-tune', 'createDriver');
const fxBlock = g.run('music.html', 'sh-effects', 'createEffectDriver', 'SH_EFFECTS');
const alone = f => new Function('return (' + f.toString() + ');')();
const createDriver = alone(tuneBlock.createDriver), createEffectDriver = alone(fxBlock.createEffectDriver);
const page = g.read('music.html');
const data = JSON.parse(page.match(/<script id="sh-tune-data" type="application\/json">([^<]*)<\/script>/)[1]);
globalThis.atob = globalThis.atob || (s => Buffer.from(s, 'base64').toString('binary'));
let bad = 0;
const fail = m => { console.log(m); bad++; };

const bytes = Buffer.from(data.bytes, 'base64');
const sha = crypto.createHash('sha256').update(bytes).digest('hex');
const WANT = 'b3a648c1baeb0fbf48dbfeda35c080d5e92de92fb75164e1c183b6e2a12a4be2';
if (data.base !== 0xC000 || bytes.length !== 0xC00) fail(`tune data: base $${data.base.toString(16)}, ${bytes.length} bytes; want $C000 and 3072`);
if (sha !== WANT) fail(`tune data's SHA-256 is ${sha}`);
{
  const d = createDriver(data, kit); d.init(0);
  const heard = [0, 0, 0];
  for (let f = 0; f < 20000; f++) {
    d.play();
    const w = d.writes;
    for (let i = 0; i < w.length; i += 2) if (w[i] % 7 === 4 && w[i] < 21 && (w[i + 1] & 1)) heard[Math.floor(w[i] / 7)] = 1;
    if (!d.playing()) { fail(`loading tune stopped at frame ${f}`); break; }
  }
  if (heard.join('') !== '111') fail(`loading tune: voices heard ${heard.join('')}, want 111`);
  else console.log('loading tune: 20,000 frames, all three voices');
}

const ram = g.listing('parts/engine/listing.json').ram;
fxBlock.SH_EFFECTS.forEach(([fx], n) => {
  const d = createEffectDriver({ ram, effects: fxBlock.SH_EFFECTS }, kit);
  const m = ram.slice(), w = [];
  const cpu = new CPU(m, { port: 0x35, io: { read: a => (a === 0xD011 ? 0x1B : 0),
    write: (a, v) => { if (a >= 0xD400 && a < 0xD800) { a &= 0x1F; if (a < 25) w.push(a, v); } } } });
  for (let v = 0; v < 3; v++) m[0xBD10 + v] = 16;
  d.init(n); cpu.call(0xBD1B, { a: fx }, { maxSteps: 1e6 });
  let gated = false, f;
  for (f = 0; f < 40; f++) {
    d.play(); cpu.call(0xBD72, {}, { maxSteps: 1e6 });
    const a = d.writes.join(','), b = w.join(',');
    if (a !== b) { fail(`effect ${fx}: frame ${f} differs\n page ${a}\n game ${b}`); return; }
    for (let i = 0; i < w.length; i += 2) if (w[i] % 7 === 4 && w[i] < 21 && (w[i + 1] & 1)) gated = true;
    w.length = 0;
    const over = m[0xBD10] >= 16 && m[0xBD11] >= 16 && m[0xBD12] >= 16;
    if (d.playing() === over) { fail(`effect ${fx}: frame ${f}: the player and the game disagree on the end`); return; }
    if (over) break;
  }
  if (f >= 40) return fail(`effect ${fx}: never ended`);
  if (!gated) return fail(`effect ${fx}: no voice gated on`);
  console.log(`effect ${fx}: agrees with the game for ${f + 1} frames`);
});
if (bad) { console.log(`${bad} check(s) failed`); process.exit(1); }
console.log('all players agree with the game');
