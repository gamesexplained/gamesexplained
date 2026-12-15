'use strict';
// The figures' scripts, walked in the game's memory the way figure_step reads them, for the tests
// of src/g-figures.js: every record reachable from the 44 figure types' first scripts, their action
// tables (the actions the game gives: 0 to 17 for Usagi's, 0, 2 and 5 to 7 for the others), the two
// control tables Usagi's scripts set and the tables command $52 picks from. A record is a pose or a
// command, at the address of its first byte (a speed byte before it when bit 7 is set).
//   const { walk } = require('./scripts-figures.js'); const W = walk(M);
//   W.records: Map(address -> { op, args (the address of the bytes after the command), next })
//   W.byOp: Map(command or 'pose' -> [addresses]); W.natives: Set of addresses the scripts call;
//   W.returns: the addresses a gosub comes back to; W.controls: the control tables; W.tables: the
//   types' action tables.
const ARGS = {
  0x50: 2, 0x51: 1, 0x52: 4, 0x53: 4, 0x54: 2, 0x55: 0, 0x56: 0, 0x57: 4, 0x58: 2, 0x59: 0, 0x5A: 1, 0x5B: 1, 0x5C: 7,
  0x5D: 1, 0x5E: 2, 0x5F: 1, 0x60: 1, 0x61: 1, 0x62: 3, 0x63: 1, 0x64: 1, 0x65: 3, 0x66: 0, 0x67: 2, 0x68: 2, 0x69: 3,
  0x6A: 2, 0x6B: 0, 0x6C: 1, 0x6D: 1, 0x6E: 1, 0x6F: 1, 0x70: 3, 0x71: 1, 0x72: 2, 0x73: 1, 0x74: 3, 0x75: 0, 0x76: 0,
  0x77: 1, 0x78: 1, 0x79: 0, 0x7A: 0, 0x7B: 2, 0x7C: 0, 0x7D: 1 };
// the commands after which the script does not go on to the next record
const END = new Set([0x50, 0x51, 0x52, 0x55, 0x56, 0x59, 0x66]);
const TYPES = 44;
const s8 = v => (v & 0x80 ? v - 256 : v);

function walk(M) {
  const w = a => M[a & 0xFFFF] | M[(a + 1) & 0xFFFF] << 8;
  const actionTables = new Set();
  const records = new Map(), byOp = new Map(), natives = new Set(), returns = new Set(), controls = new Set([0x6A67, 0x6AA7]);
  const todo = [];
  const entry = a => { if (!records.has(a & 0xFFFF)) todo.push(a & 0xFFFF); };
  const tables = [];
  const step = a => {
    while (!records.has(a)) {
      if (a < 0x6700 || a > 0x78E4) return;              // outside the scripts: not a script
      let b = M[a], p = a + 1;
      if (b & 0x80) { b &= 0x7F; p++; }
      if (b > 0x7D) return;
      const op = b < 0x50 ? 'pose' : b, n = b < 0x50 ? 1 : ARGS[b];
      const rec = { op, args: p, next: p + n };
      records.set(a, rec);
      if (!byOp.has(op)) byOp.set(op, []);
      byOp.get(op).push(a);
      if (op === 'pose') { a = rec.next; continue; }
      switch (op) {
        case 0x50: entry(w(p)); break;
        case 0x51: entry(p + s8(M[p])); break;
        case 0x52: natives.add(w(p)); tables.push(w(p + 2)); break;
        case 0x53: natives.add(w(p)); entry(w(p + 2)); break;
        case 0x54: entry(w(p)); returns.add(p + 2); break;
        case 0x57: natives.add(w(p)); entry(w(p + 2)); break;
        case 0x58: entry(p + 1 + s8(M[p + 1])); break;
        case 0x5C: entry(w(p + 3)); entry(w(p + 5)); break;
        case 0x62: case 0x65: case 0x69: case 0x70: case 0x74: entry(w(p + 1)); break;
        case 0x68: controls.add(w(p)); break;
        case 0x6A: natives.add(w(p)); break;
        case 0x7B: entry(p + 1 + s8(M[p + 1])); break;
      }
      if (END.has(op)) return;
      a = rec.next;
    }
  };
  const run = () => { while (todo.length) step(todo.pop()); };
  for (let t = 0; t < TYPES; t++) {
    entry(M[0x5563 + t] | M[0x558F + t] << 8);
    const acts = M[0x55BB + t] | M[0x55E7 + t] << 8;
    if (acts) actionTables.add(acts);
    for (const e of t === 0 ? Array.from({ length: 18 }, (_, i) => i) : [0, 2, 5, 6, 7]) { const v = w(acts + 2 * e); if (v) entry(v); }
  }
  run();
  for (let k = 0; k < 3; k++) {
    for (const c of controls) for (let e = 0; e < 32; e++) entry(w(c + 2 * e));
    for (const t of tables) for (let e = 0; e < 4; e++) entry(w(t + 2 * e));
    run();
  }
  return { records, byOp, natives, returns, controls: [...controls], tables: actionTables };
}

module.exports = { walk, ARGS };
