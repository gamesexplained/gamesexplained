'use strict';
// Each routine the port has written, checked alone against the game's own over the moments in
// work/states (check.js). Each group lists its routines in a file of its own, test/r-<group>.js,
// which exports add(add) to call add(name, options) for each. `node port/test/routines.js` runs
// them all; names on the command line run those only, and a group's file name (r-figures) runs its.
const fs = require('fs'), path = require('path');
const { check } = require('./check.js');
const R = [];
const add = (name, o = {}) => R.push(Object.assign({ name, cases: 300 }, o));
const only = process.argv.slice(2);
for (const f of fs.readdirSync(__dirname).filter(f => /^r-.*\.js$/.test(f)).sort()) {
  const n = R.length;
  require(path.join(__dirname, f))(add);
  for (let i = n; i < R.length; i++) R[i].group = f.replace(/\.js$/, '');
}
let bad = 0;
for (const o of R) if (!only.length || only.includes(o.name) || only.includes(o.group)) bad += check(o).fails ? 1 : 0;
process.exit(bad ? 1 : 0);
