'use strict';
// The Play tab as it is published, on a clean checkout: the page's own blocks (the port, the page's
// machine and its pacing) run in node, beside the disk's own two programs on the kit's C64
// (port/test/lib.js), started from the parts' listings.
// - The title program's port in lockstep with it (port/test/front.js): the bars and the tune, the
//   credits and the controls page, the glove for one player and two, and the jump to the game; and
//   the game's on the machine as that jump leaves it.
// - The game's port in lockstep with the game (port/test/lockstep.js): games for one and two, and
//   sessions that force what random play seldom reaches (things to pick up, special powers and
//   poison, potions, monsters by the dozen, deaths, the idle timer, each level file, treasure rooms
//   and mazes that wrap). At every checkpoint, several to a pass, all of RAM but the stack and
//   the work bytes named there, colour RAM and the registers written to the video chip and the SID
//   are the same.
// - The music player on tunes made at random (port/test/routines.js), for the commands no tune uses.
// - The memory the page carries, the code left out, plays as the whole memory does.
// - The page keeps the C64's pace, given the same random numbers and the same sticks.
// - The page draws the C64's picture: every pixel, on nearly every frame of the title program, and
//   on those of play where both stand at the same moment.
// - The page alone: played from the title with the hero selection gone back to and mazes picked,
//   it never throws, and each maze picked is the one that starts, with the players' health kept.
// - play.html is what port/scripts/build-play.js makes of the port, and port/src/names.js what the
//   parts' symbols.json give.
//   node games/c64/gauntlet/test_play.js [frames a session, default 800]
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const g = game(__dirname);
globalThis.window = globalThis;                    // the page's scripts hand over on window
g.lib('c64', 'sid');
const PAGE = 'play.html', page = g.read(PAGE);
const blocks = [...page.matchAll(/^\/\* (port\/\S+\.js) \*\/$/gm)].map(m => m[1]);
const GIVES = { 'port/src/core.js': 'GauntletPort', 'port/src/names.js': 'GauntletNames', 'port/src/g-music.js': 'GauntletMusic', 'port/src/front.js': 'GauntletFront', 'port/page/runtime.js': 'GauntletPage' };
for (const b of Object.keys(GIVES)) if (!blocks.includes(b)) { console.log('FAIL: play.html has no ' + b); process.exit(1); }
for (const b of blocks) g.run(PAGE, b, GIVES[b] || 'GauntletGroups');
const { GauntletPort, GauntletFront, GauntletPage, C64 } = globalThis;
const cost = JSON.parse(/^window\.GAUNTLET_COST = (.*);$/m.exec(page)[1]);
const data = JSON.parse(/<script type="application\/json" id="gauntlet-data">([^<]*)<\/script>/.exec(page)[1]);
const lib = require('./port/test/lib.js'), front = require('./port/test/front.js');
const { run } = require('./port/test/lockstep.js');
const { describe } = require(path.join(ROOT, 'kit/c64/lockstep.js'));
const { N, FRAME } = lib, FRAMES = +(process.argv[2] || 800);
let fails = 0;
const only = process.env.ONLY, T0 = Date.now(), took = () => ' (' + ((Date.now() - T0) / 1000).toFixed(0) + ' s)';
const check = (ok, what) => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + what + took()); };

// ---- built from the port
{
  const built = fs.readFileSync(path.join(__dirname, 'port/src/names.js'), 'utf8') === require('./port/scripts/names.js').make();
  check(built, 'port/src/names.js holds the names the parts\' symbols.json give');
  const texts = blocks.every(b => page.includes('/* ' + b + ' */\n' + fs.readFileSync(path.join(__dirname, b), 'utf8').replace(/<\/script/gi, '<\\/script')));
  const srcs = fs.readdirSync(path.join(__dirname, 'port/src')).every(f => blocks.includes('port/src/' + f));
  const same = JSON.stringify(require('./port/scripts/pack-data.js').pack().data) === JSON.stringify(data);
  check(texts && srcs && same, 'play.html carries the port as it is in port/, and the data its packer gives');
}

