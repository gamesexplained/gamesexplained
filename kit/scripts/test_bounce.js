'use strict';
// Test of the bouncing ball a music player can show in place of its piano roll (site/lib/bounce.js,
// C64Sid.mount's bounce option). The ball is only worth watching if it lands on each note as the
// note sounds and shows how the pitch moves between, so the checks are on its path and on the
// notes it takes, without drawing anything:
// - at each note's tick the ball is on that note: on the sheet (height 0), at the note's place
//   across the lane, and the note it last landed on is that one;
// - between two notes a short way apart it is in the air;
// - while a note sounds it rides the voice's line on the sheet, following a bend, however quiet
//   the note and however far the line strays from it; once the sound ends it rises;
// - through a wait long enough to carry a resting ball out of the picture, before the first note
//   and after the last, it floats and keeps pace with the music;
// - a step in the line to a pitch that holds is a note; a pitch held for a tick or two and a
//   slide are not;
// - it never jumps: sampled every tenth of a tick, no step in place, height or time is large;
// - its glow follows the voice's loudness: rising as a voice fades in, held through a short
//   gap, gone in a long rest, and full for a voice with no levels;
// - voices with no notes get no lane;
// - a step in pitch is a note when held for the same time at any rate the voice is read at;
// - NoteBounce.voice, for a chip with no gate, starts a note where the voice comes on, gets
//   louder or is restarted;
// - a loop goes on for ever: at any tick, however late, the ball is where it is at the same
//   place in the first repeat, landing on each note of the repeat, and a voice held on one note
//   with a line that never settles is ridden all the way;
// - the empty sheet asks for a tune, or says what the page gave as its message (a player of
//   sound effects asks for an effect);
// - the camera follows the ball through a tune, and holds still over a short sound of one note
//   a voice (a sound effect's slide), which would otherwise hold the ball in one place on the
//   screen, with no next note to hop to.
// - each voice's name is painted once on the sheet, whole on the canvas, at a phone's shape and a
//   desktop's: a reader who cannot tell the colours apart has nothing else to go by;
// - tags on a piano roll keep clear of each other and stay on the canvas.
//   node kit/scripts/test_bounce.js
const path = require('path');
const ROOT = path.resolve(__dirname, '..', '..');

// create() wants a canvas and makes canvases of its own; none of it is drawn on here
const ctx = new Proxy({}, { get: (o, k) => k in o ? o[k] : () => ctx, set: (o, k, v) => { o[k] = v; return true; } });
const stub = () => ({ width: 0, height: 0, clientWidth: 0, clientHeight: 0, getContext: () => ctx });
globalThis.document = { createElement: stub };
require(path.join(ROOT, 'site', 'lib', 'bounce.js'));
const { NoteBounce } = globalThis;

let fails = 0;
const check = (ok, what) => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + what); };

// 50 ticks a second. Voice 1: notes 6 ticks apart, one 15 apart, a wait of 200 ticks, then 3
// ticks apart. Each sounds until the next, but for note 4, which bends up from tick 48 and is
// silent from tick 60, and the last, silent from tick 280. Note 3 has a vibrato too small to be
// a note of its own.
const RATE = 50, LEN = 400;
const ticks = [10, 16, 22, 37, 43, 243, 246, 249, 252, 258];
const pitches = [40, 47, 43, 52, 40, 45, 59, 38, 44, 50];
const line1 = new Float32Array(LEN).fill(NaN), level1 = new Float32Array(LEN);
ticks.forEach((t, i) => {
  const end = i === 4 ? 60 : i === 9 ? 280 : ticks[i + 1];
  for (let k = t; k < end; k++) {
    let p = pitches[i];
    if (i === 3) p += 0.3 * Math.sin(2 * Math.PI * (k - t) / 6);
    if (i === 4 && k >= 48) p += 3 * (k - 47) / 12;
    line1[k] = p; level1[k] = 0.8;
  }
});
const bend = (k) => k < 48 ? 40 : 40 + 3 * (k - 47) / 12;
// Voice 2: one note at tick 100 on 50, which steps to 55 at tick 120 and holds, with a pitch held
// for one tick at 130 and one held for two at 137, then slides to 58 from tick 140.
const line2 = new Float32Array(LEN).fill(NaN);
for (let k = 100; k < 160; k++) {
  line2[k] = k < 120 ? 50 : k === 130 ? 60 : k === 137 || k === 138 ? 57 : k < 140 ? 55 : Math.min(58, 55 + 0.3 * (k - 139));
}

