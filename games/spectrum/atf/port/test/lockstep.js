'use strict';
// The whole port beside the game, pass by pass (kit/spectrum/lockstep.js): from the hand-over,
// through the title, the reports and the arming screen into flight, or from the moments of play in
// work/states, with the sessions' input (sessions.js's player) given pass by pass and the menus'
// driver frame by frame between sorties. The game runs on the 48K machine (lib.js); routines the
// port has not written are the game's own code (standin.js).
//   node lockstep.js [passes] [state name filter, "boot", "security" or "security-wrong"] [seed]
const path = require('path');
const lib = require('./lib.js');
const { Lockstep, describe } = require(path.join(lib.ROOT, 'kit/spectrum/lockstep.js'));
const standin = require('./standin.js');
const { loadPort } = require('./port.js');
const { player, menuDriver } = require('./sessions.js');

// The interrupt's vector is $FFFF (setup_interrupt): a JR to $FFF4, JP $831F.
// The bytes the interrupt writes and the main program reads in the middle of a stretch: the frame
// counter ($FF54-$FF55), the view's shake (the operand at $BF3C, read by copy_view), the hit
// counter ($FF52), the warning ($FF6E), the sortie's clock ($FF72-$FF73), the effects asked for
// and playing ($FF58, $FF59)
const IRQ_BYTES = [0xFF54, 0xFF55, 0xBF3C, 0xFF52, 0xFF6E, 0xFF72, 0xFF73, 0xFF58, 0xFF59];
// the game's stack: $FFEF down; the variables end at $FF99
const STACK = [0xFF9A, 0xFFEF];
// LD A,R in the main program: the seed ($8302), the SAMs ($B0C9), the security check's question
// ($E956, $E962, $E968)
const READS_R = [0x8302, 0xB0C9, 0xE956, 0xE962, 0xE968];
// the address after each HALT the main program waits at: the title, the reports, the end of the
// war, the 128K tune
const HALTS = [0x711E, 0x7274, 0x7275, 0x73CE, 0x73CF, 0x73D0, 0x73D1, 0x7600, 0x7601, 0x7839, 0x783A, 0x7975,
  0xD50D, 0xE252];

// The keys for the security check, frame by frame: once the question is on the screen and the
// check waits for a key, the code for it (P.securityAnswer), a key down 4 frames and up 4; with
// a digit typed and rubbed out, and with o.wrong a wrong code entered first and a digit too many
function securityDriver(m, o, answer) {
  let script = null, at = 0;
  return mm => {
    const pc = mm.cpu.pc;
    const inCheck = pc >= 0xE800 && pc < 0xEB8B || pc >= 0xED19 && pc < 0xED29;
    if (!inCheck) return false;
    mm.releaseAll();
    if (!script) {
      if (!(pc >= 0xE863 && pc < 0xE868 || pc >= 0xEA10 && pc < 0xEA41)) return true;
      const q = mm.ram[0xE9A2] | mm.ram[0xE9A3] << 8;
      const code = String(answer(q)).padStart(3, '0').split('');
      const wrongCode = String((answer(q) + 7) % 1000).padStart(3, '0').split('');
      script = o.wrong ? [...wrongCode, 'ENTER', code[0], '5', 'SPACE', code[1], code[2], '9', 'ENTER']
        : [code[0], '5', 'SPACE', code[1], code[2], 'ENTER'];
    }
    const k = Math.floor(at / 8), down = at % 8 < 4;
    at++;
    if (k < script.length && down) mm.press(script[k]);
    return true;
  };
}

// The title's keys, frame by frame while a menu runs (menu_engine, $6FEE, to its RET at $708B): in
// the title menu ($6A8D) climb ('7') until START GAME is chosen ($714D = 0), then fire ('0'); in a
// menu the title opened, fire. A key down 6 frames and up 24, since a menu reads the controls
// every 10 frames.
function titleDriver(m) {
  let ix = -1, t = 0;
  const prevIn = m.hooks[0x6FEE], prevOut = m.hooks[0x708B];
  m.hooks[0x6FEE] = mm => { if (mm === m) { ix = mm.cpu.ix; t = 0; } return prevIn ? prevIn(mm) : false; };
  m.hooks[0x708B] = mm => { if (mm === m) ix = -1; return prevOut ? prevOut(mm) : false; };
  return mm => {
    if (ix < 0) return false;
    mm.releaseAll();
    if (t++ % 30 < 6) mm.press(ix === 0x6A8D && mm.ram[0x714D] !== 0 ? '7' : '0');
    return true;
  };
}

