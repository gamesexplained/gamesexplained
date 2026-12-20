#!/usr/bin/env node
// The Graphics tab (graphics.html: rf-gfx, rf-load) and the Road Race titles on Discoveries
// (discoveries.html: rf-roadrace) against the game's own code and the disk's bytes:
// - the pictures the page embeds: each field's SHA-256, as cut from the files of the Activision PAL
//   disk that orientation.md names ('  1985   ', LOGO, LOADER, TITLE2), and the six letters from the
//   character ROM 901225-01, inverted, as the loader copies them;
// - the saucer: draw_saucer, run by the page over every distance and bank angle, reaches all 74
//   entries of saucer_picture_addresses, eight sizes of nine tilts and two dots, which point at 66
//   addresses and look 60 different ways, the page's table greying the 14 that repeat in their row; each sprite
//   row is the picture's byte widened four times, twice or not at all by the distance; the colour
//   steps through saucer_colours; after a hit every row is a part of the row unhit;
// - the figure: a step every third frame, eight to a call of figure_runs_to_ship, through four
//   pictures listed twice in figure_frames_lo, flipped for the first four; its %11 pixels take
//   the colour the page gives;
// - the Jaggi at the window: five pictures as it rises, then a redraw at each wait for the fifth
//   frame, blows landing at redraws, and no break-in while the blows are kept up;
// - the gun, a wreck and the explosions: at full size draw_scaled_picture sets exactly the
//   picture's bits, each a double-height dot, mirrored when asked; explosion_frames point at the
//   four pictures 48 bytes apart from $8CB1;
// - the torpedo: seven pictures in flight, then a burst that reaches double size when it is near;
//   drawn by two of the interrupt's four jobs, so every other frame;
// - the level sign: whole as it is built, then its halves part a line each way a step; the demo's names are a letter, a
//   digit, a letter and a digit;
// - the instruments: the horizon's frames for every bank and pitch, the altimeter's rows for two
//   heights, and no sprite pixel over the panel's foreground;
// - the cockpit: the panel's background is panel_colours' blue, and its screen colours are those
//   start_cockpit_title fills.
//   node games/c64/rescue-on-fractalus/test_graphics.js
'use strict';
const path = require('path'), crypto = require('crypto');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const C64Cpu = require(path.resolve(__dirname, '../../../kit/cpu/cpu6502.js'));
const g = game(__dirname);
const { createGfx } = g.run('graphics.html', 'rf-gfx', 'createGfx');
const { RF_LOAD } = g.run('graphics.html', 'rf-load', 'RF_LOAD');
const { RF_RR } = g.run('discoveries.html', 'rf-roadrace', 'RF_RR');
const L = g.listing(), M = L.ram;
let bad = 0, checks = 0;
const ok = (c, ...w) => { checks++; if (!c && bad++ < 30) console.log('FAIL', ...w); };
const hex = (v, n = 4) => '$' + v.toString(16).toUpperCase().padStart(n, '0');
const word = (a) => M[a] | M[a + 1] << 8;

