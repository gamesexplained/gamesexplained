// Regenerate every recording on Dropzone's Sound tab from listing.json and the game's own
// routines on the kit 6502, then check the page's player and the actual SID output.
//
// The sixteen channel buttons call sound_driver_state_hook ($4092) with one slot active. Slot 7's
// caller decrements its counter externally, so this records the observed $1F-through-$00 sequence.
// Life loss calls play_sound_effect ($9DF0), state 2 calls j_9BA7 for a bounded 128-frame excerpt,
// and idle calls the driver's no-input path four times. Finite effects have a 180-frame release
// tail; idle has 256 empty frames. All calls are one PAL frame apart and are reduced and encoded
// by kit/c64/sid_record.js.
//
// listing.json leaves three data areas empty. The verified play-round1.vsf supplied these 143 data
// bytes (no instructions and no whole snapshot): pointer/voice tables $3D65-$3D7F and
// $3DF8-$3E6A, and runtime byte $B8FA=$03. The test asserts that all three are listing gaps.
// The 25 starting SID registers also come from that VICE capture; isolated playback clears the
// three control registers. On 31 December 2026, direct VICE comparisons checked all 3,384 writes
// across the sixteen slots, life, state 2 and idle with zero mismatches. Slot 13 excluded only its
// oscillator-derived high frequency byte and compared store PCs/counts and other registers. Every
// recording therefore has a direct emulator comparison as well as the exact regenerated data.
//
//   node games/c64/dropzone/test_sounds.js           check
//   node games/c64/dropzone/test_sounds.js --write   write the recordings again
const fs = require('fs'), path = require('path'), vm = require('vm'), ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const SidRecord = require(path.join(ROOT, 'kit/c64/sid_record.js'));
const g = game(__dirname);
g.lib('cpu6502', 'sid');
const { CPU } = globalThis.C64Cpu, E = globalThis.C64Sid.engine();
const L = g.listing(), FILE = path.join(__dirname, 'reference/dropzone-sounds.js');
const RATE = 22050;

const CHIP = [0x78,0x3F,0x00,0x08,0x80,0x22,0x83,0x00,0x04,0x00,0x00,0x80,0x00,0x50,
  0xFF,0xFF,0x00,0x00,0x81,0x00,0x30,0x00,0x00,0xF4,0x1F];
const EXCERPTS = [
  { address: 0x3D65, range: '$3D65-$3D7F', bytes: [
    0x10,0x80,0x0F,0x80,0x0E,0x80,0x0D,0x00,0x0C,0x00,0x0B,0x00,0x0A,0x00,0x09,0x00,
    0x08,0x00,0x07,0x00,0x06,0x00,0x05,0x00,0x00,0x80,0x41] },
  { address: 0x3DF8, range: '$3DF8-$3E6A', bytes: [
    0x00,0xD0,0x00,0xC0,0x00,0xB0,0x00,0xA0,0x00,0x90,0x00,0x00,0x00,0x00,0x00,0x00,
    0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x90,0x00,0x80,0x00,0x70,0x00,0x60,0x00,0x50,
    0x00,0x40,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x40,
    0x00,0x40,0x00,0x30,0x00,0x20,0x00,0x10,0x00,0x10,0x00,0x10,0x00,0x00,0x11,0x11,
    0x11,0x10,0x10,0x10,0x11,0x11,0x11,0x11,0x11,0x11,0x10,0x10,0x10,0x10,0x10,0x10,
    0x11,0x11,0x11,0x11,0x11,0x11,0x10,0x10,0x10,0x10,0x10,0x10,0x11,0x11,0x11,0x11,
    0x11,0x11,0x10,0xB3,0x1C,0x18,0x0E,0xC3,0x0A,0x54,0x08,0xB3,0x1C,0x13,0x0E,0xC3,
    0x0A,0x54,0x08] },
  { address: 0xB8FA, range: '$B8FA', bytes: [0x03] }
];
const REG = CHIP.slice();
for (const r of [4, 11, 18]) REG[r] = 0;
REG[24] = 0x1F;

