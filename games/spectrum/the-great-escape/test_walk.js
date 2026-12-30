'use strict';
// How it works' day of the hero left alone, held to the game. The page carries a recording of a
// whole day (<script id="tg-day">) and draws its moments with port/page/walk.js. Here:
// - the Play page's port runs from the loader's hand-over with the controls left alone, and its
//   second day, from tick 0 to tick 139, 64 passes of the main loop to a tick, must be the
//   recording: the window's place, everyone in the eight slots, and the changes to the rooms;
// - every fourth pass that day, the page's window (tgScene) must be the screen's, 184 by 128
//   pixels, once the pass has copied it there;
// - the window is white all day outdoors and in, and cyan in the hut from tick 100.
//   node games/spectrum/the-great-escape/test_walk.js [--write]   (--write records the day again)
const path = require('path'), fs = require('fs');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const { playPage, encode } = require('./port/test/play-page.js');
const { carry, RANGES_HOW } = require('./tg_data.js');
const g = game(__dirname), PAGE = 'how-it-works.html';
globalThis.atob = globalThis.atob || (s => Buffer.from(s, 'base64').toString('binary'));
g.sameBlock('tg-map'); g.sameBlock('tg-sprites'); g.sameBlock('port/page/walk.js');
const M = carry(g, PAGE, RANGES_HOW, process.argv.includes('--write'));
Object.assign(globalThis, g.run(PAGE, 'tg-map', 'tgWindow', 'tgRoom'), g.run(PAGE, 'tg-sprites', 'tgFrame', 'tgPixels'));
const { tgPlay, tgScene, TG_SETS } = g.run(PAGE, 'port/page/walk.js', 'tgPlay', 'tgScene', 'TG_SETS');

let fails = 0;
const fail = w => { if (fails++ < 10) console.log('FAIL ' + w); };
const passes = [], screens = [];
let day = 0, last = -1, rooms = null;
const word = (m, a) => m[a] | m[a + 1] << 8;
const pp = playPage(g, { at(cp, m) {
  if (cp === 0x9DAB) {                             // about to draw the people
    const t = m[0xA13D];
    if (t < last) day++;
    last = t;
    if (day !== 1) return;
    const n = passes.length;
    if (t !== n >> 6) fail(`pass ${n} of the day is at tick ${t}`);
    if (m[0xAB6A] !== (t >= 100 ? 5 : 7)) fail(`the window at tick ${t} is coloured ${m[0xAB6A]}`);
    const people = [];
    for (let s = 0x8000; s < 0x8100; s += 0x20) people.push(m[s + 7] & 0x80 ? { set: word(m, s + 0x15), frame: m[s + 0x17], x: word(m, s + 0x0F), y: word(m, s + 0x11), h: word(m, s + 0x13) } : null);
    const now = m.slice(0x6B85, 0x7612), poke = [];
    for (let i = 0; rooms && i < now.length; i++) if (now[i] !== rooms[i]) poke.push([0x6B85 + i, now[i]]);
    rooms = now;
    passes.push({ room: m[0x68A0], wx: m[0x81BB], wy: m[0x81BC], half: m[0xA7C8] ? 1 : 0, lines: (m[0xA7C7] / 24) | 0, people, poke });
  }
  if (cp === 0x9DB1 && day === 1 && passes.length % 4 === 1) screens[passes.length - 1] = m.slice(0x4000, 0x5800);
} });
while (day < 2) pp.run(100);

const RE = /(<script type="application\/json" id="tg-day">)([\s\S]*?)(<\/script>)/;
const want = encode(passes, TG_SETS), html = g.read(PAGE);
if (process.argv.includes('--write')) fs.writeFileSync(path.join(__dirname, PAGE), html.replace(RE, (_, a, b, c) => a + JSON.stringify(want) + c));
else if (JSON.parse(html.match(RE)[2]) !== want) fail('the day the page carries is not the one the port plays (run the test with --write)');

const play = tgPlay(want);
if (play.length !== passes.length) fail(`${play.length} moments read back of ${passes.length}`);
const R = new Uint8Array(M);
let put = 0, drawn = 0, people = 0;
play.forEach((s, i) => {
  const p = passes[i];
  for (const k of ['room', 'wx', 'wy', 'half', 'lines']) if (s[k] !== p[k]) fail(`pass ${i}: ${k} ${s[k]} for ${p[k]}`);
  if (JSON.stringify(s.people) !== JSON.stringify(p.people)) fail(`pass ${i}: the people differ`);
  for (; put < s.pokes; put++) R[play.poke[put][0]] = play.poke[put][1];
  if (!screens[i]) return;
  const got = tgScene(R, s), scr = screens[i];
  let d = 0;
  for (let y = 0; y < 128; y++) for (let x = 0; x < 184; x++) {
    const X = x + 56, Y = y + 16;
    if (got[y * 184 + x] !== ((scr[(Y & 0xC0) << 5 | (Y & 7) << 8 | (Y & 0x38) << 2 | X >> 3] >> (7 - (X & 7))) & 1)) d++;
  }
  if (d) fail(`pass ${i}, tick ${i >> 6}, room ${s.room}: ${d} pixels differ from the screen`);
  drawn++; people += s.people.filter(Boolean).length;
});
if (passes.length !== 8960) fail(`the day has ${passes.length} passes`);
console.log(`a day of ${passes.length} passes in ${want.length} characters; ${drawn} windows drawn, ${people} people in them`);
console.log(fails ? 'FAIL: ' + fails : 'ok');
process.exitCode = fails ? 1 : 0;
