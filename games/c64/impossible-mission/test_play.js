#!/usr/bin/env node
// Hold the Play tab's port of the whole game (reference/mission-port.js) against the game's own
// code, in the kit's lockstep (kit/c64/lockstep.js), and its pace (reference/mission-play.js)
// against the kit's C64. The game runs on the kit's C64 from the bytes in the committed listing,
// put back as the loader hands them over ($3855): the three blocks the start-up moves under the
// chips, and the 17 bytes of its own it clears (orientation.md). The character ROM the start-up
// copies from is the 288 bytes the port carries. Each pass is one wait for a tick ($7F6D), which
// every loop of the game goes through. At the start of every pass all of RAM is compared, with
// colour RAM and the registers written to the video chip and the SID.
//
// Left out of the comparison: the speech driver's own code, buffer and variables ($0800-$0CFF,
// $A5-$AF) and the NMI vector it turns. The page plays each line through the driver's port
// (reference/speech.js), which the Sound tab has and which is checked on its own; here the game's
// driver runs, and the port asks the machine whether it is still speaking.
//
// Three things of the machine are given to the port, or to the game:
// - wait_ticks calls $DD03, CIA 2's data direction register, which the start-up set to $60, an rts.
//   The kit's C64 runs no code in the chips, so a hook returns from it.
// - random mixes the raster line in: the port gets the line four cycles after the checkpoint at the
//   instruction, where the instruction reads it. The collisions agent_frame reads come the same way.
// - An agent who dies on the tick a search begins leaves the search's screen pointer in the room's
//   buffer, and the search box's colours then run on into the CIAs. On the machine that can turn a
//   timer's interrupt on that nothing answers, and the game hangs. The hook keeps those writes from
//   CIA 1's interrupt control, so that the sessions go on; they are counted.
//
// The input, from fixed seeds: a scripted player (below) in sessions that each go for one part of
// the game. Where play alone would seldom get there, a session sets a byte in the game and the port
// alike: the room the next door leads to, the agent beside a piece of furniture, the clock near six,
// the pieces in the pocket computer's memory, the password found.
//   node games/c64/impossible-mission/test_play.js [--cost] [--only <session>]
// With --cost it also measures what each routine costs (the pacing, below) and writes it into
// reference/mission-play.js. Without it, it checks the page's pace on sessions of their own.
const fs = require('fs'), path = require('path'), ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const { Machine } = require(path.join(ROOT, 'kit/c64/machine.js'));
const { Lockstep, describe } = require(path.join(ROOT, 'kit/c64/lockstep.js'));
require(path.join(ROOT, 'site/lib/collide.js'));
const g = game(__dirname);
const { MissionPort } = g.run('reference/mission-port.js', 'mission-port', 'MissionPort');
const { MissionPlay } = g.run('reference/mission-play.js', 'mission-play', 'MissionPlay');
const { say } = g.run('reference/speech.js', 'speech.js', 'say');
const args = process.argv.slice(2), COSTS = args.includes('--cost'), only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;
const PLAY_FILE = path.join(__dirname, 'reference/mission-play.js');

const CPS = [0x7F6D, 0x82F0, 0x7F78, 0x3FB9, 0x3A45, 0x3A65, 0x8586, 0x85A6, 0x3CBA, 0x3E39, 0x81D2, 0x85FF, 0x9521, 0x8736, 0x87E1, 0xBEFA, 0x844F, 0x846B,
  0x9E4E, 0x9E60, 0x9ED3, 0x9F2F, 0x9F51, 0x9F93, 0xA2C4, 0xA367, 0xBD18, 0xB89A];
const WAITS = [0x9E55, 0x9E67, 0x9F58, 0x9EDA];
const char = new Uint8Array(4096);
char.set(MissionPort.FONT.subarray(0, 0xD0), 0x008); char.set(MissionPort.FONT.subarray(0xD0), 0x180);
const LISTING = g.listing();