const EFFECTS = [
  { group: 'channels', name: '00 Step reset', kind: 'slot', slot: 0, routine: 'init_step_vars', frames: 28, writes: 284 },
  { group: 'channels', name: '01 Life/bomb increment', kind: 'slot', slot: 1, routine: 'update_lives_bombs_on_carry', frames: 25, writes: 254 },
  { group: 'channels', name: '02 Counter 6', kind: 'slot', slot: 2, routine: 'step-state counter path', frames: 38, writes: 270 },
  { group: 'channels', name: '03 Column pair', kind: 'slot', slot: 3, routine: 'column-pair writes at $22A4/$26AE', frames: 24, writes: 292 },
  { group: 'channels', name: '04 Column flag', kind: 'slot', slot: 4, routine: 'column-flag write at $245A', frames: 25, writes: 254 },
  { group: 'channels', name: '05 Column motion', kind: 'slot', slot: 5, routine: 'column-motion write at $342F', frames: 9, writes: 46 },
  { group: 'channels', name: '06 Type-1 removal', kind: 'slot', slot: 6, routine: 'type-1 path at $1B42', frames: 19, writes: 194 },
  { group: 'channels', name: '07 Counter sweep', kind: 'slot', slot: 7, routine: 'external $1F-$00 counter at $1E1B/$1E25', frames: 32, writes: 314 },
  { group: 'channels', name: '08 Type-9 removal', kind: 'slot', slot: 8, routine: 'type-9 path at $1C47', frames: 22, writes: 224 },
  { group: 'channels', name: '09 Type-11 removal', kind: 'slot', slot: 9, routine: 'type-11/other path at $1C54', frames: 22, writes: 224 },
  { group: 'channels', name: '10 Android removal', kind: 'slot', slot: 10, routine: 'type-5 path at $1B5E', frames: 10, writes: 104 },
  { group: 'channels', name: '11 MAN pickup', kind: 'slot', slot: 11, routine: 'MAN pickup path at $1DA4', frames: 13, writes: 134 },
  { group: 'channels', name: '12 MAN delivery', kind: 'slot', slot: 12, routine: 'MAN delivery path at $9F04', frames: 13, writes: 134 },
  { group: 'channels', name: '13 Random-pitch column', kind: 'slot', slot: 13, routine: 'column-write path at $960A/$961A', frames: 9, writes: 67 },
  { group: 'channels', name: '14 Score-award removal', kind: 'slot', slot: 14, routine: 'score-award path at $1B9F', frames: 7, writes: 74 },
  { group: 'channels', name: '15 Sprite-Y update', kind: 'slot', slot: 15, routine: 'update_sprite_y at $9AEA', frames: 40, writes: 88 },
  { group: 'life', name: 'A life is lost', kind: 'life', routine: 'play_sound_effect', frames: 16, writes: 153 },
  { group: 'state2', name: 'State-2 pulse (128-frame excerpt)', kind: 'state2', routine: 'j_9BA7', frames: 128, writes: 264 },
  { group: 'idle', name: 'Idle background noise', kind: 'idle', routine: 'sound_driver_state_hook idle path', frames: 4, writes: 10 }
];

function memory() {
  const m = L.ram.slice();
  for (const x of EXCERPTS) m.set(x.bytes, x.address);
  return m;
}
function initial() { return REG.slice(); }
function tail(frames, n) { return frames.concat(Array.from({ length: n }, () => [])); }
function simpleIO(write) {
  return {
    read(a) { return (a & 31) === 0x19 || (a & 31) === 0x1A ? 0xFF : 0; },
    write(a, v, c) { if (a >= 0xD400 && a <= 0xD418) write(a - 0xD400, v, c); }
  };
}
function recorded(regs, frames, tailFrames) {
  const all = tail(frames, tailFrames);
  return { regs, calls: SidRecord.reduce(regs, all), frames: frames.length,
    writes: frames.reduce((n, f) => n + f.length / 2, 0), encodedFrames: all.length };
}

function recordSlot(slot) {
  const regs = initial(), chip = CHIP.slice(), byFrame = [];
  const bus = E.createBus('6581'), osc = E.createOsc('6581');
  for (let r = 0; r < 25; r++) { bus.write(chip[r], 0); osc.write(r, chip[r], 0); }
  let frame = [], current = 0, cpu;
  cpu = new CPU(memory(), { port: 0x35, io: {
    read(a, c) {
      if (a < 0xD400 || a > 0xD41F) return 0;
      const r = a & 31;
      if (r === 0x19 || r === 0x1A) return 0xFF;
      return bus.read(r, c.cycles, r === 0x1B ? osc.read(c.cycles) : 0);
    },
    write(a, v, c) {
      if (a < 0xD400 || a > 0xD418) return;
      const r = a - 0xD400;
      bus.write(v, c.cycles); osc.write(r, v, c.cycles); chip[r] = v; regs[r] = v;
      frame.push(r, v);
    }
  } });
  for (let a = 0xB895; a <= 0xB8A4; a++) cpu.m[a] = 0xF0;
  cpu.m[0xB895 + slot] = slot === 7 ? 0x1F : 0;
  cpu.m[0xB8B6] = 1; cpu.m[0xB900] = 0xFF; cpu.m[0xB929] = 0;
  let ended = false, external = 0x1F;
  for (current = 0; current < 128; current++) {
    frame = []; cpu.m[0x40] = current & 0xFF;
    if (slot === 7) cpu.m[0xB895 + slot] = external;
    cpu.call(0x4092, {}, { maxSteps: 100000 });
    byFrame.push(frame);
    if (slot === 7) {
      if (external === 0) { ended = true; current++; break; }
      external--;
    } else if (cpu.m[0xB895 + slot] === 0xF0 && current > 0) { ended = true; current++; break; }
  }
  if (!ended) throw new Error('slot ' + slot + ' did not end');
  return recorded(initial(), byFrame, 180);
}

