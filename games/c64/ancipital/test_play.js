#!/usr/bin/env node
// Hold the Play tab's port of the whole game (reference/anc-port.js, loaded as play.html loads it)
// against the game's own code, in the kit's lockstep (kit/c64/lockstep.js), and its page runtime
// (reference/anc-play.js) against the game's pace.
//
// The game runs on the kit's C64 from the bytes in the committed listing, started at its BASIC
// line's SYS target ($0810, program_start), with the chips as the KERNAL leaves them after RUN:
// the video chip's modes at $1B, $C8 and $15, and CIA 1's timer A counting a jiffy and
// interrupting until the game turns it off for its own raster interrupt at line 257. Its
// interrupts come in through the KERNAL's entry and the vector at $0314, and the game's handler
// ends in the KERNAL's own at $EA31. The kit's machine has no ROM, so a hook there runs
// AncipitalPort.kernal, the same stand-in the port's handler ends in, and charges the cycles it
// says the ROM's handler takes, with its exit; another at $FF9F runs AncipitalPort.scnkey for the
// keyboard scan the help screen calls. make_room_rhythm ($4EDA) reads five bytes of the KERNAL
// ROM: a hook runs its fourteen instructions on the port's excerpt of those bytes
// (AncipitalPort.KERNAL_E000), with their cycles. Both stand-ins were checked against the ROM
// itself (agent-history.md). Each pass is one turn of the player ($45C0); at the start of every
// pass all of RAM is compared (the stack page aside), and so are colour RAM, the registers written
// to the video chip and the SID, and CIA 1's port A.
//
// The race. play_drums and sound_effects, in the interrupt, use the carry the main program had
// when the interrupt came: the snare's bit 0, which no rhythm plays, and bit 3 of the zap's pitch.
// Where the interrupt falls is the game's own business, so each of the port's handlers is given
// the carry the game's main program had, and how often that differed from the carry the port's
// main program last left (what the page gives it) is counted.
//
// The input, from fixed seeds, changed only where the port and the game stand at the same place
// (between the port's yields, where the lockstep resumes it). On the title, a key now and then
// (F1, F3, a letter, RETURN) and fire to play; in play, a stick held a random way for a random
// number of turns, with fire in it now and then; H, the help, let go and then a key to leave it;
// D held, the drums and the freeze; B, the bomb; the left arrow, a new game. Every so often the
// game is forced, in the game and the port alike, at the start of a turn: the leave flag, so that
// the player goes through the wall below him into the next room; one life left; the rooms done at
// 99 with the room's clock at its last count, so that the game is won. One session leaves the
// title alone until the attract demo runs, which ends at the title again or on the room the game
// cannot draw (room 68, when the demo picks it).
//
// Then the page's runtime against the game's pace, with the video chip taking its cycles on both:
// the start, the pace from the game's own state again and again (within 2 %), and a soak of the
// page alone for 20 minutes of play that must never stop or meet a stretch with no cost.
// PACE_DEBUG=1 prints each window of the pace, the interrupts' cycles apart from the main
// program's; PACE_NODMA=1 runs the pace with no cycles taken by the video chip.
//   node games/c64/ancipital/test_play.js [frames] [--cost] [--only <session>]
// frames is each lockstep session's length (default 4000; every routine must run at 4000 or
// more). With --cost it measures the costs the page's clock runs on and writes them into
// reference/anc-play.js (COST).
'use strict';
const path = require('path'), fs = require('fs'), ROOT = path.resolve(__dirname, '../../..');
const { Machine, loadListing } = require(path.join(ROOT, 'kit/c64/machine.js'));
const { Lockstep, describe } = require(path.join(ROOT, 'kit/c64/lockstep.js'));
const args = process.argv.slice(2);
const costAt = args.indexOf('--cost'), COSTING = costAt >= 0 && !!args.splice(costAt, 1);
const only = args.indexOf('--only'), ONLY = only >= 0 ? args.splice(only, 2)[1] : null;
const FRAMES = +args[0] || 4000;
let failed = 0;
const check = (name, ok) => { console.log((ok ? 'ok   ' : 'FAIL ') + name); if (!ok) failed++; };

// ---- the page's scripts, as play.html loads them
globalThis.C64Sid = null; globalThis.C64 = null;
const pageFile = path.join(__dirname, 'play.html');
const PAGE = fs.existsSync(pageFile) ? fs.readFileSync(pageFile, 'utf8') : '';
const srcs = [...PAGE.matchAll(/<script src="(reference\/anc-[^"]+\.js)"><\/script>/g)].map((x) => x[1]);
check('play.html loads reference/anc-port.js, then reference/anc-play.js', JSON.stringify(srcs) === JSON.stringify(['reference/anc-port.js', 'reference/anc-play.js']));
const load = (f) => require(path.join(__dirname, f));
const AP = load('reference/anc-port.js');
const AnPlay = fs.existsSync(path.join(__dirname, 'reference/anc-play.js')) ? load('reference/anc-play.js') : null;
const RAM = loadListing(path.join(__dirname, 'listing.json'));
const LISTING = JSON.parse(fs.readFileSync(path.join(__dirname, 'listing.json'), 'utf8'));
const A = {};
for (const r of LISTING.records) if (r.l) A[r.l] = r.a;

