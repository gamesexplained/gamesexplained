// Delta minisite: the music driver port, the tested ports and the widgets. Built from work/page.
// createDriver for site/lib/sid.js: runs Delta's own music driver ($BDE4 music_play, $C357 set_tune)
// on the kit's 6502 (C64Cpu, from ../../lib/cpu6502.js, which sid.js passes to createDriver), over
// the bytes $BC00-$CFFF as the game loads them.
function createDriver(M, C64Cpu) {
  const mem = new Uint8Array(0x10000);
  mem.set(M.bytes, M.base);
  const sid = new Uint8Array(25);
  let writes = [], on = false, steps = 0;
  const cpu = new C64Cpu.CPU(mem, { port: 0x35, io: {           // the SID's registers; the rest of $D000-$DFFF is memory
    read: (a) => mem[a],
    write(a, v) { if (a >= 0xD400 && a <= 0xD418) { sid[a - 0xD400] = v; writes.push(a - 0xD400, v); } else mem[a] = v; },
  } });
  // a call starts with A as given; X, Y and the flags are as the last call left them
  const call = (entry, a) => cpu.call(entry, { a: a & 255 }, { maxSteps: 200000 });
  return {
    init(t) { for (let r = 0; r < 25; r++) sid[r] = 0; writes = []; call(0xC357, t); on = true; steps = 0; },
    stop() { mem[0xC32E] = 0xC0; call(0xBDE4, 0); on = false; },
    play() { writes = []; if (!on) return; call(0xBDE4, 0); steps++; if (mem[0xC32E] & 0x80 && steps > 2) on = false; },
    sid, get writes() { return writes; }, playing: () => on,
    voice(x) {
      const p = mem[0xC2FE + x], n = mem[0xC2FB + x];
      return { note: n, instrument: p, track: mem[0xC2EC + x], pattern: mem[0xC2EF + x] };
    },
    mem,
  };
}