function recordLife() {
  const regs = initial(); let frame = [], current = 0, ended = false;
  const byFrame = [], cpu = new CPU(memory(), { port: 0x35, io: simpleIO((r, v) => { regs[r] = v; frame.push(r, v); }) });
  cpu.m[0xB8A6] = 0;
  for (current = 0; current < 40; current++) {
    frame = []; cpu.call(0x9DF0, {}, { maxSteps: 100000 }); byFrame.push(frame);
    if (cpu.m[0xB8A6] & 0x80) { ended = true; current++; break; }
  }
  if (!ended) throw new Error('life loss did not end');
  return recorded(initial(), byFrame, 180);
}

function recordState2() {
  const regs = initial(); let frame = [], current = 0;
  const byFrame = [], cpu = new CPU(memory(), { port: 0x35, io: simpleIO((r, v) => { regs[r] = v; frame.push(r, v); }) });
  cpu.m[0xB8A7] = 0; cpu.m[0xB8E7] = 0;
  for (current = 0; current < 128; current++) {
    frame = []; cpu.m[0x40] = current & 0xFF;
    cpu.call(0x9BA7, {}, { maxSteps: 100000 }); byFrame.push(frame);
  }
  return recorded(initial(), byFrame, 180);
}

function recordIdle() {
  const regs = initial(); let frame = [], current = 0;
  const byFrame = [], cpu = new CPU(memory(), { port: 0x35, io: simpleIO((r, v) => { regs[r] = v; frame.push(r, v); }) });
  for (let a = 0xB895; a <= 0xB8A4; a++) cpu.m[a] = 0xF0;
  cpu.m[0xB8B6] = 1; cpu.m[0xB900] = 0; cpu.m[0xB929] = 0x0F;
  for (current = 0; current < 4; current++) {
    frame = []; cpu.m[0x40] = current & 0xFF;
    cpu.call(0x4092, {}, { maxSteps: 100000 }); byFrame.push(frame);
  }
  return recorded(initial(), byFrame, 256);
}

let fails = 0, checks = 0;
const check = (ok, what) => { checks++; console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) fails++; };
check(EXCERPTS.reduce((n, x) => n + x.bytes.length, 0) === 143, 'the verified setup adds exactly 143 data bytes');
check(EXCERPTS.every(x => x.bytes.every((_, i) => !L.has[x.address + i])), 'every added byte is a gap in listing.json, not a replacement for a listed byte');

const recordings = EFFECTS.map(fx => {
  const r = fx.kind === 'slot' ? recordSlot(fx.slot) : fx.kind === 'life' ? recordLife() : fx.kind === 'state2' ? recordState2() : recordIdle();
  check(r.frames === fx.frames && r.writes === fx.writes,
    `${fx.name}: ${fx.frames} driver calls and ${fx.writes} SID writes before the tail`);
  const effect = { group: fx.group, name: fx.name, kind: fx.kind, routine: fx.routine, regs: r.regs, calls: SidRecord.encode(r.calls) };
  if (fx.kind === 'slot') effect.slot = fx.slot;
  return { fx, r, effect };
});
const made = recordings.map(x => x.effect);
const text = '/* dz-sounds */\n' +
  '// SID writes for the Sound tab, regenerated by test_sounds.js from listing.json and the game\n' +
  '// routines on the kit 6502 (node games/c64/dropzone/test_sounds.js --write). The chip array is\n' +
  '// the 25-register VICE play-round1.vsf starting state (snapshot SHA-256\n' +
  '// 4f0f313d9425928575280a221009f32fc31ec79ec2af49ef27fb47b5e254636b), with control registers\n' +
  '// cleared in regs for isolated playback. memory holds only the three verified data excerpts\n' +
  '// absent from listing.json; it holds no instructions or whole machine image. Each effect has\n' +
  '// its starting registers and one encoded call per PAL frame (kit/c64/sid_record.js), including\n' +
  '// its release tail. Slot 13 is one deterministic oscillator run, not a fixed melody.\n' +
  'globalThis.DZ_SOUNDS = {\n' +
  '  "chip": ' + JSON.stringify(CHIP) + ',\n' +
  '  "regs": ' + JSON.stringify(REG) + ',\n' +
  '  "memory": [\n' + EXCERPTS.map(x => '    ' + JSON.stringify({ range: x.range, bytes: x.bytes })).join(',\n') + '\n  ],\n' +
  '  "effects": [\n' + made.map(e => '    ' + JSON.stringify(e)).join(',\n') + '\n  ]\n};\n';
