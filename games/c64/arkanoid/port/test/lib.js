'use strict';
// What the port's tests share: the game on the kit's C64 (kit/c64/machine.js, with the CIAs' timers
// and the cycles the video chip takes), started where the loader jumps ($9400) on the listing's
// memory, and players for it.
const path = require('path');
const GAME = path.resolve(__dirname, '../..'), REPO = path.resolve(GAME, '../../..');
const { Machine, KEY, FRAME, LINE, LINES, loadListing } = require(path.join(REPO, 'kit/c64/machine.js'));
const N = require(path.join(GAME, 'port/src/names.js')) && globalThis.ArkanoidNames;
const START = 0x9400, PASS = 0xB477;

function rng(seed) {
  let s = (seed >>> 0) || 1;
  return n => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return Math.floor(s / 4294967296 * n); };
}
// The k-th look bounce_reangle takes at the beam ($AF87). The line it finds depends on the cycle, so
// the port, which runs on no cycles, could not be given the same: both get this one instead.
const beam = k => (k * 7 + (k >> 2)) & 255;
class Game extends Machine {
  constructor(o) { super(o); this.pot = [0x80, 0x80]; this.looks = 0; this.steady = !!o.steady; }
  ioRead(a) {
    if (a === 0xD012 && this.steady && this.cpu.pc >= 0xAF87 && this.cpu.pc <= 0xAF8A) return beam(this.looks++);
    if (a === 0xD419 || a === 0xD41A) return this.pot[a - 0xD419];
    return super.ioRead(a);
  }
  save() { return Object.assign(super.save(), { pot: this.pot.slice(), looks: this.looks, steady: this.steady }); }
  static restore(s, o) { const m = Object.setPrototypeOf(super.restore(s, o), Game.prototype); m.pot = s.pot.slice(); m.looks = s.looks; m.steady = s.steady; return m; }
}
function memory() { return loadListing(path.join(GAME, 'listing.json')); }
function boot(o = {}) {
  return new Game(Object.assign({ ram: memory(), pc: START, passAt: PASS, port: { dir: 0x2F, data: 0x35 }, dma: true, cia: true, sid: '6581' }, o));
}
// A player: f(view) sets the sticks, the paddles and the keys once a frame, as someone at the game
// would. view has joy, joy1 (active low), pot, keys (a Set of key numbers) and M.
//   idle    nothing at all: the title and the attract mode, over and over
//   joy, keys, paddles, mouse    a game by that control; mice, two players with a mouse each
//   two     two players on one stick; sticks, two players with one each; both, two on the paddles
//   absent  a game started, and then nobody there
//   menu    every choice of the menu tried, and then a game
const SETUP = { joy: 'J', keys: 'K', paddles: 'P', mouse: 'N', mice: 'N2D', two: 'J2', sticks: 'J2D', both: 'P2', absent: 'J', menu: 'NJKP12D1DJ2KPN1DDJ' };
function player(kind, seed) {
  const r = rng(seed * 7919 + 13), setup = SETUP[kind];
  let n = 0, tap = 0, at = 0, aim = 0, menu = 0;
  const DEV = { 0: 'mouse', 1: 'joy', 2: 'keys', 3: 'paddles' };
  return v => {
    n++;
    const M = v.M;
    if (kind === 'idle') return;
    const still = () => { v.joy = v.joy1 = 0x1F; v.keys.clear(); };
    if (tap > 0) { if (--tap === 0) still(); return; }
    if (v.stage === 'title') { still(); at = 0; menu = 0; if (n % 60 === 0) { v.joy = 0x0F; tap = 20; } return; }
    if (v.stage === 'menu') {
      still();
      if (++menu % 8) return;
      if (at < setup.length) { v.keys.add(KEY[setup[at++]]); tap = 5; return; }
      fire(v, true); tap = 6;
      return;
    }
    still();
    if (v.stage !== 'play' || kind === 'absent') return;
    // under the lowest ball, now and then a little off, now and then nowhere near
    const dev = DEV[M[N.input_device]], p = M[N.current_player];
    if (n % 40 === 0) aim = r(5) === 0 ? r(80) - 40 : r(24) - 12;
    let low = -1;
    for (let x = 0; x < 3; x++) if (M[N.ball_active + x] && (low < 0 || M[N.ball_y + x] > M[N.ball_y + low])) low = x;
    let want = (low < 0 ? 0x80 : M[N.ball_x + low]) + aim;
    if (M[N.capsule_type] && r(8)) want = M[N.capsule_x];
    if (M[N.break_state]) want = 0xF0;
    const d = want - M[N.vaus_x];
    if (dev === 'paddles') v.pot[p] = 255 - Math.max(0, Math.min(255, want));
    else if (dev === 'mouse') v.pot[0] = r(3) ? 0 : 0xFF;
    else if (Math.abs(d) > 5) way(v, dev, p, d < 0);
    if (r(6) === 0) fire(v, true);
  };
  function port(v) { return v.M[N.two_devices] && v.M[N.current_player] ? 'joy' : 'joy1'; }
  function way(v, dev, p, left) {
    if (dev === 'keys') v.keys.add(left ? KEY.LSHIFT : KEY.RSHIFT);
    else v[port(v)] &= left ? ~4 : ~8;
  }
  function fire(v) {
    const dev = DEV[v.M[N.input_device]];
    if (dev === 'keys') v.keys.add(KEY.SPACE);
    else if (dev === 'paddles') v.joy1 &= v.M[N.current_player] ? ~8 : ~4;
    else if (dev === 'mouse') v.pot[0] = v.pot[0] === 0xFF ? 0 : 0xFF;
    else v[port(v)] &= ~0x10;
  }
}
// where the game is, from the screen it shows and the program's stack: the menu's marker, play
const view = m => ({ M: m.ram, keys: m.keys, pot: m.pot, get joy() { return m.joy; }, set joy(x) { m.joy = x & 0x1F; }, get joy1() { return m.joy1; }, set joy1(x) { m.joy1 = x & 0x1F; },
  get stage() { return stage(m.ram, m.vic); } });
function stage(M, vic) {
  if (vic[0x11] & 0x20) return 'title';
  if (M[0xC006 + 40 * 0] === (0x53 & 0x3F) && M[0xC007] === (0x45 & 0x3F)) return 'menu';
  return M[0xC028] >= 0xF1 ? 'play' : 'text';
}
module.exports = { GAME, REPO, START, PASS, KEY, FRAME, LINE, LINES, Game, N, memory, boot, beam, rng, player, view, stage };
