#!/usr/bin/env node
// Hold the page's tune player against the game. how-it-works.html's pp-music block (createDriver)
// runs the game's own tune players on the kit's 6502 at the pace the game calls them. The game
// itself runs on kit/c64/machine.js: from the start to the attract mode (the title tune), into a
// game whose pigeon flies down onto the road until its lives are gone (the death march, for each
// life lost and for the GAME OVER wait), and, with the main loop repaired to call the in-game tune
// (test/lockstep.js, repair), through the first 1,500 passes of a game. Each must write the same
// values to the same SID registers in the same order as the routines that play the tune do on the
// machine (start_title_tune, play_tune_step, ingame_tune), and the title tune, a lost life's tune
// and the GAME OVER wait's must take as long as the machine's, to 2 % (the page calls the player
// at a fixed pace, the median of the game's; the game's own pace moves with the work its loop
// does). It also plays the twelve notes no code plays and discoveries.html's falling sparrow, and
// checks each sounds the bytes it is built from. It exits 1 on any difference.
//   node games/c64/potty-pigeon/test_music.js [page.html]
const path = require('path'), ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const kit = require(path.join(ROOT, 'kit/cpu/cpu6502.js'));
const lib = require('./port/test/lib.js');
const { repair } = require('./port/test/lockstep.js');
const g = game(__dirname), page = process.argv[2] ? path.resolve(process.argv[2]) : 'how-it-works.html';
const { createDriver } = g.run(page, 'pp-music', 'createDriver');
const { FRAME } = lib;
let bad = 0;
const fail = (...w) => { bad++; console.log('DIFFERS', ...w); };

// The routines whose writes to the SID are the tunes'
const TUNE_CODE = [[0x606E, 0x609C], [0xCC67, 0xCD06], [0xCF29, 0xCFCE]];
// A machine whose tune writes are kept, [cycle, register, value], in w
function machine(repaired) {
  const m = lib.boot(), w = [];
  if (repaired) repair(m.ram);
  const ioWrite = m.ioWrite;
  m.ioWrite = function (a, v) {
    const pc = this.cpu.pc;
    if (a >= 0xD400 && a <= 0xD418 && !this.cpu.lookahead && TUNE_CODE.some(([lo, hi]) => pc >= lo && pc <= hi)) w.push([this.cpu.cycles, a - 0xD400, v]);
    return ioWrite.call(this, a, v);
  };
  return { m, w };
}
// Run the machine a frame at a time, with the stick as joy(frame) sets it, until done() is true
function runUntil(m, done, joy = () => 0x1F, max = 60000) {
  for (let f = 0; f < max; f++) { m.joy = joy(f); m.runCycles(FRAME); if (done()) return f; }
  throw new Error('test_music: the machine never got there');
}
// The driver's writes for tune t, [cycle, register, value], until it stops (or for frames)
function driver(t, frames = Infinity) {
  const d = createDriver({ mem: g.listing().ram }, kit), out = [];
  d.init(t);
  for (let f = 0; f < frames && d.playing(); f++) {
    d.play();
    for (let i = 0; i < d.writes.length; i += 2) out.push([f * FRAME + d.times[i >> 1], d.writes[i], d.writes[i + 1]]);
  }
  if (frames === Infinity && d.playing()) fail('tune', t, 'never ends');
  return out.slice(3);                       // what the game has set by then: the volume and the pulse widths
}
const hx = (x) => x.toString(16).padStart(2, '0');
function compare(what, game, page, timed) {
  const a = game.map(([, r, v]) => hx(r) + '=' + hx(v)), b = page.map(([, r, v]) => hx(r) + '=' + hx(v));
  const n = Math.min(a.length, b.length);
  let i = 0;
  while (i < n && a[i] === b[i]) i++;
  if (i < n || a.length !== b.length) fail(what + ': write ' + i + ' of ' + a.length + ' on the game, ' + b.length + ' on the page: ' + a.slice(i, i + 4).join(' ') + ' | ' + b.slice(i, i + 4).join(' '));
  if (timed && a.length > 1 && b.length > 1) {
    const tg = game[game.length - 1][0] - game[0][0], tp = page[page.length - 1][0] - page[0][0];
    const off = tp / tg - 1;
    if (Math.abs(off) > 0.02) fail(what + ': lasts ' + (100 * off).toFixed(1) + ' % longer on the page than on the game');
    else console.log(what + ': ' + a.length + ' writes the same; lasts ' + (tp / FRAME).toFixed(0) + ' frames on the page, ' + (tg / FRAME).toFixed(0) + ' on the game');
  } else if (!bad) console.log(what + ': ' + a.length + ' writes the same');
}

