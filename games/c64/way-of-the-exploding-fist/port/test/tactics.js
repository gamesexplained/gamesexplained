'use strict';
// How often one plain tactic wins an exchange against the computer at each rank: the port's exchange
// loop (port/src, in lockstep with the game: lockstep.js), with a player who only moves the stick.
//   low    walks up, throws the low kick from 6 units or nearer, lets go, and does it again
//   back   turns his back, walks backwards to 12 units or nearer, throws the back kick, and again
// He starts after a random wait of up to 29 passes and pauses for up to 7 between kicks, as a
// person would, and the computer's random numbers start anywhere. Every exchange starts as the
// game starts it. The figures are on Discoveries and in facts.md.
//   node port/test/tactics.js [exchanges a rank, default 1000] [--check]
// --check: 300 a rank, and fails unless they are within 8 of the page's figures (TOLD).
const { loadPort } = require('./port.js');
const lib = require('./lib.js');
const TOLD = { low: [86, 82, 71, 76, 77, 66, 97, 96, 78, 86, 95], back: [96, 78, 59, 65, 63, 52, 95, 48, 63, 69, 90] };
const STICK = { 1: 0, 2: 8, 3: 4, 0x0B: 26, 0x0F: 21, 0x12: 20 };
function machine() {
  const FP = loadPort(), N = globalThis.FistNames, M = Uint8Array.from(Buffer.from(lib.boot().save().ram, 'base64')), s = { M, N, joy: 0x1F };
  const none = () => 0;
  const P = s.P = FP.makePort(M, { read: () => 0xFF, write: none, vicRead: none, vicWrite: none, sidRead: none, sidWrite: none, colourRead: none, colourWrite: none,
    ciaRead: r => (r === 0 ? 0x60 | s.joy : r === 1 ? 0xFF : 0), ciaWrite: none, cia2Read: none, cia2Write: none });
  P.build_fighter_sprites = none; for (let i = 0; i < 4; i++) P['speech_say_' + i] = none;
  P.machine_setup();
  M[N.is_computer] = 0; M[N.is_computer_f1] = 1; M[N.game_running] = 1;
  return s;
}
function run(kind, rank, times, seed) {
  const s = machine(), { M, N, P } = s, r = lib.rng(seed || 7 + rank), hit = {};
  let won = 0, lost = 0;
  for (let i = 0; i < times; i++) {
    M[N.fighter_level_f1] = rank; M[N.random_state] = 1 + r(255); M[N.clock_frames] = 0x32; M[N.clock_seconds] = 0x1E; M[N.time_up] = 0; M[N.last_key_row] = 0xFF;
    let wait = r(30), seen = false;
    for (const it = P.run_exchange(); ;) {
      const q = it.next();
      if (q.done) break;
      if (q.value.cp !== 0x1AA3) continue;
      if (M[N.hit_state_f1] && !seen) { seen = true; const k = M[N.fighter_move + 1]; hit[k] = (hit[k] || 0) + 1; }
      const m = M[N.fighter_move], held = M[N.move_hold], f = M[N.fighter_facing], blow = kind === 'low' ? 0x0B : 0x0F;
      const d = (M[N.fighter_x_f1] - M[N.fighter_x]) * (f ? -1 : 1);
      let want = 1;
      if (m === 0x17) want = 1;
      else if (wait > 0) wait--;
      else if (m === 0x12) want = 0x12;              // on to the spinning kick, and let go of it: turned
      else if (m === 0x11) want = 1;
      else if (m === blow) { if (held) wait = r(8); else want = blow; }
      else if (kind === 'low') want = d < -2 ? 0x12 : d <= 6 ? blow : 2;
      else want = d > 0 ? 0x12 : -d <= 12 ? blow : 3;
      let b = STICK[want];
      if (f && ((b & 12) === 4 || (b & 12) === 8)) b ^= 12;
      s.joy = 0x1F ^ b;
    }
    if (M[N.hit_state_f1]) won++; else if (M[N.hit_state]) lost++;
  }
  return { won, lost, hit };
}
module.exports = { run, TOLD };
if (require.main === module) {
  const check = process.argv.includes('--check'), T = check ? 300 : +(process.argv[2] || 1000);
  let bad = 0;
  for (const kind of ['low', 'back']) {
    const got = [];
    for (let L = 0; L <= 10; L++) { const q = run(kind, L, T); got.push(Math.round(100 * q.won / T)); if (!check) console.log(kind, L, q.won, q.lost, JSON.stringify(q.hit)); if (check && Math.abs(got[L] - TOLD[kind][L]) > 8) bad++; }
    console.log(kind + ': ' + got.join(' '));
  }
  if (check) { console.log(bad ? 'FAIL: ' + bad + ' ranks away from the page’s figures' : 'ok'); process.exitCode = bad ? 1 : 0; }
}
