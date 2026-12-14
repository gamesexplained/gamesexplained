#!/usr/bin/env node
// Hold the Music tab's port of the sound-effect player against the game's own. music.html's svs-sfx
// block (createSfx) runs beside play_sfx ($9226) on the kit's 6502 simulator, over the bytes of the
// committed listing, both halves of the frame's interrupt each frame ($35 = 0, then 1), as the game
// calls it. Every effect, 1-19, is played alone from a silent voice; then every pair, the second
// asked for by either spy while the first sounds, so a lower priority is dropped and an equal or
// higher one cuts the first off. Every frame the SID writes of the two must be the same, in the same
// order. The table on the page is drawn from SVS_SFX, so SVS_SFX must be the listing's bytes.
// Everything it needs is committed. It exits 1 on any difference.
//   node games/c64/spy-vs-spy/test_sfx.js [page.html]
const path = require('path'), ROOT = path.resolve(__dirname, '../../..');
const portCheck = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const { CPU } = require(path.join(ROOT, 'kit/cpu/cpu6502.js'));
const g = portCheck.game(__dirname), page = process.argv[2] ? path.resolve(process.argv[2]) : 'music.html';
const html = g.read(page);
const { createSfx } = g.run(page, 'svs-sfx', 'createSfx');
const dm = html.match(/SVS_SFX\s*=\s*(\{[^}]*\})/);
if (!dm) { console.error('no SVS_SFX data'); process.exit(1); }
const DATA = JSON.parse(dm[1].replace(/(\w+):/g, '"$1":'));
const image = g.listing().ram;
let bad = 0;
const fail = (...w) => { if (bad++ < 10) console.log('DIFFERS', ...w); };
const hex = Array.from(image.slice(0x20CB, 0x21BF), v => v.toString(16).padStart(2, '0')).join('');
if (DATA.base !== 0x20CB || DATA.hex !== hex) fail('SVS_SFX is not $20CB-$21BE of the listing');

function pair(a, b, at, by) {                              // effect a for the white spy, then b at frame at for spy by
  const m = image.slice();
  let game = [];
  const io = {
    read(x) { throw new Error('read $' + x.toString(16)); },
    write(x, v) { if (x >= 0xD400 && x <= 0xD418) game.push(x - 0xD400, v); else throw new Error('write $' + x.toString(16)); },
  };
  const cpu = new CPU(m, { port: { dir: 0x2F, data: 0x35 }, io });
  for (const z of [0x36, 0x37, 0x38, 0x39, 0x67, 0x68]) m[z] = 0;
  m[0x67] = a;
  const drv = createSfx(DATA);
  drv.init(a - 1);
  let frames = 0;
  for (let f = 0; f < 400; f++) {
    if (b && f === at) { m[0x67 + by] = b; drv.start(by, b); }
    game = f === 0 ? [0x18, 0x0F] : [];
    for (const x of [0, 1]) { m[0x35] = x; cpu.call(0x9226, {}); }
    drv.play();
    if (game.join() !== drv.writes.join()) { fail(`effect ${a}` + (b ? ` then ${b} at frame ${at} for spy ${by}` : ''), 'frame', f, 'game', game.join(), 'port', drv.writes.join()); return; }
    const st = drv.state();
    if (st.pri !== m[0x36] || st.gate !== m[0x37] || st.left !== m[0x38] || st.want[0] !== m[0x67] || st.want[1] !== m[0x68]) {
      fail(`effect ${a} frame ${f}: the port's state`, JSON.stringify(st), 'the game\'s', [m[0x36], m[0x37], m[0x38], m[0x67], m[0x68]].join()); return;
    }
    if (drv.playing()) frames++;
  }
  if (drv.playing()) fail(`effect ${a}` + (b ? ` then ${b}` : ''), 'still playing after 400 frames');
}
let runs = 0;
for (let a = 1; a <= 19; a++) { pair(a, 0); runs++; }
for (let a = 1; a <= 19; a++) for (let b = 1; b <= 19; b++) for (const by of [0, 1]) for (const at of [1, 3, 30]) { pair(a, b, at, by); runs++; }
console.log(`${runs} runs, ${bad ? bad + ' differ' : 'every write matches'}`);
process.exit(bad ? 1 : 0);
