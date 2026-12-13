'use strict';
// The port's source files loaded in node, as play.html loads them in the browser: each adds its
// group to globalThis.SWGroups; makePort (src/core.js) builds P from them.
const path = require('path');
const SRC = path.join(__dirname, '..', 'src');
const FILES = ['core.js', 'g-draw.js', 'g-objects.js', 'g-sabre.js', 'g-sound.js', 'g-main.js', 'g-menu.js'];
let loaded = false;
function loadPort() {
  if (!loaded) { for (const f of FILES) require(path.join(SRC, f)); loaded = true; }
  return globalThis.SWPort;
}
module.exports = { loadPort, FILES, SRC };
