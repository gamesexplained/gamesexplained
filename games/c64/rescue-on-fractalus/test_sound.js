#!/usr/bin/env node
// The music and sound players (how-it-works.html: rf-sound, rf-sound-data) against the game's own code:
// - the jingle's scripts: the 99 bytes the page carries at $1500-$1562, the LOADER file's own bytes
//   there on the Activision PAL disk (the C64 Preservation Project's G64 that orientation.md names),
//   the same in VICE 3.10's memory at the hand-over: their hash, and the sound tables
//   (sound_scripts_lo, $95B4) point sounds $2F-$31 into them;
// - every button: each frame's writes to the SID and their cycles, from the page's createDriver (made
//   from its source text alone, as the player's worklet makes it) and from the game's routines on the
//   whole listing in the kit's 6502, given the same events: the sounds asked for through
//   queue_sound ($950D), the stops through stop_all_sounds ($958D), and the bytes written, then
//   start_queued ($951F) and sound_player ($918C) once a frame, as the frame interrupt calls them;
//   no voice gated on at volume 0;
// - the tunes: the title's repeat from frame 641 every 1,280 frames and at no frame before, and
//   the score screen's tune, played past the cut, from frame 1,369 every 1,280 frames; the
//   jingle ends after 170 frames and sets bit 7 of $14B8 on its last, which the loader waits for;
//   the level-complete tune sets $D3 on its first frame and clears it on its last, the 154th, which
//   return_to_mother_ship waits for; the score screen's tune clears $D4 after 728 frames, where
//   score_screen stops it for the title tune; the title tune writes message 22 and 23 to $91 by
//   turns every 160 frames, which show_title_message puts on the message line;
// - each effect against the code that starts it: the sounds it asks for are those the routines it
//   names start (an ldx #, or the inx after one, before a jsr or jmp to start_sound, or the sound
//   number act_on_key leaves in $DF), and the bytes it sets are those the code sets: the bay's move
//   is lower_level ($B64F) run on the listing, its waits cut short and counted; the refused level is
//   refuse_level's; the saucer's widths follow saucer_sound_width; the steps, knocks, climbing, the
//   figure killed and the low-energy warning are spaced as their routines wait.
//   node games/c64/rescue-on-fractalus/test_sound.js
'use strict';
const path = require('path'), vm = require('vm'), crypto = require('crypto');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const C64Cpu = require(path.resolve(__dirname, '../../../kit/cpu/cpu6502.js'));
const { CPU } = C64Cpu;
const g = game(__dirname);
const { createDriver } = g.run('how-it-works.html', 'rf-sound', 'createDriver');
const D = g.run('how-it-works.html', 'rf-sound-data', 'RF_TUNES', 'RF_SOUNDS', 'RF_LOOPS', 'RF_LOADER', 'rfSoundMem');
const make = vm.runInNewContext('(' + createDriver + ')', {});
const L = g.listing(), M = L.ram;
let bad = 0, frames = 0;
const fail = (...w) => { if (bad++ < 30) console.log('FAIL', ...w); };
const hex = (v, n = 2) => '$' + v.toString(16).toUpperCase().padStart(n, '0');

// ---- the jingle's bytes
const jingle = Buffer.from(D.RF_LOADER.hex, 'hex');
if (D.RF_LOADER.at !== 0x1500 || jingle.length !== 99) fail('the jingle is', jingle.length, 'bytes at', hex(D.RF_LOADER.at, 4));
const sha = crypto.createHash('sha256').update(jingle).digest('hex');
if (sha !== 'a61b7c8f47277a4ea5b2fadfad89e53dcce55c90ecec29c0a28522a8e0a9e63c') fail('the jingle\'s bytes have the SHA-256', sha);
for (let n = 0x2F; n <= 0x31; n++) {
  const a = M[0x95B4 + n] | M[0x95EC + n] << 8;
  if (a < 0x1500 || a > 0x1562) fail(`sound ${hex(n)}'s script is at ${hex(a, 4)}, outside the jingle's bytes`);
}

