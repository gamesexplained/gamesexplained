#!/usr/bin/env node
// The sound effects on How it works (sound) are a recording, reference/anc-sounds.js: voice 1 plays
// every effect, written by the routine that makes it (the interrupt's zap and ping, and the long
// sounds the main program plays in loops), so there is no driver to run in the page's player. This
// makes the recording again and fails where it differs.
// Each effect is the port (anc-port.js on anc-play.js's machine, held to the game's own code by
// test_play.js) run as the page's scenes run it (anc-scene.js): fire on the title, the room
// entered the game's own way, the player settled on his wall, and the drums off as D turns them
// off. Then the effect's own script: the input it needs (fire, B), or the frame whose writes hold
// the ping it waits for, or a state set first (the last life; 99 rooms done and the room's clock
// at its last count). The 25 registers as the port has them where the sound starts begin the
// recording, then every write to the chip in each twelfth of a frame (AncipitalPlay.SLICES, the
// player's period) for the effect's frames, reduced by kit/c64/sid_record.js to the writes the
// player hears. It checks too that the page plays the recording with sid_record's own driver, and
// that every effect makes a sound (the volume up and a gate on with a pitch).
//   node games/c64/ancipital/test_sounds.js           check
//   node games/c64/ancipital/test_sounds.js --write   write the recording again
const fs = require('fs'), path = require('path'), ROOT = path.resolve(__dirname, '../../..');
globalThis.C64 = null;
require(path.join(ROOT, 'site/lib/collide.js'));
const { loadListing } = require(path.join(ROOT, 'kit/c64/machine.js'));
const SidRecord = require(path.join(ROOT, 'kit/c64/sid_record.js'));
require(path.join(__dirname, 'reference/anc-port.js'));
require(path.join(__dirname, 'reference/anc-play.js'));
require(path.join(__dirname, 'reference/anc-scene.js'));
const { AncipitalScene } = globalThis;
const D = { ram: loadListing(path.join(__dirname, 'listing.json')) };
const FILE = path.join(__dirname, 'reference/anc-sounds.js');

const A = { ground_state: 0x0E, turn_frames: 0x13, lives: 0x5E6A, drums_off: 0x5FF7, room_clock: 0xC390 };
const FIRE = 0x0F, B_KEY = 0x1C;
// the frame's writes start a ping at the pitch: $D401 then, later in the frame, voice 1's gate on
// with a triangle ($81 on $D404)
const ping = (pitch) => (f) => {
  for (let i = 0; i + 3 < f.length; i += 2) if (f[i] === 1 && f[i + 1] === pitch && f.slice(i + 2).some((x, j) => j % 2 === 0 && x === 4 && f[i + 3 + j] === 0x81)) return true;
  return false;
};
// each effect: its button's name, the room, the frames it lasts, and how it starts
const EFFECTS = [
  { name: 'A shot', room: 0, n: 60, steps: [{ joy: FIRE, n: 3 }] },
  { name: 'A creature hurts the player', room: 97, n: 50, find: ping(0x20) },
  { name: 'A wall loses strength', room: 2, n: 50, find: ping(0x02) },
  { name: 'The body bomb', room: 0, n: 800, steps: [{ keys: [B_KEY], n: 3 }] },
  { name: 'Through a portal', room: 0, n: 600, go: 1 },
  { name: 'Game over', room: 0, n: 850, prep: (sc) => { sc.M[A.lives] = 1; }, steps: [{ keys: [B_KEY], n: 3 }] },
  { name: 'The hundredth room', room: 0, n: 720, prep: (sc) => { sc.M[0x0446] = 0x39; sc.M[0x0447] = 0x39; sc.M[A.room_clock] = 1; }, done: (sc) => sc.M[0x0447] !== 0x39 },
];

function record(fx) {
  const sc = AncipitalScene.create(D);
  sc.play();
  if (fx.room) sc.enter(fx.room);
  sc.until(() => sc.M[A.ground_state] === 1 && !sc.M[A.turn_frames], 600);
  sc.M[A.drums_off] = 1;
  if (fx.prep) fx.prep(sc);
  sc.S.sound.splice(0);
  const calls = [];
  let regs = null;
  if (fx.done) { sc.until(() => fx.done(sc), 3000); sc.S.sound.splice(0); }
  else if (fx.find) {
    for (let i = 0; i < 3000 && !regs; i++) {
      const before = Array.from(sc.S.sid.subarray(0, 25));
      sc.S.sound.splice(0);
      sc.frames(1);
      if (fx.find(sc.S.sound.flat(2))) { regs = before; for (const s of sc.S.sound.splice(0)[0]) calls.push(s); }
    }
    if (!regs) throw new Error(fx.name + ': the sound never started');
  }
  if (!regs) regs = Array.from(sc.S.sid.subarray(0, 25));
  if (fx.go !== undefined) sc.go(fx.go);
  const steps = (fx.steps || []).map((s) => ({ ...s }));
  for (let f = 0; f < fx.n && !sc.crashed; f++) {
    const s = steps[0];
    sc.S.keys.clear();
    if (s) { sc.S.joy = s.joy !== undefined ? s.joy : 0x1F; for (const k of s.keys || []) sc.S.keys.add(k); if (--s.n <= 0) steps.shift(); }
    else sc.S.joy = 0x1F;
    sc.frames(1);
    for (const fr of sc.S.sound.splice(0)) for (const s of fr) calls.push(s);
  }
  return { regs, calls: SidRecord.reduce(regs, calls) };
}

const made = EFFECTS.map((fx) => { const r = record(fx); return { name: fx.name, regs: r.regs, calls: SidRecord.encode(r.calls) }; });
const text = '/* anc-sounds */\n' +
  '// The SID\'s writes of each sound effect on How it works (sound), recorded from the port: made by\n' +
  '// test_sounds.js (node games/c64/ancipital/test_sounds.js --write), which says how. Each: the\n' +
  '// button\'s name, the 25 registers $D400-$D418 as the sound starts, and the writes of each twelfth\n' +
  '// of a frame (kit/c64/sid_record.js, encode).\n' +
  'globalThis.ANC_SOUNDS = [\n' + made.map((e) => '  ' + JSON.stringify(e)).join(',\n') + '\n];\n';

let fails = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) fails++; };
if (process.argv.includes('--write')) { fs.writeFileSync(FILE, text); console.log('wrote ' + path.relative(ROOT, FILE)); }
check(fs.existsSync(FILE) && fs.readFileSync(FILE, 'utf8') === text, 'reference/anc-sounds.js is the recording the port makes (--write makes it again)');

for (const e of made) {
  const calls = SidRecord.decode(e.calls), sid = e.regs.slice();
  let heard = false;
  for (const w of calls) {
    for (let k = 0; k < w.length; k += 2) sid[w[k]] = w[k + 1];
    if (sid[24] & 15) for (let x = 0; x < 3; x++) if ((sid[7 * x + 4] & 1) && (sid[7 * x] | sid[7 * x + 1])) heard = true;
  }
  check(heard, `${e.name}: the volume is up while a voice's gate is on with a pitch`);
}

const page = fs.readFileSync(path.join(__dirname, 'how-it-works.html'), 'utf8');
check(page.includes(SidRecord.driverSource), 'How it works plays the recording with kit/c64/sid_record.js\'s driver, as it is there');
check(page.includes('<script src="reference/anc-sounds.js"></script>'), 'How it works loads the recording');
console.log(fails ? `${fails} failure(s)` : 'OK - the sound effects\' recording');
process.exit(fails ? 1 : 0);