// 1. The title tune: from the start to the attract mode ($609D)
{
  const { m, w } = machine(false);
  let attract = -1;
  m.hooks[0x609D] = () => { if (!m.depth && attract < 0) attract = w.length; return false; };
  runUntil(m, () => attract >= 0);
  compare('the title tune', w.slice(0, attract), driver(0), true);
}
// 2. The death march: a game started with fire in the attract mode, the stick then held down, so
// the pigeon flies onto the road; the writes from each start_death_tune ($CC3F) to restart_level
// ($CD47), or on the last life to game_over_end ($CEBF), where the wait ends with the tune
{
  const { m, w } = machine(false);
  const deaths = [];
  let mark = -1, over = false, inPlay = false;
  m.hooks[0xCC3F] = () => { if (!m.depth) mark = w.length; return false; };
  m.hooks[0xCD47] = () => { if (!m.depth && mark >= 0) { deaths.push(w.slice(mark)); mark = -1; } return false; };
  m.hooks[0xCEBF] = () => { if (!m.depth && mark >= 0) { deaths.push(w.slice(mark)); mark = -1; over = true; } return false; };
  m.hooks[0xC000] = () => { if (!m.depth) inPlay = true; return false; };
  runUntil(m, () => over, (f) => 0x1F & ~(inPlay ? 2 : (f % 60 < 5 ? 16 : 0)));
  const life = driver(1), end = driver(2);
  deaths.slice(0, -1).forEach((d, i) => compare('a life lost (' + (i + 1) + ')', d, life, true));
  compare('the GAME OVER wait', deaths[deaths.length - 1], end, true);
}
// 3. The in-game tune: the repaired game, started with fire, left alone for 1,500 passes
{
  const { m, w } = machine(true);
  let calls = 0, from = -1, to = -1;
  m.hooks[0xCF29] = () => {
    if (m.depth) return false;
    if (calls === 0) from = w.length;
    if (calls === 1500) to = w.length;
    calls++; return false;
  };
  m.hooks[0xCC3F] = () => { if (!m.depth) throw new Error('test_music: the pigeon died before 1,500 passes'); return false; };
  runUntil(m, () => to >= 0, (f) => 0x1F & ~(calls ? 0 : (f % 60 < 5 ? 16 : 0)));
  compare('the in-game tune, 1,500 passes', w.slice(from, to), driver(3, 1500), false);
}
// 4. The twelve notes no code plays ($90B3): voice 3's high frequency bytes, in order, are the
// notes' own, and the tune stops at their end mark
{
  const d = createDriver({ mem: g.listing().ram }, kit), hi = [];
  d.init(4);
  for (let f = 0; f < 2000 && d.playing(); f++) { d.play(); for (let i = 0; i < d.writes.length; i += 2) if (d.writes[i] === 0x0F) hi.push(d.writes[i + 1]); }
  const want = [0x10, 0x0D, 0x0F, 0x0D, 0x0F, 0x0D, 0x0F, 0x0D, 0x0F, 0x0D, 0x00, 0x15, 0x00, 0x15, 0x00];
  if (d.playing()) fail('the twelve notes never end');
  else if (hi.join() !== want.join()) fail('the twelve notes: voice 3 plays ' + hi.map(hx).join(' ') + ', the bytes hold ' + want.map(hx).join(' '));
  else console.log('the twelve notes and two rests: voice 3 plays them as the bytes hold them');
}
// 5. discoveries.html's falling sparrow (pp-fall): for each set of stack bytes, voice 3's high
// frequency takes each of the six bytes in turn, $013B-$013F as the bird falls and $012C as it lands
{
  const fall = g.run('discoveries.html', 'pp-fall', 'createDriver').createDriver;
  const STACKS = [[0xFF, 0xFF, 0xFF, 0x00, 0x00, 0xFF], [0x00, 0x2F, 0x04, 0x00, 0x22, 0xFF], [0xCE, 0x05, 0xC0, 0x5E, 0x60, 0x5E]];
  STACKS.forEach((st, t) => {
    const d = fall({ mem: g.listing().ram, stacks: STACKS }, kit), hi = [];
    d.init(t);
    for (let f = 0; f < 400 && d.playing(); f++) { d.play(); for (let i = 0; i < d.writes.length; i += 2) if (d.writes[i] === 0x0F) hi.push(d.writes[i + 1]); }
    if (hi.join() !== st.join()) fail('the falling sparrow ' + t + ': voice 3 plays ' + hi.map(hx).join(' ') + ', the stack holds ' + st.map(hx).join(' '));
  });
  if (!bad) console.log('the falling sparrow: each of the three falls plays its six stack bytes in turn');
}
if (bad) { console.log(bad + ' difference(s)'); process.exit(1); }
console.log('test_music: every tune the same on the page as on the game');
