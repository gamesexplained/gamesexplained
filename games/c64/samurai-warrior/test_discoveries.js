'use strict';
// The finds on discoveries.html, played on the kit's C64 (port/test/lib.js's machine) on the
// listing's memory from the game's own cold start, with nothing from work/:
// - #child: a new game put in area 16 and played by the test player (lib.bot, seed 42), with
//   Usagi's health kept at 5 or more as port/scripts/gen-states.js keeps it. The last hooded guard
//   falls to Usagi's sword and its script takes 5 karma ($74B4); Usagi's karma reaches 0 and he
//   hears the order to atone (event 15, his mask holding bit 3) and says message $15. Less than two
//   seconds after those words, and about three after the order, the child's script runs
//   cmd_other_exit and, in the same frame, the order to atone again ($7747); the area changes to 17
//   with no game over, and Usagi walks in area 17 with 50 karma. The child's script bytes are
//   karma_up 50, other_exit, then usagi_event $0F, the line its action table gives events 0 and 1.
// - #stream: a new game walked to the right from area 1. At the stream the karma goes from 2 to 0
//   ($69F2, 5 karma), the order to atone is given while Usagi's mask is 0, no game over follows,
//   and the game goes on to area 5.
// - #gamble: a new game put in area 7, walked to the gambler and eight ryo offered: each bet adds
//   one karma, the ryo go up or down by one, and he answers with message 5 or 6.
// - #ryo: ryo_print for 9, 19, 20, 21 and 27: the characters it leaves on the panel.
// - #disk: the sizes the page gives are the ones media.json records.
//   node games/c64/samurai-warrior/test_discoveries.js
const fs = require('fs'), path = require('path');
const lib = require('./port/test/lib.js');
const { KEY } = lib;
const page = fs.readFileSync(path.join(__dirname, 'discoveries.html'), 'utf8');
const media = JSON.parse(fs.readFileSync(path.join(__dirname, 'media.json'), 'utf8'));
let fails = 0;
const fail = (...w) => { fails++; console.log('FAIL', ...w); };
const ok = (c, ...w) => { if (!c) fail(...w); return !!c; };
const SEC = 50;   // PAL frames a second

// A new game, as port/scripts/gen-states.js starts one: GAME on the title, fire, and the first area
// changed to AREA (or left as the game picks it)
function start(area) {
  const m = lib.boot();
  let first = true;
  if (area !== undefined) m.hooks[0x3858] = () => { if (first) { m.ram[0xAC] = area; first = false; } return false; };
  m.runFrames(60); m.press(KEY.F1); m.runFrames(4); m.release(KEY.F1); m.runFrames(10);
  m.joy = 0x1F & ~16; m.runFrames(4); m.joy = 0x1F;
  return m;
}
// what happens, by frame
function watch(m, clock) {
  const ev = [];
  const at = (a, f) => { m.hooks[a] = () => { ev.push(Object.assign({ f: clock() }, f())); return false; }; };
  at(0x5130, () => ({ e: 'order', a: m.cpu.a, mask: m.ram[0x6E] }));               // usagi_event
  at(0x506F, () => ({ e: 'exit', by: m.ram[0x3F] | m.ram[0x40] << 8 }));             // cmd_other_exit
  at(0x3C97, () => ({ e: 'area', a: m.cpu.a }));                                      // area_setup
  at(0x38A8, () => ({ e: 'over' }));                                                  // game_over
  at(0x4FCD, () => ({ e: 'down', by: m.ram[0x3F] | m.ram[0x40] << 8, karma: m.ram[0xC9] })); // cmd_karma_down
  at(0x605A, () => ({ e: 'say', a: m.cpu.a & 0x7F }));                                // message_show
  return ev;
}
const bcd = v => (v >> 4) * 10 + (v & 15);
const karma = m => bcd(m.ram[0xCB]) * 10000 + bcd(m.ram[0xCA]) * 100 + bcd(m.ram[0xC9]);

// ---- #child
{
  const m = start(16), play = lib.bot(42);
  let f = 0;
  const ev = watch(m, () => f);
  for (; f < 9000 && !ev.some(e => e.e === 'area' && e.a === 17) && !ev.some(e => e.e === 'over'); f++) {
    if (m.ram[0x2714] < 5 && m.ram[0x2714] > 0) m.ram[0x2714] = 5;
    play(m); m.runFrames(1);
  }
  const exit = ev.find(e => e.e === 'exit');
  const last = exit && [...ev].reverse().find(e => e.e === 'down' && e.f < exit.f);
  const order = last && ev.find(e => e.e === 'order' && e.f === last.f);
  const words = order && ev.find(e => e.e === 'say' && e.a === 0x15 && e.f >= order.f);
  if (ok(exit && last && order && words, 'child: no guard took the last karma before the child moved the game on', JSON.stringify(ev.filter(e => e.e !== 'say').slice(-8)))) {
    ok(last.by === 0x74B5, 'child: the last karma taken by the script at ' + last.by.toString(16) + ', not the guard\'s $74B4');
    ok(order.a === 15 && (order.mask & 8), 'child: the order to atone not heard when the guard fell', JSON.stringify(order));
    ok(exit.f - words.f < 2 * SEC && exit.f - order.f < 4 * SEC, 'child: the child moved the game on ' + (exit.f - words.f) + ' frames after the words of shame');
    const again = ev.find(e => e.e === 'order' && e.f === exit.f && e.a === 15);
    const area = ev.find(e => e.e === 'area' && e.a === 17);
    ok(again, 'child: no second order to atone in the frame of cmd_other_exit');
    ok(area && area.f - exit.f <= 1, 'child: area 17 not set up straight after cmd_other_exit');
    ok(!ev.some(e => e.e === 'over'), 'child: a game over came');
    m.joy = 0x1F; m.runFrames(3 * SEC);
    ok(m.ram[0xAC] === 0xFF && (m.ram[0x62] & 0x40) && karma(m) === 50, 'child: in area 17, Usagi ' + (m.ram[0x62] & 0x40 ? 'there' : 'gone') + ' with ' + karma(m) + ' karma');
  }
  const M = m.ram, at = a => Array.from(M.subarray(a, a + 8), v => v.toString(16).padStart(2, '0')).join(' ');
  ok(at(0x7744) === '6c 50 75 78 0f 50 81 77', 'child: the script at $7744 reads ' + at(0x7744));
  ok(M[0x774C] === 0x47 && M[0x774D] === 0x77 && M[0x774E] === 0x47 && M[0x774F] === 0x77, 'child: events 0 and 1 of the children do not start at $7747');
  ok(M[0x74B4] === 0x6D && M[0x74B5] === 0x05, 'child: the guard\'s fall does not take 5 karma');
}

