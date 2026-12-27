#!/usr/bin/env node
'use strict';
// Holds the sound buttons of music.html (createDriver over QftVoice) against the game running on
// the kit's machine from listing.json: each effect and the ending's tune is asked for while the
// caveman rides, and every write that the game makes to the SID until the sound ends must be the
// page's, in order. A fall is compared with a real fall into the lava, as the run of
// pitches that voice 1 goes through. The rolling wheel is compared with the frames on which the game
// starts its rumble at speed 10.
const path = require('path'), ROOT = path.resolve(__dirname, '../../..');
const { boot, A, ok, g } = require('./test_pages.js');
const Cpu = require(path.join(ROOT, 'kit/cpu/cpu6502.js'));
g.sameBlock('qft-sound');
const { createDriver, QFT_SOUNDS, QFT_MEM } = g.run('music.html', 'qft-driver', 'createDriver', 'QFT_SOUNDS', 'QFT_MEM'), { QftVoice } = g.run('music.html', 'qft-sound', 'QftVoice');
const T = g.listing().ram, mem = QFT_MEM.map(([a, b]) => [a, Array.from(T.slice(a, b + 1))]), D = { mem, list: QFT_SOUNDS, voice: QftVoice.toString() };
const quiet = (r) => { for (let i = 0; i < 14; i++) r[A.ground + i] = 0; };
QFT_SOUNDS.forEach((s, t) => {
  const d = createDriver(D, Cpu); d.init(t); let n = 0, wrong = 0, notes = 0;
  const m = boot(0), r = m.ram, rec = m.screen();
  m.onPass = (q) => { quiet(r); q.joy = 0x1f; return false; };
  // an interrupt that lands while the game is counting in decimal (print_speed, the score) does its own
  // sums in decimal too, and one frame of a sound has a wrong pitch; the page has no such frame
  m.hooks[0x943b] = () => { m.cpu.d = 0; return false; };
  while (r[A.wait]) rec.frame();
  if (s.ask === 7) {                                                 // the lava: the pitches, in order
    r[A.step] = 4; r[A.progress] = 0xff; while (r[A.action] !== 0x20) rec.frame();
    const game = [], mine = [], put = (a, v) => { if (a[a.length - 1] !== v) a.push(v); };
    while (r[A.action] === 0x20) { m.sidLog = []; rec.frame(); for (const e of m.sidLog) if (e[1] === 1 && r[A.action] === 0x20) put(game, e[2]); }
    while (d.playing()) { d.play(); const w = d.writes; for (let i = 0; i < w.length; i += 2) if (w[i] === 1) put(mine, w[i + 1]); }
    const at = game.indexOf(mine[0]); n = mine.length; mine.forEach((v, i) => { if (game[at + i] !== v) wrong++; }); if (wrong) console.log(game.join(), '|', mine.join());
  } else if (s.beats) {
    const starts = [], mine = []; for (let f = 0; f < 320; f++) { m.sidLog = []; rec.frame(); if (m.sidLog.some((e) => e[1] === 4 && e[2] === 0x81)) starts.push(f); }
    for (let f = 0; f < 150; f++) { d.play(); const w = d.writes; for (let i = 0; i < w.length; i += 2) if (w[i] === 4 && w[i + 1] === 0x81) mine.push(f); }
    const gaps = (a) => a.slice(1).map((v, i) => v - a[i]).join(' '); n = mine.length; wrong = gaps(starts).includes(gaps(mine)) ? 0 : 1; if (wrong) console.log(gaps(starts), '|', gaps(mine));
  } else {
    r[0x4077] = 0; while (r[0x4077]) rec.frame(); r[0x4077] = s.ask;
    const game = [], mine = []; let frames = 0;                      // write for write, in order
    while (r[0x4077] === s.ask || r[0x4077] > 2) { m.sidLog = []; rec.frame(); if (m.sidLog.length || frames) frames++; for (const e of m.sidLog) game.push(e[1] + '=' + e[2]); }
    while (d.playing() && mine.length < 5000) { d.play(); const w = d.writes; for (let i = 0; i < w.length; i += 2) mine.push(w[i] + '=' + w[i + 1]); }
    mine.splice(0, mine.indexOf('4=0')); n = game.length; notes = game.filter((v) => /^4=/.test(v) && +v.slice(2) & 1).length;
    game.forEach((v, i) => { if (mine[i] !== v && wrong++ < 3) console.log(s.name, i, v, mine[i]); });
    if (mine.slice(n).some((v) => !/^(4|11)=\d*[02468]$/.test(v))) { wrong++; console.log(s.name, 'plays on:', mine.slice(n, n + 8).join(' ')); }
    if (!notes) wrong++;
  }
  ok(s.name + ', writes', n, wrong);
});
