#!/usr/bin/env node
// The How it works tab's widgets and tables against the game's own code and bytes, on the listing in
// the kit's 6502:
// - swRebirth against karma_rebirth ($3CC7) for every karma from 0 to 999, and 300 more of up to six
//   digits;
// - swBar against health_bar ($5FE4) for every health 0-255, Usagi's bar and another figure's;
//   swHurt against cmd_hurt ($4F8C) for every health and damage; swMeal against health_regain
//   ($53BC) for every health and random number;
// - swMessage against message_show ($605A): every message with 40 random sequences, the rows it
//   writes to the panel's screen, the window's rows ($E9), the playfield's line ($E8) and the
//   message's time ($EA);
// - the tables: SW_KARMA lists every karma command the figures' scripts can reach and no other;
//   SW_SAYS who can say each message; SW_STROKES Usagi's three strokes, each where the swing goes when
//   fire is let go; SW_FIFTY, the quickest 50 karma, adds up to 53 (test_fifty.js plays it).
// - what a fallen figure leaves: which kinds' scripts end at the ryo on the ground ($779E).
//   node games/c64/samurai-warrior/test_how.js
'use strict';
const path = require('path');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const { ARGS } = require('./port/test/scripts-figures.js');
const g = game(__dirname);
g.lib('cpu6502');
const { CPU } = C64Cpu;
const R = g.run('how-it-works.html', 'sw-rules', 'swRebirth', 'swBar', 'swHurt', 'swMeal', 'swMessage');
const D = g.run('how-it-works.html', 'sw-data', 'SW_KARMA', 'SW_SAYS', 'SW_STROKES', 'SW_FIFTY', 'SW_NAMES');
const L = g.listing();
let bad = 0;
const fail = (...w) => { if (bad++ < 20) console.log('FAIL', ...w); };
const hex = n => '$' + n.toString(16).toUpperCase().padStart(4, '0');
let seed = 1988;
const rnd = n => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) % n; };
function machine(hooks) {
  const m = L.ram.slice(), colour = new Uint8Array(0x400);
  const io = {
    read(a) { if (a >= 0xD800 && a < 0xDC00) return colour[a - 0xD800]; throw new Error('read of ' + hex(a)); },
    write(a, v) { if (a >= 0xD800 && a < 0xDC00) { colour[a - 0xD800] = v & 15; return; } throw new Error('write of ' + hex(a)); },
  };
  const cpu = new CPU(m, { port: { dir: 0x2F, data: 0x35 }, io });
  return { m, colour, call: (at, regs) => cpu.call(at, Object.assign({ a: 0, x: 0, y: 0, d: 0 }, regs), { maxSteps: 1e6, hooks }) };
}
const bcd = v => parseInt(String(v), 16);

// karma_rebirth
let cases = 0;
const karmas = [...Array(1000).keys()];
for (let i = 0; i < 300; i++) karmas.push(rnd(1000000));
for (const v of karmas) {
  const d = String(v).padStart(6, '0'), k = [bcd(d.slice(4)), bcd(d.slice(2, 4)), bcd(d.slice(0, 2))];
  const t = machine();
  t.m[0xC9] = k[0]; t.m[0xCA] = k[1]; t.m[0xCB] = k[2];
  const c = new CPU(t.m, { port: 0x35 });
  c.call(0x3CC7, { a: 0, x: 0, y: 0, d: 0 });
  const r = R.swRebirth(L.ram, k);
  if (c.a !== r.area || t.m[0xC9] !== r.karma || t.m[0xCA] || t.m[0xCB] || c.y !== r.band) fail(`karma ${v}: the game starts area ${c.a} with ${t.m[0xC9].toString(16)} (band ${c.y}), the page area ${r.area} with ${r.karma.toString(16)} (band ${r.band})`);
  cases++;
}

