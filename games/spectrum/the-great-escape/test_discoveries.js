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
// - the font has 37 characters, and the message the page draws is THE D00R IS L0CKED.
//   node games/spectrum/the-great-escape/test_discoveries.js [--write]
const path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const { carry } = require('./tg_data.js');
const g = game(__dirname);
const RANGES = [[0x6B79, 0x6C15], [0x7DCD, 0x7EFE], [0x9000, 0x9100], [0xA259, 0xA264], [0xA69E, 0xA7C6],
  [0xDD69, 0xE0D7], [0xF43D, 0xF445]];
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

console.log(fails ? `${fails} failed` : 'ok');
process.exit(fails ? 1 : 0);
