'use strict';
// A live test on the kit's machine, by the listing's names (kit/skills/core/60-verify, "Live
// verification"). It reads the game's symbols.json, so a test writes the game's variables and runs
// the game's routines by their labels, on any kit machine with a main loop's pass and hooks (the
// platform's steps skill, "machine"). Checked by kit/scripts/test_live.js.
//
//   const live = require(path.resolve(__dirname, '../../../kit/scripts/live.js'));
//   const L = live.open(m, 'games/spectrum/tir-na-nog');   // the game's folder, or a part's
//   m.runUntilPass(...);                    // stopped at the main loop's pass, in play
//   L.call('select_area', { a: 7 });        // the game's own way in, with A = 7: 'returned'
//   L.poke('hero_x', 100, 2).poke('hero_y', 140, 2);
//   L.call('resume_game');                  // never returns, so it ends at the pass: 'looped'
//   L.hold(['X'], 30);                      // a key held for 30 passes, then let go
//   L.until(() => L.peek('area') === 9);    // run until a test of memory is true at a pass
//
// open(machine, folder, { mirror }) reads folder/symbols.json. mirror is a list of further memories
// (Uint8Arrays) that every poke writes as well, such as the port's in a lockstep.
// - at(name): the label's address. A number is its own address; 'name+3' adds 3. A label that is
//   not in symbols.json, or names two addresses, stops the test with the label and the file.
// - peek(name, size), poke(name, value, size): a byte, or with size 2 a word, low byte first. poke
//   returns the helper, so pokes chain.
// - call(name, regs, maxFrames): runs the routine at name on the machine, the interrupts and the
//   timing included, with the registers given (the processor's own names: a, b, hl... on the Z80;
//   a, x, y on the 6502), until it returns or reaches the main loop's pass. A routine that returns
//   gives 'returned', and the machine is put back where it stood, at the pass, ready to run on. One
//   that never returns (it jumps to the main loop, as a room's set-up often does) gives 'looped',
//   with the machine stopped at the pass as runUntilPass leaves it, and the return address the call
//   pushed left on the stack. The registers stay as the routine left them. Neither within
//   maxFrames (500) stops the test. The return goes to an address no game runs, $FFFF, held by a
//   hook there; open(..., { sentinel }) moves it.
// - hold(keys, passes): the keys (the machine's own names) pressed, the passes run, the keys let go.
// - count(...names) counts the calls of each routine from then on; counts() gives { name: n }.
// - until(test, maxPasses): runs pass by pass until test(machine) is true at a pass, at most
//   maxPasses (2000); true if it was.
const fs = require('fs');
const path = require('path');

function symbols(folder) {
  const file = path.join(folder, 'symbols.json');
  const by = new Map();
  for (const s of JSON.parse(fs.readFileSync(file, 'utf8')).symbols) {
    if (!by.has(s.name)) by.set(s.name, new Set());
    by.get(s.name).add(s.address);
  }
  return { file, by };
}

function open(m, folder, opts = {}) {
  const S = symbols(folder);
  const mirror = opts.mirror || [];
  const SENT = opts.sentinel === undefined ? 0xFFFF : opts.sentinel;
  const z80 = typeof m.cpu.pushWord === 'function';         // the Z80 pushes words, the 6502 bytes
  const hex = a => '$' + a.toString(16).toUpperCase().padStart(4, '0');
  function at(name) {
    if (typeof name === 'number') return name;
    const [, label, plus] = /^(.*?)(?:\+(\d+))?$/.exec(name);
    const all = S.by.get(label);
    if (!all) throw new Error(`live: no label ${label} in ${S.file}`);
    if (all.size > 1) throw new Error(`live: ${label} names ${[...all].map(hex).join(' and ')} in ${S.file}; give the address`);
    return ([...all][0] + (plus ? +plus : 0)) & 0xFFFF;
  }
  const counts = {};
  const L = {
    at,
    peek(name, size = 1) { const a = at(name); return size === 2 ? m.ram[a] | m.ram[(a + 1) & 0xFFFF] << 8 : m.ram[a]; },
    poke(name, value, size = 1) {
      const a = at(name);
      for (const mem of [m.ram, ...mirror]) {
        mem[a] = value & 0xFF;
        if (size === 2) mem[(a + 1) & 0xFFFF] = value >> 8 & 0xFF;
      }
      return L;
    },
    call(name, regs = {}, maxFrames = 500) {
      const c = m.cpu, entry = at(name), pc0 = c.pc, skip0 = m.skipOnce;
      const hook0 = m.hooks[SENT], pass0 = m.onPass;
      let back = false, looped = false;
      m.hooks[SENT] = () => { back = true; if (!z80) m.stopFlag = true; return true; };
      m.onPass = () => { looped = true; return true; };
      m.skipOnce = false;                    // a pass the routine reaches is seen, even at the pass it starts from
      try {
        if (z80) c.push(SENT);
        else { const r = (SENT - 1) & 0xFFFF; c.push(r >> 8); c.push(r & 0xFF); }   // RTS adds one
        c.setRegs(regs);
        c.pc = entry;
        const end = m.frames + maxFrames;
        while (!back && !looped && m.frames < end) m.runFrames(1);
      } finally {
        if (hook0) m.hooks[SENT] = hook0; else delete m.hooks[SENT];
        m.onPass = pass0;
        if (!z80) m.stopFlag = false;
      }
      if (back) { c.pc = pc0; m.skipOnce = skip0; return 'returned'; }
      if (looped) return 'looped';
      throw new Error(`live: ${name} neither returned nor reached the main loop in ${maxFrames} frames`);
    },
    hold(keys, passes) {
      for (const k of keys) m.press(k);
      try { return m.runPasses(passes); } finally { for (const k of keys) m.release(k); }
    },
    count(...names) {
      for (const name of names) {
        const a = at(name), prev = m.hooks[a];
        counts[name] = 0;
        m.hooks[a] = x => { counts[name]++; return prev ? prev(x) : false; };
      }
      return L;
    },
    counts: () => Object.assign({}, counts),
    until(test, maxPasses = 2000) {
      const last = m.passes + maxPasses;
      let ok = false;
      m.runUntilPass(x => (ok = !!test(x)) || x.passes >= last);
      return ok;
    },
  };
  return L;
}

module.exports = { open, symbols };

if (require.main === module) {               // node kit/scripts/live.js -h: this file's head
  const head = fs.readFileSync(__filename, 'utf8').split('\n').slice(1);
  console.log(head.slice(0, head.findIndex(l => !l.startsWith('//'))).map(l => l.slice(3)).join('\n'));
}
