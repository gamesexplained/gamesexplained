'use strict';
// The Discoveries page's data (discoveries.html).
//
// siren(count): the alarm sound_effects ($8D62, main) plays from its countdown at $B9FD, run once
//   a frame (50 times a second, as the interrupt runs it) on the game's memory from
//   parts/main/listing.json, every value it writes to the AY recorded and packed for
//   site/lib/ay.js. $40 is the count the game starts for a lost craft; $60 the one its code loads
//   first ($904C). Needs only the listing, so test_discoveries.js makes both again.
//
// screens(): the language menu bank 7 never shows, with the JR at $C2BC that jumps past it made to
//   fall through ($C2BD 0), on the Spectrum 128 from the tape's hand-over (work/entry.sna) with
//   the 128's ROMs (tools/zesarux/128.rom); then, for each key 1 to 3, the question the code-word
//   check asks after it. The top two thirds of each screen's bitmap (4,096 bytes; every colour
//   byte is $47, white on black), base64. Also checks the 128 words the check would want for
//   French and German (the lists the table at $C358 gives them, at $0104 and $0402 in ROM 1): it
//   counts those made only of the keys the check reads (A to Z, 0 to 9, space), up to 14 long.
//
//   node port/scripts/discoveries-data.js --write    puts both into discoveries.html
const path = require('path'), fs = require('fs');
const GAME = path.join(__dirname, '..', '..');
const ROOT = path.join(GAME, '..', '..', '..');
const PAGE = path.join(GAME, 'discoveries.html');

function siren(count) {
  const { CPU } = require(path.join(ROOT, 'kit', 'spectrum', 'z80.js'));
  require(path.join(ROOT, 'site', 'lib', 'ay.js'));
  const AY = globalThis.SpectrumAY;
  const m = new Uint8Array(0x10000);
  for (const r of JSON.parse(fs.readFileSync(path.join(GAME, 'parts', 'main', 'listing.json'))).records) if (r.b) m.set(r.b, r.a);
  let sel = 0, cur = [];
  const cpu = new CPU(m, { io: {
    out(port, v) {
      if ((port & 0xC002) === 0xC000) sel = v & 15;
      else if ((port & 0xC002) === 0x8000) cur.push(sel, v);
      else throw new Error('out to port ' + port.toString(16));
    },
    in(port) { throw new Error('in from port ' + port.toString(16)); } } });
  m[0xB949] = 1;                       // the sound on
  m[0xB9FD] = count;
  const calls = [];
  for (let f = 0; f < 110; f++) {
    cur = [];
    cpu.setRegs({ pc: 0x8D62, sp: 0x7F00 });
    m[0x7F00] = 0; m[0x7F01] = 0;
    for (let n = 0; cpu.pc !== 0; n++) {
      if (n > 200000) throw new Error('sound_effects did not return');
      cpu.step();
    }
    calls.push(cur);
  }
  return AY.pack({ clock: AY.CLOCK, hz: 50, calls });
}

function screens() {
  const lib = require(path.join(GAME, 'port', 'test', 'lib.js'));
  const shot = m => Buffer.from(m.bank(5).subarray(0, 4096)).toString('base64');
  const out = {};
  for (const key of ['1', '2', '3']) {
    const m = lib.boot();
    m.bank(7)[0x02BD] = 0x00;          // the JR at $C2BC lands on $C2BE, the menu
    let menu = false, prompt = false;
    m.hooks[0xC2C8] = q => { if (q.mem && q.mem.paged === 7) menu = true; return false; };
    for (let i = 0; i < 3000 && !menu; i++) m.runFrames(1);
    if (!menu) throw new Error('the menu was not reached');
    m.runFrames(5);
    out.menu = shot(m);
    m.press(key); m.runFrames(6); m.releaseAll();
    m.hooks[0xC15A] = q => { if (q.mem && q.mem.paged === 7) prompt = true; return false; };
    for (let i = 0; i < 3000 && !prompt; i++) m.runFrames(1);
    if (!prompt) throw new Error('no question after key ' + key);
    out['q' + key] = shot(m);
    if (key === '2') out.typeable = typeable(m);
  }
  return out;
}

// For French (1) and German (2): the word the check wants for each of the 64 questions, read as
// code_word ($C008) reads it (the list's word at $C358 + 2 x the language; the n-th word ending in
// 0 from the list + $C0), counted when it is 1 to 14 of the keys the check reads.
function typeable(m) {
  const b7 = m.bank(7);
  const R = a => (a >= 0xC000 ? b7[a - 0xC000] : m.ram[a]);
  const res = {};
  for (const lang of [1, 2]) {
    const list = R(0xC358 + 2 * lang) | R(0xC359 + 2 * lang) << 8;
    let ok = 0, empty = 0;
    for (let n = 0; n < 64; n++) {
      let p = list + 0xC0;
      for (let k = 0; k < n; k++) { while (R(p)) p++; p++; }
      const w = [];
      for (let a = p; R(a) && w.length < 15; a++) w.push(R(a));
      if (!w.length) empty++;
      else if (w.length <= 14 && w.every(c => (c >= 0x41 && c <= 0x5A) || (c >= 0x30 && c <= 0x39) || c === 0x20)) ok++;
    }
    res[lang === 1 ? 'french' : 'german'] = { list: '$' + list.toString(16).toUpperCase().padStart(4, '0'), typeable: ok, empty };
  }
  return res;
}

function put(html, id, json) {
  const re = new RegExp('(<script type="application/json" id="' + id + '">)([\\s\\S]*?)(</script>)');
  if (!re.test(html)) throw new Error('no <script id="' + id + '"> on the page');
  return html.replace(re, (_, a, b, c) => a + json + c);
}

const sirenJSON = () => JSON.stringify({ tunes: [{ id: 'played', log: siren(0x40) }, { id: 'meant', log: siren(0x60) }] });

module.exports = { siren, screens, sirenJSON, put, PAGE };

if (require.main === module) {
  let html = fs.readFileSync(PAGE, 'utf8');
  html = put(html, 'cc-siren', sirenJSON());
  const s = screens();
  console.log('words a French or German player could type:', JSON.stringify(s.typeable));
  html = put(html, 'cc-lang', JSON.stringify({ about: 'The top two thirds of the screen (4,096 bytes of bitmap; every colour byte $47) at the hidden language menu, with the JR at $C2BC in bank 7 made to fall through, and after keys 1, 2 and 3; the Spectrum 128 started at the tape\'s hand-over.', menu: s.menu, q1: s.q1, q2: s.q2, q3: s.q3 }));
  if (process.argv.includes('--write')) { fs.writeFileSync(PAGE, html); console.log('wrote discoveries.html'); }
}