// ---- in lockstep with the disk's programs
if (!only) {
  let looks = 0, ok = true, last = null;
  for (const seed of [0, 1, 2, 3]) {
    const want = front.wants(seed), out = last = front.run({ seed, want, port: GauntletFront });
    looks += out.checked;
    const right = out.m.ram[N.selected_heroes] === want.one && (want.players === 1 || out.m.ram[N.selected_heroes + 1] === want.two);
    if (!out.res.ok || !right) { ok = false; console.log('  title ' + seed + ': ' + describe(out.res) + (out.off ? JSON.stringify(out.off).slice(0, 400) : '')); }
  }
  check(ok, 'the title and the hero selection in step with their code in 4 sessions, ' + looks + ' comparisons');
  const on = run({ kind: 'two', seed: 1, frames: last.m.frames + FRAMES, port: GauntletPort, after: last.m });
  check(on.res.ok && on.passes > 0, 'and the game from the machine as they leave it, ' + on.passes + ' passes');
}
if (!only) {
  let passes = 0, looks = 0, n = 0, ok = true;
  for (const kind of ['one', 'two', 'shy', 'things', 'powers', 'magic', 'fight', 'dying', 'idle', 'levels', 'rooms', 'wraps']) {
    n++;
    const { res, checked, off, passes: p } = run({ kind, seed: 1, frames: FRAMES, port: GauntletPort });
    passes += p; looks += checked;
    if (!res.ok) { ok = false; console.log('  ' + kind + ': ' + describe(res) + (off ? JSON.stringify(off).slice(0, 400) : '')); }
  }
  check(ok && looks > 1000, n + ' sessions of ' + FRAMES + ' frames in step with the game\'s code, ' + looks + ' comparisons, ' + passes + ' passes of play');
}
if (!only) {
  let out = '', ok = true;
  try { out = execFileSync(process.execPath, [path.join(__dirname, 'port/test/routines.js'), '40'], { encoding: 'utf8' }); } catch (e) { ok = false; out = e.stdout || e.message; }
  check(ok, 'the music player on tunes made at random: ' + (out.match(/\d+ frames/g) || []).join(' and ') + (ok ? '' : '\n' + out));
}

// ---- the page beside the C64
const KEYN = Object.fromEntries(Object.entries(lib.KEY).map(([k, v]) => [v, k]));
const view = rt => ({ M: rt.M, keys: { add: k => rt.input.keys.add(KEYN[k]), clear: () => rt.input.keys.clear() }, get joy() { return rt.input.joy; }, set joy(x) { rt.input.joy = x; }, get joy1() { return rt.input.joy1; }, set joy1(x) { rt.input.joy1 = x; } });
{
  // the whole memory in the place of the blanked: the same page, with nothing missing
  const { ram, files } = lib.frontMemory(), b64 = a => Buffer.from(a).toString('base64');
  const whole = Object.assign({}, data, { front: Object.assign({}, data.front, { ram: b64(ram) }), game: b64(lib.memory()), files: files.map(f => b64(f || [])) });
  const code = {};
  for (const part of ['front', 'game']) { code[part] = new Uint8Array(65536); for (const r of g.json('parts/' + part + '/listing.json').records) if (r.t === 'code') code[part].fill(1, r.a, r.a + r.b.length); }
  let first = null;
  for (const [heroes, kind, file] of [[null, 'two', 9], [[0, 1], 'two', 1], [[2, 3], 'two', 121]]) {
    const rts = [data, whole].map(d => GauntletPage.create({ data: d, cost, game: heroes || undefined })), plays = rts.map(() => lib.player(kind, 5));
    const steer = rts.map(() => front.player({ wait: 20, players: 2, one: 3, two: 0 }, 1)), views = rts.map(view);
    for (let f = 0; f < 1500 && !first; f++) {
      rts.forEach((rt, i) => { const v = views[i]; if (rt.stage === 'front') { front.look(v, rt); steer[i](v); } else plays[i](v); if (f === 0) rt.goto(file); rt.runFrame(); });
      const [a, b] = rts, c = code[a.stage];
      if (a.stage !== b.stage) first = 'the title ends apart';
      for (let x = 2; x < 65536 && !first; x++) if (a.M[x] !== b.M[x] && !c[x] && (x < 0x100 || x > 0x1FF)) first = kind + ', frame ' + f + ', $' + x.toString(16);
    }
    if (rts[0].stage !== 'game') first = first || 'the title never ended';
  }
  check(!first, 'the memory the page carries plays as the whole memory does' + (first ? ': ' + first : ''));
}
const pace = (kind, seed, frames, each) => {       // the page and the C64 on the same sticks and numbers
  const heroes = [seed & 3, (seed + 1) & 3], m = lib.boot({ heroes, random: seed * 5 + 1 });
  let drawn = 0, theirs = 0, ours = 0, apart = 0;
  const rt = GauntletPage.create({ data, cost, game: heroes, random: () => lib.series(m.random, drawn++) });
  m.onPass = () => { theirs++; return false; };
  const f0 = rt.GAME.shots_fire; rt.GAME.shots_fire = () => { ours++; return f0(); };
  const a = lib.player(kind, seed), b = lib.player(kind, seed), va = lib.view(m), vb = view(rt), rec = m.screen();
  for (let f = 1; f <= frames; f++) {
    a(va); b(vb);
    const F = rec.frame(), H = rt.runFrame();
    apart = Math.max(apart, Math.abs(theirs - ours));
    if (each) each(F, H, f);
  }
  return { theirs, ours, apart };
};
{
  let looked = 0, same = 0;
  // the moments both share: what the maze is drawn from, the sprites and the panel
  const moment = F => { const M = F.mem; return Buffer.concat([Buffer.from(M.subarray(0x2000, 0x4800)), Buffer.from([N.map_x, N.map_y, N.scroll_fine_x, N.scroll_fine_y, N.screen_front, N.font_select, N.redraw_due].map(x => M[x])), Buffer.from(M.subarray(N.sprite_x, N.sprite_x + 6)), Buffer.from(M.subarray(N.sprite_y, N.sprite_y + 6))]); };
  const all = [['one', 3], ['two', 4]].map(([kind, seed]) => pace(kind, seed, 1500, (F, H, f) => {
    if (f % 5 || !F || !H || Buffer.compare(moment(F), moment(H))) return;
    looked++;
    if (Buffer.compare(Buffer.from(C64.renderFrame(F).px), Buffer.from(C64.renderFrame(H).px)) === 0) same++;
  }));
  check(all.every(p => p.theirs > 250 && p.apart <= 6), 'the pace: ' + all.map(p => p.ours + ' passes on the page and ' + p.theirs + ' on the C64').join(', ') + ', at most ' + Math.max(...all.map(p => p.apart)) + ' apart');
  check(looked > 150 && same > looked * 0.95, 'the picture in play: ' + same + ' of ' + looked + ' frames at the same moment the same in every pixel');
}
{
  // the title program, frame by frame
  const { ram, files, vic } = lib.frontMemory(), m = new lib.Machine({ ram, vic, pc: 0x2800, passAt: 0x3837, dma: true, cia: true });
  m.cpu.pdata = 0x36;
  Object.assign(m.hooks, front.hooks(files));
  let ended = false;
  // a stop where the game would start
  m.hooks[0x34E2] = () => { ended = true; m.ram.set([0x4C, 0x00, 0x80], 0x8000); return false; };
  const rt = GauntletPage.create({ data, cost }), want = { wait: 60, players: 2, one: 1, two: 2, key: 1 };
  const a = front.player(want, 4), b = front.player(want, 4), va = lib.view(m), vb = view(rt), rec = m.screen(), ours = [], theirs = [];
  let looked = 0, same = 0, end = 0;
  for (let f = 1; f < 1400 && !ended; f++) {
    front.look(va, { M: m.ram, vic: m.vic }); front.look(vb, rt);
    a(va); b(vb);
    theirs.push(Buffer.from(C64.renderFrame(rec.frame()).px)); ours.push(Buffer.from(C64.renderFrame(rt.runFrame()).px));
    end = f;
  }
  for (let i = 4; i < end - 4; i++) { looked++; if ([0, 1, -1, 2, -2, 3, -3].some(d => Buffer.compare(theirs[i], ours[i + d]) === 0)) same++; }
  check(ended && same > looked * 0.9, 'the title\'s picture: ' + same + ' of ' + looked + ' frames the same in every pixel, at most 3 frames apart');
}

