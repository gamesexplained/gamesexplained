#!/usr/bin/env node
// Hold the pages' scenes to what their text says. Every widget on How it works, Discoveries,
// Maps and Graphics runs the game's own code through reference/robin-page.js: RW.machine boots
// the listing's bytes from $4000 in the kit's C64 machine and starts a game, a scene sets the
// stage with the game's own bytes, and the game does the rest. This test runs each scene the
// pages show for as long as the page does and checks the outcome the text reports, so a change
// to the listing, the hand-over bytes or the machine that alters what a reader sees fails here.
// It also draws all 320 screens of the map with the game's draw_screen, as the Maps tab does.
//   node games/c64/robin-of-the-wood/test_scenes.js
const path = require('path'), ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const { Machine } = require(path.join(ROOT, 'kit/c64/machine.js'));
const { CPU } = require(path.join(ROOT, 'kit/cpu/cpu6502.js'));
const RW = require(path.join(__dirname, 'reference/robin-page.js'));
const L = game(__dirname).listing();

let bad = 0, ok = 0;
const check = (cond, what, got) => { if (cond) ok++; else { bad++; console.log('WRONG', what, got === undefined ? '' : JSON.stringify(got)); } };

// 1. The boot reaches the play loop (RW.machine throws if it does not).
const S = RW.machine(L, Machine).save();
const screen = (m) => [m.ram[0x88], m.ram[0x87]];
const carried = (m) => [...m.ram.subarray(0x1C84, 0x1C8C)];
const bags = (m) => carried(m).filter((k) => k === 4).length;
// a scene from the saved start, run until `until` says so or `frames` have gone
function run(set, frames, until) {
  const m = Machine.restore(S);
  set(m);
  const from = screen(m);
  for (let f = 0; f < frames; f++) {
    m.runFrames(1);
    if (until && until(m, from)) break;
  }
  return m;
}
const moved = (m, from) => m.ram[0x8F] === 0 && (screen(m)[0] !== from[0] || screen(m)[1] !== from[1]);
check(Machine.restore(S).ram[0xD3] === 0, 'a game in play is not over', Machine.restore(S).ram[0xD3]);

// 2. Maps: draw_screen draws 318 of the 320 screens; the two cells whose map byte is $FF
//    ((5,9) and (6,9), Discoveries "crash-cells") are the ones it cannot.
const D = RW.draw(L, CPU);
const missing = [];
for (let r = 0; r < 20; r++) for (let c = 0; c < 16; c++) if (!D.screen(r, c)) missing.push(r + ',' + c);
check(missing.join(' ') === '5,9 6,9', 'the screens draw_screen cannot draw', missing);

// 3. How it works, "What hurts Robin": a soldier's bolt costs 5 of 38; the hedgehog's walk under
//    him costs 24.
let m = run((m) => RW.scene.hurt(m, 'soldier'), 800, (m) => m.ram[0xF7] < 38);
check(m.ram[0xF7] === 33, 'energy after one bolt', m.ram[0xF7]);
let low = 38;
m = run((m) => RW.scene.hurt(m, 'hog'), 800, (m) => { low = Math.min(low, m.ram[0xF7]); return false; });
check(low === 14, 'energy after the hedgehog has walked through', low);

// 3b. How it works, "Robin", and Discoveries, "The sword": the staff kills when the sword does,
//     and from the bank (y 46) the blade passes over the soldier and nothing hurts Robin.
const fall = (o) => { let at = -1, f = 0; run((m) => RW.scene.swing(m, o), 600, (m) => { f++; if (m.ram[0x1D0E]) { at = f; return true; } return false; }); return at; };
const staff = fall({ weapon: 0, face: 2, soldier: true }), sword = fall({ weapon: 1, face: 2, soldier: true });
check(staff > 0 && staff === sword, 'the staff and the sword fell the soldier on the same frame', [staff, sword]);
m = run((m) => RW.scene.swing(m, { weapon: 1, face: 2, soldier: true, y: 0x2E }), 500);
check(!m.ram[0x1D0E] && m.ram[0xF7] === 38, 'up the bank nobody is hurt', [m.ram[0x1D0E], m.ram[0xF7], m.ram[0x76]]);