// createSfxDriver for site/lib/sid.js: runs Delta's own sound-effect player ($0406 sfx_play_frame,
// $0403 sfx_stop) on the kit's 6502 as well, over $0400-$07FF and the music note table at $C226.
function createSfxDriver(M, C64Cpu) {
  const mem = new Uint8Array(0x10000);
  for (const [base, bytes] of M.blocks) mem.set(bytes, base);   // $0400-$07FF, and the music block for its note table at $C226
  const sid = new Uint8Array(25);
  let writes = [], on = false, steps = 0;
  const cpu = new C64Cpu.CPU(mem, { port: 0x35, io: {           // the SID's registers; the rest of $D000-$DFFF is memory
    read: (a) => mem[a],
    write(a, v) { if (a >= 0xD400 && a <= 0xD418) { sid[a - 0xD400] = v; writes.push(a - 0xD400, v); } else mem[a] = v; },
  } });
  // a call starts with A as given; X, Y and the flags are as the last call left them
  const call = (entry, a) => cpu.call(entry, { a: a & 255 }, { maxSteps: 200000 });
  // Delta's sound-effect player ($0406 sfx_play_frame, $0403 sfx_stop) over the bytes $0400-$07FF as the
  // game loads them, with the music driver's note table ($C226) that sfx_start reads the notes from. An effect starts the way the game starts one: $40 + n in voice 0's request byte ($0400).
  return {
    init(n) { for (let r = 0; r < 25; r++) sid[r] = 0; writes = []; for (let v = 0; v < 3; v++) call(0x0403, v); writes = []; mem[0x0400] = 0x40 + n; on = true; },
    stop() { call(0x0403, 0); on = false; },
    play() { writes = []; if (!on) return; call(0x0406, 0); if (mem[0x0400] === 0xFF) on = false; },
    sid, get writes() { return writes; }, playing: () => on,
    voice(x) {
      return { effect: mem[0x0400 + x] === 0xFF ? null : mem[0x0400 + x] & 0x1F, wave: mem[0x0581 + x], left: mem[0x0578 + x],
               script: mem[0x0584 + x], step: mem[0x0572 + x] };
    },
    mem,
  };
}
// Ports of three small routines for the page, tested in test_ports.js against the game's code.
// stars: stars_scroll_mid $1D1B, stars_scroll_fast $1D3B, stars_scroll_slow $1D5E and the toggle in stars_update $1DB9
function starsStep(m) {            // m: memory (Uint8Array) holding $100A-$101C and the three glyph rows
  function roll(addr, times, first, last) {
    let carry = 1;                               // SEC, then ROL once (twice for the fast layer)
    for (let t = 0; t < times; t++) {
      const v = m[addr]; m[addr] = ((v << 1) | carry) & 255; carry = v >> 7;
    }
    if (!carry) {                                // the clear bit fell out: back in at bit 0, stars move left
      m[addr] = 0xFE;
      for (let a = first; a <= last; a++) m[a] = (m[a] - 1) & 255;
    }
  }
  roll(0x4983, 1, 0x1010, 0x1015);               // middle layer, glyph $30 row 3
  roll(0x498E, 2, 0x1016, 0x101B);               // fast layer, glyph $31 row 6
  m[0x101C] ^= 1;
  if (m[0x101C]) roll(0x4978, 1, 0x100A, 0x100F); // slow layer, glyph $2F row 0, every second frame
}
// Stage data for the page: stage_banner_table $F880, stage_words $EB80, stage_hazard_table $F900,
// and the difficulty rules of fire_rate_set $9BAA and enemy_fire_setup $9100 over difficulty_by_loop $FA20.
const DELTA_ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ.© 0123456789';
function stageWordCodes(ram, line) { return Array.from(ram.subarray(0xEB80 + 8 * line, 0xEB88 + 8 * line)); }
function stageWordText(ram, line) { return stageWordCodes(ram, line).map(c => DELTA_ALPHA[c] || '?').join('').trim(); }
function stageLines(ram, s) {                      // s: stage number 0-31 ($107D)
  const b0 = ram[0xF880 + 2 * s], b1 = ram[0xF880 + 2 * s + 1];
  return [b0 >> 4, (b0 & 15) + 4, b1 + 0x11];
}
function stageInfo(ram, s, pass) {                 // pass: completed passes, 0-2 (difficulty_set caps it at 2)
  const t = 0xFA20 + 32 * Math.min(pass, 2), c = Math.min(s, 15);
  const h = ram.subarray(0xF900 + 4 * s, 0xF904 + 4 * s);
  return {
    lines: stageLines(ram, s),
    hazards: h[0] !== 0, hazardColours: [h[1] >> 4, h[1] & 15], hazardBytes: Array.from(h),
    rate: ram[t + (c >> 1)],                       // fire_rate_set: $9F00 + min(stage, 15) / 2
    budget: ram[t + 8 + ram[t + 16 + c]],          // enemy_fire_setup: $9F08 indexed by $9F10 + min(stage, 15)
  };
}
const DELTA_FRAME = {"schema":1,"standard":"PAL","lines":312,"cycles":63,"about":"","vic":[31,22,55,22,85,22,103,22,239,22,7,22,37,22,55,22,224,64,0,209,0,255,215,0,19,124,241,0,255,0,0,255,240,246,244,245,252,241,246,254,254,254,254,254,254,254,254],"cia2":[150,63],"cpu":[47,53],"writes":[[45,41,53270,199],[45,50,53265,92],[46,26,53248,64],[46,33,53249,94],[46,40,18424,174],[46,47,53287,252],[47,24,53285,255],[47,32,53286,251],[47,38,53251,50],[47,42,53253,50],[47,46,53255,50],[47,50,53257,50],[47,54,53259,50],[47,58,53261,50],[47,62,53263,50],[48,6,18425,4],[48,13,18426,3],[48,20,18427,0],[48,27,18428,1],[48,34,18429,0],[48,41,18430,4],[48,48,18431,3],[48,55,53250,41],[48,62,53252,17],[49,6,53254,73],[49,13,53256,49],[49,20,53258,25],[49,27,53260,1],[49,34,53262,233],[49,42,53264,120],[49,50,53288,252],[49,54,53289,252],[49,58,53290,252],[49,62,53291,252],[50,3,53292,252],[50,7,53293,252],[50,11,53294,252],[72,15,53264,30],[72,23,53285,241],[72,44,18431,193],[72,53,53262,187],[72,62,53263,224],[73,26,18430,196],[73,35,53260,220],[73,44,53261,224],[74,8,18429,194],[74,17,53258,253],[74,26,53259,224],[74,53,18428,197],[74,62,53256,15],[75,8,53257,204],[75,35,18427,194],[75,44,53254,47],[75,53,53255,208],[76,60,18426,155],[77,6,53252,79],[77,15,53253,224],[77,42,18425,155],[77,51,53250,79],[77,60,53251,224],[222,11,53285,255],[222,35,53255,224],[222,39,53257,224],[222,58,18425,62],[223,9,18426,61],[223,16,18427,60],[223,23,18428,61],[223,30,18429,60],[223,37,18430,64],[223,44,18431,63],[223,51,53250,209],[223,58,53252,185],[224,9,53254,161],[224,16,53256,137],[224,23,53258,113],[224,30,53260,89],[224,37,53262,65],[224,45,53264,0],[245,25,53270,215],[245,39,18424,141],[245,47,18425,127],[245,55,18426,131],[245,63,18427,134],[246,8,18428,141],[246,16,18429,136],[246,24,18430,141],[246,32,18431,141],[246,38,53249,0],[246,42,53251,0],[246,46,53253,0],[246,50,53255,0],[246,54,53257,0],[246,58,53259,0],[246,62,53261,0],[247,3,53263,0],[247,9,53248,31],[247,15,53250,71],[247,21,53252,111],[247,27,53254,151],[247,33,53256,191],[247,39,53258,231],[247,45,53260,15],[247,51,53262,55],[247,63,53264,192],[249,49,53265,64],[251,63,53287,254],[252,8,53288,254],[252,16,53289,254],[252,24,53290,254],[252,32,53291,254],[252,40,53292,254],[252,48,53293,254],[252,56,53294,254],[253,1,53285,241],[253,9,53286,246],[263,36,17402,46],[278,46,17402,111],[283,20,18424,149],[283,26,18425,150],[283,32,18426,153],[283,38,18427,172],[283,44,18428,151],[283,50,18429,152],[283,56,18430,154],[283,62,18431,169],[284,5,53249,22],[284,9,53251,22],[284,13,53253,22],[284,17,53255,22],[284,21,53257,22],[284,25,53259,22],[284,29,53261,22],[284,33,53263,22],[284,45,53260,37],[284,51,53250,55],[284,61,53252,85],[285,4,53254,103],[285,10,53256,239],[285,16,53258,7],[285,22,53264,224]],"colour":"AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==","ram":[{"a":16384,"b":"AAA/AAPrPAO/789v28+r5s7v+w+vDA5qAA+eAwP+AsD6wcPtcIDlsADfAAD2AwDnNwD6Cwz/DxwwACwAAAwA"},{"a":16448,"b":"/MAA7/wA7v8A9v8wrfwceaysaXzcprwwarwAuf8Aur8Avb8AvrwAv2wPv3wrv7Dn/8P7/wN8/ANsAAPwAAAA"},{"a":16576,"b":"AANswDa/rA2s3w8A6sAA28D/Ow+/NQ6vADWvAP5/D/n+D+v2D5maD2aZD/mqA/aqAO3vAP/vAD//AA/wAAAA"},{"a":16640,"b":"AAAAAAAAAwAAA/AAP/8A//8wu/v8av68mvW8a7W81un//+n/v9f/r/u/v+nz/mvw/q/A/1/A///Aw/8AAD8A"},{"a":17408,"b":"Li4uLi4uLi4wLi4uLrEuLi4uLi4uLi4uLi4uLi4uLi4uLi4uLi4uLi4uLjAuLi4uLi4uLi4uLi4uLi4uLi4uLi6xLi4uLi4uLi4uLi4uLi4uLi4uLi4uLi4uLi4uLi4uLi4uLi4uMC4uLi5vLi4uLi4uLi4uLi4uLi4uLm8uLi4uLi4uLi4uLi4uLi4uLi4uLi4uLi4uLi4uMC4uLi6xLi4uLi4uLi4uLi4uLi4uLi4uLm8usS4uLi4uLi4uLi4uLi4uLjAuLi4uLi4uLi4uLi4uLi4uLi4uLi6xLi4uLi4uLi4uLm8uLi4uLi4uLi4uLi4uLi4uLi4uLm8uLi76+y4uLi4uLi4uMC4uLi6xLi4uLi4uLi4uLi4uLrUuLi4uLi4uLi4uLi4uLi4wLi4uLi4uLi4uLi4uLi4uLi4uLi4usS4uLi4uLi4uLi4uLi4uLi4uLi4uLi4uLi4uLi4uLi4uLi4uLjAuLi4uby4uLi4uLi4uLi4uLi4uLi5vLi4uLi4uLi4uLi4uLi4uLi4uLi4uLi4uLi4uLjAuLi4usS4uLi4uLi4uLi4uLi4uLi4uLi5vLrEuLi4uLi4uLi4uLi4uLi4wLi4uLi4uLi4uLi4uLi4uLi4uLi4usS4uLi4uLi4uLi5vLi4uLi4uLi4uLi4uLi4uLi4uLi5vLi4uLi4uLi4uLi4uLjAuLi4usS4uLi4uLi4uLi4uLi4uLi4uLi4uLi4uLi4uLi4uMC4uLi4uLi4uLi4uLi4uLi4uLi4uLrEuLi4uLi4uLi4uLi4uLi4uLi4uLi4uLi4uLi4uNC4uLi4uLi4wLi4uLm8uLi4uLi4uLi4uLi4uLi4uby4uLi4uLi4uLi4uLi4uLi4uLi4uLi4uLi4uLi4wLi4uLrEuLi4uLi4uLi4uLi4uLi4uLi4uby6xLi4uLi4uLi4uLi4uLi4uMC4uLi4uLi4uLi4uLi4uLi4uLi4uLrEuLi4uLi4uLi4uby4uLi4uLi4uLi4uLi4uLi4uLi4uby4uLi4uLi4uLi4uLi4wLi4uLrEuLi4uLi4uLi4uLi4uLi4uLi4uLi4uLi4uLi4uLjAuLi4uLi4uLi4uLi4uLi4uLi4uLi6xLi4uLi4uLi4uLi4uLi4uLi4uLi4uLi4uLi4uLi4uLi4uLi4uMC4uLi5vLi4uLi4uLi4uLi4uLi4uLm8uLi4uLi4uLi4uLi4uLi4uLi4uLi4uLi4uLi4uMC4uLi6xLi4uLi4uLi4uLi4uLi4uLi4uLm8usS4uLi4uLi4uLi4uLi4uLjAuLi4uLi4uLi4uLi4uLi4uLi4uLi6xLi4uLi4uLi4uLm8uLg=="},{"a":18424,"b":"lZaZq5eYmqk="},{"a":18800,"b":"///////////3//////////////3/////////////+/8="},{"a":18848,"b":"///Hg4PH/////8eDg8f//w=="},{"a":18896,"b":"/////0hI////////gYH//w=="},{"a":20224,"b":"AAwAACwADxwwCwz/NwD6AwDnAAD2sADfcIDlwcPtAsD6AwP+AA+eDA5q+w+v5s7v28+r789vPAO/AAPrAAA/"},{"a":20288,"b":"AAAAAAPw/ANs/wN8/8P7v7Dnv3wrv2wPvrwAvb8Aur8Auf8AarwAprwwaXzceaysrfwc9v8w7v8A7/wA/MAA"},{"a":20352,"b":"A/AAD7wAP+/A+6/w72/wNq3/Nb//Nvv/Ovu/53v/2/u/7f+8/n/8Df/8D3/AA//AM//AED8AbAAAeAAA/AAA"},{"a":20416,"b":"AAAAAA/wAD//AP/vAO3vA/aqD/mqD2aZD5maD+v2D/n+AP5/ADWvNQ6vOw+/28D/6sAA3w8ArA2swDa/AANs"},{"a":20480,"b":"AD8Aw/8A///A/1/A/q/A/mvwv+nzr/u/v9f//+n/1un/a7W8mvW8av68u/v8//8wP/8AA/AAAwAAAAAAAAAA"},{"a":24512,"b":"VVVUavqra+qrb6qnfqqXd6pbZulrZr2raa6raa6rZrqrZuqvV6q/Wqr7aqvraq+rar6rP///AAAAAAAAAAAA"},{"a":24768,"b":"VVVUavqrZVVbZmaXfu63f//7aqlraqWraparalqraWqrZaqvVqq/Wqr7aqvraq+rar6rP///AAAAAAAAAAAA"},{"a":24960,"b":"VVVUavqra+Wrb5bnfpvXeq9baqlraWWrZbarZvqra+qrZaqvVqW/Wpb7apvraq+rar6rP///AAAAAAAAAAAA"},{"a":25088,"b":"VVVUavqra9arb2unfb7XeenbZ6l7Z5V7aluram+rZ357Z6p/Ven/WZb7amvrar+rar6rP///AAAAAAAAAAAA"},{"a":25408,"b":"VVVUavqra+qrb6qnfqqXeqpbaqlraqWraparalqraWqrZaqvVqq/Wqr7aqvraq+rar6rP///AAAAAAAAAAAA"},{"a":25920,"b":"AgAACgAAKgAAKQAABQAABgAACgAACgAACwAADwAAAAAAAAAA+Pj46OjohISEhISESEhISEhIrKysvLy8AAAA"},{"a":25984,"b":"8o/o8o+o4k4koUoUoYpYkoloUoUAYsYAq8oAr8oAAAAAAAAA+Pj46OjohISEhISESEhISEhIrKysvLy8AAAA"},{"a":26048,"b":"PgAA+oAA4kAAAUAAJYAAlgAAUAAAYAAAq8AAr8AAAAAAAAAA+Pj46OjohISEhISESEhISEhIrKysvLy8AAAA"},{"a":26112,"b":"8o/o8o+o4k4koUoUoYpYkoloUoUAYsYAq8oAr8oAAAAAAAAA+Pj46OjohISEhISESEhISEhIrKysvLy8AAAA"},{"a":26176,"b":"AAAAAAAAAAAAAAAAAAAA/oAA+oAAAkAACQAAJQAABoAAAoAAYsAAq8AALwAAAAAAAAAAAAAAAAAAAAAAAAAA"},{"a":26240,"b":"AAAAAAAAAAAAAAAAAAAAPgAA+oAA6kAAoUAAoYAAkoAAUoAAasAAq8AALwAAAAAAAAAAAAAAAAAAAAAAAAAA"},{"a":27200,"b":"D/8ABVVQCqqoD///ANsAP5wAPm8ANWvw/66sqpprVllbqppr/66sNWvwPm8AP5wAANsAD///BVVUCqqgD/8A"},{"a":27328,"b":"AAAAAAAAAAAAAAAAAAAAAAAAD//ABVf1/+5uv7lbvlprf//89VVVCqqqD//AAAAAAAAAAAAAAAAAAAAAAAAA"},{"a":27520,"b":"AAAAAAAAAAAAAAAAAAAAD/8ABVVUOqqq////vppsqllbfp6v/26/NVf1CqqoD/8AAAAAAAAAAAAAAAAAAAAA"},{"a":28800,"b":"AAAAAAAAAAAAAP8AD+vwOqqsOaas5qpr6r6rP9v8P1b8+Jov5uur6r5rOmls"},{"a":28992,"b":"AAAAAAAAAAAAAAAAD//wP6r8+qav5b5r9uurOpqsP1b8+//v6qur9qprOmmsP6r8A//AAAAAAAAA"},{"a":31231,"b":"/w=="}],"capture":{"phase_cycles_uncertain":0,"frame_cycles":19657,"frame_ended_on_line":0,"picture_lines_low":0,"writes_account_for_end_state":true,"ram_bytes_changed_during_frame":76,"colour_cells_changed_during_frame":0}};
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const PAL = ['#000000', '#ffffff', '#813338', '#75cec8', '#8e3c97', '#56ac4d', '#2e2c9b', '#edf171',
               '#8e5029', '#553800', '#c46c71', '#4a4a4a', '#7b7b7b', '#a9ff9f', '#706deb', '#b2b2b2'];
  const hex = (n, w) => '$' + n.toString(16).toUpperCase().padStart(w || 2, '0');
  const needSite = 'This widget reads the game’s bytes from listing.json and the site’s shared scripts: open the page from the built site, not from disk.';
  const VIC = DELTA_FRAME.vic;
  const BG = [VIC[0x21] & 15, VIC[0x22] & 15, VIC[0x23] & 15, VIC[0x24] & 15];

  /* one frame of stage 2, drawn as the beam goes down it: every use of each of the eight sprites */
  const BANDS = [
    [45, 71, 'The top row of rocks: the sprites are placed on line 50, and the screen is switched on.'],
    [72, 221, 'The same sprites move down and change shape: the enemies.'],
    [222, 244, 'Again, for the bottom row of rocks.'],
    [245, 248, 'The row of icons along the bottom: eight new shapes and places.'],
    [249, 282, 'The picture is over. The rest of the frame is the game’s own work: enemies, shots, stars.'],
    [283, 311, 'In the bottom border, all eight go to the score panel at the top of the next frame.'],
  ];
  // [sprite, x, first line, picture] for every time a sprite starts to be drawn
  function spriteUses(F) {
    const r = F.vic.slice(), out = [], ws = F.writes.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    let i = 0; const busy = new Array(8).fill(-1);
    for (let L = 0; L < 312; L++) {
      while (i < ws.length && (ws[i][0] < L || (ws[i][0] === L && ws[i][1] < 55))) { const [, , a, v] = ws[i++]; if (a >= 0xD000 && a < 0xD02F) r[a - 0xD000] = v; }
      for (let n = 0; n < 8; n++) if (busy[n] < L && (r[0x15] >> n & 1) && r[2 * n + 1] === (L & 255)) { busy[n] = L + 21; out.push([n, null, L + 1]); }
      for (const u of out) if (u[2] === L) u[1] = r[2 * u[0]] | (r[16] >> u[0] & 1) << 8;
    }
    return out.filter(u => u[1] !== null);
  }
  if ($('frameCv')) (function () {
    const out = $('beamOut');
    if (!window.C64) { out.innerHTML = '<span class="msg">' + needSite + '</span>'; return; }
    const cv = $('frameCv'), ctx = cv.getContext('2d'), pic = document.createElement('canvas');
    const R = C64.drawFrame(pic, DELTA_FRAME, 1), S = 2, line0 = R.line0, H = R.h;
    cv.width = R.w * S; cv.height = H * S; cv.style.width = '100%'; ctx.imageSmoothingEnabled = false;
    const COL = ['#ffffff', '#ffd84d', '#ff8f6b', '#9dff8a', '#58d8ff', '#e39bff', '#ff6b9e', '#8fb4ff'];
    const uses = spriteUses(DELTA_FRAME).filter(u => u[1] > 0 && u[1] < 344 && u[2] + 21 > line0 && u[2] < line0 + H);
    let line = 0, run = !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches), boxes = true, seen = false, last = 0;
    const list = $('bandList');
    list.innerHTML = BANDS.map((b, i) => `<li data-i="${i}">line ${b[0]} · ${b[2]}</li>`).join('');
    list.addEventListener('click', e => { const li = e.target.closest('li'); if (!li) return; set(false); line = Math.max(0, Math.min(H - 1, BANDS[+li.dataset.i][0] - line0)); draw(); });
    function draw() {
      ctx.drawImage(pic, 0, 0, cv.width, cv.height);
      ctx.fillStyle = 'rgba(12,14,20,.78)'; ctx.fillRect(0, (line + 1) * S, cv.width, cv.height);
      const drawn = uses.filter(u => u[2] - line0 <= line);
      if (boxes) for (const [n, x, y] of drawn) {
        const X = (x + 8) * S, Y = (y - line0) * S, h = Math.min(21, line - (y - line0) + 1) * S;
        ctx.strokeStyle = COL[n]; ctx.lineWidth = 2; ctx.strokeRect(X + 1, Y + 1, 24 * S - 2, Math.max(1, h - 2));
        if (h > 24) { ctx.font = '600 15px IBM Plex Mono, monospace'; ctx.lineWidth = 4; ctx.strokeStyle = '#000'; ctx.strokeText(n, X + 5, Y + 16); ctx.fillStyle = COL[n]; ctx.fillText(n, X + 5, Y + 16); }
      }
      ctx.fillStyle = '#fff'; ctx.fillRect(0, line * S, cv.width, 2);
      const L = line + line0; let b = -1; BANDS.forEach((q, i) => { if (q[0] <= L) b = i; });
      list.querySelectorAll('li').forEach((li, i) => li.classList.toggle('hl', i === b));
      out.innerHTML = `Line ${L}: ${drawn.length} pictures drawn so far, with eight sprites.`;
      $('beamLine').value = line;
    }
    function set(v) { run = v; $('beamPlay').textContent = v ? 'Pause' : 'Play'; $('beamPlay').classList.toggle('on', v); }
    $('beamLine').max = H - 1;
    $('beamPlay').onclick = () => { if (!run && line >= H - 1) line = 0; set(!run); };
    $('beamBoxes').onclick = () => { boxes = !boxes; $('beamBoxes').classList.toggle('on', boxes); $('beamBoxes').setAttribute('aria-pressed', String(boxes)); draw(); };
    $('beamLine').oninput = e => { set(false); line = +e.target.value; draw(); };
    if (window.IntersectionObserver) new IntersectionObserver(es => { for (const e of es) seen = e.isIntersecting; }).observe(cv); else seen = true;
    let hold = 0;
    requestAnimationFrame(function f(t) {
      requestAnimationFrame(f);
      const d = Math.min(60, t - last); last = t;
      if (!run || !seen || document.hidden) return;
      if (line >= H - 1) { hold += d; if (hold > 2500) { hold = 0; line = 0; } else return; }
      line = Math.min(H - 1, line + d * 0.055); const k = Math.floor(line); const keep = line; line = k; draw(); line = keep;
    });
    set(run); if (!run) line = H - 1; draw();
  })();

  /* 02 music */
  function mountMusic(root, ram) {
    const S = globalThis.C64Sid;
    if (!S || !globalThis.C64Cpu) { root.textContent = needSite; return; }
    const names = ['0 In play'];
    for (let t = 1; t <= 10; t++) names.push(t + ' (unused)');
    names.push('11 Title, game over', '12 Mission complete');
    S.mount(root, {
      driver: createDriver, data: { base: 0xBC00, bytes: ram.slice(0xBC00, 0xD000) }, tunes: names,
      filter: '6581', gain: 0.5,
      rows: [
        { k: 'Note', f: v => hex(v.note) },
        { k: 'Instrument', f: v => hex(v.instrument) },
        { k: 'Track step', f: v => hex(v.track) + ', pattern ' + hex(v.pattern) },
      ],
    });
  }

  /* 02 sound effects */
  function mountSfx(root, ram) {
    const S = globalThis.C64Sid;
    if (!S || !globalThis.C64Cpu) { root.textContent = needSite; return; }
    const use = { 1: 'engine drone', 3: 'double laser', 4: 'extra weapon', 5: 'engine drone', 6: 'laser', 7: 'credit lost',
      9: 'extra life', 10: 'buying', 11: 'enemy drone', 16: 'indestructible drone', 17: 'enemy fire', 18: 'engine drone' };
    const names = [];
    for (let n = 0; n < 21; n++) names.push(n + ' ' + (use[n] || '(no caller found)'));
    S.mount(root, {
      driver: createSfxDriver, tunes: names, filter: '6581', gain: 0.5,
      data: { blocks: [[0x0400, ram.slice(0x0400, 0x0800)], [0xBC00, ram.slice(0xBC00, 0xD000)]] },
      rows: [
        { k: 'Effect', f: v => v.effect == null ? '-' : String(v.effect) },
        { k: 'Waveform', f: v => hex(v.wave) },
        { k: 'Frames left', f: v => String(v.left) + ', script ' + hex(v.script) + ' step ' + v.step },
      ],
    });
  }

  /* 03 stars */
  function starsWidget(ram) {
    const m = new Uint8Array(0x10000);
    m.set(ram.subarray(0x1000, 0x1040), 0x1000); m.set(ram.subarray(0x4800, 0x4A00), 0x4800);
    const gc = $('glyphCv').getContext('2d');
    const cv = $('starCv'), S = 2, W = 40 * 8, H = 25 * 8;
    cv.width = W * S; cv.height = H * S; cv.style.width = '100%';
    const ctx = cv.getContext('2d');
    const LAYERS = [[0x100A, 0x2F, BG[1], 'slow'], [0x1010, 0x30, BG[0], 'middle'], [0x1016, 0x31, BG[2], 'fast']];
    let frames = 0;
    function glyphs() {
      gc.fillStyle = '#fff'; gc.fillRect(0, 0, 300, 120);
      LAYERS.forEach(([, g, col, name], k) => {
        const x0 = 10 + k * 98;
        for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
          const set = m[0x4800 + g * 8 + y] & (0x80 >> x);
          gc.fillStyle = set ? '#000' : PAL[col]; gc.fillRect(x0 + x * 10, 6 + y * 10, 9, 9);
        }
        gc.fillStyle = '#55585f'; gc.font = '12px IBM Plex Mono, monospace';
        gc.fillText(hex(g) + ' ' + name, x0, 104);
      });
    }
    function draw() {
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, cv.width, cv.height);
      LAYERS.forEach(([a, g, col]) => {
        for (let i = 0; i < 6; i++) for (let q = 0; q < 4; q++) {
          const cell = 0x43F8 + q * 256 + m[a + i] - 0x4400;
          if (cell < 0 || cell >= 1000) continue;
          const cx = (cell % 40) * 8, cy = (cell / 40 | 0) * 8;
          for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++)
            if (!(m[0x4800 + g * 8 + y] & (0x80 >> x))) { ctx.fillStyle = PAL[col]; ctx.fillRect((cx + x) * S, (cy + y) * S, S, S); }
        }
      });
      glyphs();
      $('starLab').textContent = 'frame ' + frames;
    }
    let run = true;
    function tick() { starsStep(m); frames++; draw(); }
    setInterval(() => { if (run && !document.hidden) tick(); }, 20);
    $('starBtn').onclick = () => { run = !run; $('starBtn').classList.toggle('on', run); $('starBtn').textContent = run ? 'Running' : 'Paused'; };
    $('starStep').onclick = () => { run = false; $('starBtn').classList.remove('on'); $('starBtn').textContent = 'Paused'; tick(); };
    draw();
  }

  /* the game's font, for the shop's digits and the banners */
  function fontGlyph(ram, ctx, code, px, py, s, cols) {
    const o = 0xFC60 + 20 * code;
    for (let y = 0; y < 10; y++) {
      const v = (ram[o + 2 * y] << 8 | ram[o + 2 * y + 1]) >> 4;
      for (let x = 0; x < 6; x++) {
        const c = (v >> (10 - 2 * x)) & 3;
        if (c) { ctx.fillStyle = cols[c]; ctx.fillRect(px + x * 2 * s, py + y * s, 2 * s, s); }
      }
    }
  }
  const BANNER_COLS = [null, PAL[1], PAL[12], PAL[11]];

  /* 03 the seven weapon icons: one card each, drawn from the sprite shapes at $4000 + 64 x frame */
  function iconCards(ram) {
    const box = $('iconCards');
    const shp = f => ram.subarray(0x4000 + 64 * f, 0x4000 + 64 * f + 63);
    const MC_SHOP = [15, 11], MC_ROW = [ram[0x105E], ram[0x105F]];    // stage 1's multicolours; the icon row's ($3765 and $376B point here in play)
    function sprite(ctx, f, x0, y0, S, col, mc) {
      const d = shp(f), cols = [null, PAL[mc[0]], PAL[col], PAL[mc[1]]];
      for (let r = 0; r < 21; r++) for (let c = 0; c < 12; c++) {
        const v = d[r * 3 + (c >> 2)] >> (6 - 2 * (c & 3)) & 3;
        if (v) { ctx.fillStyle = cols[v]; ctx.fillRect(x0 + c * 2 * S, y0 + r * S, 2 * S, S); }
      }
    }
    function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
    // each icon's row frames by level, read from the game's own tables ($0F07-$0F19), and what it does
    const owned = (t, label) => [['not owned', ram[t]], [label || 'owned', ram[t + 1]]];
    const ICONS = [
      ['speed', 0x0F00, [0, 1, 2, 3].map(l => [(1 << l) + ' px', ram[0x0F07 + l]]),
        'ship speed 1, 2, 4 or 8 pixels a frame; buying it at the top speed goes back to the slowest'],
      ['fire rate', 0x0F01, [0, 1, 2].map(l => [(l + 1) + ' bolt' + (l ? 's' : ''), ram[0x0F0D + l]]),
        '1, 2 or 3 laser bolts on screen at once (<code>ship_fire</code>, <code>$349A</code>)'],
      ['extra weapon', 0x0F02, owned(0x0F11), 'each shot also fires one up, one down and one backwards (<code>$3502</code>)'],
      ['double laser', 0x0F03, owned(0x0F13), 'two more beams, level with the ship and two rows below (<code>$3E88</code>)'],
      ['orbiter', 0x0F04, owned(0x0F15), 'a satellite circling the ship through 16 positions; it destroys what it touches and is never used up (<code>$3E5E</code>)'],
      ['slow-down', 0x0F05, owned(0x0F17), 'the attack wave moves and spawns only every second frame (<code>wave_step</code>, <code>$2C22</code>)'],
      ['shield', 0x0F06, [['not owned', ram[0x0F19]], ...[3, 2, 1].map(c => [c + ' left', 0x89 + c])],
        'absorbs three hits, with 16 frames of safety after each (<code>$3880</code>); its icon counts the hits left (<code>$89</code> + <code>$12C0</code>)'],
    ];
    ICONS.forEach(([name, kept, levels, does], i) => {
      const k = i + 1, shop = [0x7F, 0x83, 0x86, 0x87, 0x88, 0x89, 0x8C][i];   // the frame each shop sprite shows, as recorded
      const div = document.createElement('div'); div.className = 'card icard';
      const top = canvas(2 * 52 + 12, 46);                  // the shop sprite, affordable and too dear
      const tc = top.getContext('2d'); tc.fillStyle = '#000'; tc.fillRect(0, 0, top.width, top.height);
      sprite(tc, shop, 4, 2, 2, 14, MC_SHOP); sprite(tc, shop, 60, 2, 2, 12, MC_SHOP);
      div.appendChild(top);
      div.insertAdjacentHTML('beforeend', `<b>Icon ${k} · ${name}</b><br>${k} credit${k > 1 ? 's' : ''} · shop frame ${hex(shop)}<br>${does}<br><span class="k">kept in ${hex(kept, 4)}</span><div class="lv"></div>`);
      const lv = div.querySelector('.lv');
      for (const [label, f] of levels) {
        const cell = document.createElement('span');
        const c = canvas(52, 46), cc = c.getContext('2d'); cc.fillStyle = '#000'; cc.fillRect(0, 0, 52, 46);
        sprite(cc, f, 2, 2, 2, 14, MC_ROW);
        cell.appendChild(c); cell.insertAdjacentHTML('beforeend', `<small>${label}<br>${hex(f)}</small>`);
        lv.appendChild(cell);
      }
      box.appendChild(div);
    });
  }

  /* 06 stages */
  function stageWidget(ram) {
    const ctx = $('bannerCv').getContext('2d');
    let stage = 0, pass = 0;
    const strip = $('stageStrip');
    for (let s = 0; s < 32; s++) {
      const b = document.createElement('button'); b.textContent = s + 1;
      if (stageInfo(ram, s, 0).hazards) b.classList.add('hz');
      b.setAttribute('aria-label', 'Stage ' + (s + 1)); b.onclick = () => { stage = s; draw(); waves(); };
      strip.appendChild(b);
    }
    // the wave player below follows the stage chosen here
    function waves() {
      const b = $('wvStages') && $('wvStages').children[stage]; if (!b) return;
      $('wvAll').hidden = b.disabled; $('wvNone').hidden = !b.disabled;
      if (b.disabled) $('wvNone').textContent = 'There is no recording of the waves of stage ' + (stage + 1) + '.'; else b.click();
    }
    stageWidget.go = s => { stage = s; draw(); waves(); strip.scrollIntoView({ block: 'center' }); };
    function draw() {
      const I = stageInfo(ram, stage, pass);
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 400, 200);
      const lines = I.lines.map(l => stageWordCodes(ram, l));
      const st = stageWordCodes(ram, 0); st[6] = 0x1D + ((stage + 1) / 10 | 0); st[7] = 0x1D + (stage + 1) % 10;
      lines.push(st);
      lines.forEach((codes, r) => {
        const n = codes.length - codes.slice().reverse().findIndex(c => c !== 0x1C);
        const used = codes.slice(0, Math.min(8, n)), x0 = (400 - used.length * 12 * 3.4) / 2 + 2;
        used.forEach((c, i) => fontGlyph(ram, ctx, c, x0 + i * 12 * 3.4, 18 + r * 42, 3.4, BANNER_COLS));
      });
      strip.querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', i === stage));
      const words = I.lines.map(l => stageWordText(ram, l)).join(' ');
      $('stageOut').innerHTML = `<b>Stage ${stage + 1}: ${words}</b><br>` +
        (I.hazards ? 'Rows of scenery along the edges.' : 'No scenery.') + '<br>' +
        `An enemy fires at every ${I.rate === 1 ? '' : ['', '', 'second', 'third', 'fourth', 'fifth', 'sixth'][I.rate] + ' '}turn, with a budget of ${I.budget} for what is in the air.`;
    }
    document.querySelectorAll('[data-pass]').forEach(b => b.onclick = () => {
      pass = +b.dataset.pass; document.querySelectorAll('[data-pass]').forEach(x => x.classList.toggle('on', x === b)); draw();
    });
    draw();
  }

  /* the 32 stages as a table, by pass */
  function stageTable(ram) {
    let pass = 0;
    function draw() {
      let h = '<tr><th>Stage</th><th>Banner</th><th>Scenery</th><th>Turns between shots</th><th>Fire allowed in the air</th></tr>';
      const bar = (n, k, c) => `<span class="lv-bar"><i style="width:${n * k}px;background:var(--${c})"></i>${n}</span>`;
      for (let s = 0; s < 32; s++) {
        const I = stageInfo(ram, s, pass);
        const sw = c => `<span class="sw" style="background:${PAL[c]}"></span>`;
        h += `<tr><td><button type="button" data-goto="${s}" aria-label="Show stage ${s + 1}">${s + 1}</button></td><td>${I.lines.map(l => stageWordText(ram, l)).join(' ')}</td>` +
          `<td>${I.hazards ? sw(I.hazardColours[0]) + sw(I.hazardColours[1]) + '' : ''}</td><td>${bar(I.rate, 22, 'amber')}</td><td>${bar(I.budget, 4, 'accent')}</td></tr>`;
      }
      $('stageTable').innerHTML = h;
      $('stageTable').querySelectorAll('[data-goto]').forEach(b => { b.onclick = () => stageWidget.go(+b.dataset.goto); });
    }
    document.querySelectorAll('[data-tpass]').forEach(b => b.onclick = () => {
      pass = +b.dataset.tpass; document.querySelectorAll('[data-tpass]').forEach(x => x.classList.toggle('on', x === b)); draw();
    });
    draw();
  }

  /* a stage name put together from the game's words: the first of 16, the second of 16 from the fifth on, the third of the rest */
  function wordWidget(ram) {
    const cv = $('wordCv'), ctx = cv.getContext('2d'), box = $('wordPick');
    const range = (a, n) => Array.from({ length: n }, (_, i) => a + i).filter(i => stageWordText(ram, i));
    const pick = [1, 13, 28], lists = [range(0, 16), range(4, 16), range(17, 12)];
    function draw() {
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 400, 150);
      pick.forEach((l, r) => {
        const codes = stageWordCodes(ram, l), n = 8 - codes.slice().reverse().findIndex(c => c !== 0x1C), used = codes.slice(0, n);
        const x0 = (400 - used.length * 12 * 3.4) / 2 + 2;
        used.forEach((c, i) => fontGlyph(ram, ctx, c, x0 + i * 12 * 3.4, 14 + r * 44, 3.4, BANNER_COLS));
      });
    }
    lists.forEach((l, k) => {
      const s = document.createElement('select'); s.setAttribute('aria-label', ['First', 'Second', 'Third'][k] + ' word');
      l.forEach(i => { const o = document.createElement('option'); o.value = i; o.textContent = stageWordText(ram, i) + (i === 13 || i === 28 ? ' (never used)' : ''); s.append(o); });
      s.value = pick[k]; s.onchange = () => { pick[k] = +s.value; draw(); }; box.append(s);
    });
    draw();
  }

  /* the enemies: one card each, from reference/enemies.json (built from the wave recordings) */
  function enemiesWidget() {
    const box = $('enemyCards');
    fetch('reference/enemies.json').then(r => r.json()).then(J => {
      const shape = {};
      for (const [id, b] of Object.entries(J.shapes)) shape[parseInt(id, 16)] = Uint8Array.from(atob(b), c => c.charCodeAt(0));
      const NOTE = { 0xC6: 'stage 1’s boss is record $0D: 8 hits, circled by six indestructible copies' };
      const list = v => v.length < 3 ? v.join(' or ') : v.slice(0, -1).join(', ') + ' or ' + v[v.length - 1];
      function hits(hp) {
        const n = [...new Set(hp.filter(h => h !== 255).map(h => Math.max(1, h)))].sort((a, b) => a - b);
        const t = n.length ? (n.length > 2 ? n[0] + ' to ' + n[n.length - 1] : list(n)) + (n.length === 1 && n[0] === 1 ? ' hit' : ' hits') : '';
        return hp.includes(255) ? (t ? t + ', or indestructible' : 'indestructible') : t;
      }
      function stages(v) {                       // 1, 2, 3, 5 -> "1-3, 5"
        const out = [];
        for (let i = 0; i < v.length; i++) { let j = i; while (j + 1 < v.length && v[j + 1] === v[j] + 1) j++; out.push(j > i + 1 ? v[i] + '-' + v[j] : j > i ? v[i] + ', ' + v[j] : String(v[i])); i = j; }
        return out.join(', ');
      }
      const cards = [];
      J.enemies.forEach((k, i) => {
        const parts = k.parts || [{ dx: 0, dy: 0, colour: k.colour, frames: k.frames }];
        const w = Math.max(...parts.map(p => p.dx)) + 24, h = Math.max(...parts.map(p => p.dy)) + 21;
        const S = Math.max(1, Math.min(4, Math.floor(Math.min(136 / w, 84 / h))));
        const div = document.createElement('div'); div.className = 'card';
        const cv = document.createElement('canvas'); cv.width = Math.max(w * S, 48) + 8; cv.height = h * S + 8;
        cv.style.width = cv.width + 'px'; cv.style.maxWidth = '100%'; div.appendChild(cv);
        const killable = k.parts ? k.parts.filter(p => p.hits !== 255).length : 0;
        const note = k.parts ? `${k.parts.length} sprites flying as one; ` + (killable ? `${killable} of them can be destroyed` : 'none can be destroyed')
          : NOTE[k.anim] || '';
        const frames = k.parts ? [...new Set(k.parts.map(p => p.frame))] : k.frames;
        div.insertAdjacentHTML('beforeend', `<b>Enemy ${i + 1}</b> · ${list(k.points.map(p => p * 10))} points<br>` +
          `${hits(k.hits)}; ${k.fires ? 'may fire' : 'never fires'}` +
          (note ? `<br><i>${note}</i>` : '') +
          `<br>stage${k.stages.length > 1 ? 's' : ''} ${stages(k.stages)} · ${k.count} in all` +
          `<br>${k.colours.map(c => `<span class="sw" style="background:${PAL[c]}"></span>`).join('')}` +
          `<br><span class="k">${k.anim == null ? 'records ' + k.records.map(r => hex(r)).join(' ') : 'list ' + hex(0x1300 + k.anim, 4)} · frames ${frames.map(f => hex(f)).join(' ')}</span>`);
        box.appendChild(div);
        cards.push({ ctx: cv.getContext('2d'), S, w: cv.width, h: cv.height, mc: k.mc,
          parts: k.parts ? k.parts.map(p => ({ dx: p.dx, dy: p.dy, colour: p.colour, frames: [p.frame] })) : parts });
      });
      function sprite(ctx, d, x0, y0, S, cols) {
        for (let r = 0; r < 21; r++) for (let c = 0; c < 12; c++) {
          const v = d[r * 3 + (c >> 2)] >> (6 - 2 * (c & 3)) & 3;
          if (v) { ctx.fillStyle = cols[v]; ctx.fillRect(x0 + c * 2 * S, y0 + r * S, 2 * S, S); }
        }
      }
      function draw(t) {                         // the game steps an enemy's animation every 4 frames
        for (const c of cards) {
          c.ctx.fillStyle = '#000'; c.ctx.fillRect(0, 0, c.w, c.h);
          for (const p of c.parts) {
            const f = p.frames[Math.floor(t / 4) % p.frames.length];
            sprite(c.ctx, shape[f], 4 + p.dx * c.S, 4 + p.dy * c.S, c.S, [null, PAL[c.mc[0]], PAL[p.colour], PAL[c.mc[1]]]);
          }
        }
      }
      let t = 0; draw(0);
      setInterval(() => { if (!document.hidden) draw(++t); }, 20);
    }).catch(() => { box.textContent = 'This widget reads reference/enemies.json: open the page from the built site, not from disk.'; });
  }
  if ($('enemyCards')) enemiesWidget();

  /* Graphics tab: every animation list at $1300 played at the game's rate, then every other shape as a still */
  function graphicsWidget(ram) {
    const ANIM = [0x02, 0x0B, 0x12, 0x28, 0x2F, 0x36, 0x3D, 0x44, 0x4D, 0x56, 0x5D, 0x64, 0x6B, 0xC6];   // the lists of more than one frame
    const NAME = { 0x02: 'the explosion, ending on the blank $9B', 0x12: 'the ship, and the small ship in the score panel' };
    const list = o => { const f = []; for (let i = o; ram[0x1300 + i] !== 0xFF; i++) f.push(ram[0x1300 + i]); return f; };
    const shapeAt = a => ram.subarray(a, a + 63);
    function sprite(ctx, d, x0, y0, S, cols) {
      for (let r = 0; r < 21; r++) for (let c = 0; c < 12; c++) {
        const v = d[r * 3 + (c >> 2)] >> (6 - 2 * (c & 3)) & 3;
        if (v) { ctx.fillStyle = cols[v]; ctx.fillRect(x0 + c * 2 * S, y0 + r * S, 2 * S, S); }
      }
    }
    const cols = (c, mc) => [null, PAL[mc[0]], PAL[c], PAL[mc[1]]];
    const PLAY = [14, [15, 11]], ROCKS = [12, [15, 11]];
    function card(box, html, w, h) {
      const div = document.createElement('div'); div.className = 'card';
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h; div.appendChild(cv);
      div.insertAdjacentHTML('beforeend', html); box.appendChild(div);
      const ctx = cv.getContext('2d'); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h); return ctx;
    }
    fetch('reference/enemies.json').then(r => r.json()).catch(() => ({ enemies: [], shapes: {} })).then(J => {
      const byList = {};
      J.enemies.forEach((k, i) => { if (k.anim != null) byList[k.anim] = [i + 1, k]; });
      const animated = new Set(), players = [];
      for (const o of ANIM) {
        const fr = list(o); fr.forEach(f => animated.add(f));
        const e = byList[o], [c, mc] = e ? [e[1].colour, e[1].mc] : PLAY;
        const who = NAME[o] || (e ? `enemy ${e[0]}` : 'no wave in the 31 recorded stages flies it');
        const ctx = card($('gfxAnims'), `<b>List ${hex(0x1300 + o, 4)}</b><br>${who}<br><span class="k">frames ${fr.map(f => hex(f)).join(' ')}</span>`, 104, 92);
        players.push({ ctx, fr, cl: cols(c, mc) });
      }
      let t = 0;
      function draw() {
        for (const p of players) {
          p.ctx.fillStyle = '#000'; p.ctx.fillRect(0, 0, 104, 92);
          sprite(p.ctx, shapeAt(0x4000 + 64 * p.fr[Math.floor(t / 4) % p.fr.length]), 4, 4, 4, p.cl);
        }
      }
      draw(); setInterval(() => { if (!document.hidden) { t++; draw(); } }, 20);

      // stills, by where the game keeps them; a frame that an animation above plays is not drawn again
      const recorded = {};
      for (const [id, b] of Object.entries(J.shapes)) recorded[parseInt(id, 16)] = Uint8Array.from(atob(b), ch => ch.charCodeAt(0));
      const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
      const GROUPS = [
        ['Shapes 0-15 as loaded: the title’s top-score text', range(0x00, 0x0F), 0x4000, PLAY],
        ['Shapes 0, 1, 2 and 7 as the game rewrites them in play, recorded from the video chip', [0, 1, 2, 7], null, PLAY],
        ['The eight banner sprites as loaded, holding top-score lines 3 and 4', range(0x28, 0x2F), 0x4000, PLAY],
        ['Hazard rows: shapes $30-$5F as loaded in the video bank', range(0x30, 0x5F), 0x4000, ROCKS],
        ['The second set of hazard shapes, stored at $E000 and exchanged with $4C00-$577F between stages', range(0x30, 0x5D), 0xE000 - 0x30 * 64, ROCKS],
        ['The set stored at $F0E0, exchanged with shapes $30-$43 between the title and play', range(0x30, 0x43), 0xF0E0 - 0x30 * 64, ROCKS],
        ['Machinery and temple pieces for the hazard rows, $60-$7E', range(0x60, 0x7E), 0x4000, ROCKS],
        ['Weapon icons, $7F-$93', range(0x7F, 0x93), 0x4000, [14, [ram[0x105E], ram[0x105F]]]],
        ['The score panel and the blank, $94-$9B', range(0x94, 0x9B), 0x4000, PLAY],
        ['Enemy shapes no animation list above plays, $B0-$FF', range(0xB0, 0xFF), 0x4000, PLAY],
      ];
      const box = $('gfxStills');
      for (const [title, frames, base, [c, mc]] of GROUPS) {
        const fs = frames.filter(f => base !== 0x4000 || !animated.has(f));
        if (!fs.length) continue;
        box.insertAdjacentHTML('beforeend', `<h3>${title.replace(/\$([0-9A-F]{2,4})/g, '<code>$$$1</code>')}</h3>`);
        const grid = document.createElement('div'); grid.className = 'grid-cards sheet'; box.appendChild(grid);
        for (const f of fs) {
          const d = base == null ? recorded[f] : shapeAt(base + 64 * f);
          if (!d) continue;
          const ctx = card(grid, `<span class="k">${hex(f)} · ${base == null ? 'recorded' : hex(base + 64 * f, 4)}</span>`, 56, 50);
          sprite(ctx, d, 4, 4, 2, cols(c, mc));
        }
      }

      // the pictures the title copies into shapes 8-15, 30 bytes (ten rows) a block
      const pics = $('gfxPics');
      const blocks = [['title picture', 0xEFD0, 7], ['interlude A', 0xF5E0, 5], ['interlude B', 0xF676, 5], ['interlude C', 0xF70C, 5]];
      for (const [name, a, n] of blocks) {
        const ctx = card(pics, `<b>${name}</b><br><span class="k">${hex(a, 4)}, ${n} blocks</span>`, 56, 4 + n * 22);
        for (let b = 0; b < n; b++) {
          const rows = new Uint8Array(63); rows.set(ram.subarray(a + 30 * b, a + 30 * b + 30));
          sprite(ctx, rows, 4, 4 + b * 22, 2, cols(PLAY[0], PLAY[1]));
        }
      }

      // the character-drawn fire: the bullet glyph and the player's weapons, inverted as on the screen
      const ch = $('gfxChars');
      for (const g of [0x2D, ...range(0x32, 0x3F)]) {
        const ctx = card(ch, `<span class="k">glyph ${hex(g)}</span>`, 40, 40);
        for (let r = 0; r < 8; r++) for (let x = 0; x < 8; x++)
          if (!(ram[0x4800 + 8 * g + r] >> (7 - x) & 1)) { ctx.fillStyle = PAL[1]; ctx.fillRect(4 + x * 4, 4 + r * 4, 4, 4); }
      }
    });
  }

  const need = ['music', 'sfx', 'stageOut', 'stageTable', 'wordPick', 'iconCards', 'starLab', 'gfxAnims'].filter(id => $(id));
  if (!need.length) return;
  if (!window.C64) {
    need.forEach(id => { $(id).innerHTML = '<span class="msg">' + needSite + '</span>'; });
    return;
  }
  C64.load('listing.json').then(G => {
    const ram = G.ram;
    if ($('music')) mountMusic($('music'), ram);
    if ($('sfx')) mountSfx($('sfx'), ram);
    if ($('starCv')) starsWidget(ram);
    if ($('wordCv')) wordWidget(ram);
    if ($('iconCards')) iconCards(ram);
    if ($('bannerCv')) stageWidget(ram);
    if ($('stageTable')) stageTable(ram);
    if ($('gfxAnims')) graphicsWidget(ram);
  });
})();
