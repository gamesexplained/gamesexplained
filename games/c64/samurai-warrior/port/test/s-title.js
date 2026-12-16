'use strict';
// A scripted session for what the test player never does (lockstep.js plays only the stick): the
// title's keys, a game paused with F7 and taken up again, F1 restarting it, a game lost with a
// score for the table and a name typed into it, a key held on the table, the karma carried into the
// next game, a name left empty and the table ended by an F key, and the demo ended by fire. The whole port runs beside the game from the cold start
// (lockstep.js, run), the keys pressed in onFrame, where both read the same.
//   node port/test/s-title.js [seed]
// To reach the table the game needs more karma than its fifth score (25) when it ends, which the
// test player never earns: at a pass of the second game the karma is set to 300 and Usagi's health
// to 1, in the game's memory and the port's alike, so that the game ends soon with a high score;
// and in the third 99, held there at each pass until the game ends, for a fifth place.
const path = require('path');
const lib = require('./lib.js');
const { describe } = require(path.join(lib.REPO, 'kit/c64/lockstep.js'));
const { run } = require('./lockstep.js');
const { KEY } = lib;

// The routines of the group, counted as they run, to show what the session reached.
const GROUP = ('irqs_off keys_check screen_init game_pause karma_clear title_irq_install title_irq nmi_ack video_reset ' +
  'screens_clear pages_clear fill_pages random_next controls_read keyscan keyscan_verify text_print karma_add karma_take ' +
  'karma_print title_menu keys_released_wait frames3_wait menu_print menu_word_copy logo_print game_setup area_setup ' +
  'karma_rebirth hiscore_enter hiscore_draw name_enter cursor_blink f_key_test message_colours_restore row_clear ' +
  'message_colours_save row_next message_rows_start panel_start ryo_print health_bar message_show message_tick ' +
  'message_clear message_reset message_find word_next word_skip').split(' ');

// the session's length, past which it stops whether or not its steps are done
const LIMIT = +(process.env.SW_LIMIT || 30000);

