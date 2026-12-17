#!/usr/bin/env node
// The sound effects on How it works (sound) are a recording, reference/amc-sounds.js: the game has
// no sound routine, and each routine that makes a noise writes the SID itself, so there is no
// driver to run in the page's player. This makes the recording again and fails where it differs.
// Each effect is a window of one of reference/amc-scenes.js's replays: the port (amc-play.js, the
// game's routines in JavaScript, held to the game's own code by test_play.js) runs the scene from
// the tape's hand-over to the window's first frame, as the replays on the page do. The 25
// registers as the port has them there start the recording, with every voice's waveform and gate
// off, then come the writes to the chip in each twelfth of a frame (AmcPlay.SLICES, the player's
// period) to the window's last frame. Of the writes to a voice's frequency and control registers,
// which make the sounds, only those of the effect's own routines are kept, so each button is one
// sound alone; the routine is the innermost of the port's on the stack. The recording runs from
// the effect's first write until its voices have faded after its last, reduced by
// kit/c64/sid_record.js to the writes the player hears. It checks too that the page plays the recording with sid_record's
// own driver, and that every effect makes a sound (the volume up and a gate on with a pitch).
//   node games/c64/attack-of-the-mutant-camels/test_sounds.js           check
//   node games/c64/attack-of-the-mutant-camels/test_sounds.js --write   write the recording again
const fs = require('fs'), path = require('path'), ROOT = path.resolve(__dirname, '../../..');
globalThis.C64Sid = null; globalThis.C64 = null;
require(path.join(ROOT, 'site/lib/collide.js'));
const { loadListing } = require(path.join(ROOT, 'kit/c64/machine.js'));
const SidRecord = require(path.join(ROOT, 'kit/c64/sid_record.js'));
require(path.join(__dirname, 'reference/amc-core.js'));
for (const g of ['amc-g1-ship.js', 'amc-g2-camels.js', 'amc-g3-game.js']) require(path.join(__dirname, 'reference', g));
const AmcPlay = require(path.join(__dirname, 'reference/amc-play.js'));
const AmcScenes = require(path.join(__dirname, 'reference/amc-scenes.js'));
const M0 = loadListing(path.join(__dirname, 'listing.json'));
const FILE = path.join(__dirname, 'reference/amc-sounds.js');

// the effects: the button's name, the replay (a scene of amc-scenes.js, or the steps given) and the
// window of its frames that holds the sound, and the routines that make it
const ENGINE = AmcScenes.START.concat([[120, 0x17], [80, 0x1B], [80, 0x17], [100, 0x1F]]);  // fly, turn, turn back, no fire
const CANNON = AmcScenes.START.concat([[40, 0x0F], [200, 0x1F]]);  // fire held long enough for three shots
const EFFECTS = [
  ['The cannon', CANNON, 455, 560, ['bullet_sound_step', 'end_bullet']],
  ['The engine', ENGINE, 520, 748, ['steer_ship', 'switch_engine_sound']],
  ['A hit on a camel', 'fight', 596, 640, ['hit_sound', 'set_voice3_pitch']],
  ['A camel\'s footsteps', 'fight', 162, 460, ['footstep_check', 'footstep_sound']],
  ['A bolt', 'fight', 570, 610, ['bolt_sound_step', 'silence_bolt', 'set_voice2_pitch']],
  ['A nasty bolt', 'nasty', 690, 714, ['nasty_bolt_sound', 'bolt_sound_step']],
  ['A shield lost', 'fight', 712, 740, ['bolt_hits_ship', 'flash_background']],
  ['The ship destroyed', 'fight', 794, 850, ['bolt_hits_ship', 'destroy_ship', 'place_debris']],
  ['A camel destroyed', 'warp', 700, 753, ['camel_destroyed_step']],
  ['The hyperwarp', 'warp', 753, 872, ['start_hyperwarp']],
  ['Dodging the rockets', 'warp', 872, 1203, ['warp_through_rockets', 'hyperwarp_steer']],
  ['Arriving in the next sector', 'warp', 1203, 1520, ['warp_exit', 'flash_after_warp', 'arrive_in_sector', 'end_arrival']],
  ['PLAY PLAYER ONE', 'fight', 160, 411, ['show_whose_turn']],
  ['The camels get through', 'through', 3628, 3727, ['camels_got_through']],
];
// after the effect's last write, the time its voices take to fall silent: the decay of a voice
// whose gate is on (or a second, where it sustains), the release of one whose gate is off. The
// envelope's rates are reSID's, as the site's player has them (site/lib/sid.js); a decay or release
// from the top takes 255 steps on the exponential curve, about three times the attack's
const RATE = [8, 31, 62, 94, 148, 219, 266, 312, 391, 976, 1953, 3125, 3906, 11719, 19531, 31250];
function fade(regs, voices) {
  let cycles = 0;
  for (const x of voices) {
    const ad = regs[7 * x + 5], sr = regs[7 * x + 6];
    const c = regs[7 * x + 4] & 1 ? (sr >> 4 ? 985248 : 3 * 255 * RATE[ad & 15]) : 3 * 255 * RATE[sr & 15];
    cycles = Math.max(cycles, c);
  }
  return (Math.ceil(Math.min(cycles, 3 * 985248) / AmcPlay.FRAME) + 5) * AmcPlay.SLICES;
}