// ---- the game's routines on the whole listing, with the jingle's bytes in place
function original(ev) {
  const m = M.slice(); m.set(jingle, 0x1500);
  const w = [], t = [];
  let t0 = 0, f = 0, at = 0;
  const cpu = new CPU(m, { port: 0x35, io: {
    read(a) { throw new Error('the sound routines read ' + hex(a, 4)); },
    write(a, v, c) { if (a >= 0xD400 && a <= 0xD418) { w.push(a - 0xD400, v); t.push(c.cycles - t0); } else throw new Error('the sound routines wrote ' + hex(a, 4)); },
  } });
  const call = (to, x = 0) => cpu.call(to, { a: 0, x, y: 0, d: 0 }, { maxSteps: 200000 });
  call(0x958D);
  return {
    m,
    frame() {
      w.length = 0; t.length = 0; t0 = cpu.cycles;
      while (at < ev.length && ev[at][0] <= f) {
        const e = ev[at++];
        if (e.length === 3) m[e[1]] = e[2]; else if (e[1] < 0) call(0x958D); else call(0x950D, e[1]);
      }
      call(0x951F); call(0x918C);
      f++;
      return { w: w.slice(), t: t.slice() };
    },
  };
}
const busy = m => [0, 2, 4].some(i => m[0x9FC3 + i] && !(m[0x9FC3 + i] & 0x80));
const mem = D.rfSoundMem(M);

function compare(list, label, most) {
  list.forEach((b, n) => {
    const drv = make({ mem, tunes: list }, C64Cpu), o = original(b.ev);
    drv.init(n);
    let vol = drv.sid[24] & 15, gateOnSilent = 0, after = 0;
    for (let f = 0; f < (most[n] || 3000); f++) {
      drv.play();
      const want = o.frame();
      frames++;
      if (want.w.join() !== drv.writes.join() || want.t.join() !== drv.times.join()) { fail(`${label} ${b.name}, frame ${f}: the game writes ${want.w.join()}, the page ${drv.writes.join()}`); return; }
      for (let k = 0; k < want.w.length; k += 2) {
        if (want.w[k] === 24) vol = want.w[k + 1] & 15;
        if ([4, 11, 18].includes(want.w[k]) && (want.w[k + 1] & 1) && !vol) gateOnSilent++;
      }
      if (drv.playing() !== (busy(o.m) || b.ev.some(e => e[0] > f))) { fail(`${label} ${b.name}, frame ${f}: the page says it is ${drv.playing() ? '' : 'not '}playing`); return; }
      if (!drv.playing() && ++after > 20) break;
    }
    if (!most[n] && drv.playing()) fail(`${label} ${b.name} still plays after 3,000 frames`);
    if (gateOnSilent) fail(`${label} ${b.name}: ${gateOnSilent} gates turned on at volume 0`);
  });
}
compare(D.RF_TUNES, 'tune', [0, 641 + 2 * 1280, 0, 0, 1369 + 2 * 1280]);
compare(D.RF_SOUNDS, 'sound', []);