// The game as the loader hands it over.
function handover() {
  const ram = LISTING.ram.slice();
  ram.copyWithin(0xC800, 0xD000, 0xD800); ram.copyWithin(0xC000, 0xF800, 0xFC00); ram.copyWithin(0xC400, 0xDC00, 0xE000);
  ram.set([0xA9, 0x60, 0x8D, 0x03, 0xDD, 0xEA, 0xEA, 0xA9, 0x54, 0x8D, 0x18, 0x03, 0xA9, 0x38, 0x8D, 0x19, 0x03], 0x3855);
  return ram;
}
function machine(state, dma) {
  if (state) return Machine.restore(state, { rom: { char }, dma });
  const m = new Machine({ ram: handover(), pc: 0x3855, passAt: 0x7F6D, cia: true, collide: true, port: { dir: 0x2F, data: 0x25 }, rom: { char }, dma });
  m.vic[0x24] = 0x0A;                                                // the loader's, which the interrupt checks
  return m;
}
const HOOKS = { 0xDD03: (c) => { c.cycles += 6; c.rts(); return true; } };
// CIA 1's interrupt control kept from the search box's colours (above).
function guard(m) {
  const w = m.ioWrite;
  m.spared = 0;
  m.ioWrite = function (a, v) { if (a >= 0xDC10 && a < 0xDD00 && (a & 15) === 13) { this.spared++; return; } w.call(this, a, v); };
}
// The port from a moment in the lift, as the saved machine stands: the rest of that game, then more.
function* resumed(P) {
  try { yield* P.play(); } catch (e) { if (e !== MissionPort.RESTART) throw e; }
  yield* P.games();
}
function pair(state) {
  const m = machine(state), P = MissionPort.create(new Uint8Array(65536), {});
  let hit = 0, volume = false;
  P.speak = () => {};
  P.speaking = () => (m.cia[1].cr[1] & 1) !== 0;
  guard(m);
  P.io.beam = () => Math.floor((m.cpu.cycles + 4) / 63) % 312 & 255;
  const ls = new Lockstep({ machine: m, port: P, program: (p) => (state ? resumed(p) : p.program()), checkpoints: CPS, waits: WAITS,
    irqs: { 0x82F4: 'irq', 0x8396: 'irq_trampoline', nmi: null }, ignore: [[0x0800, 0x0CFF], [0xA5, 0xAF], [0xFFFA, 0xFFFB]],
    chips: ['colour', 'vic', 'sid'], maxFrames: 2000, hooks: HOOKS, timing: COSTS ? timing : null });
  // the volume register, when the driver's interrupt wrote it last
  const io = m.ioWrite;
  m.ioWrite = function (a, v) { if (a === 0xD418) volume = ls.irq !== null && !!ls.irq.nmi; io.call(this, a, v); };
  const compare = ls.compare.bind(ls);
  ls.compare = () => { if (volume) ls.chips.sidw[0x18] = m.sidw[0x18]; return compare(); };
  // the collisions the main program reads
  const checkpoint = ls.checkpoint, vicRead = P.io.vicRead;
  ls.checkpoint = function (a, y) {
    checkpoint.call(this, a, y);
    hit = 0;
    if (a === 0x9521 && !this.halted) { const s = m.collide.save(); hit = m.collide.read(0x1E, m.cpu.cycles + 3); m.collide.load(s); }
  };
  P.io.vicRead = (r) => (r === 0x1E && ls.replaying === null ? hit : vicRead(r));
  return { m, P, ls };
}

// ---------------------------------------------------------------- the scripted player
const UP = 1, DOWN = 2, LEFT = 4, RIGHT = 8, FIRE = 16;
// The panel's buttons as the hand's X/2 and Y: the nine, the three keys on the left, the slots.
const BUTTONS = [[0x86, 0xB8], [0x92, 0xB8], [0x9E, 0xB8], [0x92, 0xD0], [0x9E, 0xD0], [0x86, 0xE4], [0x92, 0xE4], [0x9E, 0xE4], [0x17, 0xB8],
  [0x17, 0xD0], [0x17, 0xE3], [0x30, 0xB8], [0x30, 0xD0], [0x50, 0xB8], [0x70, 0xB8], [0x50, 0xD0], [0x70, 0xD0], [0x86, 0xD0]];
