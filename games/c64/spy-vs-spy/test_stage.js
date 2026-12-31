'use strict';
// The stage the demonstrations on How it works, Discoveries, Controls, Levels, Graphics and Music play
// on (port/page/stage.js), and the scenes they play (port/page/scenes.js), run in node from the
// committed listing. The port itself is held to the game's code by test_play.js; this holds what the
// pages do with it, and what they say of it:
// - the stage starts from the memory test_play.js holds to the disk, but for operands play writes over;
// - its fast picture is the site's model of the video chip's, pixel for pixel;
// - each scene comes to the end its page describes: points, seconds, who is where and holding what;
// - the recorder's moves, played back by the demonstration, give the same turns;
// - the computer's choice at a trap, for each way round and each remedy; it sets none at IQ 1;
// - each sound effect's moment starts that effect, and what it writes to the sound chip is heard on the
//   site's model of it; the leftover notes are the bass line's, and lie where
//   its last six would at four bytes a note.
//   node games/c64/spy-vs-spy/test_stage.js
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../../..'), PORT = path.join(__dirname, 'port');
globalThis.window = globalThis;
require(path.join(ROOT, 'kit/scripts/port_check.js')).game(__dirname).lib('c64');
const src = fs.readdirSync(path.join(PORT, 'src')).sort();
for (const f of ['names.js', 'core.js', ...src.filter(f => f.startsWith('g-'))]) require(path.join(PORT, 'src', f));
for (const f of ['runtime.js', 'cost.js', 'stage.js', 'scenes.js']) require(path.join(PORT, 'page', f));
const { C64, SpyStage: S, SpyScenes: X } = globalThis, { V } = SpyPort;
const lib = require('./port/test/lib.js');
const { loadListing } = require(path.join(ROOT, 'kit/c64/machine.js'));
const RAM = loadListing(path.join(__dirname, 'listing.json'));
let fails = 0;
const check = (ok, what) => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + what); };
const play = (o, most = 6000) => { const st = S.create(RAM, o); for (let f = 0; f < most && !st.data.done && !st.ended; f++) st.frame(); return st; };

