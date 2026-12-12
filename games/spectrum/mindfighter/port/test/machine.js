'use strict';
// The game's side of the port's tests: the kit's Spectrum (kit/spectrum/machine.js), 48K or 128K,
// with the real ROM (SkoolKit's copy, never committed) and a cassette in place of the bits the ROM
// times on the tape: LD-BYTES ($0556) and SA-BYTES ($04C2) do their work in half a second, the
// interrupts off, and go on to the ROM's own SA/LD-RET ($053F), which sets the border and takes
// SPACE held as BREAK, as the port's P.LD_BYTES does. A typist plays: it types its lines when the game waits at the typed line, and
// SPACE when it waits at "More..." or for any key.
//   const { makeMachine, Tape, Typist } = require('./machine.js');
const path = require('path'), fs = require('fs');
const lib = require('./lib.js');
const { Machine, KEY, loadSna } = require(path.join(lib.ROOT, 'kit/spectrum/machine.js'));

// The cassette: files by name ({ bytes, header }), the story's and those saved. A copy the
// lockstep runs on ahead reads the same files and keeps no saves (shadow()).
class Tape {
  constructor(files = {}, saves = {}) { this.files = files; this.saves = saves; this.saved = []; this.log = []; this.copy = false; }
  find(name) {
    if (this.files[name]) return { bytes: this.files[name] };
    return this.saves[name] || null;
  }
  save(flag, bytes) {
    if (this.copy) return;
    this.saved.push({ flag, bytes: Uint8Array.from(bytes) });
    if (flag === 0) { this.head = Uint8Array.from(bytes); return; }
    const h = this.head, name = String.fromCharCode(...h.subarray(1, 11)).replace(/ +$/, '');
    this.saves[name] = { header: h, bytes: Uint8Array.from(bytes) };
    this.log.push('saved ' + name);
  }
  shadow() { const t = new Tape(this.files, this.saves); t.copy = true; return t; }
}
function header(name, bytes, start) {
  const h = new Uint8Array(17);
  h[0] = 3;
  for (let i = 0; i < 10; i++) h[1 + i] = i < name.length ? name.charCodeAt(i) : 0x20;
  h[11] = bytes.length & 255; h[12] = bytes.length >> 8; h[13] = start & 255; h[14] = start >> 8; h[16] = 0x80;
  return h;
}

// Half a second a block, as the port's tape takes (P.TAPE_T, g-tape.js)
const TAPE_T = 25 * 69888;
class MFMachine extends Machine {
  constructor(o) {
    super(Object.assign({}, o, { hooks: Object.assign({ 0x0556: m => m.ldBytes(), 0x04C2: m => m.saBytes() }, o.hooks || {}) }));
    this.tape = o.tape || null; this.want = null;
  }
  // LD-BYTES: the header of the file named at IX-16 (A' 0), or the bytes of the one read last
  ldBytes() {
    const c = this.cpu, ix = c.ix, de = c.d << 8 | c.e, flag = c.a;
    let ok = false;
    if (flag === 0) {
      let name = '';
      for (let i = 0; i < 10; i++) name += String.fromCharCode(this.ram[(ix - 16 + i) & 0xFFFF]);
      name = name.replace(/ +$/, '');
      const f = this.tape && this.tape.find(name);
      if (f) {
        const h = f.header || header(name, f.bytes, this.ram[(ix - 4) & 0xFFFF] | this.ram[(ix - 3) & 0xFFFF] << 8);
        for (let i = 0; i < 17; i++) c.wr((ix + i) & 0xFFFF, h[i]);
        this.want = f.bytes; ok = true;
        if (this.tape && !this.tape.copy) this.tape.log.push('header ' + name + ' @' + this.frames);
      } else if (this.tape && !this.tape.copy) this.tape.log.push('missing ' + name);
    } else if (this.want) {
      const n = Math.min(de, this.want.length);
      for (let i = 0; i < n; i++) c.wr((ix + i) & 0xFFFF, this.want[i]);
      this.want = null; ok = true;
    }
    c.iff1 = c.iff2 = 0;
    c.f = ok ? c.f | 1 : c.f & ~1;
    c.tstates += TAPE_T;
    c.pc = 0x053F;
  }
  saBytes() {
    const c = this.cpu, ix = c.ix, de = c.d << 8 | c.e;
    const b = new Uint8Array(de);
    for (let i = 0; i < de; i++) b[i] = this.ram[(ix + i) & 0xFFFF];
    if (this.tape) this.tape.save(c.a, b);
    c.iff1 = c.iff2 = 0;
    c.f |= 1;
    c.tstates += TAPE_T;
    c.pc = 0x053F;
  }
  save() { return Object.assign(super.save(), { tape: this.tape, want: this.want }); }
  static restore(s, o = {}) {
    const m = super.restore(s, o);
    m.tape = s.tape ? s.tape.shadow() : null; m.want = s.want;
    return m;
  }
}