// health_bar, cmd_hurt, health_regain
for (const usagi of [true, false]) {
  for (let h = 0; h < 256; h++) {
    const t = machine();
    t.m[0x62 + 1] = usagi ? 0x80 : 0; t.m[0x2714 + 1] = h;
    t.call(0x5FE4, { x: 1 });
    const at = usagi ? 0x3C9 : 0x3D6, want = R.swBar(h, usagi);
    for (let y = 0; y < 10; y++) if (t.colour[at + y] !== want[y]) { fail(`health_bar ${usagi ? 'Usagi' : 'figure'} ${h}: block ${y} the game ${t.colour[at + y]}, the page ${want[y]}`); break; }
    cases++;
  }
}
const SCRIPT = 0x0340;   // a script record of cmd_hurt with its damage byte, in a free part of memory
for (let h = 0; h < 256; h++) for (let dmg = 0; dmg < 256; dmg += (dmg < 16 ? 1 : 17)) {
  const t = machine();
  t.m[0x43] = 1; t.m[0x62 + 1] = 0; t.m[0x2714 + 1] = h; t.m[0x26DC + 1] = dmg;
  t.m[SCRIPT] = 0x69; t.m[SCRIPT + 1] = dmg === 0x7F ? 0x7E : dmg; t.m[SCRIPT + 2] = 0; t.m[SCRIPT + 3] = 0;
  t.m[0x3F] = SCRIPT & 255; t.m[0x40] = SCRIPT >> 8;
  const d = t.m[SCRIPT + 1];
  t.call(0x4F8C, { x: 1, y: 1 });
  const want = R.swHurt(h, d);
  if (t.m[0x2714 + 1] !== want) fail(`cmd_hurt health ${h} damage ${d}: the game ${t.m[0x2714 + 1]}, the page ${want}`);
  cases++;
}
for (let h = 0; h < 256; h++) for (let r = 0; r < 4; r++) {
  const t = machine({ 0x3A03: c => { c.a = (rnd(64) << 2) | r; c.rts(); } });
  t.m[0x43] = 0; t.m[0x62] = 0x80; t.m[0x2714] = h;
  t.call(0x53BC, { x: 0 });
  if (t.m[0x2714] !== R.swMeal(h, r)) fail(`health_regain ${h} with ${r}: the game ${t.m[0x2714]}, the page ${R.swMeal(h, r)}`);
  cases++;
}

// message_show
let rowsMax = 0;
for (let n = 0; n < 42; n++) for (let k = 0; k < 40; k++) {
  const bits = [...Array(64)].map(() => rnd(2));
  let i = 0;
  const t = machine({ 0x3A03: c => { c.a = (rnd(128) << 1) | bits[i++ % 64]; c.rts(); } });
  t.m.fill(0, 0x2400, 0x27E8);
  t.m[0xEA] = 0; t.m[0x6117] = 0;
  t.call(0x605A, { a: n | 0x80 });
  let j = 0;
  const m = R.swMessage(L.ram, n, () => bits[j++ % 64]);
  rowsMax = Math.max(rowsMax, m.rows.length);
  for (let r = 0; r < 6; r++) {
    const want = m.rows[r] || new Array(40).fill(0), row = t.m.subarray(0x2450 + 40 * r, 0x2478 + 40 * r);
    if (r >= m.window && t.m[0x2450 + 40 * r - 40] === undefined) break;
    if (r < m.window && want.join() !== Array.from(row).join()) { fail(`message ${n}, row ${r}: the game ${Array.from(row).join(' ')}, the page ${want.join(' ')}`); break; }
  }
  if (t.m[0xE9] !== m.window) fail(`message ${n}: the window takes ${t.m[0xE9]} rows, the page says ${m.window}`);
  if (t.m[0xE8] !== L.ram[0x610B + m.window] || t.m[0xEA] !== L.ram[0x6111 + m.window]) fail(`message ${n}: the line or the time differ`);
  cases++;
}

