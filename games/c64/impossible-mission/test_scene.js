#!/usr/bin/env node
// Check the live scenes on How it works, Discoveries, Map, Controls and Sound (reference/
// mission-scene.js), which run the Play tab's port from a state of the page's making. The port itself
// is held to the game's code by test_play.js; here
// - each secret on Discoveries is played by the game's own code, on the kit's C64, from the scene's
//   state with nothing but the stick for input: the held stick, the ball and the robot, the snoozes;
// - each robot script's words (reference/robot-script.js) are followed step by step beside the port;
// - the pocket computer solves a puzzle with the keys the page presses, for 18 deals;
// - the deals on the Map tab hold what the page says they do, and the room records add up.
//   node games/c64/impossible-mission/test_scene.js
const fs = require('fs'), path = require('path'), vm = require('vm'), ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const { Machine } = require(path.join(ROOT, 'kit/c64/machine.js'));
require(path.join(ROOT, 'site/lib/collide.js'));
const ram = game(__dirname).listing().ram;
for (const f of ['speech', 'mission-port', 'mission-play', 'mission-scene', 'robot-script']) vm.runInThisContext(fs.readFileSync(path.join(__dirname, 'reference', f + '.js'), 'utf8'), f + '.js');
const S = globalThis.MissionScene, R = globalThis.RobotScript, kit = S.kit(ram, { say: () => [] }), start = (n) => ram[0x2212 + n];
let failed = 0;
const ok = (good, what) => { if (!good) failed++; console.log((good ? 'ok   ' : 'FAIL ') + what); };

// The game's own code from a scene's state, at the top of the room's loop ($7249).
function real(s) {
  const m = new Machine({ ram: s.M.slice(), pc: 0x7249, cia: true, collide: true, port: { dir: 0x2F, data: 0x35 } });
  m.hooks[0xDD03] = (c) => { c.cycles += 6; c.rts(); return true; };         // CIA 2's register, which holds an rts
  m.ram[1] = 0x35; m.vic.set(s.play.vic); m.colour.set(s.play.colour); m.vic[0x24] = 0x0A;
  m.cpu.sp = 0xFF; m.cpu.i = 0; m.ram[0xFFFE] = 0xF4; m.ram[0xFFFF] = 0x82;
  m.ioWrite(0xD011, 0x1B); m.ioWrite(0xD012, 0xFF); m.ioWrite(0xD01A, 1); m.ioWrite(0xDD02, 0x3F); m.ioWrite(0xDD00, 0x3E);
  return m;
}
// Both sides for n frames: joy(f) is the stick; the frame of the note of his death ($43), and of the
// electrocution, which masks the interrupts so that the tick stands still.
function watch(o, joy, n) {
  const s = kit.scene(null, Object.assign({ entropy: false }, o)), m = real(s), out = { note: -1, dies: -1, ball: -1 };
  let still = 0;
  for (let f = 0; f < n && out.dies < 0; f++) {
    m.joy = 0x1F & ~joy(f);
    const t = m.ram[0xE0], b = m.ram[0x6D];
    m.runFrames(1);
    if (m.ram[0x43] && out.note < 0) out.note = f;
    if (b === 0 && m.ram[0x6D] === 0xFF && out.ball < 0) out.ball = f;
    still = m.ram[0xE0] === t ? still + 1 : 0;
    if (still > 20) out.dies = f - 20;
  }
  out.m = m;
  return out;
}

