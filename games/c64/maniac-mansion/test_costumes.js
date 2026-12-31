'use strict';
// Holds the Graphics tab's actor drawing (the mm-costume block of graphics.html) against the game's
// own code, run in the kit's 6502 simulator on the listing's memory. For every costume the page
// carries and every animation the costume has, it does what the page does: an actor in a fresh
// sprite slot gets the standing animation for the way the animation faces (4 to 7), the still mouth
// (12 to 15) and then the one asked for, all through set_actor_animation ($2720) and animate_actor
// ($2504); then the next frames are drawn by draw_limbs ($2356). After each frame the sprite column,
// read back through the game's row tables ($D508, $D5A8), and the eight limbs' state must be what the
// page's port gives.
const path = require('path');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const g = game(__dirname);
g.sameBlock('mm-costume');
const P = g.run('graphics.html', 'mm-costume', 'mmActorState', 'mmSetAnimation', 'mmAnimate', 'mmDrawLimbs');
g.lib('cpu6502');
const C64Cpu = globalThis.C64Cpu;
const L = g.listing('parts/main/listing.json');
const m = /<script type="application\/json" id="mm-costumes">([\s\S]*?)<\/script>/.exec(g.read('graphics.html'));
if (!m) throw new Error('graphics.html has no mm-costumes data');
const COST = JSON.parse(m[1]);
if (COST.length !== 24) throw new Error(`graphics.html carries ${COST.length} costumes, not 24`);

const AT = 0x9000, SLOT = 0, FRAMES = 12, COLUMN = 0xE000;
let cases = 0, frames = 0;
for (const c of COST) {
  const D = Uint8Array.from(Buffer.from(c.b, 'base64'));
  const anims = (D.length - 9 - (D[7] | D[8] << 8)) >> 3;
  for (let anim = 0; anim < anims; anim++) for (const [foot, repeats] of anim < 4 ? [[0x80, 0xFF], [0x91, 0xFF], [0x20, 1]] : [[0x80, 1]]) {
    const mem = L.ram.slice();
    mem.set(D, AT);
    mem[0x787A + c.n] = AT & 255; mem[0x7861 + c.n] = AT >> 8;      // costume_address_lo and _hi
    mem[0x78AC + c.n] = 0; mem[0x7893 + c.n] = 0;
    mem[0xFE57 + c.n] = SLOT; mem[0xFE53 + SLOT] = c.n; mem[0xFC30] = c.n; mem[0xD8] = SLOT;
    mem[0xF0D9 + c.n] = 0xFF;                                        // actor_mouths: the test starts the mouths itself
    mem.fill(0xFF, 0xFC82, 0xFCC2); mem.fill(0, 0xFC05, 0xFC25); mem.fill(0, 0xFC42, 0xFC62); mem.fill(0, 0xFCC2, 0xFD02);
    mem.fill(0, 0xFC62, 0xFC82);
    mem[0xFD02 + SLOT] = mem[0xFD06 + SLOT] = 0xFF;
    const cpu = new C64Cpu.CPU(mem, { port: { dir: 0x2F, data: 0x24 } });
    const st = P.mmActorState();
    const start = (n, r) => {
      if (n >= anims) return;
      mem[0xFDE9] = n; mem[0xFDE8] = r;
      cpu.call(0x2720, {}, { maxSteps: 5000 });
      P.mmSetAnimation(D, st, n, r);
    };
    const step = () => { cpu.call(0x2504, {}, { maxSteps: 5000 }); P.mmAnimate(D, st); };
    start(4 + (anim & 3), 0xFF); step(); start(12 + (anim & 3), 0xFF); step(); start(anim, repeats);
    for (let f = 0; f < FRAMES; f++) {
      step();
      const where = `costume ${c.n} animation ${anim} foot ${foot} frame ${f}`;
      for (const [k, a] of [['frame', 0xFC42], ['start', 0xFC62], ['anim', 0xFC82], ['wanted', 0xFCA2], ['left', 0xFCC2], ['mirror', 0xFC05]])
        for (let l = 0; l < 8; l++) if (st[k][l] !== mem[a + l]) throw new Error(`${where}: limb ${l}'s ${k} is ${st[k][l]} on the page and ${mem[a + l]} in the game`);
      mem.fill(0, COLUMN, COLUMN + 0x1000);
      mem[0xFC2E] = COLUMN & 255; mem[0xFC2F] = COLUMN >> 8; mem[0xFC37 + SLOT] = foot;
      mem[0x82] = (AT + 9) & 255; mem[0x83] = (AT + 9) >> 8;
      mem[0xCB53] = D[4]; mem[0xCB52] = 2; mem[0x84] = mem[0xCB3A + SLOT]; mem[0x85] = mem[0xCB3E + SLOT]; mem[0xFC36] = SLOT * 8;
      cpu.call(0x2356, {}, { maxSteps: 200000 });
      const col = P.mmDrawLimbs(D, st, foot), seen = new Uint8Array(0x1000);
      for (let r = 0; r < 0x91; r++) for (let b = 0; b < 3; b++) {
        const a = (mem[0xD508 + r] << 8 | mem[0xD5A8 + r]) + b;
        seen[a] = 1;
        if (col[r * 3 + b] !== mem[COLUMN + a]) throw new Error(`${where}: row ${r} byte ${b} is $${col[r * 3 + b].toString(16)} on the page and $${mem[COLUMN + a].toString(16)} in the game`);
      }
      for (let a = 0; a < 0x1000; a++) if (!seen[a] && mem[COLUMN + a]) throw new Error(`${where}: the game wrote $${(COLUMN + a).toString(16)}, outside the rows the page draws`);
      frames++;
    }
    cases++;
  }
}
console.log(`mm-costume: ${COST.length} costumes, ${cases} animations, ${frames} frames drawn as the game draws them`);