// ---- the tunes
const names = D.RF_TUNES.map(t => t.name);
for (const t of [1, 4]) {
  const lp = D.RF_LOOPS[t], o = original(D.RF_TUNES[t].ev);
  const state = () => Buffer.from(o.m.subarray(0x9F80, 0xA000)).toString('hex') + Buffer.from(o.m.subarray(0x70, 0x80)).toString('hex') + o.m[0x1A] + ',' + o.m[0x1B];
  const seen = new Map();
  for (let f = 1; f <= lp.from + lp.period; f++) {
    o.frame();
    const s = state();
    if (f === lp.from + lp.period) { if (seen.get(s) !== lp.from) fail(`${D.RF_TUNES[t].name}: the state at frame ${f} is ${seen.has(s) ? 'that of frame ' + seen.get(s) : 'new'}, not that of frame ${lp.from}`); }
    else if (seen.has(s)) { fail(`${D.RF_TUNES[t].name}: frame ${f} repeats frame ${seen.get(s)}, before the loop the page gives`); break; }
    else seen.set(s, f);
  }
}
if (JSON.stringify(D.RF_LOOPS) !== JSON.stringify([null, { from: 641, period: 1280 }, null, null, { from: 1369, period: 1280 }])) fail('the loops are', JSON.stringify(D.RF_LOOPS));
// the score screen's tune in full is the score screen's three sounds with no stop
if (JSON.stringify(D.RF_TUNES[4].ev) !== JSON.stringify(D.RF_TUNES[3].ev.filter(e => e[1] >= 0))) fail('the full score tune is not the score tune without its stop');
// a byte the tune writes, frame by frame: [frame, value] at each change, and the frame it ends
function watch(t, a, most = 3000) {
  const o = original(D.RF_TUNES[t].ev.filter(e => e[1] >= 0));
  const log = []; let last = o.m[a], end = null;
  for (let f = 1; f <= most; f++) { o.frame(); if (o.m[a] !== last) { log.push([f, o.m[a]]); last = o.m[a]; } if (!busy(o.m)) { end = f; break; } }
  return { log, end };
}
{
  const j = watch(0, 0x14B8);
  if (j.end !== 170 || !j.log.length || !(j.log[j.log.length - 1][1] & 0x80) || j.log[j.log.length - 1][0] !== 170 || j.log.some(([, v]) => v & 0x80 && false)) fail(`${names[0]}: ends at ${j.end}, $14B8 ${JSON.stringify(j.log)}`);
  if (j.log.slice(0, -1).some(([, v]) => v & 0x80)) fail(`${names[0]}: $14B8 goes negative before the end`);
  const r = watch(2, 0xD3);
  if (r.end !== 154 || JSON.stringify(r.log) !== '[[1,1],[154,0]]') fail(`${names[2]}: ends at ${r.end}, $D3 ${JSON.stringify(r.log)}`);
  const s = watch(3, 0xD4, 800);
  if (JSON.stringify(s.log) !== '[[1,1],[728,0]]') fail(`${names[3]}: $D4 ${JSON.stringify(s.log)}`);
  const stop = D.RF_TUNES[3].ev.find(e => e[1] < 0);
  if (!stop || stop[0] !== 728) fail(`${names[3]}: the button stops at ${stop && stop[0]}, not 728`);
  const t = watch(1, 0x91, 2000);
  const want = []; for (let f = 1, v = 0x16; f < 2000; f += 160, v ^= 1) want.push([f, v]);
  if (JSON.stringify(t.log) !== JSON.stringify(want)) fail(`${names[1]}: $91 ${JSON.stringify(t.log.slice(0, 6))}`);
}
// score_screen waits for $D4 and then calls play_title_tune ($CA30-$CA34, the copy at $DBE1)
const bytes = (a, ...b) => b.every((v, i) => M[a + i] === v);
if (!bytes(0xCA30, 0xA5, 0xD4, 0xD0, 0xFC, 0x20, 0xE1, 0xAB) || !bytes(0xDBE1, 0x4C, 0x00, 0xB4) || !bytes(0xB406, 0x20, 0x83, 0x91)) fail('score_screen does not wait for $D4 and start the title tune');
if (!bytes(0xBECF, 0xA5, 0xD3, 0xD0, 0xFC)) fail('return_to_mother_ship does not wait for $D3');
if (!bytes(0xBC7F, 0xA4, 0x91)) fail('show_title_message does not read $91');