// ---- the game: the kit's C64 from the SYS, with the stand-ins for the ROM
// make_room_rhythm's cycles: its fourteen loads and stores, the ADC, EOR, AND and ORAs, and the RTS
const RHYTHM_CYCLES = 3 + 4 + 4 + 4 + 4 + 2 + 4 + 4 + 4 + 4 + 2 + 4 + 4 + 4 + 2 + 4 + 4 + 2 + 3 + 3 + 2 + 3 + 3 + 3 + 6;
// the keys pressed and let go in a session, by frame: the game's machine takes each where the port
// and the game stand at the same place (input, below). A copy the lockstep runs ahead to see what
// the game will read takes them as its frames come while it waits for a key (the loops at $5E3B,
// $5E47 and $5E4D, and wait_key_up), so that the wait ends in the copy too; elsewhere a stretch
// runs on the keys as they stood at its start, as the game's does
let PLAN = [];
const KEY_WAITS = [[0x5E3B, 0x5E43], [0x5E47, 0x5E52], [0x5FF8, 0x5FFD]];
class AncMachine extends Machine {
  constructor(o) { super(Object.assign({ cia: true, collide: true }, o)); this.setup(); }
  tick() {
    super.tick();
    const pc = this.cpu.pc;
    if (this.lookahead && KEY_WAITS.some(([a, b]) => pc >= a && pc <= b)) {
      for (const e of PLAN) {
        if (e.done || e.at > this.frames || this.applied.has(e)) continue;
        this.applied.add(e);
        if (e.down) this.keys.add(e.key); else this.keys.delete(e.key);
      }
    }
  }
  setup() {
    this.applied = new Set();
    // the BRK room 68 runs into, at $4100: on a C64 it drops to BASIC's READY. Here the processor
    // stops there for good, its interrupts off, two hooks in the KERNAL ROM's last bytes handing it
    // back and forth while the cycles pass
    this.hooks[0x4100] = (c) => { if (this.crashed === undefined) this.crashed = this.frames; c.i = 1; c.pc = 0xFFF0; return false; };
    this.hooks[0xFFF0] = (c) => { c.cycles += 32; c.pc = 0xFFF1; return false; };
    this.hooks[0xFFF1] = (c) => { c.cycles += 31; c.pc = 0xFFF0; return false; };
    const rd = (c) => (a) => c.rd(a), wr = (c) => (a, v) => c.wr(a, v);
    this.hooks[0xEA31] = (c) => { const cy = AP.kernal(rd(c), wr(c)); this.leave(22 + cy); return false; };
    this.hooks[0xFF9F] = (c) => { const cy = AP.scnkey(rd(c), wr(c)); c.rts(); c.cycles += 6 + cy; return false; };
    // make_room_rhythm, instruction by instruction, on the excerpt of the KERNAL it reads
    this.hooks[0x4EDA] = (c) => {
      const K = AP.KERNAL_E000, M = c.m, x = M[A.room_number];
      let a = K[x]; M[A.snare_bars] = a;
      const s = a + K[x + 1] + c.c; a = s & 255; c.c = s >> 8; M[A.snare_bar_2] = a;
      a ^= 0xFF; M[A.snare_bar_3] = a; a &= K[x + 2]; M[A.snare_bar_4] = a;
      a = K[x + 3] | 0xAA; M[A.bass_bars] = a; M[A.bass_bar_3] = a;
      a = K[x + 4] | 0xAA; M[A.bass_bar_2] = a; M[A.bass_bar_4] = a;
      M[A.drum_wait] = 1; M[A.drum_bar] = 1; M[A.snare_bits] = 0; M[A.bass_bits] = 0; M[A.drum_step] = 0;
      c.x = x; c.a = 0; c.z = 1; c.n = 0;
      c.rts(); c.cycles += RHYTHM_CYCLES; return false;
    };
  }
  static restore(s, o) { const m = Machine.restore(s, o); Object.setPrototypeOf(m, AncMachine.prototype); m.setup(); return m; }
}
function machine(dma = !COSTING) {
  const vic = { regs: new Array(64).fill(0), irq: 0 };
  vic.regs[0x11] = 0x1B; vic.regs[0x16] = 0xC8; vic.regs[0x18] = 0x15;
  const m = new AncMachine({ ram: RAM.slice(), pc: 0x0810, vic, passAt: 0x45C0, port: { dir: 0x2F, data: 0x37 }, dma });
  // CIA 1's timer A as the KERNAL leaves it: $4025, continuous, its interrupt on
  m.ioWrite(0xDC0D, 0x7F); m.ioWrite(0xDC04, 0x25); m.ioWrite(0xDC05, 0x40); m.ioWrite(0xDC0D, 0x81); m.ioWrite(0xDC0E, 0x11);
  return m;
}
{
  const P = AP.create(new Uint8Array(65536));
  check('the port has its own handler for the game\'s interrupt ($4084) and the KERNAL\'s ($EA31)',
    [0x4084, 0xEA31].every((a) => typeof P.irqs[a] === 'function'));
}

