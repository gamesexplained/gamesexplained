'use strict';
// The machine as the Play page carries it: the game's data, and none of its program. The page
// starts where the loader hands over to the game ($6075), with the 48 KB from $4000 as the listing
// holds it (test/lib.js's memory(): the game's bytes, the system variables as the BASIC loader
// leaves them, and a blank screen and printer buffer), every byte of an instruction, as the
// listing marks it, a zero. What is left is the dictionary, the map, the lords, the armies and the
// strongholds, the messages, the landscape's images, the figures and the fonts, which the port
// reads where the game keeps them. test_play.js runs the page's machine on this beside the game.
//
//   node pack-data.js [out.json]    (default: print what it keeps; with a file, write it)
//   node pack-data.js --rom         (write ../../rom-excerpt.json from the ROM, test/lib.js's rom())
// The ROM's bytes the page carries are the key tables the frame interrupt reads to turn a key into
// its code (rom-excerpt.json, which names the ROM; never the whole ROM).
const fs = require('fs'), path = require('path');
const lib = require('../test/lib.js');

const GAME = path.join(__dirname, '..', '..');
const EXCERPT = path.join(GAME, 'rom-excerpt.json');
// the key tables: MAIN-KEYS ($0205) and the tables K-DECODE reads after it, to $028D
const KEYS = [0x0205, 0x028E];

function writeExcerpt() {
  const R = lib.rom();
  const x = {
    rom: 'ZX Spectrum 48K ROM (© 1982 Sinclair Research Ltd)',
    source: '48.rom as SkoolKit ships it, sha1 ' + require('crypto').createHash('sha1').update(R).digest('hex'),
    parts: [{ addresses: '$0205-$028D', from: KEYS[0],
      why: 'The keyboard tables: the ROM\'s frame interrupt turns the key it scans into the code the game reads from LAST-K ($5C08) by MAIN-KEYS ($0205) and the tables after it, which K-DECODE ($0333) reads for the shifted and extended codes. The game reads every key it takes that way.',
      hex: Buffer.from(R.subarray(KEYS[0], KEYS[1])).toString('hex') }],
  };
  fs.writeFileSync(EXCERPT, JSON.stringify(x, null, 1) + '\n');
  return x;
}
function excerpt() {
  const x = JSON.parse(fs.readFileSync(EXCERPT, 'utf8'));
  const p = x.parts[0];
  return { from: p.from, bytes: Buffer.from(p.hex, 'hex').toString('base64') };
}

function pack() {
  const M = lib.memory();
  const recs = JSON.parse(fs.readFileSync(path.join(GAME, 'listing.json'), 'utf8')).records;
  let code = 0;
  for (const r of recs) if (r.t === 'code' && r.b) { for (let k = 0; k < r.b.length; k++) M[r.a + k] = 0; code += r.b.length; }
  return { state: { ram: Buffer.from(M.subarray(0x4000)).toString('base64'), from: 0x4000, border: 7, rom: excerpt() }, code };
}

module.exports = { pack, writeExcerpt };

if (require.main === module) {
  if (process.argv[2] === '--rom') { writeExcerpt(); console.log('wrote ' + path.relative(process.cwd(), EXCERPT)); }
  else {
    const p = pack();
    if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(p.state));
    console.log('the 48 KB from $4000, ' + p.code + ' bytes of instructions left out');
  }
}
