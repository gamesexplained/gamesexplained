'use strict';
// Longer moments of play that reach the vehicles, the islands and the enemy: a seeded player that
// between spells on the Sinclair stick clicks a section or a page in the side columns, or an icon
// of the panel (the pointer put on one of its cells, from the screen's own table at ($B93F)), and
// fire pressed, and so wanders
// through the panel's pages, launches and docks, fits, flies and fights. It saves moments of play
// to work/states as c<k>-p<n>.json, and with --cover writes the instructions the game ran,
// bank by bank, to work/executed.json.
//   node clicker.js [sessions] [passes] [every] [--cover]
const fs = require('fs'), path = require('path');
const lib = require('./lib.js');
const { ACTIONS } = require('./sessions.js');

// the cells of the icons the screen offers: [icon, attribute offset]
function icons(M) {
  const out = [];
  let hl = M[0xB93F] | M[0xB940] << 8;
  let c = M[hl];
  if (!c || c > 40) return out;
  while (c--) {
    hl++;
    const d = M[hl]; hl++;
    let b = M[hl];
    if (!b || b > 40) return out;
    while (b--) { hl++; out.push([d, M[hl]]); }
  }
  return out;
}

function clicker(rnd) {
  const total = ACTIONS.reduce((s, a) => s + a[1], 0);
  const pick = () => { let x = rnd(total); for (const [k, w] of ACTIONS) { if (x < w) return k; x -= w; } return []; };
  let keys = [], left = 0, firing = 0;
  return (n, m) => {
    const M = m.ram;
    m.releaseAll();
    if (firing) { firing--; if (firing) m.press('0'); return; }
    if (left <= 0) {
      const list = icons(M), what = rnd(8);
      if (what < 2) {
        // a section (left column, icons 8 to 12) or a page (right column, 13 to 17)
        M[0xB733] = what ? 0xF0 : 0x10;
        M[0xB734] = 0x10 + 0x18 * rnd(5);
        firing = 2;
        m.press('0');
        return;
      }
      if (list.length && what < 4) {
        // the pointer onto a cell of one of the icons, and fire
        const [, off] = list[rnd(list.length)];
        const row = 0x10 + (off >> 5), col = off & 31;
        M[0xB733] = col * 8 + 4;
        M[0xB734] = row * 8 + 4;
        firing = 2;
        m.press('0');
        return;
      }
      keys = pick(); left = 1 + rnd(4);
    }
    left--;
    for (const k of keys) m.press(k);
  };
}

if (require.main === module) {
  const args = process.argv.slice(2).filter(a => !a.startsWith('--'));
  const cover = process.argv.includes('--cover');
  const sessions = +(args[0] || 4), passes = +(args[1] || 1000), every = +(args[2] || 50);
  const start = lib.restore(lib.readState('s0-p0.json'));
  const base = start.save();
  const seen = {};
  for (let s = 1; s <= sessions; s++) {
    const m = lib.restore(base);
    if (cover) {
      const cpu = m.cpu, step = cpu.step.bind(cpu);
      cpu.step = function () {
        const pc = this.pc, key = pc >= 0xC000 ? m.mem.paged : -1;
        (seen[key] || (seen[key] = new Uint8Array(0x10000)))[pc] = 1;
        return step();
      };
    }
    const input = clicker(lib.makeRnd(s * 104729));
    const t = Date.now();
    let saved = 0;
    for (let n = 0; n < passes; n++) {
      input(n, m);
      try { m.runPasses(1, 3000); } catch (e) { console.log('session ' + s + ' stopped at pass ' + n + ': ' + e.message); break; }
      if (n % every === every - 1) { lib.writeState('c' + s + '-p' + String(n + 1).padStart(4, '0'), m); saved++; }
    }
    console.log('session ' + s + ': ' + passes + ' passes, ' + m.frames + ' frames, ' + saved + ' states, ' + (Date.now() - t) + ' ms');
  }
  if (cover) {
    const out = {};
    for (const k of Object.keys(seen)) { const a = []; seen[k].forEach((v, i) => { if (v) a.push(i); }); out[k] = a; }
    fs.writeFileSync(path.join(lib.GAME, 'work', 'executed.json'), JSON.stringify(out));
    console.log(Object.keys(out).map(k => k + ': ' + out[k].length).join(', '));
  }
}

module.exports = { clicker, icons };
