'use strict';
// The interrupt's routines alone against the game's.
const { check, prefetch } = require('./check.js');
const A = { stars: 0xBE79 };
prefetch(Object.values(A), { levels: [1, 3, 5] });
let f = 0;
const t = o => { f += check(Object.assign({ cases: 200, addr: A[o.name], levels: [1, 3, 5] }, o)).fails ? 1 : 0; };
t({ name: 'stars', call: (P, r) => P.stars(), readsR: [0xBEDB, 0xBF36] });
process.exitCode = f ? 1 : 0;