const OFF = 17, SLOTS = [[0x2A, 0xB4], [0x4A, 0xB4], [0x66, 0xB4], [0x2A, 0xCC], [0x4A, 0xCC], [0x66, 0xCC]];
// sides: every machine the player sets a byte in (the game's and the port's, or the page's).
function player(kind, seed, m, sides, seen) {
  const R = m.ram;
  let s = seed * 7919 + 13, act = 0, hold = 0, room = seed % 32, age = 0, since = 0, last = -1, won = false, door = [26, 0];
  const quick = ['tour', 'win', 'code', 'ride', 'search'].includes(kind);      // straight from room to room
  const rnd = (n) => { s = (Math.imul(s, 1103515245) + 12345) & 0x7FFFFFFF; return (s >>> 14) % n; };
  const poke = (a, v) => { for (const x of sides) x.ram[a] = v; }, vic = (r, v) => { for (const x of sides) x.vic[r] = v; };
  const press = (b) => { m.joy = 0x1F & ~b; };
  const back = (k) => R[0x101 + m.cpu.sp + k] | R[0x102 + m.cpu.sp + k] << 8;      // a return address on the game's stack
  const inLift = () => back(2) === 0x39D1, inPanel = () => back(2) === 0x3AB1, inRoom = () => back(0) === 0x724B, atSquares = () => back(0) === 0xA804;
  const hand = (x, y) => { vic(8, x << 1 & 0xFF); vic(0x10, m.vic[0x10] & 0xEF | (x & 0x80) >> 3); vic(9, y); };
  const click = (x, y) => { hand(x, y); act = FIRE; press(FIRE); hold = 2; };
  function place(x, y, left) {                                       // the agent's three sprites
    poke(0x50, left ? 0x80 : 1);
    for (let k = 0; k < 3; k++) { poke(0x2C + 2 * k, x & 0xFF); vic(2 + 2 * k, x & 0xFF); const t = y + [0, -12, 9][k] & 0xFF; poke(0x2D + 2 * k, t); vic(3 + 2 * k, t); }
    poke(0x32, x > 0xFF ? 0x0E : 0); vic(0x10, m.vic[0x10] & 0xF1 | (x > 0xFF ? 0x0E : 0));
  }
  // standing on a row of cells, with what he searches or rides at a column
  const stand = (row, column) => place(2 * (4 * column + 11) - R[0x8DEB + 0x0E], 0x33 + 8 * row - R[0x8DCF + 0x0E], true);
  function panel() {
    age++;
    if (act) { act = 0; press(0); hold = 2 + rnd(4); return; }
    const mode = R[0x9F];
    if (kind === 'solve' && mode === 1 && rnd(3) === 0) {            // a slot and a solution alike, so that a flip solves it
      const slot = [1, 2, 4, 5][rnd(4)], k = rnd(9);
      poke(0x8F, slot); poke(0x92 + slot, 1);
      for (let i = 0; i < 144; i++) { poke(0x5C50 + 144 * slot + i, 0xFF); poke(0xC9F0 + 144 * k + i, 0xFF); }
      click(...BUTTONS[rnd(2)]);
    } else if (mode === 0) { const t = SLOTS[rnd(6)]; click(rnd(5) ? t[0] : 0x29 + rnd(0x3B), rnd(5) ? t[1] : 0xB3 + rnd(0x17)); }
    else if (mode === 1) {
      if (rnd(8) === 0) { act = [UP, DOWN, LEFT, RIGHT][rnd(4)]; press(act); hold = 3 + rnd(20); } else click(...BUTTONS[age > 70 ? OFF : rnd(age > 40 ? 18 : OFF)]);
    } else { vic(9, [0xBA, 0xD0, 0xEA, 0xC4][rnd(4)]); act = FIRE; press(FIRE); hold = 2; }
  }
  return {
    pass(n) {
      if (!R[0x1A]) last = -1;
      if (!R[0x1A]) {                                                // the rooms beside the shaft, as the session wants them
        const i = (R[0x28] - 0xB8 & 0xF8) / 8 * 9 + ((R[0x27] - 0x6B & 0xFF) >> 4);
        for (const k of [i, i + 1]) if (k < 54 && (kind === 'tour' || !(R[0xFF96 + k] & 0x80))) poke(0xFF96 + k, kind === 'win' ? 5 : kind === 'code' ? (room & 1 ? 0x11 : 0x1B) : room);
      } else {
        if (last !== R[0x7E] && inRoom()) { last = R[0x7E]; since = n; door = [R[0x2C] + (R[0x32] & 2) * 128, R[0x2D]]; }
        seen.rooms.add(R[0x7E]);
        if (R[0x7E] === room) room = (room + 1) % 32;
        if (kind === 'win' && !won) {
          won = true;
          for (let i = 0; i < 9; i++) poke(0x345D + i, 0x66 + i);
          poke(0xD6, rnd(37)); poke(0xD7, rnd(19)); poke(0xD8, rnd(10));
          poke(0xD4, [0x12, 1, 3, 5][rnd(4)]); poke(0xD3, [0, 0x37, 0x59, 0x12][rnd(4)]);
        }
      }
      if ((kind === 'pieces' || kind === 'solve') && n === 3) {
        for (let i = 0; i < 36; i++) { poke(0x4EF5 + i, i * 7 % 36); poke(0x4F25 + i, kind === 'solve' ? 5 : [5, 7, 3][i % 3]); }
        poke(0x4EF5 + 36, 0xFF);
      }
      if (kind === 'time' && n === 60) { poke(0xD4, 5); poke(0xD3, 0x59); poke(0xD2, 0x40); }
      if (n % 500 === 499) { poke(0x3439, 0x83); poke(0x3446, 0x83); }
      if (n % 1500 === 700) poke(0xC1, 1);                           // an hour gone by: Elvin speaks at the next door
      if (kind === 'search' && R[0x47] === 0xFF) poke(0x47, 0x80);  // the robots kept waiting
      if (kind === 'ride' && (R[0x85] === 0xFF || back(0) === 0xAD2C) && rnd(9) === 0) poke(0x43, 1);                             // killed on a moving platform
      if (kind === 'tour' && inRoom() && n - since > 80 && !R[0x43]) {             // on to the next room, by the door he came by
        since = n; poke(0x3F, 0x0E); poke(0x41, 0); poke(0x42, 0);
        place(...door, door[0] < 170);
        act = door[0] < 170 ? LEFT : RIGHT; press(act); hold = 60;
        return;
      }
      if (--hold > 0) return;
      if (!R[0x1A]) {
        if (inPanel()) { panel(); return; }
        if (!inLift()) return;
        age = 0;
        if (kind === 'lift') { act = [UP, DOWN][rnd(2)]; press(act); hold = 5 + rnd(60); return; }
        const x = rnd(100);
        if (x < (kind === 'pieces' || kind === 'solve' ? 30 : 3)) { press(FIRE); act = FIRE; hold = 2; return; }
        // straight to the next room, corridor or none; rooms $18-$1F have a door on the right only
        if (kind === 'tour') poke(room < 24 ? 0x1F : 0x20, 0x0B);
        const right = R[0x1F] === 0x0B && (kind !== 'tour' || room < 24), left = R[0x20] === 0x0B;
        if (quick && R[0x3F] !== 0x0E) { press(0); hold = 3; return; }
        if (quick && (right || left)) {   // straight to the corridor's end
          place(right ? 336 : 22, R[0x2D], !right);
          act = right ? RIGHT : LEFT; press(act); hold = 60;
          return;
        }
        if (quick) place(0xAC, R[0x2D], true);   // in the car: the room swapped in may have no corridor here
        act = quick ? [UP, DOWN][rnd(2)] : [LEFT, RIGHT, UP, DOWN][x < 35 ? 0 : x < 70 ? 1 : x < 85 ? 2 : 3];
        hold = 20 + rnd(140);
        if (rnd(12) === 0) act |= FIRE;
        press(act);
        return;
      }
      if (atSquares()) {
        if (act) { act = 0; press(0); hold = 2; return; }
        let k = rnd(33);                                             // 32: below the squares, which ends it
        if (rnd(3)) {                                                // the next note up
          let best = -1;
          for (let q = 0; q < 32; q++) { const t = R[0xA8BE + q]; if (!(t & 0x80) && (R[0x77] === 0xFF || t > R[0x78]) && (best < 0 || t < R[0xA8BE + best])) best = q; }
          if (best >= 0) k = best;
        }
        click(0x25 + 16 * (k & 7), k === 32 ? 0xB4 : 0x5B + 24 * (k >> 3));
        return;
      }
      if (inRoom() && R[0x3F] === 0x0E && !R[0x41] && !R[0x43]) {
        if (n - since > 250 && rnd(5) === 0 && kind !== 'tour') {              // out by a door
          const left = door[0] < 170;                                // the one he came by
          place(...door, left);
          act = left ? LEFT : RIGHT; press(act); hold = 60;
          return;
        }
        if (rnd(3)) {
          const things = [], lifts = [], L = R[0x81] | R[0x82] << 8;
          for (let q = 0; R[0x4F55 + q] !== 0xFF && q < 90; q += 6) if (kind === 'win' || kind === 'code' ? R[0x4F5A + q] === { win: 0xFE, code: 0xFB }[kind] : kind !== 'tour' || R[0x4F5A + q] !== 0xFB) things.push(R[0x4F55 + q] + (R[0x4F56 + q] - 0x40) * 256);
          for (let y = 0; !(R[L + y] & 0x80); y++) { lifts.push([R[L + y], R[L + y + 1]]); y += 2; while (!(R[L + ++y] & 0x80)); }
          if (things.length && (kind === 'ride' ? !lifts.length : rnd(3) || !lifts.length)) {
            const a = things[rnd(things.length)];
            stand((a / 40 | 0) + 1, a % 40 + 1);
            act = UP; press(UP); hold = kind === 'win' ? 90 : kind === 'search' ? 290 : kind === 'tour' ? 5 + rnd(60) : rnd(4) ? 60 + rnd(260) : 5 + rnd(60);
            return;
          }
          if (lifts.length) { stand(...lifts[rnd(lifts.length)]); act = rnd(2) ? UP : DOWN; press(act); hold = 4 + rnd(60); return; }
        }
      }
      const x = rnd(100);
      [act, hold] = x < 30 ? [LEFT, 5 + rnd(90)] : x < 60 ? [RIGHT, 5 + rnd(90)] : x < 82 ? [UP, rnd(3) ? 10 + rnd(60) : 150 + rnd(200)]
        : x < 88 ? [DOWN, 5 + rnd(30)] : x < 96 ? [FIRE | (rnd(2) ? LEFT : RIGHT), 5 + rnd(30)] : [0, rnd(20)];
      press(act);
    },
    // Where no tick passes: the terminal's menu, a message, the hall of fame.
    frame(at) {
      if (at === 0x9F93 || at === 0x9F51) { if (rnd(12) === 0) { act = [0, UP, DOWN, FIRE, UP, FIRE][rnd(6)]; press(act); } return; }
      if (at === 0x81D2) { if (rnd(6) === 0) press(rnd(2) ? FIRE : 0); return; }
      if (at === 0xBD18 || at === 0xB89A) {
        if (rnd(5)) return;
        m.releaseAll();
        if (rnd(3)) m.press(at === 0xB89A && rnd(3) === 0 ? 'STOP' : ['A', 'Q', '7', 'DEL', 'RETURN', 'STOP', 'SPACE', ':', '=', 'M'][rnd(10)]);
        return;
      }
      if (m.keys.size) m.releaseAll();
    },
  };
}