// ---- the embedded pictures
const SHA = {
  act_charset: '8cc4365bca1eb9d6a751ba0f0cfc7600b462a7098937fa2fd280a80bc29adcb4',     // '  1985   ' $C000-$C43F
  act_rom_glyphs: '443b232ffc045e9875a4ffca55b93355cae7b49033836edb8d1b081c97ee2e39',  // ROM E N P R S T, inverted
  act_screen: 'b20e6bf4b903cdb55453e3c19bff60520f747a83bcd4a06ebe2c552661c60363',      // '  1985   ' $C648-$C737
  act_presents: '46551d49e9c4af9c04934484b1ef0cbc7ae403f37ce41134beb59d9ee3daea1d',    // '  1985   ' $C640-$C647
  logo: '639074c3ec1edb8dfdf72714897c65b3cab5b683e4ee13c5d59eedb49b43def7',            // LOGO, all 10,001 bytes
  sparkle: 'e349b61c8cee7d047bc7bea5a340c1e40ddd3b043bb7f5c92dbbba097e9aeac8',         // LOADER $13D1-$1490
  sparkle_steps: '77deb0c0118322986e28ade51bc34f5481eb3b24067e3f2d3e96bd3432b0fdc4',   // LOADER $13C1-$13CF
  screenA: 'a2b1c46ca035ef2be2f3f3b159f9fb570c8c294283bf8fb918c30afcd7412173',         // TITLE2 $6400-$6747
  screenB: 'e6e8d3b8060c7a8ad9a22e67d6df99bed60863b8c626524d078b86dcee34c8de',         // TITLE2 $7000-$7347
  charsetA: '12b27724efadacd9400d868a681f6a02d168a53a7327a312e12e3e664b0fa272',        // TITLE2 $6800-$6B8F
  charsetB: 'c16f1ef186106170d0e405a4181af7a41c8c91c901a54bdcb329688c36904c4e',        // TITLE2 $6C00-$6E9F
};
const bytes = (h) => Buffer.from(h, 'hex');
for (const [k, want] of Object.entries(SHA)) {
  const v = RF_LOAD[k] !== undefined ? RF_LOAD[k] : RF_RR[k];
  ok(v !== undefined && crypto.createHash('sha256').update(bytes(v)).digest('hex') === want, 'embedded bytes', k);
}
ok(bytes(RF_LOAD.logo).length === 10001 && bytes(RF_LOAD.sparkle).length === 192, 'the logo and the star\'s three frames');
ok(bytes(RF_LOAD.sparkle_steps).toString('hex') === '131313121211111010111112121313', 'the star\'s 15 steps through frames $10-$13');
ok(Math.max(...bytes(RF_LOAD.act_screen)) === 135, 'the Activision screen uses characters 0 to 135');
ok(bytes(RF_RR.charsetA).length === (Math.max(...bytes(RF_RR.screenA)) + 1) * 8 && bytes(RF_RR.charsetB).length === (Math.max(...bytes(RF_RR.screenB)) + 1) * 8,
  'each title card carries the characters it uses');

const G = createGfx(M, C64Cpu);