// 4. How it works, "The Ent": three bags buy the sword, then the bow with ten arrows, then a
//    charmed arrow; the bags are spent.
m = run((m) => RW.scene.shop(m, 'sword'), 600, (m) => bags(m) === 0);
check(m.ram[0xA9] === 1 && bags(m) === 0, 'the sword sold for three bags', [m.ram[0xA9], carried(m)]);
m = run((m) => RW.scene.shop(m, 'bow'), 600, (m) => bags(m) === 0);
check(m.ram[0xA9] === 3 && m.ram[0xD7] === 10 && bags(m) === 0, 'the bow sold with ten arrows', [m.ram[0xA9], m.ram[0xD7]]);
m = run((m) => RW.scene.shop(m, 'charmed'), 600, (m) => bags(m) === 0);
check(m.ram[0xD6] === 2 && bags(m) === 0, 'a second charmed arrow sold', m.ram[0xD6]);

// 5. Discoveries, "The Witch": what she takes decides where Robin wakes. None: no weapon, one of
//    the four screens at $C16A. One or two: the blue rooms at (6,11). Three or four: one of the
//    four. Five: the Ent's screen. Six: the Ent's screen with his energy filled to 38. The bag of
//    gold stays every time.
const WARPS = [0, 1, 2, 3].map((i) => L.ram[0xC16B + 4 * i] + ',' + L.ram[0xC16A + 4 * i]);
for (const n of [0, 1, 2, 3, 4, 5, 6]) {
  m = run((m) => { RW.scene.witch(m, n); m.ram[0xF7] = 20; RW.call(m, 0xCC69); }, 2500, moved);
  const at = screen(m).join(','), ent = m.ram[0x20] + ',' + m.ram[0x21];
  const want = n === 0 || n === 3 || n === 4 ? WARPS.includes(at) : n <= 2 ? at === '6,11' : at === ent;
  check(want, n + ' flowers: where Robin wakes', at);
  check(carried(m).join(',') === '4,0,0,0,0,0,0,0', n + ' flowers: every flower taken, the bag left', carried(m));
  check((m.ram[0xA9] === 0) === (n === 0), n + ' flowers: weapons taken only when there are none', m.ram[0xA9]);
  check((m.ram[0xF7] === 38) === (n === 6), n + ' flowers: energy refilled only for six', m.ram[0xF7]);
}

// 6. Discoveries, "The Bishop": killing his guard leaves two bags of gold.
m = run((m) => RW.scene.bishop(m), 800, (m) => bags(m) >= 2);
check(bags(m) === 2, 'bags after the guard falls', carried(m));

// 7. Discoveries, "The Hermit": he heals Robin, sword and bow and all, to the full 38.
m = run((m) => RW.scene.hermit(m), 800, (m) => m.ram[0xF7] >= 38);
check(m.ram[0xF7] === 38 && m.ram[0xA9] === 3, 'the Hermit heals an armed Robin', [m.ram[0xF7], m.ram[0xA9]]);

// 8. Discoveries, "The King": the soldiers take Robin to (6,11), and he keeps his sword and lives.
m = run((m) => RW.scene.king(m), 800, moved);
check(screen(m).join(',') === '6,11', 'where the King sends Robin', screen(m));
check(m.ram[0xA9] === 1 && m.ram[0x5D] === 3, 'nothing lost to the King', [m.ram[0xA9], m.ram[0x5D]]);

// 9. How it works, "The ending": three charmed arrows in (7,9) win; two do not.
m = run((m) => RW.scene.win(m), 60);
check(m.ram[0xD3] === 1 && m.ram[0xD4] === 0xFF, 'three charmed arrows in the room win', [m.ram[0xD3], m.ram[0xD4]]);
m = run((m) => { RW.carry(m, { charmed: 2 }); RW.goto(m, 7, 9); }, 60);
check(m.ram[0xD3] === 0, 'two charmed arrows in the room do not', m.ram[0xD3]);

if (bad) {
  console.log('FAILED: %d of %d checks', bad, bad + ok);
  process.exit(1);
}
console.log('OK - %d checks: the boot, the 318 screens, and the scenes of How it works and Discoveries', ok);