// the scripts: every record each type of figure can reach, from its first script and the actions
// its listening mask lets in (a listen command in its scripts widens the mask)
const M = L.ram, w = a => M[a & 0xFFFF] | M[(a + 1) & 0xFFFF] << 8, s8 = v => (v & 0x80 ? v - 256 : v);
const END = new Set([0x50, 0x51, 0x52, 0x55, 0x56, 0x59, 0x66]);
function reach(starts) {
  const seen = new Map(), todo = [...starts], controls = new Set(), tables = new Set();
  const step = a => {
    while (!seen.has(a)) {
      if (a < 0x6700 || a > 0x78E4) return;
      let b = M[a], p = a + 1;
      if (b & 0x80) { b &= 0x7F; p++; }
      if (b > 0x7D) return;
      const op = b < 0x50 ? 'pose' : b, n = b < 0x50 ? 1 : ARGS[b];
      seen.set(a, { op, p });
      if (op === 'pose') { a = p + 1; continue; }
      switch (op) {
        case 0x50: case 0x54: todo.push(w(p)); break;
        case 0x51: todo.push(p + s8(M[p])); break;
        case 0x52: tables.add(w(p + 2)); break;
        case 0x53: case 0x57: todo.push(w(p + 2)); break;
        case 0x58: case 0x7B: todo.push(p + 1 + s8(M[p + 1])); break;
        case 0x5C: todo.push(w(p + 3), w(p + 5)); break;
        case 0x62: case 0x65: case 0x69: case 0x70: case 0x74: todo.push(w(p + 1)); break;
        case 0x68: controls.add(w(p)); break;
      }
      if (END.has(op)) return;
      a = p + n;
    }
  };
  for (let k = 0; k < 4; k++) {
    while (todo.length) step(todo.pop());
    for (const c of controls) for (let e = 0; e < 32; e++) todo.push(w(c + 2 * e));
    for (const t of tables) for (let e = 0; e < 4; e++) todo.push(w(t + 2 * e));
  }
  return seen;
}
const byType = [];
for (let t = 0; t < 44; t++) {
  const acts = M[0x55BB + t] | M[0x55E7 + t] << 8;
  let mask = t ? M[0x5537 + t] : 0xFF, seen;
  for (;;) {
    const starts = [M[0x5563 + t] | M[0x558F + t] << 8];
    for (let e = 0; e < (t ? 8 : 18); e++) if (acts && (!t || (e < 2 ? mask & 8 : mask & 4))) starts.push(w(acts + 2 * e));
    seen = reach(starts);
    let m2 = mask;
    for (const r of seen.values()) if (r.op === 0x5D) m2 |= M[r.p];
    if (m2 === mask) break;
    mask = m2;
  }
  byType.push(seen);
}
const karmaAt = new Set();
for (const seen of byType) for (const [a, r] of seen) if (r.op === 0x6C || r.op === 0x6D) karmaAt.add(a);
const listed = new Set(D.SW_KARMA.map(r => r[3]));
for (const a of karmaAt) if (!listed.has(a)) fail(`the karma command at ${hex(a)} is not in SW_KARMA`);
for (const a of listed) if (!karmaAt.has(a)) fail(`SW_KARMA lists ${hex(a)}, which no figure's script reaches as a karma command`);
if (D.SW_KARMA.length !== 29 || karmaAt.size !== 29) fail(`the page says 29 karma commands: SW_KARMA has ${D.SW_KARMA.length}, the scripts ${karmaAt.size}`);
for (const [t, , , a] of D.SW_KARMA) {
  if (!byType[t].has(a)) {
    const owners = byType.map((s, k) => (s.has(a) ? k : -1)).filter(k => k >= 0);
    if (!owners.some(k => D.SW_NAMES[k] === D.SW_NAMES[t] || (t === 3 && [3, 4, 5, 8].includes(k)) || (t === 20 && k >= 20 && k <= 29) || (t === 12 && k >= 12 && k <= 18) || (t === 25 && k === 26) || (t === 30 && k === 31) || (t === 32 && k >= 32 && k <= 35)))
      fail(`SW_KARMA draws type ${t} beside ${hex(a)}, which only types ${owners.join(', ')} reach`);
  }
}
const says = [...Array(42)].map(() => new Set());
byType.forEach((seen, t) => { for (const r of seen.values()) if (r.op === 0x5E) for (let k = 0; k < 256; k++) says[(M[r.p] + (k & M[r.p + 1])) & 0x7F].add(t); });
for (let n = 0; n < 42; n++) {
  const want = [...says[n]].sort((a, b) => a - b).join(), page = D.SW_SAYS[n].join();
  if (want !== page) fail(`message ${n}: said by ${want}, the page says ${page}`);
}
// the swing ($689D): after its poses, fire_released ($51FC) sends it to the parry, the side cut and
// the overhead cut in turn; each stroke has its reach and its strike
const tests = [0x68A2, 0x68AB, 0x68B4];
D.SW_STROKES.forEach(([name, , at, reachAt, strikeAt], i) => {
  const c = tests[i];
  if (M[c] !== 0x53 || w(c + 1) !== 0x51FC || w(c + 3) !== at) fail(`${name}: the swing's test at ${hex(c)} does not go to ${hex(at)}`);
  if (M[reachAt] !== 0x5B || M[strikeAt] !== 0x5C || !byType[0].has(reachAt) || !byType[0].has(strikeAt)) fail(`${name}: no cmd_reach at ${hex(reachAt)} or cmd_strike at ${hex(strikeAt)} in Usagi's scripts`);
});
// the quickest 50: from the karma a new game starts with, each step a command that gives karma
{
  let k = M[0x3CFF] >> 4 || M[0x3CFF] & 15;
  for (const [, what, at, n] of D.SW_FIFTY) { if (M[at] !== 0x6C || !karmaAt.has(at)) fail(`the quickest 50, ${what}: ${hex(at)} gives no karma`); k += n * ((M[at + 1] >> 4) * 10 + (M[at + 1] & 15)); }
  if (k !== 53) fail(`the quickest 50 adds up to ${k}`);
}
// who leaves a ryo ($779E, whose stroke of event 17 is Usagi's): the scripts that a blow or a death
// starts go there always, at a random number ($775B), or only with the flag a gift sets (state $40)
{
  const go = a => M[a] === 0x50 ? w(a + 1) : 0;
  const always = { 'the lord': 0x6CC2, 'the demon': 0x6DBF, 'a monk': 0x75AA }, half = { 'samurai and guards': 0x72AF }, never = { 'a ninja': 0x6FFB, 'a hooded figure': 0x74B6, 'the innkeeper': 0x7689, 'a lizard': 0x7817 };
  for (const [n, a] of Object.entries(always)) if (go(a) !== 0x779E) fail(`${n} does not always leave a ryo`);
  for (const [n, a] of Object.entries(half)) if (go(a) !== 0x775B || M[0x775B] !== 0x65 || M[0x775C] !== 1 || w(0x775D) !== 0x779E) fail(`${n} do not leave a ryo half the time`);
  for (const [n, a] of Object.entries(never)) if (![0x775F, 0x777E, 0x7781].includes(go(a))) fail(`${n} can leave a ryo`);
  if (M[0x6C16] !== 0x70 || M[0x6C17] !== 0x40 || w(0x6C18) !== 0x779E || M[0x6BC7] !== 0x6F || M[0x6BC8] !== 0x40) fail('a peasant does not leave the ryo he was given');
  for (const [n, a] of [['the gambler', 0x6B73], ['a villager', 0x6B90]]) if (M[a] !== 0x6F || M[a + 1] !== 0x40) fail(`${n} does not start with a ryo`);
  if (M[0x77A8] !== 0x5C || M[0x77AB] !== 0x11) fail('the ryo on the ground does not give Usagi event 17');
}