// ---- the saucer
const PICS = 0xCE98, HEIGHTS = 0xCF2C, COLOURS = 0x538B;
const pictureFor = (d, a) => {                      // which picture draw_saucer should take
  if (d >= 0x15) return 0x49;
  if (d >= 0x0C) return 0x48;
  const size = d >= 9 ? 7 : d >= 7 ? 6 : d >= 5 ? 5 : d;
  return size * 9 + a;
};
const widen = (b, d) => {                           // the byte widened for distance d, as 32 bits
  const f = d >= 3 ? 1 : d === 0 ? 4 : 2;
  let out = 0;
  for (let i = 0; i < 8; i++) if ((b >> (7 - i)) & 1) for (let k = 0; k < f; k++) out |= 1 << (31 - (i * f + k));
  return out >>> 0;
};
const rowBits = (f, r) => { let v = 0; for (let x = 0; x < 32; x++) if (f.px[r * 32 + x]) v |= 1 << (31 - x); return v >>> 0; };
const steps = [];
for (let d = 0; d < 0x20; d++) for (let a = 0; a < 9; a++) steps.push({ dist: d, angle: a });
const sauc = G.saucerRun(steps), seen = new Set();
const mirrored = G.prep;                            // the cold start made the mirrored pictures
sauc.forEach((f, i) => {
  const { dist, angle } = steps[i], p = pictureFor(dist, angle), at = mirrored[PICS + 2 * p] | mirrored[PICS + 2 * p + 1] << 8;
  seen.add(at);
  const h = mirrored[HEIGHTS + p], rows = [];
  for (let r = 0; r < 21; r++) rows.push(rowBits(f, r));
  const drawn = rows.filter((v) => v), want = [];
  for (let r = 0; r < h; r++) want.push(widen(mirrored[at + r], dist));
  const wantRows = want.filter((v) => v);
  ok(drawn.length === wantRows.length && drawn.every((v, k) => v === wantRows[k]), 'saucer rows', 'distance', dist, 'angle', angle, 'picture', p);
  ok(f.px.filter((v) => v).every((v) => v - 1 === M[COLOURS + ((M[0x538F] + i + 1) & 3)]), 'saucer colour', i);
});
const entries = new Set(steps.map((s) => pictureFor(s.dist, s.angle)));
ok(entries.size === 74 && seen.size === 66, 'the saucer reaches 74 entries and 66 different pictures, not', entries.size, seen.size);
// the page's table of every entry greys a picture drawn the same as one earlier in its row: eight
// entries repeat an address in their row, and six more point at a mirrored copy (mirror_pictures
// makes tilts 5 to 8 from 3 to 0) of a picture that is the same both ways. So 60 look different.
const page = g.read('graphics.html');
let dupAt = 0, dupDrawn = 0;
const looks = new Set(sauc.map((f) => f.px.map((v) => v ? 1 : 0).join('')));
ok(looks.size === 60, 'the saucer\'s pictures look 60 different ways, not', looks.size);
for (const d of [0, 1, 2, 3, 4, 5, 7, 9]) {
  const at = new Set(), drawn = [];
  for (let a = 0; a < 9; a++) {
    const p = pictureFor(d, a), adr = mirrored[PICS + 2 * p] | mirrored[PICS + 2 * p + 1] << 8;
    if (at.has(adr)) dupAt++; at.add(adr);
    const key = G.saucerRun([{ dist: d, angle: a }])[0].px.map((v) => v ? 1 : 0).join('');
    if (drawn.includes(key)) dupDrawn++; drawn.push(key);
  }
}
ok(dupAt === 8 && dupDrawn === 14, 'eight entries repeat an address in their row and 14 a picture, not', dupAt, dupDrawn);
ok(/\[0, 1, 2, 3, 4, 5, 7, 9\]/.test(page) && /dist: 12, angle: 4 \}, \{ dist: 21, angle: 4/.test(page), 'the page\'s table takes a distance for each size and each dot');
const unhit = G.saucerRun([{ dist: 2, angle: 4 }])[0];
const hits = G.saucerRun(Array.from({ length: 8 }, () => ({ dist: 2, angle: 4, hit: true })));
ok(hits.every((f) => { for (let r = 0; r < 21; r++) { const v = rowBits(f, r), u = rowBits(unhit, r); if ((v & u) !== v) return false; } return true; }), 'a hit saucer draws parts of its rows');
ok(hits.some((f) => f.px.filter((v) => v).length < unhit.px.filter((v) => v).length), 'a hit saucer loses pixels');

// ---- the running figure
// figure_runs_to_ship waits for the frame counter to reach 3 before each step (lda #$02, cmp $FD,
// bcs), and the page steps the figures every third frame
ok([0xA9, 0x02, 0xC5, 0xFD, 0xB0].every((v, k) => M[0xE897 + k] === v), 'the figure waits for $FD to reach 3');
ok(/sy: S, every: 3, hold: 40/.test(g.read('graphics.html')), 'the page steps the figures every third frame');
ok([0, 1, 2, 3, 4, 5, 6, 7].map((k) => hex(M[0xEA38 + k] | M[0xEA40 + k] << 8)).join() === '$F892,$F8C8,$F8FE,$F934,$F892,$F8C8,$F8FE,$F934', 'four pictures, listed twice');
ok([0, 1, 2, 3, 4, 5, 6, 7].map((k) => M[0xEA48 + k]).join() === '12,12,12,12,0,0,0,0', 'flipped for the first four steps');
for (const colour of [1, 4, 5]) {
  const fr = G.figureRun({ scale: 0x0400, rise: 0x30, legs: 6, colour });
  ok(fr.length === 48, 'six calls of eight steps, not', fr.length);
  const cs = new Set(); for (const f of fr) for (const v of f.px) cs.add(v - 1);
  ok(cs.has(colour) && [...cs].every((c) => [colour, 9, 7, 0].includes(c)), 'figure colours', colour, [...cs]);
  const size = (f) => f.px.filter((v) => v !== 10).length;
  ok(size(fr[47]) > 4 * size(fr[0]), 'the figure grows as it comes');
}

