'use strict';
// The port's files, loaded as the page loads them (core.js first, then the ROM's pieces and every
// group), giving globalThis.TNPort.
const fs = require('fs'), path = require('path');
const SRC = path.join(__dirname, '..', 'src');
function loadPort() {
  if (!globalThis.TNPort) {
    require(path.join(SRC, 'core.js'));
    for (const f of fs.readdirSync(SRC).filter(f => f !== 'core.js' && f.endsWith('.js')).sort()) require(path.join(SRC, f));
  }
  return globalThis.TNPort;
}
module.exports = { loadPort, SRC };