const view = NoteBounce.create(stub());
view.score({ rate: RATE, voices: [
  { notes: [] },
  { notes: ticks.map((t, i) => ({ t, n: pitches[i] })), line: line1, level: level1 },
  { notes: [{ t: 100, n: 50 }], line: line2 },
  null] });
check(view.ballAt(0, 20) === null && view.ballAt(3, 20) === null && view.ballAt(1, 20) !== null && view.ballAt(2, 120) !== null,
  'a voice with no notes has no lane, and one with notes has its ball');

const lo = Math.min(...pitches) - 1, hi = Math.max(...pitches) + 1;
const place = (n) => (n - lo) / (hi - lo) - 0.5;
let landed = true;
ticks.forEach((t, i) => {
  const b = view.ballAt(1, t);
  const ok = b.i === i && Math.abs(b.y) < 1e-9 && Math.abs(b.lat - place(pitches[i])) < 1e-9 && Math.abs(b.at - t) < 1e-6;
  if (!ok) console.log(`  note ${i} at tick ${t}: ${JSON.stringify(b)}`);
  landed = landed && ok;
});
check(landed, 'the ball is on each note, at its place across the lane, at the tick it starts');

check([[10, 16], [16, 22], [22, 37], [246, 249], [249, 252]].every(([a, b]) => view.ballAt(1, (a + b) / 2).y > 0.02),
  'between notes a short way apart it is in the air');

// riding: the average of the line over the last 0.12 s, which on a straight bend is its middle
const r47 = view.ballAt(1, 47), r58 = view.ballAt(1, 58);
check(r47.y === 0 && r58.y === 0 && Math.abs(r47.lat - place(40)) < 1e-6 && Math.abs(r58.lat - place(bend(55))) < 0.005 &&
  r58.i === 4 && Math.abs(r58.at - 58) < 1e-6,
  `while the note sounds it rides the line, following the bend (at tick 58 ${r58.lat.toFixed(4)} across, the bend ${place(bend(55)).toFixed(4)})`);
const up = view.ballAt(1, 75);
check(up.y > 0.2 && Math.abs(up.lat - view.ballAt(1, 60).lat) < 1e-6, 'once the sound ends it rises, where the line left it');

const mid = view.ballAt(1, 140), lateMid = view.ballAt(1, 160);
check(mid.y > 0.3 && Math.abs(mid.at - 140) < 1e-6 && Math.abs(lateMid.at - 160) < 1e-6 && mid.i === 4,
  'through the wait of 200 ticks it floats, keeping pace with the music');
check(view.ballAt(1, 0).y > 0.1 && view.ballAt(1, 0).i === -1 && view.ballAt(1, 400).y > 0.3 && view.ballAt(1, 400).i === 9,
  'before the first note and long after the last it floats');

const found = JSON.stringify(view.notesOf(2));
check(found === JSON.stringify([{ t: 100, n: 50 }, { t: 120, n: 55 }]),
  `a step to a pitch that holds is a note, and pitches held one or two ticks and a slide are not: ${found}`);
const s120 = view.ballAt(2, 120);
check(s120.i === 1 && s120.y === 0, 'the ball lands on the note the step makes');

let worst = { lat: 0, y: 0, at: 0 }, prev = null;
for (let t = 0; t <= 300; t += 0.1) {
  const b = view.ballAt(1, t);
  if (prev) {
    worst.lat = Math.max(worst.lat, Math.abs(b.lat - prev.lat));
    worst.y = Math.max(worst.y, Math.abs(b.y - prev.y));
    worst.at = Math.max(worst.at, Math.abs(b.at - prev.at - 0.1));
  }
  prev = b;
}
check(worst.lat < 0.1 && worst.y < 0.1 && worst.at < 0.5,
  `it never jumps: largest steps in a tenth of a tick ${worst.lat.toFixed(3)} across, ${worst.y.toFixed(3)} up, ${worst.at.toFixed(2)} ticks along`);