// ---- the Jaggi's face
// jaggi_attack waits for the frame counter to reach 5 before each redraw (lda #$04, cmp $FD)
ok([0xA9, 0x04, 0xC5, 0xFD, 0xB0].every((v, k) => M[0xEB38 + k] === v), 'the face waits for $FD to reach 5');
const face = G.jaggiFace(40);
ok(face.slice(5).every((f) => f.wait), 'after the rise every picture is taken at the wait');
ok(face.length === 40, 'the face is drawn 40 times without breaking in');
ok(face.slice(0, 5).every((f, i, a) => !i || f.px.filter((v) => v !== 10).length >= a[i - 1].px.filter((v) => v !== 10).length), 'the face rises');
ok(new Set(face.slice(5).map((f) => Buffer.from(f.px).toString('base64'))).size > 5, 'the arms and the head move');
ok(face.some((f) => f.blow) && face.every((f) => !f.blow || f.wait), 'blows land, each at a redraw');

// ---- pictures painted by draw_scaled_picture
for (const [pic, mirror] of [[0x8C81, false], [0x8D79, false], [0x8D79, true], [0x8CB1, false]]) {
  const f = G.crop([G.scaled(pic, 0x0100, mirror, 5)], 0)[0];
  let set = 0, bits = 0, same = true;
  for (let r = 0; r < 12; r++) for (let x = 0; x < 32; x++) {
    const bit = (M[pic + r * 4 + (x >> 3)] >> (7 - (x & 7))) & 1; bits += bit;
  }
  for (const v of f.px) if (v === 6) set++;
  ok(set === bits * 2, 'every set bit a double-height dot', hex(pic), set, bits * 2);
  // the drawn rows, bottom up, against the picture's rows, top down from row 0 at the bottom
  const xs = (r) => { const o = []; for (let x = 0; x < f.w; x++) if (f.px[r * f.w + x] === 6) o.push(x); return o; };
  ok(f.h >= 2, 'a picture was drawn', hex(pic));
  if (!mirror) {
    const first = [...Array(12).keys()].find((r) => [0, 1, 2, 3].some((k) => M[pic + r * 4 + k]));
    let left = 1e9;
    for (let r = first; r < 12; r++) for (let x = 0; x < 32; x++) if ((M[pic + r * 4 + (x >> 3)] >> (7 - (x & 7))) & 1) left = Math.min(left, x);
    for (let r = first; r < 12 && 2 * (r - first) + 1 < f.h; r++) {
      const got = xs(2 * (r - first)), want = [];
      for (let x = 0; x < 32; x++) if ((M[pic + r * 4 + (x >> 3)] >> (7 - (x & 7))) & 1) want.push(x - left);
      ok(got.join() === want.join() && xs(2 * (r - first) + 1).join() === got.join(), 'row', r, 'of', hex(pic));
    }
  }
}
ok([0, 1, 2, 3].map((k) => M[0x8D71 + k] | M[0x8D75 + k] << 8).join() === [0x8CB1, 0x8CE1, 0x8D11, 0x8D41].join(), 'the explosion\'s four pictures');

// ---- the torpedo
const flight = G.torpedo(0), near = G.torpedo(4), far = G.torpedo(14);
const pics = new Set(flight.filter((f) => f.y).map((f) => Buffer.from(f.px).toString('base64')));
ok(pics.size === 7, 'seven pictures in flight, not', pics.size);
ok(near.some((f) => f.big) && !far.some((f) => f.big) && !flight.some((f) => f.big), 'a near burst reaches double size, a far one does not');
// the interrupt runs flight_jobs_lo's jobs a, b, c, b, one a frame (addresses less one, for RTS);
// a ($320D) and c ($3283) call draw_torpedo through jt_draw_torpedo, so a step every other frame
const jobs = [0, 1, 2, 3].map((k) => (M[0x332B + k] | M[0x332F + k] << 8) + 1);
ok(jobs.join() === [0x31CE, 0x328C, 0x324D, 0x328C].join(), 'the jobs run a, b, c, b');
ok([0x320D, 0x3283].every((a) => M[a] === 0x20 && M[a + 1] === 0x27 && M[a + 2] === 0xE0) && M[0xE027] === 0x4C && (M[0xE028] | M[0xE029] << 8) === 0xC777,
  'jobs a and c draw the torpedo');
