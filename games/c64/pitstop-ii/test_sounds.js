'use strict';
// The Sound tab's driver (src/sounds.js, copied into the pages) against the game's own routines, run on
// the listing's bytes in the kit's 6502: every write to the sound chip, in order, frame by frame, and
// for the fanfare each write's cycle. Also the speed and fuel arithmetic of src/pit2.js, for every speed
// and every set of pedals, against step_controls_ready, apply_drag and burn_fuel.
const path = require('path'), vm = require('vm'), assert = require('assert');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const { CPU } = require(path.resolve(__dirname, '../../../kit/cpu/cpu6502.js'));
const g = game(__dirname), L = g.listing(), S = n => { const a = L.sym(n); assert(a !== undefined, n); return a; };
const text = g.block('sound.html', 'src/sounds.js').text;
const make = vm.runInNewContext('(' + text.slice(text.indexOf('function createDriver')).replace(/\n\s*\/\/ end of[^\n]*\s*$/, '') + ')', {});
const data = { frame: 17095, order: ['grid', 'engine', 'gun', 'tyre', 'pump', 'overflow', 'burst', 'finish', 'fanfare'],
  lengths: [...L.bytes(S('fanfare_lengths'), 13)], regs: [...L.bytes(S('race_sound_registers'), 25)] };
let log = [];
const cpu = new CPU(L.ram.slice(), { port: 0x35, io: { read: () => 0, write: (a, v, c) => { if (a >= 0xD400 && a < 0xD419) log.push([a - 0xD400, v, c.cycles]); } } });
const m = cpu.m || cpu.mem;
// run from a to (not including) b, or to the routine's RTS
function run(a, b, regs = {}) {
  log = []; cpu.call(a, regs, { hooks: b ? { [b]: () => true } : {}, maxSteps: 3e6 }); return log.map(w => [w[0], w[1]]).flat();
}
const frames = name => { const d = make(data), out = []; d.init(data.order.indexOf(name)); d.play(); out.push(d.writes.slice(50));
  while (d.playing()) { d.play(); if (d.playing()) out.push(d.writes); } return out; };
const same = (a, b, what) => assert.deepStrictEqual([...a], [...b], what);

// speeds and pedals
const { Pit2 } = g.run('how-it-works.html', 'src/pit2.js', 'Pit2');
const hi = S('speed_high'), lo = S('speed_low');
let cases = 0;
for (let s = 0; s < 0x2A00; s += 7) for (let k = 0; k < 5; k++) {
  const c = [{}, { accelerate: 1 }, { accelerate: 1, turbo: 1 }, { brake: 1 }, { empty: 1 }][k];
  m[hi] = s >> 8; m[lo] = s & 255; m[S('step_driver')] = 0; m[S('driver_count_option')] = 1; m[S('fuel_level')] = c.empty ? 0 : 50; m[S('crash_state')] = 0;
  m[S('forced_controls')] = 255; m[S('stick_bits')] = k === 1 ? 0xEF : k === 2 ? 0xEE : k === 3 ? 0xFD : 0xFF;   // fire; fire and forward; back
  run(S('check_fuel'), S('move_sideways'), { x: 0 }); run(S('apply_drag'), S('check_tyres'), { x: 0 });
  assert.strictEqual(Pit2.speedStep(s, c), m[hi] << 8 | m[lo], 'speed ' + s.toString(16) + ' ' + JSON.stringify(c)); cases++;
  if (k < 3) for (let level = 0; level < 3; level++) {
    m[hi] = s >> 8; m[lo] = s & 255; m[S('difficulty_option')] = level; m[S('turbo_fuel')] = k === 2 ? 0x48 : 0;
    m[S('fuel_fraction')] = 128; m[S('fuel_low')] = 64;
    run(S('burn_fuel'), 0, { x: 0 });
    assert.strictEqual((64 * 256 + 128) - (m[S('fuel_low')] * 256 + m[S('fuel_fraction')]), Pit2.fuelStep(s, k === 2, level), 'fuel ' + s); cases++;
  }
}