// the events table (section 02), read from Usagi's two control tables: with the sword away, fire with
// up (draw) reaches cmd_call_near with event 5 and fire with down (bow) cmd_call_close with event 3;
// with it drawn, the strokes give event 0 (cuts) and 1 (the parry). And Usagi's health at the start
// of a game, as the fight section and its widget give it: game_setup's lda #$09.
{
  const page = g.read('how-it-works.html');
  const found = (table, stick, op) => { const out = new Set(); for (const a of reach([w(table + 2 * stick)]).keys()) if (M[a] === op) out.add(M[a + 1]); return out; };
  if (!found(0x6A67, 17, 0x63).has(5)) fail('drawing the sword does not call event 5 to every figure (cmd_call_near)');
  if (!found(0x6A67, 18, 0x64).has(3)) fail('a bow does not call event 3 to the figure ahead (cmd_call_close)');
  const strikes = new Set(); for (let st = 16; st < 32; st++) for (const a of reach([w(0x6AA7 + 2 * st)]).keys()) if (M[a] === 0x5C) strikes.add(M[a + 3]);
  if (!strikes.has(0) || !strikes.has(1)) fail('the strokes do not give events 0 and 1: ' + [...strikes]);
  for (const [ev, what] of [[5, 'cmd_call_near'], [3, 'cmd_call_close'], [0, 'cmd_strike'], [1, 'cmd_strike']])
    if (!page.includes('<td>' + ev + ', from <code>' + what + '</code></td>')) fail('the events table does not give event ' + ev + ' from ' + what);
  if (M[0x3C8D] !== 0xA9 || M[0x3C8E] !== 9 || M[0x3C8F] !== 0x8D || w(0x3C90) !== 0x2714) fail('game_setup does not set Usagi\'s health to 9 at $3C8D');
  if (!/Usagi starts each game with 9/.test(page) || !page.includes('>Start at 9<')) fail('the fight section does not start Usagi at 9');
}

if (bad) { console.log(`test_how: ${bad} failed`); process.exit(1); }
console.log(`ok - the How it works tab: ${cases} cases of karma_rebirth, health_bar, cmd_hurt, health_regain and message_show the same as the game's code (messages take up to ${rowsMax} rows); ${karmaAt.size} karma commands, who says each of the 42 messages, the three strokes; the quickest 50; who leaves a ryo; the events Usagi gives, read from the scripts and the code`);