// the game's routines: every label of its code, but for a branch's target
const ROUTINES = LISTING.records.filter((r) => r.t === 'code' && r.l && !/^b_/.test(r.l)).map((r) => [r.a, r.l]);
// labels on code no path of the game reaches, each with its reason
const NEVER = {
  install_interrupts: 'start_game falls into it at $4046 rather than calling it, and the hook counts arrivals at the label',
};

// the keys the game reads, by the KERNAL's numbers (row x 8 + column)
// where the random numbers ($CE00) hold 68
const CRASH_INDEX = 131;
const KEY = { F1: 4, F3: 5, RETURN: 1, A: 0x0A, H: 0x1D, B: 0x1C, D: 0x12, LEFT: 0x39, SPACE: 0x3C, Q: 0x3E };

// ---- one lockstep session
const reached = new Set();
const mainRows = [], irqRows = [];          // with --cost
function session(name, seed, opts = {}) {
  let s = seed;
  const rnd = () => (s = (Math.imul(s, 1103515245) + 12345) & 0x7FFFFFFF) / 0x7FFFFFFF;
  const int = (n) => Math.floor(rnd() * n);
  const m = machine(), P = AP.create(new Uint8Array(65536));
  for (const [a, l] of ROUTINES) {
    const prev = m.hooks[a];
    m.hooks[a] = prev ? (c) => { reached.add(l); return prev(c); } : () => { reached.add(l); return false; };
  }
  // the carry the main program had when each of the game's frame interrupts came
  const carries = [];
  let raced = 0, irqsN = 0;
  const take = m.take;
  m.take = function (v) {
    const h = this.ram[0x314] | this.ram[0x315] << 8;
    if (h === 0x4084) carries.push(this.cpu.c);
    if (COSTING) { irqT0 = this.cpu.cycles; irqKeyNow = AnPlay.irqKey(this.ram); }
    return take.call(this, v);
  };
  // with --cost: each interrupt the game takes, its cycles from the take to the KERNAL's handler
  // at $EA31, which the page works out for itself, and the routines the port's handler called
  let irqT0 = -1, irqKeyNow = '', mainCalls = {}, irqCalls = null;
  const gameIrqs = [], portIrqs = [];
  if (COSTING) {
    const hook = m.hooks[0xEA31];
    m.hooks[0xEA31] = function (c) {
      if (irqT0 >= 0) {
        const R = m.ram, on = [0, 1, 2, 3, 4, 5, 6, 7].filter((x) => R[A.object_on + x]).length;
        gameIrqs.push({ key: irqKeyNow, cycles: m.cpu.cycles - irqT0 });
        irqT0 = -1;
      }
      return hook.call(this, c);
    };
    P.onCall = (k, args) => {
      const t = P.inIrq ? irqCalls : mainCalls;
      if (!t) return;
      t[k] = (t[k] || 0) + 1;
      const u = AnPlay.UNITS[k];
      if (u) u(P.M, args).forEach((n, i) => { if (n) t[k + '#' + i] = (t[k + '#' + i] || 0) + n; });
    };
  }
  const portIrq = (f) => { irqCalls = {}; const k = f(); if (COSTING) portIrqs.push(irqCalls); irqCalls = null; return k; };
  P.irq_kernal = P.irqs[0xEA31];
  const irqs = {
    0x4084: () => { const c = carries.shift(); irqsN++; if (c !== P.C) raced++; if (c !== undefined) P.C = c; return portIrq(() => P.irqs[0x4084]()); },
    0xEA31: () => portIrq(() => P.irq_kernal()),
  };
  const seen = {}, forced = { leave: 0, life: 0, won: 0, room: 0, item: 0, crash: 0 }, pressed = {};
  const count = (k) => { seen[k] = (seen[k] || 0) + 1; };
  // the input: decided where the lockstep resumes the port, so that what the port reads next and
  // what the game reads on its way there are the same
  let g = m, last = 0, titlePasses = 0, demoTurns = 0, demoRooms = 0, turns = 0, span = 0, held = 0x1F;
  PLAN = [];
  // a key held for some frames, from some frames on
  const press = (k, frames, after = 0) => {
    pressed[k] = (pressed[k] || 0) + 1;
    const at = g.frames + after;
    PLAN.push({ at, key: KEY[k], down: true }, { at: at + frames, key: KEY[k], down: false });
  };
  const busy = () => PLAN.some((e) => !e.done);
  const both = (a, v) => { g.ram[a] = v; P.M[a] = v; };
  let quiet = 0;                                          // frames before the next key
  function input(y) {
    for (const e of PLAN) {
      if (e.done || e.at > g.frames) continue;
      e.done = true;
      if (e.down) g.keys.add(e.key); else g.keys.delete(e.key);
    }
    if (!y || y.cp === undefined) return;
    const before = last;
    last = y.cp;
    count(y.cp.toString(16));
    if (y.cp === 0xC8DE) {                                // a pass of the title
      titlePasses++;
      g.joy = 0x1F;
      if (busy() || g.frames < quiet) return;
      if (opts.demo && seen.cb01 === undefined) return;   // left alone until the demo runs
      const n = titlePasses % 40;
      if (n === 10 && opts.titleKeys) { press(opts.titleKeys[int(opts.titleKeys.length)], 2 + int(6)); quiet = g.frames + 20; }
      else if (n === 30 && !opts.noFire) { g.joy = 0x0F; titlePasses = 0; quiet = g.frames + 60; }
    } else if (y.cp === 0xCB01) {                          // the demo picks a room
      // the random number that picks room 68, the room the game cannot draw
      if (opts.crash && !forced.crash) { forced.crash++; both(A.random_index, CRASH_INDEX); }
    } else if (y.cp === 0xCB29) {                          // a turn of the attract demo
      if (before === 0xCB01) demoRooms++;
      demoTurns++;
      if (opts.demoLeave && demoTurns === opts.demoLeave) press(opts.demoKey || 'Q', 4);
    } else if (y.cp === 0x45C0) {                          // a turn of play
      turns++;
      if (--span <= 0) { held = [0x1F, 0x1E, 0x1D, 0x1B, 0x17, 0x0F, 0x0B, 0x07, 0x0E, 0x0D][int(10)]; span = 1 + int(40); }
      g.joy = held;
      if (busy()) return;
      const due = (every) => every && turns % every === every >> 1;
      if (due(opts.helpEvery)) { const h = 3 + int(10); press('H', h); press('SPACE', 2 + int(5), h + 20 + int(40)); }
      else if (due(opts.drumsEvery)) press('D', 2 + int(30));
      else if (due(opts.bombEvery)) press('B', 2 + int(4));
      else if (due(opts.restartEvery)) press('LEFT', 2 + int(4));
      else if (due(opts.leaveEvery)) {
        // the leave flag, when the room below the player is on the map and is not room 68
        const r = g.ram[A.room_number], d = g.ram[A.object_gravity] >> 1, step = [-10, 1, 10, -1][d], to = r + step;
        if (to >= 0 && to < 100 && to !== 68 && (Math.abs(step) !== 1 || Math.floor(to / 10) === Math.floor(r / 10))) { forced.leave++; both(A.leave_flag, 0xFF); }
      } else if (due(opts.roomEvery)) {
        // the leave flag, with the room set to the one before a room the list names, so that the
        // player arrives there (with its place on the minimap)
        const to = opts.rooms[forced.room % opts.rooms.length], d = g.ram[A.object_gravity] >> 1, from = to - [-10, 1, 10, -1][d];
        if (from >= 0 && from < 100 && from !== 68 && (Math.abs(from - to) === 10 || Math.floor(from / 10) === Math.floor(to / 10))) {
          forced.room++;
          both(A.room_number, from); both(A.west_count, (to % 10 - [0, 1, 0, -1][d]) & 255);
          both(A.north_count, (Math.floor(to / 10) - [-1, 0, 1, 0][d]) & 255); both(A.leave_flag, 0xFF);
        }
      } else if (due(opts.itemEvery)) {
        // the player moved onto a creature that is an item (a goat or a key), if the room has one out
        for (let x = 1; x < 8; x++) {
          if (!g.ram[A.object_on + x] || !g.ram[A.type_item + g.ram[A.slot_type + x]]) continue;
          forced.item++; both(A.object_x, g.ram[A.object_x + x]); both(A.object_y, g.ram[A.object_y + x]);
          break;
        }
      } else if (due(opts.lifeEvery) && g.ram[A.lives] > 1) {
        forced.life++; both(A.lives, 1);
        // and, now and then, rooms done and a score, so that the best score is beaten or kept
        if (opts.score && int(2)) {
          both(0x0446, 0x30 + int(10)); both(0x0447, 0x30 + int(10));
          for (let x = 0; x < 7; x++) both(0x0406 + x, 0x30 + int(10));
        }
      }
      else if (due(opts.wonEvery)) {
        const r = g.ram[A.room_number];
        if (g.ram[A.room_clock + r] && g.ram[A.room_clock + r] !== 0xFF) {
          forced.won++;
          both(0x0446, 0x39); both(0x0447, 0x39); both(A.room_clock + r, 1); both(A.clock_wait, 1);
        }
      }
    }
  }
  const program = (p) => (function* () {
    const gen = p.program();
    let r = gen.next();
    while (!r.done) {
      const v = yield r.value;
      // not inside a stretch of the game's busy loops ({ cycles }), where the game and the port
      // stand together but a copy the lockstep ran ahead from the stretch's start has already read on
      if (!r.value || r.value.cycles === undefined) input(r.value);
      r = gen.next(v);
    }
  })();
  const ls = new Lockstep({ machine: m, port: P, program, checkpoints: P.CHECKPOINTS, irqs,
    irqBytes: P.irqBytes, chips: ['colour', 'vic', 'sid', 'cia'], entry: 0x0810, maxFrames: 1500, passAt: opts.passAt || 0x45C0,
    // with --cost: each stretch's cycles of the game's own, its interrupts out, less the port's own
    // { cycles } and the turns of its polling loops (a line each, the interrupts in them out)
    timing: COSTING ? (t) => {
      if (t.from !== undefined && t.to !== undefined) {
        const polled = Math.max(0, t.polls * AnPlay.LINE - t.irqCycles);
        mainRows.push({ key: AnPlay.stretch(t.from, t.to), cycles: t.cycles - t.estimate - polled, calls: mainCalls });
      }
      mainCalls = {};
    } : undefined });
  const t0 = Date.now(), frames = opts.frames || FRAMES;
  const r = ls.run({
    passes: 1e9,
    onFrame: (f, gm) => { g = gm; if (f >= frames || P.crashed) ls.stopped = true; },
  });
  // the demo's room 68: the game writes a creature over its own code and runs on into the BRK at
  // $4100; the port stops where spawn_creature finds no slot, in the same turn
  // (the game, run on alone for a few frames from where the port stopped)
  if (P.crashed) for (let f = 0; f < 10 && m.crashed === undefined; f++) m.runFrames(1);
  const crashed = !!P.crashed && m.crashed !== undefined && m.ram[A.room_number] === 68;
  if (crashed) r.ok = true;
  if (COSTING) for (let i = 0; i < Math.min(gameIrqs.length, portIrqs.length); i++) irqRows.push({ key: gameIrqs[i].key, cycles: gameIrqs[i].cycles, calls: portIrqs[i] });
  const ok = (r.ok || crashed) && (m.frames >= frames || crashed);
  const n = (k) => seen[k] || 0;
  check(`${name}: ${r.passes} ${{ 0x45C0: 'turns of play', 0xCB29: 'turns of the demo', 0xC8DE: 'passes of the title' }[opts.passAt || 0x45C0]} in ${m.frames} frames, memory and chips the same at the start of each; ` +
    `${n('c800')} titles, ${demoRooms} demo rooms, ${n('4032')} new games, ${n('42c9')} rooms entered, ${n('4b5f')} left, ${n('47fd')} lives lost, ` +
    `${n('5e6b')} help screens, ${n('5f5a')} bombs, ${n('ca58')} games over, ${n('cb88')} games won` +
    (crashed ? ', then the demo\'s room 68 and the crash' : '') +
    `; keys ${Object.entries(pressed).map(([k, v]) => k + ' ' + v).join(', ') || 'none'}; forced: leave ${forced.leave}, another room ${forced.room}, onto an item ${forced.item}, last life ${forced.life}, won ${forced.won}` + (opts.crash ? `, room 68 in the demo ${forced.crash}` : '') +
    `; the carry differed at ${raced} of ${irqsN} interrupts (${((Date.now() - t0) / 1000).toFixed(0)} s)`, ok);
  if (!ok) console.log([].concat(describe(r)).join('\n'));
  return { m, P, r, seen };
}

