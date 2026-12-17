#!/usr/bin/env node
// The sound effects on How it works (sound) are a recording, reference/amc-sounds.js: the game has
// no sound routine, and each routine that makes a noise writes the SID itself, so there is no
// driver to run in the page's player. This makes the recording again and fails where it differs.
// Each effect is a window of one of reference/amc-scenes.js's replays: the port (amc-play.js, the
// game's routines in JavaScript, held to the game's own code by test_play.js) runs the scene from
// the tape's hand-over to the window's first frame, as the replays on the page do; the 25
// registers as the port has them there start the recording, then every write to the chip in each
// twelfth of a frame (AmcPlay.SLICES, the player's period) to the window's last frame, reduced by
// kit/c64/sid_record.js to the writes the player hears. It checks too that the page plays the
// recording with sid_record's own driver, a button for each effect in this order, and that every
// effect makes a sound (the volume up and a gate on with a pitch).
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

// the effects: the button's name, the scene and its window
const EFFECTS = [
  ['The engine and the cannon', 'fight', 470, 560],
  ['Hits on a camel', 'fight', 596, 640],
  ['A bolt, and a shield lost', 'fight', 688, 745],
  ['A nasty bolt', 'nasty', 684, 760],
  ['The ship destroyed', 'fight', 790, 878],
  ['A camel destroyed', 'warp', 730, 800],
  ['The hyperwarp\'s rockets', 'warp', 800, 1000],
  ['PLAY PLAYER ONE', 'fight', 168, 460],
];

// a scene's frames as AmcScenes.player runs them
function record(name, from, to) {
  const list = AmcScenes.inputs(AmcScenes.SCENES[name]), st = {};
  const S = AmcPlay.create({ M: M0.slice(), groups: globalThis.AMC_GROUPS });
  let f = 0;
  const next = () => {
    const i = list[f] || { joy: 0x1F };
    if (i.pokes) for (const [a, v] of i.pokes) S.M[a] = v;
    S.joy = i.joy === 'dodge' ? AmcScenes.dodge(S, st) : i.joy;
    S.run((++f) * AmcPlay.FRAME);
  };
  while (f < from) { next(); S.sound.splice(0); }
  const regs = Array.from(S.sid.subarray(0, 25)), calls = [];
  while (f < to) { next(); for (const fr of S.sound.splice(0)) for (const s of fr) calls.push(s); }
  return { regs, calls: SidRecord.reduce(regs, calls) };
}

const made = EFFECTS.map(([name, scene, from, to]) => {
  const r = record(scene, from, to);
  return { name, scene, from, to, regs: r.regs, calls: SidRecord.encode(r.calls) };
});
const text = '/* amc-sounds */\n' +
  '// The SID\'s writes of each sound effect on How it works (sound), recorded from the port in its scenes:\n' +
  '// made by test_sounds.js (node games/c64/attack-of-the-mutant-camels/test_sounds.js --write), which\n' +
  '// says how. Each: the button\'s name, the scene and its window of frames, the 25 registers $D400-$D418\n' +
  '// as the window starts, and the writes of each twelfth of a frame (kit/c64/sid_record.js, encode).\n' +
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