// the routine that made a write: the innermost of the port's routines on the stack (the port's
// routines are the properties of P, and the interrupt's run with the main program's suspended)
Error.stackTraceLimit = 40;
function writer() {
  for (const l of new Error().stack.split('\n')) { const m = /\bP\.([a-z0-9_]+)\b/.exec(l); if (m) return m[1]; }
  return null;
}
// a voice's frequency and control registers make its sound; the rest (pulse width, envelope, filter
// and volume) only shape it
const MAKES = (r) => r < 21 && (r % 7 === 0 || r % 7 === 1 || r % 7 === 4);

// a window of a replay, as AmcScenes.player runs it, keeping of the frequency and control registers
// only what the effect's own routines write; every voice starts silent (no waveform and the gate
// off, its oscillator running on for ring modulation and sync), so that only this sound is heard
function record(steps, from, to, routines) {
  const list = AmcScenes.inputs(typeof steps === 'string' ? AmcScenes.SCENES[steps] : { steps }), st = {};
  const S = AmcPlay.create({ M: M0.slice(), groups: globalThis.AMC_GROUPS });
  let f = 0, calls = null;
  const io = S.P.io, write = io.sidWrite;
  io.sidWrite = function (r, v) {
    r &= 0x1F;
    if (calls && r < 25 && (!MAKES(r) || routines.includes(writer()))) calls[Math.floor((S.clock % AmcPlay.FRAME) * AmcPlay.SLICES / AmcPlay.FRAME)].push(r, v & 255);
    return write.call(this, r, v);
  };
  const next = () => {
    const i = list[f] || { joy: 0x1F };
    if (i.pokes) for (const [a, v] of i.pokes) S.M[a] = v;
    S.joy = i.joy === 'dodge' ? AmcScenes.dodge(S, st) : i.joy;
    S.run((++f) * AmcPlay.FRAME);
  };
  while (f < from) next();
  const regs = Array.from(S.sid.subarray(0, 25));
  for (const r of [4, 11, 18]) regs[r] &= 0x0E;
  const all = [];
  while (f < to) {
    calls = Array.from({ length: AmcPlay.SLICES }, () => []);
    next();
    all.push(...calls);
  }
  // from the effect's first write until its voices have faded after its last
  const made = (w) => w.some((x, k) => k % 2 === 0 && MAKES(x));
  const first = all.findIndex(made), last = all.length - 1 - [...all].reverse().findIndex(made);
  if (first < 0) throw new Error(routines.join(', ') + ' wrote nothing between frames ' + from + ' and ' + to);
  // the writes before the first that shape the sound go into the registers it starts with
  for (const w of all.slice(0, first)) for (let k = 0; k < w.length; k += 2) regs[w[k]] = w[k + 1];
  const calls2 = all.slice(first, last + 1), end = regs.slice(), voices = new Set();
  for (const w of calls2) for (let k = 0; k < w.length; k += 2) {
    end[w[k]] = w[k + 1];
    if (w[k] < 21 && w[k] % 7 === 4) voices.add(Math.floor(w[k] / 7));
  }
  for (let n = fade(end, voices); n > 0; n--) calls2.push([]);
  return { regs, calls: SidRecord.reduce(regs, calls2) };
}

const made = EFFECTS.map(([name, steps, from, to, routines]) => {
  const r = record(steps, from, to, routines);
  return { name, routines, regs: r.regs, calls: SidRecord.encode(r.calls) };
});
const text = '/* amc-sounds */\n' +
  '// The SID\'s writes of each sound effect on How it works (sound), recorded from the port with only the\n' +
  '// routines that make the sound writing the voices: made by test_sounds.js (node\n' +
  '// games/c64/attack-of-the-mutant-camels/test_sounds.js --write), which says how. Each: the button\'s\n' +
  '// name, the routines, the 25 registers $D400-$D418 as the sound starts, and the writes of each\n' +
  '// twelfth of a frame (kit/c64/sid_record.js, encode).\n' +
  'globalThis.AMC_SOUNDS = [\n' + made.map((e) => '  ' + JSON.stringify(e)).join(',\n') + '\n];\n';

let fails = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) fails++; };
if (process.argv.includes('--write')) { fs.writeFileSync(FILE, text); console.log('wrote ' + path.relative(ROOT, FILE)); }
check(fs.existsSync(FILE) && fs.readFileSync(FILE, 'utf8') === text, 'reference/amc-sounds.js is the recording the port makes (--write makes it again)');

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
check(page.includes('<script src="reference/amc-sounds.js"></script>'), 'How it works loads the recording');
console.log(fails ? `${fails} failure(s)` : 'OK - the sound effects\' recording');
process.exit(fails ? 1 : 0);
