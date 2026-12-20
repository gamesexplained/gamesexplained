'use strict';
// kit/c64/machine.js as a page loads it (lib/c64-machine.js, after lib/cpu6502.js, lib/sid.js and
// lib/c64.js): run as classic scripts in a scope with no require or module, it gives C64Machine,
// and screen() records frames that C64.renderFrame draws as the chip would. The program sets a
// raster split, the border red above line 100 and green below it, and moves a sprite on each frame.
// Then lib/c64-screen.js (site/lib/c64-screen.js) shows the same program in a canvas: frames at the
// machine's rate and no more than five behind, skip() past a wait, onFrame stopping it, and the
// SID's writes reaching the sound only while its switch is on, a demonstration's switch that starts
// off, and never for a voice the widget mutes.
// Exits 1 on any failure. node kit/c64/test_machine_page.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..', '..');
let fails = 0;
function ok(cond, what) { console.log((cond ? 'ok   ' : 'FAIL ') + what); if (!cond) fails++; }

const page = { atob: s => Buffer.from(s, 'base64').toString('binary'), btoa: s => Buffer.from(s, 'binary').toString('base64'),
  Math, Uint8Array, Uint32Array, Int32Array, Array, Object, Error, Set, Map, JSON, Promise, String, Number };
page.globalThis = page;
vm.createContext(page);
for (const f of ['kit/cpu/cpu6502.js', 'site/lib/sid.js', 'site/lib/c64.js', 'kit/c64/machine.js'])
  vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), page, { filename: f });
ok(typeof page.C64Machine === 'object' && typeof page.C64Machine.Machine === 'function', 'a page gets C64Machine');
ok(page.C64Machine.loadListing && true, 'loadListing is there, though it reads a file only in node');

// $1000: SEI; $01 = $35; vector $FFFE = $1100; compare line 0; enable; sprite 0 on at Y 120,
// colour white, pointer $07F8 = $0D (shape at $0340, solid); CLI; loop: JMP loop
// $1100 (line 0): $D020 = 2; compare line 100; vector = $1120; INC $D000; ack; RTI
// $1120 (line 100): $D020 = 5; compare line 0; vector = $1100; ack; RTI
const ram = new Uint8Array(65536);
const at = (a, bytes) => bytes.forEach((b, i) => { ram[a + i] = b; });
at(0x1000, [0x78, 0xA9, 0x35, 0x85, 0x01, 0xA9, 0x00, 0x8D, 0xFE, 0xFF, 0xA9, 0x11, 0x8D, 0xFF, 0xFF,
  0xA9, 0x00, 0x8D, 0x12, 0xD0, 0xA9, 0x1B, 0x8D, 0x11, 0xD0, 0xA9, 0x01, 0x8D, 0x1A, 0xD0,
  0xA9, 0x01, 0x8D, 0x15, 0xD0, 0xA9, 0x78, 0x8D, 0x01, 0xD0, 0xA9, 0x40, 0x8D, 0x00, 0xD0,
  0xA9, 0x01, 0x8D, 0x27, 0xD0, 0xA9, 0x0D, 0x8D, 0xF8, 0x07, 0xA9, 0x15, 0x8D, 0x18, 0xD0,
  0x58, 0x4C, 0x3D, 0x10]);
at(0x1100, [0x48, 0xA9, 0x02, 0x8D, 0x20, 0xD0, 0xA9, 0x64, 0x8D, 0x12, 0xD0, 0xA9, 0x20, 0x8D, 0xFE, 0xFF,
  0xEE, 0x00, 0xD0, 0xEE, 0x19, 0xD0, 0x68, 0x40]);
at(0x1120, [0x48, 0xA9, 0x05, 0x8D, 0x20, 0xD0, 0xA9, 0x00, 0x8D, 0x12, 0xD0, 0xA9, 0x00, 0x8D, 0xFE, 0xFF,
  0xEE, 0x19, 0xD0, 0x68, 0x40]);
