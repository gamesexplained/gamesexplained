'use strict';
// The demonstrations on How it works, Controls, Discoveries, and Graphics (port/page/stage.js and rules.js),
// in node, on the pages' own copies of the port, which ./test_play.js holds to the game's code:
// - rules.js, the tables' and pictures' rules, against the port: every blow's grade for each pose, distance
//   and facing; the computer's answers and attacks for every rank and each of the 255 random numbers; the
//   four backdrops, byte for byte;
// - blow_in_reach, which lets a fighter block and the computer answer, never sees the back kick at a distance
//   where it lands, and sees a forward blow at nearly all of them (Discoveries);
// - the stage: each forward blow, thrown from every distance, scores what the ring's floor shows; back and fire held 7 passes does nothing, 8 to 27 turn
//   the fighter round, 28 kick (Controls); the bull falls to the low punch and to it alone; the judge has a
//   place over his picture on each backdrop;
// - a direction the reader holds is the fighter's stick, whatever move the demonstration had begun (Controls);
// - the judge's count gives the three bouts on Discoveries to the fighter with fewer points;
// - port/test/tactics.js's figures, as the page prints them; port/page/state.js is what its script writes.
//   node games/c64/way-of-the-exploding-fist/test_stage.js
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const g = game(__dirname);
globalThis.window = globalThis;
g.lib('c64', 'sid', 'collide');
const PAGE = 'mechanics.html', page = g.read(PAGE);
const GIVES = { 'port/src/core.js': 'FistPort', 'port/src/names.js': 'FistNames', 'port/page/runtime.js': 'FistPage', 'port/page/state.js': 'FIST_STATE', 'port/page/stage.js': 'FistStage', 'port/page/rules.js': 'FIST' };
for (const b of [...page.matchAll(/^\/\* (port\/\S+\.js) \*\/$/gm)].map(m => m[1])) if (!/ui\.js$/.test(b)) g.run(PAGE, b, GIVES[b] || 'FistGroups');
const { FistPort, FistNames: N, FistStage, FIST } = globalThis;
const lib = require('./port/test/lib.js'), ram = Uint8Array.from(Buffer.from(lib.boot().save().ram, 'base64'));
let fails = 0;
const check = (ok, what) => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + what); };
const none = () => 0, BLOWS = [6, 7, 0x0A, 0x0B, 0x0C, 0x0D, 0x0E, 0x0F, 0x10, 0x11, 0x18];
const bare = () => { const M = Uint8Array.from(ram), P = FistPort.makePort(M, { read: none, write: none, vicRead: none, vicWrite: none, sidRead: none, sidWrite: none, colourRead: none, colourWrite: none, ciaRead: () => 0xFF, ciaWrite: none, cia2Read: none, cia2Write: none }); return { M, P }; };

