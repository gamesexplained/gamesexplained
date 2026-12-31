'use strict';
// The Discoveries page, held to the listing. discoveries.html carries stretches of the game's memory
// (the list of beds and the rooms' table, the messages, the bytes at $9000 the random numbers come
// from, the parcel's place and list, the font, the items' pictures and the menu's input routines:
// tg_data.js checks them against listing.json and that none is an instruction) and reads them with
// its block /* tg-finds */. Here:
// - the items' pictures are read by the same block as the Graphics tab's (/* tg-sprites */);
// - morale at each new day falls by the figure the new day's event gives ($A1D8, LD B,25) from the
//   top of the flagpole ($70) and stops at 0; the passes and scores were measured on 12 December
//   2026 by a run from TIME TO WAKE UP with no key pressed (facts.md), and must rise day by day;
// - the parcel's list is the one the parcel's event reads ($A230, LD DE,$A25F with B 4), and holds
//   the purse, the wire cutters, the bribe and the compass in that order, each starting out of play
//   (room $3F in its record at $76C8);
// - the share of each place in a group is the low three bits of the 256 bytes at $9000, as the
//   page counts them, and the 2,250 choices the caption names are the page's;
// - wake_up's loop ($A2C3, LD HL,$6B79 and LD B,7) reads seven addresses, the seventh in the ROM;
// - the menu's list ($F43D) holds four routines, none of them the Fuller one at $FEA3, which reads
//   port $7F (LD BC,$007F; IN A,(C)), and no instruction in the listing names $FEA3;
// - the font has 37 characters, and the message the page draws is THE D00R IS L0CKED;
// - the two moments of play (tg-plays) are the Play page's port played from the joystick alone:
//   port/test/discoveries-plays.json holds the Kempston interface's bits at each read. "cell": the
//   hero takes the green key and the lockpick, picks the lock of the cell, drops the key there and
//   leaves; once he is caught the commandant comes, stops beside the table, and 3,000 passes on
//   the hero is still shut in. "caught": the hero is caught on the first morning; BREAK and Y 404
//   passes later start a new game, in which he goes from his hut's room 3 to rooms 22 and 21 and
//   out. Every fourth pass the page's window must be the screen's, pixel for pixel;
// - reset_people sets the records from $7667 and $769F and leaves the commandant's ($7612), and
//   stray_item passes over the parcel alone (CP $0C).
//   node games/spectrum/the-great-escape/test_discoveries.js [--write]
const path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const { carry } = require('./tg_data.js');
const g = game(__dirname);
const RANGES = [[0x5B00, 0x68A0], [0x6B79, 0x7612], [0x7DCD, 0x7EFE], [0x8218, 0x9D78], [0xA259, 0xA264], [0xA69E, 0xA7C6],
  [0xBCEE, 0xC41A], [0xCDF2, 0xDB9E], [0xDD69, 0xE0D7], [0xE55F, 0xEDD1], [0xF43D, 0xF445]];
const PM = carry(g, 'discoveries.html', RANGES, process.argv.includes('--write'));
globalThis.atob = globalThis.atob || (s => Buffer.from(s, 'base64').toString('binary'));
g.sameBlock('tg-sprites');
const F = g.run('discoveries.html', 'tg-finds', 'DAWNS', 'WANDERS', 'tgParcelOrder', 'tgRandomShare', 'tgBedTurns', 'tgMenuRoutines');
const LL = g.listing(), L = LL.ram;
const html = g.read('discoveries.html');
let fails = 0;
const fail = w => { if (fails++ < 10) console.log('FAIL ' + w); };
const hex = a => '$' + a.toString(16).toUpperCase().padStart(4, '0');
const bytes = (a, want) => want.every((b, i) => L[a + i] === b);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// morale and the score at each new day
if (!bytes(0xA1D8, [0x06])) fail('$A1D8 is not LD B,n');
const less = L[0xA1D9];
F.DAWNS.forEach((d, k) => {
  if (d.morale !== Math.max(0, 0x70 - less * k)) fail(`${d.at}: morale ${d.morale}, the game's arithmetic gives ${Math.max(0, 0x70 - less * k)}`);
  if (k && (d.pass <= F.DAWNS[k - 1].pass || d.score <= F.DAWNS[k - 1].score)) fail(`${d.at}: the passes or the score do not rise`);
});
if (!html.includes(F.DAWNS[5].pass.toLocaleString('en-GB') + ' passes')) fail('the caption does not give the sixth morning\'s pass');

