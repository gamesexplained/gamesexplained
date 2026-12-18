'use strict';
// A self-test of kit/c64/sid_record.js: random calls of SID writes, weighted to what effects do
// (gates turned off and on again within a call, the test bit, sweeps of pitch, the volume), played
// through the site's player (site/lib/sid.js) as they are and reduced: every sample, and what the
// player's display reads from each call, must be the same. Then encode and decode, and the page's
// driver: the first call writes every register, the gates and the volume go to 0 after the last
// call and on Stop, and playing() then turns false.
// Exits 1 on any failure. node kit/c64/test_sid_record.js
const path = require('path'), vm = require('vm');
require(path.join(__dirname, '../../site/lib/sid.js'));
const { reduce, encode, decode, driverSource } = require('./sid_record.js');
const E = globalThis.C64Sid.engine();

let fails = 0;
const check = (what, ok) => { if (!ok) { fails++; console.log('FAIL', what); } else console.log('ok  ', what); };

let seed = 0x2545F491;
const rnd = (n) => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return ((seed >>> 0) % n); };
const CTRL = [0x00, 0x01, 0x10, 0x11, 0x20, 0x21, 0x40, 0x41, 0x80, 0x81, 0x08, 0x09, 0x18, 0x15, 0x14, 0x43];
function randomCalls(n) {
  const calls = [];
  for (let c = 0; c < n; c++) {
    const w = [], k = rnd(10) < 3 ? 0 : rnd(40);
    for (let i = 0; i < k; i++) {
      const x = rnd(3), pick = rnd(12);
      if (pick < 4) w.push(7 * x + 4, CTRL[rnd(pick < 2 ? 6 : CTRL.length)]);
      else if (pick < 8) w.push(7 * x + rnd(2), rnd(256));
      else if (pick < 9) w.push(7 * x + 2 + rnd(2), rnd(256));
      else if (pick < 10) w.push(7 * x + 5 + rnd(2), rnd(256));
      else if (pick < 11) w.push(24, 0x0F & (rnd(3) ? 15 : rnd(16)));
      else w.push(21 + rnd(3), rnd(256));
    }
    calls.push(w);
  }
  return calls;
}
// a driver that plays calls as they are: every register first, then each call's writes
function plain(regs, calls) {
  const sid = new Uint8Array(25);
  let i = -1;
  const d = { sid, writes: [], init() { i = -1; }, stop() {}, playing: () => i < calls.length,
    play() {
      const w = i < 0 ? Array.from(regs).flatMap((v, r) => [r, v]).concat(calls[0] || []) : (calls[i] || []);
      if (i < 0) i = 0;
      i++;
      for (let k = 0; k + 1 < w.length; k += 2) if (w[k] < 25) sid[w[k]] = w[k + 1];
      d.writes = w;
    } };
  return d;
}
const PERIOD = 1638, RATE = 44100;
function render(drv, calls) {
  const p = E.createPlayer(drv, RATE, { period: PERIOD }), snaps = [];
  p.command({ cmd: 'start', tune: 0 });
  const n = Math.ceil((calls.length + 2) * PERIOD / E.CLOCK * RATE), out = new Float32Array(n);
  p.render(out, n, 0, (s) => snaps.push(JSON.stringify(s.v.map((v) => [v.freq, v.pw, v.ctrl, v.ad, v.sr, v.again])) + s.vol));
  return { out, snaps };
}

for (let run = 0; run < 30; run++) {
  const regs = Array.from({ length: 25 }, () => rnd(256)), calls = randomCalls(300);
  regs[24] = 0x0F;
  const red = reduce(regs, calls);
  const a = render(plain(regs, calls), calls), b = render(plain(regs, red), red);
  let diff = -1;
  for (let i = 0; i < a.out.length && diff < 0; i++) if (a.out[i] !== b.out[i]) diff = i;
  const before = calls.reduce((s, w) => s + w.length, 0) / 2, after = red.reduce((s, w) => s + w.length, 0) / 2;
  check(`random calls ${run + 1}: the same ${a.out.length} samples from ${after} writes as from ${before}` + (diff >= 0 ? `, first difference at sample ${diff}` : ''), diff < 0);
  check(`random calls ${run + 1}: the display reads the same from every call`, a.snaps.join() === b.snaps.join());
}

// a sweep that turns the gate off and on at every step, many steps to a call, reduces to a few writes
{
  const calls = [];
  for (let c = 0; c < 20; c++) { const w = []; for (let s = 0; s < 30; s++) w.push(1, 200 - c * 5 - s, 4, 0x10, 4, 0x11); calls.push(w); }
  const red = reduce(new Array(25).fill(0), calls);
  check('a sweep restarting its note 30 times a call keeps 3 writes a call', red.every((w) => w.length === 6));
}

{
  const calls = randomCalls(50);
  check('decode(encode(calls)) gives the calls back', JSON.stringify(decode(encode(calls))) === JSON.stringify(calls.map((w) => w.map((v) => v))));
}

// the page's driver, made from its text alone, as the worklet makes it
{
  const createDriver = vm.runInNewContext('(' + driverSource + ')', {});
  const regs = Array.from({ length: 25 }, (_, r) => (r === 24 ? 15 : r));
  const calls = [[1, 0x20, 4, 0x11], [], [1, 0x10]];
  const d = createDriver({ tunes: [{ regs, calls: encode(calls) }] });
  d.init(0);
  d.play();
  check('the first call writes every register, then the first call\'s writes', d.writes.length === 54 && d.writes[50] === 1 && d.writes[53] === 0x11);
  d.play(); d.play();
  check('the last call is played', d.writes.join() === '1,16' && d.playing());
  d.play();
  check('after the last call, the gates and the volume go to 0', d.writes.join() === '4,0,11,0,18,0,24,0' && !(d.sid[4] & 1) && !(d.sid[24] & 15));
  check('and playing() is then false', !d.playing());
  d.init(0); d.play(); d.stop();
  check('Stop: playing() holds for the call that silences the chip', d.playing());
  d.play();
  check('which turns the gates and the volume to 0', d.writes.join() === '4,0,11,0,18,0,24,0' && !d.playing());
}

console.log(fails ? `${fails} failure(s)` : 'OK - sid_record');
process.exit(fails ? 1 : 0);