// ---- the page alone, from the title, with the glove gone back to and mazes picked
{
  const rt = GauntletPage.create({ data, cost }), v = view(rt), play = lib.player('two', 11), N1 = N.health_hi;
  let err = null, f = 0, ahead = 0, notes = 0, back = 0, picks = 0;
  const wrong = [], bcd = x => 10 * (x >> 4) + (x & 15);
  let steer = front.player({ wait: 15, players: 2, one: 2, two: 1 }, 3), health = null, asked = 0, left = 0;
  const list = [5, 2, 7, 8, 40, 118, 3, 117, 128, 64, 1];
  rt.onSid((r, x) => { if (r % 7 === 4 && x & 1) notes++; });
  try {
    for (; f < 12000 && (picks < list.length || back < 1); f++) {
      if (rt.stage === 'front') { front.look(v, rt); steer(v); } else {
        play(v);
        if (asked && !rt.wanted && rt.M[N.level_file] === asked && rt.M[N.pass_count] > 0) {
          if (health !== null && Math.abs(health - bcd(rt.M[N1])) > 3) wrong.push(asked + ': health');
          asked = 0; left = 120; picks++;
          if (picks === 6) { rt.heroes(); back++; steer = front.player({ wait: 15, players: 2, one: 0, two: 3 }, 5); health = null; left = 0; }
        } else if (asked && ++left > 1500) { wrong.push(asked + ': level file ' + rt.M[N.level_file]); asked = 0; left = 0; picks++; }
        else if (!asked && picks < list.length && !rt.GAME.waiting && rt.M[N.player_state] === 1 && --left <= 0) { asked = list[picks]; health = bcd(rt.M[N1]); left = 0; rt.goto(asked); }
      }
      rt.runFrame(); ahead = Math.max(ahead, rt.t / FRAME - rt.shown - 1);
    }
  } catch (e) { err = e; }
  check(!err && !wrong.length && picks === list.length && back === 1 && ahead < 38, 'the page alone for ' + f + ' frames: ' + (err ? err.stack : 'nothing thrown, the clock at most ' + ahead.toFixed(1) + ' frames ahead, ' + picks + ' mazes picked and the heroes chosen twice') + (wrong.length ? '; wrong: ' + wrong.join(', ') : '') + ', ' + notes + ' sounds started');
}
console.log(fails ? 'FAIL: ' + fails : 'ok');
process.exitCode = fails ? 1 : 0;