// the parcel
if (!bytes(0xA230, [0x11, 0x5F, 0xA2, 0x06, 0x04])) fail('$A230 is not LD DE,$A25F; LD B,4');
const order = F.tgParcelOrder(PM), want = [];
for (let a = 0xA25F; L[a] !== 0xFF; a++) want.push(L[a]);
if (!same(order, want) || !same(order, [14, 0, 5, 15])) fail(`the parcel's list reads ${order}, the listing's ${want}`);
for (const n of [14, 0, 5, 15]) if ((L[0x76C9 + 7 * n] & 0x3F) !== 0x3F) fail(`item ${n} starts in room ${L[0x76C9 + 7 * n]}`);
if (!html.includes('name no room')) fail('the page does not say the four start out of play');
if (PM[0xA259] !== 20 || !html.includes('room 20')) fail('the parcel is put in room ' + L[0xA259]);

// the random numbers
const share = new Array(8).fill(0);
for (let a = 0x9000; a < 0x9100; a++) share[L[a] & 7]++;
if (!same(F.tgRandomShare(PM), share)) fail(`the page counts ${F.tgRandomShare(PM)}, the listing ${share}`);
if (share[1] !== 1) fail(`${share[1]} bytes choose the second place`);
const chosen = F.WANDERS.reduce((a, b) => a + b, 0);
if (!html.includes(chosen.toLocaleString('en-GB') + ' places chosen')) fail(`the caption does not name ${chosen} choices`);
if (!LL.listing.records.some(r => r.m && r.a >= 0xCB85 && r.a < 0xCB95 && r.oa === 0xC41A)) fail('random ($CB85) does not read its pointer at $C41A');

// the beds
if (!bytes(0xA2C3, [0x21, 0x79, 0x6B, 0x06, 0x07])) fail('$A2C3 is not LD HL,$6B79; LD B,7');
const turns = F.tgBedTurns(PM);
if (turns.length !== 7 || turns.slice(0, 6).some(a => a < 0x4000) || turns[6] >= 0x4000) fail('the turns read ' + turns.map(hex));
if (!html.includes(hex(turns[6]))) fail(`the page does not name ${hex(turns[6])}`);

// the input routines
const menu = F.tgMenuRoutines(PM);
if (!same([...menu].sort(), [0xFE00, 0xFE47, 0xFE7E, 0xFECD])) fail('the menu offers ' + menu.map(hex));
if (!bytes(0xFEA3, [0x01, 0x7F, 0x00, 0xED, 0x78])) fail('the routine at $FEA3 does not read port $7F');
for (const r of LL.listing.records) if (r.oa === 0xFEA3 || (r.a === 0xFEA3 && (r.x || []).length)) fail(`${hex(r.a)} refers to $FEA3`);

// the font
const G = '0123456789ABCDEFGHIJKLMNPQRSTUVWXYZ .';
if ((0xA7C6 - 0xA69E) / 8 !== 37 || G.length !== 37) fail('the font is not 37 characters');
let msg = '';
for (let a = L[0x7DCD + 10] | L[0x7DCE + 10] << 8; L[a] !== 0xFF; a++) msg += G[L[a]];
if (msg !== 'THE D00R IS L0CKED') fail('message 5 reads ' + msg);