for (let i = 0; i < 63; i++) ram[0x0340 + i] = 0xFF;

const m = new page.C64Machine.Machine({ ram, pc: 0x1000 });
const rec = m.screen();
const F1 = rec.frame(), F2 = rec.frame(), F3 = rec.frame();
ok(F1 && F1.lines === 312 && F1.cycles === 63 && F1.vic.length === 47, 'a frame has the chip\'s 47 registers and the PAL raster');
ok(F2.writes.some(w => w[0] === 0 && w[2] === 0xD020 && w[3] === 2), 'the border write at line 0 is recorded with its line');
ok(F2.writes.some(w => w[0] === 100 && w[2] === 0xD020 && w[3] === 5), 'and the one at line 100');
ok(F2.writes.every(w => w[1] >= 1 && w[1] <= 63), 'each write has a cycle from 1 to 63');
const r = page.C64.renderFrame(F2);
const px = (x, y) => r.px[(y - r.line0) * r.w + x];
ok(px(4, 60) === 2, 'the drawing has the border red above the split');
ok(px(4, 150) === 5, 'and green below it');
const xs = [F2, F3].map(F => F.vic[0]);
ok(xs[1] === ((xs[0] + 1) & 255), 'the sprite moves on a pixel a frame, as the program moves it');
// the sprite: white at its X, on line 120 + 50 (sprite Y counts from the top of the raster)
const sx = F2.vic[0] + (F2.vic[0x10] & 1 ? 256 : 0) - r.x0 + 4, sy = 0x78 + 1;
ok(px(sx, sy) === 1, 'the sprite is drawn white where its registers put it');

// a reversed space (screen code $A0) in yellow on the text screen, whose characters the chip takes
// from the character ROM at $1000 ($D018 $15): drawn only when the machine is given the glyph
const glyph = new Uint8Array(4096); glyph.fill(0xFF, 0x500, 0x508);
const lit = (opts) => {
  const r3 = ram.slice(); r3[0x0400 + 2 * 40 + 5] = 0xA0;
  const m3 = new page.C64Machine.Machine(Object.assign({ ram: r3, pc: 0x1000 }, opts));
  m3.colour[2 * 40 + 5] = 7;
  const rec3 = m3.screen(); rec3.frame();
  const F = rec3.frame(), d = page.C64.renderFrame(F);
  return { F, n: d.px.filter(c => c === 7).length };
};
const without = lit({}), given = lit({ rom: { char: glyph } });
ok(without.n === 0 && !without.F.charrom, 'without the character ROM a character from it draws nothing');
ok(given.F.charrom === glyph && given.n === 64, 'given the glyph, screen() passes it on and the cell is drawn solid');