{
  const o = { room: 0x1C, scripts: [16, 16, 16, 5].map(start), ready: (s) => s.stand(255, 214) };
  const idle = watch(o, () => 0, 500), held = watch(o, () => S.UP, 700), let_go = watch(o, (f) => (f < 400 ? S.UP : 0), 700);
  ok(idle.note > 0 && idle.dies >= 0 && idle.dies - idle.note < 6, `the game's code: with the stick alone he dies as the robot touches him (frame ${idle.note})`);
  ok(held.note > 0 && held.dies < 0, `with up held he is touched at frame ${held.note} and still stands at frame 700`);
  ok(let_go.dies >= 399 && let_go.dies < 406, `up let go at frame 400, he dies at ${let_go.dies}`);
}
{
  const b = watch({ room: 0x0C, side: 1 }, () => 0, 400);
  ok(b.ball > 0 && b.note < 0 && b.dies < 0, `the ball meets a robot in room $0C and is switched off (frame ${b.ball}), and he lives`);
  const walk = (snooze, o) => watch(Object.assign({}, o, { ready(s) { o.ready(s); if (snooze) s.M[0x47] = 0x40; } }), () => S.LEFT, 200);
  const robot = { room: 0x1C, scripts: [16, 16, 16, 16].map(start), ready: (s) => s.stand(255, 214) };
  const ball = { room: 0x0C, side: 1, ready(s) { s.play.vic[0] = 168; s.play.vic[0x10] &= 0xFE; s.play.vic[1] = 217; s.stand(290, 214); } };
  ok(walk(false, robot).note > 0, 'he walks into a waking robot and is killed');
  ok(walk(true, robot).note < 0, 'he walks through a sleeping robot and lives');
  ok(walk(true, ball).note > 0, 'he walks into the sleeping ball and is killed');
}
{
  const balls = [], fires = (n) => { for (const l of R.lines(ram, start(n))) if (/^Fire/.test(l.text)) return true; return false; };
  for (let r = 0; r < 32; r++) { const p = ram[0x0E70 + 2 * r] | ram[0x0E71 + 2 * r] << 8; let y = p + 4; for (let k = 0; k < 2; k++) { while (ram[y] !== 0xFF) y += 3; y++; } y += 6; while (ram[y] !== 0xFF) y += 3; if (ram[y + 1] !== 0xFF) balls.push(r); }
  ok(balls.length === 6, `six rooms have the ball: ${balls.map((r) => '$' + r.toString(16)).join(' ')}`);
  const gun = [...Array(32).keys()].filter(fires);
  ok(gun.length === 15 && gun.every((n) => n < 16), `the scripts that fire are all in the first sixteen (${gun.length} of them)`);
  let wrong = 0;
  for (let k = 0; k < 40; k++) { const M = kit.deal(); for (const r of balls) for (const v of S.robots(M, r)) if (!Array.from(ram.subarray(0x2222, 0x2232)).includes(v)) wrong++; }
  ok(!wrong, 'in 40 deals, each robot of a ball room gets one of the second sixteen');
}
{
  // the words: each robot in a room runs a behaviour, and every step from one line to another must be
  // to the next line or to one the line names
  let steps = 0, bad = 0;
  for (let n = 0; n < 32; n++) {
    const lines = R.lines(ram, start(n)), s = kit.scene(null, { room: 0x1C, scripts: [n, n, n, n].map(start) }), last = [null, null, null, null];
    const find = (pc) => lines.findIndex((l) => l.pcs.includes(pc));
    for (let f = 0; f < 900; f++) {
      if (f % 150 === 0 && s.can()) s.stand(60 + (f * 7) % 230, [214, 174, 126, 214][f / 150 % 4 | 0]);
      s.run(1);
      if (s.M[0x43] || !s.entered) { last.fill(null); continue; }
      for (let r = 0; r < 4; r++) {
        if (s.M[0x55 + 6 * r] === start(n)) { last[r] = null; continue; }     // started again, nothing read yet
        const at = find(s.M[0x55 + 6 * r] - 1 & 0xFF);
        if (at < 0) { bad++; continue; }
        if (last[r] !== null && at !== last[r]) {
          // the tests between take no time, so follow every way through them
          const reach = new Set(), todo = [last[r]];
          while (todo.length) { const i = todo.pop(), l = lines[i]; for (const k of [l.toLine ? l.toLine - 1 : null, l.then ? l.then - 1 : i + 1]) if (k !== null && !reach.has(k)) { reach.add(k); if (lines[k] && (lines[k].when || /^(Move|Stand)/.test(lines[k].text))) todo.push(k); } }
          if (!reach.has(at) && at !== 0) bad++;
          steps++;
        }
        last[r] = at;
      }
    }
  }
  ok(steps > 1000 && bad === 0, `the scripts in words: ${steps} steps from line to line on the port, ${bad} that the words do not allow`);
}
{
  let solved = 0;
  for (let k = 0; k < 18; k++) {
    const M = kit.deal(), first = 4 * (k % 9), s = S.computer(kit, null, { pieces: (m) => { m.set(M.subarray(0xBFC0, 0xC050), 0xBFC0); m.set(M.subarray(0xC9F0, 0xCF00), 0xC9F0); return [0, 1, 2, 3].map((i) => first + i); } });
    const go = (...a) => { s.press(...a); for (let n = 0; s.busy() && n < 900; n++) s.run(1); s.run(5); };
    const put = (from, to, n) => { go(from, to); const f = S.flips(s.M, first + n); if (f.v) go('flipV'); if (f.h) go('flipH'); };
    put(0, 1, 0); put(3, 2, 1); go(2, 1); go('next', 'next'); go(2, 'clear'); put(0, 2, 2); go(2, 1); go(2, 'clear'); put(3, 2, 3); go(2, 1); s.run(120);
    if (s.M[0xD8] === 1) solved++;
  }
  ok(solved === 18, `the pocket computer, with the page's presses: ${solved} of 18 puzzles solved`);
}
{
  // the table names two of the pieces of furniture twice
  const places = new Set(); for (let a = 0x30F3; a < 0x31F3; a += 2) places.add(ram[a] | ram[a + 1] << 8);
  ok(places.size === 126, `the table of hiding places has 128 entries for ${places.size} pieces of furniture`);
  let good = 0;
  for (let k = 0; k < 40; k++) {
    const M = kit.deal(), n = { piece: new Set(), snooze: 0, init: 0 };
    for (const a of places) { const v = M[a]; if (v < 36) n.piece.add(v); else if (v === 0xFC) n.snooze++; else if (v === 0xFD) n.init++; }
    if (n.piece.size === 36 && n.snooze === 9 && n.init === 9) good++;
  }
  ok(good === 40, `the deals: ${good} of 40 hide 36 different pieces, 9 snoozes and 9 lift inits in them`);
}
process.exit(failed ? 1 : 0);
