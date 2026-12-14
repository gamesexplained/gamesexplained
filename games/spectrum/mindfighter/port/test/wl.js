'use strict';
// What the tests take from outside the repository: the ROMs, SkoolKit's copies (the kit's
// tools/skoolkit, or the SkoolKit pip installed, as CI has it), never committed; the story's files
// from the contributor's tape (work/tape, written by the tape reader, kit/spectrum/media.py), only
// where work/ has them; and a PNG of the screen, for looking at a run.
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const GAME = path.resolve(__dirname, '../..');
const ROOT = path.resolve(GAME, '../../..');
const W = path.join(GAME, 'work');

let RES;
function resources() {
  if (RES !== undefined) return RES;
  const lib = path.join(ROOT, 'tools/skoolkit/lib');
  const local = (fs.existsSync(lib) ? fs.readdirSync(lib) : []).filter(n => n.startsWith('python'))
    .map(n => path.join(lib, n, 'site-packages/skoolkit/resources')).find(d => fs.existsSync(path.join(d, '48.rom')));
  if (local) return (RES = local);
  const p = require('child_process').spawnSync('python3', ['-c',
    "import importlib.util,pathlib; s=importlib.util.find_spec('skoolkit'); print(pathlib.Path(s.origin).parent/'resources' if s else '')"], { encoding: 'utf8' });
  const found = (p.stdout || '').trim();
  return (RES = p.status === 0 && found && fs.existsSync(path.join(found, '48.rom')) ? found : null);
}
// null when there is no SkoolKit to read them from
const haveRoms = () => !!resources();
const read = f => { if (!resources()) throw new Error('the ROMs come from SkoolKit, which is not installed'); return new Uint8Array(fs.readFileSync(path.join(RES, f))); };
const rom48 = () => read('48.rom');
// ROM 0 (the 128's editor) then ROM 1 (48K BASIC)
const rom128 = () => { const r = new Uint8Array(0x8000); r.set(read('128-0.rom'), 0); r.set(read('128-1.rom'), 0x4000); return r; };

// The story's files by name (MINDF000.A to MINDF003.B), from work/tape
let files;
function FILES() {
  if (files) return files;
  files = {};
  const d = path.join(W, 'tape');
  if (fs.existsSync(d)) for (const f of fs.readdirSync(d)) {
    const m = /^\d\d-(MINDF\d\d\d\.[AB])\.bin$/.exec(f);
    if (m) files[m[1]] = new Uint8Array(fs.readFileSync(path.join(d, f)));
  }
  return files;
}

// The screen of a 64 KB memory as a PNG (the bright and flash bits as the ROM sets them, no border)
function png(ram, file) {
  const W_ = 256, H = 192, pal = [[0,0,0],[0,0,0xD7],[0xD7,0,0],[0xD7,0,0xD7],[0,0xD7,0],[0,0xD7,0xD7],[0xD7,0xD7,0],[0xD7,0xD7,0xD7],
    [0,0,0],[0,0,0xFF],[0xFF,0,0],[0xFF,0,0xFF],[0,0xFF,0],[0,0xFF,0xFF],[0xFF,0xFF,0],[0xFF,0xFF,0xFF]];
  const raw = Buffer.alloc((W_ * 3 + 1) * H);
  for (let y = 0; y < H; y++) {
    raw[y * (W_ * 3 + 1)] = 0;
    for (let x = 0; x < W_; x++) {
      const a = 0x4000 | ((y & 0xC0) << 5) | ((y & 7) << 8) | ((y & 0x38) << 2) | (x >> 3);
      const at = ram[0x5800 + (y >> 3) * 32 + (x >> 3)], on = ram[a] & (0x80 >> (x & 7));
      const c = pal[(on ? at & 7 : (at >> 3) & 7) + (at & 0x40 ? 8 : 0)];
      raw.set(c, y * (W_ * 3 + 1) + 1 + x * 3);
    }
  }
  const crc = b => { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xEDB88320 & -(c & 1)); } return ~c >>> 0; };
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(W_, 0); ih.writeUInt32BE(H, 4); ih[8] = 8; ih[9] = 2;
  fs.writeFileSync(file, Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}
module.exports = { rom48, rom128, haveRoms, get FILES() { return FILES(); }, png };