// One note whose sound fades in from almost nothing and sweeps up again and again over far more
// than the note's own range, as a siren does: the ball rides it all the way, across the lane.
// It is silent for its first 10 ticks, as under a slow attack.
const sweep = new Float32Array(300).fill(NaN), fade = new Float32Array(300);
for (let k = 11; k < 300; k++) { sweep[k] = 40 + (k * 0.8) % 50; fade[k] = k / 300; }
const siren = NoteBounce.create(stub());
siren.score({ rate: RATE, voices: [{ notes: [{ t: 1, n: 40.8 }], line: sweep, level: fade }] });
const ridden = [];
for (let t = 20; t < 290; t++) ridden.push(siren.ballAt(0, t));
const across = Math.max(...ridden.map((b) => b.lat)) - Math.min(...ridden.map((b) => b.lat));
check(ridden.every((b) => b.y === 0) && across > 0.75,
  `a slow, quiet start and a sweep far beyond the note keep the ball on the sheet, riding across the lane (${across.toFixed(2)} of it)`);

// The glow: the siren fades in, so its loudness rises with it; voice 1's note 4 falls silent at
// tick 60, two ticks of quiet keep most of its glow and the long rest after puts it out; voice 2
// gives no levels, so it glows in full.
const f100 = siren.ballAt(0, 100).loud, f250 = siren.ballAt(0, 250).loud;
check(Math.abs(f100 - 100 / 300) < 0.01 && Math.abs(f250 - 250 / 300) < 0.01,
  `the glow rises as the voice fades in (${f100.toFixed(2)} at tick 100, ${f250.toFixed(2)} at tick 250)`);
const g62 = view.ballAt(1, 62).loud, g140 = view.ballAt(1, 140).loud;
check(g62 > 0.5 && g62 < 0.8 && g140 < 0.01 && view.ballAt(2, 120).loud === 1,
  `the glow holds through a short gap (${g62.toFixed(2)}), is gone in a long rest (${g140.toFixed(3)}), and is full with no levels`);

view.score(null);
check(view.ballAt(1, 20) === null, 'score(null) clears the view');

// The same line read 50 and 100 times a second gives the same notes: a step to a pitch held for
// 0.2 s is a note, one held for 0.04 s is not (at 100 a second, four ticks).
function stepsAt(rate) {
  const n = Math.round(1.2 * rate), line = new Float32Array(n).fill(NaN);
  const at = (s) => Math.round(s * rate);
  for (let k = at(0.1); k < n; k++) line[k] = 40;
  for (let k = at(0.4); k < at(0.6); k++) line[k] = 45;
  for (let k = at(0.8); k < at(0.84); k++) line[k] = 47;
  const v = NoteBounce.create(stub());
  v.score({ rate, voices: [{ notes: [{ t: at(0.1), n: 40 }], line }] });
  return v.notesOf(0).map((e) => `${(e.t / rate).toFixed(2)}:${e.n}`).join(' ');
}
const s50 = stepsAt(50), s100 = stepsAt(100);
check(s50 === s100 && s50 === '0.10:40 0.40:45 0.60:40 0.84:40',
  `a pitch held long enough to be a note is held for the same time at any rate (50 a second: ${s50}; 100: ${s100})`);