// ---- #stream
{
  const m = start();
  let f = 0;
  const ev = watch(m, () => f);
  for (; f < 5000 && !ev.some(e => e.e === 'area' && e.a === 5); f++) { m.joy = 0x1F & ~8; m.runFrames(1); }
  const down = ev.find(e => e.e === 'down');
  const order = down && ev.find(e => e.e === 'order' && e.f === down.f);
  if (ok(down && order, 'stream: no karma taken on the walk', JSON.stringify(ev.slice(0, 6)))) {
    ok(down.by === 0x69F3 && down.karma === 2, 'stream: karma taken by ' + down.by.toString(16) + ' from ' + down.karma);
    ok(order.a === 15 && order.mask === 0, 'stream: the order to atone given with mask ' + order.mask);
    ok(down.f > 50 * SEC && down.f < 80 * SEC, 'stream: the stream reached after ' + (down.f / SEC).toFixed(0) + ' seconds');
    ok(ev.some(e => e.e === 'area' && e.a === 5) && !ev.some(e => e.e === 'over') && !ev.some(e => e.e === 'say' && e.a === 0x15), 'stream: the game did not go on to area 5 unharmed');
  }
  ok(m.ram[0x69F2] === 0x6D && m.ram[0x69F3] === 0x05, 'stream: a step into a stream does not take 5 karma');
}

// ---- #gamble
{
  const m = start(7);
  let f = 0;
  const ev = watch(m, () => f);
  const run = n => { for (let i = 0; i < n; i++) { m.runFrames(1); f++; } };
  while (f < 3000 && !ev.some(e => e.e === 'say' && e.a === 4)) { m.joy = 0x1F & ~8; run(1); }
  m.joy = 0x1F; run(20);
  let k = karma(m), r = m.ram[0xF1], bets = 0;
  const seen = new Set();
  for (let i = 0; i < 8; i++) {
    const n = ev.length;
    m.joy = 0x1F & ~24; run(6); m.joy = 0x1F; run(200);
    const said = ev.slice(n).filter(e => e.e === 'say').map(e => e.a);
    const k2 = karma(m), r2 = m.ram[0xF1];
    if (ok(k2 === k + 1 && Math.abs(r2 - r) === 1 && said.length === 1 && said[0] === (r2 > r ? 5 : 6),
      'gamble: bet ' + i + ': karma ' + k + ' to ' + k2 + ', ryo ' + r + ' to ' + r2 + ', said ' + said)) bets++;
    seen.add(r2 > r ? 'win' : 'loss');
    k = k2; r = r2;
  }
  ok(bets === 8 && seen.size === 2, 'gamble: ' + bets + ' of 8 bets as the page says, ' + [...seen]);
  ok(/In eight bets in a row, the karma went from 2 to 10, and the ryo went up and down between 3 and 5/.test(page) && k === 10, 'gamble: the page\'s eight bets end at ' + k + ' karma');
}

// ---- #ryo
{
  const m = lib.boot();
  m.runFrames(60);
  const shown = {};
  for (const n of [9, 19, 20, 21, 27]) { m.ram[0xF1] = n; m.cpu.call(0x5FCD, {}, { maxSteps: 100000 }); shown[n] = [m.ram[0x2408], m.ram[0x2409]]; }
  const ch = c => c.charCodeAt(0) - 0x2F;   // the game's text is ASCII less $2F
  ok(shown[19][0] === ch('1') && shown[19][1] === ch('9'), 'ryo: 19 shown as ' + shown[19]);
  ok(shown[20][0] === ch('1') && shown[20][1] === ch('9') + 1, 'ryo: 20 shown as ' + shown[20]);
  ok(shown[21][1] === ch('9') + 2 && shown[27][0] === ch('1') && shown[27][1] === ch('A'), 'ryo: 21 and 27 shown as ' + shown[21] + ' and ' + shown[27]);
}

// ---- #disk: the page's sizes, from media.json
{
  const why = media.items.map(i => i.why || '').join(' ');
  for (const [page_, media_] of [['10,020 bytes', 'a file of 10,020 bytes'], ['5,995 bytes', 'a file of 5,995 bytes'], ['218 bytes', 'a file of 218 bytes'], ['211 of its bytes', '211 bytes the same']]) {
    ok(page.includes(page_) && why.includes(media_), 'disk: "' + page_ + '" on the page, "' + media_ + '" in media.json');
  }
}

if (fails) { console.log(fails + ' failed'); process.exit(1); }
console.log('ok: the child cuts short the atonement (seed 42), the stream takes the last karma unheard, eight bets of a karma point each, ryo 20 and up, the disk\'s sizes');
