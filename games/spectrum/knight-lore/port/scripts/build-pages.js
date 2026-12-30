'use strict';
// Writes games/spectrum/knight-lore/how-it-works.html (with the tape load), levels.html, sound.html, graphics.html and index.html: port/how.template.html,
// levels.template.html and sound.template.html with, at <!-- port -->, the port's sources (each file of port/src as a
// script of its own, core.js first), the page's machine (page/runtime.js), the rooms and tunes it
// makes (page/rooms.js), what the pages draw them with (page/widgets.js), the pacing the fit wrote
// (cost.json) and the machine as the pages carry it (scripts/pack-data.js, as play.html has it).
//   node build-pages.js
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const script = (name, text) => '<script>\n/* port/' + name + ' */\n' + text.replace(/<\/script/gi, '<\\/script') + '</script>';
const parts = [];
const src = ['core.js'].concat(fs.readdirSync(path.join(ROOT, 'src')).filter(f => /^g-.*\.js$/.test(f)).sort());
for (const f of src) parts.push(script('src/' + f, fs.readFileSync(path.join(ROOT, 'src', f), 'utf8')));
for (const f of ['runtime.js', 'rooms.js', 'widgets.js']) parts.push(script('page/' + f, fs.readFileSync(path.join(ROOT, 'page', f), 'utf8')));
parts.push('<script>\nwindow.KL_COST = ' + fs.readFileSync(path.join(ROOT, 'cost.json'), 'utf8').trim() + ';\n</script>');
parts.push('<script type="application/json" id="kl-data">' + JSON.stringify(require('./pack-data.js').pack().state) + '</script>');
// the Graphics tab's data: the sprites from sprite_table ($7112) to the last ($AF6B), with what the
// listing says each draws, and the loading picture as the loader leaves it on the screen at the
// hand-over (work/entry.sna; built on the machine that has the tape's snapshot)
function graphics() {
  const M = require('../test/lib.js').memory();
  const L = JSON.parse(fs.readFileSync(path.join(ROOT, '..', 'listing.json'), 'utf8'));
  const list = [];
  for (const r of L.records) {
    const m = /Sprite for types? ([\d, ]+) \((.*)\): (\d) bytes? wide, (\d+) rows?\.$/.exec(r.c || '');
    if (r.l && r.l.startsWith('sprite_') && m) list.push({ at: r.a, types: m[1].split(', ').map(Number), what: m[2] });
  }
  const sna = fs.readFileSync(path.join(ROOT, '..', 'work', 'entry.sna'));
  return { from: 0x7112, bytes: Buffer.from(M.subarray(0x7112, 0xAF6C)).toString('base64'), list,
    loading: Buffer.from(sna.subarray(27, 27 + 6912)).toString('base64') };
}
{
  const html = fs.readFileSync(path.join(ROOT, 'graphics.template.html'), 'utf8')
    .replace('<!-- data -->', () => '<script type="application/json" id="kl-gfx">' + JSON.stringify(graphics()) + '</script>');
  fs.writeFileSync(path.join(ROOT, '..', 'graphics.html'), html);
  console.log('wrote graphics.html, ' + Math.round(html.length / 1024) + ' KB');
}
// How it works opens with the live tape load, whose data kit/spectrum/tapeload.js writes to
// work/tape-load.json from the tape (the command is in agent-history.md); on a machine without
// the tape, the data how-it-works.html already carries.
function tapeLoad() {
  const fresh = path.join(ROOT, '..', 'work', 'tape-load.json');
  if (fs.existsSync(fresh)) return fs.readFileSync(fresh, 'utf8').trim();
  const m = /<script type="application\/json" id="tape-load-data">([\s\S]*?)<\/script>/.exec(fs.readFileSync(path.join(ROOT, '..', 'how-it-works.html'), 'utf8'));
  if (!m) throw new Error('no work/tape-load.json and no tape data in how-it-works.html');
  return m[1];
}
{
  const data = tapeLoad();
  for (const [tpl, out] of [['how.template.html', 'how-it-works.html'], ['levels.template.html', 'levels.html'], ['sound.template.html', 'sound.html']]) {
    const html = fs.readFileSync(path.join(ROOT, tpl), 'utf8').replace('<!-- port -->', () => parts.join('\n')).replace('{{TAPE_LOAD}}', () => data);
    fs.writeFileSync(path.join(ROOT, '..', out), html);
    console.log('wrote ' + out + ', ' + Math.round(html.length / 1024) + ' KB');
  }
}
// The Overview (index.html), from overview.template.html as it stands.
{
  const html = fs.readFileSync(path.join(ROOT, 'overview.template.html'), 'utf8');
  fs.writeFileSync(path.join(ROOT, '..', 'index.html'), html);
  console.log('wrote index.html, ' + Math.round(html.length / 1024) + ' KB');
}