// NoteBounce.voice, for a chip with no gate: a note where the voice comes on, gets louder by a
// fifth of full or more, or the chip restarts it; none for a smaller rise or a noise, which has
// no pitch and no line.
{
  const N = 24, hz = new Float32Array(N), lv = new Float32Array(N), start = new Uint8Array(N);
  for (let k = 2; k < N; k++) { hz[k] = 440; lv[k] = 1; }
  lv[5] = 0.5; lv[6] = 0.6; lv[7] = 0.6;              // a fall, and a rise of a tenth: no note
  lv[8] = 1;                                          // a rise of 0.4: a note
  start[12] = 1;                                      // restarted at the same loudness: a note
  hz[15] = hz[16] = NaN;                              // a noise, loud but with no pitch
  hz[18] = 880;                                       // a step in pitch, left to score()
  const v = NoteBounce.voice({ hz, level: lv, start });
  check(v.notes.map((e) => e.t).join() === '2,8,12,17' && Math.abs(v.notes[0].n - 57) < 1e-4,
    `voice(): notes where the voice comes on, gets louder, restarts and comes back after a noise (${v.notes.map((e) => e.t).join()}); 440 Hz is note 57`);
  check(Number.isNaN(v.line[1]) && Number.isNaN(v.line[15]) && Math.abs(v.line[18] - 69) < 1e-4 && v.level[5] === 0.5,
    'voice(): no line where it is silent or a noise, the line in notes, the level as given');
}

// A loop: four notes a period of 40 ticks, repeated from tick 20 after an opening note at tick 2,
// given to tick 60 only; and a voice held on one note from tick 1 whose line jumps between two
// pitches every tick, as a noise flipping between two frequencies does, its loop two ticks long.
{
  const P = 40, F = 20, n = F + P, rl = new Float32Array(n).fill(NaN), rv = new Float32Array(n);
  const tune = [[2, 40], [20, 44], [30, 47], [40, 51], [50, 47]];
  tune.forEach(([t, p], i) => { const e = i + 1 < tune.length ? tune[i + 1][0] : n; for (let k = t; k < e; k++) { rl[k] = p; rv[k] = 0.9; } });
  const zig = new Float32Array(4).fill(NaN), zl = new Float32Array(4);
  for (let k = 1; k < 4; k++) { zig[k] = k % 2 ? 30 : 75; zl[k] = 0.6; }
  const lv = NoteBounce.create(stub());
  lv.score({ rate: RATE, loop: { from: F, period: P }, voices: [
    { notes: tune.map(([t, p]) => ({ t, n: p })), line: rl, level: rv }] });
  const zv = NoteBounce.create(stub());
  zv.score({ rate: RATE, loop: { from: 2, period: 2 }, voices: [{ notes: [{ t: 1, n: 30 }], line: zig, level: zl }] });
  const same = (a, b) => Math.abs(a.lat - b.lat) < 1e-6 && Math.abs(a.y - b.y) < 1e-6 && Math.abs(a.loud - b.loud) < 1e-6;
  let ok = true, landed = true;
  for (const late of [7, 250, 90000]) for (let t = 300; t < 300 + P; t += 0.25) {
    const a = lv.ballAt(0, t), b = lv.ballAt(0, t + late * P);
    if (!same(a, b) || Math.abs(b.at - (t + late * P)) > 1e-6) { if (ok) console.log(`  tick ${t}: ${JSON.stringify(a)} ${late} repeats on: ${JSON.stringify(b)}`); ok = false; }
  }
  for (const [t] of tune.slice(1)) {
    const b = lv.ballAt(0, t + 5000 * P);
    landed = landed && b.y === 0 && Math.abs(b.lat - lv.ballAt(0, t).lat) < 1e-6;
  }
  check(ok && landed, 'a loop given one period goes on for ever: 90,000 repeats on, the ball is where it was, and lands on each note');
  const rides = [100.5, 4000.5, 1e6 + 0.5].map((t) => zv.ballAt(0, t));
  check(rides.every((b) => b && b.y === 0 && b.i === 0 && Math.abs(b.lat - rides[0].lat) < 1e-6 && b.loud > 0.5),
    `a note held under a line that jumps every tick is ridden all the way, a million ticks on (${rides.map((b) => b.lat.toFixed(3)).join(', ')} across)`);
}

// The empty sheet's words: a tune by default, and what the page asks for when it gives a message
{
  const tune = NoteBounce.create(stub()).message;
  const effect = NoteBounce.create(stub(), { message: 'Choose an effect to start.' }).message;
  check(tune === 'Choose a tune to start.' && effect === 'Choose an effect to start.',
    `the empty sheet says "${tune}", or "${effect}" when the page gives that message`);
}

