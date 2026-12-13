'use strict';
// The recording Discoveries plays, made again from the listing and held to the page's copy: Jetman
// walking off the end of a ledge by himself. The game's own code runs on the kit's 48K machine
// (kit/spectrum/machine.js) from the loader's hand-over, with the listing's bytes, the ROM's bytes
// Play carries (play.html, jp-data) and Play's stand-in for the ROM's interrupt routine, as
// test_play.js does. A game is started with 5, and once Jetman may move, keys steer him as a
// player would: left (Z) clear of the middle ledge, up (Q) above it, right (X) over it, and then
// no key at all, so that he drifts right, lands on the ledge near its right end facing right, and
// walks off it. The aliens' records are emptied each frame, so that none comes near him. Each
// frame: Jetman's type, x and y, and the take-off puff's type, x and y.
// It also checks the instruction at $69D3 during play: LD A,($0244) between frame ticks, as
// unpatch ($698B) leaves it, where the code block loaded LD A,($5DCE).
//   node games/spectrum/jetpac/test_discoveries.js           (check the page)
//   node games/spectrum/jetpac/test_discoveries.js --write   (write the recording into the page)
const path = require('path'), fs = require('fs');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const { Machine } = require(path.join(ROOT, 'kit/spectrum/machine.js'));
const g = game(__dirname);
const PAGE = 'discoveries.html', play = g.read('play.html');
const cost = JSON.parse(/^window\.JP_COST = ([\s\S]*?);\n<\/script>/m.exec(play)[1]);
const data = JSON.parse(/<script type="application\/json" id="jp-data">([^<]*)<\/script>/.exec(play)[1]);
const b64 = s => new Uint8Array(Buffer.from(s, 'base64'));
const L = g.listing();
const rom = new Uint8Array(0x4000);
for (const r of data.rom) rom.set(b64(r.bytes), r.from);
function gameMachine() {
  const ram = L.ram.slice();
  ram[0x5C36] = 0x00; ram[0x5C37] = 0x3C;
  ram[0x5C78] = 0x41; ram[0x5C79] = 0x83; ram[0x5C7A] = 0;
  const m = new Machine({ ram, rom, passAt: 0x6345, regs: { pc: 0x61E5, sp: 0x5FFC, iy: 0x5C3A, im: 1, iff1: 1, iff2: 1, i: 0x3F } });
  m.hooks[0x0038] = mm => {
    const r = mm.ram, v = (r[0x5C78] | r[0x5C79] << 8) + 1;
    r[0x5C78] = v & 255; r[0x5C79] = (v >> 8) & 255;
    if (v > 0xFFFF) r[0x5C7A] = (r[0x5C7A] + 1) & 255;
    mm.cpu.tstates += cost.irq || 0;
    mm.cpu.iff1 = mm.cpu.iff2 = 1; mm.ret();
    return false;
  };
  return m;
}
let fails = 0;
const fail = (...w) => { fails++; console.log('FAIL', ...w); };

const m = gameMachine(), M = m.ram;
const calm = () => { for (let a = 0x5D50; a < 0x5D80; a += 8) M[a] = 0; };
// the screen as the first pass begins: the ledges, the score line and the lives, nothing moving yet
let ledges = null;
m.onPass = () => { if (!ledges) ledges = M.slice(0x4000, 0x5B00); return false; };
// the instruction at $69D3 each time a pass reaches its random number outside a frame tick
const seen = new Set();
m.hooks[0x69C7] = mm => { if (!mm.ram[0x5DD5]) seen.add([0x69D3, 0x69D4, 0x69D5].map(a => mm.ram[a].toString(16).toUpperCase().padStart(2, '0')).join(' ')); return false; };
for (let f = 0; f < 40; f++) { if (f >= 30 && f < 36) m.press('5'); else m.releaseAll(); m.runFrames(1); }
for (let f = 0; f < 400 && (M[0x5DD7] || !(M[0x5D00] & 0x3F)); f++) { calm(); m.runFrames(1); }
const was = [0x69D3, 0x69D4, 0x69D5].map(a => L.ram[a].toString(16).toUpperCase().padStart(2, '0')).join(' ');
if (seen.size !== 1 || !seen.has('3A 44 02')) fail('the instruction at $69D3 in play: ' + [...seen].join(', '));
else console.log('$69D3 in play: 3A 44 02, LD A,($0244), at every pass; the code block loaded ' + was);
const rows = [], log = () => rows.push(M[0x5D00], M[0x5D01], M[0x5D02], M[0x5D48], M[0x5D49], M[0x5D4A]);
let phase = 0, idle = 0, walked = false, landedAt = null;
for (let f = 0; f < 1500 && idle < 60; f++) {
  calm();
  const t = M[0x5D00] & 0x3F, x = M[0x5D01], y = M[0x5D02];
  m.releaseAll();
  if (phase === 0) { if (x > 92) m.press('Z'); else phase = 1; }
  if (phase === 1) { if (y > 66) m.press('Q'); else phase = 2; }
  if (phase === 2) { if (x < 132) { m.press('X'); if (y > 60) m.press('Q'); } else phase = 3; }
  if (phase >= 2) log();
  if (phase === 3 && t === 2 && landedAt === null) landedAt = [x, y, M[0x5D00] & 0x40 ? 'left' : 'right'];
  if (phase === 3 && landedAt && t === 1) walked = true;
  if (walked) idle++;
  m.runFrames(1);
}
const frames = rows.length / 6;
if (!landedAt) fail('Jetman never landed on the ledge');
else if (!walked) fail('Jetman landed at ' + landedAt + ' and stayed');
else console.log('Jetman landed at x ' + landedAt[0] + ', y ' + landedAt[1] + ', facing ' + landedAt[2] + ', and walked off; ' + frames + ' frames');

const made = { walk: Buffer.from(rows).toString('base64'), ledges: Buffer.from(ledges).toString('base64') };
const json = JSON.stringify(made);
if (process.env.DV_DUMP) fs.writeFileSync(process.env.DV_DUMP, json);
const html = fs.existsSync(path.join(__dirname, PAGE)) ? fs.readFileSync(path.join(__dirname, PAGE), 'utf8') : '';
const re = /(<script type="application\/json" id="dv-data">)([^<]*)(<\/script>)/;
if (process.argv.includes('--write')) {
  if (!re.test(html)) { console.log('FAIL: ' + PAGE + ' has no dv-data block'); process.exit(1); }
  fs.writeFileSync(path.join(__dirname, PAGE), html.replace(re, (_, a, b, c) => a + json + c));
  console.log('wrote the recording into ' + PAGE);
} else {
  const r = re.exec(html);
  if (!r) fail(PAGE + ' has no dv-data block');
  else if (r[2] !== json) fail(PAGE + ': the recording differs from the one the listing makes now (run with --write)');
  else console.log('the page\'s recording is the one the listing makes');
}
console.log(fails ? fails + ' check(s) failed' : 'all Discoveries recordings hold');
process.exitCode = fails ? 1 : 0;