// the engine
const e = frames('engine'); let s = 0;
for (let f = 0; f < 1200; f++) {
  s = Pit2.speedStep(s, { accelerate: 1, turbo: f >= 900 });
  m[hi] = s >> 8; m[lo] = s & 255; m[S('crash_state')] = 0; m[S('step_driver')] = 0;
  same(e[f], run(S('set_engine_note'), S('place_nearest_traffic'), { x: 0 }), 'engine ' + f);
}
// the start's four notes
const G = frames('grid');
for (let i = 0; i < 4; i++) same(G[[0, 32, 64, 128][i]], run(S('play_engine_note'), 0, i < 3 ? { a: 0x40, x: 9 } : { a: 0x80, x: 10 }), 'start ' + i);
// the pits
same(frames('tyre')[0], run(S('play_tyre_sound'), 0, { x: 0 }), 'tyre');
m[S('wheel_gun_time')] = 255;
const P = frames('pump'); for (let i = 0; i < 6; i++) same(P[i * 32], run(S('play_pump_sound'), 0, { x: 0 }), 'pump');
same(frames('overflow')[80], run(S('play_overflow_sound'), 0, { x: 0 }), 'overflow');
const W = frames('gun'); m[S('wheel_gun_time')] = 15;
for (let f = 1; f <= 32; f++) { m[S('frame_counter')] = f + 1; same(W[f], run(S('play_wheel_gun'), 0, { x: 0 }), 'gun ' + f); }
assert.strictEqual(m[S('wheel_gun_time')], 255);
// the burst and the finish
const B = frames('burst'); same(B[0], run(0x3B41, S('check_tyres') + 0x37, {}), 'burst');
m[S('finish_timer')] = 0; let t = 0;
do { t++; } while (!run(0x3839, S('step_finish_signal'), {}).length);
assert.strictEqual(t, 6); same(B[6], [18, 0x80]);
const F = frames('finish'); m[S('finish_timer')] = 0x30;
for (let f = 0; f < 48; f++) same(F[f] || [], run(S('step_finish_signal'), S('step_read_ports'), {}), 'finish ' + f);
// the fanfare, to the cycle
{
  const d = make(data), mine = []; d.init(8);
  for (let f = 0; d.playing(); f++) { d.play(); if (!d.playing()) break; for (let i = f ? 0 : 50; i < d.writes.length; i += 2) mine.push([d.writes[i], d.writes[i + 1], f * data.frame + d.times[i / 2]]); }
  run(0xA096, 0xA126, {}); const t0 = log[0][2];
  same(mine.map(w => w[0] + ':' + w[1]), log.map(w => w[0] + ':' + w[1]), 'fanfare');
  mine.forEach((w, i) => assert(Math.abs(w[2] - (log[i][2] - t0)) < 700, 'fanfare time ' + i + ' ' + w[2] + ' ' + (log[i][2] - t0)));
}
// every button sounds as loud the second, third and fourth time as the first, through the site's player
const E = (require(path.resolve(__dirname, '../../../site/lib/sid.js')), globalThis.C64Sid).engine();
for (const [n, name] of data.order.entries()) {
  const p = E.createPlayer(make(data), 11025, { ntsc: true }), loud = [];
  for (let k = 0; k < 4; k++) {
    p.command({ cmd: 'start', tune: n, run: k });
    const out = new Float32Array(11025 * 2); p.render(out, out.length, 0);
    loud.push(Math.sqrt(out.reduce((a, v) => a + v * v, 0) / out.length));
    p.command({ cmd: 'stop' }); p.render(out, 3000, 0);
  }
  assert(Math.min(...loud) > 0.75 * Math.max(...loud) && Math.min(...loud) > 0.005, name + ' played four times: ' + loud.map(v => v.toFixed(4)));
}

console.log('ok: ' + cases + ' speeds and pedals, and every write of nine sounds');
