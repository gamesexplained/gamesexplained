'use strict';
// Holds the page's sound players to the game's own code. sound.html's mm-music block (createDriver)
// runs the game's sound engine and music on the kit's 6502 from the listing over MM_DRIVER_RANGES
// alone, with the music's code (sound 2, from the listing of the part music) at $A000 and each tune
// or effect at $9000. Here the same code runs over the listing's whole memory, with the player and
// the resource put somewhere else in the heap and the sound tables pointing there, started as the
// game starts it: the start-up's reset_sid ($48D8, called from $832B), the restart's setting of the built-in sounds 3, 4 and 5 ($04C3-$04F2), then
// op_start_music's calls ($65C8) for a tune or play_sound's ($662E) for an effect, and
// play_sound_frame ($481B) once a frame as the frame interrupt calls it. For every button of the
// players, both must make the same writes to the SID in the same order every frame, for up to
// 110 seconds or until the sound ends, and end on the same frame. Then each is stopped
// halfway as the game stops it, and the two must stay the same for a second after.
const path = require('path'), ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const kit = require(path.join(ROOT, 'kit/cpu/cpu6502.js')), { CPU } = kit;
const g = game(__dirname), page = process.argv[2] || 'sound.html';
g.sameBlock('mm-music');
const P = g.run(page, 'mm-music', 'createDriver', 'MM_DRIVER_RANGES'), MM_DRIVER_RANGES = P.MM_DRIVER_RANGES;
// made from its source text alone, as the player's AudioWorklet makes it: a driver that leans on
// the page's other names stops there (kit/skills/c64/steps, "sound")
const createDriver = require('vm').runInNewContext('(' + P.createDriver + ')', { atob });   // the worklet's atob, which sid.js gives it
const L = g.listing('parts/main/listing.json');
const player = g.listing('parts/music/listing.json').ram.slice(0xB5AC, 0xBB6B);   // sound 2, as the page takes it
const src = g.read(page);
const j = /<script type="application\/json" id="mm-sounds">([\s\S]*?)<\/script>/.exec(src);
if (!j) throw new Error(page + ' has no mm-sounds data');
const S = JSON.parse(j[1]);
if (S.tunes.length !== 3 || S.unused.length !== 3) throw new Error(`${page} carries ${S.tunes.length} tunes and ${S.unused.length} unused sounds, not 3 and 3`);
const b64 = (s) => Uint8Array.from(Buffer.from(s, 'base64'));
const mem = MM_DRIVER_RANGES.map(([a, b]) => [a, L.ram.slice(a, b + 1)]);
const FRAMES = 110 * 50, AT = 0x8100, PLAYER = 0xB700, HI = 0x78C5, LO = 0x790B, USED = 0x7951;
let bad = 0, frames = 0, buttons = 0, ended = 0;
const fail = (...w) => { if (bad++ < 10) console.log('DIFFERS', ...w); };

function reference(c) {
  const m = L.ram.slice(), w = [];
  m.set(player, PLAYER);
  for (const [n, a] of [[3, 0x53CD], [4, 0x53FA], [5, 0x5427]]) { m[USED + n] = 0x80; m[LO + n] = a & 255; m[HI + n] = a >> 8; }
  m[LO + 2] = PLAYER & 255; m[HI + 2] = PLAYER >> 8;
  m.set(b64(c.b), AT);
  m[LO + c.n] = AT & 255; m[HI + c.n] = AT >> 8;
  const io = {
    read(a) { throw new Error('read $' + a.toString(16)); },
    write(a, v) { if (a >= 0xD400 && a <= 0xD418) { w.push(a - 0xD400, v); return; } throw new Error('write $' + a.toString(16)); },
  };
  const cpu = new CPU(m, { port: { dir: 0x2F, data: 0x24 }, io });
  const call = (a, A) => cpu.call(a, { a: A || 0, x: 0, y: 0 }, { maxSteps: 200000 });
  const port = (v) => cpu.portWrite(1, v);
  port(0x25); call(0x48D8); port(0x24);
  if (c.music) { m[0xFEA1] = PLAYER >> 8; m[0xFEA2] = PLAYER & 255; m[0xFEA3] = 2; call(0x4C76); port(0x25); call(PLAYER + 4, c.n); port(0x24); }
  else { port(0x25); call(0x5093, c.n); call(0x4D0A, c.n); port(0x24); m[0xFE71] = 1; }
  return {
    w,
    frame() { w.length = 0; port(0x25); call(0x481B); port(0x24); },
    stop() { w.length = 0; port(0x25); call(c.music ? 0x4CAA : 0x5093, c.n); port(0x24); },
    on() { return c.music ? m[0x4816] !== 0 : (m[USED + c.n] & 0x7F) !== 0; },
  };
}

const lengths = [];
for (const [list, set] of [[S.tunes, 'tune'], [S.effects, 'effect'], [S.unused, 'effect']]) list.forEach((c, t) => {
  const D = { mem, player, tunes: list };
  const drv = createDriver(D, kit), ref = reference(c);
  drv.init(t);
  buttons++;
  if (drv.writes.join() !== ref.w.join()) { fail(set, c.n, 'start', drv.writes.join(), '|', ref.w.join()); return; }
  if (!(drv.sid[24] & 15)) { fail(set, c.n, 'starts with the chip at volume 0, so nothing is heard'); return; }
  let f = 0;
  for (; f < FRAMES; f++) {
    ref.frame(); drv.play(); frames++;
    if (ref.w.join() !== drv.writes.join()) { fail(set, c.n, 'frame ' + f, ref.w.join(), '|', drv.writes.join()); return; }
    if (ref.on() !== drv.playing()) { fail(set, c.n, 'frame ' + f, ref.on() ? 'still plays in the game' : 'has ended in the game'); return; }
    if (!ref.on()) { ended++; break; }
  }
  lengths.push([set, c.n, f + 1]);
  // stopped halfway, as the game stops it
  const half = Math.max(1, f >> 1), d2 = createDriver(D, kit), r2 = reference(c);
  d2.init(t);
  for (let k = 0; k < half; k++) { r2.frame(); d2.play(); }
  r2.stop(); d2.stop();
  if (r2.w.join() !== d2.writes.join()) { fail(set, c.n, 'stop', r2.w.join(), '|', d2.writes.join()); return; }
  for (let k = 0; k < 50; k++) {
    r2.frame(); d2.play();
    if (r2.w.join() !== d2.writes.join()) { fail(set, c.n, 'frame ' + k + ' after the stop', r2.w.join(), '|', d2.writes.join()); return; }
    if (r2.on() || d2.playing()) { fail(set, c.n, 'plays on after the stop'); return; }
  }
});
for (const [set, n, f] of lengths.filter((l) => l[0] === 'tune')) console.log(`  tune ${n}: ${f} frames`);
console.log(`  ${lengths.filter((l) => l[0] === 'effect' && l[2] > FRAMES).length} effects still running after ${FRAMES} frames`);
console.log(`mm-music: ${buttons} buttons, ${frames.toLocaleString('en')} frames, ${ended} ended by themselves: ` + (bad ? bad + ' differences' : 'every write matches the game\'s code'));
process.exit(bad ? 1 : 0);
