'use strict';
// The menus' and the title tune's routines checked alone against the game's (check.js), from the
// moments of flight (their memory is all there), and the beeper tune's whole time.
const { check, prefetch } = require('./check.js');
const path = require('path');
const lib = require('./lib.js');
prefetch(['show_hud']);
const any = (rnd, list) => list[rnd(list.length)];
let fails = 0;
// the memory as it stands at the hand-over, before a war clears $E000-$E3FF, where the 128K tune's
// player is
function bootCases() {
  const m = lib.boot();
  return [{ M: m.ram.slice(), regs: { a: 0, f: 0, b: 0, c: 0, d: 0, e: 0, h: 0, l: 0, ix: 0, iy: 0, af_: 0, bc_: 0, de_: 0, hl_: 0 }, sp: 0xFF00, keys: [], joy: 0, ear: 0, border: 0, state: 'boot' }];
}
const win = (c, rnd) => { const ix = 0xF2E0 - 0x10; c.regs.ix = ix; c.M[ix] = rnd(20); c.M[ix + 1] = rnd(25); c.M[ix + 2] = 2 + rnd(8); c.M[ix + 3] = 1 + rnd(8); };
for (const o of [
  { name: 'draw_window', from: 'show_hud', cases: 100, setup: (c, rnd) => win(c, rnd) },
  { name: 'show_hall_of_fame', from: 'show_hud', cases: 30 },
  { name: 'find_score_place', from: 'show_hud', cases: 200, outs: ['a', 'cf', 'hl'], setup: (c, rnd) => {
    const s = rnd(3) ? rnd(9000) : any(rnd, [8000, 7000, 1000, 999, 0]); c.regs.h = s >> 8; c.regs.l = s & 255; } },
  { name: 'insert_score', from: 'show_hud', cases: 200, setup: (c, rnd) => {
    c.regs.a = rnd(8); const s = rnd(9000); c.regs.h = s >> 8; c.regs.l = s & 255; for (let k = 0; k < 11; k++) c.M[0x6ED6 + k] = 0x41 + rnd(26); } },
  { name: 'scan_keyboard', from: 'show_hud', cases: 100, outs: ['cf'], setup: (c, rnd) => { c.keys = rnd(2) ? [rnd(40)] : []; } },
  { name: 'print_menu_items', from: 'show_hud', cases: 100, setup: (c, rnd) => {
    c.regs.ix = any(rnd, [0x6A8D, 0x6B8D, 0x6BFE, 0x6C98]); c.M[0x714D] = rnd(8); } },
  { name: 'read_menu_controls', from: 'show_hud', cases: 200, outs: ['a', 'cf'], setup: (c, rnd) => {
    c.M[0xFF56] = rnd(3); c.keys = rnd(2) ? [rnd(40)] : []; c.joy = rnd(32); } },
  { name: 'ay_frame', cases0: bootCases(), cases: 300, setup: (c, rnd) => {
    c.regs.h = 0xE4; c.regs.l = 0xBD; c.M[0xE4BD] = any(rnd, [0x82, 0x83, 0x01, 0x03, 0x00]);
    for (let k = 0; k < 0x18; k++) c.M[0xE3F1 + k] = rnd(4) ? 0 : rnd(16);
    c.M[0xE3F1] = rnd(256); c.M[0xE3F2] = 0xE5 + rnd(3); c.M[0xE409] = 0xBE + 2 * rnd(8); c.M[0xE40A] = 0xE4; } },
]) fails += check(o).fails;

// The beeper tune's T-states from the CALL of a pattern to its RET, the game's against the port's
{
  const { CPU } = require(path.join(lib.ROOT, 'kit/spectrum/z80.js'));
  const { loadPort } = require('./port.js');
  const AT = loadPort();
  const base = lib.restore(lib.readState(lib.states('')[0])).ram.slice();
  let bad = 0, n = 0;
  for (let k = 0; k < 6; k++) {
    const A = base.slice(), B = base.slice();
    const hl = A[0xEEB5 + 2 * k] | A[0xEEB6 + 2 * k] << 8;
    if (!hl) break;
    const outs = [];
    const cpu = new CPU(A, { io: { in: () => 0xFF, out: (p, v) => { if (!(p & 1)) outs.push([cpu.tstates, v]); } } });
    cpu.sp = 0xFF00; cpu.push(0); cpu.pc = 0xED4B; cpu.h = hl >> 8; cpu.l = hl & 255; cpu.tstates = 0;
    for (let i = 0; i < 5e7 && !(cpu.pc === 0 && cpu.sp === 0xFF00); i++) cpu.step();
    const P = AT.makePort(B, { in: () => 0xFF, out: (p, v, t) => { if (!(p & 1)) pouts.push([t, v]); }, irqByte: a => B[a] });
    const pouts = [];
    P.T = 0;
    const g = P.beeper_pattern({ hl });
    let tot = 0;
    for (let r = g.next(); !r.done; r = g.next()) if (r.value && r.value.tstates) tot += r.value.tstates;
    n++;
    const same = outs.length === pouts.length && outs.every((o, j) => o[0] === pouts[j][0] + 11 && o[1] === pouts[j][1]);
    // the port's last T-states (the RET's) come after its last yield
    if (P.T + 0 !== cpu.tstates + 10 - 10 || !same) {
      if (bad++ < 3) console.log('  x pattern ' + k + ': game ' + cpu.tstates + ' T, ' + outs.length + ' edges; port ' + P.T + ' T (' + tot + ' yielded), ' + pouts.length + ' edges' +
        (same ? '' : '; first edge game ' + JSON.stringify(outs[0]) + ' port ' + JSON.stringify(pouts[0])));
    }
  }
  console.log((bad ? 'FAIL' : 'ok  ') + ' beeper_pattern whole time and edges: ' + (n - bad) + '/' + n + ' patterns the same');
  if (bad) fails++;
}
process.exitCode = fails ? 1 : 0;