// The camera: still over a one-note slide of a second (Buggy Boy's jump), and over three voices of
// one note each; following the ball through a tune of several notes, a one-note sound longer than
// three seconds, and a loop
{
  const slide = (n) => { const a = new Float32Array(n).fill(NaN); for (let k = 1; k < n - 2; k++) a[k] = 38.5 + 4.5 * k / n; return a; };
  const one = (n) => ({ notes: [{ t: 1, n: 38.5 }], line: slide(n), level: new Float32Array(n).fill(0.9) });
  const eyes = (v, ticks) => ticks.map((t) => v.eyeAt(t));
  const jump = NoteBounce.create(stub()); jump.score({ rate: 50, voices: [one(51)] });
  const splash = NoteBounce.create(stub()); splash.score({ rate: 50, voices: [one(130), one(130), one(130)] });
  const tune = NoteBounce.create(stub()); tune.score({ rate: 50, voices: [{ notes: [{ t: 1, n: 40 }, { t: 20, n: 45 }], line: slide(51) }] });
  const long = NoteBounce.create(stub()); long.score({ rate: 50, voices: [one(200)] });
  const loop = NoteBounce.create(stub()); loop.score({ rate: 50, loop: { from: 1, period: 40 }, voices: [one(51)] });
  const held = (v, ticks) => eyes(v, ticks).every((e) => e === v.eyeAt(ticks[0]));
  const follows = (v, ticks) => eyes(v, ticks).every((e, i) => e === ticks[i]);
  check(held(jump, [0, 10, 30, 50]) && held(splash, [0, 60, 129]) && follows(tune, [0, 10, 30]) &&
    follows(long, [0, 100, 190]) && follows(loop, [0, 30, 300]),
    `the camera holds still over a short sound of one note a voice (at tick ${jump.eyeAt(0).toFixed(1)} for a one-second slide), and follows the ball otherwise`);
}

// The voices' names, on the sheet and on a piano roll
{
  const recorder = () => {
    const log = [], o = { log, measureText: () => ({ width: 1 }), getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) };
    let at = [0, 0];
    o.setTransform = (a, b, c, d, e, f) => { at = [e, f]; };
    o.fillText = (text, x, y) => log.push([text, at[0] || x, at[1] || y]);
    return new Proxy(o, { get: (q, k) => k in q ? q[k] : () => ctx, set: (q, k, v) => { q[k] = v; return true; } });
  };
  const voice = { notes: [{ t: 1, n: 40 }, { t: 20, n: 45 }] };
  globalThis.window = { devicePixelRatio: 1 };
  let ok = true;
  for (const [w, h] of [[390, 500], [1000, 540]]) for (const names of [undefined, ['A', 'B', 'C']]) {
    const made = [];
    const canvas = () => { const g = recorder(); made.push(g); return { width: w, height: h, clientWidth: w, clientHeight: h, getContext: () => g }; };
    document.createElement = canvas;
    const v = NoteBounce.create(canvas(), { names });
    v.score({ rate: 50, voices: [voice, voice, voice] });
    v.draw(5, {}); v.draw(6, {});
    const got = made.flatMap((g) => g.log);
    ok = ok && got.map((q) => q[0]).join('') === (names || ['1', '2', '3']).join('') &&
      got.every(([, x, y]) => x > 0 && x < w && y > 0 && y < h);
    if (!ok) { console.log('  ', w, h, JSON.stringify(got)); break; }
  }
  document.createElement = stub;
  check(ok, "each voice's name is painted once on the sheet, 1 2 3 or the page's own, on the canvas at a phone's shape and a desktop's");
  const g = recorder();
  NoteBounce.tags(g, 300, 100, 290, [50, 52, 99].map((y, i) => ({ name: String(i + 1), color: '#1f5fa8', y })));
  const ys = g.log.map((q) => q[2]);
  check(g.log.length === 3 && ys.every((y, i) => y < 100 && (!i || y - ys[i - 1] >= 14)) && g.log.every((q) => q[1] < 290),
    'tags on a piano roll keep clear of each other and stay on the canvas');
}

if (fails) { console.log(`${fails} failed`); process.exit(1); }
console.log('all passed');
