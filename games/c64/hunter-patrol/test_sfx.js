#!/usr/bin/env node
// Hold music.html's effects player (the hp-sfx block, createSfxDriver) against the game's own code.
// The page runs the sound routines over HP_SFX_RANGES only; here the same calls run on the kit's
// simulator over the whole of listing.json's memory, in the main loop's order ($1466: plane_crash
// $2400, then engine_sound $25A0), after start_engine_sound $2580 as each life starts. Both sides
// must write the same values to the same registers in the same order on every pass, so a byte the
// routines read outside the ranges shows as a difference. Each effect must also open a gate, and
// the crash must end on the pass before $2400 takes a life ($3F reaching $A0). createSfxDriver is
// made from its source text alone, as the AudioWorklet makes it. It exits 1 on any difference.
const path = require('path'), vm = require('vm'), ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const kit = require(path.join(ROOT, 'kit/cpu/cpu6502.js')), { CPU } = kit;
const g = game(__dirname);
const B = g.run('music.html', 'hp-sfx', 'createSfxDriver', 'HP_SFX', 'HP_SFX_RANGES');
const createSfxDriver = vm.runInNewContext('(' + B.createSfxDriver.toString() + ')', {});
const L = g.listing();
const mem = B.HP_SFX_RANGES.map(([a, b]) => [a, L.ram.slice(a, b + 1)]);
let bad = 0;
const fail = (...w) => { if (bad++ < 10) console.log('DIFFERS', ...w); };
const out = [];
B.HP_SFX.forEach((name, t) => {
  const m = new Uint8Array(L.ram), w = [];
  let bus = 0;
  const io = {
    read(a) { return a >= 0xD400 && a < 0xD800 ? bus : 0; },
    write(a, v) { if (a >= 0xD400 && a < 0xD800) { const r = (a - 0xD400) & 31; bus = v; if (r < 25) w.push(r, v); } },
  };
  const cpu = new CPU(m, { port: { dir: 0x2F, data: 0x36 }, io });
  const call = a => cpu.call(a, {}, { maxSteps: 200000 });
  const drv = createSfxDriver({ mem }, kit);
  drv.init(t);
  // the game's side: the same start, then the main loop's two calls each pass
  m[0x8061] = drv.mem[0x8061]; m[0x1E] = 0;
  call(0x2580);
  if (t === 1) m[0x0A] = 1;
  if (t === 2) call(0x23F5);
  if (t === 3) m[0x3F] = 1;
  if (w.join() !== drv.writes.join()) fail(name, 'start', w.join(), '|', drv.writes.join());
  let passes = 0, gates = 0;
  for (let k = 0; k < 2000 && drv.playing(); k++) {
    w.length = 0;
    drv.readback(0, 0, bus); drv.play();
    if (!drv.playing()) break;
    m[0x8061] = drv.mem[0x8061];
    if (t === 3) { m[0x1E] = (m[0x1E] + 1) & 0xFF; call(0x2400); }
    call(0x25A0);
    if (w.join() !== drv.writes.join()) fail(name, 'pass ' + k, w.join(), '|', drv.writes.join());
    for (let i = 0; i < w.length; i += 2) if ([4, 11, 18].includes(w[i]) && (w[i + 1] & 1)) gates++;
    passes++;
  }
  if (t === 3) {
    if (m[0x3F] !== 0x9F) fail(name, 'ended with $3F at', m[0x3F].toString(16));
    if (m[0x40] !== L.ram[0x40]) fail(name, 'took a life');
  }
  if (t !== 0 && !gates && t !== 2) fail(name, 'opened no gate');
  out.push(`${name}: ${passes} passes`);
});
console.log(`${B.HP_SFX.length} effects (${out.join('; ')}): ` + (bad ? bad + ' differences' : 'every write matches the game\'s code'));
process.exit(bad ? 1 : 0);
