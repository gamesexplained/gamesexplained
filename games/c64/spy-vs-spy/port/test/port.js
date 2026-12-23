'use strict';
// The port's source, loaded in node as the page loads it: the names, core.js, then every group.
const fs = require('fs'), path = require('path');
const SRC = path.resolve(__dirname, '../src');
function loadPort() {
  require(path.join(SRC, 'names.js'));
  require(path.join(SRC, 'core.js'));
  for (const f of fs.readdirSync(SRC).sort()) if (/^g-.*\.js$/.test(f)) require(path.join(SRC, f));
  return globalThis.SpyPort;
}
module.exports = { loadPort, SRC };
