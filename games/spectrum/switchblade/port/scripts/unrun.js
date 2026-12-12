'use strict';
// The port's lines that no test ran: V8's own coverage of src/*.js, from every run made with
// NODE_V8_COVERAGE=<dir> (the lockstep from each kind of start, the routine tests), merged. A line
// is listed when it holds code and no run executed any of it. Code the game has and the sessions
// never reach is untested in the port too, so this says where to start a test from.
//   NODE_V8_COVERAGE=/tmp/cov node test/lockstep.js ...   (as many runs as wanted)
//   node unrun.js /tmp/cov
const fs = require('fs'), path = require('path');
const dir = process.argv[2];
if (!dir) { console.log('usage: node unrun.js <NODE_V8_COVERAGE dir>'); process.exit(2); }
const SRC = path.join(__dirname, '..', 'src');
const ran = {};
for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.json'))) {
  const cov = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  for (const s of cov.result) {
    if (!s.url.startsWith('file://') || !s.url.includes('/port/src/')) continue;
    const file = decodeURIComponent(s.url.slice(7));
    const text = fs.readFileSync(file, 'utf8');
    const flags = new Uint8Array(text.length);
    for (const fn of s.functions) for (const r of fn.ranges) flags.fill(r.count > 0 ? 1 : 0, r.startOffset, r.endOffset);
    const all = ran[file] || (ran[file] = new Uint8Array(text.length));
    for (let i = 0; i < flags.length; i++) all[i] |= flags[i];
  }
}
let total = 0;
for (const file of Object.keys(ran).sort()) {
  const text = fs.readFileSync(file, 'utf8'), all = ran[file];
  let off = 0;
  const out = [];
  text.split('\n').forEach((line, n) => {
    const code = line.replace(/\/\/.*$/, '');
    if (code.trim() && !/^[\s{}()[\];,]*$/.test(code)) {
      let any = false;
      for (let i = 0; i < code.length; i++) if (code[i] !== ' ' && all[off + i]) { any = true; break; }
      if (!any) out.push(n + 1);
    }
    off += line.length + 1;
  });
  total += out.length;
  // runs of lines
  const runs = [];
  for (const n of out) { const r = runs[runs.length - 1]; if (r && r[1] === n - 1) r[1] = n; else runs.push([n, n]); }
  if (runs.length) console.log(path.basename(file) + ': ' + runs.map(([a, b]) => a === b ? a : a + '-' + b).join(' '));
}
console.log(total + ' lines of the port never ran');