// The story's files from work/tape (MINDF00n.A and .B)
function storyFiles() { return lib.wl.FILES; }
// A machine from a snapshot in work/ (the hand-over, entry-89f0.sna or entry128-89f0.sna)
function makeMachine({ model = 48, sna, tape } = {}) {
  const s = loadSna(path.join(lib.W, sna || (model === 128 ? 'entry128-89f0.sna' : 'entry-89f0.sna')));
  return new MFMachine(Object.assign({}, s, { model, rom: model === 128 ? lib.wl.rom128() : lib.wl.rom48(),
    tape: tape || new Tape(storyFiles()) }));
}

// The same machine on a clean checkout, with nothing from work/: the hand-over as the Play page
// carries it (port/data.json, or the page's own copy), its blanked code filled in from the
// engine's listing (parts/engine/listing.json), and the cassette the page's files. The BASIC
// loader's bytes, which the page leaves out and INIT reclaims, stay zero, for the game as for the
// page; the 128's banks out of view start empty, as the page's do.
function engineCode() {
  const L = JSON.parse(require('fs').readFileSync(path.join(lib.GAME, 'parts/engine/listing.json'), 'utf8'));
  const code = new Map();
  for (const r of L.records) if (r.b) for (let i = 0; i < r.b.length; i++) code.set(r.a + i, r.b[i]);
  return code;
}
function cleanFiles(data) {
  const f = {};
  for (const [n, b] of Object.entries(data.files)) f[n] = new Uint8Array(Buffer.from(b, 'base64'));
  return f;
}
function makeClean({ model = 48, data, tape } = {}) {
  const D = data[model], ram = new Uint8Array(65536);
  ram.set(Buffer.from(D.ram, 'base64'), 0x4000);
  const code = engineCode();
  for (const [a, n] of D.blank) for (let i = a; i < a + n; i++) if (code.has(i) && !D.keep.some(([k, m]) => i >= k && i < k + m)) ram[i] = code.get(i);
  const o = { ram, regs: Object.assign({}, D.regs), model, rom: model === 128 ? lib.wl.rom128() : lib.wl.rom48(), tape: tape || new Tape(cleanFiles(data)) };
  if (model === 128) { o.paging = D.paging; o.banks = Array.from({ length: 8 }, () => new Uint8Array(0x4000)); }
  return new MFMachine(o);
}

