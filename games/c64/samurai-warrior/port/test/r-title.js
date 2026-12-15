'use strict';
// The title's group (src/g-title.js): the title, the keys, the karma, the high scores, an area's
// set-up, the panel and the messages. A routine that waits for the title's interrupt is checked
// with the wait passed: the game's loop hooked where it reads the counter, which an interrupt
// would have brought to 0, and the port's read of it through P.B made 0 the same way. Routines
// that wait for keys to change are held by the scripted session (s-title.js), which presses them.
const path = require('path');
const lib = require('./lib.js');
const { KEY } = require(path.join(lib.REPO, 'kit/c64/machine.js'));
const bcd = rnd => (rnd(10) << 4) | rnd(10);
const karma = (M, rnd) => {
  // around the thresholds and the table's scores, or anywhere
  const v = rnd(3) ? [0x25, 0x50, 0x100, 0x130, 0x150, 0x190, 0x200][rnd(7)] + rnd(3) - 1 : rnd(0x300);
  const d = n => ((n / 10 | 0) % 10) << 4 | n % 10;
  const n = rnd(4) ? parseInt(v.toString(16), 10) || 0 : rnd(1000000);
  M[0xC9] = d(n % 100); M[0xCA] = d((n / 100 | 0) % 100); M[0xCB] = d((n / 10000 | 0) % 100);
};
// a wait for the title's interrupt passed: the counters at addresses brought to 0 when the game's
// code reaches hooked (its reads of them), and in the port as it writes them (P.store) and reads
// them (P.B)
const passWait = (addrs, hooked) => ({
  hooks: Object.fromEntries(hooked.map(h => [h, c => { for (const a of addrs) c.m[a] = 0; return false; }])),
  onPort: P => {
    P.io.irqByte = a => { if (addrs.includes(a)) P.M[a] = 0; return P.M[a]; };
    P.io.store = (a, v) => { P.M[a] = addrs.includes(a) ? 0 : v & 255; };
  },
});
const keysOf = (c, list) => { c.game.keys = new Set(list); };
const CONTROL_KEYS = [KEY.Q, KEY.P, KEY.I, KEY.Z, KEY.SPACE];
const someKeys = rnd => {
  const n = rnd(4), out = [];
  for (let i = 0; i < n; i++) out.push(rnd(2) ? CONTROL_KEYS[rnd(5)] : rnd(64));
  return out;
};
const stick = rnd => (rnd(3) ? 0x1F : 0x1F & ~(1 << rnd(5)));
// the texts text_print is given: the logo (with $C8 at 0), the menu, the table's heading, the panel's
module.exports = add => {
  add('irqs_off', { outs: ['a'] });
  add('karma_clear', { outs: ['a'] });
  add('video_reset', { cases: 60, outs: ['a', 'x', 'y'] });
  add('screens_clear', { cases: 60, outs: ['a', 'x', 'y'] });
  add('pages_clear', { cases: 60, outs: ['a', 'x', 'y'], setup: (M, c, rnd) => ({ a: rnd(2) ? [0x24, 0x28, 0x2C, 0xD8][rnd(4)] : 0x40 + rnd(0x80) }) });
  add('fill_pages', { cases: 60, outs: ['a', 'x', 'y'], setup: (M, c, rnd) => { M[0xD2] = rnd(256); M[0xD3] = 0x40 + rnd(0x90); return { a: rnd(256), y: rnd(256) }; } });
  add('random_next', { outs: ['a', 'c'], setup: (M, c, rnd) => { M[0xC1] = rnd(256); M[0x3A15] = rnd(256); M[0x3A16] = rnd(256); } });
  add('controls_read', { outs: ['a', 'x', 'y'], setup: (M, c, rnd) => {
    M[0xC2] = rnd(2); M[0xC5] = rnd(256); M[0xC6] = rnd(256);
    keysOf(c, someKeys(rnd)); c.game.joy = stick(rnd); c.game.joy1 = stick(rnd);
  } });
  add('keyscan', { outs: ['a', 'x', 'y'], setup: (M, c, rnd) => { keysOf(c, someKeys(rnd)); c.game.joy1 = stick(rnd); } });
  add('keyscan_verify', { outs: ['a'], setup: (M, c, rnd) => { keysOf(c, someKeys(rnd)); M[0xC7] = rnd(256); return { x: rnd(9), y: rnd(2) ? rnd(8) : 0xFF }; } });
  add('text_print', { outs: ['a', 'x', 'y'], setup: (M, c, rnd) => {
    const t = [[0x1640, 0], [0x169B, 0x2F], [0x3DF0, 0x2F], [0x6025, 0x2F], [0x6032, 0x2F]][rnd(5)];
    M[0xC8] = t[1];
    return { x: t[0] & 255, y: t[0] >> 8 };
  } });
  add('karma_add', { outs: ['a', 'c'], setup: (M, c, rnd) => { karma(M, rnd); return { a: bcd(rnd) }; } });
  add('karma_take', { outs: ['a', 'c'], setup: (M, c, rnd) => { karma(M, rnd); if (rnd(3) === 0) { M[0xCB] = 0; M[0xCA] = 0; M[0xC9] = bcd(rnd); } return { a: bcd(rnd) }; } });
  add('karma_print', { outs: ['a', 'x', 'y'], setup: (M, c, rnd) => { karma(M, rnd); if (!rnd(4)) { M[0xC9] = 0; M[0xCA] = 0; M[0xCB] = rnd(2) ? 0 : bcd(rnd); } return { a: rnd(256), x: rnd(4) }; } });
  add('karma_rebirth', { outs: ['a', 'y'], setup: (M, c, rnd) => { karma(M, rnd); } });
  add('menu_word_copy', { outs: ['a', 'x', 'y'], setup: (M, c, rnd) => ({ x: M[0x16E6 + rnd(4)], y: rnd(2) ? 0x07 : 0x14 }) });
  add('menu_print', { outs: ['a', 'x', 'y'], setup: (M, c, rnd) => { M[0xDE] = rnd(2); M[0xC2] = rnd(2); } });
  add('logo_print', { outs: ['a', 'x', 'y'] });
  add('game_setup', { cases: 100, outs: ['a', 'x', 'y'], setup: (M, c, rnd) => { M[0xDC] = rnd(3) ? 0 : 0xFF; M[0xDE] = rnd(2); karma(M, rnd); } });
  add('area_setup', { cases: 60, outs: [], setup: (M, c, rnd) => { M[0x2714] = rnd(12); return { a: rnd(18) }; } });
  add('f_key_test', { outs: ['a', 'z', 'c'], setup: (M, c, rnd) => ({ a: rnd(2) ? rnd(10) : rnd(256) }) });
  // the high scores: the table as play leaves it, or with scores moved about, and the karma near them
  const table = (M, rnd) => {
    for (let r = 0; r < 5; r++) if (!rnd(4)) { M[0x3D05 + 12 * r] = rnd(3) ? 0 : bcd(rnd); M[0x3D06 + 12 * r] = bcd(rnd); M[0x3D07 + 12 * r] = bcd(rnd); }
    for (let r = 0; r < 5; r++) if (!rnd(6)) for (let i = 0; i < 9; i++) M[0x3D08 + 12 * r + i] = rnd(2) ? rnd(0x2C) : 0;
  };
  add('hiscore_draw', { cases: 100, outs: ['a', 'x', 'y'], setup: (M, c, rnd) => { table(M, rnd); } });
  add('cursor_blink', { outs: ['a', 'x', 'y'], setup: (M, c, rnd) => {
    table(M, rnd); M[0xBF] = rnd(2) ? 0 : rnd(16); M[0x3D42] = rnd(2) ? 0 : 0x11;
    const n = rnd(11); M[0x3D41] = n; M[0x43] = 12 * rnd(5) + Math.min(n, 9);
  } });
  // with no key and no fire, a name ends when the wait runs out: 8,000 turns
  add('name_enter', Object.assign({ cases: 12, outs: ['a', 'x', 'y'], maxSteps: 4e7, setup: (M, c, rnd) => {
    table(M, rnd); keysOf(c, []); c.game.joy = 0x1F; c.game.joy1 = 0x1F; M[0xBF] = rnd(2) ? 0 : 5;
    M[0x3DAF] = 0x5B - 0x28 * rnd(3); M[0x3DB0] = 0xDA;
    return { x: 12 * rnd(5) };
  } }, passWait([0xC0], [])));
  // the table without a new score, or with one and its name run out; then the wait of 200 frames
  // passed, or ended by fire or an F key
  add('hiscore_enter', Object.assign({ cases: 40, outs: ['a'], maxSteps: 4e7, setup: (M, c, rnd) => {
    table(M, rnd); karma(M, rnd);
    keysOf(c, []); c.game.joy = 0x1F; c.game.joy1 = 0x1F; M[0xBF] = 5;
    if (!rnd(3)) { M[0xCB] = 0; M[0xCA] = 0; M[0xC9] = 1; }       // no new score: the input may end it
    if (M[0xCA] === 0 && M[0xCB] === 0 && M[0xC9] < 0x25) {
      const k = rnd(4);
      if (k === 1) c.game.joy = 0x0F; else if (k === 2) keysOf(c, [[KEY.F1, KEY.F3, KEY.F5, KEY.F7][rnd(4)]]); else if (k === 3) keysOf(c, [KEY.A]);
    }
  } }, passWait([0xC0], [0x3DD2, 0x3DEB])));
  add('frames3_wait', Object.assign({ outs: ['a'] }, passWait([0xC0], [0x3C28])));
  add('title_irq_install', Object.assign({ outs: ['a'] }, passWait([0xBF], [0x397A])));
  add('screen_init', Object.assign({ cases: 60, outs: ['a', 'x', 'y'] }, passWait([0xBF], [0x397A])));
  // no key held (the waits for keys let go pass at once); fire, the stick in port 1 or nothing,
  // when the demo starts after 200 steps
  add('title_menu', Object.assign({ cases: 40, outs: [], maxSteps: 4e7, setup: (M, c, rnd) => {
    keysOf(c, []); M[0xC2] = rnd(2); M[0xDE] = rnd(2);
    const k = rnd(3);
    c.game.joy = k === 1 ? 0x0F : 0x1F; c.game.joy1 = k === 2 ? 0x0F : 0x1F;
  } }, passWait([0xC0], [0x3C28])));
  add('keys_released_wait', { outs: ['a', 'x', 'y'], setup: (M, c) => { keysOf(c, []); } });
  // F1 restarts, F7 pauses (the pause, which waits for keys, passed), fire ends the demo
  add('keys_check', { outs: [], hooks: { 0x3929: c => { c.rts(); return false; } }, onPort: P => { P.game_pause = function* () { return {}; }; },
    setup: (M, c, rnd) => {
      M[0xDC] = rnd(2) ? 0 : 0xFF; M[0xC2] = rnd(2);
      keysOf(c, rnd(2) ? [] : [[KEY.F1, KEY.F7, KEY.F3, KEY.A, KEY.Q][rnd(5)]]);
      c.game.joy = rnd(3) ? 0x1F : 0x0F; c.game.joy1 = rnd(3) ? 0x1F : 0x0F;
    } });
  // the interrupts
  // the handlers end in an RTI, which the game's side takes as an RTS
  const rti = list => Object.fromEntries(list.map(a => [a, c => { c.rts(); return false; }]));
  add('title_irq', { cases: 200, irq: true, outs: [], hooks: rti([0x39A3, 0x39A8]), setup: (M, c, rnd) => {
    c.latch = rnd(4) ? 1 : 0; c.enable = rnd(4) ? 1 : 0; M[0xBF] = rnd(3) ? rnd(16) : 0; M[0xC0] = rnd(3) ? rnd(200) : 0;
  } });
  add('nmi_ack', { irq: true, outs: [], hooks: rti([0x39AE]) });
  // the panel and the messages
  add('panel_start', { outs: ['a', 'x', 'y'], setup: (M, c, rnd) => { karma(M, rnd); M[0xF1] = rnd(20); } });
  add('ryo_print', { outs: ['a', 'y'], setup: (M, c, rnd) => { M[0xF1] = rnd(3) ? rnd(20) : rnd(256); } });
  add('health_bar', { outs: ['a', 'x', 'y'], setup: (M, c, rnd) => {
    const x = rnd(4); M[0x62 + x] = rnd(256); M[0x2714 + x] = rnd(4) ? rnd(12) : rnd(256); return { x };
  } });
  add('row_clear', { outs: ['a', 'y'], setup: (M, c, rnd) => { M[0x0B] = 0x28 * rnd(6); M[0x0C] = 0x24; } });
  add('row_next', { outs: ['a', 'c'], setup: (M, c, rnd) => { M[0x0B] = rnd(256); M[0x0D] = M[0x0B]; M[0x0C] = 0x24 + rnd(2); M[0x0E] = M[0x0C] + 0xB4; } });
  add('message_rows_start', { outs: ['a'] });
  add('message_colours_save', { outs: ['a', 'x', 'y'], setup: (M, c, rnd) => { M[0xBE] = 0x28 * rnd(5); M[0xE9] = rnd(5); } });
  add('message_colours_restore', { outs: ['a', 'x', 'y'], setup: (M, c, rnd) => { M[0xBE] = rnd(4) ? 0x28 * rnd(6) : rnd(256); } });
  add('message_reset', { outs: ['a'] });
  add('message_clear', { outs: ['a'], setup: (M, c, rnd) => { M[0xE8] = M[0x610B + rnd(6)]; M[0x6117] = rnd(2); M[0xBE] = 0x28 * rnd(6); } });
  add('message_tick', { outs: ['a'], setup: (M, c, rnd) => { M[0xEA] = rnd(3) ? rnd(3) : rnd(256); M[0xE8] = M[0x610B + rnd(6)]; M[0x6117] = rnd(2); M[0xBE] = 0x28 * rnd(6); } });
  add('message_find', { outs: ['a', 'y'], setup: (M, c, rnd) => ({ a: rnd(42) }) });
  // a message's word list from its start or part way through
  const words = (M, rnd) => {
    const n = rnd(42);
    let p = M[0x6624 + n] | M[0x664E + n] << 8;
    for (let k = rnd(6); k > 0 && M[p]; k--) p++;
    M[0xE3] = p & 255; M[0xE4] = p >> 8;
    M[0xC1] = rnd(256); M[0x3A15] = rnd(256); M[0x3A16] = rnd(256);
  };
  add('word_next', { outs: ['a', 'x', 'y'], setup: (M, c, rnd) => { words(M, rnd); } });
  add('word_skip', { outs: ['a', 'c'], setup: (M, c, rnd) => { M[0xE5] = rnd(256); M[0xE6] = 0x61 + rnd(4); return { a: rnd(256) }; } });
  add('message_show', { cases: 400, outs: ['a', 'y'], setup: (M, c, rnd) => {
    M[0xEA] = rnd(2) ? 0 : rnd(256); M[0xE8] = M[0x610B + rnd(6)]; M[0x6117] = rnd(2);
    M[0xC1] = rnd(256); M[0x3A15] = rnd(256); M[0x3A16] = rnd(256);
    return { a: rnd(42) | (rnd(4) ? 0 : 0x80) };
  } });
};
