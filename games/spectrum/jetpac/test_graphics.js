'use strict';
// Holds graphics.html to the tape and the listing. The page draws every moving shape from the listing's
// bytes as it runs, so what it carries of its own is the loading picture (gx-l-data), and what it
// assumes is where the listing keeps each table. This checks:
// - the picture: the 6,912 bytes of the tape's block 4 (the file JPSP), the same bytes the tape
//   on how-it-works.html carries (tape-load-data, block 4 after its flag byte of 255, with a
//   checksum that holds), hashing as below; 18 cells flashing, the row of JETPAC IS LOADING;
//   37 seconds of the block's data at the ROM's pulses (855 and 1,710 T-states);
// - the 16 places items fall from ($6620);
// - each table the page reads is where the listing names it, and holds what the page's copy says:
//   Jetman's 16 pictures, 24 rows each; waves 1 to 3 with two different pictures and 4 to 8 with one
//   twice; the explosion's order small, medium, large, then the same three; the flame pictures
//   drawn with 15 rows and stored with 16, the first one's 16th row empty and the second one's 11 pixels; the four laser colours; the ledges table; the bonus
//   colours' routines; Jetman white.
//   node games/spectrum/jetpac/test_graphics.js
const path = require('path'), crypto = require('crypto');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const g = game(__dirname);
const L = g.listing(), ram = L.ram;
const page = g.read('graphics.html');
const D = JSON.parse(/<script type="application\/json" id="gx-l-data">([^<]*)<\/script>/.exec(page)[1]);
const pic = Buffer.from(D.picture, 'base64');
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
let bad = 0;
const check = (what, got, want) => { if (String(got) !== String(want)) { bad++; console.log('DIFFERS', what, got, 'want', want); } };
const word = (a) => ram[a] | ram[a + 1] << 8;

// the picture
check('picture: bytes', pic.length, 6912);
check('picture: SHA-256', sha(pic), '96983e542f7a4012b361d71a250b20240fca7ab42328aa95fa7da316057fe2c3');
const T = JSON.parse(/<script type="application\/json" id="tape-load-data">([^<]*)<\/script>/.exec(g.read('how-it-works.html'))[1]);
const blk = Buffer.from(T.tape[3].data, 'base64');
check('tape block 4: flag', blk[0], 255);
check('tape block 4: checksum', blk.reduce((a, b) => a ^ b, 0), 0);
check('tape block 4: the picture', sha(blk.subarray(1, 6913)), sha(pic));
let ones = 0;
for (const b of blk) for (let k = 0; k < 8; k++) ones += (b >> k) & 1;
const t = (ones * 2 * T.tape[3].bits[1] + (blk.length * 8 - ones) * 2 * T.tape[3].bits[0]) / 3.5e6;
check('tape block 4: seconds of data', Math.round(t), 37);
check('tape block 4: pulses', T.tape[3].bits.join(), '855,1710');
const attrs = pic.subarray(6144), flash = [];
attrs.forEach((a, i) => { if (a & 0x80) flash.push(i); });
check('picture: flashing cells', flash.length, 18);
check('picture: flashing row', [...new Set(flash.map((i) => i >> 5))].join(), 6);
check('items: places', [...ram.subarray(0x6620, 0x6630)].join(), '8,32,40,48,56,64,88,96,120,128,136,192,224,8,88,96');
check('picture: flashing colour', [...new Set(flash.map((i) => attrs[i]))].join(), 0xC6);
check('border', D.border, 7);

// the tables
const at = (a) => L.names.get(a);
for (const [a, l] of [[0x76FA, 'sprite_frames'], [0x6945, 'alien_frames'], [0x67C3, 'item_sprites'], [0x690F, 'explosion_frames'],
  [0x7F8C, 'flame_1_gfx'], [0x7FAF, 'flame_2_gfx'], [0x6FE9, 'laser_colours'], [0x76E2, 'platform_left'], [0x6000, 'platforms'],
  [0x70DB, 'life_icon'], [0x6010, 'jetman_start'], [0x64CD, 'bonus_colours']]) check('label at $' + a.toString(16), at(a), l);
const jet = [];
for (let i = 0; i < 16; i++) jet.push(word(0x76FA + 2 * i));
check('Jetman: 16 pictures of 24 rows', jet.filter((a) => ram[a + 2] === 24).length, 16);
check('Jetman: white', ram[0x6013], 0x47);
const pairs = [];
for (let w = 0; w < 8; w++) pairs.push(word(0x6945 + 4 * w) === word(0x6947 + 4 * w) ? 'same' : 'two');
check('aliens: two pictures', pairs.join(), 'two,two,two,same,same,same,same,same');
const boom = [];
for (let k = 0; k < 6; k++) boom.push(word(0x690F + 2 * k).toString(16));
check('explosion: order', boom.join(), '7c32,7bff,7bcc,7c32,7bff,7bcc');
check('explosion: large to small at $7BCC', [0x7BCC, 0x7BFF, 0x7C32].map((a) => ram[a + 1] * 8 + 'x' + ram[a + 2]).join(), '24x16,24x16,24x16');
for (const [a, next] of [[0x7F8C, 0x7FAF], [0x7FAF, 0x7FD2]]) {
  check('flame at $' + a.toString(16) + ': rows drawn', ram[a + 2], 15);
  check('flame at $' + a.toString(16) + ': rows stored', (next - a - 3) / ram[a + 1], 16);
}
check('flames: 16th rows', [0x7FAD, 0x7FD0].map((a) => ram[a].toString(16).padStart(2, '0') + ram[a + 1].toString(16).padStart(2, '0')).join(), '0000,1ffc');
check('laser colours', [...ram.subarray(0x6FE9, 0x6FED)].join(), '71,67,67,69');
check('ledges', [...ram.subarray(0x6000, 0x6010)].join(), '4,128,96,27,6,120,184,136,4,48,72,35,4,208,48,35');
check('bonus colour routines', [0, 2, 4, 6, 8].map((k) => word(0x64CD + k).toString(16)).join(), '64d7,64f9,64f9,64f3,650e');

console.log(bad ? bad + ' difference(s)' : 'jetpac graphics: the tape\'s loading picture, and every table where the page reads it');
process.exit(bad ? 1 : 0);