{ // the grades, and what the block sees
  const { M, P } = bare(); P.blow_reaction = none;
  let n = 0, bad = 0; const land = {}, seen = {};
  for (const m of BLOWS) for (const fa of [0, 1]) for (const fd of [0, 1]) for (let f = 0; f < 59; f++) for (let d = -45; d <= 45; d++) {
    M[N.fighter_move] = m; M[N.fighter_facing] = fa; M[N.fighter_facing_f1] = fd; M[N.fighter_x] = 0x50; M[N.fighter_x_f1] = 0x50 + d; M[N.fighter_frame_f1] = f; M[N.blow_value] = 0;
    M[N.opponent] = 1; P.fighter_grade_blow(0); n++;
    if (M[N.blow_value] !== FIST.grade(M, m, f, fa ? -d : d, fa === fd)) bad++;
    M[N.opponent] = 0;
    if (M[N.blow_value] && (fa !== fd || m === 0x0F)) { land[m] = (land[m] || 0) + 1; if (P.blow_in_reach(1)) seen[m] = (seen[m] || 0) + 1; }
  }
  check(!bad, n + ' blows graded as the port grades them');
  check(land[0x0F] > 800 && !seen[0x0F], 'the back kick lands at ' + land[0x0F] + ' places, and the block sees it at none of them');
  check([6, 7, 0x0B, 0x0C, 0x0D, 0x0E, 0x18].every(m => seen[m] > 0.9 * land[m]), 'the other blows it sees at nine in ten or more');
}
{ // a direction held while the demonstration is in a move of its own: at every frame of three of them
  let lost = 0, n = 0;
  for (const m of [0x0D, 0x0A, 8]) for (let late = 0; late < 60; late += 3) {
    const st = FistStage.create(ram, { backdrop: 3 }).boot(); st.place(1, 0x84); st.act(0, m);
    for (let i = 0; i < late; i++) st.frame();
    st.held[0] = 2; for (let i = 0; i < 120; i++) st.frame();
    n++; if (st.move(0) !== 4) lost++;
    st.held[0] = 0; for (let i = 0; i < 40; i++) st.frame();
    if (st.move(0) !== 1) lost++;
  }
  check(!lost, 'down held from ' + n + ' moments of a move under way crouches, and let go he stands');
}
{ // the computer
  const { M, P } = bare(); let n = 0, bad = 0;
  const name = x => (M[N.ai_plan + x] === 5 && M[N.move_request + x] === 4 ? 'plan5' : M[N.move_request + x] === 0x12 ? 'turn' : M[N.move_request + x] ? 'move ' + M[N.move_request + x] : 'none');
  M[N.opponent] = 0; M[N.fighter_facing_f1] = 1; M[N.anim_reverse] = 0;
  for (let L = 0; L <= 11; L++) {
    M[N.fighter_level_f1] = L;
    for (const b of BLOWS.filter(m => m !== 0x0F && m !== 0x10)) {
      const got = {};
      for (let s = 1; s < 256; s++) {
        P.ai_level_setup(1); M[N.ai_react_timer + 1] = 1; M[N.random_state] = s; M[N.fighter_facing] = 0; M[N.fighter_x] = 0x40; M[N.fighter_x_f1] = 0x4C; M[N.fighter_move] = b; M[N.fighter_move + 1] = 1; M[N.move_request + 1] = 0;
        let counter = false; const c = P.ai_choose_attack; P.ai_choose_attack = () => { counter = true; }; P.ai_threat_in_range(1); P.ai_choose_attack = c;
        const m = M[N.move_request + 1], k = counter ? 'counter' : M[N.ai_plan + 1] ? 'plan ' + M[N.ai_plan + 1] : m === M[N.move_block_answer + b] ? 'block ' + m : 'move ' + m;
        got[k] = (got[k] || 0) + 1;
      }
      n++; const want = FIST.aiAnswer(M, L, b); if (JSON.stringify(Object.entries(got).sort()) !== JSON.stringify(Object.entries(want).sort())) bad++;
    }
    for (const same of [false, true]) for (const opp of [1, 4, 0x13, 0x14]) for (let d = same ? -33 : -43; d <= (same ? 30 : 20); d += 3) {
      const got = {};
      for (let s = 1; s < 256; s++) { P.ai_level_setup(1); M[N.random_state] = s; M[N.fighter_facing] = same ? 1 : 0; M[N.fighter_move] = opp; M[N.fighter_distance] = d & 255; M[N.move_request + 1] = 0; P.ai_choose_attack(1); const k = name(1); got[k] = (got[k] || 0) + 1; }
      n++; if (JSON.stringify(Object.entries(got).sort()) !== JSON.stringify(Object.entries(FIST.aiAttack(M, L, d, same, opp)).sort())) bad++;
    }
  }
  check(!bad, n + ' tables of the computer\'s odds as the port gives them' + (bad ? ', but for ' + bad : ''));
}
{ // the backdrops
  let bad = 0;
  for (let i = 0; i < 4; i++) {
    const st = FistStage.create(ram, { backdrop: i }).boot(), m = new Uint8Array(65536); for (let k = 0; k < 3; k++) st.frame();
    FIST.unpackBitmap(ram, i, m); FIST.unpackColour(ram, i, m);
    for (let a = 0xE640; a < 0xF540; a++) if (m[a] !== st.M[a]) bad++;
    for (let a = 0xCCC8; a < 0xCEA8; a++) if (m[a] !== st.M[a]) bad++;
    st.P.show_judge_decision(1); const v = st.rt.vic, x = v[12] + (v[16] & 64 ? 256 : 0);
    if (x < 60 || x > 330) bad += 1000;             // off his picture, or off the screen
  }
  check(!bad, 'the four backdrops as the game unpacks them, and the judge\'s arm on the screen before each');
}
{ // the stage
  const st = FistStage.create(ram, { backdrop: 2, each: s => { if (!s.busy(0)) { s.place(0, 0x40); } s.place(1, s.at || 0x84); } }).boot();
  let bad = [], shots = 0;
  for (const m of BLOWS.filter(m => m !== 0x0F && m !== 0x10)) for (let d = 2; d <= 32; d += m === 0x0E ? 1 : 3) {
    while (st.busy(0) || st.busy(1)) st.frame();
    st.at = 0x40 + d; st.frame(); st.M[N.blow_value] = 0; shots++;
    const from = st.exchanges; st.act(0, m); for (let i = 0; i < 260 && st.exchanges === from && (i < 3 || st.busy(0) || st.down(1)); i++) st.frame();
    if ((st.exchanges === from ? 0 : st.last.value[0]) !== FIST.gradeFrom(ram, m, 0, d, false)) bad.push(m.toString(16) + ' at ' + d);
  }
  check(!bad.length, shots + ' forward blows thrown from 2 to 32 units away score what the ring\'s floor says' + (bad.length ? ', but for ' + bad : ''));
  st.at = 0x84;
  const turn = n => { while (st.busy(0)) st.frame(); st.face(0, 0); st.free = [true]; let k = 0, kick = false; const go = st.o.each; st.o.each = s => { go(s); s.stick[0] = k < n ? s.bits(0, 0x12) : 0x1F; };
    const p0 = st.passes; while (st.passes - p0 < 90) { k = st.passes - p0; st.frame(); if (st.move(0) === 0x15) kick = true; } st.o.each = go; st.free = null; return kick ? 'kick' : st.faces(0) ? 'turned' : 'nothing'; };
  const r = [4, 6, 10, 18, 25, 31, 45].map(turn).join(' ');
  check(r === 'nothing nothing turned turned turned kick kick', 'back and fire: ' + r);
  const bull = m => { const b = FistStage.create(ram, { flow: 'bull', backdrop: 3, each: s => { const d = s.M[N.fighter_x_f1] - s.M[N.fighter_x]; s.hold(0, m === 7 ? (d <= 28 && d > 0 ? 7 : 4) : d <= 40 && d > 0 ? m : 1); } }).boot(); let i = 0; while (!b.last && i++ < 900) b.frame(); return b.last && b.last.felled; };
  const fell = BLOWS.filter(bull).map(m => m.toString(16)).join();
  check(fell === '7', 'the bull falls to the low punch and to nothing else: ' + fell);
}
{ // the judge's count
  const { M, P } = bare(); let ok = true;
  for (const [win, blows] of [[1, [[1, 0x0B, 1], [0, 6, 2], [1, 7, 1]]], [0, [[0, 0x0D, 1], [0, 7, 1], [1, 0x0E, 2]]], [0, [[1, 0x0E, 2], [0, 6, 2], [1, 0x0B, 1], [0, 0x0A, 1]]]]) {
    M[N.bout_points] = M[N.bout_points_f1] = M[N.blow_value] = 0; const own = [0, 0], half = [0, 0];
    for (const [x, m, v] of blows) { M[N.blow_value + x] = v; M[N.scoring_move] = m; P.bout_points_add(x); own[x] += M[N.move_points + m] * v / 2; half[x] += v; }
    const judge = M[N.bout_points] > M[N.bout_points_f1] ? 0 : 1; if (half[0] !== half[1] || judge !== win || own[win] >= own[1 - win]) ok = false;
  }
  check(ok, 'three bouts level on halves go to the fighter with fewer points');
}
{
  const { run, TOLD } = require('./port/test/tactics.js'), d = g.read('discoveries.html');
  check(d.includes('LOW = [' + TOLD.low.join(', ') + ']') && d.includes('BACK = [' + TOLD.back.join(', ') + ']'), 'Discoveries prints the tactics\' figures');
  const got = [['low', 6], ['low', 10], ['back', 10], ['back', 5]].map(([k, L]) => [k, L, Math.round(100 * run(k, L, 400, 99).won / 400), TOLD[k][L]]);
  check(got.every(q => Math.abs(q[2] - q[3]) <= 8), 'and they hold with other random numbers: ' + got.map(q => q[0] + ' ' + q[1] + ': ' + q[2] + ' (' + q[3] + ')').join(', '));
  try { execFileSync(process.execPath, [path.join(__dirname, 'port/scripts/state.js'), '--check']); check(true, 'port/page/state.js is as its script writes it'); } catch (e) { check(false, 'port/page/state.js is out of date'); }
}
console.log(fails ? 'FAIL: ' + fails : 'ok');
process.exitCode = fails ? 1 : 0;