// the two moments of play
{
  const fs = require('fs'), { playPage, encode } = require('./port/test/play-page.js');
  g.sameBlock('tg-map'); g.sameBlock('port/page/walk.js');
  Object.assign(globalThis, g.run('discoveries.html', 'tg-sprites', 'tgFrame', 'tgPixels'), g.run('discoveries.html', 'tg-map', 'tgWindow', 'tgRoom'));
  const W = g.run('discoveries.html', 'port/page/walk.js', 'tgPlay', 'tgScene', 'tgStamp', 'tgOrder', 'tgPieces', 'tgMaskShape', 'TG_SETS'); Object.assign(globalThis, W);
  const { FLOOR, tgKeyScene } = g.run('discoveries.html', 'tg-key', 'FLOOR', 'tgKeyScene');
  const reads = {}, J = g.json('port/test/discoveries-plays.json'), word = (m, a) => m[a] | m[a + 1] << 8;
  for (const k in J) reads[k] = J[k].split(' ').flatMap(r => { const [v, n] = r.split('x').map(Number); return Array(n).fill(v); });
  // a game played from reads; from the pass begin() names, clip.length passes are kept
  const play = (list, from, length) => {
    const o = { was: L.slice(0x6B85, 0x7612), n: 0, caught: 0, clip: [], screens: [], rooms: [] };
    let k = 0;
    o.pp = playPage(g, { joy: () => (k < list.length ? list[k++] : 0), at(cp, m) {
      if (cp === 0x9D7B) { o.n++; if (!o.caught && m[0xA13A]) o.caught = o.n; }
      const at = from(o);
      if (at < 0 || o.n < at || o.n >= at + length) return;
      if (cp === 0x9DAB) {
        const people = [];
        for (let s = 0x8000; s < 0x8100; s += 0x20) people.push(m[s + 7] & 0x80 ? { set: word(m, s + 0x15), frame: m[s + 0x17], x: word(m, s + 0x0F), y: word(m, s + 0x11), h: word(m, s + 0x13) } : null);
        const now = m.slice(0x6B85, 0x7612), poke = [];
        now.forEach((v, i) => { if (v !== o.was[i]) poke.push([0x6B85 + i, v]); });
        o.was = now;
        o.clip.push({ room: m[0x68A0], wx: m[0x81BB], wy: m[0x81BC], half: m[0xA7C8] ? 1 : 0, lines: (m[0xA7C7] / 24) | 0, people, poke });
        if (o.rooms[o.rooms.length - 1] !== m[0x68A0]) o.rooms.push(m[0x68A0]);
      }
      if (cp === 0x9DB1 && o.clip.length % 4 === 1) o.screens[o.clip.length - 1] = m.slice(0x4000, 0x5800);
    } });
    return o;
  };
  const cell = play(reads.cell, o => (o.caught ? o.caught + 380 : -1), 130), M1 = cell.pp.rt.M;
  while (!cell.caught && cell.n < 8000) cell.pp.run(20);
  while (cell.n < cell.caught + 3000) cell.pp.run(20);
  const onFloor = (m, room) => { const k = FLOOR[room], a = 0x76C8 + 7 * k.item; return (m[a + 1] & 0x3F) === room && same([...m.slice(a + 2, a + 7)], [k.x, k.y, k.h, k.sx, k.sy]); };
  if (!cell.caught || !M1[0xA13A] || M1[0x68A0] !== 24) fail('the hero is not still shut in the cell');
  if (!onFloor(M1, 24)) fail('the green key is not where the page draws it');
  let restart = -1;
  const next = play(reads.caught, () => (restart < 0 ? -1 : restart + 55), 170);
  while (!next.caught || next.n < next.caught + 404) next.pp.run(1);
  next.pp.run(150, ['CAPS', 'SPACE']); const n = next.n; next.pp.run(10, ['Y']); restart = n;
  while (next.n < restart + 230) next.pp.run(5);
  if (!onFloor(next.pp.rt.M, 22)) fail('the red key is not where the page draws it');
  if (!same(next.rooms, [2, 3, 22, 21, 0])) fail('the new game goes through rooms ' + next.rooms);

  const have = [cell.clip, next.clip].map(c => encode(c, TG_SETS)), RE = /(<script type="application\/json" id="tg-plays">)([\s\S]*?)(<\/script>)/;
  if (process.argv.includes('--write')) { const f = path.join(__dirname, 'discoveries.html'); fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(RE, (_, a, b, c) => a + JSON.stringify(have) + c)); }
  else if (!same(JSON.parse(html.match(RE)[2]), have)) fail('the moments the page carries are not the ones played (run the test with --write)');
  let drawn = 0;
  [cell, next].forEach((o, c) => tgPlay(have[c]).forEach((s, i, play) => {
    if (!o.screens[i]) return;
    const R = new Uint8Array(PM);
    for (const [a, v] of play.poke.slice(0, s.pokes)) R[a] = v;
    const got = tgKeyScene(R, s), scr = o.screens[i];
    let d = 0;
    for (let y = 0; y < 128; y++) for (let x = 0; x < 184; x++) {
      const X = x + 56, Y = y + 16;
      if (got[y * 184 + x] !== ((scr[(Y & 0xC0) << 5 | (Y & 7) << 8 | (Y & 0x38) << 2 | X >> 3] >> (7 - (X & 7))) & 1)) d++;
    }
    if (d) fail(`${c ? 'the new game' : 'the cell'}, pass ${i}, room ${s.room}: ${d} pixels differ from the screen`);
    drawn++;
  }));
  const code = (from, to, a, b) => { for (let p = from; p < to; p++) if (L[p] === a && L[p + 1] === b) return true; return false; };
  if (!code(0xCCFB, 0xCD31, 0xFE, 0x0C)) fail('stray_item no longer passes over the parcel');
  if (!code(0xB79B, 0xB819, 0x67, 0x76) || !code(0xB79B, 0xB819, 0x9F, 0x76) || code(0xB79B, 0xB819, 0x12, 0x76)) fail('reset_people no longer leaves the commandant where he is');
  if (!fails) console.log(`two moments of play, ${cell.clip.length} and ${next.clip.length} passes, ${drawn} windows drawn`);
}

console.log(fails ? `${fails} failed` : 'ok');
process.exit(fails ? 1 : 0);
