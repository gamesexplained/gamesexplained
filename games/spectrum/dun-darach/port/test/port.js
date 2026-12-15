'use strict';
// The port, loaded in node: core.js and every group of port/src, on memory M with io.
//   const { loadPort } = require('./port.js'); const P = loadPort(M, io);
const path = require('path'), fs = require('fs');
const SRC = path.join(__dirname, '..', 'src');
let loaded = false;
function load() {
  if (loaded) return;
  require(path.join(SRC, 'core.js'));
  for (const f of fs.readdirSync(SRC).filter(f => /^(g-.*|rom)\.js$/.test(f)).sort()) require(path.join(SRC, f));
  loaded = true;
}
function loadPort(M, io, opts) { load(); return globalThis.DDPort.makePort(M, io, opts); }
module.exports = { loadPort };
