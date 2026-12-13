'use strict';
// The Graphics tab's pictures, drawn by the game's own drawing routines as the port has them
// (port/src, held to the game's code by port/test/lockstep.js) into the 3D view's buffer at $6000
// (192 x 96, 24 bytes a row):
// - each moving thing of kind 8 to 20 by draw_thing ($C6F2), the way the view draws it, from its
//   shape in the table at $D6D8, at 32 headings, with the game's memory from parts/main/listing.json;
// - the carrier, which has a drawing routine of its own ($C7BC), as the title screen draws it:
//   the title's carrier (the thing at $BD80) turned to 32 headings ($BD8B) and drawn by objects
//   ($C004), with the game run to its title on the Play tab's port (play.html).
// Each set of pictures is cut to the box all its headings fit in and packed a row at a time, 8
// pixels a byte, base64. make() gives { shapes: [{ id, kinds, box: [x, y, w, h], frames }] }.
const path = require('path'), fs = require('fs');
const GAME = path.join(__dirname, '..', '..');
const ROOT = path.join(GAME, '..', '..', '..');
const HEADS = 32;
// kinds 10 and 11 share one shape (the table's two entries at $D6D8 hold the same address)
const KINDS = [[12], [10, 11], [9], [14], [15], [16], [17], [13], [18], [19], [20], [8]];

function pack(frames, rows) {
  let x0 = 192, y0 = 96, x1 = -1, y1 = -1;
  for (const f of frames) for (let y = rows[0]; y < rows[1]; y++) for (let x = 0; x < 192; x++)
    if (f[y * 24 + (x >> 3)] & (0x80 >> (x & 7))) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  x0 = Math.max(0, x0 - 2); y0 = Math.max(0, y0 - 2); x1 = Math.min(191, x1 + 2); y1 = Math.min(95, y1 + 2);
  const w = x1 - x0 + 1, h = y1 - y0 + 1, bw = (w + 7) >> 3;
  const out = frames.map(f => {
    const b = Buffer.alloc(bw * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++)
      if (f[(y + y0) * 24 + ((x + x0) >> 3)] & (0x80 >> ((x + x0) & 7))) b[y * bw + (x >> 3)] |= 0x80 >> (x & 7);
    return b.toString('base64');
  });
  return { box: [x0, y0, w, h], frames: out };
}

// the moving things: the port on the listing's memory, a thing of the kind set up at $BFE0 with
// its place in the view (bytes $0F-$14: across, down, ahead) and its heading, drawn alone
function things() {
  const { loadPort } = require(path.join(GAME, 'port', 'test', 'port.js'));
  const CC = loadPort();
  const M = new Uint8Array(65536);
  for (const r of JSON.parse(fs.readFileSync(path.join(GAME, 'parts', 'main', 'listing.json'))).records) if (r.b) M.set(r.b, r.a);
  const P = CC.makePort(M, { out() {}, in: () => 0xFF });
  const IX = 0xBFE0;
  const draw = (kind, y, z, head) => {
    M.fill(0, 0x6000, 0x6900);
    M[0xB723] &= ~8; M[0xB72D] = 0; M[0xB72E] = 0;      // the view level, looking along heading 0
    M.fill(0, IX, IX + 32);
    M[IX] = 1; M[IX + 0x0D] = kind; M[IX + 0x0B] = head;
    const s = (o, v) => { M[IX + o] = v & 255; M[IX + o + 1] = (v >> 8) & 255; };
    s(0x0F, 0); s(0x11, y); s(0x13, z);
    M.copyWithin(0x79BF, IX + 0x0F, IX + 0x15);          // as draw_one ($C68F) does
    P.draw_thing({ ix: IX, a: kind });
    return M.slice(0x6000, 0x6900);
  };
  const box = frames => pack(frames, [0, 96]).box;
  return KINDS.map(kinds => {
    // the nearest distance, in steps of a tenth, at which every heading fits in the view with room
    // round it, seen from a little above (the view's down is the thing's height times 0.08)
    let z = 120, frames;
    for (;;) {
      frames = [];
      for (let h = 0; h < HEADS; h++) frames.push(draw(kinds[0], Math.round(z * 0.08), z, h * 256 / HEADS));
      const [x, y, w, hh] = box(frames);
      if (w > 4 && x >= 8 && x + w <= 184 && y >= 4 && y + hh <= 92) break;
      z = Math.round(z * 1.1);
    }
    return Object.assign({ id: 'kind-' + kinds[0], kinds, z }, pack(frames, [0, 96]));
  });
}

// the carrier: the Play tab's port run to the title screen, then the title's carrier drawn at each
// heading as its loop ($8888) draws it: $A861, objects ($C004), its lower half of the view cleared
function carrier() {
  globalThis.window = globalThis;
  const { game } = require(path.join(ROOT, 'kit', 'scripts', 'port_check.js'));
  const g = game(GAME);
  const page = g.read('play.html');
  for (const m of page.matchAll(/^\/\* (port\/\S+\.js) \*\/$/gm)) g.run('play.html', m[1], 'CCPort');
  const cost = JSON.parse(/^window\.CC_COST = ([\s\S]*?);\n<\/script>/m.exec(page)[1]);
  const data = JSON.parse(/<script type="application\/json" id="cc-data">([^<]*)<\/script>/.exec(page)[1]);
  const rt = globalThis.CCPage.create({ data, cost });
  const run = (n, keys = []) => { rt.input.keys = new Set(keys); for (let i = 0; i < n; i++) rt.runFrame(); };
  const tap = k => { const r = rt.input.reads; let n = 0; do { run(1, [k]); n++; } while (n < 10 || rt.input.reads <= r); run(10); };
  run(150);
  const b7 = rt.mem.bank(7), p = b7[0x176] | b7[0x177] << 8;      // the manual's word, from its pointer
  for (let a = p; b7[a - 0xC000]; a++) tap(String.fromCharCode(b7[a - 0xC000]));
  tap('ENTER');
  run(3700);
  const { M, P } = rt;
  const frames = [];
  for (let h = 0; h < HEADS; h++) {
    M.fill(0, 0x6480, 0x6900);
    M[0xBD8B] = h * 256 / HEADS;
    P.jump(0xA861, {}); P.jump(0xC004, {});
    frames.push(M.slice(0x6000, 0x6900));
  }
  M.fill(0, 0x6480, 0x6900);
  return Object.assign({ id: 'carrier', kinds: [1] }, pack(frames, [48, 96]));
}

function make() { return { shapes: [carrier()].concat(things()) }; }
module.exports = { make, HEADS };

if (require.main === module) {
  const out = make();
  for (const s of out.shapes) console.log(s.id, s.kinds.join('+'), 'box', s.box.join(','), s.z ? 'z ' + s.z : '', Math.round(s.frames.join('').length / 1024) + ' KB');
  if (process.argv.includes('--write')) {
    const file = path.join(GAME, 'graphics.html'), html = fs.readFileSync(file, 'utf8');
    const re = /(<script type="application\/json" id="cc-shapes">)([\s\S]*?)(<\/script>)/;
    if (!re.test(html)) throw new Error('no <script id="cc-shapes"> in graphics.html');
    fs.writeFileSync(file, html.replace(re, (_, a, b, c) => a + JSON.stringify(out) + c));
    console.log('wrote the shapes into graphics.html');
  }
}
