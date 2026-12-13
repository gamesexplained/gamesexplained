'use strict';
// The title tune the How it works page plays: bank 4's own music code (from parts/bank-04/listing.json)
// run on the kit's Z80, a turn of its loop at a time, as the title loop ($D0C0) runs it, and what it
// writes to the AY recorded. The tune has no interrupt to keep time: its loop ($C000) turns about
// 10,300 times a second with the interrupts off, and every 80th turn is a tick that moves each
// channel on. So each write is timed by its turn, at the 128's measured costs (a turn 344 T-states,
// a tick's turn 1,340 and 140 more for each value written: port/src/c-music.js), and the writes are
// gathered into calls of 1/200 s for site/lib/ay.js. The page embeds the recording (packed) in
// <script id="cc-sound">; this test makes it again from the listing and fails if the page's differs,
// so the page plays what the listing's bytes play.
// node games/spectrum/carrier-command/test_music.js [--write]   (--write updates the page)
const path = require('path'), fs = require('fs');
const ROOT = path.join(__dirname, '..', '..', '..');
const { CPU } = require(path.join(ROOT, 'kit', 'spectrum', 'z80.js'));
require(path.join(ROOT, 'site', 'lib', 'ay.js'));
const AY = globalThis.SpectrumAY;
const PAGE = path.join(__dirname, 'how-it-works.html');

const CLOCK = 3546900, TURN = 344, TICK = 1340, PER_WRITE = 140, HZ = 200;
// the time-out's count ($D0BC = $A028, then $D0BE = 6 counted down to 0): 41,000 + 5 x 65,536 turns
const TURNS = 0xA028 + 5 * 65536;

function memory() {
  const m = new Uint8Array(0x10000);
  for (const part of ['main', 'bank-04']) {
    const L = JSON.parse(fs.readFileSync(path.join(__dirname, 'parts', part, 'listing.json')));
    for (const r of L.records) if (r.b) m.set(r.b, r.a);
  }
  return m;
}

// a routine of bank 4 from `pc`, until it returns
function call(cpu, m, pc) {
  cpu.setRegs({ pc, sp: 0x7F00 });
  m[0x7F00] = 0; m[0x7F01] = 0;
  for (let n = 0; cpu.pc !== 0; n++) {
    if (cpu.pc < 0xC000 || n > 100000) throw new Error('left the music at ' + cpu.pc.toString(16));
    cpu.step();
  }
}

function record() {
  const m = memory();
  let sel = 0, cur = [];
  const cpu = new CPU(m, { io: {
    out(port, v) {
      if ((port & 0xC002) === 0xC000) sel = v & 15;
      else if ((port & 0xC002) === 0x8000) cur.push(sel, v);
      else throw new Error('out to port ' + port.toString(16));
    },
    in(port) { throw new Error('in from port ' + port.toString(16)); } } });
  m[0xC086] = 0x50;               // the title loop's tick every $50 turns
  call(cpu, m, 0xC01C);           // music_start
  const writes = [];              // [T-state, reg, value]
  let t = 0, env = 0; const envs = new Set();
  for (let k = 0; k < TURNS; k++) {
    cur = [];
    call(cpu, m, 0xC074);         // music_turn
    t += TURN;
    if (m[0xC084] === m[0xC086]) {  // a tick
      t += TICK - TURN + PER_WRITE * cur.length / 2;
      for (let i = 0; i < cur.length; i += 2) {
        writes.push([t, cur[i], cur[i + 1]]);
        if ((cur[i] >= 11 && cur[i] <= 13) || (cur[i] >= 8 && cur[i] <= 10 && cur[i + 1] & 16)) { if (!env++) console.log('envelope write', cur[i], cur[i + 1], 'at', (t / CLOCK).toFixed(2), 's'); envs.add(cur[i] + ':' + cur[i + 1]); }
      }
    }
  }
  cur = [];
  call(cpu, m, 0xC04C);           // music_silence
  for (let i = 0; i < cur.length; i += 2) writes.push([t, cur[i], cur[i + 1]]);
  const calls = [];
  for (const [at, reg, v] of writes) {
    const j = Math.floor(at * HZ / CLOCK);
    while (calls.length <= j) calls.push([]);
    calls[j].push(reg, v);
  }
  if (env) console.log('envelope writes:', env, [...envs].slice(0, 20).join(' '));
  return { log: AY.pack({ clock: AY.CLOCK, hz: HZ, calls }), seconds: t / CLOCK, env, writes: writes.length };
}

const r = record();
const fail = [];
const check = (what, ok) => { if (!ok) fail.push(what); console.log((ok ? 'ok   ' : 'FAIL ') + what); };
check(`the tune lasts ${r.seconds.toFixed(1)} s, ${r.writes} writes`, r.seconds > 36 && r.seconds < 39);
check(`it uses the envelope (${r.env} writes), which ay.js plays`, r.env > 0);
const html = fs.readFileSync(PAGE, 'utf8');
const re = /(<script type="application\/json" id="cc-sound">)([\s\S]*?)(<\/script>)/;
const json = JSON.stringify({ tunes: [{ id: 'title', log: r.log }] });
if (process.argv.includes('--write')) {
  if (!re.test(html)) throw new Error('no <script id="cc-sound"> on the page');
  fs.writeFileSync(PAGE, html.replace(re, (_, a, b, c) => a + json + c));
  console.log('wrote the recording into how-it-works.html');
} else {
  const m = html.match(re);
  check('the page plays the tune the listing makes', !!m && m[2] === json);
}
if (fail.length) { console.log(fail.length + ' failed'); process.exit(1); }
console.log('all passed');