const SESSIONS = [
  ['play', 1, { titleKeys: ['A', 'RETURN'], leaveEvery: 300, helpEvery: 500, drumsEvery: 700, lifeEvery: 1500 }],
  ['the keys', 2, { titleKeys: ['F1', 'F3', 'A', 'RETURN', 'SPACE'], helpEvery: 150, drumsEvery: 200, bombEvery: 400, restartEvery: 900, leaveEvery: 250 }],
  ['the endings', 3, { titleKeys: ['F3'], wonEvery: 400, lifeEvery: 250, bombEvery: 300, leaveEvery: 120, score: true }],
  ['the title', 7, { titleKeys: ['F1', 'F3', 'A', 'RETURN', 'SPACE', 'H', 'D', 'LEFT'], noFire: true, passAt: 0xC8DE, frames: FRAMES / 2 }],
  ['the demo', 4, { demo: true, titleKeys: ['F1'], demoLeave: 900, frames: FRAMES * 1.5, passAt: 0xCB29 }],
  ['the whole demo', 9, { demo: true, frames: FRAMES * 1.5, passAt: 0xCB29 }],
  ['the rooms', 5, { titleKeys: ['A'], rooms: [7, 25, 15, 32, 17, 56, 61, 31, 94, 80], roomEvery: 350, itemEvery: 40, leaveEvery: 500 }],
  ['room 68', 6, { demo: true, crash: true, passAt: 0xCB29 }],
];
for (const [name, seed, opts] of SESSIONS) if (!ONLY || name === ONLY) session(name, seed, opts);
if (!ONLY && FRAMES >= 4000) {
  const missed = ROUTINES.map(([, l]) => l).filter((l) => !reached.has(l) && !NEVER[l]);
  check('every routine of the game ran in a session' + (missed.length ? ': not ' + missed.join(', ') : ''), !missed.length);
}