// ---------------------------------------------------------------- the pacing (--cost)
// What the page's clock charges, measured on the game as it runs, none of it fitted:
// - each of the port's routines: the game's own routine's cycles from its entry to its RTS, less
//   the interrupts', the routines of the port's it called and its turns of a polling loop: the mean;
// - the polling loops (LOOPS, head and exit) are the page clock's own time;
// - @yield: what the main program's own code adds to each stretch between two checkpoints;
// - @irq: each way through the interrupt, less the routines it called; @nmi: the speech driver's.
const LOOPS = [[0x7F70, 0x7F77], [0x7F7A, 0x7F7F], [0x7F81, 0x7F8B], [0x3CBC, 0x3CC0], [0x3E3B, 0x3E3F], [0x81D4, 0x81D8], [0x81F7, 0x81FE], [0x81FE, 0x8205],
  [0x8560, 0x8567], [0x8596, 0x859D], [0x858D, 0x8591], [0x85B0, 0x85B4], [0x8605, 0x860A], [0x3FBC, 0x3FC1], [0x3FC3, 0x3FC8], [0x3FC8, 0x3FD5], [0xBF06, 0xBF0E],
  [0xA2C8, 0xA2CD], [0xA2E0, 0xA2E5], [0xA36B, 0xA370], [0xA383, 0xA388], [0x8452, 0x8459], [0x846E, 0x8475], [0x9E4E, 0x9E55], [0x9E60, 0x9E67], [0x9F51, 0x9F58],
  [0x9ED3, 0x9EDA], [0xA1FA, 0xA204]];
