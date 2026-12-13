'use strict';
// The How it works tab's music and effects (how-it-works.html, block sb-music, which runs the port's copy
// of the sound driver) against the game's own driver run on the Z80 (kit/spectrum/z80.js) from the
// same bytes: sound_requests ($8558) called once for each fiftieth of a second, with the same
// request at $8452 (tune) or $8454 (effect). Every write to the sound chip, register and value, in
// every call, must be the same for the three tunes, played to their end, and for the fourteen
// effects, to the page's last call and 50 calls past it, with the first channel silent after.
// The port's files in the page must be play.html's.
//   node games/spectrum/switchblade/test_music.js
const path = require('path');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const { CPU } = require(path.resolve(__dirname, '../../../kit/spectrum/z80.js'));
const g = game(__dirname);

let fails = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) fails++; };

const FILES = ['core.js', 'g-draw.js', 'g-irq.js', 'g-move.js', 'g-object.js', 'g-room.js', 'g-sound.js', 'g-sprite.js', 'g-text.js', 'g-title.js', 'g-touch.js'];
for (const f of FILES) g.sameBlock('port/src/' + f, 'play.html');
check(true, 'how-it-works.html carries the same ' + FILES.length + ' port files as play.html');
for (const f of FILES) g.run('how-it-works.html', 'port/src/' + f, f === 'core.js' ? 'SBPort' : 'SBGroups');
const { sbMusic } = g.run('how-it-works.html', 'sb-music', 'sbMusic');
const main = g.listing('parts/main/listing.json').ram, bank4 = g.listing('parts/bank-04/listing.json').ram;
const S = sbMusic(main, bank4);

// the game's driver on the Z80: the AY's ports are $FFFD (select, $C000 in the decoding the 128
// uses) and $BFFD (write, $8000)
function z80(setup, n) {
  const m = new Uint8Array(0x10000);
  m.set(main); m.set(bank4.subarray(0xC000), 0xC000);
  let sel = 0, cur;
  const cpu = new CPU(m, { io: { in: () => 0xFF, out(port, v) {
    if ((port & 0xC002) === 0xC000) sel = v & 15;
    else if ((port & 0xC002) === 0x8000) cur.push(sel, v & 255);
  } } });
  setup(m);
  const calls = [], playing = [];
  for (let k = 0; k < n; k++) {
    cur = [];
    cpu.setRegs({ pc: 0x8558, sp: 0x5FF0 }); m[0x5FF0] = 0; m[0x5FF1] = 0;
    for (let s = 0; cpu.pc !== 0; s++) { if (s > 300000) throw new Error('sound_requests did not return'); cpu.step(); }
    calls.push(cur); playing.push(m[0xC006]);
  }
  return { calls, playing };
}
const same = (a, b) => a.length <= b.length && a.every((c, k) => c.length === b[k].length && c.every((v, i) => v === b[k][i]));

for (const t of [0, 1, 2]) {
  const page = S.tune(t), game = z80(m => { m[0x8452] = t; m[0x8454] = 0xFF; m[0x8455] = 1; }, page.length + 2);
  const end = game.playing.findIndex((p, k) => k > 2 && !p);
  check(same(page, game.calls) && end === page.length, 'tune ' + t + ': ' + page.length + ' calls the same as the game\'s, which ends its tune at call ' + end);
}
let ok = 0;
for (let e = 0; e < 14; e++) {
  const page = S.effect(e), game = z80(m => { m[0x8452] = 0xFF; m[0x8454] = e; }, page.length + 50);
  const reg = new Uint8Array(16);
  let after = false;
  game.calls.forEach((c, k) => { for (let i = 0; i < c.length; i += 2) reg[c[i]] = c[i + 1]; if (k >= page.length && (reg[8] & 15) && (~reg[7] & 9)) after = true; });
  if (same(page, game.calls) && !after && page.length > 1) ok++;
  else console.log('     effect ' + e + ': ' + page.length + ' calls' + (after ? ', the game still sounding after them' : ', differ'));
}
check(ok === 14, ok + ' of 14 effects the same as the game\'s, call for call, and silent after');

console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
