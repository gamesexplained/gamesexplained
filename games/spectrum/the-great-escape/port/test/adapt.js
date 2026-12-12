'use strict';
// The game's own routine standing in for a routine of the port, called as the port calls it:
// sigs.js names each routine's address, the registers its arguments go in, in order, and what it
// gives back ('a', 'hl', 'zf' for the zero flag as a boolean, 'cf' for the carry, or a list of them
// for an object). Used by dev.js for routines not yet written, and by unit.js to run the game's.
const { standIn } = require('./standin.js');
const PAIRS = { bc: ['b', 'c'], de: ['d', 'e'], hl: ['h', 'l'] };
function setReg(r, k, v) {
  if (k === 'a_') { r.af_ = (v & 0xFF) << 8; return; }
  if (PAIRS[k]) { r[PAIRS[k][0]] = (v >> 8) & 0xFF; r[PAIRS[k][1]] = v & 0xFF; }
  else r[k] = k === 'ix' || k === 'iy' ? v & 0xFFFF : v & 0xFF;
}
function getReg(o, k) {
  if (k === 'a_') return (o.af_ >> 8) & 0xFF;
  if (PAIRS[k]) return (o[PAIRS[k][0]] << 8) | o[PAIRS[k][1]];
  if (k === 'zf') return !!(o.f & 0x40);
  if (k === 'cf') return !!(o.f & 0x01);
  return o[k];
}
function result(o, res) {
  if (!res) return undefined;
  if (Array.isArray(res)) { const x = {}; for (const k of res) x[k] = getReg(o, k); return x; }
  return getReg(o, res);
}
function adapter(P, name, sig) {
  const [addr, args, res, gen] = sig;
  const s = standIn(P, addr);
  const f = function (...vals) {
    const r = {};
    args.forEach((k, i) => setReg(r, k, vals[i] || 0));
    return result(s(r), res);
  };
  const g = gen ? function* (...vals) { return f(...vals); } : f;
  g.standIn = true;
  return g;
}
module.exports = { adapter, setReg, getReg, result };