// The keys of a character typed
const CHARS = { ' ': ['SPACE'], '\n': ['ENTER'] };
function keysFor(ch) {
  if (CHARS[ch]) return CHARS[ch];
  if (/^[a-z0-9]$/i.test(ch)) return [ch.toUpperCase()];
  const sym = { '.': 'M', ',': 'N', '"': 'P', "'": '7', '?': 'C', '!': '1', '-': 'J' }[ch];
  if (sym) return ['SYMBOL', sym];
  // cursor keys: < left, > right, ^ up, ~ down; \b DELETE; \u0007 EDIT; | BREAK (CAPS SPACE)
  const caps = { '\b': '0', '<': '5', '>': '8', '^': '7', '~': '6', '\u0007': '1', '|': 'SPACE' }[ch];
  if (caps) return ['CAPS', caps];
  throw new Error('no key for ' + JSON.stringify(ch));
}
// Where the game waits for a key: WAIT_KEY's loop ($813C-$8143) or the timed one ($815D-$816E),
// and the routine it was called from (the return address on the stack, above the DE pushed at
// $813B or $8144, and the HL at $8163 inside $8164-$816A)
function waiting(m) {
  const pc = m.cpu.pc;
  if (pc < 0x813C || pc > 0x816E || (pc > 0x8143 && pc < 0x815D)) return null;
  const sp = (m.cpu.sp + (pc >= 0x8164 && pc <= 0x816A ? 4 : 2)) & 0xFFFF;
  return m.ram[sp] | m.ram[(sp + 1) & 0xFFFF] << 8;
}
// the typed line ($7E8F-$8062, the input's own waits) and the icons ($87FC) take the script's keys
const typing = ret => (ret >= 0x7E8F && ret < 0x8063) || ret === 0x87FC;
// The typist: lines typed one character at a time (held hold frames, then gap frames up) when the
// game waits at the typed line or the icons; SPACE at "More..." and ANYKEY. Called each frame. Its
// log, when given one, has each press: { frame, keys, hold, why }, why 'wait' (the game waiting for
// a key), 'tape' (BREAK, the tape searched for a file it lacks) or 'printer' (BREAK, the 128
// waiting for a printer).
class Typist {
  constructor(lines, { hold = 4, gap = 8, onLine, log } = {}) {
    this.text = lines.join(''); this.at = 0; this.hold = hold; this.gap = gap; this.t = 0; this.down = false; this.onLine = onLine; this.log = log || null;
    this.spaces = 0; this.searching = 0; this.printing = 0; this.breakTape = true;
  }
  get done() { return this.at >= this.text.length; }
  frame(m) {
    if (this.t > 0) { this.t--; return; }
    if (this.down) { m.releaseAll(); this.down = false; this.t = this.gap; return; }
    // the ROM looking for a header the tape does not have ($0767-$0775, LD-BYTES and SA/LD-RET):
    // BREAK, as a player would, and the game asks for the file again
    const pc = m.cpu.pc;
    // (only after the tape said it has no such file: an ordinary load passes $053F too)
    const log = m.tape ? m.tape.log : [];
    const missing = log.length && log[log.length - 1].startsWith('missing');
    if (this.breakTape && missing && ((pc >= 0x0767 && pc < 0x0775) || (pc >= 0x053F && pc < 0x0556))) {
      if (++this.searching > 50) { m.press('SPACE'); if (this.log) this.log.push({ frame: m.frames, keys: ['SPACE'], hold: this.hold, why: 'tape' }); this.down = true; this.t = this.hold; this.breaks = (this.breaks || 0) + 1; this.searching = 0; }
      return;
    }
    this.searching = 0;
    // the 128 waiting for a printer before it sends a character to it (SCRIPT; ROM 0's $08AF-$08B7
    // and the BREAK test it calls, $05D6-$05E2): BREAK, CAPS SHIFT and SPACE, as a player would
    if (m.model === 128 && !(m.paging & 0x10) && ((pc >= 0x08AF && pc < 0x08B8) || (pc >= 0x05D6 && pc < 0x05E2))) {
      if (++this.printing > 50) { m.press('CAPS'); m.press('SPACE'); if (this.log) this.log.push({ frame: m.frames, keys: ['CAPS', 'SPACE'], hold: this.hold, why: 'printer' }); this.down = true; this.t = this.hold; this.breaks = (this.breaks || 0) + 1; this.printing = 0; }
      return;
    }
    this.printing = 0;
    const ret = waiting(m);
    if (ret === null) return;
    // "More..." ($824B's wait, returning to $82xx) and ANYKEY ($810D) take a space
    let keys;
    if (!typing(ret)) { keys = ['SPACE']; this.spaces++; }
    else {
      if (this.done) return;
      const ch = this.text[this.at++];
      keys = keysFor(ch);
      if (ch === '\n' && this.onLine) this.onLine(this.text.slice(0, this.at));
    }
    for (const k of keys) m.press(k);
    if (this.log) this.log.push({ frame: m.frames, keys, hold: this.hold, why: 'wait' });
    if (process.env.TYPIST) console.log('frame', m.frames, 'pc', m.cpu.pc.toString(16), 'from', ret.toString(16), 'keys', keys.join('+'));
    this.down = true; this.t = this.hold;
  }
}

module.exports = { MFMachine, Tape, header, makeMachine, makeClean, cleanFiles, storyFiles, keysFor, waiting, Typist, KEY };