// ---- --cost: the costs the page's clock runs on, fitted by least squares with every cost at least
// 0 (projected coordinate descent on the normal equations): a base for each stretch and for each
// interrupt handler, and a cost a call for each of the port's routines, shared by the main
// program and the interrupt
if (COSTING) {
  const rows = [...mainRows.map((x) => Object.assign({ base: 'y:' + x.key }, x)), ...irqRows.map((x) => Object.assign({ base: 'i:' + x.key }, x))];
  const bases = [...new Set(rows.map((x) => x.base))].sort(), fns = [...new Set(rows.flatMap((x) => Object.keys(x.calls)))].sort();
  const d = bases.length + fns.length, G = Array.from({ length: d }, () => new Float64Array(d)), h = new Float64Array(d);
  for (const x of rows) {
    const row = [[bases.indexOf(x.base), 1], ...Object.entries(x.calls).map(([n, c]) => [bases.length + fns.indexOf(n), c])];
    for (const [i, a] of row) { h[i] += a * x.cycles; for (const [j, b] of row) G[i][j] += a * b; }
  }
  const w = new Float64Array(d);
  for (let it = 0; it < 4000; it++) for (let i = 0; i < d; i++) {
    if (!G[i][i]) continue;
    let g = -h[i];
    for (let j = 0; j < d; j++) g += G[i][j] * w[j];
    w[i] = Math.max(0, w[i] - g / G[i][i]);
  }
  const cost = { '@yield': {}, '@fn': {}, '@irq': {} };
  bases.forEach((k, i) => { cost[k[0] === 'y' ? '@yield' : '@irq'][k.slice(2)] = Math.round(w[i]); });
  fns.forEach((n, i) => { const c = Math.round(w[bases.length + i]); if (c) cost['@fn'][n] = c; });
  const fit = (x) => cost[x.base[0] === 'y' ? '@yield' : '@irq'][x.base.slice(2)] + Object.entries(x.calls).reduce((t, [n, c]) => t + c * (cost['@fn'][n] || 0), 0);
  for (const [name, rs] of [['stretches', rows.filter((x) => x.base[0] === 'y')], ['interrupts', rows.filter((x) => x.base[0] === 'i')]]) {
    const got = rs.reduce((t, x) => t + x.cycles, 0), made = rs.reduce((t, x) => t + fit(x), 0);
    const err = rs.reduce((t, x) => t + Math.abs(fit(x) - x.cycles), 0) / rs.length;
    console.log(`     ${rs.length} ${name}: the fit's total ${((made / got - 1) * 100).toFixed(2)} % from the game's, ${err.toFixed(0)} cycles out on average`);
  }
  if (process.env.COST_DEBUG) {
    const by = new Map();
    for (const x of rows) { const b = by.get(x.base) || [0, 0, 0, 0]; b[0]++; b[1] += x.cycles; b[2] += fit(x); b[3] += Math.abs(fit(x) - x.cycles); by.set(x.base, b); }
    for (const [k, b] of [...by].sort((a, c) => c[1][3] - a[1][3])) console.log(`     ${k}: ${b[0]} rows, game ${b[1]}, fit ${Math.round(b[2])} (${((b[2] / b[1] - 1) * 100).toFixed(1)} %), ${Math.round(b[3] / b[0])} out on average`);
    console.log(JSON.stringify(cost));
  }
  const file = path.join(__dirname, 'reference/anc-play.js');
  const src = fs.readFileSync(file, 'utf8');
  const out = src.replace(/  const COST = .*;\n/, '  const COST = ' + JSON.stringify(cost) + ';\n');
  check('the costs written into reference/anc-play.js: ' + Object.keys(cost['@yield']).length + ' stretches, ' + Object.keys(cost['@fn']).length + ' routines, ' + Object.keys(cost['@irq']).length + ' interrupt handlers', out !== src || src.includes(JSON.stringify(cost)));
  fs.writeFileSync(file, out);
}
const P0 = AP.create(new Uint8Array(65536));
const AnP = COSTING ? (delete require.cache[require.resolve('./reference/anc-play.js')], load('reference/anc-play.js')) : AnPlay;
require(path.join(ROOT, 'site/lib/collide.js'));

