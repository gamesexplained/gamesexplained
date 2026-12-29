'use strict';
// Routines of the port alone beside the game's own (cpu.call, kit/cpu/cpu6502.js), on random states
// made from moments of play: the computer's decisions, the searches, the drawing and the scores,
// for the branches play seldom takes. All of RAM is compared but the stack, the processor port and
// the scratch bytes (SCRATCH, lockstep.js), and what the routine returns where the port gives it.
//   node port/test/routines.js [states a routine, default 1500] [routine]
const path = require('path');
const lib = require('./lib.js');
const { CPU } = require(path.join(lib.REPO, 'kit/cpu/cpu6502.js'));
const { SCRATCH, run } = require('./lockstep.js');
const { loadPort } = require('./port.js');
const F = loadPort(), { V } = F, L = require('../../listing.json');
const at = new Map(L.index.map(i => [i.n, i.a]));
const N = +(process.argv[2] || 1500), only = process.argv[3];

// moments of play: the memory at a pass now and then, on small levels and on large
function moments() {
  const out = [];
  for (const [kind, seed] of [['one', 2], ['rich', 7], ['trapped', 3], ['fight', 4]]) run({ kind, seed, frames: 5000, onPass: (n, m) => { if (n > 20 && n % 97 === 0 && m.ram[V.irq_mode] === 2 && !m.ram[V.airport]) out.push(m.ram.slice()); } });
  return out;
}
const pick = (r, a) => a[r(a.length)];
const HELD = [0xFF, 0xFF, 0, 1, 2, 3, 4, 5, 6, 7, 0x0A, 0x0B, 0x0C, 0x0E];
// what each kind of state changes: M, a random number below n, the spy
const spies = (M, r, x) => {
  for (const p of [0, 1]) {
    M[V.held + p] = pick(r, HELD);
    M[V.facing + p] = r(4); M[V.across + p] = r(51) - 25; M[V.depth + p] = r(25);
    M[V.fire + p] = pick(r, [0, 1, 0x80]); M[V.hits + p] = r(11); M[V.stick + p] = r(32) | 0xE0;
    if (r(8) === 0) M[V.action + p] = pick(r, [0xC0, 1, 0x82]); if (r(12) === 0) M[V.stun + p] = 1;
  }
  if (r(3) === 0) M[V.exit_room] = M[V.room + x];
  if (r(3) === 0) for (let i = 1; i < 5; i++) M[V.in_case + i] = r(4) ? 1 : 0xFF;
};
const room = (M, r, x) => {                        // the doors and furniture of his room, and the traps in them
  const a = 0xE000 + 41 * M[V.room + x];
  for (let s = 0; s < 6; s++) if (M[a + 4 * s] !== 0xFF) { if (r(3) === 0) M[a + 4 * s] ^= 0x80; if (r(2)) M[a + 4 * s + 3] = M[a + 4 * s + 3] & 15 | pick(r, [0, 0x60, 0x80, 0x40]); }
  for (let i = 0; i < M[a + 0x18]; i++) if (r(2)) M[a + 0x1D + 5 * i] = pick(r, [0, 0x84, 0x85, 0x86]);
};
const cpu = (M, r, x) => {
  spies(M, r, x);
  M[V.iq] = 1 + r(5); M[0x2A7 + x] = pick(r, [0, 8, 0x80, 0x40, 0x20, 0x10, 0xFF, 0x88]);
  M[0x290] = r(2); M[0x292] = 1 + r(10); M[0x293] = r(4); M[0x294] = r(4); M[0x295] = r(7); M[0x296] = r(4) === 0 ? 1 : 0; M[0x28F] = r(2);
  M[V.ahead + x] = pick(r, [0, 1, 2, 3, 0x80, 0x81, 0x82, 0x83, 0x84, 0x85, 0x86, 0xFF]);
  if (r(2)) M[0xF1A7] = pick(r, [M[V.ahead + x], 1, 2, 0x80, 0x82, 0x83, 0x85]);
  if (r(2)) M[0xF181] = M[V.room + x];
  if (r(3) === 0) { M[0x28E] = M[0xF1A7] & 7; M[0x28D] = M[0xF181]; }
  M[V.doorway + x] = pick(r, [0xFF, 0, 1, 2, 3]); M[0x2AF + x] = r(3) === 0 ? 1 : 0; M[0xF1CD + x] = 1 + r(6);
  M[0xF135] = r(51) - 25; M[0xF15B] = r(25); M[V.on_map + x] = r(4) === 0 ? 1 : 0; M[V.trapulator + x] = pick(r, [1, 1, 0x81, 0x82]);
  M[0x200 + x] = r(3); M[0x202 + x] = r(2); M[V.cpu_stick + x] = pick(r, [0xFF, 0xEF, 0xFE, 0xE7, 0xEE, 0xED]); M[0x2AD + x] = r(2);
  M[V.sticks] = r(256);
};
const apart = M => { M[V.host] = M[V.front] = 0xFF; };
const X = (r, M) => M[V.spy];
const CASES = {
  look_ahead: { set(M, r, x) { spies(M, r, x); room(M, r, x); M[V.fire + x] = r(3) ? 1 : 0; M[V.to_x] = M[V.across + x]; M[V.to_z] = M[V.depth + x]; }, back: 'a' },
  score_event: { set(M, r, x) { for (const v of [V.score_lo, V.score_hi]) M[v + x] = pick(r, [0, 0x99, r(10) << 4 | r(10)]); M[V.score_neg + x] = r(2) << 7; M[V.penalty + x] = pick(r, [0, r(40), 0x80 | r(40)]); }, call: (r, x) => [{ a: r(8), x }, a => [a.a, a.x]] },
  final_score: { set(M, r, x) { M[V.minutes + x] = pick(r, [0, 1, 0x10]); M[V.seconds + x] = r(6) << 4 | r(10); M[V.score_lo + x] = r(10) << 4 | r(10); M[V.score_hi + x] = pick(r, [0x99, 0, 0x98, 0x12]); M[V.score_neg + x] = r(2) << 7; } },
  spy_screen_box: { set: spies }, draw_lone_spy: { set(M, r, x) { apart(M); if (r(2)) M[(r(2) ? V.clip_left : V.clip_right) + x] = M[V.screen_x + x] - 6 + r(13); M[V.frame + x] = 1 + r(62); M[V.clip_bottom + x] = r(2) ? 0 : 0x40 + r(0x60); } },
  route_search: { set(M, r) { M[0x298] = r(2); M[0x2A3] = r(6); M[0x2A2] = r(M[V.last_room] + 1); }, call: () => [{}, () => []] },
  toggle_door: { set(M, r, x) { spies(M, r, x); room(M, r, x); apart(M); M[0x0F] = r(4); const n = M[0xE000 + 41 * M[V.room + x] + 4 * M[0x0F]] & 0x7F; if (n > 35) return false; M[0x1D] = 0xE000 + 41 * n; M[0x1E] = (0xE000 + 41 * n) >> 8; } },
  drop_object: { set(M, r, x) { spies(M, r, x); if (r(2)) M[0xE000 + 41 * M[V.exit_room] + 8] = 0xFF; if (r(3) === 0) M[V.room + (x ^ 1)] = M[V.exit_room]; apart(M); if (M[V.held + x] === 8) return false; } },
  cpu_look_around: { set: cpu, call: (r, x) => [{ y: r(8), x }, a => [a.x, a.y]], back: 'a' },
};
for (const n of ['cpu_trapulator', 'cpu_walk_to', 'cpu_search', 'cpu_open_furniture', 'cpu_open_door', 'cpu_door_ahead', 'cpu_steer', 'cpu_flee', 'cpu_choose_goal', 'cpu_new_plan', 'cpu_waypoint_done']) CASES[n] = { set(M, r, x) { cpu(M, r, x); apart(M); if (M[V.last_room] + 1 < M[0xF181]) return false; } };
CASES.cpu_steer.set = (M, r, x) => { cpu(M, r, x); apart(M); if (r(5)) M[0xF181] = M[V.room + x]; };
CASES.cpu_flee.call = (r, x) => [{ x, y: x ^ 1 }, a => [a.x]];
CASES.cpu_fight = { set(M, r, x) { cpu(M, r, x); M[V.host] = r(2); M[V.across + 1] = M[V.across] + r(24) - 12; M[V.depth + 1] = Math.min(24, M[V.depth] + r(4)); M[0x2A9 + x] = r(3); M[0x2AB + x] = r(4); } };