function session(seed = 1, verbose = false) {
  const events = [], seen = {};
  const calls = {};
  let m = null, P = null, bot = lib.bot(seed), playing = false;
  // what the game reaches, by the address it gets to (a hook on the machine itself, not on the copies
  // the lockstep runs ahead)
  const HOOKS = { 0x3BCB: 'title', 0x385E: 'area', 0x38A8: 'game_over', 0x3D43: 'hiscore', 0x3E89: 'name', 0x3929: 'pause' };
  const note = (name, extra = '') => {
    events.push(m.frames + ' ' + name + extra); (seen[name] = seen[name] || []).push(m.frames);
    if (verbose) console.log('  ' + events[events.length - 1] + ' (step ' + step + ')');
  };
  const karma = () => [0xCB, 0xCA, 0xC9].map(a => m.ram[a].toString(16).padStart(2, '0')).join('');
  // The steps: each waits for its condition, then acts; `after` counts frames from the step before.
  let last = 0, step = 0, cheat = 0, hold = 0, done = false;
  const press = k => () => m.press(k), release = k => () => m.release(k);
  const fire = on => () => { m.joy = on ? 0x0F : 0x1F; };
  const after = n => () => m.frames - last >= n;
  // the k-th time the game reached ev, n frames ago or more
  const on = (ev, k, n = 0) => () => (seen[ev] || []).length >= k && m.frames - seen[ev][k - 1] >= n;
  const tap = (k, gap = 8) => [[after(gap), press(k)], [after(8), release(k)]];
  const typed = (keys, gap) => keys.flatMap(k => tap(k, gap));
  const STEPS = [
    // the title: F3 to the keyboard and back, another key, F1 to a game, fire to start it
    [on('title', 1, 20), press(KEY.F3)], [after(8), release(KEY.F3)],
    ...tap(KEY.F3, 12), ...tap(KEY.A, 12), ...tap(KEY.F1, 12),
    [after(12), fire(true)], [after(8), fire(false)],
    // play, then the pause: F7 down and up, a while, F7 down and up again; then play and F1
    [on('area', 1, 1), () => { playing = true; }],
    [after(150), () => { playing = false; m.joy = 0x1F; }], ...tap(KEY.F7, 2),
    [after(60), press(KEY.F7)], [after(8), release(KEY.F7)],
    [after(4), () => { playing = true; }], [after(150), () => { playing = false; m.joy = 0x1F; }], ...tap(KEY.F1, 2),
    // F5 starts the second game; at a pass of it the karma and health are set (onPass), and it is
    // played until it is lost
    [on('title', 2, 20), press(KEY.F5)], [after(8), release(KEY.F5)],
    [on('area', 2, 30), () => { cheat = 0x0300; playing = true; }],
    [on('game_over', 1), () => { playing = false; m.joy = 0x1F; }],
    // the name: USAGI, a key that types nothing, INST/DEL, then I YOJI to nine letters, a tenth that
    // does not fit, INST/DEL with the name full, a space, RETURN
    [on('name', 1), () => {}],
    ...typed([KEY.U, KEY.S, KEY.A, KEY.G, KEY.I, KEY['+'], KEY.DEL, KEY.I, KEY.Y, KEY.O, KEY.J, KEY.I, KEY.M, KEY.DEL,
      KEY.SPACE, KEY.RETURN], 4),
    // the table's 200 frames, a key held past them, let go
    [after(190), press(KEY.S)], [after(40), release(KEY.S)],
    // the third game, started with F7, from the karma the second left; set to 99 and lost, a fifth
    // place, its name left empty (RETURN at once), and the table ended by an F key
    [on('title', 3, 20), press(KEY.F7)], [after(4), release(KEY.F7)],
    [on('area', 3, 30), () => { cheat = hold = 0x0099; playing = true; }],
    [on('game_over', 2), () => { playing = false; m.joy = 0x1F; }],
    [on('name', 2, 2), press(KEY.RETURN)], [after(8), release(KEY.RETURN)], ...tap(KEY.F3, 20),
    // practice again (F1), then the demo after 200 steps of the title, ended by fire
    [on('title', 4, 20), press(KEY.F1)], [after(8), release(KEY.F1)],
    [on('area', 4, 200), fire(true)], [after(8), fire(false)],
    [on('title', 5, 10), () => { done = true; }],
  ];
  // The keys and the stick change between two of the game's reads of them, never in the middle of
  // keyscan, keyscan_verify or controls_read ($3A17-$3AEB): a key let go between keyscan's scan and
  // its check the other way round leaves its line in $3A81 with no key found, where the port's
  // keyscan, which runs whole, sees the key or none. Such a frame's changes wait for the next.
  const onFrame = (f, mm) => {
    if (mm.cpu.pc >= 0x3A17 && mm.cpu.pc < 0x3AEC) return;
    while (step < STEPS.length && STEPS[step][0]()) { STEPS[step][1](); last = mm.frames; step++; }
    if (playing) bot(mm);
    if (process.env.SW_DEBUG && f % 100 === 0) console.log("frame", f, mm.frames, "step", step, "last", last);
  };
  const onPass = (n, mm, l) => {
    if (cheat) {
      for (const M of [mm.ram, l.P.M]) { M[0xCB] = 0; M[0xCA] = cheat >> 8; M[0xC9] = cheat & 255; M[0x2714] = 1; }
      note('karma ' + cheat.toString(16) + ', health 1');
      cheat = 0;
    }
    if (hold && (seen.game_over || []).length < 2) for (const M of [mm.ram, l.P.M]) { M[0xCB] = 0; M[0xCA] = hold >> 8; M[0xC9] = hold & 255; }
    if (done || mm.frames > LIMIT) l.stopped = true;
  };
  const onPort = (p, mm) => {
    m = mm; P = p;
    for (const name of GROUP) {
      const f = P[name];
      if (typeof f !== 'function') continue;
      P[name] = f.constructor.name === 'GeneratorFunction'
        ? function* (...a) { calls[name] = (calls[name] || 0) + 1; return yield* f.apply(this, a); }
        : function (...a) { calls[name] = (calls[name] || 0) + 1; return f.apply(this, a); };
    }
    for (const [a, name] of Object.entries(HOOKS)) {
      const prev = mm.hooks[a];
      mm.hooks[a] = c => {
        if (!c.lookahead) note(name, name === 'game_over' || name === 'hiscore' ? ' (karma ' + karma() + ', $DE ' + mm.ram[0xDE] + ')' :
          name === 'area' ? ' (area ' + mm.ram[0xAC] + ', karma ' + karma() + ', $DC ' + mm.ram[0xDC] + ')' : '');
        return prev ? prev(c) : false;
      };
    }
  };
  const out = run({ state: 'cold', passes: 1e6, seed, onPort, onFrame, onPass, maxFrames: 1500 });
  return Object.assign(out, { events, calls, step, steps: STEPS.length, done });
}

if (require.main === module) {
  const seed = +(process.argv[2] || 2);
  const r = session(seed, true);
  // the table as the session left it, the names in the font's letters
  const font = c => (c === 0 ? ' ' : c >= 1 && c <= 10 ? String(c - 1) : c === 0x10 ? '?' : String.fromCharCode(0x2F + c));
  for (let k = 0; k < 5; k++) {
    const a = 0x3D05 + 12 * k, M = r.m.ram;
    console.log('  ' + (k + 1) + ' ' + Array.from(M.subarray(a + 3, a + 12), font).join('') + ' ' +
      [M[a], M[a + 1], M[a + 2]].map(v => v.toString(16).padStart(2, '0')).join(''));
  }
  const missed = GROUP.filter(n => !r.calls[n]);
  console.log('  steps done: ' + r.step + '/' + r.steps + '; routines of the group not reached: ' + (missed.join(', ') || 'none'));
  console.log('cold, seed ' + seed + ': ' + describe(r.res).split('\n').join('\n  '));
  process.exitCode = r.res.ok && r.done ? 0 : 1;
}

module.exports = { session };