// C64Screen: a canvas and a clock the test turns by hand, and a sound host that keeps what it is sent
async function screenTests() {
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'site/lib/c64-screen.js'), 'utf8'), page, { filename: 'site/lib/c64-screen.js' });
  let rafs = [], draws = 0, image = null, set = null, sent = [], state = 'running';
  page.requestAnimationFrame = cb => { rafs.push(cb); return rafs.length; };
  page.cancelAnimationFrame = () => { rafs = []; };
  let soundOptions = null;
  page.Sound = { attach: (b, s, o) => { set = s; soundOptions = o; } };
  page.C64Sid.host = async () => ({ push: w => sent.push(...w), ctx: { resume() { state = 'running'; }, suspend() { state = 'suspended'; } } });
  const canvas = { style: {}, getContext: () => ({ createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
    putImageData: img => { image = img; draws++; } }) };
  const turn = t => { const q = rafs; rafs = []; q.forEach(cb => cb(t)); };
  const RATE = 985248 / (63 * 312);

  const v = page.C64Screen.attach(canvas, { sound: {} });
  ok(canvas.width === 384 && canvas.height === 272, 'the canvas is the visible area, a pixel to a C64 pixel');
  ok(typeof set === 'function', 'the sound switch is attached');
  ok(soundOptions && soundOptions.widget === true, 'as a demonstration\'s switch, which starts off');
  // the program with the sprite's move swapped for a write to the SID, one a frame
  const ram2 = ram.slice(); ram2.set([0xEE, 0x01, 0xD4], 0x1110);
  v.show(new page.C64Machine.Machine({ ram: ram2, pc: 0x1000 }));
  turn(0);
  ok(v.frames === 0, 'no frame runs before any time has passed');
  turn(3000 / RATE + 1);
  ok(v.frames === 3 && draws === 1, 'three frames\' time runs three frames and draws the last');
  const red = page.C64.PAL[2], green = page.C64.PAL[5];
  const at = (x, y) => '#' + Array.from(image.data.slice((y * 384 + x) * 4, (y * 384 + x) * 4 + 3)).map(b => b.toString(16).padStart(2, '0')).join('');
  ok(at(4, 60 - r.line0).toLowerCase() === red.toLowerCase() && at(4, 150 - r.line0).toLowerCase() === green.toLowerCase(),
    'the canvas has the border red above the split and green below it');
  ok(sent.length === 0, 'with the sound off, the SID\'s writes go nowhere');
  turn(60000);
  ok(v.frames === 8, 'a minute away runs only five frames more, not three thousand');

  ok(await set(true) === true, 'the switch turns the sound on');
  ok(sent.length === 1 && sent[0].length === 50, 'which starts from the SID\'s 25 registers as they stand');
  const before = v.machine.sidw[1];
  turn(60000 + 2000 / RATE + 1);
  // INC writes twice, the old value and then the new, as the 6502 does, and both are sent
  const w = sent.slice(1);
  ok(w.length === 2 && w.every(x => x.length === 4 && x[0] === 1 && x[2] === 1), 'then each frame sends its writes, an INC\'s two here');
  ok(w[0][1] === before && w[0][3] === ((before + 1) & 255) && w[1][3] === ((before + 2) & 255), 'in the order the program makes them');

  v.skip(100, m => m.sidw[1] === ((before + 50) & 255));
  ok(v.frames === 10 + 48, 'skip stops at the first frame its test is true');
  ok(sent.length === 4 && sent[3].length === 50, 'and sends the registers once, in place of the writes it skipped');

  let n = -1;
  v.show(new page.C64Machine.Machine({ ram: ram2, pc: 0x1000 }), { onFrame: (m, i) => { n = i; return i === 1; } });
  turn(70000); turn(80000);
  ok(n === 1 && v.frames === 2 && rafs.length === 0, 'onFrame returning true stops the run at that frame');
  ok(state === 'suspended', 'and the sound with it');
  ok(await set(false) === false && state === 'suspended', 'the switch turns the sound off');

  // a widget about its effects leaves the tunes' voices out: the program writes voice 1 only
  sent = [];
  const quiet = page.C64Screen.attach(canvas, { sound: {}, mute: [0] });
  quiet.show(new page.C64Machine.Machine({ ram: ram2, pc: 0x1000 }));
  turn(90000);
  ok(await set(true) === true, 'a muted widget\'s switch turns its sound on');
  ok(sent.length === 1 && sent[0].length === 36 && !sent[0].some((x, i) => i % 2 === 0 && x < 7),
    'which starts from the registers of voices 2 and 3 and the chip\'s own, none of voice 1\'s');
  turn(90000 + 3000 / RATE + 1);
  ok(quiet.frames > 0 && sent.length > 1 && sent.slice(1).every(w => w.length === 0), 'and sends none of voice 1\'s writes as the frames run');
  quiet.stop();
}

screenTests().catch(e => { ok(false, 'C64Screen threw ' + e.stack); }).then(() => {
  if (fails) { console.log(fails + ' failed'); process.exit(1); }
  console.log('all passed');
});