const states = moments(), skip = new Uint8Array(65536);
for (const a of [0, 1, ...SCRATCH]) skip[a] = 1;
skip.fill(1, 0x100, 0x200);
let bad = 0;
for (const [name, c] of Object.entries(CASES)) {
  if (only && name !== only) continue;
  const r = lib.rng(name.length * 977 + 5);
  let wrong = 0, ran = 0, first = '';
  for (let i = 0; i < N; i++) {
    const M = states[r(states.length)].slice(), x = M[V.spy];
    M[0x2A5 + x] = Math.min(M[0x2A5 + x], 8);
    for (let k = 0; k < 5; k++) M[V.rnd + k] = r(256);
    M[0x1B] = 0xE000 + 41 * M[V.room + x]; M[0x1C] = (0xE000 + 41 * M[V.room + x]) >> 8;
    if (c.set && c.set(M, r, x) === false) continue;
    const [regs, args] = c.call ? c.call(r, x) : [{ x }, a => [a.x]];
    const G = M.slice(), sim = new CPU(G, { port: { dir: 0x2F, data: 0x35 }, io: { read: () => 0xFF, write: () => {} } });
    sim.call(at.get(name), Object.assign({ sp: 0xFF }, regs), { maxSteps: 3e6 });
    const P = F.makePort(M.slice(), { vicWrite() {}, vicRead: () => 0, sidWrite() {}, colourWrite() {} });
    P.M[1] = 0x35;
    const back = P[name](...args(regs));
    ran++;
    let d = -1;
    for (let a = 0; a < 65536; a++) if (!skip[a] && G[a] !== P.M[a]) { d = a; break; }
    if (d < 0 && c.back && (sim.z === 0) !== (back !== 0)) d = -2;
    if (d !== -1) { wrong++; if (!first) first = 'state ' + i + ', ' + (d === -2 ? 'returns ' + sim.a + ' and ' + back : '$' + d.toString(16) + ' game ' + G[d].toString(16) + ' port ' + P.M[d].toString(16)); }
  }
  if (wrong) bad++;
  console.log((wrong ? 'FAIL ' : 'ok   ') + name + ': ' + ran + ' states' + (wrong ? ', ' + wrong + ' differ, first ' + first : ''));
}
console.log(bad ? bad + ' routines differ' : 'every routine the same');
process.exitCode = bad ? 1 : 0;
