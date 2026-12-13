'use strict';
// The Play page's machine (page/runtime.js) in node, from the hand-over: the manual's word typed
// (read from bank 7's pointer at $C176, as the page's hint reads it), A for the action game, then a
// seeded player on the Sinclair stick's keys. Run on the machine as the page carries it
// (scripts/pack-data.js: the code blanked, the ROM's excerpt) beside the same machine whole, the
// two must stay the same, byte for byte, frame by frame: a byte of code the page left out that
// the port reads shows there. Prints how long the passes of play take.
//   node page.js [frames] [seed]
const fs = require('fs'), path = require('path');
const { loadPort } = require('./port.js');
const lib = require('./lib.js');
const { ACTIONS } = require('./sessions.js');
loadPort();
require('../page/runtime.js');
const { pack } = require('../scripts/pack-data.js');

const COST = path.join(__dirname, '..', 'cost.json');
const cost = fs.existsSync(COST) ? JSON.parse(fs.readFileSync(COST, 'utf8')) : { seg: {}, call: {} };

// the word the manual's question asks for: bank 7's pointer at $C176 names its letters
function word(rt) {
  const b7 = rt.mem.bank(7), p = b7[0x176] | b7[0x177] << 8;
  let w = '';
  for (let a = p; a >= 0xC000 && a < 0x10000 && b7[a - 0xC000]; a++) w += String.fromCharCode(b7[a - 0xC000]);
  return w;
}
// The input for frame f: [keys]; the plan is made once the question is up (frame 200)
function script(seed) {
  const rnd = lib.makeRnd(seed);
  let plan = null, i = 0, left = 0, keys = [];
  return (f, rt) => {
    if (f < 200) return [];
    if (!plan) {
      plan = [];
      for (const ch of word(rt)) plan.push([[ch === ' ' ? 'SPACE' : ch], 6], [[], 10]);
      plan.push([['ENTER'], 6], [[], 300], [['A'], 10], [[], 30]);
    }
    if (left > 0) { left--; return keys; }
    if (i < plan.length) { [keys, left] = plan[i++]; left--; return keys; }
    // play: an action of the stick's keys held for 5 to 40 frames
    let x = rnd(ACTIONS.reduce((s, a) => s + a[1], 0));
    for (const [k, w] of ACTIONS) { if (x < w) { keys = k; break; } x -= w; }
    left = 5 + rnd(36) - 1;
    return keys;
  };
}

function run(frames, seed, o = {}) {
  const data = pack({ whole: !!o.whole }).state;
  const rt = globalThis.CCPage.create({ data, cost });
  const input = script(seed);
  const passes = [];
  let last = null;
  const main = rt.P.main_loop;
  rt.P.main_loop = function* (...a) { return yield* main.apply(this, a); };
  for (let f = 0; f < frames; f++) {
    rt.input.keys = new Set(input(f, rt));
    const fr = rt.runFrame();
    if (o.each) o.each(f, rt, fr);
  }
  return rt;
}

if (require.main === module) {
  const frames = +(process.argv[2] || 1500), seed = +(process.argv[3] || 1);
  const t0 = Date.now();
  // the passes of play: the frames between the main loop's starts
  const starts = [];
  const a = [], b = [];
  const ra = run(frames, seed, { each: (f, rt, fr) => { a.push(fr); } });
  const ta = Date.now() - t0;
  const rb = run(frames, seed, { whole: true, each: (f, rt, fr) => { b.push(fr); } });
  let bad = -1;
  for (let f = 0; f < frames && bad < 0; f++) {
    const x = a[f], y = b[f];
    if (!x || !y) continue;
    for (let i = 0; i < 6912; i++) if (x.screen[i] !== y.screen[i]) { bad = f; break; }
  }
  // the banks at the end, the code's bytes left out
  const blank = pack().blank;
  const diffs = [];
  for (let n = 0; n < 8; n++) {
    const p = ra.mem.bank(n), q = rb.mem.bank(n);
    for (let i = 0; i < 0x4000; i++) if (p[i] !== q[i] && !blank[n][i]) diffs.push(n + ':' + (0xC000 + i).toString(16));
  }
  console.log('blanked beside whole: ' + (bad < 0 ? 'the same ' + frames + ' frames' : 'the screens differ from frame ' + bad) +
    ', ' + diffs.length + ' bytes of data differ at the end' + (diffs.length ? ' (' + diffs.slice(0, 12).join(' ') + ')' : ''));
  console.log(frames + ' frames in ' + ta + ' ms; at the end the screen number is ' + ra.M[0xB755] + ', the clock ' + ra.t);
  process.exitCode = bad < 0 && !diffs.length ? 0 : 1;
}
module.exports = { run, script, word };