// ---- each effect against the code that starts it
// the sound a jsr or jmp to start_sound starts: X from the last ldx # before it, plus the inx between
function startedAt(site) {
  const recs = L.listing.records, i = recs.findIndex(r => r.a === site);
  const r = recs[i];
  if (!r || r.t !== 'code' || !['jsr', 'jmp'].includes(r.m) || r.oa !== 0x9180) return null;
  let inx = 0;
  for (let k = i - 1; k > i - 12; k--) {
    const p = recs[k];
    if (p.m === 'inx') inx++;
    else if (p.m === 'ldx' && p.b[0] === 0xA2) return p.b[1] + inx;
    else if (p.m === 'stx' || p.m === 'jsr' || p.m === 'asl' || p.m === 'lda' || p.m === 'sta') continue;
    else if (p.m === 'ldx' || p.m === 'tax' || p.m === 'dex') return null;
  }
  return null;
}
// act_on_key's sounds: a value left in $DF, which flight_jobs_b starts ($32ED-$32F1)
const viaDF = { 0x39DD: [0xA9, 0x21], 0x3AB2: [0xA9, 0x37], 0x3C04: [0xA0, 0x37], 0x3A4D: [0xA2, 0x16] };
if (!bytes(0x32ED, 0xA6, 0xDF, 0xF0, 0x03, 0x20, 0x80, 0x91)) fail('flight_jobs_b does not start the sound in $DF');
const FROM = {
  'The launch from the mother ship': [0xB4D5, 0xB4DD, 0xB4E2, 0xB4EC, 0xB508],
  'The boosters fired': [0x3C1F],
  'A gun\'s shot that misses': [0x2785, 0x278A],
  'A gun\'s shot that hits the ship': [0x27CD, 0x27D2, 0x27D6],
  'A saucer\'s hum as it comes near and goes': [0x2452],
  'A saucer rams the ship': [0x4503, 0x4507, 0x450B],
  'A torpedo fired': [0x42DB],
  'A torpedo hits': [0x4406],
  'The flash of an explosion': [0x4420],
  'The low-energy warning': [0x4A2A],
  'The lock-on lights going out': [0x4BFC],
  'The range to a pilot falling': [0x2287],
  'The ship scraping the ground': [0x49EC],
  'The ship lost': [0x1D80, 0x1D84, 0x1D88],
  'A key refused': [0x3AB2, 0x3C04],
  'A key pressed': [0x39DD],
  'The systems humming while the ship stands landed': [0x1C4D, 0x3A12],
  'The airlock opening or closing': [0x3A4D],
  'A pilot running to the ship': [0xE8AE],
  'A pilot knocking at the closed airlock': [0xC5C1],
  'A pilot climbing in': [0xC60A],
  'A pilot giving up at the closed airlock': [0xC584, 0xC58D],
  'A figure killed by the systems coming on': [0xC71D, 0xC724, 0xC72B],
  'A Jaggi at the window': [0xEAAD, 0xEAB1],
  'A Jaggi breaking in': [0xED6E],
  'A Jaggi aboard, banging about': [0xC65B, 0xC65F],
  'MOTHER SHIP!': [0xC774],
  'A pilot counted aboard': [0xBEA5],
  'The bay moving to another level': [0xB830, 0xB834],
  'A level refused': [0xB772, 0xB776],
};
for (const b of D.RF_SOUNDS) {
  const sites = FROM[b.name];
  if (!sites) { fail(`no code named for ${b.name}`); continue; }
  const code = new Set(sites.map(s => (viaDF[s] ? (bytes(s, ...viaDF[s]) ? viaDF[s][1] : null) : startedAt(s))));
  if (code.has(null)) fail(`${b.name}: a site does not start a sound: ${sites.map(hex).join(' ')}`);
  const asked = new Set(b.ev.filter(e => e.length === 2 && e[1] >= 0).map(e => e[1]));
  if ([...asked].join() !== [...asked].filter(x => code.has(x)).join() || [...code].some(x => !asked.has(x))) fail(`${b.name}: asks for ${[...asked].map(x => hex(x))}, the code starts ${[...code].map(x => hex(x))}`);
}
if (Object.keys(FROM).length !== D.RF_SOUNDS.length) fail('the buttons and the table of their code differ in number');
const button = name => D.RF_SOUNDS.find(b => b.name === name).ev;
const gaps = name => { const f = button(name).filter(e => e.length === 2 && e[1] >= 0).map(e => e[0]); return f.slice(1).map((x, i) => x - f[i]); };
// the spacing: knocks $104A frames apart, 13 at first (landed_systems_off, $C3E2); climbing 20 or more
// ($C5F8); a step every 2 frames, a footstep on steps 1 and 5 of 8 ($E897, $E8A4-$E8AA); giving up and
// the figure killed wait 8 and 1 frames (wait_8, wait_1); the warning every 13 calls of use_energy,
// which runs every other frame ($4A17)
if (!bytes(0xC3E2, 0xA9, 0x0D, 0x8D, 0x4A, 0x10) || gaps('A pilot knocking at the closed airlock').join() !== '13,13') fail('the knocks');
if (!bytes(0xC5F8, 0xE0, 0x14) || gaps('A pilot climbing in').some(x => x !== 20)) fail('the climbing');
if (!bytes(0xE897, 0xA9, 0x02) || !bytes(0xE8A4, 0xC0, 0x01) || !bytes(0xE8A8, 0xC0, 0x05) || gaps('A pilot running to the ship').some(x => x !== 8)) fail('the footsteps');
if (gaps('A pilot giving up at the closed airlock').join() !== '8' || gaps('A figure killed by the systems coming on').join() !== '1,1') fail('the waits');
if (!bytes(0x4A17, 0xA9, 0x0D) || gaps('The low-energy warning').some(x => x !== 26)) fail('the warning');
// the bytes: footsteps read the range at landing, 1 or 2 ($C3B2 in range below 8; range = $73 / 4 + 1,
// $2269); giving up at a distance of 2 writes ((9 - 2) * 8) & $F0 ($C571-$C57F); the systems' hum $33
// = $1F (frame_loop, $1C49); the scraping $FE = $20 ($49E8); the boosters at the pitch the launch
// leaves ($B4FC-$B503)
// a 16-bit value the events write in two bytes, as it stands at the end of each frame that changes it
function word(name, lo, hi) {
  const out = []; let l = 0, h = 0;
  for (const e of button(name)) {
    if (e.length !== 3 || (e[1] !== lo && e[1] !== hi)) continue;
    if (e[1] === lo) l = e[2]; else h = e[2];
    if (out.length && out[out.length - 1][0] === e[0]) out[out.length - 1][1] = h << 8 | l; else out.push([e[0], h << 8 | l]);
  }
  return out;
}
const set = (name, a) => button(name).filter(e => e.length === 3 && e[1] === a).map(e => e[2]);
if (!bytes(0xC3B2, 0xC9, 0x08) || !bytes(0x2269, 0x4A, 0x4A, 0x18, 0x69, 0x01) || set('A pilot running to the ship', 0x0952).join() !== '1') fail('the footsteps\' range');
if (!bytes(0xC571, 0xA9, 0x09, 0x38, 0xE5, 0x51) || set('A pilot giving up at the closed airlock', 0x0952).join() !== String(((9 - 2) << 3) & 0xF0)) fail('the pilot giving up');
if (!bytes(0x1C49, 0xA2, 0x1F, 0x86, 0x33) || set('The systems humming while the ship stands landed', 0x33)[0] !== 0x1F) fail('the systems\' hum');
if (!bytes(0x49E8, 0xA2, 0x20, 0x86, 0xFE) || set('The ship scraping the ground', 0xFE).some(v => v !== 0 && v !== 0x20)) fail('the scraping');
if (!bytes(0xB4FC, 0xA9, 0x02, 0x8D, 0xB4, 0x18, 0xA9, 0x10, 0x8D, 0xB3, 0x18) || set('The boosters fired', 0x18B4).join() !== '2' || set('The boosters fired', 0x18B3).join() !== '16') fail('the boosters\' pitch');
// the launch: $1D, then $01, $32 with $18B4 = 2, $06, the pitch rising, then stop_sounds, $0210, $2B
{
  const ev = button('The launch from the mother ship');
  const q = ev.filter(e => e.length === 2).map(e => e[1] < 0 ? 'stop' : hex(e[1]));
  if (q.join() !== '$1D,$01,$32,$06,stop,$2B,stop' || !bytes(0xB4E5, 0xA9, 0x02, 0x8D, 0xB4, 0x18) || !bytes(0xB4F9, 0x20, 0x83, 0x91)) fail('the launch asks for', q.join());
  const p = word('The launch from the mother ship', 0x18B3, 0x18B4).filter(([f]) => f < 636).map(([, v]) => v);
  if (p.slice(1).some((v, i) => v < p[i])) fail('the launch\'s pitch falls in the tunnel');
}
// the saucer: saucer_sound_width gives (k + 2) * 16 + $4B, k from 0 to 30 ($90E5-$90F7: k + 2,
// shifted left four times, plus $4B); when it has gone, $20 less every 16 frames ($9102-$910D)
{
  if (!bytes(0x90E5, 0x18, 0x69, 0x02, 0x0A, 0x26, 0xBC, 0x0A, 0x26, 0xBC, 0x0A, 0x26, 0xBC, 0x0A, 0x26, 0xBC, 0x18, 0x69, 0x4B) || !bytes(0x9105, 0x29, 0x0F) || !bytes(0x910D, 0xE9, 0x20)) fail('saucer_sound_width');
  const v = word('A saucer\'s hum as it comes near and goes', 0x0301, 0x0302);
  const up = v.filter(([f]) => f <= 180).map(([, x]) => x), down = v.filter(([f]) => f > 180);
  const k = up.map(x => (x - 0x4B) / 16 - 2);
  if (k.some((x, i) => x !== Math.round(x) || x < 0 || x > 30 || (i && x < k[i - 1]))) fail('the saucer\'s widths', up.map(x => hex(x, 4)).join());
  if (down.some(([f, x], i) => (i ? f - down[i - 1][0] : f - 180) !== 16 || x !== Math.max(0, (i ? down[i - 1][1] : up[up.length - 1]) - 0x20) && x !== 0)) fail('the saucer\'s fall', down.slice(0, 4).join(' '));
}
// the bay: lower_level ($B64F) on the listing from level 5 to 4, the key let go ($D5 bit 1 set), each
// wait in wait_bay_frames ($B6F0) cut short and its $A3 frames counted, the values its sounds read
// taken at the start of each wait; refuse_level's ($B756) values, held 25 frames
{
  const m = M.slice(), ev = [[0, 0x17], [0, 0x18]]; let frame = 0;
  const cpu = new CPU(m, { port: 0x35, io: { read: a => m[a], write: (a, v) => { m[a] = v; } } });
  m[0x68] = 5; m[0xD1] = 1; m[0xD5] = 2; m[0x47] = 0;
  const watch = [0x18BB, 0x18BC, 0x18BD, 0x18BE, 0x18BF], last = {}, asked = [];
  const note = () => { for (const a of watch) if (last[a] !== m[a]) { ev.push([frame, a, m[a]]); last[a] = m[a]; } };
  cpu.call(0xB64F, { a: 0, x: 0, y: 0 }, { maxSteps: 5e6, hooks: {
    0x950D: c => { asked.push(c.x); return false; },
    0xB6F0: () => { note(); frame += m[0xA3]; m[0xFD] = m[0xA3]; return false; },
  } });
  note();
  const ord = e => (e.length === 2 ? (e[1] < 0 ? 0 : 2) : 1);
  ev.sort((a, b) => a[0] - b[0] || ord(a) - ord(b));
  if (asked.join() !== '23,24' || JSON.stringify(ev) !== JSON.stringify(button('The bay moving to another level'))) fail('the bay\'s move differs from lower_level');
  const r = button('A level refused');
  if (!bytes(0xB759, 0xA9, 0x02, 0x8D, 0xBF, 0x18, 0xA9, 0x01, 0x8D, 0xBC, 0x18, 0x8D, 0xBE, 0x18, 0xA9, 0x90, 0x8D, 0xBB, 0x18, 0xA9, 0xA4, 0x8D, 0xBD, 0x18)) fail('refuse_level');
  const at0 = Object.fromEntries(r.filter(e => e.length === 3 && e[0] === 0).map(e => [e[1], e[2]]));
  if (at0[0x18BF] !== 2 || at0[0x18BC] !== 1 || at0[0x18BE] !== 1 || at0[0x18BB] !== 0x90 || at0[0x18BD] !== 0xA4) fail('the refused level\'s bytes', JSON.stringify(at0));
}

console.log(bad ? `${bad} difference(s)` : `the players match the game's sound routines: ${D.RF_TUNES.length} tunes and ${D.RF_SOUNDS.length} effects, ${frames} frames`);
process.exit(bad ? 1 : 0);