if (process.argv.includes('--write')) { fs.writeFileSync(FILE, text); console.log('wrote ' + path.relative(ROOT, FILE)); }
check(fs.existsSync(FILE) && fs.readFileSync(FILE, 'utf8') === text,
  'reference/dropzone-sounds.js is exactly what listing.json and the routines regenerate (--write makes it again)');

function render(effect, filter) {
  const sid = E.createSID(RATE, { filter }); sid.setRegs(effect.regs);
  let carry = 0, lo = 0, hi = 0, sum = 0, n = 0;
  const samples = [];
  for (const writes of SidRecord.decode(effect.calls)) {
    for (let k = 0; k < writes.length; k += 2) sid.write(writes[k], writes[k + 1]);
    carry += RATE * E.FRAME_CYCLES / E.CLOCK;
    const count = Math.floor(carry); carry -= count;
    for (let i = 0; i < count; i++) { const y = sid.sample(); samples.push(y); lo = Math.min(lo, y); hi = Math.max(hi, y); sum += y * y; n++; }
  }
  return { range: hi - lo, rms: n ? Math.sqrt(sum / n) : 0, samples };
}
for (const { fx, r, effect } of recordings) {
  const expectedTail = fx.kind === 'idle' ? 256 : 180;
  check(r.encodedFrames === fx.frames + expectedTail && SidRecord.decode(effect.calls).length === r.encodedFrames,
    `${fx.name}: the recording keeps its ${expectedTail}-frame tail`);
  for (const filter of ['6581', '8580']) {
    const out = render(effect, filter);
    if (fx.kind === 'idle' && filter === '8580') check(out.range === 0 && out.rms === 0,
      `${fx.name}: the site model is exactly flat with the ${filter} filter`);
    else check(out.range > 0.01 && out.rms > 0.00001,
      `${fx.name}: non-flat output with the ${filter} filter (range ${out.range.toFixed(6)}, RMS ${out.rms.toFixed(6)})`);
  }
  if (fx.kind === 'idle') {
    const out = render(effect, 'none');
    check(out.range > 0.01 && out.rms > 0.00001,
      `${fx.name}: filter Off is bypass, not silence (range ${out.range.toFixed(6)}, RMS ${out.rms.toFixed(6)})`);
  }
}

const page = g.read('sound.html');
check(page.includes(SidRecord.driverSource), 'the Sound tab carries kit/c64/sid_record.js\'s driver unchanged');
check(page.includes('<script src="reference/dropzone-sounds.js"></script>'), 'the Sound tab loads the regenerated recording');
check(['dz-sound-channels', 'dz-sound-events', 'dz-sound-idle'].every(id => page.includes('id="' + id + '"')),
  'the Sound tab has channel, life/state-2 and idle players');
const { replayDriver } = g.run('sound.html', 'dz-sound-player', 'replayDriver');
const isolatedDriver = vm.runInNewContext('(' + replayDriver.toString() + ')', {});
const data = { tunes: made.map(e => ({ regs: e.regs, calls: e.calls })) };
for (let i = 0; i < made.length; i++) {
  const d = isolatedDriver(data); d.init(i);
  let calls = 0; while (d.playing() && calls < 1000) { d.play(); calls++; }
  check(!d.playing() && calls === SidRecord.decode(made[i].calls).length + 1,
    `${made[i].name}: the isolated worklet driver ends and silences itself`);
  d.init(i); d.stop(); d.play(); d.play();
  check(!d.playing() && [4, 11, 18, 24].every(r => d.sid[r] === 0),
    `${made[i].name}: Stop clears all gates and the volume`);
}
console.log(fails ? `${fails} failure(s) in ${checks} checks` : `OK - ${made.length} recordings, ${checks} checks; both filter models, idle bypass and Stop verified`);
process.exit(fails ? 1 : 0);
