'use strict';
// What the port's tests share: the game on the kit's C64 (kit/c64/machine.js, with the cycles the
// video chip takes, the timers of the panel's split and the clock the hatches read), started at its
// first instruction ($1000) on the listing's memory, and players for it.
const path = require('path');
const GAME = path.resolve(__dirname, '../..'), REPO = path.resolve(GAME, '../../..');
const { Machine, KEY, FRAME, LINE, LINES, loadListing } = require(path.join(REPO, 'kit/c64/machine.js'));
const N = require(path.join(GAME, 'port/src/names.js')) && globalThis.CitadelNames;
const START = 0x1000, PASS = 0x11D8;
// sort_sprites sorts on the stack page, inside the interrupt
const SORT = [[0xAA12, 0xAB5A]];

const memory = () => loadListing(path.join(GAME, 'listing.json'));
function boot(opts = {}) {
  const m = new Machine(Object.assign({ ram: memory(), pc: START, passAt: PASS, dma: true, cia: true, tod: true, stackData: SORT, port: { dir: 0x2F, data: 0x35 } }, opts));
  m.vic[0x11] = 0x1B;                              // the display on, as the loader leaves it
  return m;
}
function rng(seed) {
  let s = (seed >>> 0) || 1;
  return n => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return Math.floor(s / 4294967296 * n); };
}
// A player: f(view) sets the stick and the keys once a frame. view has joy (active low), keys (a Set
// of key numbers) and M. kind:
//   idle    nothing at all: the title's pages, over and over
//   keys    the title's own keys, and never fire
//   play    a game: the stick held one way for a while, with fire now and then
//   probe   a game, the capture probe out often
//   still   a game, and little moving
//   pause   as play, with RUN/STOP, SPACE and, out of a pause, Q
//   linger  as play, but slow to leave the screen before a city
//   name    as play, and after a game a name spelled at random; patient, one never spelled
const WAYS = [15, 14, 13, 11, 7, 11, 7, 14, 13, 10, 6, 9, 5];
function player(kind, seed) {
  const r = rng(seed * 7919 + 13);
  let left = 0, way = 15, fire = 0, script = [], n = 0;
  return v => {
    const M = v.M;
    n++;
    v.keys.clear();
    if (kind === 'idle') return;
    if (script.length) { const s = script.shift(); v.joy = s.joy === undefined ? 0x1F : s.joy; for (const k of s.keys || []) v.keys.add(KEY[k]); return; }
    const hold = (k, s) => { for (let i = 0; i < k; i++) script.push(s); };
    const title = (M[0xFFFF] === 0xA5 && M[0xFFFE] === 0x33) || M[N.game_paused] === undefined;
    v.joy = 0x1F;
    if (title) {
      if (kind === 'keys') { if (n % 37 === 0) hold(2 + r(8), r(4) ? { keys: [['F1', 'F3', 'F5', 'SPACE', 'RETURN'][r(5)]] } : { joy: 0x1F & ~(1 << r(4)) }); return; }
      if (M[N.title_page_done] & 0x80 && M[N.earned_place] & 0x80 && M[N.game_was_played] & 0x80 && M[N.drones_showing] === 0 && kind !== 'patient' && M[N.return_pressed] === 0) {
        if (kind === 'name' && n % 11 === 0) hold(3 + r(12), { joy: 0x1F & ~(1 << r(4)) });
        else if (r(kind === 'name' ? 300 : 80) === 0) hold(6, { keys: ['RETURN'] });
        return;
      }
      if (kind === 'patient' && M[N.title_page_done] & 0x80 && M[N.game_was_played] & 0x80 && M[N.earned_place] & 0x80) return;
      if (n % 90 === 45 && r(2)) hold(5, { keys: [r(2) ? 'F3' : 'F1'] });
      else if (n % 90 === 80) hold(8, r(4) ? { joy: 0x0F } : { keys: ['F7'] });
      return;
    }
    if (M[N.intro_music_on]) { if (n % (kind === 'linger' ? 4500 : 60) === 0) hold(8, { joy: 0x0F }); return; }
    if (kind === 'pause' && r(400) === 0) {
      hold(8, { keys: ['STOP'] }); hold(20 + r(40), {}); hold(8, r(4) === 0 ? { keys: ['Q'] } : r(2) ? { keys: ['STOP'] } : { joy: 0x17 }); hold(8, {}); return;
    }
    if (kind === 'pause' && r(300) === 0) { hold(8, { keys: ['SPACE'] }); hold(8, {}); return; }
    if ((kind === 'probe' && r(120) === 0) || r(900) === 0) {
      // two presses with the stick centred, held on the second; then the probe moved about and used
      hold(24, {}); hold(5, { joy: 0x0F }); hold(5, {}); hold(12, { joy: 0x0F });
      for (let i = r(6); i > 0; i--) hold(4 + r(20), { joy: WAYS[r(WAYS.length)] & 15 });
      hold(12, { joy: 0x0F }); hold(6, {});
      return;
    }
    if (left-- <= 0) { left = kind === 'still' ? 20 + r(200) : 16 + r(90); way = kind === 'still' && r(4) ? 15 : WAYS[r(WAYS.length)]; fire = r(3); }
    // fire on a shaft takes it, so let go of it often
    v.joy = way | (fire === 0 ? 0x10 : fire === 1 ? 0 : n % 24 < 10 ? 0 : 0x10);
  };
}
const view = m => ({ M: m.ram, keys: m.keys, get joy() { return m.joy; }, set joy(x) { m.joy = x; } });
module.exports = { GAME, REPO, START, PASS, SORT, KEY, FRAME, LINE, LINES, Machine, N, memory, boot, rng, player, view };