// ---- the pace: the page's runtime against the game, both from the SYS with the video chip taking
// its cycles (machine.js, dma), as a C64's does. Fire starts the game from the title at frame 100;
// in play the stick follows a pattern by the turn's number.
const missingCost = new Set();
const watch = (o, pre) => new Proxy(o, { get: (t, k) => { if (typeof k === 'string' && !(k in t)) missingCost.add(pre + k); return t[k]; } });
const pageCost = () => ({ '@yield': watch(AnP.COST['@yield'], ''), '@irq': watch(AnP.COST['@irq'], 'irq '), '@fn': AnP.COST['@fn'] });
const WALK = (n) => [0x1F, 0x1B, 0x17, 0x0F, 0x1E, 0x1D][(n >> 5) % 6];
const startFire = (o) => { o.joy = o.frames >= 100 && o.frames < 130 ? 0x0F : 0x1F; };
// The start: the two play the same game, turn by turn, until a creature's random choice or a
// collision falls a line apart; the first turn must come at the same frame, and the two stay
// within a frame of each other for a few hundred turns.
function start(name, opts) {
  const N = 500, F = AnP.FRAME, a = [], b = [];
  const m = machine(true);
  m.onPass = (g) => { a.push(g.cpu.cycles); g.joy = opts.stick(a.length); };
  for (let f = 0; f < 20000 && a.length < N; f++) { if (!a.length) startFire(m); m.runFrames(1); }
  const S = AnP.create({ M: RAM.slice(), Port: AP, Collide: globalThis.C64Collide, cost: pageCost(), onPass: (S) => { b.push(S.clock); S.joy = opts.stick(b.length); } });
  for (let f = 0; f < 20000 && b.length < N; f++) { if (!b.length) startFire(S); S.run((f + 1) * F); }
  let same = 0;
  while (same < Math.min(a.length, b.length) - 1 && Math.abs((b[same + 1] - b[0]) - (a[same + 1] - a[0])) < F) same++;
  check(`the start, ${name}: the page and the game reach the first turn at frames ${(b[0] / F).toFixed(1)} and ${(a[0] / F).toFixed(1)}, ` +
    `and stay within a frame of each other for ${same} turns`, Math.abs((b[0] - a[0]) / F) < 3 && same >= opts.same);
}
// The pace in step. Played for longer, the two games part, so the pace is measured from the
// game's own state over and over: at every 200th turn the page takes the game's memory and chips
// as they stand at the start of the game's turn, then both run on for 100 turns, the same game,
// and the cycles each took are added up. A window in which either side lost a life or left the
// room is left out, as the two games have parted there.
function paceInStep(name, opts) {
  const K = 200, W = 100, N = opts.windows, dma = !process.env.PACE_NODMA;
  const m = machine(dma);
  let mp = 0, mTarget = 0, oddM = false, oddP = false;
  m.onPass = (g) => { mp++; g.joy = opts.stick(mp); return mp === mTarget; };
  for (const x of P0.CHECKPOINTS) if (x !== 0x45C0 && x !== 0x45DD) { const prev = m.hooks[x]; m.hooks[x] = (c) => { oddM = true; return prev ? prev(c) : false; }; }
  const S = AnP.create({ M: RAM.slice(), Port: AP, Collide: globalThis.C64Collide, cost: pageCost(), dma, onPass: (S) => { S.joy = opts.stick(S.passes); },
    onCheckpoint: (x) => { if (x !== 0x45C0 && x !== 0x45DD) oddP = true; } });
  const toMachine = (n) => { mTarget = n; for (let f = 0; mp < n; f++) { if (!mp) startFire(m); m.runCycles(AnP.LINE * 8); if (f > 4e6) throw new Error('the game reached no turn ' + n); } };
  const toPage = (n) => { for (let k = 0; S.passes < n; k++) { if (!S.passes) startFire(S); S.step(); if (k > 4e6) throw new Error('the page reached no turn ' + n); } };
  let gm = 0, gp = 0, windows = 0, worst = 0, parted = 0, gi = 0, pi = 0, gn = 0, pn = 0;
  const DBG = process.env.PACE_DEBUG, { Profiler, routines } = require(path.join(ROOT, 'kit/cpu/profile.js'));
  const prof = DBG ? new Profiler({ machine: m, routines: routines(LISTING) }) : null;
  let mIrqs = 0; if (DBG) { const prev = m.hooks[0x4084]; m.hooks[0x4084] = (c) => { mIrqs++; return prev ? prev(c) : false; }; }
  for (let w = 1; w <= N; w++) {
    const at = w * K;
    toMachine(at); toPage(at);
    // the page takes the game's memory, its chips' registers, its collisions and its carry (the
    // machine keeps the raster's compare line and the interrupts enabled apart from the rest)
    S.M.set(m.ram); S.vic.set(m.vic); S.colour.set(m.colour); S.sid.set(m.sidw);
    S.vic[0x12] = m.cmp & 255; S.vic[0x11] = (S.vic[0x11] & 0x7F) | (m.cmp >> 1 & 0x80); S.vic[0x1A] = m.enable;
    S.collide.load(m.collide.save()); S.collide.at(S.clock);
    S.P.C = m.cpu.c; S.P.I = m.cpu.i;
    const m0 = m.cpu.cycles, p0 = S.clock, pi0 = S.irqCycles, pn0 = S.irqs;
    if (prof) prof.take(); const mn0 = mIrqs;
    oddM = oddP = false;
    toMachine(at + W); toPage(at + W);
    const dm = m.cpu.cycles - m0, dp = S.clock - p0;
    if (oddM || oddP) { parted++; continue; }
    if (DBG) { const t = prof.take(); gi += t.irq; pi += S.irqCycles - pi0; gn += mIrqs - mn0; pn += S.irqs - pn0;
      console.log(`     window ${w}: game ${dm} (irq ${t.irq} in ${mIrqs - mn0}), page ${dp} (irq ${S.irqCycles - pi0} in ${S.irqs - pn0}); main ${dm - t.irq} vs ${dp - (S.irqCycles - pi0)}`); }
    gm += dm; gp += dp; windows++;
    worst = Math.max(worst, Math.abs(dp / dm - 1));
  }
  const off = gp / gm - 1;
  if (DBG) console.log(`     interrupts: game ${gi} in ${gn} (${(gi / gn).toFixed(0)} each), page ${pi} in ${pn} (${(pi / pn).toFixed(0)} each); main: game ${gm - gi}, page ${gp - pi} (${(((gp - pi) / (gm - gi) - 1) * 100).toFixed(2)} %)`);
  check(`the pace in step, ${name}: ${windows} windows of ${W} turns of plain play from the game's own state (${parted} more left out), ` +
    `the page ${(gp / AnP.FRAME).toFixed(1)} frames and the game ${(gm / AnP.FRAME).toFixed(1)} (${(off * 100).toFixed(2)} %; the worst window ${(worst * 100).toFixed(1)} %)`,
    Math.abs(off) < 0.02 && worst < 0.08 && windows >= N / 2);
}
start('standing still', { stick: () => 0x1F, same: 300 });
start('walking and jumping', { stick: WALK, same: 150 });
paceInStep('standing still', { windows: 20, stick: () => 0x1F });
paceInStep('walking and jumping', { windows: 20, stick: WALK });

