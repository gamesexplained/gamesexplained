'use strict';
// The How it works page's repairs widget (how-it-works.html, <script id="cc-repair-rule">) against the
// port's repair_turn (port/src/c-b3.js, $D8C6), which the lockstep holds to the game's own code:
// 3,000 random carriers, each repaired 40 times by both, must end alike.
// node games/spectrum/carrier-command/test_widgets.js
const fs = require('fs'), path = require('path');
const { loadPort } = require('./port/test/port.js');
const html = fs.readFileSync(path.join(__dirname, 'how-it-works.html'), 'utf8');
const m = html.match(/<script id="cc-repair-rule">([\s\S]*?)<\/script>/);
if (!m) { console.log('FAIL no <script id="cc-repair-rule"> on the page'); process.exit(1); }
const ccRepair = new Function(m[1] + '\nreturn ccRepair;')();

const CC = loadPort();
const M = new Uint8Array(65536);
const P = CC.makePort(M, { out() {}, in: () => 0xFF });
let seed = 1;
const rnd = n => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 16) % n; };
let bad = 0, done = 0;
for (let k = 0; k < 3000; k++) {
  const st = { state: [], set: [], next: rnd(8) };
  for (let i = 0; i < 8; i++) { st.state.push(rnd(4) ? rnd(101) : 100); st.set.push(rnd(3)); }
  M.fill(0);
  for (let i = 0; i < 8; i++) { M[0xBB00 + i] = st.state[i]; M[0xBB08 + i] = st.set[i]; }
  P.setw(0xB8CE, 0xBB00 + st.next); P.setw(0xB8D0, 0xBB08 + st.next);
  for (let n = 0; n < 40; n++) {
    M[0xD93A] = 1;                 // its count of 50 runs out on this call
    P.repair_turn({});
    if (ccRepair(st) >= 0) done++;
  }
  const same = st.state.every((v, i) => v === M[0xBB00 + i]) && (0xBB00 + st.next) === P.w(0xB8CE);
  if (!same && bad++ < 3) console.log('differs:', JSON.stringify(st), Array.from(M.subarray(0xBB00, 0xBB08)));
}
console.log((bad ? 'FAIL ' : 'ok   ') + `the widget's rule repairs as repair_turn does: 3000 carriers, 40 repairs each, ${done} made, ${bad} different`);
process.exit(bad ? 1 : 0);
