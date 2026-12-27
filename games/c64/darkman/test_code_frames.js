#!/usr/bin/env node
// Hold the Maps tab's sprites for objects whose first frame is set in code (DM_SPRITES in levels.html)
// against the game: for levels 2, 4 and 6, each such object's behaviour routine is called once on the
// kit's 6502, from memory built out of the part's listing.json and the object's starting values (the
// obj_init_ tables), with the contact test, the hurt and hit routines and the sound call stubbed so the
// player touches nothing. The pointer, colour and single-colour flag the slot ends with must be what
// the page draws. An object whose behaviour leaves the pointer as it was on its first call (the run
// gives two answers for two leftovers) is held against its second call instead.
//   node test_code_frames.js
const fs = require('fs'), path = require('path');
let ROOT = __dirname;
while (!fs.existsSync(path.join(ROOT, 'kit/cpu/cpu6502.js'))) ROOT = path.dirname(ROOT);
const { CPU } = require(path.join(ROOT, 'kit/cpu/cpu6502'));

function load(part) {
  const L = JSON.parse(fs.readFileSync(path.join(__dirname, 'parts', part, 'listing.json')));
  const m = new Uint8Array(65536), lab = {};
  for (const r of L.records) {
    (r.b || []).forEach((b, i) => { if (r.a + i < 65536) m[r.a + i] = b; });
    if (r.l) lab[r.l] = r.a;
  }
  return { m, lab };
}
const STUBS = {
  level2: { contact: 0x5507, rts: ['player_hurt', 'player_hit'] },
  level4: { contact: 'player_contact', rts: ['player_hurt'] },
  level6: { contact: 'player_contact', rts: ['player_hurt'] },
};
// `calls` calls of object k's behaviour in slot 3, with `left` in the slot's pointer beforehand.
function first(part, k, left, calls) {
  const { m, lab } = load(part), A = v => (typeof v === 'number' ? v : lab[v]);
  for (const s of STUBS[part].rts) m[lab[s]] = 0x60;
  const c = A(STUBS[part].contact); m[c] = 0xA9; m[c + 1] = 0; m[c + 2] = 0x60;  // LDA #0, RTS: no contact
  m[0xB0EE] = 0x60;                                                             // the sound call
  for (const l of Object.keys(lab)) {
    const t = l.startsWith('obj_init_') && lab['obj_' + l.slice(9)];
    if (t !== undefined && t !== false) m[t + k] = m[lab[l] + k];
  }
  const X = 3, st = m[lab.obj_init_type + k];
  m[lab.slot_object + X] = k; m[lab.obj_slot + k] = X; m[lab.slot_state + X] = st;
  m[0x79 + X] = m[lab.obj_x_lo + k]; m[0xB1 + X] = m[lab.obj_x_hi + k];
  m[0x95 + X] = m[lab.obj_y_lo + k]; m[0xCD + X] = m[lab.obj_y_hi + k];
  m[0x87 + X] = 0xA0; m[0xBF + X] = 0;                                          // on screen
  m[lab.slot_anim + X] = 0; m[lab.slot_phase + X] = 0; m[lab.slot_frame + X] = left;
  m[lab.current_object] = k;
  const T = lab.object_behaviours;
  const cpu = new CPU(m, { port: 0x34 });
  for (let n = 0; n < calls; n++) { m[lab.current_object] = k; const s = m[lab.slot_state + X]; cpu.call(m[T + 2 * s] | m[T + 2 * s + 1] << 8, { x: X, y: k }, { maxSteps: 20000 }); }
  return [m[lab.slot_frame + X], m[lab.slot_colour + X] & 15, m[lab.slot_multicolour + X] ? 0 : 1];
}
// the object types whose first frame the page takes from the code, per level
const CODE = { 2: [5, 6, 11], 4: [4, 5, 6, 11, 19, 20, 21, 22, 23, 25, 26], 6: [4, 23, 27, 28, 29] };
const html = fs.readFileSync(path.join(__dirname, 'levels.html'), 'utf8');
const S = JSON.parse(html.match(/const DM_SPRITES = (\{.*?\}); \/\/ end of level-sprites/s)[1]);
const i = html.indexOf('const DM_LEVELS = ') + 'const DM_LEVELS = '.length;
const levels = JSON.parse(html.slice(i, html.indexOf('];\n', i) + 1));
let bad = 0, n = 0;
for (const lv of levels) {
  if (!CODE[lv.n]) continue;
  for (const o of lv.objects) {
    if (!CODE[lv.n].includes(o.t)) continue;
    let a = first('level' + lv.n, o.i, 0xEE, 1), b = first('level' + lv.n, o.i, 0xDD, 1);
    if (a[0] !== b[0]) { a = first('level' + lv.n, o.i, 0xEE, 2); b = first('level' + lv.n, o.i, 0xDD, 2); }
    const got = S[lv.n].objects[o.i];
    n++;
    if (a[0] !== b[0] || !a[0]) { if (got) { console.log(`level ${lv.n} object ${o.i}: drawn, but its first two calls set no frame`); bad++; } continue; }
    const want = [a[0], a[1], a[2]];
    const have = got ? [got[0], got[1], got[2] ? 1 : 0] : null;
    if (!have || have.join() !== want.join()) { console.log(`level ${lv.n} object ${o.i} (type ${o.t}): page ${JSON.stringify(have)}, 6502 ${JSON.stringify(want)}`); bad++; }
  }
}
console.log(`code-set first frames: ${n} objects, ${bad ? bad + ' wrong' : 'all match'}`);
process.exit(bad ? 1 : 0);