// The refresh register as the interrupt's alarm click read it ($83E1): the machine's hook after the
// LD A,R queues A, and the port's interrupt takes them in turn (P.io.irqR).
function irqRQueue(m) {
  const q = [];
  const prev = m.hooks[0x83E3];
  m.hooks[0x83E3] = mm => { if (mm === m) q.push(mm.cpu.a); return prev ? prev(mm) : false; };
  return () => (q.length ? q.shift() : 0);
}

function run(o) {
  const AT = loadPort();
  const boot = !o.state;
  const m = o.security ? lib.boot({ regs: { pc: 0xE800, sp: 0xDFFE, i: 0x3F, im: 1, iff1: 0, iff2: 0, iy: 0x5C3A } })
    : boot ? lib.boot() : lib.restore(lib.readState(o.state));
  const P = AT.makePort(new Uint8Array(65536), {});
  standin.install(P);
  P.io = { irqR: irqRQueue(m) };
  if (o.onPort) o.onPort(P, m);
  // the lockstep compares memory where each pass starts; the title, the menus, the reports and
  // the arming screen come before the first, so with o.screens the screen is compared as well at
  // every checkpoint and HALT's exit, where the game and the port stand at the same place
  const screens = [];
  const timing = !o.screens ? o.timing : st => {
    if (o.timing) o.timing(st);
    if (screens.length >= 5) return;
    for (let a = 0x4000; a < 0x5B00; a++) {
      if (m.ram[a] !== P.M[a]) { screens.push({ from: st.from, to: st.to, pass: st.pass, address: a, game: m.ram[a], port: P.M[a] }); break; }
    }
  };
  const ls = new Lockstep({ machine: m, port: P, program: P => P.program(o.security ? 'security' : boot),
    checkpoints: P.CHECKPOINTS, halts: HALTS, irqs: { 0xFFFF: 'interrupt' }, irqBytes: IRQ_BYTES, readsR: READS_R,
    chips: ['border', 'ear'], stack: o.security ? [0xDF00, 0xFFEF] : STACK, ignore: o.ignore || [],
    maxFrames: o.maxFrames || 6000, timing, entry: o.security ? 0xE800 : boot ? 0x8000 : undefined });
  P.M.set(lib.ROM, lib.EXCERPT.from);
  const input = player(lib.makeRnd(o.seed || 1), boot ? 70 : 0), menu = menuDriver(m);
  const security = o.security ? securityDriver(m, o, q => P.securityAnswer(q)) : () => false;
  const title = titleDriver(m);
  let since = 0;
  const res = ls.run({ passes: o.passes || 200, stopOnDiff: o.stopOnDiff !== false,
    onPass: o.onPass || ((n, mm) => { since = 0; menu.reset(); input(n, mm); }),
    onFrame: o.onFrame || ((f, mm) => { if (security(mm) || title(mm)) return; if (++since > 40) menu.frame(); }) });
  return { res, ls, m, P, screens };
}

if (require.main === module) {
  const passes = +(process.argv[2] || 200), filter = process.argv[3] || 'boot', seed = +(process.argv[4] || 1);
  const sec = filter === 'security' || filter === 'security-wrong';
  const list = filter === 'boot' || sec ? [null] : lib.states(filter).filter(f => {
    if (lib.restore(lib.readState(f)).cpu.pc === lib.PASS_AT) return true;
    console.log(f + ': in the middle of a pass, left out');
    return false;
  });
  let ok = 0, n = 0;
  for (const f of list) {
    n++;
    let out;
    const t = Date.now();
    try { out = run({ state: f, passes, seed, security: sec, wrong: filter === 'security-wrong', screens: !f }); } catch (e) { console.log((f || 'boot') + ': ' + (e.stack || e.message).split('\n').slice(0, 8).join('\n  ')); continue; }
    const used = [...out.P.standInsUsed];
    console.log((f || 'boot') + ' (' + (Date.now() - t) + ' ms, ' + used.length + ' routines stood in): ' + describe(out.res).split('\n').join('\n  '));
    const h = v => '$' + v.toString(16).toUpperCase();
    for (const d of out.screens) console.log('  the screen differs after ' + h(d.from) + ' to ' + h(d.to) + ' (pass ' + d.pass + '): ' + h(d.address) + ' game ' + h(d.game) + ' port ' + h(d.port));
    if (out.res.ok && !out.screens.length) ok++;
  }
  console.log(ok + '/' + n + ' runs in step');
  process.exitCode = ok === n ? 0 : 1;
}

module.exports = { run, IRQ_BYTES, STACK, READS_R };
