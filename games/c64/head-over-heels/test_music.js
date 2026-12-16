'use strict';
// Holds music.html's player, the game's own sound code on the kit's 6502 as sid.js hands it to
// createDriver, against the game's own path to it run on the kit's simulator over the listing:
// reset_sound_driver ($0B9B) as at start-up, sound_enable ($66CD) bit 7 set as the sound menu sets
// it, sfx_allowed ($AC74) = 1, the request in $07 and play_sound_request ($ACE7); then, once a frame
// for 3,000 frames, the game's raster interrupt handler (handle_raster_irq, $95E1, taken as an
// interrupt from the vector, with $01 = $30 as in play), which maps I/O in itself and calls
// sound_tick. Every SID write is compared in order; the handler's VIC writes are left out.
const path = require('path'), vm = require('vm');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const kit = require(path.resolve(__dirname, '../../../kit/cpu/cpu6502.js')), { CPU } = kit;
const g = game(__dirname);
const got = g.run('music.html', 'createDriver', 'createDriver', 'HOH_SOUNDS');
const createDriver = vm.runInNewContext('(' + got.createDriver + ')', {});
const ram = g.listing('listing.json').ram;
const FRAMES = 3000;
const REQ = [0xC3, 0xC2, 0xC5, 0xC1, 0xC6, 0xC7, 0xC8, 0xC4, 0x40, 0x41, 0x42, 0x43, 0x44, 0x45, 0x46,
  0, 1, 2, 3, 4, 5, 6, 7, 8, 0x47, 0x48, 0x80, 0x81, 0x82, 0x83, 0x84, 0x85, 0x86, 0x87, 0x88];
let bad = 0;
if (got.HOH_SOUNDS.length !== REQ.length) { console.log('HOH_SOUNDS has ' + got.HOH_SOUNDS.length + ' entries'); bad++; }
function check(name, n) {
  const d = createDriver({ ram: ram.slice() }, kit);
  const m = ram.slice(), sid = new Uint8Array(25);
  let w = [];
  const cpu = new CPU(m, { port: 0x35, io: {
    read: a => { if (a >= 0xD400 && a <= 0xD418) return sid[a - 0xD400]; if (a >= 0xD000 && a < 0xD400) return 0; throw new Error('read ' + a.toString(16)); },
    write: (a, v) => { if (a >= 0xD400 && a <= 0xD418) { sid[a - 0xD400] = v; w.push(a - 0xD400, v); } else if (!(a >= 0xD000 && a < 0xD400)) throw new Error('write ' + a.toString(16)); } } });
  const busy = () => !!(m[0xF4] | m[0xF5] | m[0xF6] | m[0x99] | m[0xBC] | m[0xDF]);
  cpu.call(0x0B9B, {}, { maxSteps: 1e6 });
  m[0x66CD] = 0x80; m[0xAC74] = 1; m[0x07] = REQ[n];
  cpu.call(0xACE7, {}, { maxSteps: 1e6 });
  d.init(n);
  let ended = -1, gated = false, on = busy();
  for (let f = 0; f < FRAMES; f++) {
    const start = f === 0 ? w : []; if (f) w = [];
    if (on) { m[0x01] = 0x30; cpu.irq(0x95E1, { maxSteps: 1e6 }); if (!busy()) on = false; } else if (ended < 0) ended = f;
    d.play();
    const b = f === 0 ? start : w;
    for (let i = 0; i < b.length; i += 2) if ([4, 11, 18].includes(b[i]) && (b[i + 1] & 1)) gated = true;
    if (d.writes.join(',') !== b.join(',')) { console.log(`${name}: frame ${f} differs`); bad++; return; }
    if (d.playing() !== on) { console.log(`${name}: frame ${f}: the port says ${d.playing() ? 'playing' : 'ended'}`); bad++; return; }
  }
  if (!gated) { console.log(`${name}: no voice was ever gated on`); bad++; return; }
  console.log(`${name}: ${FRAMES} frames agree` + (ended >= 0 ? `, ends at frame ${ended}` : ', still playing'));
}
got.HOH_SOUNDS.forEach((name, n) => check(name, n));
process.exit(bad ? 1 : 0);