// ---- the soak: the page alone, as a reader plays it, for 20 minutes of the game's time: the stick
// and fire at random, now and then a key (the help, the drums, the bomb, a new game, F1 and F3 on
// the title), and long spells of nothing, so that the attract demo runs. It must keep going (or
// stop where the game itself crashes, in room 68), and every stretch it meets must have a cost.
{
  let seed = 11;
  const rnd = (n) => { seed = (seed * 1103515245 + 12345) >>> 0; return (seed >>> 8) % n; };
  const SOAK = 20 * 60 * 50, F = AnP.FRAME;
  const S = AnP.create({ M: RAM.slice(), Port: AP, Collide: globalThis.C64Collide, cost: pageCost() });
  const T0 = Date.now();
  let held = 0, idle = 0, key = -1, crashedAt = -1;
  for (let f = 0; f < SOAK; f++) {
    if (idle) { idle--; S.joy = 0x1F; }
    else if (!held) {
      held = 1 + rnd(120); S.joy = [0x1F, 0x1B, 0x17, 0x0F, 0x1E, 0x1D, 0x0B, 0x07][rnd(8)];
      if (!rnd(40)) idle = 3000 + rnd(3000);
      if (key < 0 && !rnd(12)) { key = [KEY.H, KEY.D, KEY.B, KEY.LEFT, KEY.F1, KEY.F3, KEY.SPACE, KEY.A][rnd(8)]; S.keys.add(key); }
      else if (key >= 0) { S.keys.delete(key); key = -1; }
    } else held--;
    S.run((f + 1) * F);
    if (S.crashed) { crashedAt = f; break; }
  }
  check(`the soak: the page played ${crashedAt < 0 ? '20 minutes of the game' : (crashedAt / 3000).toFixed(1) + ' minutes, to the crash in room 68,'} in ${((Date.now() - T0) / 1000).toFixed(0)} s, ` +
    `${S.passes} turns and ${S.irqs} interrupts`, S.frames >= (crashedAt < 0 ? SOAK : crashedAt) && S.irqs > S.frames * 0.9);
}
check('every stretch and interrupt handler the page met has a cost' + (missingCost.size ? ': missing ' + [...missingCost].slice(0, 12).join(', ') : ''), !missingCost.size);
process.exit(failed ? 1 : 0);