const measured = {}, bands = {}, stretches = [];
let probe = null;
const add = (table, k, n) => { const t = table[k] = table[k] || [0, 0]; t[0] += n; t[1]++; };
function timing(s) {
  if (probe && probe.loop && probe.R && probe.cpu.pc === probe.loop.exit) probe.closeLoop();
  stretches.push({ work: s.cycles - (probe ? probe.loops : 0), calls: s.calls });
  if (probe) probe.loops = 0;
}
function measure(m) {
  const R = m.ram, src = fs.readFileSync(path.join(__dirname, 'reference/mission-port.js'), 'utf8');
  const byName = new Map(JSON.parse(fs.readFileSync(path.join(__dirname, 'symbols.json'), 'utf8')).symbols.map((x) => [x.name, x.address]));
  const main = [], inner = [], ways = [];                            // the routines under way: the program's, the interrupt's
  let irqs = 0, child = 0, way = '', nested = 0;
  const p = probe = { R, cpu: m.cpu, loop: null, loops: 0, closeLoop() {
    const n = m.cpu.cycles - p.loop.c0 - (irqs - p.loop.irqs);
    p.loops += n; p.loop = null;
    if (main.length) main[main.length - 1].child += n;
  } };
  const inIrq = () => ways.length > 0;
  function close(sp, at) {
    const frames = inIrq() ? inner : main;
    while (frames.length && frames[frames.length - 1].sp <= sp) {
      const f = frames.pop(), all = at - f.c0 - (inIrq() ? 0 : irqs - f.irqs);
      if (frames.length) frames[frames.length - 1].child += all; else if (inIrq()) child += all;
      add(measured, f.name, all - f.child);
    }
  }
  const drop = (sp) => { const frames = inIrq() ? inner : main; while (frames.length && frames[frames.length - 1].sp < sp) frames.pop(); };
  m.onInterrupt = (mm, v) => { ways.push(v); if (v !== 0xFFFA) { child = 0; nested = 0; inner.length = 0; way = (R[0xFFFE] | R[0xFFFF] << 8) === 0x8396 ? 'speech' : MissionPlay.band(R, m.line & 0xFF); } };
  m.onReturn = (mm, v, n) => {
    ways.pop();
    if (v === 0xFFFA) { add(bands, '@nmi', n); if (ways.length) nested += n; } else add(bands, way, n - child - nested);
    if (!ways.length) irqs += n;
  };
  const hook = (a, fn) => { const was = m.hooks[a]; m.hooks[a] = (c) => { if (!c.lookahead) fn(c); return was ? was(c) : false; }; };
  const enter = (name, a) => hook(a, (c) => {
    if (inIrq() && ways[ways.length - 1] === 0xFFFA) return;
    const frames = inIrq() ? inner : main;
    drop(c.sp);
    const top = frames[frames.length - 1];
    if (name === 'robot_step') { while (frames.length && frames[frames.length - 1].name !== 'robots_run') { const f = frames.pop(), all = c.cycles - f.c0; frames[frames.length - 1].child += all; add(measured, f.name, all - f.child); } } else if (top && top.sp === c.sp && top.name === name) return;
    frames.push({ name: name === 'random' && inIrq() ? 'random_irq' : name, c0: c.cycles, sp: c.sp, irqs, child: 0 });
  });
  const none = new Set(['irq', 'irq_trampoline', 'program', 'games', 'play', 'random_irq', 'end_mouth', 'phone_call', 'copy_pages']);
  for (const [, name, rest] of src.matchAll(/^ {4}P\.(\w+) = (?:function\*? ?\(|\(|[a-z]+ =>)(.*)$/gm)) {
    if (none.has(name)) continue;
    const c = /\/\/ \$([0-9A-F]{4})/.exec(rest), a = c ? parseInt(c[1], 16) : byName.get(name);
    if (a !== undefined) enter(name, a);
  }
const txs = m.cpu.onTxs;
  m.cpu.onTxs = (c, sp) => { if (!inIrq()) main.length = 0; if (txs) txs(c, sp); };       // the stack thrown away, on the way to another loop
  enter('phone_call', 0x7D9D); enter('phone_call', 0x7DE6); enter('end_mouth', 0xAB75); enter('end_mouth', 0xAB84); enter('copy_pages', 0x71FB);
  for (const r of LISTING.listing.records) if (r.m === 'rts' && r.a > 0x3000) hook(r.a, (c) => { if (!inIrq() || ways[ways.length - 1] !== 0xFFFA) close(c.sp, c.cycles + 6); });
  for (const [h, e] of LOOPS) hook(h, (c) => { if (!inIrq() && !p.loop) p.loop = { exit: e, c0: c.cycles, irqs }; });
  for (const [, e] of LOOPS) hook(e, () => { if (!inIrq() && p.loop && p.loop.exit === e) p.closeLoop(); });
}
function costs() {
  const cost = {};
  for (const [k, [n, times]] of Object.entries(measured)) cost[k] = Math.max(0, Math.round(n / times));
  const known = (s) => Object.entries(s.calls).reduce((t, [k, c]) => t + (cost[k] || 0) * c, 0);
  const total = stretches.reduce((t, s) => t + s.work, 0), charged = stretches.reduce((t, s) => t + known(s), 0);
  cost['@yield'] = Math.max(0, Math.round((total - charged) / stretches.length));
  cost['@irq'] = {};
  for (const [k, [n, times]] of Object.entries(bands)) if (k === '@nmi') cost[k] = Math.round(n / times); else cost['@irq'][k] = Math.round(n / times);
  const calls = {};
  for (const s of stretches) for (const [k, c] of Object.entries(s.calls)) calls[k] = (calls[k] || 0) + c;
  console.log(`the main program's work ${total} cycles in ${stretches.length} stretches; the routines account for ${(100 * charged / total).toFixed(1)} %, @yield is ${cost['@yield']}`);
  if (process.env.TOP) for (const [k, v] of Object.entries(calls).map(([k, c]) => [k, c * (cost[k] || 0), c, cost[k], measured[k] && measured[k][1]]).sort((a, b) => b[1] - a[1]).slice(0, 25).map((x) => [x[0], x.slice(1).join(' ')])) console.log('   ', k, v);
  const off = Object.keys(measured).filter((k) => calls[k] !== undefined && Math.abs(calls[k] - measured[k][1]) > Math.max(3, measured[k][1] / 50));
  if (off.length) console.log('called a different number of times by the port and the game: ' + off.map((k) => `${k} ${calls[k]}/${measured[k][1]}`).join(', '));
  const free = Object.keys(calls).filter((k) => !(k in cost));
  if (free.length) console.log('called by the port and not measured: ' + free.map((k) => `${k} ${calls[k]}`).join(', '));
  return cost;
}

// ---------------------------------------------------------------- the sessions
const SESSIONS = [['tour', 32, 1900], ['tour', 40, 1900], ['tour', 48, 1900], ['tour', 56, 1900], ['lift', 6, 60], ['search', 3, 2000], ['mix', 1, 1500], ['mix', 12, 1500],
  ['ride', 5, 1500], ['ride', 9, 1500], ['code', 7, 1500], ['pieces', 3, 2600], ['solve', 4, 1600], ['solve', 8, 1600], ['win', 21, 1200], ['time', 16, 900]];
const seen = { rooms: new Set(), routines: new Set(), deaths: 0, searches: 0, ends: 0, spared: 0, frames: 0, passes: 0 };
let start = null, fails = 0;
function run(kind, seed, passes) {
  const { m, P, ls } = pair(start), who = player(kind, seed, m, [m, { ram: P.M, vic: ls.chips.vic }], seen);
  if (COSTS) measure(m);
  const note = (a, f) => { const was = m.hooks[a]; m.hooks[a] = (c) => { if (!c.lookahead) f(); return was ? was(c) : false; }; };
  for (const x of LISTING.listing.index) if (x.k === 'routine') note(x.a, () => seen.routines.add(x.a));
  note(0x95F2, () => seen.deaths++); note(0x983A, () => seen.searches++); note(0xB786, () => seen.ends++);
  const f0 = m.frames;
  const r = ls.run({ passes, onPass: (n) => { if (!start && back(m) === 0x39D1) start = m.save(); who.pass(n); }, onFrame: () => who.frame(ls.last) });
  const lines = [].concat(describe(r));
  console.log(`${kind} ${seed}: ${lines.join('\n')}`);
  seen.spared += m.spared; seen.frames += m.frames - f0; seen.passes += r.passes;
  if (!r.ok) fails++;
}
const back = (m) => m.ram[0x103 + m.cpu.sp] | m.ram[0x104 + m.cpu.sp] << 8;
run('start', 1, 120);                                                // the cold start: the map, the greeting, the lift
for (const [kind, seed, passes] of SESSIONS) if (!only || only === kind) run(kind, seed, passes);
// the listing's routines, less the operands the game patches (named a_XXXX) and the speech driver's
const missed = LISTING.listing.index.filter((x) => x.k === 'routine' && !/^a_/.test(x.n) && !(x.a >= 0x0880 && x.a < 0x0D00) && !seen.routines.has(x.a));
console.log(`${seen.passes} passes in ${seen.frames} frames: ${seen.rooms.size} of 32 rooms, ${seen.deaths} deaths, ${seen.searches} searches, ${seen.ends} games ended; ` +
  `${seen.spared} writes kept from the CIA; ` + (missed.length ? 'never run: ' + missed.map((x) => x.n).join(', ') : 'every routine run'));
if (!only && !COSTS) {
  if (missed.length) { fails++; console.log('FAIL: routines no session ran'); }
  if (seen.rooms.size < 32) {
    console.log('not entered: ' + Array.from({ length: 32 }, (_, i) => i).filter((i) => !seen.rooms.has(i)).join(' ')); fails++; console.log('FAIL: rooms no session entered'); }
}
if (COSTS) {
  const cost = costs(), text = fs.readFileSync(PLAY_FILE, 'utf8'), line = /^ {2}const COST = .*;$/m;
  if (!line.test(text)) throw new Error('reference/mission-play.js has no line const COST = ...;');
  fs.writeFileSync(PLAY_FILE, text.replace(line, () => '  const COST = ' + JSON.stringify(cost) + ';'));
  console.log('costs written to reference/mission-play.js');
  process.exit(fails ? 1 : 0);
}

// ---------------------------------------------------------------- the pace
// The page's machine against the kit's C64 with the video chip's cycles taken (dma), each from the
// loader's hand-over with the same stick, frame by frame: the ticks, the passes and the lift's
// place on the map after the same frames. The random numbers follow the raster to the cycle, so the
// two play different strongholds, and are compared by how far they get; then both start from one
// saved moment, in one stronghold.
if (!only) {
  const m = machine(null, true), F = MissionPlay.FRAME;
  Object.assign(m.hooks, HOOKS);
  guard(m);
  const page = MissionPlay.create({ M: handover(), Port: MissionPort, say, keep: {} });
  // [frames, stick]; the ride's leg is compared by the lift's place, the others by the passes
  let f = 0, worst = 0;
  const got = [];
  const leg = (a, b, frames, stick) => {
    a.joy = b.joy = 0x1F & ~stick;
    const p0 = a.passes, q0 = b.passes;
    f += frames;
    a.runCycles(f * F - a.cpu.cycles); b.run(f * F);
    got.push(`${a.passes - p0}/${b.passes - q0}`);
    worst = Math.max(worst, Math.abs((a.passes - p0) - (b.passes - q0)) / frames);
    if (a.ram[0xE0] !== b.M[0xE0]) { fails++; console.log(`FAIL: after ${f} frames the C64 counts tick ${a.ram[0xE0]} and the page ${b.M[0xE0]}`); }
  };
  const place = (R) => 6 * R[0x28] + R[0x1C];
  leg(m, page, 450, 0); leg(m, page, 200, UP); leg(m, page, 30, 0); leg(m, page, 150, DOWN);
  if (Math.abs(place(m.ram) - place(page.M)) > 1) { fails++; console.log(`FAIL: the lift is at ${place(m.ram)} on the C64 and at ${place(page.M)} on the page`); }
  // and from one moment, so in one stronghold: down to a corridor, and into the rooms beside it
  const a = Machine.restore(start, { rom: { char }, dma: true }), b = MissionPlay.create({ M: a.ram.slice(), Port: MissionPort, say, keep: {} });
  Object.assign(a.hooks, HOOKS);
  guard(a);
  b.vic.set(a.vic); b.vic[0x11] = a.vic[0x11] & 0x7F | a.cmp >> 1 & 0x80; b.vic[0x12] = a.cmp; b.vic[0x1A] = a.enable;
  b.colour.set(a.colour); b.sid.set(a.sidw);
  b.chips({ latch: a.latch, pra: a.pra, ddra: a.ddra, pra2: a.pra2, ddra2: a.ddra2, clock: a.cpu.cycles });
  b.P.i = 0;
  b.start(b.P.play());
  f = Math.ceil(a.cpu.cycles / F);
  const rooms = [];
  for (const [frames, stick] of [[400, DOWN], [40, 0], [300, RIGHT], [300, LEFT], [300, LEFT], [300, RIGHT]]) { leg(a, b, frames, stick); rooms.push(`${a.ram[0x1A]}:${a.ram[0x7E]}/${b.M[0x1A]}:${b.M[0x7E]}`); }
  if (rooms.some((r) => { const [x, y] = r.split('/'); return x !== y; })) { fails++; console.log('FAIL: the page is in another room: ' + rooms.join(', ')); }
  console.log(`the pace, passes on the C64 and on the page: ${got.join(', ')}`);
  if (worst > 0.05) { fails++; console.log('FAIL: the page runs at another pace'); }
}
process.exit(fails ? 1 : 0);