ok(/every: 2, hold: 20, place/.test(page), 'the page steps the torpedo every other frame');

// ---- the level sign: LEVEL 4 split over 24 steps, a line a step each way; the demo's names
const sign = G.levelSign({ level: 4, steps: 24 });
ok(sign.length === 25, 'the sign is drawn at 25 steps');
const lit = (f) => { const r = []; for (let y = 0; y < f.h; y++) if (f.px.subarray(y * f.w, (y + 1) * f.w).some((v) => v)) r.push(y); return r; };
const l0 = lit(sign[0]), l24 = lit(sign[24]);
ok(l24[0] === l0[0] - 24 && l24[l24.length - 1] === l0[l0.length - 1] + 24, 'the halves move 24 lines apart', l0[0], l24[0]);
ok(sign.every((f) => f.px.every((v) => v === 0 || v === 2)), 'the sign is white');
const whole = (rows) => rows.slice(0, 7).every((y, k) => !k || y === rows[k - 1] + 1);
ok(whole(l0) && !whole(lit(sign[1])), 'the word LEVEL is whole before the first step and split after it');
const names = G.droidNames(8);
ok(names.every((d) => d[0] >= 0x21 && d[0] <= 0x3A && d[2] >= 0x21 && d[2] <= 0x3A && d[1] >= 0x10 && d[1] <= 0x19 && d[3] >= 0x10 && d[3] <= 0x19), 'a letter, a digit, a letter, a digit');
ok(new Set(names.map(String)).size > 4, 'the names differ');

// ---- the instruments over the cockpit
const panel = G.cockpit();
for (let bank = 0; bank <= 10; bank++) for (const pitch of [0, 7, 15, 23]) {
  const f = G.flight({ bank, pitch, ground: 40, ship: 10 }, panel);
  ok(f.frames[0] === 0x50 + bank && f.frames[1] === M[0x8E14 + pitch], 'horizon frames', bank, pitch, f.frames);
  let hidden = 0;
  for (let y = 0; y < f.h; y++) for (let x = 0; x < 320; x++)
    if (f.px[y * 320 + x] !== panel.px[y * 160 + (x >> 1)] && panel.fg[y * 160 + (x >> 1)]) hidden++;
  ok(hidden === 0, 'a sprite drawn over the panel\'s foreground', bank, pitch);
}
{
  const f = G.flight({ bank: 5, pitch: 10, ground: 40, ship: 10 }, panel);
  ok(f.rows.join() === [...Array(28)].map((_, i) => (i < 5 ? 0 : i < 20 ? 0xAA : 0xFF)).join(), 'altimeter rows', f.rows.join());
  ok(f.px.some((v) => v === 4) && f.px.some((v, i) => v === 11 && panel.px[(i / 320 | 0) * 160 + ((i % 320) >> 1)] !== 11), 'cyan and light red show through the windows');
}

// ---- the cockpit
ok(M[0x34E4] === 0xA9 && M[0x34E5] === 0x06 && word(0x34E7) === 0xD021, 'panel_colours sets the background blue');
ok(M[0xCD86] === 0xA9 && M[0xCD87] === 0xBC, 'start_cockpit_title fills the screen with $BC');
const cock = G.cockpit(), used = new Set(cock.px);
ok(cock.h === 79 && used.has(7) && used.has(12) && used.has(13), 'the panel in blue and the two greys', [...used].map((v) => v - 1));

if (bad) { console.log(bad + ' of ' + checks + ' checks failed'); process.exit(1); }
console.log('the Graphics tab matches the game\'s routines and the disk: ' + checks + ' checks, ' + sauc.length + ' saucers');
