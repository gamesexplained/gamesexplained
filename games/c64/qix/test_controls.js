#!/usr/bin/env node
'use strict';
// Hold the Controls page's claims to the game's own code. The page's demonstrations run the port's
// read_stick; this runs it beside the game's ($83DF, on the kit's 6502 over the listing) for every
// way two sticks can be held, after each of the five directions the game can remember, and checks what
// the page's copy states. It also checks the code the copy names: the menu's and the pause's read of
// both ports, the NMI's bare return, and the flag that makes a line fast. Everything it needs is
// committed.
//   node games/c64/qix/test_controls.js
const path = require('path'), ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const { CPU } = require(path.join(ROOT, 'kit/cpu/cpu6502.js'));
const g = game(__dirname), PAGE = 'controls.html';
globalThis.window = globalThis; g.lib('c64');
for (const f of ['core', 'g-enemies', 'g-fill', 'g-flow', 'g-irq', 'g-lines', 'g-marker', 'g-qix', 'g-screen', 'g-sound', 'g-sprites', 'g-title']) g.run(PAGE, 'port/src/' + f + '.js', f === 'core' ? 'QixPort' : 'QixGroups');
g.run(PAGE, 'port/page/stage.js', 'QixStage');
const L = g.listing(), UP = 1, DOWN = 2, LEFT = 4, RIGHT = 8, FIRE = 16;
let bad = 0, n = 0;
const fail = (...w) => { bad++; console.log('FAIL', ...w); };
const st = QixStage.create(L.ram, { seed: 1 }); st.level(1);
const M = L.ram.slice(); let held = [0, 0];
const cpu = new CPU(M, { port: 0x35, io: {
  read(a) { if (a === 0xDC00) return ~held[0] & 0xFF; if (a === 0xDC01) return ~held[1] & 0xFF; throw new Error('read_stick read $' + a.toString(16)); },
  write(a) { throw new Error('read_stick wrote $' + a.toString(16)); } } });
const P = st.P, io = P.io, cia = io.ciaRead; io.ciaRead = r => (r === 0 ? ~held[0] & 0xFF : r === 1 ? ~held[1] & 0xFF : cia(r));
// both routines on sticks a (port 2) and b (port 1), last the direction remembered: [stick, last]
function read(a, b, last) {
  held = [a, b]; M[0x840C] = st.M[0x840C] = last; M[0x2E] = st.M[0x2E] = 0;
  cpu.call(0x83DF, { a: 0, x: 0, y: 0, d: 0 }); P.read_stick(); n++;
  if (M[0x2E] !== st.M[0x2E] || M[0x840C] !== st.M[0x840C]) fail('sticks', a, b, 'after', last, 'game', M[0x2E], M[0x840C], 'port', st.M[0x2E], st.M[0x840C]);
  return [M[0x2E], M[0x840C]];
}
const DIAG = [UP | LEFT, UP | RIGHT, DOWN | LEFT, DOWN | RIGHT];
for (let a = 0; a < 32; a++) for (let b = 0; b < 32; b++) for (const last of [0, UP, DOWN, LEFT, RIGHT]) {
  const [v, l] = read(a, b, last), one = (a ^ b) & 31;
  // a direction or fire counts when exactly one stick holds it; a diagonal gives the last straight way
  const want = DIAG.includes(one & 15) ? one & FIRE | last : one;
  if (v !== want || l !== (want & 15)) fail('sticks', a, b, 'after', last, 'give', v, 'and not', want);
}

// the code the copy names
const code = new Map(L.listing.records.filter(r => r.t === 'code').map(r => [r.a, r]));
const opnd = r => (r.b && r.b.length === 3 ? r.b[1] | r.b[2] << 8 : r.b && r.b.length === 2 ? r.b[1] : undefined);
const at = (a, m, o) => { const r = code.get(a); if (!r || r.m !== m || (o !== undefined && opnd(r) !== o)) fail('no', m, o === undefined ? '' : o, 'at', '$' + a.toString(16).toUpperCase()); };
at(0x821C, 'lda', 0xDC00); at(0x821F, 'eor', 0xDC01);           // the menu reads both ports as one
at(0x81EB, 'lda', 0xDC00); at(0x81EE, 'eor', 0xDC01); at(0x81F1, 'beq');   // the pause waits for a change
at(0x83B1, 'jsr', 0x83DF); at(0x839E, 'jsr', 0x81D9);           // the play interrupt: the stick, and pause_check
// the start-up points the NMI vector at a bare RTI: LDA #lo, STA $FFFA, LDA #hi, STA $FFFB
at(0x8005, 'sta', 0xFFFA); at(0x800D, 'sta', 0xFFFB);
const nmi = code.get(0x8003).b[1] | code.get(0x800B).b[1] << 8;
if (L.ram[nmi] !== 0x40) fail('the NMI vector', '$' + nmi.toString(16), 'is not an RTI');
// $23, the flag of a fast line, is stored in two places alone: draw_step sets it, fill_vars_reset clears it
const stores = [...code.values()].filter(r => /^st/.test(r.m) && r.b.length === 2 && r.b[1] === 0x23).map(r => r.a);
if (stores.join() !== [0x999F, 0xB374].join()) fail('$23 is stored at', stores.map(a => '$' + a.toString(16)).join(' '));
at(0x999D, 'lda', 0x80);
// every read of the joystick ports reads both as one: LDA $DC00 then EOR $DC01, apart from
// read_runstop's keyboard read of $DC01 alone ($81BB, $81BE), with row 7 selected
let reads = 0;
for (const r of L.listing.records) {
  if (r.t !== 'code' || !r.b || r.b.length !== 3 || (opnd(r) !== 0xDC00 && opnd(r) !== 0xDC01) || /^st/.test(r.m)) continue;
  if (r.a === 0x81BB || r.a === 0x81BE) continue;
  if (r.m === 'lda' && opnd(r) === 0xDC00) {
    const next = code.get(r.a + 3);
    if (!next || next.m !== 'eor' || opnd(next) !== 0xDC01) fail('a read of port 2 alone at', '$' + r.a.toString(16).toUpperCase());
    reads++;
  } else if (!(r.m === 'eor' && opnd(r) === 0xDC01 && code.get(r.a - 3) && code.get(r.a - 3).m === 'lda')) fail('a read of the ports at', '$' + r.a.toString(16).toUpperCase(), r.m);
}
if (reads < 5) fail('only', reads, 'reads of both ports');
console.log(bad ? `${bad} failures` : `ok: ${n} cases of read_stick, port and game alike, and the code the copy names`);
process.exit(bad ? 1 : 0);
