#!/usr/bin/env node
'use strict';
// Holds the wave viewer on levels.html (n42-waves) to the game's own code: load_wave ($2C90) sets up
// every wave of the listing, then for 900 frames the game's move_enemy_shots ($1871) and move_enemies
// (run by draw_enemies, $2507) run on the kit's 6502 beside the port, with the player's plane moved about and the same
// random timer reads, and every field of every enemy and shot must agree after every frame.
const path = require('path'), ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const { CPU } = require(path.join(ROOT, 'kit/cpu/cpu6502.js'));
const g = game(__dirname), L = g.listing();
const P = g.run('levels.html', 'n42-waves', 'n42Wave');
const w = a => L.ram[a] | L.ram[a + 1] << 8;
const waves = new Set(); for (let s = 1; s <= 24; s++) for (let a = w(0xba60 + 2 * s), n = s > 16 && s < 21 ? 6 : 5; n--; a += 2) waves.add(w(a));
let bad = 0, frames = 0, fired = 0, tracked = 0;
const kinds = new Set();
for (const addr of [...waves].sort()) for (const run of [0, 1]) {
  const m = L.ram.slice(); let t = 7 + run;
  const timer = () => { t = Math.imul(t, 1103515245) + 12345 >>> 0; return t >>> 16 & 255; };
  let game = [], port = []; const chip = new Uint8Array(48);
  const cpu = new CPU(m, { port: 0x35, io: { read(a) { if (a === 0xdc04) { const v = timer(); game.push(v); return v; } if (a < 0xd030) return chip[a - 0xd000]; throw new Error('read ' + a.toString(16)); }, write(a, v) { if (a < 0xd030) chip[a - 0xd000] = v; } } });
  cpu.call(0x1f8c);                                   // the screen's row addresses
  m[0x0100] = addr & 255; m[0x0101] = addr >> 8; m[0x44] = 0; m[0x45] = 1; m[0x43] = 1; m[0xaa] = 1; m[0xa3] = run * 6; m[0x9a] = 31 * run; m[0x3a] = 0x13;
  m[0x0da3] = m[0x0da4] = 0; m[0x56] = 3; m[0x08] = 0;
  cpu.call(0x2c90);
  const q = P.n42Wave(L.ram, addr, { bonus: run * 6, seed: 31 * run, rnd: () => port.shift() });
  if (q.toPickup !== m[0x92]) { bad++; console.log('pickup count', addr.toString(16)); }
  for (let f = 0; f < 900; f++) {
    const x = 167 + Math.round(110 * Math.sin((f + run * 90) / 70)), y = 177 + Math.round(35 * Math.sin(f / 41));
    m[0x0cbd] = x & 255; m[0x0cbe] = x >> 8; m[0x0cbf] = y; q.player.x = x; q.player.y = y;
    m[0x56] = m[0x56] === 10 ? 3 : m[0x56] + 1;
    game = []; cpu.call(0x1871); cpu.call(0x2507); port = game.slice(); q.tickFrame(); frames++;
    const diff = [];
    q.enemies.forEach((e, i) => {
      if (m[0x0f4d + i] !== e.on) diff.push('on ' + i);
      if (m[0x0d4f + i] !== e.has) diff.push('has' + i + ' ' + m[0x0d4f + i] + '/' + e.has); if (!e.on) return; kinds.add(i < 7 ? 0 : i < 10 ? 1 : i);
      const r = 0x0f59 + 16 * i, F = { delay: e.delay, y: e.y, xl: e.x & 255, step: e.step, frames: e.frames, dx: e.dx, dy: e.dy, ax: e.ax, ay: e.ay, flags: e.flags, chance: e.chance, timer: e.timer };
      const O = { delay: 0, y: 1, xl: 2, step: 4, frames: 5, dx: 6, dy: 7, ax: 8, ay: 9, flags: 10, chance: 11, timer: 14 };
      for (const k in F) if (m[r + O[k]] !== F[k]) diff.push(k + i + ' ' + m[r + O[k]] + '/' + F[k]);
      if ((m[r + 3] & 1) !== e.x >> 8) diff.push('xh' + i);
      if (m[0x1067 + 8 * i] !== e.pic) diff.push('pic' + i);
      if (e.flags & 0xc0) tracked++;
    });
    q.shots.forEach((s, i) => {
      if (m[0x0d07 + i] !== s.on) diff.push('shot ' + i); if (!s.on) return; fired++;
      if (m[0x0d0f + i] !== s.col || m[0x0d17 + i] !== s.row || m[0x0d37 + i] !== s.right || m[0x0d3f + i] !== s.low || m[0x0d2f + i] !== s.dir) diff.push('shot place ' + i + ' ' + [m[0x0d0f + i], m[0x0d17 + i], m[0x0d37 + i], m[0x0d3f + i], m[0x0d2f + i]] + '/' + [s.col, s.row, s.right, s.low, s.dir]);
    });
    if (diff.length) { bad++; if (bad < 8) console.log('$' + addr.toString(16), 'run', run, 'frame', f, diff.slice(0, 6).join(', ')); break; }
  }
}
if (!fired || !tracked || kinds.size < 4) { bad++; console.log('the cases miss something', fired, tracked, [...kinds]); }
console.log(waves.size + ' waves, ' + frames + ' frames, ' + fired + ' shot positions, ' + tracked + ' steered moves: ' + (bad ? bad + ' differ' : 'the port matches the game'));
process.exit(bad ? 1 : 0);