{
  const a = S.start(RAM), b = lib.memory(), off = [];
  for (let i = 2; i < 0xFFFA; i++) if (a[i] !== b[i]) off.push(i);
  const code = new Uint8Array(65536);
  for (const r of JSON.parse(fs.readFileSync(path.join(__dirname, 'listing.json'), 'utf8')).records) if (r.t === 'code') code.fill(1, r.a, r.a + r.b.length);
  check(off.length <= 50 && off.every(i => code[i]), 'the stage starts from the disk\'s memory, but for ' + off.length + ' bytes of operands');
  check(require('child_process').spawnSync(process.execPath, [path.join(PORT, 'scripts/build-pages.js'), '--check']).status === 0, 'port/page/cost.js holds port/cost.json');
}
{
  let same = 0, n = 0;
  for (const o of [{ level: 3, players: 1, iq: 5, seed: 4 }, { program: 'demo' }, X.airport(1200, 300), X.lesson('trap')]) {
    const st = S.create(RAM, o);
    for (let k = 0; k < 24; k++) {
      for (let q = 0; q < 17; q++) st.frame();
      const F = st.rt.lastFrame(), p = st.picture(), r = C64.renderFrame(Object.assign({}, F, { mem: st.M.slice(), colourMem: st.rt.colour, keep: undefined, writes: F.writes.filter(w => w[2] >= 0xD000 && w[2] < 0xE000) }));
      let d = 0; for (let y = 0; y < 200; y++) for (let x = 0; x < 320; x++) if (p[y * 320 + x] !== r.px[(y + 51 - r.line0) * 384 + x + 32]) d++;
      n++; if (!d) same++;
    }
  }
  check(same >= n - 2, 'the stage\'s picture is the video chip\'s in ' + same + ' of ' + n + ' frames');
}
// ---- How it works
for (const [kind, pts, secs] of [['bomb', -80, 20], ['spring', -80, 20], ['water', -40, 30], ['gun', -40, 30], ['guard', -80, 20]]) {
  const st = play(X.trap(kind, false)), lost = st.data.clock - st.seconds(0), own = Math.round((st.frames - 20) / 100);
  check(st.score(0) === pts && Math.abs(lost - secs - own) <= 2 && st.data.done, kind + ', with empty hands: ' + st.score(0) + ' points, ' + (lost - own) + ' s');
  if (kind === 'guard') continue;
  const safe = play(X.trap(kind, true));
  check(safe.score(0) === 40 && !safe.M[V.stun] && safe.M[V.held] === 0xFF && (kind === 'bomb' || kind === 'spring' || safe.M[V.room] === 2), kind + ', with its remedy: 40 points, the remedy gone' + (safe.M[V.room] ? ', and through the door' : ''));
}
{
  for (const way of ['over', 'jab']) { const st = play(X.club(0, way)); check(st.score(0) === 80 && st.score(1) === -20, 'the club, ' + way + ': ten hits win, 80 points to 20 lost'); }
  const reach = Array.from(RAM.slice(SpyNames.club_reach, SpyNames.club_reach + 14));
  check(reach[0] === 12 && reach[1] === 9 && reach[12] === 8 && reach[13] === 6, 'the club reaches 12 and 9 at the back, 8 and 6 at the front');
  const m = play(X.meet()), M = m.M;
  check(M[V.held] === 0xFF && M[V.held + 1] === 0xFF && M[V.item_room] === 1 && M[V.item_room + 1] === 1 && M[V.item_place] < 3 && M[V.item_place + 1] < 3 && M[V.host] === 1, 'meeting: both hands empty, the briefcase and the passport in that room\'s furniture, on the monitor of the one who was there');
  const a = S.create(RAM, X.airport(9990, 1)), b = S.create(RAM, X.airport(1200, 300));
  for (const st of [a, b]) for (let f = 0; f < 900 && !st.M[V.airport]; f++) st.frame();
  const left = b.seconds(0);
  check(b.M[V.airport] && b.score(0) === 1200 + 7 * left, 'the airport: 1,200 and 7 for each of ' + left + ' seconds is ' + b.score(0));
}
// ---- Discoveries
{
  const r = f => { let s = f; return n => { s = Math.imul(s, 1103515245) + 12345 >>> 0; return (s >>> 16) % n; }; };
  let turns = 0, same = 0;
  for (const seed of [9, 12]) {
    const log = st => { const L = [[], []], g = st.P.end_of_turn; st.P.end_of_turn = function* () { const x = st.M[V.spy]; L[x].push([st.M[V.stick + x] & 31, st.M[V.across + x], st.M[V.depth + x], st.M[V.room + x], st.M[V.held + x]].join()); yield* g(); }; return L; };
    const rec = S.create(RAM, { program: 'record' }), A = log(rec), rnd = r(seed);
    for (let f = 0; f < 1800; f++) { if (f % 25 === 0) { rec.stick[0] = [1, 2, 4, 8, 16, 0, 8][rnd(7)]; rec.stick[1] = [1, 2, 4, 8, 16, 0, 4][rnd(7)]; } rec.frame(); }
    const ram = RAM.slice(); ram.set(rec.M.slice(0xC000, 0xCFF4), 0xC000);
    const back = S.create(ram, { program: 'demo' }), B = log(back); for (let f = 0; f < 1800; f++) back.frame();
    for (const x of [0, 1]) { const n = Math.min(A[x].length, B[x].length) - 2; turns += n; for (let i = 0; i < n; i++) if (A[x][i] === B[x][i]) same++; }
  }
  check(turns > 1800 && same === turns, 'the recorder: ' + same + ' of ' + turns + ' turns the same when the demonstration plays them');
  const WANT = { 'none,false': 'through', 'none,true': 'remedy', 'equal,false': 'through', 'equal,true': 'remedy', 'longer,false': 'round', 'longer,true': 'round' };
  for (const [k, want] of Object.entries(WANT)) { const [way, near] = k.split(','), st = play(X.dilemma(way, near === 'true'), 3000); check(st.data.end === want, 'the computer at a trap, ' + way + ' way round' + (near === 'true' ? ' and the umbrella near' : '') + ': ' + st.data.end); }
  const quiet = (level, iq, frames) => { const st = S.create(RAM, { level, iq, players: 1, seed: 1 }), se = st.P.score_event, n = { set: 0 }; st.P.score_event = (c, x) => { if (x === 1 && c === 1) n.set++; se(c, x); }; for (let f = 0; f < frames && !st.M[V.airport]; f++) { if (f % 500 === 0) st.M[V.idle + 1] = 0x10; st.frame(); } return n.set; };
  const [dull, clever] = [quiet(8, 1, 9000), quiet(8, 5, 9000)];
  check(dull === 0 && clever > 2, 'level 8, the white spy still: ' + dull + ' traps set at IQ 1, ' + clever + ' at IQ 5');
  const stay = play(X.timebomb(true)), go = play(X.timebomb(false));
  check(stay.score(0) === -80 && go.score(0) === 0 && go.M[V.room] === 0 && !go.M[V.fuse], 'the time bomb: 80 points for the spy who stays, and nothing in the room of the one who left');
  const map = play(X.lookAtMap()); check(map.score(1) === -70 && !map.M[V.on_map + 1], 'the computer looks at the map: 70 points');
  check(play(X.limit(10)).data.got === 4 && play(X.limit(11)).data.got === 0xFF, 'level 1: with 10 traps set the trapulator gives a bomb, with 11 it refuses');
}
// ---- Levels
{
  const o = X.hide(5); let hid = 0, won = 0, back = 0;
  o.each = st => { const { M } = st; if (st.frames % 500 === 0) M[V.idle + 1] = 0x10; if (M[V.held + 1] === 0xFF && M[V.room + 1] === 1) hid = 1; if (hid && M[V.stun]) won = 1; if (won && M[V.held + 1] === 0x0A) back = 1; if (M[V.airport]) st.data.done = true; };
  const st = play(o); check(hid && won && back && st.M[V.airport] && st.score(1) > 0, 'the computer hides the briefcase, wins the fight, fetches it and leaves by the airport');
  const e = S.create(RAM, { level: 6, seed: 2 }), before = e.M.slice(); let seen = 0;
  for (let r = 0; r < 36; r++) { const p = S.roomPicture(e, r); if (new Set(p).size >= 4) seen++; }
  let off = 0; for (let i = 0; i < 0x10000; i++) if (e.M[i] !== before[i]) off++;
  check(seen === 36 && off === 0, 'all 36 rooms of level 6 drawn, and the scene\'s memory as it was');
}
{
  const share = [];
  let kept = true;
  for (let level = 1; level <= 8; level++) { const roll = S.roller(S.create(RAM, { level, seed: level })); let first = 0; for (let i = 0; i < 1000; i++) { const it = roll(); if (it.some((r, k) => k && r <= it[k - 1])) kept = false; if (!it[0]) first++; } share.push(first / 10); }
  check(kept && share[0] > 78 && share[0] < 88 && share[7] < 25, 'in 8,000 embassies the five things lie in the order of the rooms, the briefcase in the first room in ' + share.map(v => v.toFixed(0)).join(', ') + ' in 100, by level');
}
// ---- Controls and Music
{
  const L = { walk: st => true, door: st => st.M[V.room] === 2, search: st => st.data.key, trap: st => st.M[V.traps] === 1 && st.score(0) === 30, bomb: st => st.M[V.room] === 2 && st.M[V.fuse] > 0, club: st => st.M[V.hits + 1] >= 4 };
  for (const [k, f] of Object.entries(L)) { const o = X.lesson(k); o.each = st => { if (st.M[V.held] === 0x0D) st.data.key = true; }; const st = play(o); check(st.data.done && f(st), 'the lesson "' + k + '" does what it says'); }
  const missed = [];
  for (let n = 1; n <= 19; n++) {
    if (n === 5) continue;
    const st = S.create(RAM, X.moment(n)), { M, P } = st, g = P.play_sfx; let got = 0;
    P.play_sfx = () => { const x = M[V.irq_half], a = M[V.sfx + x]; g(); if (a === n && !M[V.sfx + x] && M[V.sfx_gate]) got = got || st.frames; };
    for (let f = 0; f < 900 && !got; f++) st.frame();
    if (!got) missed.push(n);
  }
  // a scene's sound as the page hands it over, a list of writes for every two raster lines, on the site's model
  require(path.join(ROOT, 'site/lib/sid.js'));
  const E = globalThis.C64Sid.engine(), FRAME = 263 * 65, SLICE = FRAME / 131, loud = [];
  for (const [n, silent] of [[8], [6], [18], [8, true]]) {
    const st = S.create(RAM, X.moment(n)), slices = [];
    st.M[0x263] = 1; st.P.io.sidWrite(0x0B, 0); st.P.io.sidWrite(0x12, 0);
    const from = st.rt.shown + 1;
    st.rt.onSid((r, v, t) => { const i = Math.max(0, Math.floor((t / FRAME - from) * 131)); (slices[i] = slices[i] || []).push(r, v); });
    for (let f = 0; f < 220; f++) st.frame();
    const calls = Array.from({ length: 220 * 131 }, (_, i) => (silent ? [] : slices[i] || [])); calls[0] = Array.from({ length: 25 }, (_, r) => [r, r === 24 ? 15 : 0]).flat().concat(calls[0]);
    const p = E.createPlayer(E.createLive({ most: calls.length + 1 }), 48000, { ntsc: true, period: SLICE, gain: 0.5 });
    p.command({ cmd: 'start', tune: { frames: calls } });
    const out = new Float32Array(48000 * 3.4 | 0); p.render(out, out.length, 0, null);
    let top = 0; for (const v of out.subarray(4800)) top = Math.max(top, Math.abs(v)); loud.push(top);
  }
  check(loud[0] > 0.02 && loud[1] > 0.02 && loud[2] > 0.02 && loud[3] < 0.005, 'the bomb, the flash within reach and the tick are heard, at peaks of ' + loud.slice(0, 3).map(v => v.toFixed(2)).join(', ') + ' against ' + loud[3].toFixed(3) + ' with nothing written');
  check(!missed.length, 'each effect\'s moment starts it within 900 frames' + (missed.length ? ', but not ' + missed.join() : ''));
  const bass = 0x245A, six = [23, 24, 25, 26, 27, 28];
  check(six.every(i => RAM[bass + 3 * i] === RAM[bass + 4 * i] && RAM[bass + 4 * i + 2] === 0 && RAM[bass + 4 * i + 3] === 0), 'the bass\'s last six notes lie again where they would at four bytes a note');
}
console.log(fails ? 'FAIL: ' + fails : 'ok');
process.exitCode = fails ? 1 : 0;
